package com.ghostnshell.overlay

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import androidx.lifecycle.lifecycleScope
import com.ghostnshell.sensory.readChatPhoto
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import com.ghostnshell.NativeEngine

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
        lifecycleScope.launch {
            if (uri != null) processPickedImage(uri)
            finish()
            @Suppress("DEPRECATION")
            overridePendingTransition(0, 0)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState != null) return
        runCatching { pickImageLauncher.launch("image/*") }.onFailure { finish() }
    }

    private suspend fun processPickedImage(uri: Uri) {
        val photo = withContext(Dispatchers.IO) { readChatPhoto(contentResolver, uri) }
        if (photo == null) {
            android.widget.Toast.makeText(this, "Couldn’t open that image.", android.widget.Toast.LENGTH_SHORT).show()
            return
        }
        OverlayAttachmentState.thumbnailBitmap = photo.thumbnail
        OverlayAttachmentState.filename = photo.name
        OverlayAttachmentState.base64Jpeg = photo.jpeg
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
            GhostOverlayService.activeInstance?.onMediaProjectionGranted(res.resultCode, data, requestedMode, requestedHz)
        } else {
            GhostOverlayService.activeInstance?.finishChatSnapshot(false)
        }
        finish()
        @Suppress("DEPRECATION")
        overridePendingTransition(0, 0)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        requestedMode = intent?.getStringExtra(EXTRA_VISION_MODE) ?: MODE_SNAPSHOT
        requestedHz = intent?.getIntExtra(EXTRA_VISION_HZ, 2)?.coerceIn(1, 5) ?: 2
        if (savedInstanceState != null) return
        val mgr = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as? MediaProjectionManager
        runCatching { projectionLauncher.launch(checkNotNull(mgr).createScreenCaptureIntent()) }
            .onFailure {
                GhostOverlayService.activeInstance?.finishChatSnapshot(false)
                finish()
            }
    }

    companion object {
        const val EXTRA_VISION_MODE = "com.ghostnshell.overlay.VISION_MODE"
        const val EXTRA_VISION_HZ = "com.ghostnshell.overlay.VISION_HZ"
        const val MODE_SNAPSHOT = "snapshot"
        const val MODE_LIVE = "live"
        const val MODE_CLIP = "clip"

        fun launchFromOverlay(context: Context, mode: String, hz: Int = 2) {
            val intent = Intent(context, OverlayMediaProjectionActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
                putExtra(EXTRA_VISION_MODE, mode)
                putExtra(EXTRA_VISION_HZ, hz.coerceIn(1, 5))
            }
            runCatching { context.startActivity(intent) }
                .onFailure { GhostOverlayService.activeInstance?.finishChatSnapshot(false) }
        }
    }
}

/** Microphone service promotion requires a visible Activity even for an existing grant. */
class OverlayMicrophoneActivity : ComponentActivity() {
    private val microphone = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) {
            GhostOverlayService.activeInstance?.onMicrophoneGranted()
        } else {
            android.widget.Toast.makeText(this, "Allow microphone access in app settings to use voice.", android.widget.Toast.LENGTH_LONG).show()
        }
        finish()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) microphone.launch(android.Manifest.permission.RECORD_AUDIO)
    }
}
