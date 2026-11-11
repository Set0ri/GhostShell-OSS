package com.ghostnshell.overlay

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.OpenableColumns
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import com.ghostnshell.NativeEngine
import java.io.ByteArrayOutputStream
import java.util.Base64
import kotlin.math.max

/**
 * Shared in-memory attachment state between `OverlayImagePickerActivity` and `GhostOverlayService`
 * so the floating `OverlayTalkPanel` immediately renders a crisp `24dp` thumbnail pill and `120dp`
 * speech-bubble preview without pulling the user out of their foreground app.
 */
object OverlayAttachmentState {
    @Volatile
    var thumbnailBitmap: Bitmap? = null

    @Volatile
    var filename: String? = null

    @Volatile
    var base64Jpeg: String? = null

    fun hasAttachment(): Boolean = !base64Jpeg.isNullOrEmpty()

    fun clear(engineHandle: Long = 0L) {
        thumbnailBitmap = null
        filename = null
        base64Jpeg = null
        if (engineHandle != 0L) {
            NativeEngine.executeRpcMap(engineHandle, "ui.multimodal", mapOf("action" to "clear_attachments"))
        }
    }
}

/**
 * Zero-chrome translucent helper activity launched from the floating overlay `Attach` button.
 * Opens the system photo picker directly over the user's current app, downsamples the chosen image
 * to max `1024px` (75% JPEG Base64), populates `OverlayAttachmentState`, notifies `GhostOverlayService`,
 * and `finish()`es immediately.
 */
class OverlayImagePickerActivity : ComponentActivity() {

    private val pickImageLauncher = registerForActivityResult(
        ActivityResultContracts.GetContent(),
    ) { uri: Uri? ->
        if (uri != null) {
            processPickedImage(uri)
        }
        finish()
        @Suppress("DEPRECATION")
        overridePendingTransition(0, 0)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        runCatching { pickImageLauncher.launch("image/*") }.onFailure { finish() }
    }

    private fun processPickedImage(uri: Uri) {
        val dm = resources.displayMetrics
        val handle = NativeEngine.ensureSharedHandle(filesDir, dm.widthPixels, dm.heightPixels, spawnDefaults = false)
        var displayName = uri.lastPathSegment ?: "photo.jpg"
        runCatching {
            contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) {
                    val idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (idx >= 0) displayName = c.getString(idx) ?: displayName
                }
            }
        }
        val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        runCatching {
            contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, boundsOpts) }
        }
        val maxDim = max(boundsOpts.outWidth, boundsOpts.outHeight).coerceAtLeast(1)
        var sample = 1
        while (maxDim / sample > 1024) sample *= 2
        val decodeOpts = BitmapFactory.Options().apply {
            inSampleSize = sample
            inPreferredConfig = Bitmap.Config.ARGB_8888
        }
        val decoded = runCatching {
            contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, decodeOpts) }
        }.getOrNull() ?: return

        val longest = max(decoded.width, decoded.height).coerceAtLeast(1)
        val scaled = if (longest > 1024) {
            val ratio = 1024f / longest.toFloat()
            Bitmap.createScaledBitmap(
                decoded,
                (decoded.width * ratio).toInt().coerceAtLeast(1),
                (decoded.height * ratio).toInt().coerceAtLeast(1),
                true,
            )
        } else {
            decoded
        }
        val thumbRatio = (120f / max(scaled.width, scaled.height).coerceAtLeast(1)).coerceAtMost(1f)
        val thumb = Bitmap.createScaledBitmap(
            scaled,
            (scaled.width * thumbRatio).toInt().coerceAtLeast(24),
            (scaled.height * thumbRatio).toInt().coerceAtLeast(24),
            true,
        )
        val jpegOut = ByteArrayOutputStream()
        scaled.compress(Bitmap.CompressFormat.JPEG, 75, jpegOut)
        val jpegBytes = jpegOut.toByteArray()
        val b64 = Base64.getEncoder().encodeToString(jpegBytes)
        if (scaled !== decoded) decoded.recycle()
        if (thumb !== scaled) scaled.recycle()

        OverlayAttachmentState.thumbnailBitmap = thumb
        OverlayAttachmentState.filename = displayName
        OverlayAttachmentState.base64Jpeg = b64

        NativeEngine.executeRpcMap(
            handle,
            "ui.multimodal",
            mapOf(
                "action" to "attach_file",
                "filename" to displayName,
                "mime_type" to "image/jpeg",
                "byte_size" to jpegBytes.size,
                "preview_base64" to b64,
            ),
        )
        GhostOverlayService.activeInstance?.onOverlayAttachmentReady() ?: run {
            if (GhostOverlayService.isActive) {
                val svc = Intent(this, GhostOverlayService::class.java).apply {
                    action = GhostOverlayService.ACTION_ATTACHMENT_READY
                }
                startService(svc)
            }
        }
    }

    companion object {
        fun launchFromOverlay(context: Context) {
            val intent = Intent(context, OverlayImagePickerActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
            }
            runCatching { context.startActivity(intent) }
        }
    }
}

/**
 * Zero-chrome translucent helper activity launched from `OverlayVisionPanel` when `MediaProjection`
 * is required for live screen vision (`Snapshot` or `1/2/5 Hz` Live Stream).
 * Upgrades `GhostOverlayService` foreground service type (`specialUse|mediaProjection`) on `RESULT_OK`,
 * binds the projection into `AndroidSensoryController`, starts the requested capture, and `finish()`es.
 */
class OverlayMediaProjectionActivity : ComponentActivity() {

    private var requestedMode: String = MODE_SNAPSHOT
    private var requestedHz: Int = 2

    private val projectionLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult(),
    ) { res ->
        val data = res.data
        if (res.resultCode == Activity.RESULT_OK && data != null) {
            val liveSvc = GhostOverlayService.activeInstance
            if (liveSvc != null) {
                liveSvc.onMediaProjectionGranted(res.resultCode, data, requestedMode, requestedHz)
            } else {
                val upIntent = Intent(this, GhostOverlayService::class.java).apply {
                    action = GhostOverlayService.ACTION_UPGRADE_MEDIA_PROJECTION
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    startForegroundService(upIntent)
                } else {
                    startService(upIntent)
                }
            }
        }
        finish()
        @Suppress("DEPRECATION")
        overridePendingTransition(0, 0)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        requestedMode = intent?.getStringExtra(EXTRA_VISION_MODE) ?: MODE_SNAPSHOT
        requestedHz = intent?.getIntExtra(EXTRA_VISION_HZ, 2)?.coerceIn(1, 5) ?: 2
        val mgr = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as? MediaProjectionManager
        val captureIntent = mgr?.createScreenCaptureIntent()
        if (captureIntent != null) {
            runCatching { projectionLauncher.launch(captureIntent) }.onFailure { finish() }
        } else {
            finish()
        }
    }

    companion object {
        const val EXTRA_VISION_MODE = "com.ghostnshell.overlay.VISION_MODE"
        const val EXTRA_VISION_HZ = "com.ghostnshell.overlay.VISION_HZ"
        const val MODE_SNAPSHOT = "snapshot"
        const val MODE_LIVE = "live"

        fun launchFromOverlay(context: Context, mode: String, hz: Int = 2) {
            val intent = Intent(context, OverlayMediaProjectionActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
                putExtra(EXTRA_VISION_MODE, mode)
                putExtra(EXTRA_VISION_HZ, hz.coerceIn(1, 5))
            }
            runCatching { context.startActivity(intent) }
        }
    }
}
