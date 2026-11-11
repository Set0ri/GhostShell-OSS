package com.example.tinyavatar

import android.graphics.Region
import android.util.Log
import android.view.View
import android.view.ViewTreeObserver
import java.lang.reflect.Field
import java.lang.reflect.Method
import java.lang.reflect.Proxy

/**
 * InternalInsetsHelper
 *
 * Robust, high-performance reflection bridge for Android's hidden
 * [android.view.ViewTreeObserver.OnComputeInternalInsetsListener] API.
 *
 * This allows floating overlay windows (even full-screen ones) to carve out
 * pixel-accurate interactive touch regions while allowing all touches outside
 * to pass through seamlessly to underlying launcher icons, widgets, and apps.
 *
 * Reflection handles are cached statically on first use to ensure 0 GC allocations
 * and 0 CPU overhead during 60/120fps frame rendering passes.
 */
object InternalInsetsHelper {
    private const val TAG = "InternalInsetsHelper"
    private const val TOUCHABLE_INSETS_REGION = 3

    private var isResolved = false
    private var isUnsealed = false
    private var setTouchableInsetsMethod: Method? = null
    private var touchableInsetsField: Field? = null
    private var touchableRegionField: Field? = null
    private var addListenerMethod: Method? = null
    private var listenerClass: Class<*>? = null

    /**
     * Unseals Android hidden API restrictions on Android 9+ (API 28+) using VMRuntime meta-reflection.
     * This grants access to hidden platform fields like `InternalInsetsInfo.touchableRegion` (max-target-r)
     * across all OEM devices and Android versions without requiring root or ADB commands.
     */
    @Synchronized
    fun unsealHiddenApi(): Boolean {
        if (isUnsealed) return true
        if (android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.P) {
            isUnsealed = true
            return true
        }
        return try {
            val forNameMethod = Class::class.java.getDeclaredMethod("forName", String::class.java)
            val getDeclaredMethod = Class::class.java.getDeclaredMethod(
                "getDeclaredMethod",
                String::class.java,
                arrayOf<Class<*>>()::class.java
            )

            val vmRuntimeClass = forNameMethod.invoke(null, "dalvik.system.VMRuntime") as Class<*>
            val getRuntimeMethod = getDeclaredMethod.invoke(
                vmRuntimeClass,
                "getRuntime",
                null
            ) as Method
            val setHiddenApiExemptionsMethod = getDeclaredMethod.invoke(
                vmRuntimeClass,
                "setHiddenApiExemptions",
                arrayOf<Class<*>>(Array<String>::class.java)
            ) as Method

            val vmRuntime = getRuntimeMethod.invoke(null)
            setHiddenApiExemptionsMethod.invoke(vmRuntime, arrayOf("L") as Any)
            isUnsealed = true
            Log.i(TAG, "[SUCCESS] Hidden API restrictions unsealed successfully via VMRuntime meta-reflection")
            true
        } catch (t: Throwable) {
            Log.w(TAG, "Failed to unseal hidden API: ${t.message}", t)
            false
        }
    }

    fun hasTouchableRegionSupport(): Boolean {
        return touchableRegionField != null
    }

    @Synchronized
    private fun ensureResolved(infoClass: Class<*>, viewTreeObserverClass: Class<*>) {
        if (isResolved) return
        isResolved = true

        unsealHiddenApi()

        // 1. Resolve setTouchableInsets(int) or fallback fields
        try {
            setTouchableInsetsMethod = infoClass.getMethod("setTouchableInsets", Int::class.javaPrimitiveType)
            Log.d(TAG, "Found setTouchableInsets method on ${infoClass.name}")
        } catch (_: NoSuchMethodException) {
            val candidateFieldNames = listOf("mTouchableInsets", "touchableInsets")
            for (name in candidateFieldNames) {
                try {
                    touchableInsetsField = infoClass.getField(name)
                    Log.d(TAG, "Found public field $name on ${infoClass.name}")
                    break
                } catch (_: NoSuchFieldException) {
                    try {
                        touchableInsetsField = infoClass.getDeclaredField(name).apply { isAccessible = true }
                        Log.d(TAG, "Found declared field $name on ${infoClass.name}")
                        break
                    } catch (_: NoSuchFieldException) {}
                }
            }
        }

        // 2. Resolve touchableRegion: Region
        try {
            touchableRegionField = infoClass.getField("touchableRegion")
            Log.d(TAG, "Found public touchableRegion on ${infoClass.name}")
        } catch (_: NoSuchFieldException) {
            try {
                touchableRegionField = infoClass.getDeclaredField("touchableRegion").apply { isAccessible = true }
                Log.d(TAG, "Found declared touchableRegion on ${infoClass.name}")
            } catch (_: NoSuchFieldException) {
                Log.e(TAG, "Could not find touchableRegion field on ${infoClass.name}")
            }
        }

        // 3. Resolve addOnComputeInternalInsetsListener
        try {
            val lc = Class.forName("android.view.ViewTreeObserver\$OnComputeInternalInsetsListener")
            listenerClass = lc
            addListenerMethod = viewTreeObserverClass.getMethod("addOnComputeInternalInsetsListener", lc)
            Log.d(TAG, "Resolved addOnComputeInternalInsetsListener on ViewTreeObserver")
        } catch (e: Exception) {
            Log.w(TAG, "Could not resolve OnComputeInternalInsetsListener class: ${e.message}")
        }
    }

    /**
     * Attaches an [OnComputeInternalInsetsListener] proxy to the given [view]'s ViewTreeObserver.
     * Returns true if successfully registered and touchableRegion is verified, false otherwise.
     */
    fun attachListener(view: View, onCompute: (info: Any) -> Unit): Boolean {
        unsealHiddenApi()
        return try {
            val vto = view.viewTreeObserver
            val lc = Class.forName("android.view.ViewTreeObserver\$OnComputeInternalInsetsListener")
            val infoClass = try {
                Class.forName("android.view.ViewTreeObserver\$InternalInsetsInfo")
            } catch (_: Exception) {
                null
            }

            if (infoClass != null) {
                ensureResolved(infoClass, vto.javaClass)
            }

            if (touchableRegionField == null) {
                Log.w(TAG, "attachListener: touchableRegionField could not be resolved. Bypassing touchable insets.")
                return false
            }

            listenerClass = lc
            val addMethod = vto.javaClass.getMethod("addOnComputeInternalInsetsListener", lc)

            val proxy = Proxy.newProxyInstance(
                view.context.classLoader,
                arrayOf(lc)
            ) { _, method, args ->
                try {
                    if (method.name == "onComputeInternalInsets" && args != null && args.isNotEmpty()) {
                        val info = args[0]
                        if (info != null) {
                            ensureResolved(info.javaClass, vto.javaClass)
                            onCompute(info)
                        }
                    } else if (method.name == "toString") {
                        return@newProxyInstance "InternalInsetsHelperProxy"
                    } else if (method.name == "hashCode") {
                        return@newProxyInstance System.identityHashCode(this)
                    }
                } catch (t: Throwable) {
                    Log.e(TAG, "Error inside onComputeInternalInsets: ${t.message}", t)
                }
                null
            }

            addMethod.invoke(vto, proxy)
            Log.i(TAG, "[SUCCESS] Attached OnComputeInternalInsetsListener to ViewTreeObserver")
            true
        } catch (e: Exception) {
            Log.w(TAG, "Failed to attach OnComputeInternalInsetsListener: ${e.message}")
            false
        }
    }

    /**
     * Configures the [info] structure with [TOUCHABLE_INSETS_REGION] and exposes the native
     * [Region] instance to [regionBlock] for clipping touch boundaries.
     */
    fun configureTouchableRegion(info: Any, regionBlock: (Region) -> Unit): Boolean {
        return try {
            // Set touchable insets mode to TOUCHABLE_INSETS_REGION (3)
            var modeSet = false
            if (setTouchableInsetsMethod != null) {
                try {
                    setTouchableInsetsMethod?.invoke(info, TOUCHABLE_INSETS_REGION)
                    modeSet = true
                } catch (_: Exception) {}
            }
            if (!modeSet && touchableInsetsField != null) {
                try {
                    touchableInsetsField?.setInt(info, TOUCHABLE_INSETS_REGION)
                    modeSet = true
                } catch (_: Exception) {}
            }

            val region = touchableRegionField?.get(info) as? Region ?: return false
            regionBlock(region)
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to configure touchable region: ${e.message}")
            false
        }
    }
}
