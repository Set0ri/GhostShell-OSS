package com.example.tinyavatar

import android.content.Context
import android.graphics.PixelFormat
import android.os.Build
import android.util.Log
import android.view.Gravity
import android.view.ViewTreeObserver
import android.view.WindowManager
import androidx.compose.ui.platform.ComposeView
import kotlinx.coroutines.flow.StateFlow

class TinyAvatarWindowManager(
    private val context: Context,
    private val windowManager: WindowManager
) {
    fun createDefaultLayoutParams(): WindowManager.LayoutParams {
        val layoutType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val density = context.resources.displayMetrics.density
        val startW = (110 * density).toInt()
        val startH = (110 * density).toInt()

        return WindowManager.LayoutParams(
            startW,
            startH,
            layoutType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS or
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                    WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = 0
            y = 0
        }
    }

    fun setupTouchableRegionListener(
        view: ComposeView,
        windowComposeStateFlow: StateFlow<TinyAvatar.WindowComposeState>,
        isWindowExpanded: () -> Boolean,
        isSnoozed: () -> Boolean,
        showMenu: () -> Boolean,
        isBubbleCollapsed: () -> Boolean,
        showTray: () -> Boolean,
        showBubble: () -> Boolean,
        activeSubmenu: () -> String
    ) {
        val attached = InternalInsetsHelper.attachListener(view) { info ->
            InternalInsetsHelper.configureTouchableRegion(info) { region ->
                val expanded = isWindowExpanded()
                val state = windowComposeStateFlow.value
                val scale = context.resources.displayMetrics.density
                val mascotSize = (90 * scale).toInt()
                val w = view.width
                val h = view.height

                val localMascotX = state.mascotAbsoluteX - state.windowX
                val localMascotY = state.mascotAbsoluteY - state.windowY

                region.setEmpty()

                // 1. Mascot Box
                val mascotRect = android.graphics.Rect(
                    localMascotX,
                    localMascotY,
                    localMascotX + mascotSize,
                    localMascotY + mascotSize
                )
                region.op(mascotRect, android.graphics.Region.Op.UNION)

                // 2. Snooze Pill
                if (isSnoozed()) {
                    val snoozePillW = (150 * scale).toInt()
                    val snoozePillH = (32 * scale).toInt()
                    val snoozePillLeft = localMascotX + (mascotSize - snoozePillW) / 2
                    val snoozePillTop = localMascotY - (32 * scale).toInt()
                    val snoozePillRect = android.graphics.Rect(
                        snoozePillLeft,
                        snoozePillTop,
                        snoozePillLeft + snoozePillW,
                        snoozePillTop + snoozePillH
                    )
                    region.op(snoozePillRect, android.graphics.Region.Op.UNION)
                } else if (expanded) {
                    val menuOpen = showMenu()
                    val trayOpen = showTray()
                    val bubbleOpen = showBubble()
                    val submenu = activeSubmenu()

                    val isOnBottomHalf = state.isOnBottomHalf

                    if (menuOpen && submenu != "TALK" && submenu != "VISION" && submenu != "PERF") {
                        val containerW = if (trayOpen) (296 * scale).toInt() else (56 * scale).toInt()
                        val containerH = (168 * scale).toInt()

                        val containerLeftPx = if (state.isTrayOnRight) {
                            localMascotX + mascotSize + (8 * scale).toInt()
                        } else {
                            (localMascotX - containerW - (8 * scale).toInt()).coerceAtLeast((8 * scale).toInt())
                        }

                        val rawContainerTop = if (isOnBottomHalf) {
                            localMascotY + mascotSize - containerH
                        } else {
                            localMascotY
                        }
                        val containerTopPx = rawContainerTop.coerceAtLeast((8 * scale).toInt())

                        val containerRect = android.graphics.Rect(
                            containerLeftPx,
                            containerTopPx,
                            containerLeftPx + containerW,
                            containerTopPx + containerH
                        )
                        region.op(containerRect, android.graphics.Region.Op.UNION)
                    }

                    // 5. Speech Bubble & Dialog Wing (Speech, Chat, Vision, Perf)
                    if (bubbleOpen || submenu == "TALK" || submenu == "VISION" || submenu == "PERF") {
                        val dialogW = (280 * scale).toInt()
                        val dialogH = if (submenu == "VISION") (300 * scale).toInt() else if (submenu == "PERF") (290 * scale).toInt() else if (submenu == "TALK") (180 * scale).toInt() else (72 * scale).toInt()
                        val extraBubbleH = if (bubbleOpen && (submenu == "TALK" || submenu == "VISION" || submenu == "PERF")) (80 * scale).toInt() else 0
                        val totalH = dialogH + extraBubbleH

                        val dialogLeftPx = (localMascotX + mascotSize / 2 - dialogW / 2)
                            .coerceIn((8 * scale).toInt(), (w - dialogW - (8 * scale).toInt()).coerceAtLeast((8 * scale).toInt()))

                        val dialogTopPx = if (isOnBottomHalf) {
                            (localMascotY - totalH - (8 * scale).toInt()).coerceAtLeast((8 * scale).toInt())
                        } else {
                            (localMascotY + mascotSize + (8 * scale).toInt()).coerceAtMost((h - totalH - (8 * scale).toInt()).coerceAtLeast((8 * scale).toInt()))
                        }

                        val dialogRect = android.graphics.Rect(
                            dialogLeftPx,
                            dialogTopPx,
                            dialogLeftPx + dialogW,
                            dialogTopPx + totalH
                        )
                        region.op(dialogRect, android.graphics.Region.Op.UNION)
                    }
                }
            }
        }
        if (!attached) {
            Log.w("TinyAvatarWindowManager", "Device does not support OnComputeInternalInsetsListener")
        }
    }
}
