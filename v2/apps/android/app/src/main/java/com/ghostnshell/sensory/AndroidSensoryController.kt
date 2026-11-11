package com.ghostnshell.sensory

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
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.OpenableColumns
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import com.ghostnshell.NativeEngine
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.Base64
import java.util.Locale

class AndroidSensoryController(
    private val context: Context,
    private val engineHandleProvider: () -> Long,
    private val companionIdProvider: (() -> Int)?,
) {
    constructor(context: Context, engineHandleProvider: () -> Long) : this(context, engineHandleProvider, null)

    private val mainHandler = Handler(Looper.getMainLooper())
    private var speechRecognizer: SpeechRecognizer? = null
    var isMicListening: Boolean = false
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

    fun toggleMicVoice(onTranscript: (String) -> Unit = {}) {
        val handle = engineHandleProvider()
        if (isMicListening) {
            stopMicVoice()
            NativeEngine.executeRpcMap(handle, "ui.multimodal", mapOf("action" to "mic_set", "listening" to false))
            return
        }
        isMicListening = true
        NativeEngine.executeRpcMap(handle, "ui.multimodal", mapOf("action" to "mic_set", "listening" to true))
        mainHandler.post {
            try {
                if (!SpeechRecognizer.isRecognitionAvailable(context)) {
                    isMicListening = false
                    return@post
                }
                val sr = speechRecognizer ?: SpeechRecognizer.createSpeechRecognizer(context).also { speechRecognizer = it }
                sr.setRecognitionListener(object : RecognitionListener {
                    override fun onReadyForSpeech(params: Bundle?) {}
                    override fun onBeginningOfSpeech() {}
                    override fun onRmsChanged(rmsdB: Float) {}
                    override fun onBufferReceived(buffer: ByteArray?) {}
                    override fun onEndOfSpeech() { isMicListening = false }
                    override fun onError(error: Int) {
                        isMicListening = false
                        NativeEngine.executeRpcMap(handle, "ui.multimodal", mapOf("action" to "mic_set", "listening" to false))
                    }
                    override fun onResults(results: Bundle?) {
                        isMicListening = false
                        val spoken = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.trim().orEmpty()
                        if (spoken.isNotEmpty()) {
                            val consumed = onTranscriptOverride?.invoke(spoken) == true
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
                    putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault())
                    putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                }
                sr.startListening(intent)
            } catch (_: Throwable) {
                isMicListening = false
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
            else -> NativeEngine.executeRpcBg(handle, "talk_bar.send", withTarget(mapOf("message" to clean))) { res ->
                onSpokenChatReply?.invoke(res)
            }
        }
    }

    fun stopMicVoice() {
        isMicListening = false
        mainHandler.post { runCatching { speechRecognizer?.stopListening() } }
    }

    fun attachContentUri(uri: Uri): Map<String, Any?> {
        val handle = engineHandleProvider()
        val resolver = context.contentResolver
        val mime = resolver.getType(uri) ?: "application/octet-stream"
        var displayName = uri.lastPathSegment ?: "attachment.bin"
        runCatching {
            resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) {
                    val idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (idx >= 0) displayName = c.getString(idx) ?: displayName
                }
            }
        }
        val rawBytes = runCatching {
            resolver.openInputStream(uri)?.use { ins ->
                val out = ByteArrayOutputStream()
                val buf = ByteArray(8192)
                var total = 0
                while (total < 524_288) {
                    val n = ins.read(buf, 0, minOf(buf.size, 524_288 - total))
                    if (n <= 0) break
                    out.write(buf, 0, n)
                    total += n
                }
                out.toByteArray()
            } ?: ByteArray(0)
        }.getOrDefault(ByteArray(0))
        val b64 = Base64.getEncoder().encodeToString(rawBytes)
        return NativeEngine.executeRpcMap(
            handle,
            "ui.multimodal",
            mapOf("action" to "attach_file", "filename" to displayName, "mime_type" to mime, "byte_size" to rawBytes.size, "preview_base64" to b64.take(524_288)),
        )
    }

    fun createMediaProjectionIntent(): Intent? =
        (context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as? MediaProjectionManager)?.createScreenCaptureIntent()

    fun bindMediaProjection(resultCode: Int, data: Intent): Boolean {
        if (resultCode != Activity.RESULT_OK) return false
        return try {
            stopMediaProjectionInternal(markReconsent = false)
            val mgr = context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            val mp = mgr.getMediaProjection(resultCode, data) ?: return false
            mp.registerCallback(
                object : MediaProjection.Callback() {
                    override fun onStop() {
                        stopMediaProjectionInternal(markReconsent = true)
                    }
                },
                mainHandler,
            )
            mediaProjection = mp
            val dm = context.resources.displayMetrics
            val capW = (dm.widthPixels / 2).coerceAtLeast(240)
            val capH = (dm.heightPixels / 2).coerceAtLeast(360)
            primaryCaptureWidth = capW
            primaryCaptureHeight = capH
            val reader = ImageReader.newInstance(capW, capH, PixelFormat.RGBA_8888, 2)
            imageReader = reader
            virtualDisplay = mp.createVirtualDisplay("GhostNShellSensory", capW, capH, dm.densityDpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, reader.surface, null, mainHandler)
            virtualDisplayCreatedOnToken = true
            requiresReconsent = false
            true
        } catch (_: Throwable) {
            stopMediaProjectionInternal(markReconsent = true)
            false
        }
    }

    private fun stopMediaProjectionInternal(markReconsent: Boolean = false) {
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
        val handle = engineHandleProvider()
        val bmp = if (localSandboxCapture) {
            captureSandboxBitmap() ?: SensoryImageHasher.acquireLatestBitmap(imageReader)
        } else {
            SensoryImageHasher.acquireLatestBitmap(imageReader) ?: captureSandboxBitmap()
        }
        if (bmp != null) {
            requiresReconsent = false
            lastHeuristicSummary = LocalScreenHeuristicAnalyzer.analyzeBitmap(bmp)
            val jpegB64 = SensoryImageHasher.bitmapToJpegBase64(bmp, 70)
            val w = bmp.width
            val h = bmp.height
            bmp.recycle()
            return NativeEngine.executeRpcMap(handle, "ui.multimodal", mapOf("action" to "screenshot", "width" to w, "height" to h, "base64_jpeg" to jpegB64))
        }
        if (!localSandboxCapture && mediaProjection == null) {
            requiresReconsent = true
        }
        val dm = context.resources.displayMetrics
        val rpcRes = NativeEngine.executeRpcMap(handle, "ui.multimodal", mapOf("action" to "screenshot", "width" to dm.widthPixels, "height" to dm.heightPixels))
        return if (requiresReconsent) {
            LinkedHashMap(rpcRes).apply { put("requires_reconsent", true) }
        } else {
            rpcRes
        }
    }

    private val liveShareRunnable = object : Runnable {
        override fun run() {
            if (!isLiveSharing) return
            val hz = visionHz.coerceIn(1, 5)
            val bmp = if (localSandboxCapture) {
                captureSandboxBitmap() ?: SensoryImageHasher.acquireLatestBitmap(imageReader)
            } else {
                SensoryImageHasher.acquireLatestBitmap(imageReader) ?: captureSandboxBitmap()
            }
            if (bmp != null) {
                lastHeuristicSummary = LocalScreenHeuristicAnalyzer.analyzeBitmap(bmp)
                val hash = SensoryImageHasher.computeDHash64FromBitmap(bmp)
                if (!hasLastDHash || SensoryImageHasher.hammingDistance64(lastDHash, hash) >= 4) {
                    lastDHash = hash
                    hasLastDHash = true
                    val b64 = SensoryImageHasher.bitmapToJpegBase64(bmp, 60)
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
        visionHz = hz.coerceIn(1, 5)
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
        mainHandler.removeCallbacks(liveShareRunnable)
        NativeEngine.executeRpcMap(engineHandleProvider(), "ui.multimodal", mapOf("action" to "live_screenshare", "active" to false, "fps" to visionHz))
        if (wasSharing) {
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
        val outFile = File(context.cacheDir, "ghost_clip_${System.currentTimeMillis()}.m4a")
        val recorder = runCatching { if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) MediaRecorder(context) else @Suppress("DEPRECATION") MediaRecorder() }.getOrNull()
        return try {
            val rec = recorder ?: throw IllegalStateException("MediaRecorder unavailable")
            rec.setAudioSource(MediaRecorder.AudioSource.MIC)
            rec.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            rec.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            rec.setAudioSamplingRate(44_100)
            rec.setAudioEncodingBitRate(96_000)
            rec.setOutputFile(outFile.absolutePath)
            rec.prepare()
            rec.start()
            mediaRecorder = rec; activeClipFile = outFile; clipStartMs = System.currentTimeMillis(); isRecordingClip = true
            true
        } catch (_: Throwable) {
            runCatching { recorder?.release() }
            runCatching { outFile.delete() }
            NativeEngine.executeRpcMap(engineHandleProvider(), "ui.multimodal", mapOf("action" to "screen_recording", "duration_secs" to 3.0, "byte_size" to 48_000))
            false
        }
    }

    fun stopClipCapture() {
        val rec = mediaRecorder
        mediaRecorder = null
        isRecordingClip = false
        val swappedPrimary = clipSwappedPrimarySurface
        clipSwappedPrimarySurface = false
        runCatching { clipVirtualDisplay?.release() }
        clipVirtualDisplay = null
        runCatching { rec?.stop() }
        runCatching { rec?.release() }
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
        val bytes = clipFile?.length()?.takeIf { it > 0L }?.toInt() ?: 48_000
        runCatching { clipFile?.delete() }
        pruneStaleClipCache(maxAgeMs = 0L)
        NativeEngine.executeRpcMap(engineHandleProvider(), "ui.multimodal", mapOf("action" to "screen_recording", "duration_secs" to durSec, "byte_size" to bytes))
    }

    fun release() {
        isLiveSharing = false
        mainHandler.removeCallbacks(liveShareRunnable)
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
