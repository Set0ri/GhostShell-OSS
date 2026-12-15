package com.ghostnshell.sensory

import com.ghostnshell.overlay.ScreenLedges
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.MediaRecorder
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import com.ghostnshell.NativeEngine
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.Locale

class AndroidSensoryController(
    private val context: Context,
    private val engineHandleProvider: () -> Long,
    private val companionIdProvider: (() -> Int)?,
) {
    constructor(context: Context, engineHandleProvider: () -> Long) : this(context, engineHandleProvider, null)

    private val mainHandler = Handler(Looper.getMainLooper())
    private var speechRecognizer: SpeechRecognizer? = null
    var isMicListening by mutableStateOf(false)
        private set

    private var mediaProjection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var imageReader: ImageReader? = null
    private var primaryCaptureWidth: Int = 240
    private var primaryCaptureHeight: Int = 360
    private var clipSwappedPrimarySurface: Boolean = false
    private var virtualDisplayCreatedOnToken: Boolean = false
    var requiresReconsent: Boolean = false
        private set
    var isLiveSharing: Boolean = false
        private set
    var visionHz: Int = 2
    var localSandboxCapture: Boolean = false
    var sandboxViewProvider: (() -> android.view.View?)? = null
    var onTranscriptOverride: ((String) -> Boolean)? = null
    var onSpokenChatReply: ((Map<String, Any?>) -> Unit)? = null
    var onProjectionStopped: (() -> Unit)? = null
    var onMicStopped: (() -> Unit)? = null
    var onMicCaptureChanged: ((Boolean) -> Unit)? = null
    var isMicCapturing = false
        private set(value) {
            if (field == value) return
            field = value
            onMicCaptureChanged?.invoke(value)
        }
    var onLiveStreamStopped: (() -> Unit)? = null
    var lastHeuristicSummary: ScreenHeuristicSummary? = null
        private set
    private var lastDHash: Long = 0L
    private var hasLastDHash: Boolean = false

    fun hasMediaProjection(): Boolean = mediaProjection != null

    fun canReuseMediaProjectionForSecondDisplay(sdkInt: Int = Build.VERSION.SDK_INT): Boolean {
        if (mediaProjection == null) return false
        if (!virtualDisplayCreatedOnToken) return true
        return sdkInt < Build.VERSION_CODES.UPSIDE_DOWN_CAKE
    }

    fun canCaptureScreenVideoOnCurrentToken(sdkInt: Int = Build.VERSION.SDK_INT): Boolean {
        if (mediaProjection == null) return false
        return canReuseMediaProjectionForSecondDisplay(sdkInt) || virtualDisplay != null
    }

    private var mediaRecorder: MediaRecorder? = null
    private var clipVirtualDisplay: VirtualDisplay? = null
    private var activeClipFile: File? = null
    private var clipStartMs: Long = 0L
    var isRecordingClip: Boolean = false
        private set

    fun pruneStaleClipCache(maxAgeMs: Long = 0L): Int {
        val dir = context.cacheDir ?: return 0
        val activePath = activeClipFile?.absolutePath
        val now = System.currentTimeMillis()
        var deleted = 0
        dir.listFiles { f ->
            f.isFile && f.name.startsWith("ghost_clip_") && (f.name.endsWith(".mp4") || f.name.endsWith(".m4a"))
        }?.forEach { f ->
            if (f.absolutePath != activePath && (maxAgeMs <= 0L || (now - f.lastModified()) >= maxAgeMs)) {
                if (runCatching { f.delete() }.getOrDefault(false)) deleted += 1
            }
        }
        return deleted
    }

    private fun notice(message: String) =
        android.widget.Toast.makeText(context, message, android.widget.Toast.LENGTH_LONG).show()

    fun toggleMicVoice(onTranscript: (String) -> Unit = {}, dictateOnly: Boolean = false) {
        val handle = engineHandleProvider()
        if (isMicListening) {
            stopMicVoice()
            return
        }
        if (context.checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            notice("Microphone access is required.")
            onMicStopped?.invoke()
            return
        }
        isMicListening = true
        NativeEngine.executeRpcMap(handle, "ui.multimodal", mapOf("action" to "mic_set", "listening" to true))
        mainHandler.post {
            try {
                if (!isMicListening) return@post
                if (!SpeechRecognizer.isRecognitionAvailable(context)) {
                    stopMicVoice()
                    notice("Speech recognition is unavailable.")
                    return@post
                }
                val sr = speechRecognizer ?: SpeechRecognizer.createSpeechRecognizer(context).also { speechRecognizer = it }
                sr.setRecognitionListener(object : RecognitionListener {
                    override fun onReadyForSpeech(params: Bundle?) {
                        if (speechRecognizer === sr) isMicCapturing = true
                    }
                    override fun onBeginningOfSpeech() {
                        if (speechRecognizer === sr) isMicCapturing = true
                    }
                    override fun onRmsChanged(rmsdB: Float) {}
                    override fun onBufferReceived(buffer: ByteArray?) {}
                    override fun onEndOfSpeech() {
                        if (speechRecognizer === sr) isMicCapturing = false
                    }
                    override fun onError(error: Int) {
                        if (speechRecognizer !== sr) return
                        stopMicVoice()
                        notice(when (error) {
                            SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Microphone access was denied."
                            SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "Speech service is offline. Check your connection."
                            SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "Microphone busy. Try again in a moment."
                            else -> "Couldn’t hear that. Tap the mic to try again."
                        })
                    }
                    override fun onResults(results: Bundle?) {
                        if (speechRecognizer !== sr) return
                        stopMicVoice()
                        val spoken = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.trim().orEmpty()
                        if (spoken.isNotEmpty()) {
                            val consumed = dictateOnly || onTranscriptOverride?.invoke(spoken) == true
                            if (!consumed) {
                                handleSpokenCommand(spoken)
                            } else {
                                NativeEngine.executeRpcMap(handle, "ui.multimodal", mapOf("action" to "mic_transcribed", "text" to spoken))
                            }
                            onTranscript(spoken)
                        }
                    }
                    override fun onPartialResults(partialResults: Bundle?) {}
                    override fun onEvent(eventType: Int, params: Bundle?) {}
                })
                val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                    putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault().toLanguageTag())
                    putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                }
                sr.startListening(intent)
            } catch (_: Throwable) {
                stopMicVoice()
                notice("Voice input could not start.")
            }
        }
    }

    fun handleSpokenCommand(spoken: String) {
        val clean = spoken.trim()
        if (clean.isEmpty()) return
        val handle = engineHandleProvider()
        NativeEngine.executeRpcMap(handle, "ui.multimodal", mapOf("action" to "mic_transcribed", "text" to clean))
        val low = clean.lowercase(Locale.ROOT)
        fun withTarget(base: Map<String, Any?>): Map<String, Any?> {
            val cid = companionIdProvider?.invoke()
            return if (cid != null && cid > 0) base + ("companion_id" to cid) else base
        }
        when {
            VOICE_DANCE_RE.containsMatchIn(low) -> NativeEngine.executeRpcMap(handle, "ui.companion_control", withTarget(mapOf("command" to "set_action", "action" to "Dance")))
            VOICE_POPCORN_RE.containsMatchIn(low) -> NativeEngine.executeRpcMap(handle, "ui.companion_control", withTarget(mapOf("command" to "set_action", "action" to "eat_popcorn")))
            VOICE_JUMP_RE.containsMatchIn(low) -> NativeEngine.executeRpcMap(handle, "ui.companion_control", withTarget(mapOf("command" to "set_action", "action" to "Jump")))
            VOICE_SIT_RE.containsMatchIn(low) -> NativeEngine.executeRpcMap(handle, "ui.companion_control", withTarget(mapOf("command" to "set_action", "action" to "Sit")))
            VOICE_SLEEP_RE.containsMatchIn(low) -> NativeEngine.executeRpcMap(handle, "ui.companion_control", withTarget(mapOf("command" to "snooze", "snoozed" to true)))
            VOICE_CENTER_RE.containsMatchIn(low) -> NativeEngine.executeRpcMap(handle, "ui.companion_control", withTarget(mapOf("command" to "center")))
            else -> NativeEngine.executeRpcBg(handle, "talk_bar.send", withTarget(chatParams(clean))) { res ->
                onSpokenChatReply?.invoke(res)
            }
        }
    }

    fun stopMicVoice() {
        if (!isMicListening) return
        isMicListening = false
        isMicCapturing = false
        val sr = speechRecognizer
        speechRecognizer = null
        runCatching { sr?.cancel() }
        runCatching { sr?.destroy() }
        NativeEngine.executeRpcMap(engineHandleProvider(), "ui.multimodal", mapOf("action" to "mic_set", "listening" to false))
        onMicStopped?.invoke()
    }

    // Explicit engine imports are separate from private drafts. Reject oversized
    // input instead of silently passing a partial Base64 stream to a provider.
    fun attachContentUri(uri: android.net.Uri): Map<String, Any?> {
        val bytes = runCatching {
            context.contentResolver.openInputStream(uri)?.use { stream ->
                val buffer = ByteArray(393_217)
                var count = 0
                while (count < buffer.size) {
                    val n = stream.read(buffer, count, buffer.size - count)
                    if (n <= 0) break
                    count += n
                }
                if (count in 1 until buffer.size) buffer.copyOf(count) else null
            }
        }.getOrNull() ?: return mapOf("ok" to false)
        return NativeEngine.executeRpcMap(engineHandleProvider(), "ui.multimodal", mapOf(
            "action" to "attach_file", "filename" to uri.lastPathSegment,
            "mime_type" to (context.contentResolver.getType(uri) ?: "application/octet-stream"),
            "byte_size" to bytes.size, "preview_base64" to java.util.Base64.getEncoder().encodeToString(bytes)
        ))
    }

    private var snapshot: String? = null
    fun takeSnapshot(): String? = snapshot.also { snapshot = null }

    fun createMediaProjectionIntent(): Intent? =
        (context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as? MediaProjectionManager)?.createScreenCaptureIntent()

    fun bindMediaProjection(resultCode: Int, data: Intent, waitForPicker: Boolean = false): Boolean {
        if (resultCode != Activity.RESULT_OK) return false
        return try {
            stopMediaProjectionInternal(markReconsent = false)
            val mgr = context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            val mp = mgr.getMediaProjection(resultCode, data) ?: return false
            mediaProjection = mp
            mp.registerCallback(
                object : MediaProjection.Callback() {
                    override fun onStop() {
                        if (mediaProjection === mp) endProjection()
                    }
                },
                mainHandler,
            )
            val dm = context.resources.displayMetrics
            val capW = (dm.widthPixels / 2).coerceAtLeast(240)
            val capH = (dm.heightPixels / 2).coerceAtLeast(360)
            primaryCaptureWidth = capW
            primaryCaptureHeight = capH
            val reader = ImageReader.newInstance(capW, capH, PixelFormat.RGBA_8888, 2)
            imageReader = reader
            // Android may deliver the first frame while its consent sheet is animating away.
            // Attach once the picker has settled, including on static screens with no next frame.
            val display = checkNotNull(mp.createVirtualDisplay("GhostNShellSensory", capW, capH, dm.densityDpi,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, if (waitForPicker) null else reader.surface, null, mainHandler))
            virtualDisplay = display
            if (waitForPicker) mainHandler.postDelayed({
                if (virtualDisplay === display && imageReader === reader && !isRecordingClip) {
                    runCatching { display.setSurface(reader.surface) }.onFailure { endProjection() }
                }
            }, 500L)
            virtualDisplayCreatedOnToken = true
            requiresReconsent = false
            true
        } catch (_: Throwable) {
            stopMediaProjectionInternal(markReconsent = true)
            false
        }
    }

    fun endProjection() {
        when {
            isRecordingClip -> stopClipCapture()
            isLiveSharing -> stopLiveScreenShare()
            else -> stopMediaProjectionInternal(markReconsent = true)
        }
    }

    // A freshly created ImageReader usually has no frame until the next composition.
    fun captureSingleFrame(onCaptured: () -> Unit = {}) {
        val reader = imageReader ?: return endProjection()
        val timeout = Runnable {
            if (reader === imageReader) {
                endProjection()
                notice("No screen frame received.")
            }
        }
        mainHandler.postDelayed(timeout, 4000L)
        reader.setOnImageAvailableListener({ source ->
            if (source === imageReader) {
                mainHandler.removeCallbacks(timeout)
                try {
                    if (captureScreenshot()["ok"] != false) onCaptured()
                } finally {
                    endProjection()
                }
            }
        }, mainHandler)
    }

    private fun stopMediaProjectionInternal(markReconsent: Boolean = false) {
        val hadProjection = mediaProjection != null
        clipSwappedPrimarySurface = false
        runCatching { clipVirtualDisplay?.release() }
        clipVirtualDisplay = null
        runCatching { virtualDisplay?.release() }
        virtualDisplay = null
        runCatching { imageReader?.close() }
        imageReader = null
        runCatching { mediaProjection?.stop() }
        mediaProjection = null
        virtualDisplayCreatedOnToken = false
        if (hadProjection) onProjectionStopped?.invoke()
        if (markReconsent) {
            requiresReconsent = true
        }
    }

    private fun captureSandboxBitmap(): Bitmap? {
        val v = sandboxViewProvider?.invoke() ?: return null
        if (v.width <= 0 || v.height <= 0) return null
        return runCatching {
            val scale = 0.5f
            val w = (v.width * scale).toInt().coerceAtLeast(120)
            val h = (v.height * scale).toInt().coerceAtLeast(160)
            val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
            val canvas = android.graphics.Canvas(bmp)
            canvas.scale(scale, scale)
            v.draw(canvas)
            bmp
        }.getOrNull()
    }

    fun captureScreenshot(): Map<String, Any?> {
        snapshot = null
        val handle = engineHandleProvider()
        val bmp = if (localSandboxCapture) {
            captureSandboxBitmap()
        } else {
            SensoryImageHasher.acquireLatestBitmap(imageReader)
        }
        if (bmp != null) {
            requiresReconsent = false
            lastHeuristicSummary = LocalScreenHeuristicAnalyzer.analyzeBitmap(bmp)
            val jpegB64 = encodeChatJpeg(bmp)
            snapshot = jpegB64
            val w = bmp.width
            val h = bmp.height
            bmp.recycle()
            return NativeEngine.executeRpcMap(handle, "ui.multimodal", mapOf("action" to "screenshot", "width" to w, "height" to h, "base64_jpeg" to jpegB64))
        }
        if (!localSandboxCapture && mediaProjection == null) {
            requiresReconsent = true
        }
        return mapOf("ok" to false, "requires_reconsent" to requiresReconsent)
    }

    private val liveShareRunnable = object : Runnable {
        override fun run() {
            if (!isLiveSharing) return
            val hz = visionHz.coerceIn(1, 5)
            val bmp = if (localSandboxCapture) {
                captureSandboxBitmap()
            } else {
                SensoryImageHasher.acquireLatestBitmap(imageReader)
            }
            if (bmp != null) {
                lastHeuristicSummary = LocalScreenHeuristicAnalyzer.analyzeBitmap(bmp)
                if (!localSandboxCapture && ScreenShare.owner === this@AndroidSensoryController) {
                    ScreenLedges.readProjection(bmp)
                }
                val hash = SensoryImageHasher.computeDHash64FromBitmap(bmp)
                if (!hasLastDHash || SensoryImageHasher.hammingDistance64(lastDHash, hash) >= 4) {
                    lastDHash = hash
                    hasLastDHash = true
                    val b64 = SensoryImageHasher.bitmapToJpegBase64(bmp, 60)
                    ScreenShare.update(this@AndroidSensoryController, b64)
                    NativeEngine.executeRpcMap(
                        engineHandleProvider(),
                        "ui.multimodal",
                        mapOf("action" to "screenshare_frame", "active" to true, "fps" to hz, "width" to bmp.width, "height" to bmp.height, "dhash_hex" to hash.toULong().toString(16), "base64_jpeg" to b64),
                    )
                }
                bmp.recycle()
            }
            if (isLiveSharing) {
                val intervalMs = (1000L / hz).coerceIn(200L, 1000L)
                mainHandler.postDelayed(this, intervalMs)
            }
        }
    }

    fun startLiveScreenShare(hz: Int = visionHz): Boolean {
        if (!localSandboxCapture && mediaProjection == null) return false
        visionHz = hz.coerceIn(1, 5)
        ScreenShare.start(this)
        isLiveSharing = true
        hasLastDHash = false
        mainHandler.removeCallbacks(liveShareRunnable)
        NativeEngine.executeRpcMap(engineHandleProvider(), "ui.multimodal", mapOf("action" to "live_screenshare", "active" to true, "fps" to visionHz))
        mainHandler.post(liveShareRunnable)
        return true
    }

    fun stopLiveScreenShare() {
        val wasSharing = isLiveSharing
        isLiveSharing = false
        ScreenShare.stop(this)
        mainHandler.removeCallbacks(liveShareRunnable)
        NativeEngine.executeRpcMap(engineHandleProvider(), "ui.multimodal", mapOf("action" to "live_screenshare", "active" to false, "fps" to visionHz))
        if (wasSharing) {
            stopMediaProjectionInternal(markReconsent = true)
            onLiveStreamStopped?.invoke()
        }
    }

    fun toggleLiveScreenShare(): Boolean {
        return if (isLiveSharing) {
            stopLiveScreenShare()
            false
        } else {
            startLiveScreenShare(visionHz)
        }
    }

    fun toggleClipCapture(): Boolean = if (isRecordingClip) { stopClipCapture(); false } else startClipCapture()

    private fun startClipCapture(): Boolean {
        pruneStaleClipCache(maxAgeMs = 60_000L)
        clipSwappedPrimarySurface = false
        val mp = mediaProjection
        // Android 14+ (API 34+) forbids calling createVirtualDisplay() more than once per MediaProjection token
        // and auto-stops the entire token on a second call. On API 34+, we swap the single active VirtualDisplay
        // onto MediaRecorder's H.264 surface for the duration of the clip and restore ImageReader's surface on stop!
        if (mp != null && canCaptureScreenVideoOnCurrentToken()) {
            val dm = context.resources.displayMetrics
            val vidW = alignVideoDimension(dm.widthPixels / 2, 240)
            val vidH = alignVideoDimension(dm.heightPixels / 2, 368)
            val vidFile = File(context.cacheDir, "ghost_clip_${System.currentTimeMillis()}.mp4")
            val vidRec = runCatching { if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) MediaRecorder(context) else @Suppress("DEPRECATION") MediaRecorder() }.getOrNull()
            if (vidRec != null) {
                var vd: VirtualDisplay? = null
                try {
                    vidRec.setVideoSource(MediaRecorder.VideoSource.SURFACE)
                    vidRec.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
                    vidRec.setVideoEncoder(MediaRecorder.VideoEncoder.H264)
                    vidRec.setVideoSize(vidW, vidH)
                    vidRec.setVideoFrameRate(24)
                    vidRec.setVideoEncodingBitRate(1_500_000)
                    vidRec.setOutputFile(vidFile.absolutePath)
                    vidRec.prepare()
                    if (canReuseMediaProjectionForSecondDisplay()) {
                        vd = mp.createVirtualDisplay("GhostNShellClipCapture", vidW, vidH, dm.densityDpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, vidRec.surface, null, mainHandler)
                        virtualDisplayCreatedOnToken = true
                        clipVirtualDisplay = vd
                    } else {
                        val primaryVd = virtualDisplay ?: throw IllegalStateException("Primary VirtualDisplay unavailable")
                        primaryVd.resize(vidW, vidH, dm.densityDpi)
                        primaryVd.setSurface(vidRec.surface)
                        clipSwappedPrimarySurface = true
                    }
                    requiresReconsent = false
                    vidRec.start()
                    mediaRecorder = vidRec; activeClipFile = vidFile; clipStartMs = System.currentTimeMillis(); isRecordingClip = true
                    return true
                } catch (_: Throwable) {
                    if (clipSwappedPrimarySurface) {
                        clipSwappedPrimarySurface = false
                        runCatching {
                            virtualDisplay?.resize(primaryCaptureWidth, primaryCaptureHeight, dm.densityDpi)
                            virtualDisplay?.setSurface(imageReader?.surface)
                        }
                    }
                    runCatching { vd?.release() }; runCatching { vidRec.release() }; runCatching { vidFile.delete() }
                }
            }
        }
        stopMediaProjectionInternal(markReconsent = true)
        notice("Screen recording could not start.")
        return false
    }

    fun stopClipCapture() {
        val rec = mediaRecorder ?: return
        mediaRecorder = null
        isRecordingClip = false
        val swappedPrimary = clipSwappedPrimarySurface
        clipSwappedPrimarySurface = false
        runCatching { clipVirtualDisplay?.release() }
        clipVirtualDisplay = null
        val saved = runCatching { rec.stop() }.isSuccess
        runCatching { rec.release() }
        if (swappedPrimary) {
            val dm = context.resources.displayMetrics
            runCatching {
                virtualDisplay?.resize(primaryCaptureWidth, primaryCaptureHeight, dm.densityDpi)
                virtualDisplay?.setSurface(imageReader?.surface)
            }
        }
        val durSec = if (clipStartMs > 0L) ((System.currentTimeMillis() - clipStartMs).coerceAtLeast(500L)) / 1000.0 else 0.5
        clipStartMs = 0L
        val clipFile = activeClipFile
        activeClipFile = null
        stopMediaProjectionInternal(markReconsent = true)
        val bytes = clipFile?.length() ?: 0L
        runCatching { clipFile?.delete() }
        pruneStaleClipCache(maxAgeMs = 0L)
        if (!saved || bytes == 0L) return notice("The screen clip was empty.")
        NativeEngine.executeRpcMap(engineHandleProvider(), "ui.multimodal", mapOf("action" to "screen_recording", "duration_secs" to durSec, "byte_size" to bytes))
    }

    fun release() {
        snapshot = null
        if (isLiveSharing) stopLiveScreenShare()
        stopMicVoice()
        if (isRecordingClip) stopClipCapture()
        pruneStaleClipCache(maxAgeMs = 0L)
        runCatching { clipVirtualDisplay?.release() }
        clipVirtualDisplay = null
        runCatching { speechRecognizer?.destroy() }
        speechRecognizer = null
        stopMediaProjectionInternal(markReconsent = false)
    }

    companion object {
        private val VOICE_DANCE_RE = Regex("\\bdance\\b")
        private val VOICE_POPCORN_RE = Regex("\\bpopcorn\\b")
        private val VOICE_JUMP_RE = Regex("\\bjump\\b")
        private val VOICE_SIT_RE = Regex("\\bsit\\b")
        private val VOICE_SLEEP_RE = Regex("\\b(?:sleep|snooze)\\b")
        private val VOICE_CENTER_RE = Regex("\\bcenter\\b")

        fun alignVideoDimension(rawPx: Int, minPx: Int = 240): Int {
            val safeMin = ((minPx.coerceAtLeast(16) + 15) / 16) * 16
            return (((rawPx.coerceAtLeast(safeMin) + 8) / 16) * 16).coerceAtLeast(safeMin)
        }

        fun computeDHash64FromBitmap(bmp: Bitmap): Long = SensoryImageHasher.computeDHash64FromBitmap(bmp)
        fun computeDHash64FromLuminance(grid9x8: IntArray): Long = SensoryImageHasher.computeDHash64FromLuminance(grid9x8)
        fun hammingDistance64(a: Long, b: Long): Int = SensoryImageHasher.hammingDistance64(a, b)
    }
}
