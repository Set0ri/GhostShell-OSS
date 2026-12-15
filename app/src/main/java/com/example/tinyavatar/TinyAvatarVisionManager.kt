package com.example.tinyavatar

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.media.projection.MediaProjection
import android.util.Base64
import android.util.Log
import androidx.compose.ui.platform.ComposeView
import com.example.data.ChatMessage
import com.example.data.CompanionProfile
import com.example.data.CompanionRepository
import com.example.network.GeminiBrain
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import java.io.ByteArrayOutputStream

class TinyAvatarVisionManager(
    private val service: TinyAvatar,
    private val scope: CoroutineScope,
    private val repository: CompanionRepository,
    private val geminiBrain: GeminiBrain,
    private val profileStateFlow: MutableStateFlow<CompanionProfile>,
    private val loadingBrainSpeechFlow: MutableStateFlow<Boolean>,
    private val bubbleSpeechTextFlow: MutableStateFlow<String>,
    private val showBubbleFlow: MutableStateFlow<Boolean>,
    private val isBubbleCollapsedFlow: MutableStateFlow<Boolean>,
    private val attachedImageBase64Flow: MutableStateFlow<String?>,
    private val attachedImageBitmapFlow: MutableStateFlow<Bitmap?>,
    private val visionModeFlow: MutableStateFlow<String>,
    private val visionHzFlow: MutableStateFlow<Int>,
    private val isVisionActiveFlow: MutableStateFlow<Boolean>,
    private val useLocalCaptureFlow: MutableStateFlow<Boolean>,
    private val onSetSpeechTicks: (Int) -> Unit
) {
    private var continuousSession: ScreenCaptureEngine.ContinuousSession? = null
    @Volatile
    private var latestCapturedScreenBase64: String? = null
    private var visionLoopJob: Job? = null
    private var clipJob: Job? = null
    private var clipDraft: java.lang.ref.WeakReference<Bitmap>? = null
    private var clipOwner: String? = null

    init {
        GhostShellEngineHub.permissionGate.onPrivacyShieldChange("overlay-clip") { paused ->
            if (paused) scope.launch(Dispatchers.Main.immediate) {
                ScreenshotHelperActivity.cancel(service)
                cancelClip()
                clearClipDraft()
            }
        }
    }

    fun dispose() {
        GhostShellEngineHub.permissionGate.offPrivacyShieldChange("overlay-clip")
        cancelClip()
    }

    fun cancelClip() {
        clipJob?.cancel()
    }

    private fun clearClipDraft() {
        if (attachedImageBitmapFlow.value != null && attachedImageBitmapFlow.value === clipDraft?.get()) {
            attachedImageBase64Flow.value = null
            attachedImageBitmapFlow.value = null
            service.updateSatelliteWindows()
        }
        clipDraft = null
        clipOwner = null
    }

    fun allowDraft(): Boolean {
        if (attachedImageBitmapFlow.value == null || attachedImageBitmapFlow.value !== clipDraft?.get()) return true
        if (clipOwner == service.selectedShellId && evaluateUserScreenCaptureGate("video")) return true
        clearClipDraft()
        return false
    }

    private fun clipStatus(message: String) {
        bubbleSpeechTextFlow.value = message
        showBubbleFlow.value = true
        isBubbleCollapsedFlow.value = false
        onSetSpeechTicks(260)
        service.updateSatelliteWindows()
    }

    fun toggleClip() {
        if (clipJob != null) {
            cancelClip()
            clipStatus("Clip cancelled.")
            return
        }
        if (attachedImageBase64Flow.value != null) {
            clipStatus("Send or remove the current attachment first.")
            return
        }
        if (!evaluateUserScreenCaptureGate("video")) return
        val owner = service.selectedShellId
        val local = useLocalCaptureFlow.value
        val shared = continuousSession
        if (local || shared != null) {
            recordClip(owner, local, shared, null)
        } else if (service.projectionForeground) {
            clipStatus("Finish the current screen capture first.")
        } else {
            ScreenshotHelperActivity.request(service) { projection ->
                if (projection == null) clipStatus("Screen clip cancelled.")
                else recordClip(owner, false, null, projection)
            }
        }
    }

    // Match the desktop clip format. The Android composer accepts a single
    // image, so place the four keyframes in reading order in a draft.
    private fun recordClip(owner: String, local: Boolean, shared: ScreenCaptureEngine.ContinuousSession?, projection: MediaProjection?) {
        var session: ScreenCaptureEngine.ContinuousSession? = shared
        fun allowed() = service.selectedShellId == owner && !service.isSnoozedFlow.value &&
            (shared == null || shared === continuousSession) && local == useLocalCaptureFlow.value &&
            evaluateUserScreenCaptureGate("video")

        val job = scope.launch(Dispatchers.Main.immediate) {
            try {
                if (!allowed()) return@launch
                if (projection != null) {
                    session = ScreenCaptureEngine.ContinuousSession(projection, service.resources.displayMetrics) { stopped ->
                        scope.launch { if (session === stopped) cancelClip() }
                    }
                    if (session?.init() != true) {
                        clipStatus("Screen recording could not start.")
                        return@launch
                    }
                }
                val paint = Paint(Paint.FILTER_BITMAP_FLAG)
                var sheet: Bitmap? = null
                val complete = sampleScreenClip(android.os.SystemClock::elapsedRealtime, capture = {
                    if (!allowed()) return@sampleScreenClip null
                    val frame = if (local) service.getComposeViewForCapture()?.let(::localFrame)
                    else withTimeoutOrNull(2000L) {
                        var next = session?.captureFrame()
                        while (next == null) {
                            delay(50)
                            next = session?.captureFrame()
                        }
                        next
                    }
                    if (frame == null) clipStatus("Could not read the screen. Try recording again.")
                    frame
                }) { index, frame ->
                    if (index == 0) {
                        service.isRecordingClipFlow.value = true
                        val scale = minOf(1f, 960f / maxOf(frame.width, frame.height))
                        sheet = Bitmap.createBitmap(2 * (frame.width * scale).toInt().coerceAtLeast(1),
                            2 * (frame.height * scale).toInt().coerceAtLeast(1), Bitmap.Config.ARGB_8888)
                    }
                    val image = checkNotNull(sheet)
                    val w = image.width / 2
                    val h = image.height / 2
                    val x = (index % 2) * w
                    val y = (index / 2) * h
                    Canvas(image).drawBitmap(frame, null, Rect(x, y, x + w, y + h), paint)
                    frame.recycle()
                }
                if (!complete) return@launch
                val image = checkNotNull(sheet)
                val encoded = withContext(Dispatchers.Default) {
                    val bytes = ByteArrayOutputStream()
                    check(image.compress(Bitmap.CompressFormat.JPEG, 85, bytes))
                    Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP)
                }
                if (!allowed()) return@launch
                if (attachedImageBase64Flow.value != null) {
                    clipStatus("Clip discarded to keep your newer attachment.")
                    return@launch
                }
                clipDraft = java.lang.ref.WeakReference(image)
                clipOwner = owner
                attachedImageBitmapFlow.value = image
                attachedImageBase64Flow.value = encoded
                service.activeSubmenuFlow.value = "TALK"
                service.showMenuFlow.value = false
                service.showTrayFlow.value = false
                service.trayModeFlow.value = ""
                clipStatus("8s clip attached. Review the four frames before sending.")
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.e("TinyAvatarVisionManager", "Screen clip failed", e)
                clipStatus("Screen clip failed. Try again.")
            } finally {
                if (projection != null) {
                    session?.cleanup() ?: projection.stop()
                    session = null
                    TinyAvatarNotificationManager.demoteFromMediaProjection(service)
                }
                service.isRecordingClipFlow.value = false
            }
        }
        clipJob = job
        job.invokeOnCompletion { if (clipJob === job) clipJob = null }
    }

    private fun evaluateUserScreenCaptureGate(modalityId: String = "screenshot"): Boolean {
        val verdict = GhostShellEngineHub.permissionGate.evaluateAccess(
            modalityId = modalityId,
            activeWindowOrPackage = GhostShellEngineHub.worldBlackboard.spatial.activeWindowTitle,
            userInitiated = true
        )
        if (!verdict.allowed) {
            bubbleSpeechTextFlow.value = verdict.message
            showBubbleFlow.value = true
            isBubbleCollapsedFlow.value = false
            onSetSpeechTicks(260)
            service.updateSatelliteWindows()
            return false
        }
        return true
    }

    private fun ingestFrameIntoSensoryHub(encodedBase64: String, userInitiated: Boolean) {
        val hub = GhostShellEngineHub
        if (hub.permissionGate.privacyShieldPaused) return

        // Feed ephemeral 4s @ 3fps RAM rolling video buffer when video modality is enabled & permitted
        if (hub.resourceGovernor.isChannelActive("video")) {
            runCatching {
                hub.sensoryRegistry.capture(
                    "video",
                    SensoryCaptureOptions(userInitiated = userInitiated, payloadBase64 = encodedBase64)
                )
            }
        }
        // Feed LiveShare delta-gated co-viewing stream when enabled
        if (hub.resourceGovernor.isChannelActive("liveshare")) {
            runCatching {
                hub.sensoryRegistry.capture(
                    "liveshare",
                    SensoryCaptureOptions(userInitiated = userInitiated, payloadBase64 = encodedBase64)
                )
            }
        }
    }

    fun startVisionSharingFlow() {
        if (clipJob != null) {
            clipStatus("Stop the clip before starting another capture.")
            return
        }
        val mode = visionModeFlow.value
        val modalityToCheck = if (mode == "ONESHOT") "screenshot" else "liveshare"
        // Allow user-initiated ONESHOT or live screen sharing unless Privacy Shutter / DENIED blocks it
        if (!evaluateUserScreenCaptureGate(modalityToCheck)) {
            isVisionActiveFlow.value = false
            return
        }
        when (mode) {
            "ONESHOT" -> {
                bubbleSpeechTextFlow.value = "Capturing screen snapshot..."
                showBubbleFlow.value = true
            }
            "SHARE_APP" -> {
                bubbleSpeechTextFlow.value = "Starting One App sharing (choose 'A single app' in the system prompt)"
                showBubbleFlow.value = true
            }
            else -> {
                bubbleSpeechTextFlow.value = "Starting Full Screen sharing (choose 'Entire screen' in the system prompt)"
                showBubbleFlow.value = true
            }
        }

        if (useLocalCaptureFlow.value) {
            if (visionModeFlow.value == "ONESHOT") {
                triggerLocalOverlayCapture(service.getComposeViewForCapture())
            } else {
                isVisionActiveFlow.value = true
                startLocalVisionLoop()
            }
        } else {
            val owner = service.selectedShellId
            ScreenshotHelperActivity.request(service) { projection ->
                if (projection != null && (service.selectedShellId != owner || service.isSnoozedFlow.value ||
                        !evaluateUserScreenCaptureGate(modalityToCheck))) {
                    projection.stop()
                    TinyAvatarNotificationManager.demoteFromMediaProjection(service)
                } else {
                    service.onVisionPermissionResult(mode, projection)
                }
            }
        }
    }

    fun triggerScreenshotNow() {
        if (!evaluateUserScreenCaptureGate("screenshot")) return
        val session = continuousSession
        if (session != null) {
            val bitmap = session.captureFrame()
            if (bitmap != null) {
                scope.launch(Dispatchers.Default) {
                    val stream = ByteArrayOutputStream()
                    bitmap.compress(Bitmap.CompressFormat.JPEG, 85, stream)
                    val base64 = Base64.encodeToString(stream.toByteArray(), Base64.NO_WRAP)
                    ingestFrameIntoSensoryHub(base64, userInitiated = true)
                    withContext(Dispatchers.Main) {
                        analyzeScreenFrame(base64, bitmap)
                    }
                }
                return
            }
        }
        visionModeFlow.value = "ONESHOT"
        val p = service.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
        p.edit().putString("companion_vision_mode", "ONESHOT").apply()
        startVisionSharingFlow()
    }

    fun startShareScreen() {
        visionModeFlow.value = "SHARE_SCREEN"
        val p = service.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
        p.edit().putString("companion_vision_mode", "SHARE_SCREEN").apply()
        startVisionSharingFlow()
    }

    fun startShareApp() {
        visionModeFlow.value = "SHARE_APP"
        val p = service.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
        p.edit().putString("companion_vision_mode", "SHARE_APP").apply()
        startVisionSharingFlow()
    }

    fun stopVisionSharingFlow() {
        cleanupContinuousSharing()
    }

    fun restartVisionSharing() {
        if (isVisionActiveFlow.value) {
            visionLoopJob?.cancel()
            if (useLocalCaptureFlow.value) {
                startLocalVisionLoop()
            } else {
                startVisionLoop()
            }
        }
    }

    fun initContinuousSharing(projection: MediaProjection): Boolean {
        Log.d("TinyAvatarVisionManager", "[DEBUG] initContinuousSharing - Starting continuous sharing session")
        cleanupContinuousSharing(keepProjectionType = true)

        val dm = service.resources.displayMetrics
        val session = ScreenCaptureEngine.ContinuousSession(projection, dm) { stopped ->
            scope.launch(Dispatchers.Main) {
                if (continuousSession === stopped) service.stopVisionSharing()
            }
        }
        if (session.init()) {
            continuousSession = session
            Log.i("TinyAvatarVisionManager", "[SUCCESS] initContinuousSharing - Continuous session initialized successfully")
            return true
        } else {
            Log.e("TinyAvatarVisionManager", "[ERROR] initContinuousSharing - Failed to initialize continuous session")
            session.cleanup()
            TinyAvatarNotificationManager.demoteFromMediaProjection(service)
            return false
        }
    }

    private fun grantLiveSession() {
        val gate = GhostShellEngineHub.permissionGate
        if (gate.getPermission("liveshare") == SensoryPermissionState.UNASKED) {
            gate.setPermission("liveshare", SensoryPermissionState.SESSION_ONLY)
        }
    }

    fun startVisionLoop() {
        grantLiveSession()
        visionLoopJob?.cancel()
        visionLoopJob = scope.launch(Dispatchers.Default) {
            var lastAnalysisTime = 0L
            var lastCapturedBase64: String? = null

            while (isActive && isVisionActiveFlow.value) {
                val hz = visionHzFlow.value.coerceIn(1, 3)
                val delayMs = 1000L / hz

                delay(delayMs)

                if (GhostShellEngineHub.permissionGate.privacyShieldPaused) {
                    lastCapturedBase64 = null
                    latestCapturedScreenBase64 = null
                    continue
                }

                val session = continuousSession
                if (session != null) {
                    val bitmap = session.captureFrame()
                    if (bitmap != null) {
                        try {
                            val outputStream = ByteArrayOutputStream()
                            bitmap.compress(Bitmap.CompressFormat.JPEG, 70, outputStream)
                            val bytes = outputStream.toByteArray()
                            val encoded = Base64.encodeToString(bytes, Base64.NO_WRAP)
                            lastCapturedBase64 = encoded
                            latestCapturedScreenBase64 = encoded
                            ingestFrameIntoSensoryHub(encoded, userInitiated = false)
                        } finally {
                            bitmap.recycle()
                        }
                    }
                }

                val currentTime = System.currentTimeMillis()
                if (lastCapturedBase64 != null && !loadingBrainSpeechFlow.value && (currentTime - lastAnalysisTime >= 8000L)) {
                    lastAnalysisTime = currentTime
                    val base64ToUse = lastCapturedBase64
                    withContext(Dispatchers.Main) {
                        analyzeScreenFrame(base64ToUse)
                    }
                }
            }
        }
    }

    fun analyzeScreenFrame(base64Image: String, previewBitmap: Bitmap? = null) {
        scope.launch {
            loadingBrainSpeechFlow.value = true
            attachedImageBase64Flow.value = base64Image
            if (previewBitmap != null) {
                attachedImageBitmapFlow.value = previewBitmap
            } else {
                try {
                    val bytes = Base64.decode(base64Image, Base64.DEFAULT)
                    val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                    if (bmp != null) {
                        attachedImageBitmapFlow.value = bmp
                    }
                } catch (_: Exception) {}
            }
            bubbleSpeechTextFlow.value = "Screenshot captured. Analyzing screen..."
            showBubbleFlow.value = true
            isBubbleCollapsedFlow.value = false
            onSetSpeechTicks(300)
            service.updateSatelliteWindows()

            val bmpToUse = previewBitmap ?: attachedImageBitmapFlow.value ?: try {
                val bytes = Base64.decode(base64Image, Base64.DEFAULT)
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
            } catch (_: Exception) { null }

            val profile = profileStateFlow.value
            val modeLabel = if (visionModeFlow.value == "SHARE_APP") "one active app window" else "entire screen"
            val prompt = "Look at this screenshot of my screen ($modeLabel). What am I looking at or doing, and what witty, encouraging, or helpful observation, advice, or thought do you have?"

            val savedImageUri = try {
                if (bmpToUse != null && !bmpToUse.isRecycled) {
                    ImageStorageManager.saveBitmapToInternalStorage(service, bmpToUse)
                } else if (!base64Image.isNullOrBlank()) {
                    ImageStorageManager.saveBase64ToInternalStorage(service, base64Image)
                } else null
            } catch (e: Exception) {
                Log.w("TinyAvatarVisionManager", "Failed to cache screenshot to disk: ${e.message}")
                null
            }

            try {
                val consciousness = GhostShellEngineHub.getOrCreateConsciousness(profile.selectedShellId)
                runCatching {
                    val percept = GhostShellEngineHub.sensoryRegistry.capture(
                        "screenshot",
                        SensoryCaptureOptions(userInitiated = true, payloadBase64 = base64Image)
                    )
                    consciousness.feed(
                        ConsciousnessPacket(
                            type = "SCREENSHOT_CAPTURED",
                            origin = PerceptOrigin.EXTERNAL,
                            modality = "screenshot",
                            summary = percept.summary,
                            salience = percept.salience,
                            arousalDelta = 0.08,
                            drivesDelta = mapOf("curiosity" to 0.14)
                        )
                    )
                }
                val consciousnessContext = consciousness.samplePromptContext().formatPromptBlock()

                val replyText = geminiBrain.talkToAvatar(
                    userMessage = prompt,
                    companionLevel = 1,
                    friendshipTier = profile.name,
                    strength = 10,
                    wisdom = 10,
                    charisma = 10,
                    historicConversation = emptyList(),
                    base64Image = base64Image,
                    userName = profile.userName,
                    userPriorities = profile.userPriorities,
                    context = service,
                    decodedBitmap = bmpToUse,
                    consciousnessContext = consciousnessContext
                )

                val usrMsgObj = ChatMessage(isUser = true, text = "Screen Snapshot ($modeLabel)", imageUri = savedImageUri?.toString(), imageBase64 = null)
                val replyMsgObj = ChatMessage(isUser = false, text = replyText)
                repository.addChatMessage(usrMsgObj)
                repository.addChatMessage(replyMsgObj)

                bubbleSpeechTextFlow.value = replyText
                showBubbleFlow.value = true
                isBubbleCollapsedFlow.value = false
                onSetSpeechTicks(500)
                service.updateSatelliteWindows()
            } catch (e: Exception) {
                Log.e("TinyAvatarVisionManager", "[ERROR] analyzeScreenFrame - Cloud vision failed: ${e.message}", e)
                val fallbackText = if (bmpToUse != null) {
                    LocalScreenAnalyzer.analyze(service, bmpToUse, profile).summary
                } else {
                    "I saw your screen, but had trouble analyzing it: ${e.localizedMessage ?: "Please try again"}"
                }
                val usrMsgObj = ChatMessage(isUser = true, text = "Screen Snapshot ($modeLabel)", imageUri = savedImageUri?.toString(), imageBase64 = null)
                val replyMsgObj = ChatMessage(isUser = false, text = fallbackText)
                repository.addChatMessage(usrMsgObj)
                repository.addChatMessage(replyMsgObj)

                bubbleSpeechTextFlow.value = fallbackText
                showBubbleFlow.value = true
                isBubbleCollapsedFlow.value = false
                onSetSpeechTicks(500)
                service.updateSatelliteWindows()
            } finally {
                loadingBrainSpeechFlow.value = false
            }
        }
    }

    private fun localFrame(view: ComposeView): Bitmap? = try {
        Bitmap.createBitmap(view.width.coerceAtLeast(200), view.height.coerceAtLeast(200), Bitmap.Config.ARGB_8888)
            .also { view.draw(android.graphics.Canvas(it)) }
    } catch (e: Exception) {
        Log.e("TinyAvatarVisionManager", "Unable to capture the overlay", e)
        null
    }

    fun triggerLocalOverlayCapture(composeView: ComposeView?) {
        Log.d("TinyAvatarVisionManager", "[DEBUG] triggerLocalOverlayCapture - Initiating local secure sandbox capture")
        scope.launch(Dispatchers.Default) {
            try {
                if (composeView == null) {
                    withContext(Dispatchers.Main) {
                        bubbleSpeechTextFlow.value = "Local overlay is not fully initialized. Try again in a moment."
                        showBubbleFlow.value = true
                    }
                    return@launch
                }

                val bitmap = withContext(Dispatchers.Main) { localFrame(composeView) }

                if (bitmap == null) {
                    withContext(Dispatchers.Main) {
                        bubbleSpeechTextFlow.value = "Direct view capture unavailable on this device mode."
                        showBubbleFlow.value = true
                    }
                    return@launch
                }

                val outputStream = ByteArrayOutputStream()
                bitmap.compress(Bitmap.CompressFormat.JPEG, 70, outputStream)
                val bytes = outputStream.toByteArray()

                val base64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
                latestCapturedScreenBase64 = base64

                withContext(Dispatchers.Main) {
                    analyzeScreenFrame(base64, bitmap)
                }
            } catch (e: Exception) {
                Log.e("TinyAvatarVisionManager", "[ERROR] triggerLocalOverlayCapture - Failed to capture overlay view: ${e.message}", e)
                withContext(Dispatchers.Main) {
                    val name = profileStateFlow.value.name
                    bubbleSpeechTextFlow.value = "$name failed to grab screen view: ${e.message}"
                    showBubbleFlow.value = true
                }
            }
        }
    }

    fun startLocalVisionLoop() {
        grantLiveSession()
        Log.d("TinyAvatarVisionManager", "[DEBUG] startLocalVisionLoop - Spawning permission-less continuous capture loop")
        visionLoopJob?.cancel()
        visionLoopJob = scope.launch(Dispatchers.Default) {
            var lastAnalysisTime = 0L
            var lastCapturedBase64: String? = null

            while (isActive && isVisionActiveFlow.value) {
                val hz = visionHzFlow.value.coerceIn(1, 3)
                val delayMs = 1000L / hz

                delay(delayMs)

                if (GhostShellEngineHub.permissionGate.privacyShieldPaused) {
                    lastCapturedBase64 = null
                    latestCapturedScreenBase64 = null
                    continue
                }

                val view = service.getComposeViewForCapture()
                if (view != null) {
                    val bitmap: Bitmap? = withContext(Dispatchers.Main) {
                        try {
                            val width = view.width.coerceAtLeast(200)
                            val height = view.height.coerceAtLeast(200)
                            val bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
                            val canvas = android.graphics.Canvas(bmp)
                            view.draw(canvas)
                            bmp
                        } catch (e: Exception) {
                            Log.e("TinyAvatarVisionManager", "[ERROR] startLocalVisionLoop - error during main-thread draw: ${e.message}")
                            null
                        }
                    }
                    if (bitmap != null) {
                        try {
                            val outputStream = ByteArrayOutputStream()
                            bitmap.compress(Bitmap.CompressFormat.JPEG, 70, outputStream)
                            val bytes = outputStream.toByteArray()
                            val encoded = Base64.encodeToString(bytes, Base64.NO_WRAP)
                            lastCapturedBase64 = encoded
                            latestCapturedScreenBase64 = encoded
                            ingestFrameIntoSensoryHub(encoded, userInitiated = false)
                        } catch (e: Exception) {
                            Log.e("TinyAvatarVisionManager", "[ERROR] startLocalVisionLoop - compression failed: ${e.message}")
                        } finally {
                            bitmap.recycle()
                        }
                    }
                }

                val currentTime = System.currentTimeMillis()
                if (lastCapturedBase64 != null && !loadingBrainSpeechFlow.value && (currentTime - lastAnalysisTime >= 8000L)) {
                    lastAnalysisTime = currentTime
                    val base64ToUse = lastCapturedBase64
                    withContext(Dispatchers.Main) {
                        analyzeScreenFrame(base64ToUse)
                    }
                }
            }
        }
    }

    fun startImagePickerFlow() {
        Log.d("TinyAvatarVisionManager", "[DEBUG] startImagePickerFlow - launching ImagePickerHelperActivity")
        ImagePickerHelperActivity.onImageResult = { state ->
            scope.launch(Dispatchers.Main) {
                when (state) {
                    is AttachmentState.Success -> {
                        attachedImageBase64Flow.value = state.base64
                        attachedImageBitmapFlow.value = state.thumbnail
                        runCatching {
                            val percept = GhostShellEngineHub.sensoryRegistry.capture(
                                "attachment",
                                SensoryCaptureOptions(
                                    userInitiated = true,
                                    payloadBase64 = state.base64,
                                    fileName = "picked_image.jpg"
                                )
                            )
                            GhostShellEngineHub.getOrCreateConsciousness(profileStateFlow.value.selectedShellId).feed(
                                ConsciousnessPacket(
                                    type = "USER_ATTACHMENT",
                                    origin = PerceptOrigin.EXTERNAL,
                                    modality = "attachment",
                                    summary = percept.summary,
                                    salience = percept.salience,
                                    valenceDelta = 0.08,
                                    drivesDelta = mapOf("curiosity" to 0.12)
                                )
                            )
                        }
                        bubbleSpeechTextFlow.value = "Image attached."
                        showBubbleFlow.value = true
                    }
                    is AttachmentState.Error -> {
                        attachedImageBase64Flow.value = null
                        attachedImageBitmapFlow.value = null
                        bubbleSpeechTextFlow.value = "Attachment failed: ${state.message}"
                        showBubbleFlow.value = true
                    }
                    AttachmentState.Idle, AttachmentState.Processing -> {
                        // User dismissed or cancelled picker without selecting - do not show error bubble
                    }
                }
            }
        }
        val intent = Intent(service, ImagePickerHelperActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_MULTIPLE_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION or Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS
        }
        service.startActivity(intent)
    }

    fun triggerOneShotVision(projection: MediaProjection) {
        scope.launch(Dispatchers.Default) {
            Log.d("TinyAvatarVisionManager", "[DEBUG] triggerOneShotVision - Requesting captureCurrentScreenFrame from ScreenCaptureEngine")
            val result = ScreenCaptureEngine.captureCurrentScreenFrame(projection, service.resources.displayMetrics)

            withContext(Dispatchers.Main) {
                when (result) {
                    is CaptureResult.Success -> {
                        Log.i("TinyAvatarVisionManager", "[SUCCESS] triggerOneShotVision - Screen capture success!")
                        analyzeScreenFrame(result.base64, result.bitmap)
                    }
                    is CaptureResult.Failure -> {
                        Log.w("TinyAvatarVisionManager", "[WARNING] triggerOneShotVision - Screen capture failed: ${result.message}", result.throwable)
                        bubbleSpeechTextFlow.value = "Unable to capture screen snapshot (${result.message}). Please try again."
                        showBubbleFlow.value = true
                    }
                }
                val p = service.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                p.edit().putBoolean("companion_vision_active", false).apply()
                isVisionActiveFlow.value = false
                TinyAvatarNotificationManager.demoteFromMediaProjection(service)
            }
        }
    }

    fun cleanupContinuousSharing(keepProjectionType: Boolean = false) {
        cancelClip()
        val gate = GhostShellEngineHub.permissionGate
        if (gate.getPermission("liveshare") == SensoryPermissionState.SESSION_ONLY) {
            gate.setPermission("liveshare", SensoryPermissionState.UNASKED)
        }
        Log.d("TinyAvatarVisionManager", "[DEBUG] cleanupContinuousSharing - Cancelling loop job and clearing session")
        visionLoopJob?.cancel()
        visionLoopJob = null
        latestCapturedScreenBase64 = null
        try {
            continuousSession?.cleanup()
            continuousSession = null
        } catch (e: Exception) {
            Log.e("TinyAvatarVisionManager", "[ERROR] cleanupContinuousSharing - Error cleaning up: ${e.message}", e)
        }
        if (!keepProjectionType) TinyAvatarNotificationManager.demoteFromMediaProjection(service)
    }
}
