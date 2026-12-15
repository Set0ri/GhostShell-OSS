package com.example.tinyavatar

import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.Image
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.util.Base64
import android.util.DisplayMetrics
import android.util.Log
import java.io.ByteArrayOutputStream
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * Strongly typed results for screen capture operations.
 */
sealed interface CaptureResult {
    data class Success(val base64: String, val bitmap: Bitmap? = null) : CaptureResult
    
    sealed interface Failure : CaptureResult {
        val message: String
        val throwable: Throwable?

        data class InitializationError(
            override val message: String, 
            override val throwable: Throwable? = null
        ) : Failure

        data class FrameTimeout(
            override val message: String, 
            override val throwable: Throwable? = null
        ) : Failure

        data class ProcessingError(
            override val message: String, 
            override val throwable: Throwable? = null
        ) : Failure

        data class OutOfMemory(
            override val message: String, 
            override val throwable: Throwable? = null
        ) : Failure
    }
}

/**
 * Isolated, modular engine for handling single-shot and continuous screen captures
 * via Android MediaProjection.
 */
object ScreenCaptureEngine {
    private const val TAG = "ScreenCaptureEngine"

    /**
     * Safely extracts a clean ARGB_8888 Bitmap from an Image.Plane,
     * accounting for GPU row strides and driver buffer truncation.
     */
    fun extractBitmapFromPlane(
        plane: Image.Plane,
        width: Int,
        height: Int
    ): Bitmap? {
        val buffer = plane.buffer ?: return null
        val pixelStride = plane.pixelStride.coerceAtLeast(1)
        val rowStride = plane.rowStride
        val rowPadding = (rowStride - pixelStride * width).coerceAtLeast(0)

        val bitmapWidth = (width + rowPadding / pixelStride).coerceAtLeast(width)
        if (bitmapWidth <= 0 || height <= 0) return null

        val requiredByteCount = bitmapWidth * height * 4
        val safeBuffer: java.nio.ByteBuffer = if (buffer.remaining() >= requiredByteCount) {
            buffer
        } else {
            // Some drivers omit padding bytes on the final row. Allocate a safe direct buffer to prevent IllegalArgumentException.
            val padded = java.nio.ByteBuffer.allocateDirect(requiredByteCount)
            val pos = buffer.position()
            padded.put(buffer)
            buffer.position(pos)
            while (padded.hasRemaining()) {
                padded.put(0.toByte())
            }
            padded.flip()
            padded
        }

        val bitmap = try {
            Bitmap.createBitmap(bitmapWidth, height, Bitmap.Config.ARGB_8888)
        } catch (oom: OutOfMemoryError) {
            Log.e(TAG, "extractBitmapFromPlane - OOM allocating bitmap", oom)
            return null
        }

        try {
            bitmap.copyPixelsFromBuffer(safeBuffer)
        } catch (e: Exception) {
            Log.e(TAG, "extractBitmapFromPlane - Exception copying pixels: ${e.message}", e)
            bitmap.recycle()
            return null
        }

        val cleanBitmap = if (bitmapWidth > width) {
            try {
                val cropped = Bitmap.createBitmap(bitmap, 0, 0, width, height)
                if (cropped != bitmap) {
                    bitmap.recycle()
                }
                cropped
            } catch (e: Exception) {
                bitmap
            }
        } else {
            bitmap
        }

        // Proactively scale high-resolution screens down to max 1080px dimension
        // for rapid JPEG compression and fast Gemini Vision inference
        val maxDim = kotlin.math.max(cleanBitmap.width, cleanBitmap.height)
        return if (maxDim > 1080) {
            val scale = 1080f / maxDim
            val targetW = (cleanBitmap.width * scale).toInt().coerceAtLeast(1)
            val targetH = (cleanBitmap.height * scale).toInt().coerceAtLeast(1)
            try {
                val scaled = Bitmap.createScaledBitmap(cleanBitmap, targetW, targetH, true)
                if (scaled != cleanBitmap) {
                    cleanBitmap.recycle()
                }
                scaled
            } catch (e: Exception) {
                cleanBitmap
            }
        } else {
            cleanBitmap
        }
    }

    /**
     * Captures a single frame from the provided MediaProjection and encodes it as a Base64 string.
     */
    fun captureCurrentScreenFrame(
        projection: MediaProjection, 
        dm: DisplayMetrics
    ): CaptureResult {
        Log.d(TAG, "[DEBUG] captureCurrentScreenFrame - Triggered")
        val rawW = dm.widthPixels.coerceAtLeast(1)
        val rawH = dm.heightPixels.coerceAtLeast(1)
        val density = dm.densityDpi.coerceAtLeast(1)

        // Scale target resolution to max 1080 dimension for fast hardware composition
        val maxDim = 1080
        val (rawTargetW, rawTargetH) = if (rawW >= rawH) {
            val scale = maxDim.toFloat() / rawW
            maxDim to (rawH * scale).toInt().coerceAtLeast(1)
        } else {
            val scale = maxDim.toFloat() / rawH
            (rawW * scale).toInt().coerceAtLeast(1) to maxDim
        }
        // Ensure even dimensions for hardware encoder / ImageReader buffer compatibility
        val width = (rawTargetW and 1.inv()).coerceAtLeast(2)
        val height = (rawTargetH and 1.inv()).coerceAtLeast(2)
        Log.d(TAG, "[DEBUG] captureCurrentScreenFrame - Dimensions: ${width}x${height} (source ${rawW}x${rawH}) @ ${density}dpi")

        var reader: ImageReader? = null
        var display: VirtualDisplay? = null
        var handlerThread: HandlerThread? = null
        var callback: MediaProjection.Callback? = null

        try {
            handlerThread = HandlerThread("ScreenCaptureSingleThread").apply { start() }
            val bgHandler = Handler(handlerThread.looper)

            Log.d(TAG, "[DEBUG] captureCurrentScreenFrame - Registering MediaProjection callback")
            val cb = object : MediaProjection.Callback() {
                override fun onStop() {
                    Log.d(TAG, "[DEBUG] MediaProjection single-shot stopped callback")
                }
            }
            callback = cb
            projection.registerCallback(cb, bgHandler)

            Log.d(TAG, "[DEBUG] captureCurrentScreenFrame - Creating ImageReader")
            reader = ImageReader.newInstance(width, height, PixelFormat.RGBA_8888, 2)

            val latch = CountDownLatch(1)
            reader.setOnImageAvailableListener({
                Log.d(TAG, "[DEBUG] captureCurrentScreenFrame - Frame available callback fired")
                latch.countDown()
            }, bgHandler)

            Log.d(TAG, "[DEBUG] captureCurrentScreenFrame - Creating VirtualDisplay")
            display = projection.createVirtualDisplay(
                "ScreenshotSingle",
                width,
                height,
                density,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
                reader.surface,
                null,
                bgHandler
            )

            Log.d(TAG, "[DEBUG] captureCurrentScreenFrame - Awaiting first frame latch (max 2500ms)...")
            val acquired = latch.await(2500, TimeUnit.MILLISECONDS)
            if (!acquired) {
                Log.w(TAG, "[WARNING] captureCurrentScreenFrame - Latch timeout (2500ms). Attempting frame acquisition anyway...")
            }

            var image: Image? = null
            try {
                Log.d(TAG, "[DEBUG] captureCurrentScreenFrame - Acquiring image from reader")
                image = reader.acquireLatestImage() ?: reader.acquireNextImage()
                if (image == null) {
                    Log.e(TAG, "[ERROR] captureCurrentScreenFrame - ImageReader returned null frame")
                    return CaptureResult.Failure.ProcessingError("ImageReader returned null frame.")
                }

                val planes = image.planes
                if (planes.isNullOrEmpty() || planes[0] == null) {
                    Log.e(TAG, "[ERROR] captureCurrentScreenFrame - Image planes are empty or null")
                    return CaptureResult.Failure.ProcessingError("Image planes are empty or null.")
                }

                val finalBitmap = extractBitmapFromPlane(planes[0], width, height)
                if (finalBitmap == null) {
                    Log.e(TAG, "[ERROR] captureCurrentScreenFrame - Failed to extract bitmap from plane")
                    return CaptureResult.Failure.ProcessingError("Failed to convert image frame buffer to Bitmap.")
                }

                val outputStream = ByteArrayOutputStream()
                finalBitmap.compress(Bitmap.CompressFormat.JPEG, 75, outputStream)
                val bytes = outputStream.toByteArray()

                val base64Str = Base64.encodeToString(bytes, Base64.NO_WRAP)
                Log.i(TAG, "[SUCCESS] captureCurrentScreenFrame - Generated base64 string of length ${base64Str.length}")
                return CaptureResult.Success(base64Str, finalBitmap)

            } catch (oom: OutOfMemoryError) {
                Log.e(TAG, "[ERROR] captureCurrentScreenFrame - Out of Memory capturing frame", oom)
                System.gc()
                return CaptureResult.Failure.OutOfMemory("System ran out of memory during capture.", oom)
            } catch (e: Exception) {
                Log.e(TAG, "[ERROR] captureCurrentScreenFrame - Exception processing image", e)
                return CaptureResult.Failure.ProcessingError("Error processing acquired frame: ${e.message}", e)
            } finally {
                try {
                    image?.close()
                } catch (ignored: Exception) {}
            }
        } catch (e: Exception) {
            Log.e(TAG, "[ERROR] captureCurrentScreenFrame - Initialization exception", e)
            return CaptureResult.Failure.InitializationError("Failed to initialize single capture: ${e.message}", e)
        } finally {
            try {
                reader?.setOnImageAvailableListener(null, null)
            } catch (ignored: Exception) {}
            try {
                display?.release()
            } catch (ignored: Exception) {}
            try {
                reader?.close()
            } catch (ignored: Exception) {}
            try {
                callback?.let { projection.unregisterCallback(it) }
            } catch (ignored: Exception) {}
            try {
                projection.stop()
            } catch (ignored: Exception) {}
            try {
                handlerThread?.quitSafely()
            } catch (ignored: Exception) {}
        }
    }

    /**
     * Session manager for continuous screen capturing.
     * High performance, non-blocking, and thread-safe.
     */
    class ContinuousSession(
        private val projection: MediaProjection,
        private val dm: DisplayMetrics,
        private val onStopped: (ContinuousSession) -> Unit = {}
    ) {
        private var imageReader: ImageReader? = null
        private var virtualDisplay: VirtualDisplay? = null
        private var handlerThread: HandlerThread? = null
        private var callback: MediaProjection.Callback? = null
        @Volatile private var isInitialized = false

        private val frameLock = Any()
        @Volatile
        private var latestBitmap: Bitmap? = null

        fun init(): Boolean {
            Log.d(TAG, "[DEBUG] ContinuousSession.init - Starting non-blocking setup")
            val rawW = dm.widthPixels.coerceAtLeast(1)
            val rawH = dm.heightPixels.coerceAtLeast(1)
            val density = dm.densityDpi.coerceAtLeast(1)

            // Scale to max 960px dimension to drastically reduce memory usage & JPEG encoding latency
            val maxDim = 960
            val (rawTargetW, rawTargetH) = if (rawW >= rawH) {
                val scale = maxDim.toFloat() / rawW
                maxDim to (rawH * scale).toInt().coerceAtLeast(1)
            } else {
                val scale = maxDim.toFloat() / rawH
                (rawW * scale).toInt().coerceAtLeast(1) to maxDim
            }
            val width = (rawTargetW and 1.inv()).coerceAtLeast(2)
            val height = (rawTargetH and 1.inv()).coerceAtLeast(2)
            Log.d(TAG, "[DEBUG] ContinuousSession.init - Scaled resolution: ${width}x${height} (from ${rawW}x${rawH})")

            try {
                val thread = HandlerThread("ScreenCaptureContinuousThread").apply { start() }
                handlerThread = thread
                val bgHandler = Handler(thread.looper)

                Log.d(TAG, "[DEBUG] ContinuousSession.init - Registering MediaProjection callback")
                val cb = object : MediaProjection.Callback() {
                    override fun onStop() {
                        Log.d(TAG, "[DEBUG] MediaProjection continuous session stopped callback")
                        isInitialized = false
                        onStopped(this@ContinuousSession)
                    }
                }
                callback = cb
                projection.registerCallback(cb, bgHandler)

                val reader = ImageReader.newInstance(width, height, PixelFormat.RGBA_8888, 3)
                imageReader = reader

                // Active background image listener continuously refreshes latestBitmap with zero main-thread locking
                reader.setOnImageAvailableListener({ ir ->
                    if (!isInitialized) return@setOnImageAvailableListener
                    var img: Image? = null
                    try {
                        img = ir.acquireLatestImage() ?: ir.acquireNextImage()
                        if (img != null) {
                            val planes = img.planes
                            if (!planes.isNullOrEmpty() && planes[0] != null) {
                                val bmp = extractBitmapFromPlane(planes[0], width, height)
                                if (bmp != null) {
                                    synchronized(frameLock) {
                                        val old = latestBitmap
                                        latestBitmap = bmp
                                        if (old != null && old != bmp && !old.isRecycled) {
                                            old.recycle()
                                        }
                                    }
                                }
                            }
                        }
                    } catch (e: Exception) {
                        Log.w(TAG, "[DEBUG] ContinuousSession imageListener - Frame acquisition notice: ${e.message}")
                    } finally {
                        try {
                            img?.close()
                        } catch (ignored: Exception) {}
                    }
                }, bgHandler)

                virtualDisplay = projection.createVirtualDisplay(
                    "ScreenshotContinuous",
                    width,
                    height,
                    density,
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
                    reader.surface,
                    null,
                    bgHandler
                )

                isInitialized = true
                Log.i(TAG, "[SUCCESS] ContinuousSession.init - Session initialized immediately")
                return true
            } catch (e: Exception) {
                Log.e(TAG, "[ERROR] ContinuousSession.init - Failed to initialize continuous session", e)
                cleanup()
                return false
            }
        }

        fun captureFrame(): Bitmap? {
            if (!isInitialized) {
                Log.w(TAG, "[WARNING] ContinuousSession.captureFrame - Session not initialized")
                return null
            }
            synchronized(frameLock) {
                val current = latestBitmap ?: return null
                if (current.isRecycled) return null
                return try {
                    current.copy(Bitmap.Config.ARGB_8888, false)
                } catch (e: Exception) {
                    Log.e(TAG, "[ERROR] ContinuousSession.captureFrame - Failed to copy bitmap: ${e.message}", e)
                    null
                }
            }
        }

        fun cleanup() {
            Log.d(TAG, "[DEBUG] ContinuousSession.cleanup - Releasing resources")
            isInitialized = false
            try {
                imageReader?.setOnImageAvailableListener(null, null)
            } catch (ignored: Exception) {}

            try {
                virtualDisplay?.release()
            } catch (ignored: Exception) {}
            virtualDisplay = null

            try {
                imageReader?.close()
            } catch (ignored: Exception) {}
            imageReader = null

            try {
                callback?.let { projection.unregisterCallback(it) }
            } catch (ignored: Exception) {}
            callback = null

            try {
                projection.stop()
            } catch (ignored: Exception) {}

            try {
                handlerThread?.quitSafely()
            } catch (ignored: Exception) {}
            handlerThread = null

            synchronized(frameLock) {
                latestBitmap?.let {
                    if (!it.isRecycled) {
                        it.recycle()
                    }
                }
                latestBitmap = null
            }
        }
    }
}
