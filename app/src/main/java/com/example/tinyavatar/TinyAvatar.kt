package com.example.tinyavatar

import android.app.Service
import android.content.Context
import com.example.ui.components.overlay.ShellUiRenderer
import com.example.ui.components.overlay.ShellRenderState
import com.example.ui.components.overlay.ShellRenderCallbacks
import com.example.ui.components.overlay.CloseTargetOverlay
import com.example.ui.components.overlay.MascotOverlayBox
import com.example.ui.components.overlay.ActionDockOverlayBox
import com.example.ui.components.overlay.DialogWingOverlayBox
import com.example.ui.components.overlay.CompanionLighting
import android.view.View
import android.content.res.Configuration
import android.content.Intent
import android.graphics.PixelFormat
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.os.IBinder
import android.util.Log
import android.view.Gravity
import android.view.MotionEvent
import android.view.WindowManager
import android.view.ViewTreeObserver
import android.widget.Toast
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.pointerInteropFilter
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.LifecycleRegistry
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.ViewModelStore
import androidx.lifecycle.ViewModelStoreOwner
import androidx.lifecycle.setViewTreeLifecycleOwner
import androidx.lifecycle.setViewTreeViewModelStoreOwner
import androidx.savedstate.SavedStateRegistry
import androidx.savedstate.SavedStateRegistryController
import androidx.savedstate.SavedStateRegistryOwner
import androidx.savedstate.setViewTreeSavedStateRegistryOwner
import com.example.MainActivity
import com.example.CrashHandler
import com.example.data.*
import com.example.network.GeminiBrain
import com.example.ui.components.AvatarSprite
import com.example.ui.components.AvatarState
import com.example.ui.components.CompanionActionRegistry
import com.example.ui.components.icons.CompanionVectorIcon
import com.example.ui.components.overlay.*
import com.example.ui.theme.AvatarCompanionTheme
import com.example.ui.theme.SpaceBlack
import android.content.SharedPreferences
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.PowerSettingsNew
import androidx.compose.material.icons.rounded.Cached
import androidx.compose.material.icons.filled.WbSunny
import androidx.compose.material.icons.filled.Badge
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Bedtime
import androidx.compose.material.icons.filled.Create
import androidx.compose.material.icons.filled.ExitToApp
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.combine
import kotlin.math.max
import kotlin.math.min

import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.nativeCanvas

class TinyAvatar : Service() {

    companion object {
        @Volatile var instance: TinyAvatar? = null
        val isRunningFlow = kotlinx.coroutines.flow.MutableStateFlow(false)

        fun isDeployed(): Boolean = instance != null || isRunningFlow.value
    }

    private lateinit var windowManager: WindowManager
    private var composeView: ComposeView? = null
    internal lateinit var layoutParams: WindowManager.LayoutParams
    
    val safeLayoutParams: WindowManager.LayoutParams?
        get() = if (::layoutParams.isInitialized) layoutParams else null
    
    private var telemetryComposeView: ComposeView? = null
    private var telemetryLayoutParams: WindowManager.LayoutParams? = null
    private var isTelemetryAdded = false
    
    private var lastAppliedX = -10000
    private var lastAppliedY = -10000
    private var lastAppliedW = -1
    private var lastAppliedH = -1
    private var lastAppliedGravity = -1
    
    private lateinit var db: CompanionDatabase
    private lateinit var repository: CompanionRepository
    private val scope = CoroutineScope(Dispatchers.Main + SupervisorJob())
    private val geminiBrain = GeminiBrain()

    data class WindowComposeState(
        val isExpanded: Boolean = false,
        val widthPx: Int = 0,
        val heightPx: Int = 0,
        val contentOffsetX: Int = 0,
        val contentOffsetY: Int = 0,
        val isOnRightHalf: Boolean = false,
        val isOnBottomHalf: Boolean = false,
        val isTrayOnRight: Boolean = true,
        val mascotAbsoluteX: Int = 0,
        val mascotAbsoluteY: Int = 0,
        val windowX: Int = 0,
        val windowY: Int = 0
    )

    // Overlay State flows
    private val profileStateFlow = MutableStateFlow<CompanionProfile>(CompanionProfile())
    internal val selectedShellId: String get() = profileStateFlow.value.selectedShellId
    private val loadingBrainSpeechFlow = MutableStateFlow(false)

    internal lateinit var pipeline: TinyAvatarAnimationPipeline

    internal fun initPipelineForTest() {
        if (!::pipeline.isInitialized) {
            pipeline = TinyAvatarAnimationPipeline(
                context = this,
                scope = scope,
                onUpdatePosition = { x, y -> updateOverlayPosition(x, y) }
            )
        }
    }

    internal val windowComposeStateFlow = MutableStateFlow(WindowComposeState())

    private val leftWallX: Int get() = pipeline.leftWallX
    private val rightWallX: Int get() = pipeline.rightWallX
    private val ceilingY: Int get() = pipeline.ceilingY

    internal var currentX: Int
        get() = pipeline.currentX
        set(value) { pipeline.currentX = value }

    internal var currentY: Int
        get() = pipeline.currentY
        set(value) { pipeline.currentY = value }

    internal var targetY: Int
        get() = pipeline.targetY
        set(value) { pipeline.targetY = value }

    private var overlayWidth: Int
        get() = pipeline.overlayWidth
        set(value) { pipeline.overlayWidth = value }

    private var overlayHeight: Int
        get() = pipeline.overlayHeight
        set(value) { pipeline.overlayHeight = value }

    @Volatile private var dragVelocityX = 0f
    @Volatile private var dragVelocityY = 0f
    private val velocityTracker = TinyAvatarVelocityTracker()

    internal var screenWidth: Int
        get() = pipeline.screenWidth
        set(value) { pipeline.screenWidth = value }

    internal var screenHeight: Int
        get() = pipeline.screenHeight
        set(value) { pipeline.screenHeight = value }

    // Character name parameter
    private var characterName = TinyAvatarConstants.DEFAULT_CHARACTER_NAME

    var multiShellCoordinator: MultiShellCoordinator? = null
        internal set

    @Volatile internal var isWindowExpanded = false
    @Volatile internal var useTouchableInsets = false

    internal var dockComposeView: ComposeView? = null
    internal var dockLayoutParams: WindowManager.LayoutParams? = null
    @Volatile internal var isDockAdded = false

    internal var dialogComposeView: ComposeView? = null
    internal var dialogLayoutParams: WindowManager.LayoutParams? = null
    @Volatile internal var isDialogAdded = false

    @Volatile private var actualWidthPx = 0
    @Volatile private var actualHeightPx = 0

    private fun resetAnimationTickCounters() {
        pipeline.resetAnimationTickCounters()
    }

    private var activeBehaviorName: String
        get() = pipeline.activeBehaviorName
        set(value) { pipeline.activeBehaviorName = value }

    internal var activeActionName: String
        get() = pipeline.activeActionName
        set(value) { pipeline.activeActionName = value }

    val isDraggingFlow get() = pipeline.isDraggingFlow
    var isDragging: Boolean
        get() = pipeline.isDragging
        set(value) { pipeline.isDragging = value }

    val isCloseTargetVisibleFlow = kotlinx.coroutines.flow.MutableStateFlow(false)

    val avatarStateFlow get() = pipeline.avatarStateFlow
    var avatarState: AvatarState
        get() = pipeline.avatarState
        set(value) { pipeline.avatarState = value }

    val walkingDirectionFlow get() = pipeline.walkingDirectionFlow
    var walkingDirection: Int
        get() = pipeline.walkingDirection
        set(value) { pipeline.walkingDirection = value }

    val walkFrameFlow get() = pipeline.walkFrameFlow
    var walkFrame: Int
        get() = pipeline.walkFrame
        set(value) { pipeline.walkFrame = value }

    val customActionNameFlow get() = pipeline.customActionNameFlow

    val bubbleSpeechTextFlow get() = pipeline.bubbleSpeechTextFlow
    val showBubbleFlow get() = pipeline.showBubbleFlow
    val muteLevelFlow get() = pipeline.muteLevelFlow
    val doNotDisturbFlow get() = pipeline.doNotDisturbFlow
    var doNotDisturb: Boolean
        get() = pipeline.doNotDisturb
        set(value) { pipeline.doNotDisturb = value }
    val bubbleStyleFlow get() = pipeline.bubbleStyleFlow
    val isBubbleCollapsedFlow get() = pipeline.isBubbleCollapsedFlow
    val showMenuFlow get() = pipeline.showMenuFlow
    val showTrayFlow get() = pipeline.showTrayFlow
    val trayModeFlow get() = pipeline.trayModeFlow
    val activeSubmenuFlow get() = pipeline.activeSubmenuFlow

    val isChillAutoModeFlow get() = pipeline.isChillAutoModeFlow
    var isChillAutoMode: Boolean
        get() = pipeline.isChillAutoMode
        set(value) { pipeline.isChillAutoMode = value }

    val sizeScaleFlow get() = pipeline.sizeScaleFlow
    var sizeScale: Float
        get() = pipeline.sizeScale
        set(value) { pipeline.sizeScale = value }

    val isDockedFlow get() = pipeline.isDockedFlow
    var isDocked: Boolean
        get() = pipeline.isDocked
        set(value) { pipeline.isDocked = value }

    val isSnoozedFlow get() = pipeline.isSnoozedFlow
    var isSnoozed: Boolean
        get() = pipeline.isSnoozed
        set(value) { pipeline.isSnoozed = value }

    val fpsFlow get() = pipeline.fpsFlow
    var fps: Int
        get() = pipeline.fps
        set(value) { pipeline.fps = value }

    val performanceModeFlow get() = pipeline.performanceModeFlow
    val hardwareBoostFlow get() = pipeline.hardwareBoostFlow

    val isShellTelemetryEnabledFlow get() = pipeline.isShellTelemetryEnabledFlow
    var isShellTelemetryEnabled: Boolean
        get() = pipeline.isShellTelemetryEnabled
        set(value) { pipeline.isShellTelemetryEnabled = value }

    val mascotScaleXFlow get() = pipeline.mascotScaleXFlow
    val mascotScaleYFlow get() = pipeline.mascotScaleYFlow
    val mascotRotationDegreesFlow get() = pipeline.mascotRotationDegreesFlow
    val mascotGaitBobYFlow get() = pipeline.mascotGaitBobYFlow

    private val isTestingCycleFlow = MutableStateFlow(false)
    private var autoTestJob: Job? = null
    private var permissionCheckFrameCounter = 0

    private var isManualActionMode = false
    private var activeActionSequenceIndex = 0

    val isVoiceListeningFlow = MutableStateFlow(false)
    val isLightingEnabledFlow = MutableStateFlow(true)
    val shellLightingOverridesFlow = MutableStateFlow<Map<String, Boolean>>(emptyMap())
    val isVoiceContinuousSessionFlow = MutableStateFlow(false)
    val chatInputTextFlow = MutableStateFlow("")
    private var continuousSpeechJob: Job? = null
    private var lastCommandExecutedTimestamp = 0L
    private var lastMascotTouchTimeMs = 0L
    @Volatile private var lastDockTouchTimeMs = 0L
    @Volatile private var lastDialogTouchTimeMs = 0L
    @Volatile private var isMascotTouchActive = false
    @Volatile private var menuWasOpenOnDown = false
    private var dockOutsideDismissJob: Job? = null
    private var dialogOutsideDismissJob: Job? = null

    private var speechTicksRemaining: Int
        get() = pipeline.speechTicksRemaining
        set(value) { pipeline.speechTicksRemaining = value }

    val hasUnreadChillMessageFlow = MutableStateFlow(false)
    val chillMessageTextFlow = MutableStateFlow("")

    // Canonical Shell UI Rig v2 State Flows & Cadence Trackers
    val unreadCountFlow = MutableStateFlow(0)
    val showL1aBadgeFlow = MutableStateFlow(false)
    val hoverModalEnabledFlow = MutableStateFlow(true)
    val isMascotHoveredFlow: MutableStateFlow<Boolean>
        get() = pipeline.isMascotHoveredFlow
    val isBubbleHoveredFlow = MutableStateFlow(false)
    val showSnoozePillFlow = MutableStateFlow(false)
    val snoozeZzzAlphaFlow = MutableStateFlow(1f)
    val bubbleTailOffsetDpFlow = MutableStateFlow(0f)
    val isBubbleTailOnTopFlow = MutableStateFlow(false)
    val isRecordingClipFlow = MutableStateFlow(false)
    val activeTreatKindFlow = MutableStateFlow("meat")
    val droppedCollectibleKindFlow = MutableStateFlow<String?>(null)
    val droppedCollectibleSeqFlow = MutableStateFlow(0)

    private var hoverDwellJob: Job? = null
    private var snoozeZzzJob: Job? = null
    private var rigCadenceJob: Job? = null
    private var collectibleDropJob: Job? = null
    private var clip8sJob: Job? = null

    @Volatile private var speechTtlRemainingMs: Long = 0L
    @Volatile private var l1aPhaseVisible: Boolean = true
    @Volatile private var l1aPhaseRemainingMs: Long = 0L
    @Volatile private var l1aRestStepIndex: Int = 0
    @Volatile private var unaddressedDismissCount: Int = 0
    @Volatile private var unreadSnoozeUntilElapsedMs: Long = 0L
    @Volatile private var userInitiatedBubbleActive: Boolean = false

    val isHoveringCloseTargetFlow = MutableStateFlow(false)
    val speechBubbleMeasuredHeightPxFlow = MutableStateFlow(0)
    private var closeTargetComposeView: ComposeView? = null

    // Screen sharing and continuous vision state variables
    private var continuousSession: ScreenCaptureEngine.ContinuousSession? = null
    @Volatile
    private var latestCapturedScreenBase64: String? = null
    private var visionLoopJob: Job? = null

    val isVisionActiveFlow = MutableStateFlow(false)
    val visionModeFlow = MutableStateFlow("ONESHOT")
    val visionHzFlow = MutableStateFlow(1)
    val useLocalCaptureFlow = MutableStateFlow(false)
    val attachedImageBase64Flow = MutableStateFlow<String?>(null)
    val attachedImageBitmapFlow = MutableStateFlow<android.graphics.Bitmap?>(null)

    // Lifecycle helper
    internal val serviceLifecycleOwner = CustomServiceLifecycleOwner()
    private lateinit var prefListener: SharedPreferences.OnSharedPreferenceChangeListener

    internal fun getMascotVisualSizePx(density: Float = resources.displayMetrics.density): Int {
        val currentScale = if (::pipeline.isInitialized) sizeScale else CompanionTheme.DEFAULT_SIZE_SCALE
        return (120f * currentScale.coerceIn(0.30f, 1.50f) * density).toInt().coerceAtLeast((36f * density).toInt())
    }

    internal fun getMascotHitSizePx(density: Float = resources.displayMetrics.density): Int {
        return maxOf((OverlayGeometry.MinMascotHitTarget.value * density).toInt(), getMascotVisualSizePx(density))
    }

    internal fun getMascotSidePadPx(density: Float = resources.displayMetrics.density): Int {
        return (OverlayGeometry.MascotSideHeadroom.value * density).toInt()
    }

    internal fun getMascotCrownPadPx(density: Float = resources.displayMetrics.density): Int {
        val mascotSizeDp = (getMascotVisualSizePx(density) / density).dp
        return (OverlayGeometry.mascotCrownHeadroomDp(mascotSizeDp).value * density).toInt()
    }

    internal fun getMascotBottomPadPx(density: Float = resources.displayMetrics.density): Int {
        return (8f * density).toInt()
    }

    internal fun getMascotWindowDimensionsPx(density: Float = resources.displayMetrics.density): Pair<Int, Int> {
        val visualPx = getMascotVisualSizePx(density)
        val w = visualPx + getMascotSidePadPx(density) * 2
        val h = visualPx + getMascotCrownPadPx(density) + getMascotBottomPadPx(density)
        return Pair(w, h)
    }

    internal fun onUnreadThoughtQueued() {
        if (doNotDisturbFlow.value || DialogueBubbleStyle.fromKey(bubbleStyleFlow.value) == DialogueBubbleStyle.HIDDEN) {
            unreadCountFlow.value = 0
            showL1aBadgeFlow.value = false
            return
        }
        unaddressedDismissCount = 0
        unreadSnoozeUntilElapsedMs = 0L
        l1aRestStepIndex = 0
        l1aPhaseVisible = true
        l1aPhaseRemainingMs = OverlayGeometry.L1A_INITIAL_PEEK_MS
        showL1aBadgeFlow.value = true
        requestInsetsUpdate()
    }

    internal fun acknowledgeUnreadToMessage() {
        val countWasPositive = unreadCountFlow.value > 0
        unreadCountFlow.value = 0
        unaddressedDismissCount = 0
        unreadSnoozeUntilElapsedMs = 0L
        if (::pipeline.isInitialized) {
            GhostShellEngineHub.worldAiDirector.acknowledgeShellSpeech(pipeline.activeShellId)
        }
        showL1aBadgeFlow.value = false
        isBubbleCollapsedFlow.value = false
        if (bubbleSpeechTextFlow.value.isBlank() && countWasPositive) {
            bubbleSpeechTextFlow.value = getQuoteForState(avatarStateFlow.value)
        }
        showBubbleFlow.value = true
        // Message-First Default: standalone L2 Message opens WITHOUT auto-opening L5 Talk Panel!
        activeSubmenuFlow.value = ""
        showMenuFlow.value = false
        showTrayFlow.value = false
        trayModeFlow.value = ""
        val ttlMs = OverlayGeometry.computeSpeechWordCountTtlMs(bubbleSpeechTextFlow.value)
        speechTtlRemainingMs = ttlMs
        speechTicksRemaining = ((ttlMs / 1000f) * 30f).toInt().coerceAtLeast(135)
        updateSatelliteWindows()
        requestInsetsUpdate()
    }

    internal fun triggerUnaddressedUnreadSnooze() {
        if (unreadCountFlow.value <= 0) return
        val backoffMs = OverlayGeometry.computeUnreadExponentialSnoozeMs(unaddressedDismissCount)
        unaddressedDismissCount = (unaddressedDismissCount + 1).coerceAtMost(10)
        unreadSnoozeUntilElapsedMs = android.os.SystemClock.elapsedRealtime() + backoffMs
        l1aPhaseVisible = false
        showL1aBadgeFlow.value = false
        requestInsetsUpdate()
    }

    internal fun enterDeepSnooze() {
        stopContinuousVoiceSession()
        showMenuFlow.value = false
        showTrayFlow.value = false
        trayModeFlow.value = ""
        activeSubmenuFlow.value = ""
        showBubbleFlow.value = false
        isBubbleCollapsedFlow.value = false
        bubbleSpeechTextFlow.value = ""
        unreadCountFlow.value = 0
        showL1aBadgeFlow.value = false
        speechTtlRemainingMs = 0L
        speechTicksRemaining = 0
        isMascotHoveredFlow.value = false

        // Drop unpinned wall/ceiling climbers cleanly to floor sleep pose
        if (!isDockedFlow.value && currentY < targetY) {
            currentY = targetY
            pipeline.floatY = currentY.toFloat()
            pipeline.syncCoordinates(currentX, currentY)
        }
        pipeline.throwVelocityX = 0f
        pipeline.throwVelocityY = 0f
        activeBehaviorName = "LieDown"
        activeActionName = "Sprawl"
        avatarState = AvatarState.IDLE
        isSnoozedFlow.value = true
        resetAnimationTickCounters()

        // Borderless 3-glyph Zzz sleep wave for 4800ms (fading out smoothly over final 750ms, then hidden)
        snoozeZzzJob?.cancel()
        showSnoozePillFlow.value = true
        snoozeZzzAlphaFlow.value = 1f
        snoozeZzzJob = scope.launch(Dispatchers.Main) {
            val totalMs = OverlayGeometry.SNOOZE_ZZZ_TOTAL_MS
            val fadeMs = OverlayGeometry.SNOOZE_ZZZ_FADEOUT_MS
            val holdMs = (totalMs - fadeMs).coerceAtLeast(0L)
            delay(holdMs)
            val steps = 15
            val stepMs = (fadeMs / steps).coerceAtLeast(16L)
            for (i in 1..steps) {
                if (!isSnoozedFlow.value) break
                snoozeZzzAlphaFlow.value = (1f - i.toFloat() / steps.toFloat()).coerceIn(0f, 1f)
                delay(stepMs)
            }
            showSnoozePillFlow.value = false
            snoozeZzzAlphaFlow.value = 0f
            requestInsetsUpdate()
        }

        updateOverlayPosition(currentX, currentY)
        updateSatelliteWindows()
        requestInsetsUpdate()
    }

    internal fun wakeFromSnoozeSilently(resumeFloorPatrol: Boolean = true) {
        if (!isSnoozedFlow.value) return
        snoozeZzzJob?.cancel()
        showSnoozePillFlow.value = false
        snoozeZzzAlphaFlow.value = 0f
        isSnoozedFlow.value = false
        showBubbleFlow.value = false
        isBubbleCollapsedFlow.value = false
        bubbleSpeechTextFlow.value = ""
        showMenuFlow.value = false
        showTrayFlow.value = false
        trayModeFlow.value = ""
        activeSubmenuFlow.value = ""
        speechTtlRemainingMs = 0L
        speechTicksRemaining = 0

        if (resumeFloorPatrol && !isDockedFlow.value) {
            avatarState = AvatarState.WALKING
            activeBehaviorName = "WalkAlongWorkAreaFloor"
            activeActionName = "Walk"
            pipeline.syncPreviousState(AvatarState.WALKING)
        } else {
            avatarState = AvatarState.IDLE
            activeBehaviorName = "StandUp"
            activeActionName = "Stand"
            pipeline.syncPreviousState(AvatarState.IDLE)
        }
        resetAnimationTickCounters()
        GhostShellEngineHub.getOrCreateConsciousness(pipeline.activeShellId).feed(
            ConsciousnessPacket(
                type = "USER_WAKE",
                origin = PerceptOrigin.EXTERNAL,
                summary = "User woke sleeping companion into calm patrol",
                salience = 0.68,
                valenceDelta = 0.10,
                arousalDelta = 0.12
            )
        )
        updateSatelliteWindows()
        requestInsetsUpdate()
    }

    private fun startRigCadenceTicker() {
        rigCadenceJob?.cancel()
        rigCadenceJob = scope.launch(Dispatchers.Main) {
            val tickMs = 100L
            while (true) {
                delay(tickMs)
                if (isSnoozedFlow.value) continue

                // 1. Word-count L2 Speech TTL (`clamp(3.5 + 0.38 * words, 4.5, 12.0)s`)
                // Paused while hovered, thinking/streaming, chatOpen (`TALK`), or wingOpen (`showMenu`)
                if (showBubbleFlow.value && bubbleSpeechTextFlow.value.isNotBlank()) {
                    val ttlPaused = isBubbleHoveredFlow.value ||
                        isMascotHoveredFlow.value ||
                        loadingBrainSpeechFlow.value ||
                        activeSubmenuFlow.value == "TALK" ||
                        showMenuFlow.value ||
                        isVoiceContinuousSessionFlow.value
                    if (!ttlPaused && speechTtlRemainingMs > 0L) {
                        speechTtlRemainingMs = (speechTtlRemainingMs - tickMs).coerceAtLeast(0L)
                        if (speechTtlRemainingMs <= 0L) {
                            showBubbleFlow.value = false
                            speechTicksRemaining = 0
                            updateSatelliteWindows()
                            requestInsetsUpdate()
                        }
                    }
                }

                // 2. L1a Intermittent Peek Cadence (5.2s initial -> 12/20/33/45s rest -> 3.8s reminder; +3.2s hover hold)
                if (!doNotDisturbFlow.value && unreadCountFlow.value > 0 && !showBubbleFlow.value && activeSubmenuFlow.value != "TALK") {
                    val nowElapsed = android.os.SystemClock.elapsedRealtime()
                    if (unreadSnoozeUntilElapsedMs > nowElapsed) {
                        if (showL1aBadgeFlow.value) {
                            showL1aBadgeFlow.value = false
                            requestInsetsUpdate()
                        }
                    } else {
                        if (unreadSnoozeUntilElapsedMs != 0L) {
                            unreadSnoozeUntilElapsedMs = 0L
                            l1aPhaseVisible = true
                            l1aPhaseRemainingMs = OverlayGeometry.L1A_REMINDER_PEEK_MS
                            showL1aBadgeFlow.value = true
                            requestInsetsUpdate()
                        } else if (isMascotHoveredFlow.value) {
                            if (l1aPhaseVisible) {
                                l1aPhaseRemainingMs = maxOf(l1aPhaseRemainingMs, OverlayGeometry.L1A_HOVER_HOLD_MS)
                            }
                        } else {
                            l1aPhaseRemainingMs -= tickMs
                            if (l1aPhaseRemainingMs <= 0L) {
                                if (l1aPhaseVisible) {
                                    l1aPhaseVisible = false
                                    val restSteps = OverlayGeometry.L1A_REST_INTERVALS_MS
                                    val stepIdx = l1aRestStepIndex.coerceIn(0, restSteps.lastIndex)
                                    l1aPhaseRemainingMs = restSteps[stepIdx]
                                    if (l1aRestStepIndex < restSteps.lastIndex) {
                                        l1aRestStepIndex++
                                    }
                                    showL1aBadgeFlow.value = false
                                    requestInsetsUpdate()
                                } else {
                                    l1aPhaseVisible = true
                                    l1aPhaseRemainingMs = OverlayGeometry.L1A_REMINDER_PEEK_MS
                                    showL1aBadgeFlow.value = true
                                    requestInsetsUpdate()
                                }
                            }
                        }
                    }
                } else if ((unreadCountFlow.value <= 0 || doNotDisturbFlow.value) && showL1aBadgeFlow.value) {
                    showL1aBadgeFlow.value = false
                }
            }
        }
    }

    private fun recalculateDimensions(density: Float) {
        // Enforce safe container bounds that scale beautifully with screen density, but are guaranteed to fit within the physical display
        val maxW = (screenWidth - 50).coerceAtLeast(100)
        val maxH = (screenHeight - 50).coerceAtLeast(100)
        val minW = 200.coerceAtMost(maxW)
        val minH = 200.coerceAtMost(maxH)

        overlayWidth = (360 * density).toInt().coerceIn(minW, maxW)
        overlayHeight = (360 * density).toInt().coerceIn(minH, maxH)

        val mascotSizePx = getMascotVisualSizePx(density)
        val navBarHeightPx = (56 * density).toInt()

        pipeline.leftWallX = 0
        pipeline.rightWallX = (screenWidth - mascotSizePx).coerceAtLeast(0)
        pipeline.ceilingY = 0
        pipeline.targetY = (screenHeight - mascotSizePx - navBarHeightPx).coerceAtLeast(0)
    }

    override fun onCreate() {
        super.onCreate()
        InternalInsetsHelper.unsealHiddenApi()
        if (!com.example.util.PermissionUtil.canDrawOverlaysQuietly(this)) {
            android.util.Log.e("TinyAvatar", "Overlay permission not granted. Stopping service immediately.")
            stopSelf()
            return
        }
        instance = this
        isRunningFlow.value = true
        
        initPipelineForTest()
        pipeline.externalSpeechTtlManaged = true
        pipeline.onAutonomousThought = { thought ->
            saySomething(thought, isAutonomous = true)
        }

        promoteToForeground()

        val prefs = getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
        CompanionTheme.ensureShellUiRigV2Migrated(prefs)

        isChillAutoMode = CompanionTheme.isChillAutoModeEnabled(this)
        sizeScale = CompanionTheme.getCompanionScale(this)
        hoverModalEnabledFlow.value = CompanionTheme.isHoverModalEnabled(this)
        doNotDisturb = CompanionTheme.isDoNotDisturbEnabled(this)

        val savedShellId = prefs.getString("selected_shell_id", "luffy_shimeji") ?: "luffy_shimeji"
        val initialShell = com.example.ui.components.CompanionShell.find(savedShellId)
        characterName = initialShell.name
        pipeline.activeShellId = savedShellId
        pipeline.onShellTransformed = { nextShellId ->
            val nextShell = com.example.ui.components.CompanionShell.find(nextShellId)
            characterName = nextShell.name
            val updatedProfile = profileStateFlow.value.copy(selectedShellId = nextShellId, name = nextShell.name)
            profileStateFlow.value = updatedProfile
            prefs.edit().putString("selected_shell_id", nextShellId).apply()
            if (::repository.isInitialized) {
                scope.launch {
                    repository.updateProfile(updatedProfile)
                }
            }
        }
        profileStateFlow.value = CompanionProfile(selectedShellId = savedShellId, name = initialShell.name)
        isDocked = prefs.getBoolean("companion_docked", false)
        fps = prefs.getInt("companion_fps", 24).coerceIn(15, 120)
        GhostShellEngineHub.heartbeatClock.setKinematicsHz(fps.toDouble())
        GhostShellEngineHub.resourceGovernor.applyProfile(GovernorProfileId.fromFps(fps))
        val savedPerfMode = prefs.getString("companion_performance_mode", null)
        if (savedPerfMode != null) {
            pipeline.performanceMode = PerformanceMode.fromString(savedPerfMode)
        } else {
            pipeline.performanceMode = PerformanceMode.fromFps(fps)
        }
        pipeline.hardwareBoost = prefs.getBoolean("companion_hardware_boost", true)
        isShellTelemetryEnabled = prefs.getBoolean("shell_telemetry_enabled", false)
        muteLevelFlow.value = prefs.getString("companion_mute_level", "TALK_OFTEN") ?: "TALK_OFTEN"
        val initialStyle = prefs.getString("companion_bubble_style", DialogueBubbleStyle.COMPACT_BADGE.key)
            ?: DialogueBubbleStyle.COMPACT_BADGE.key
        bubbleStyleFlow.value = initialStyle

        visionModeFlow.value = prefs.getString("companion_vision_mode", "ONESHOT") ?: "ONESHOT"
        visionHzFlow.value = prefs.getInt("companion_vision_hz", 1).coerceIn(1, 3)
        isVisionActiveFlow.value = prefs.getBoolean("companion_vision_active", false)
        useLocalCaptureFlow.value = prefs.getBoolean("companion_use_local_capture", false)
        isLightingEnabledFlow.value = prefs.getBoolean("companion_lighting_enabled", true)
        shellLightingOverridesFlow.value = CompanionLighting.parseOverrides(
            prefs.getString(CompanionLighting.PREF_KEY_SHELL_OVERRIDES, "")
        )

        prefListener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            val p = getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
            if (key == "companion_chill_auto_mode") {
                isChillAutoMode = CompanionTheme.isChillAutoModeEnabled(this)
                if (isChillAutoMode) {
                    hasUnreadChillMessageFlow.value = false
                }
            } else if (key == "companion_size_scale") {
                sizeScale = CompanionTheme.getCompanionScale(this)
                val curDensity = resources.displayMetrics.density
                recalculateDimensions(curDensity)
                currentX = currentX.coerceIn(0, (screenWidth - getMascotVisualSizePx(curDensity)).coerceAtLeast(0))
                currentY = currentY.coerceIn(0, targetY.coerceAtLeast(0))
                pipeline.syncCoordinates(currentX, currentY)
                updateOverlayPosition(currentX, currentY)
                requestInsetsUpdate()
            } else if (key == CompanionTheme.KEY_HOVER_MODAL_ENABLED) {
                hoverModalEnabledFlow.value = CompanionTheme.isHoverModalEnabled(this)
                if (!hoverModalEnabledFlow.value) {
                    hoverDwellJob?.cancel()
                    isMascotHoveredFlow.value = false
                }
            } else if (key == CompanionTheme.KEY_DO_NOT_DISTURB) {
                val dndEnabled = CompanionTheme.isDoNotDisturbEnabled(this)
                doNotDisturb = dndEnabled
                if (dndEnabled) {
                    unreadCountFlow.value = 0
                    showL1aBadgeFlow.value = false
                    isBubbleCollapsedFlow.value = false
                    hasUnreadChillMessageFlow.value = false
                    unaddressedDismissCount = 0
                    unreadSnoozeUntilElapsedMs = 0L
                    if (activeSubmenuFlow.value != "TALK") {
                        userInitiatedBubbleActive = false
                        showBubbleFlow.value = false
                        bubbleSpeechTextFlow.value = ""
                        speechTtlRemainingMs = 0L
                        speechTicksRemaining = 0
                    }
                    updateSatelliteWindows()
                    requestInsetsUpdate()
                }
            } else if (key == "companion_docked") {
                isDocked = p.getBoolean("companion_docked", false)
            } else if (key == "companion_fps") {
                fps = p.getInt("companion_fps", 24).coerceIn(15, 120)
                GhostShellEngineHub.heartbeatClock.setKinematicsHz(fps.toDouble())
                GhostShellEngineHub.resourceGovernor.applyProfile(GovernorProfileId.fromFps(fps))
            } else if (key == "companion_performance_mode") {
                val modeStr = p.getString("companion_performance_mode", "BALANCED")
                pipeline.performanceMode = PerformanceMode.fromString(modeStr)
            } else if (key == "companion_hardware_boost") {
                pipeline.hardwareBoost = p.getBoolean("companion_hardware_boost", true)
            } else if (key == "shell_telemetry_enabled") {
                isShellTelemetryEnabled = p.getBoolean("shell_telemetry_enabled", false)
            } else if (key == "companion_lighting_enabled") {
                isLightingEnabledFlow.value = p.getBoolean("companion_lighting_enabled", true)
            } else if (key == CompanionLighting.PREF_KEY_SHELL_OVERRIDES) {
                shellLightingOverridesFlow.value = CompanionLighting.parseOverrides(
                    p.getString(CompanionLighting.PREF_KEY_SHELL_OVERRIDES, "")
                )
            } else if (key == "companion_mute_level") {
                muteLevelFlow.value = p.getString("companion_mute_level", "TALK_OFTEN") ?: "TALK_OFTEN"
            } else if (key == "companion_bubble_style") {
                val newStyle = p.getString("companion_bubble_style", DialogueBubbleStyle.COMPACT_BADGE.key)
                    ?: DialogueBubbleStyle.COMPACT_BADGE.key
                bubbleStyleFlow.value = newStyle
                pipeline.bubbleStyleFlow.value = newStyle
                multiShellCoordinator?.setBubbleStyle(newStyle)
                if (DialogueBubbleStyle.fromKey(newStyle) == DialogueBubbleStyle.HIDDEN) {
                    unreadCountFlow.value = 0
                    showL1aBadgeFlow.value = false
                    isBubbleCollapsedFlow.value = false
                    if (activeSubmenuFlow.value != "TALK") {
                        showBubbleFlow.value = false
                        bubbleSpeechTextFlow.value = ""
                    }
                    requestInsetsUpdate()
                }
            } else if (key == "companion_vision_mode") {
                visionModeFlow.value = p.getString("companion_vision_mode", "ONESHOT") ?: "ONESHOT"
                if (isVisionActiveFlow.value) {
                    restartVisionSharing()
                }
            } else if (key == "companion_vision_hz") {
                visionHzFlow.value = p.getInt("companion_vision_hz", 1).coerceIn(1, 3)
                if (isVisionActiveFlow.value) {
                    restartVisionSharing()
                }
            } else if (key == "companion_vision_active") {
                val active = p.getBoolean("companion_vision_active", false)
                if (active != isVisionActiveFlow.value) {
                    isVisionActiveFlow.value = active
                    if (active) {
                        startVisionSharingFlow()
                    } else {
                        stopVisionSharingFlow()
                    }
                }
            } else if (key == "companion_use_local_capture") {
                useLocalCaptureFlow.value = p.getBoolean("companion_use_local_capture", false)
            } else if (key == "selected_shell_id") {
                val shellId = p.getString("selected_shell_id", "luffy_shimeji") ?: "luffy_shimeji"
                if (pipeline.activeShellId != shellId || profileStateFlow.value.selectedShellId != shellId) {
                    val currentShell = com.example.ui.components.CompanionShell.find(shellId)
                    characterName = currentShell.name
                    pipeline.activeShellId = shellId
                    profileStateFlow.value = profileStateFlow.value.copy(selectedShellId = shellId, name = currentShell.name)
                }
            }
        }
        prefs.registerOnSharedPreferenceChangeListener(prefListener)
        
        // Initialize global CrashHandler first
        CrashHandler.init(this)
        
        // Dynamically load actions and behaviors from modular JSON configurations
        TinyAvatarBehaviorEngine.loadConfigurations(this)
        
        Log.d("TinyAvatar", "Initializing floating overlay TinyAvatar")

        // Setup databases
        db = CompanionDatabase.getDatabase(this)
        repository = CompanionRepository(db.companionDao())

        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager

        visionManager = TinyAvatarVisionManager(
            service = this,
            scope = scope,
            repository = repository,
            geminiBrain = geminiBrain,
            profileStateFlow = profileStateFlow,
            loadingBrainSpeechFlow = loadingBrainSpeechFlow,
            bubbleSpeechTextFlow = bubbleSpeechTextFlow,
            showBubbleFlow = showBubbleFlow,
            isBubbleCollapsedFlow = isBubbleCollapsedFlow,
            attachedImageBase64Flow = attachedImageBase64Flow,
            attachedImageBitmapFlow = attachedImageBitmapFlow,
            visionModeFlow = visionModeFlow,
            visionHzFlow = visionHzFlow,
            isVisionActiveFlow = isVisionActiveFlow,
            useLocalCaptureFlow = useLocalCaptureFlow,
            onSetSpeechTicks = { speechTicksRemaining = it }
        )

        // Calculate limits from real screen size
        val displayMetrics = resources.displayMetrics
        screenWidth = displayMetrics.widthPixels
        screenHeight = displayMetrics.heightPixels
        
        // Dynamic, high-resolution layout density scaling
        val density = displayMetrics.density
        recalculateDimensions(density)

        val mascotSizePx = getMascotVisualSizePx(density)

        // Start position in center of screen
        currentX = screenWidth / 2 - mascotSizePx / 2
        currentY = -mascotSizePx // start falling down from above the screen on spawn

        isWindowExpanded = false
        val (startW, startH) = getMascotWindowDimensionsPx(density)

        actualWidthPx = startW
        actualHeightPx = startH

        val localMascotX = getMascotSidePadPx(density)
        val localMascotY = getMascotCrownPadPx(density)
        val targetWindowX = currentX - localMascotX
        val targetWindowY = currentY - localMascotY
        val initialTrayOnRight = OverlayGeometry.resolvePreferredTrayOnRight(
            mascotX = currentX,
            mascotVisualWidthPx = mascotSizePx,
            trayWidthPx = (OverlayGeometry.ActionDockWidth.value * density).toInt(),
            gapPx = (OverlayGeometry.ElementGap.value * density).toInt(),
            safeLeftPx = (OverlayGeometry.WindowPadding.value * density).toInt(),
            safeRightPx = screenWidth - (OverlayGeometry.WindowPadding.value * density).toInt()
        )

        windowComposeStateFlow.value = WindowComposeState(
            isExpanded = isWindowExpanded,
            widthPx = startW,
            heightPx = startH,
            contentOffsetX = 0,
            contentOffsetY = 0,
            isOnRightHalf = !initialTrayOnRight,
            isOnBottomHalf = currentY > screenHeight / 2,
            isTrayOnRight = initialTrayOnRight,
            mascotAbsoluteX = currentX,
            mascotAbsoluteY = currentY,
            windowX = targetWindowX,
            windowY = targetWindowY
        )

        // Publish the actual initial spawn location immediately so diagnostic overlays/dashboards are perfectly synchronized
        TinyAvatarLocationStream.updateLocation(
            x = currentX,
            y = currentY,
            screenWidth = screenWidth,
            screenHeight = screenHeight,
            overlayWidth = overlayWidth,
            overlayHeight = overlayHeight,
            isDragging = false,
            isSnoozed = false,
            isDocked = isDocked,
            walkingDirection = 1,
            activeActionName = "Falling",
            activeBehaviorName = "FallFromWall",
            avatarState = AvatarState.FALLING,
            physicsFps = fps
        )

        layoutParams = WindowManager.LayoutParams().apply {
            type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            } else {
                @Suppress("DEPRECATION")
                WindowManager.LayoutParams.TYPE_PHONE
            }
            format = PixelFormat.TRANSLUCENT
            flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS or
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                    WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED or
                    WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL

            gravity = Gravity.TOP or Gravity.START
            width = startW
            height = startH
            x = targetWindowX
            y = targetWindowY
        }

        // Start lifecycle owner FIRST, so it's in STARTED/RESUMED state before setContent composition runs
        try {
            serviceLifecycleOwner.start()
        } catch (e: Exception) {
            Log.e("TinyAvatar", "[ERROR] Failed to start serviceLifecycleOwner: ${e.message}", e)
        }

        // Setup custom lifecycle properties so Compose works inside WindowManager
        try {
            composeView = ComposeView(this).apply {
                setViewTreeLifecycleOwner(serviceLifecycleOwner)
                setViewTreeViewModelStoreOwner(serviceLifecycleOwner)
                setViewTreeSavedStateRegistryOwner(serviceLifecycleOwner)
                setViewCompositionStrategy(androidx.compose.ui.platform.ViewCompositionStrategy.DisposeOnViewTreeLifecycleDestroyed)

                setOnGenericMotionListener { _, event ->
                    val toolType = if (event.pointerCount > 0) event.getToolType(0) else MotionEvent.TOOL_TYPE_UNKNOWN
                    val isFinePointer = toolType == MotionEvent.TOOL_TYPE_MOUSE || toolType == MotionEvent.TOOL_TYPE_STYLUS
                    when (event.actionMasked) {
                        MotionEvent.ACTION_HOVER_ENTER, MotionEvent.ACTION_HOVER_MOVE -> {
                            if (isFinePointer && !isSnoozedFlow.value && !isDraggingFlow.value) {
                                if (!pipeline.isPointerHoveringShellFlow.value) {
                                    pipeline.isPointerHoveringShellFlow.value = true
                                    pipeline.haltLocomotionForUserAttention()
                                }
                            }
                            if (isFinePointer && hoverModalEnabledFlow.value &&
                                !isSnoozedFlow.value && !isDraggingFlow.value &&
                                !showMenuFlow.value && !showBubbleFlow.value && activeSubmenuFlow.value.isEmpty()
                            ) {
                                if (!isMascotHoveredFlow.value && hoverDwellJob?.isActive != true) {
                                    hoverDwellJob = scope.launch(Dispatchers.Main) {
                                        delay(140L)
                                        if (hoverModalEnabledFlow.value && !isSnoozedFlow.value &&
                                            !isDraggingFlow.value && !showMenuFlow.value &&
                                            !showBubbleFlow.value && activeSubmenuFlow.value.isEmpty()
                                        ) {
                                            isMascotHoveredFlow.value = true
                                            requestInsetsUpdate()
                                        }
                                    }
                                }
                            }
                            false
                        }
                        MotionEvent.ACTION_HOVER_EXIT -> {
                            hoverDwellJob?.cancel()
                            hoverDwellJob = null
                            pipeline.isPointerHoveringShellFlow.value = false
                            if (isMascotHoveredFlow.value) {
                                isMascotHoveredFlow.value = false
                                requestInsetsUpdate()
                            }
                            false
                        }
                        else -> false
                    }
                }

                setContent {
                    AvatarCompanionTheme {
                        TinyAvatarOverlayContent()
                    }
                }

                addOnAttachStateChangeListener(object : android.view.View.OnAttachStateChangeListener {
                    override fun onViewAttachedToWindow(v: android.view.View) {
                        setupTouchableRegionListener(this@apply)
                    }
                    override fun onViewDetachedFromWindow(v: android.view.View) {}
                })

                addOnLayoutChangeListener { _, left, top, right, bottom, _, _, _, _ ->
                    val w = right - left
                    val h = bottom - top
                    if (w > 0 && h > 0 && (w != actualWidthPx || h != actualHeightPx)) {
                        actualWidthPx = w
                        actualHeightPx = h
                        updateOverlayPosition(currentX, currentY)
                    }
                }
            }

            windowManager.addView(composeView, layoutParams)
            Log.i("TinyAvatar", "[SUCCESS] ComposeView added to WindowManager successfully")
            setupCloseTargetView()
            setupDockView()
            setupDialogView()

            scope.launch(Dispatchers.Main) {
                combine(
                    showMenuFlow,
                    showTrayFlow,
                    trayModeFlow,
                    activeSubmenuFlow,
                    showBubbleFlow,
                    isBubbleCollapsedFlow,
                    bubbleSpeechTextFlow,
                    unreadCountFlow,
                    doNotDisturbFlow,
                    isSnoozedFlow,
                    sizeScaleFlow,
                    windowComposeStateFlow
                ) { _ -> }.collectLatest {
                    updateSatelliteWindows()
                    requestInsetsUpdate()
                }
            }
        } catch (e: Exception) {
            Log.e("TinyAvatar", "[ERROR] Failed to setup and add ComposeView to WindowManager: ${e.message}", e)
            stopSelf()
            return
        }

        // Setup screenshot helper activity permission callback
        ScreenshotHelperActivity.onPermissionResult = { projection ->
            Log.d("TinyAvatar", "[DEBUG] onPermissionResult callback - projection is null: ${projection == null}")
            if (projection != null) {
                val mode = visionModeFlow.value
                Log.d("TinyAvatar", "[DEBUG] onPermissionResult callback - Mode is: $mode")
                if (mode == "ONESHOT") {
                    Log.d("TinyAvatar", "[DEBUG] onPermissionResult callback - Triggering ONE-SHOT vision")
                    triggerOneShotVision(projection)
                } else {
                    Log.d("TinyAvatar", "[DEBUG] onPermissionResult callback - Continuous mode: SHARE_SCREEN or SHARE_APP. Initializing...")
                    if (initContinuousSharing(projection)) {
                        Log.i("TinyAvatar", "[SUCCESS] onPermissionResult callback - Continuous sharing initialized, launching vision loop")
                        isVisionActiveFlow.value = true
                        val p = getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                        p.edit().putBoolean("companion_vision_active", true).apply()
                        val msg = if (mode == "SHARE_APP") "App live sharing active. Observing..." else "Screen live sharing active. Observing..."
                        bubbleSpeechTextFlow.value = msg
                        showBubbleFlow.value = true
                        isBubbleCollapsedFlow.value = false
                        speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(msg)
                        speechTicksRemaining = 300
                        visionManager.startVisionLoop()
                    } else {
                        Log.e("TinyAvatar", "[ERROR] onPermissionResult callback - Failed to initialize continuous sharing")
                        val errMsg = "Unable to start screen sharing session."
                        bubbleSpeechTextFlow.value = errMsg
                        showBubbleFlow.value = true
                        speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(errMsg)
                        isVisionActiveFlow.value = false
                        val p = getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                        p.edit().putBoolean("companion_vision_active", false).apply()
                    }
                }
            } else {
                Log.w("TinyAvatar", "[WARNING] onPermissionResult callback - Screen sharing permission was cancelled or not granted")
                val cancelMsg = "Screen sharing cancelled or permission not granted."
                bubbleSpeechTextFlow.value = cancelMsg
                showBubbleFlow.value = true
                speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(cancelMsg)
                isVisionActiveFlow.value = false
                val p = getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                p.edit().putBoolean("companion_vision_active", false).apply()
            }
        }

        // Observe database trends
        scope.launch {
            repository.profileFlow.collectLatest { profile ->
                if (profile != null) {
                    profileStateFlow.value = profile
                    pipeline.activeShellId = profile.selectedShellId
                    characterName = profile.name.ifBlank { com.example.ui.components.CompanionShell.find(profile.selectedShellId).name }
                }
            }
        }

        // Observe telemetry overlay switch state
        scope.launch {
            isShellTelemetryEnabledFlow.collect { enabled ->
                TinyAvatarTelemetry.isTelemetryOverlayActive = enabled
                updateTelemetryOverlayState(enabled)
            }
        }

        // Start Physics Engine Loop & Canonical Shell UI Rig Cadence Ticker
        startPhysicsEngine()
        startRigCadenceTicker()

        // Initialize Multi-Shell Coordinator for Duo Mode
        multiShellCoordinator = MultiShellCoordinator(
            context = this,
            scope = scope,
            windowManager = windowManager,
            primaryService = this
        )

        // Start GhostShell 1.0 Multi-Strata Heartbeat, Consciousness & World AI Director
        startGhostShell10Engine(savedShellId)
    }

    private fun startGhostShell10Engine(initialShellId: String) {
        val hub = GhostShellEngineHub
        hub.worldBlackboard.updateSpatial {
            screenWidth = this@TinyAvatar.screenWidth
            screenHeight = this@TinyAvatar.screenHeight
            floorY = this@TinyAvatar.targetY
        }
        hub.worldBlackboard.emitEvent(
            type = "SHELL_DEPLOYED",
            payload = mapOf("shellId" to initialShellId, "slot" to "primary"),
            salience = 0.78
        )
        hub.getOrCreateConsciousness(initialShellId).feed(
            ConsciousnessPacket(
                type = "SHELL_DEPLOYED",
                origin = PerceptOrigin.INTERNAL,
                summary = "Primary shell $initialShellId deployed on Android overlay",
                salience = 0.78,
                valenceDelta = 0.12
            )
        )

        // Stratum 1 (4.0 Hz): Spatial & touch idle tracking
        hub.heartbeatClock.subscribe(HeartbeatStratum.SENSORY_SPATIAL, "tinyavatar_spatial", priority = 80) { _, nowMs, _ ->
            val idleMs = (nowMs.toLong() - lastMascotTouchTimeMs).coerceAtLeast(0L)
            hub.worldBlackboard.updateSpatial {
                this.screenWidth = this@TinyAvatar.screenWidth
                this.screenHeight = this@TinyAvatar.screenHeight
                this.floorY = this@TinyAvatar.targetY
                this.cursorIdleMs = idleMs
            }
            val primaryStream = hub.getOrCreateConsciousness(pipeline.activeShellId)
            primaryStream.updateLocation {
                x = currentX.toFloat()
                y = currentY.toFloat()
                state = activeActionName.ifBlank { avatarState.name.lowercase() }
                isFacingRight = (walkingDirection == 1)
                isPinned = isDockedFlow.value
                isSnoozed = isSnoozedFlow.value
                borderCondition = when {
                    avatarState == AvatarState.CEILING_WALK -> "Ceiling"
                    avatarState == AvatarState.CLIMBING_WALL -> "Wall"
                    currentY >= targetY - 12 -> "Floor"
                    else -> "Air"
                }
            }
        }

        // Stratum 2 (1.0 Hz): Homeostatic consciousness integration & governor pressure check
        hub.heartbeatClock.subscribe(HeartbeatStratum.CONSCIOUSNESS, "tinyavatar_consciousness", priority = 70) { dtSec, _, _ ->
            val swarmCount = if (multiShellCoordinator?.isMultiShellEnabledFlow?.value == true) 2 else 1
            val primaryStream = hub.getOrCreateConsciousness(pipeline.activeShellId)
            primaryStream.integrateHomeostasis(
                dtSec = dtSec,
                isDormant = hub.heartbeatClock.isDormant || isSnoozedFlow.value,
                isZenMode = isChillAutoMode || isSnoozedFlow.value,
                swarmSizeOverride = swarmCount
            )
            if (swarmCount > 1) {
                val secId = multiShellCoordinator?.secondaryShellIdFlow?.value.orEmpty()
                if (secId.isNotBlank()) {
                    val secSnoozed = multiShellCoordinator?.secondaryPipeline?.isSnoozed == true
                    hub.getOrCreateConsciousness(secId).integrateHomeostasis(
                        dtSec = dtSec,
                        isDormant = hub.heartbeatClock.isDormant || secSnoozed,
                        isZenMode = isChillAutoMode || secSnoozed,
                        swarmSizeOverride = swarmCount
                    )
                }
            }
            val snap = hub.resourceGovernor.getSnapshot()
            hub.resourceGovernor.evaluatePressure(
                frameOverheadMs = snap.estFrameMs,
                cpuPct = snap.estCpuPct
            )
        }

        // Stratum 3 (0.2 Hz): World AI Director phase & swarm coordination (total silence when snoozed)
        hub.heartbeatClock.subscribe(HeartbeatStratum.WORLD_DIRECTOR, "tinyavatar_world_ai", priority = 60) { _, nowMs, _ ->
            val coord = multiShellCoordinator
            val secAwake = coord?.isMultiShellEnabledFlow?.value == true && !coord.secondaryPipeline.isSnoozed
            if (isSnoozedFlow.value && !secAwake) return@subscribe

            val companions = buildList {
                add(
                    WorldCompanionState(
                        id = pipeline.activeShellId,
                        x = currentX,
                        y = currentY,
                        isPinned = isDockedFlow.value,
                        isSnoozed = isSnoozedFlow.value,
                        isDragging = isDraggingFlow.value,
                        isAttentiveHold = isMascotHoveredFlow.value ||
                            pipeline.isPointerHoveringShellFlow.value ||
                            pipeline.isMascotTouchDownFlow.value ||
                            showMenuFlow.value ||
                            showTrayFlow.value ||
                            activeSubmenuFlow.value.isNotEmpty(),
                        consciousness = hub.getOrCreateConsciousness(pipeline.activeShellId)
                    )
                )
                if (coord?.isMultiShellEnabledFlow?.value == true) {
                    val secId = coord.secondaryShellIdFlow.value
                    add(
                        WorldCompanionState(
                            id = secId,
                            x = coord.secondaryPipeline.currentX,
                            y = coord.secondaryPipeline.currentY,
                            isPinned = coord.secondaryPipeline.isDocked,
                            isSnoozed = coord.secondaryPipeline.isSnoozed,
                            isDragging = coord.secondaryPipeline.isDragging,
                            consciousness = hub.getOrCreateConsciousness(secId)
                        )
                    )
                }
            }
            hub.worldAiDirector.tick(
                nowMs = nowMs.toLong(),
                companions = companions,
                autoSpawnEnabled = false
            )
        }

        hub.heartbeatClock.start(scope)
    }

    private fun startPhysicsEngine() {
        pipeline.start()
    }

    private fun setupDockView() {
        val density = resources.displayMetrics.density
        val dockW = (OverlayGeometry.ActionDockWidth.value * density).toInt()
        val dockH = (OverlayGeometry.ActionTrayHeight.value * density).toInt()

        dockLayoutParams = WindowManager.LayoutParams().apply {
            type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            } else {
                @Suppress("DEPRECATION")
                WindowManager.LayoutParams.TYPE_PHONE
            }
            format = PixelFormat.TRANSLUCENT
            flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS or
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                    WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED or
                    WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                    WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH

            gravity = Gravity.TOP or Gravity.START
            width = dockW
            height = dockH
            x = 0
            y = 0
        }

        dockComposeView = ComposeView(this).apply {
            setViewTreeLifecycleOwner(serviceLifecycleOwner)
            setViewTreeViewModelStoreOwner(serviceLifecycleOwner)
            setViewTreeSavedStateRegistryOwner(serviceLifecycleOwner)
            setViewCompositionStrategy(androidx.compose.ui.platform.ViewCompositionStrategy.DisposeOnViewTreeLifecycleDestroyed)

            setOnTouchListener { _, event ->
                if (event.action == MotionEvent.ACTION_DOWN) {
                    lastDockTouchTimeMs = System.currentTimeMillis()
                }
                if (event.action == MotionEvent.ACTION_OUTSIDE) {
                    if (isMascotTouchActive || isDraggingFlow.value ||
                        System.currentTimeMillis() - lastMascotTouchTimeMs < 400L ||
                        System.currentTimeMillis() - lastDockTouchTimeMs < 400L) {
                        return@setOnTouchListener true
                    }
                    dockOutsideDismissJob?.cancel()
                    dockOutsideDismissJob = scope.launch(Dispatchers.Main) {
                        delay(150L)
                        if (!isMascotTouchActive && !isDraggingFlow.value &&
                            System.currentTimeMillis() - lastMascotTouchTimeMs >= 350L &&
                            System.currentTimeMillis() - lastDockTouchTimeMs >= 350L) {
                            if (showMenuFlow.value || showTrayFlow.value || activeSubmenuFlow.value.isNotEmpty()) {
                                showMenuFlow.value = false
                                showTrayFlow.value = false
                                trayModeFlow.value = ""
                                activeSubmenuFlow.value = ""
                                triggerUnaddressedUnreadSnooze()
                                updateSatelliteWindows()
                            }
                        }
                    }
                    true
                } else {
                    false
                }
            }

            setContent {
                AvatarCompanionTheme {
                    ActionDockOverlayContent()
                }
            }

            visibility = View.GONE
        }

        try {
            windowManager.addView(dockComposeView, dockLayoutParams)
            isDockAdded = true
            Log.i("TinyAvatar", "[SUCCESS] DockComposeView added to WindowManager")
        } catch (e: Exception) {
            Log.e("TinyAvatar", "[ERROR] Failed to add DockComposeView to WindowManager: ${e.message}", e)
        }
    }

    private fun setupDialogView() {
        val density = resources.displayMetrics.density
        val dialogW = (OverlayGeometry.SpeechBubbleWidth.value * density).toInt()
        val dialogH = (OverlayGeometry.SpeechBubbleHeight.value * density).toInt()

        dialogLayoutParams = WindowManager.LayoutParams().apply {
            type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            } else {
                @Suppress("DEPRECATION")
                WindowManager.LayoutParams.TYPE_PHONE
            }
            format = PixelFormat.TRANSLUCENT
            flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS or
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                    WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED or
                    WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                    WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH

            gravity = Gravity.TOP or Gravity.START
            width = dialogW
            height = dialogH
            x = 0
            y = 0
        }

        dialogComposeView = ComposeView(this).apply {
            setViewTreeLifecycleOwner(serviceLifecycleOwner)
            setViewTreeViewModelStoreOwner(serviceLifecycleOwner)
            setViewTreeSavedStateRegistryOwner(serviceLifecycleOwner)
            setViewCompositionStrategy(androidx.compose.ui.platform.ViewCompositionStrategy.DisposeOnViewTreeLifecycleDestroyed)

            setOnTouchListener { _, event ->
                if (event.action == MotionEvent.ACTION_DOWN) {
                    lastDialogTouchTimeMs = System.currentTimeMillis()
                }
                if (event.action == MotionEvent.ACTION_OUTSIDE) {
                    if (isMascotTouchActive || isDraggingFlow.value ||
                        System.currentTimeMillis() - lastMascotTouchTimeMs < 400L ||
                        System.currentTimeMillis() - lastDockTouchTimeMs < 400L ||
                        System.currentTimeMillis() - lastDialogTouchTimeMs < 400L) {
                        return@setOnTouchListener true
                    }
                    dialogOutsideDismissJob?.cancel()
                    dialogOutsideDismissJob = scope.launch(Dispatchers.Main) {
                        delay(150L)
                        if (!isMascotTouchActive && !isDraggingFlow.value &&
                            System.currentTimeMillis() - lastMascotTouchTimeMs >= 350L &&
                            System.currentTimeMillis() - lastDockTouchTimeMs >= 350L &&
                            System.currentTimeMillis() - lastDialogTouchTimeMs >= 350L) {
                            if (activeSubmenuFlow.value.isNotEmpty()) {
                                val wasTalk = activeSubmenuFlow.value == "TALK"
                                activeSubmenuFlow.value = ""
                                if (wasTalk) {
                                    // Preserve chatInputTextFlow draft while closing paired L2+L5 conversation
                                    showBubbleFlow.value = false
                                }
                                triggerUnaddressedUnreadSnooze()
                                updateSatelliteWindows()
                            }
                        }
                    }
                    true
                } else {
                    false
                }
            }

            setContent {
                AvatarCompanionTheme {
                    DialogWingOverlayContent()
                }
            }

            visibility = View.GONE
        }

        try {
            windowManager.addView(dialogComposeView, dialogLayoutParams)
            isDialogAdded = true
            Log.i("TinyAvatar", "[SUCCESS] DialogComposeView added to WindowManager")
        } catch (e: Exception) {
            Log.e("TinyAvatar", "[ERROR] Failed to add DialogComposeView to WindowManager: ${e.message}", e)
        }
    }

    fun updateSatelliteWindows(mascotX: Int = currentX, mascotY: Int = currentY) {
        if (!com.example.util.PermissionUtil.canDrawOverlaysQuietly(this)) return

        val density = resources.displayMetrics.density
        val mascotSizePx = getMascotVisualSizePx(density)
        val padPx = (OverlayGeometry.WindowPadding.value * density).toInt()
        val gapPx = (OverlayGeometry.ElementGap.value * density).toInt()
        val safeLeftPx = padPx
        val safeTopPx = padPx
        val safeRightPx = (screenWidth - padPx).coerceAtLeast(safeLeftPx + 1)
        val safeBottomPx = (screenHeight - padPx).coerceAtLeast(safeTopPx + 1)

        // 1. Update Two-Tone Outward-Expanding 3-Button-High Tray Window (46/132/172.dp x 126.dp)
        val isDockVisible = !isSnoozedFlow.value && (showMenuFlow.value || showTrayFlow.value)
        val trayWidthDp = OverlayGeometry.trayTotalWidthDp(trayModeFlow.value, showTrayFlow.value)
        val dockW = (trayWidthDp.value * density).toInt()
        val dockH = (OverlayGeometry.ActionTrayHeight.value * density).toInt()
        val isTrayOnRight = OverlayGeometry.resolvePreferredTrayOnRight(
            mascotX = mascotX,
            mascotVisualWidthPx = mascotSizePx,
            trayWidthPx = dockW,
            gapPx = gapPx,
            safeLeftPx = safeLeftPx,
            safeRightPx = safeRightPx
        )
        val dockX = if (isTrayOnRight) {
            (mascotX + mascotSizePx + gapPx).coerceIn(safeLeftPx, (safeRightPx - dockW).coerceAtLeast(safeLeftPx))
        } else {
            (mascotX - dockW - gapPx).coerceIn(safeLeftPx, (safeRightPx - dockW).coerceAtLeast(safeLeftPx))
        }
        val dockY = (mascotY + mascotSizePx / 2 - dockH / 2).coerceIn(
            safeTopPx,
            (safeBottomPx - dockH).coerceAtLeast(safeTopPx)
        )

        if (windowComposeStateFlow.value.isTrayOnRight != isTrayOnRight) {
            windowComposeStateFlow.value = windowComposeStateFlow.value.copy(
                isTrayOnRight = isTrayOnRight,
                isOnRightHalf = !isTrayOnRight
            )
        }

        val dockView = dockComposeView
        val dockParams = dockLayoutParams
        if (dockView != null && dockParams != null && isDockAdded) {
            if (isDockVisible) {
                if (dockParams.width != dockW || dockParams.height != dockH || dockParams.x != dockX || dockParams.y != dockY) {
                    dockParams.width = dockW
                    dockParams.height = dockH
                    dockParams.x = dockX
                    dockParams.y = dockY
                    try {
                        windowManager.updateViewLayout(dockView, dockParams)
                    } catch (e: Exception) {
                        Log.e("TinyAvatar", "Failed to update dock layout: ${e.message}")
                    }
                }
                if (dockView.visibility != View.VISIBLE) {
                    dockView.visibility = View.VISIBLE
                }
            } else {
                if (dockView.visibility != View.GONE) {
                    dockView.visibility = View.GONE
                }
            }
        }

        // 2. Update Dialog Window (Standalone L2 248.dp, Paired L2+L5 288.dp, and Scenario 1 Variant B)
        val dialogView = dialogComposeView
        val dialogParams = dialogLayoutParams
        if (dialogView != null && dialogParams != null && isDialogAdded) {
            val isPairedTalk = activeSubmenuFlow.value == "TALK"
            val isPerfSubmenu = activeSubmenuFlow.value == "PERF"
            val isFalling = (avatarStateFlow.value == AvatarState.FALLING || pipeline.activeActionName == "Falling") && !pipeline.isJumping
            val hasBubbleBody = bubbleSpeechTextFlow.value.isNotBlank() ||
                loadingBrainSpeechFlow.value ||
                attachedImageBitmapFlow.value != null
            val isDirectUserSession = isPairedTalk || userInitiatedBubbleActive || loadingBrainSpeechFlow.value
            val isBubbleActive = !isSnoozedFlow.value && (!doNotDisturbFlow.value || isDirectUserSession) && showBubbleFlow.value && hasBubbleBody && !isFalling && !isPerfSubmenu
            val isDialogVisible = !isSnoozedFlow.value && (isBubbleActive || isPairedTalk || isPerfSubmenu)

            if (isDialogVisible) {
                val text = bubbleSpeechTextFlow.value
                val estLines = maxOf(text.lines().size, (text.length + 27) / 28).coerceIn(1, 7)
                val imageExtraDp = if (!isPairedTalk && attachedImageBitmapFlow.value != null) 136 else 0
                val replyOverhangDp = if (!isPairedTalk) OverlayGeometry.ReplyPillBottomOverhang.value.toInt() else 0
                val estBubbleHeightDp = (38 + estLines * 18 + imageExtraDp + replyOverhangDp).coerceIn(58, 280)

                val dialogW = when {
                    isPairedTalk -> (OverlayGeometry.TalkPanelWidth.value * density).toInt()
                    isPerfSubmenu -> (OverlayGeometry.PerformancePanelWidth.value * density).toInt()
                    else -> (OverlayGeometry.SpeechBubbleWidth.value * density).toInt()
                }
                val inputLines = maxOf(1, (chatInputTextFlow.value.length + 27) / 28).coerceIn(1, 4)
                val attachExtraDp = if (attachedImageBitmapFlow.value != null) 58 else 0
                val composerEstDp = 82 + (inputLines - 1) * 18 + attachExtraDp

                val dialogH = when {
                    isPairedTalk -> {
                        val pairedTotalDp = if (isBubbleActive) {
                            estBubbleHeightDp + OverlayGeometry.PairedChatGap.value.toInt() + composerEstDp
                        } else {
                            composerEstDp
                        }
                        (pairedTotalDp * density).toInt()
                    }
                    isPerfSubmenu -> (340 * density).toInt()
                    else -> (estBubbleHeightDp * density).toInt()
                }

                val headCrownOffsetPx = (mascotSizePx * OverlayGeometry.headTopRatioForCharacter(pipeline.activeShellId) + 0.5f).toInt()
                val placement = OverlayGeometry.solveDialogPlacement(
                    mascotX = mascotX,
                    mascotY = mascotY,
                    mascotVisualSizePx = mascotSizePx,
                    dialogWidthPx = dialogW,
                    dialogHeightPx = dialogH,
                    showMenu = isDockVisible,
                    isPairedTalk = isPairedTalk || isPerfSubmenu,
                    isTrayOnRight = isTrayOnRight,
                    trayX = dockX,
                    trayY = dockY,
                    trayWidthPx = dockW,
                    trayHeightPx = dockH,
                    safeLeftPx = safeLeftPx,
                    safeTopPx = safeTopPx,
                    safeRightPx = safeRightPx,
                    safeBottomPx = safeBottomPx,
                    crownGapPx = (OverlayGeometry.BubbleCrownGap.value * density).toInt(),
                    variantBClearancePx = (OverlayGeometry.VariantBLateralClearance.value * density).toInt(),
                    verticalStackTrayGapPx = (OverlayGeometry.VerticalStackTrayGap.value * density).toInt(),
                    cornerSafePx = 24f * density,
                    headCrownOffsetPx = headCrownOffsetPx
                )

                bubbleTailOffsetDpFlow.value = placement.tailOffsetPx / density
                isBubbleTailOnTopFlow.value = placement.isTailOnTop

                val dialogX = placement.xPx
                val dialogY = placement.yPx

                val needsFocus = isPairedTalk
                val flagsToClear = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                val baseFlags = WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH
                val targetFlags = if (needsFocus) {
                    (dialogParams.flags and flagsToClear.inv()) or baseFlags
                } else {
                    (dialogParams.flags or flagsToClear) or baseFlags
                }
                val targetSoftInput = if (needsFocus) {
                    WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE or WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE
                } else {
                    WindowManager.LayoutParams.SOFT_INPUT_STATE_UNCHANGED
                }

                if (dialogParams.width != dialogW || dialogParams.height != dialogH ||
                    dialogParams.x != dialogX || dialogParams.y != dialogY ||
                    dialogParams.flags != targetFlags || dialogParams.softInputMode != targetSoftInput) {
                    dialogParams.width = dialogW
                    dialogParams.height = dialogH
                    dialogParams.x = dialogX
                    dialogParams.y = dialogY
                    dialogParams.flags = targetFlags
                    dialogParams.softInputMode = targetSoftInput
                    try {
                        windowManager.updateViewLayout(dialogView, dialogParams)
                    } catch (e: Exception) {
                        Log.e("TinyAvatar", "Failed to update dialog layout: ${e.message}")
                    }
                }
                if (dialogView.visibility != View.VISIBLE) {
                    dialogView.visibility = View.VISIBLE
                }
            } else {
                if (dialogView.visibility != View.GONE) {
                    dialogView.visibility = View.GONE
                }
            }
        }
    }

    internal fun updateWindowSize(
        showMenu: Boolean = showMenuFlow.value,
        showTray: Boolean = showTrayFlow.value,
        showBubble: Boolean = showBubbleFlow.value,
        activeSubmenu: String = activeSubmenuFlow.value,
        isBubbleCollapsed: Boolean = isBubbleCollapsedFlow.value,
        showSnoozePill: Boolean = showSnoozePillFlow.value
    ) {
        if (!com.example.util.PermissionUtil.canDrawOverlaysQuietly(this)) {
            return
        }

        showMenuFlow.value = showMenu
        showTrayFlow.value = showTray
        showBubbleFlow.value = showBubble
        activeSubmenuFlow.value = activeSubmenu
        isBubbleCollapsedFlow.value = isBubbleCollapsed

        isWindowExpanded = showMenu || showTray || showBubble || activeSubmenu.isNotEmpty() || isBubbleCollapsed || showSnoozePill

        val density = resources.displayMetrics.density
        val (startW, startH) = getMascotWindowDimensionsPx(density)

        layoutParams.width = startW
        layoutParams.height = startH
        layoutParams.gravity = Gravity.TOP or Gravity.START

        updateOverlayPosition(currentX, currentY)
        updateSatelliteWindows()
    }

    private fun updateOverlayPosition(x: Int, y: Int) {
        permissionCheckFrameCounter++
        if (permissionCheckFrameCounter >= 120) {
            permissionCheckFrameCounter = 0
            if (!com.example.util.PermissionUtil.canDrawOverlaysQuietly(this)) {
                Log.w("TinyAvatar", "Overlay permission was revoked. Self-terminating companion service.")
                stopSelf()
                return
            }
        }

        val density = resources.displayMetrics.density
        val mascotSizePx = getMascotVisualSizePx(density)
        val (startW, startH) = getMascotWindowDimensionsPx(density)
        val sidePadPx = getMascotSidePadPx(density)
        val crownPadPx = getMascotCrownPadPx(density)

        // Mascot Window anchored at (x - sidePadPx, y - crownPadPx) with +36.dp crown headroom so L1a & Zzz never clip
        val targetWindowX = x - sidePadPx
        val targetWindowY = y - crownPadPx

        layoutParams.gravity = Gravity.TOP or Gravity.START
        layoutParams.width = startW
        layoutParams.height = startH
        layoutParams.x = targetWindowX
        layoutParams.y = targetWindowY

        try {
            composeView?.let { windowManager.updateViewLayout(it, layoutParams) }
        } catch (e: Exception) {
            Log.e("TinyAvatar", "Failed to update mascot position: ${e.message}")
        }

        val trayWidthDp = OverlayGeometry.trayTotalWidthDp(trayModeFlow.value, showTrayFlow.value)
        val padPx = (OverlayGeometry.WindowPadding.value * density).toInt()
        val isTrayOnRight = OverlayGeometry.resolvePreferredTrayOnRight(
            mascotX = x,
            mascotVisualWidthPx = mascotSizePx,
            trayWidthPx = (trayWidthDp.value * density).toInt(),
            gapPx = (OverlayGeometry.ElementGap.value * density).toInt(),
            safeLeftPx = padPx,
            safeRightPx = (screenWidth - padPx).coerceAtLeast(padPx + 1)
        )
        val isOnBottomHalf = y > screenHeight / 2
        val isOnRightHalf = !isTrayOnRight

        windowComposeStateFlow.value = WindowComposeState(
            isExpanded = isWindowExpanded,
            widthPx = startW,
            heightPx = startH,
            contentOffsetX = 0,
            contentOffsetY = 0,
            isOnRightHalf = isOnRightHalf,
            isOnBottomHalf = isOnBottomHalf,
            isTrayOnRight = isTrayOnRight,
            mascotAbsoluteX = x,
            mascotAbsoluteY = y,
            windowX = targetWindowX,
            windowY = targetWindowY
        )

        updateSatelliteWindows()
    }

    private fun setupTouchableRegionListener(view: ComposeView) {
        val attached = InternalInsetsHelper.attachListener(view) { info ->
            InternalInsetsHelper.configureTouchableRegion(info) { region ->
                val state = windowComposeStateFlow.value
                val scale = resources.displayMetrics.density
                val mascotVisualPx = getMascotVisualSizePx(scale)
                val mascotHitPx = getMascotHitSizePx(scale)
                val w = view.width.coerceAtLeast(1)
                val h = view.height.coerceAtLeast(1)

                val localMascotX = state.mascotAbsoluteX - state.windowX
                val localMascotY = state.mascotAbsoluteY - state.windowY

                region.setEmpty()

                // 1. Dynamic Mascot Hit Box (at least 48x48.dp even at 75% / 45.dp preset)
                val hitExpand = ((mascotHitPx - mascotVisualPx) / 2).coerceAtLeast(0)
                val mascotRect = android.graphics.Rect(
                    (localMascotX - hitExpand).coerceAtLeast(0),
                    (localMascotY - hitExpand).coerceAtLeast(0),
                    (localMascotX + mascotVisualPx + hitExpand).coerceAtMost(w),
                    (localMascotY + mascotVisualPx + hitExpand).coerceAtMost(h)
                )
                region.op(mascotRect, android.graphics.Region.Op.UNION)

                // 2. Crown Overlays inside Mascot Dedicated Window (Zzz Wave / Combined Hover Pill / Standalone 28x27.dp L1a Bubble)
                val localCrownY = localMascotY + (mascotVisualPx * OverlayGeometry.headTopRatioForCharacter(pipeline.activeShellId) + 0.5f).toInt()
                if (isSnoozedFlow.value) {
                    if (showSnoozePillFlow.value && snoozeZzzAlphaFlow.value > 0.01f) {
                        val zzzW = (OverlayGeometry.SnoozePillWidth.value * scale).toInt()
                        val zzzH = (OverlayGeometry.SnoozePillHeight.value * scale).toInt()
                        val zzzLeft = (localMascotX + mascotVisualPx * 0.50f - 4f * scale).toInt().coerceIn(0, (w - zzzW).coerceAtLeast(0))
                        val zzzTop = (localCrownY - zzzH + (2f * scale).toInt()).coerceIn(0, (h - zzzH).coerceAtLeast(0))
                        val zzzRect = android.graphics.Rect(zzzLeft, zzzTop, zzzLeft + zzzW, zzzTop + zzzH)
                        region.op(zzzRect, android.graphics.Region.Op.UNION)
                    }
                } else {
                    val hasUnread = !doNotDisturbFlow.value && unreadCountFlow.value > 0
                    val canShowCrownUnread = hasUnread && !showBubbleFlow.value && activeSubmenuFlow.value != "TALK"
                    val showCombinedHover = hoverModalEnabledFlow.value &&
                        isMascotHoveredFlow.value &&
                        !isDraggingFlow.value &&
                        !showMenuFlow.value &&
                        !showBubbleFlow.value &&
                        activeSubmenuFlow.value.isEmpty() &&
                        hasUnread

                    if (showCombinedHover) {
                        val uiSc = OverlayGeometry.uiChromeScale((mascotVisualPx / scale).dp)
                        val pillW = minOf(w, (148f * uiSc * scale).toInt())
                        val pillH = (32f * uiSc * scale).toInt()
                        val pillLeft = (localMascotX + mascotVisualPx / 2 - pillW / 2).coerceIn(0, (w - pillW).coerceAtLeast(0))
                        val pillTop = (localCrownY - pillH - (5f * scale).toInt()).coerceAtLeast(0)
                        val pillRect = android.graphics.Rect(pillLeft, pillTop, (pillLeft + pillW).coerceAtMost(w), (pillTop + pillH).coerceAtMost(h))
                        region.op(pillRect, android.graphics.Region.Op.UNION)
                    } else if (canShowCrownUnread && showL1aBadgeFlow.value) {
                        val notifSc = OverlayGeometry.notifBubbleScale((mascotVisualPx / scale).dp)
                        val badgeW = (36f * notifSc * scale).toInt()
                        val badgeH = (34f * notifSc * scale).toInt()
                        val badgeLeft = (localMascotX + (mascotVisualPx * OverlayGeometry.HeadNotificationXOffsetRatio).toInt() - (4f * notifSc * scale).toInt())
                            .coerceIn(0, (w - badgeW).coerceAtLeast(0))
                        val badgeTop = (localCrownY - badgeH - (2f * scale).toInt()).coerceAtLeast(0)
                        val badgeRect = android.graphics.Rect(
                            badgeLeft,
                            badgeTop,
                            (badgeLeft + badgeW).coerceAtMost(w),
                            (badgeTop + badgeH).coerceAtMost(h)
                        )
                        region.op(badgeRect, android.graphics.Region.Op.UNION)
                    }
                }
            }
        }
        useTouchableInsets = attached && InternalInsetsHelper.hasTouchableRegionSupport()
        if (useTouchableInsets) {
            updateWindowSize(showMenu = showMenuFlow.value)
        }
    }

    fun requestInsetsUpdate() {
        val cv = composeView ?: return
        if (!cv.isAttachedToWindow) return
        cv.post {
            cv.requestLayout()
            try {
                windowManager.updateViewLayout(cv, layoutParams)
            } catch (e: Exception) {
                // Ignore transient layout updates during view teardown
            }
        }
    }

    private fun updateWindowFocusable(focusable: Boolean) {
        if (!com.example.util.PermissionUtil.canDrawOverlaysQuietly(this)) {
            Log.w("TinyAvatar", "Overlay permission was revoked. Self-terminating companion service.")
            stopSelf()
            return
        }

        val flagsToClear = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
        val baseFlags = WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH
        val newFlags = if (focusable) {
            (layoutParams.flags and flagsToClear.inv()) or baseFlags
        } else {
            (layoutParams.flags or flagsToClear) or baseFlags
        }
        val targetSoftInput = if (focusable) {
            WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE or WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE
        } else {
            WindowManager.LayoutParams.SOFT_INPUT_STATE_UNCHANGED
        }
        if (layoutParams.flags != newFlags || layoutParams.softInputMode != targetSoftInput) {
            layoutParams.flags = newFlags
            layoutParams.softInputMode = targetSoftInput
            try {
                composeView?.let {
                    windowManager.updateViewLayout(it, layoutParams)
                }
            } catch (e: Exception) {
                Log.e("TinyAvatar", "Error updating focus flag: ${e.message}")
            }
        }
    }

    private var speechRecognizer: android.speech.SpeechRecognizer? = null

    fun startContinuousVoiceSession() {
        scope.launch(Dispatchers.Main) {
            isVoiceContinuousSessionFlow.value = true
            showMenuFlow.value = false
            showTrayFlow.value = false
            trayModeFlow.value = ""
            activeSubmenuFlow.value = ""
            val msg = "Listening continuously...\n(Say 'walk', 'sleep', 'jump'... or 'stop')"
            bubbleSpeechTextFlow.value = msg
            showBubbleFlow.value = true
            isBubbleCollapsedFlow.value = false
            speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(msg)
            speechTicksRemaining = 600
            updateSatelliteWindows()
            listenNextContinuousPhrase()
        }
    }

    fun stopContinuousVoiceSession() {
        isVoiceContinuousSessionFlow.value = false
        isVoiceListeningFlow.value = false
        continuousSpeechJob?.cancel()
        continuousSpeechJob = null
        try {
            speechRecognizer?.stopListening()
            speechRecognizer?.cancel()
            speechRecognizer?.destroy()
        } catch (_: Exception) {}
        speechRecognizer = null
        updateSatelliteWindows()
    }

    private fun listenNextContinuousPhrase() {
        scope.launch(Dispatchers.Main) {
            if (!isVoiceContinuousSessionFlow.value) return@launch

            val hasMicPermission = androidx.core.content.ContextCompat.checkSelfPermission(
                this@TinyAvatar,
                android.Manifest.permission.RECORD_AUDIO
            ) == android.content.pm.PackageManager.PERMISSION_GRANTED

            if (!hasMicPermission) {
                stopContinuousVoiceSession()
                val msg = "Microphone permission needed."
                bubbleSpeechTextFlow.value = msg
                showBubbleFlow.value = true
                isBubbleCollapsedFlow.value = false
                speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(msg)
                speechTicksRemaining = 250
                updateSatelliteWindows()
                try {
                    val intent = Intent(this@TinyAvatar, PermissionRequestActivity::class.java).apply {
                        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS
                    }
                    startActivity(intent)
                } catch (e: Exception) {
                    Log.e("TinyAvatar", "Failed to launch PermissionRequestActivity: ${e.message}")
                }
                return@launch
            }

            if (!android.speech.SpeechRecognizer.isRecognitionAvailable(this@TinyAvatar)) {
                stopContinuousVoiceSession()
                val msg = "Speech recognition is not available on this device."
                bubbleSpeechTextFlow.value = msg
                showBubbleFlow.value = true
                isBubbleCollapsedFlow.value = false
                speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(msg)
                speechTicksRemaining = 300
                updateSatelliteWindows()
                return@launch
            }

            try {
                try {
                    speechRecognizer?.destroy()
                } catch (_: Exception) {}
                speechRecognizer = null

                val intent = Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                    putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL, android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    putExtra(android.speech.RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                    putExtra(android.speech.RecognizerIntent.EXTRA_MAX_RESULTS, 1)
                }

                speechRecognizer = android.speech.SpeechRecognizer.createSpeechRecognizer(this@TinyAvatar).apply {
                    setRecognitionListener(object : android.speech.RecognitionListener {
                        override fun onReadyForSpeech(params: Bundle?) {
                            if (!isVoiceContinuousSessionFlow.value) return
                            isVoiceListeningFlow.value = true
                            updateSatelliteWindows()
                        }
                        override fun onBeginningOfSpeech() {
                            if (!isVoiceContinuousSessionFlow.value) return
                            isVoiceListeningFlow.value = true
                        }
                        override fun onRmsChanged(rmsdB: Float) {}
                        override fun onBufferReceived(buffer: ByteArray?) {}
                        override fun onEndOfSpeech() {
                            isVoiceListeningFlow.value = false
                            updateSatelliteWindows()
                        }
                        override fun onError(error: Int) {
                            isVoiceListeningFlow.value = false
                            if (!isVoiceContinuousSessionFlow.value) return

                            val timeSinceCommand = System.currentTimeMillis() - lastCommandExecutedTimestamp
                            if (timeSinceCommand < 2500L) {
                                Log.d("TinyAvatar", "Ignoring post-command transient speech error ($error)")
                                if (continuousSpeechJob?.isActive != true) {
                                    continuousSpeechJob = scope.launch(Dispatchers.Main) {
                                        delay(800)
                                        if (isVoiceContinuousSessionFlow.value) {
                                            listenNextContinuousPhrase()
                                        }
                                    }
                                }
                                return
                            }

                            if (error == android.speech.SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                                stopContinuousVoiceSession()
                                val msg = "Microphone permission required."
                                bubbleSpeechTextFlow.value = msg
                                showBubbleFlow.value = true
                                isBubbleCollapsedFlow.value = false
                                speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(msg)
                                speechTicksRemaining = 250
                                updateSatelliteWindows()
                                return
                            }

                            Log.w("TinyAvatar", "Continuous speech recognition transient error ($error), quietly listening again...")
                            continuousSpeechJob?.cancel()
                            continuousSpeechJob = scope.launch(Dispatchers.Main) {
                                delay(400)
                                if (isVoiceContinuousSessionFlow.value) {
                                    listenNextContinuousPhrase()
                                }
                            }
                        }
                        override fun onResults(results: Bundle?) {
                            isVoiceListeningFlow.value = false
                            if (!isVoiceContinuousSessionFlow.value) return

                            val matches = results?.getStringArrayList(android.speech.SpeechRecognizer.RESULTS_RECOGNITION)
                            val text = matches?.firstOrNull()?.trim() ?: ""

                            if (text.isNotBlank()) {
                                val lower = text.lowercase(java.util.Locale.ROOT).trim()
                                val stopPhrases = listOf("stop", "exit", "close", "cancel", "stop listening", "turn off mic", "shut up", "quit", "mic off", "goodbye", "bye")
                                if (stopPhrases.any { lower == it || lower == "$it." }) {
                                    stopContinuousVoiceSession()
                                    val msg = "Voice session ended."
                                    bubbleSpeechTextFlow.value = msg
                                    showBubbleFlow.value = true
                                    isBubbleCollapsedFlow.value = false
                                    speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(msg)
                                    speechTicksRemaining = 200
                                    updateSatelliteWindows()
                                    return
                                }

                                lastCommandExecutedTimestamp = System.currentTimeMillis()
                                val result = VoiceCommandEngine.parse(text)
                                when (result) {
                                    is VoiceCommandResult.Success -> {
                                        if (result.command == MascotCommand.SLEEP) {
                                            enterDeepSnooze()
                                            return
                                        } else {
                                            val msg = "Heard: \"$text\"\n${result.feedbackText}\n(Listening... say 'stop' to exit)"
                                            bubbleSpeechTextFlow.value = msg
                                            showBubbleFlow.value = true
                                            isBubbleCollapsedFlow.value = false
                                            speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(msg)
                                            speechTicksRemaining = 600
                                        }
                                        updateSatelliteWindows()
                                        executeVoiceCommand(result.command)
                                    }
                                    is VoiceCommandResult.Unrecognized -> {
                                        if (activeSubmenuFlow.value == "TALK") {
                                            chatInputTextFlow.value = text
                                        }
                                        val msg = "${result.suggestionText}\n(Listening... say 'stop' to exit)"
                                        bubbleSpeechTextFlow.value = msg
                                        showBubbleFlow.value = true
                                        isBubbleCollapsedFlow.value = false
                                        speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(msg)
                                        speechTicksRemaining = 600
                                        updateSatelliteWindows()
                                    }
                                }

                                continuousSpeechJob?.cancel()
                                continuousSpeechJob = scope.launch(Dispatchers.Main) {
                                    delay(1200)
                                    if (isVoiceContinuousSessionFlow.value) {
                                        bubbleSpeechTextFlow.value = "Listening...\n(Say 'walk', 'sleep', 'jump'... or 'stop')"
                                        listenNextContinuousPhrase()
                                    }
                                }
                            } else {
                                continuousSpeechJob?.cancel()
                                continuousSpeechJob = scope.launch(Dispatchers.Main) {
                                    delay(300)
                                    if (isVoiceContinuousSessionFlow.value) {
                                        listenNextContinuousPhrase()
                                    }
                                }
                            }
                        }
                        override fun onPartialResults(partialResults: Bundle?) {
                            if (!isVoiceContinuousSessionFlow.value) return
                            val matches = partialResults?.getStringArrayList(android.speech.SpeechRecognizer.RESULTS_RECOGNITION)
                            val partialText = matches?.firstOrNull()?.trim() ?: ""
                            if (partialText.isNotBlank()) {
                                bubbleSpeechTextFlow.value = "Listening: $partialText..."
                                showBubbleFlow.value = true
                                isBubbleCollapsedFlow.value = false
                                updateSatelliteWindows()
                            }
                        }
                        override fun onEvent(eventType: Int, params: Bundle?) {}
                    })
                    startListening(intent)
                }
            } catch (e: Exception) {
                Log.e("TinyAvatar", "Headless SpeechRecognizer error: ${e.message}", e)
                isVoiceListeningFlow.value = false
                if (isVoiceContinuousSessionFlow.value) {
                    continuousSpeechJob?.cancel()
                    continuousSpeechJob = scope.launch(Dispatchers.Main) {
                        delay(1000)
                        if (isVoiceContinuousSessionFlow.value) {
                            listenNextContinuousPhrase()
                        }
                    }
                }
            }
        }
    }

    private fun startListeningToSpeech(onResult: (String) -> Unit) {
        startContinuousVoiceSession()
    }

    @OptIn(ExperimentalComposeUiApi::class)
    @Composable
    fun rememberShellStateAndCallbacks(): Pair<ShellRenderState, ShellRenderCallbacks> {
        val context = androidx.compose.ui.platform.LocalContext.current
        val currentTheme = remember { mutableStateOf(CompanionTheme.load(context)) }

        DisposableEffect(context) {
            val prefs = context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
            val listener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
                if (key == "companion_theme") {
                    currentTheme.value = CompanionTheme.load(context)
                }
            }
            prefs.registerOnSharedPreferenceChangeListener(listener)
            onDispose {
                prefs.unregisterOnSharedPreferenceChangeListener(listener)
            }
        }
        val theme = currentTheme.value

        val profile by profileStateFlow.collectAsState()
        val isTelemetryEnabled by pipeline.isShellTelemetryEnabledFlow.collectAsState()
        val performanceModeCurrent by performanceModeFlow.collectAsState()
        val hardwareBoostCurrent by hardwareBoostFlow.collectAsState()
        val fpsCurrent by fpsFlow.collectAsState()

        val stateCurrent by avatarStateFlow.collectAsState()
        val frameCurrent by walkFrameFlow.collectAsState()
        val directionCurrent by walkingDirectionFlow.collectAsState()
        val dragCurrent by isDraggingFlow.collectAsState()

        val mascotScaleX by mascotScaleXFlow.collectAsState()
        val mascotScaleY by mascotScaleYFlow.collectAsState()
        val mascotRotationDegrees by mascotRotationDegreesFlow.collectAsState()
        val mascotGaitBobY by mascotGaitBobYFlow.collectAsState()

        val showMenu by showMenuFlow.collectAsState()
        val showTray by showTrayFlow.collectAsState()
        val trayMode by trayModeFlow.collectAsState()
        val activeSubmenu by activeSubmenuFlow.collectAsState()
        val chatInputText by chatInputTextFlow.collectAsState()
        var bubbleSpeechText by remember { mutableStateOf("") }
        var showBubble by remember { mutableStateOf(false) }
        var isBubbleExpanded by remember { mutableStateOf(false) }
        var bubblePromptContext by remember { mutableStateOf<String?>(null) }
        var replyContextText by remember { mutableStateOf<String?>(null) }
        val loadingBrainSpeech by loadingBrainSpeechFlow.collectAsState()
        var menuTimeoutTrigger by remember { mutableStateOf(0) }

        val unreadCount by unreadCountFlow.collectAsState()
        val showL1aBadge by showL1aBadgeFlow.collectAsState()
        val isMascotHovered by isMascotHoveredFlow.collectAsState()
        val hoverModalEnabled by hoverModalEnabledFlow.collectAsState()
        val doNotDisturbCurrent by doNotDisturbFlow.collectAsState()
        LaunchedEffect(doNotDisturbCurrent, activeSubmenu) {
            if (doNotDisturbCurrent && activeSubmenu != "TALK") {
                bubblePromptContext = null
            }
        }
        val showSnoozePill by showSnoozePillFlow.collectAsState()
        val snoozeZzzAlpha by snoozeZzzAlphaFlow.collectAsState()
        val bubbleTailOffsetDp by bubbleTailOffsetDpFlow.collectAsState()
        val isBubbleTailOnTop by isBubbleTailOnTopFlow.collectAsState()
        val isRecordingClip by isRecordingClipFlow.collectAsState()
        val activeTreatKind by activeTreatKindFlow.collectAsState()
        val droppedCollectibleKind by droppedCollectibleKindFlow.collectAsState()
        val droppedCollectibleSeq by droppedCollectibleSeqFlow.collectAsState()

        // Dynamically adjust window focusability so keyboard pops up when typing
        LaunchedEffect(activeSubmenu) {
            updateWindowFocusable(activeSubmenu == "TALK")
        }

        // Auto-hide the floating menu after 20 seconds of idle time (only when on base spine without drawer/submenu open)
        LaunchedEffect(showMenu, showTray, activeSubmenu, menuTimeoutTrigger) {
            if (showMenu && !showTray && activeSubmenu.isEmpty()) {
                delay(20000L)
                showMenuFlow.value = false
                showTrayFlow.value = false
                trayModeFlow.value = ""
                activeSubmenuFlow.value = ""
                triggerUnaddressedUnreadSnooze()
                updateSatelliteWindows()
            }
        }

        val bubbleSpeechTextFromFlow by bubbleSpeechTextFlow.collectAsState()
        val showBubbleFromFlow by showBubbleFlow.collectAsState()
        val isBubbleCollapsedFromFlow by isBubbleCollapsedFlow.collectAsState()
        var isBubbleCollapsed by remember { mutableStateOf(false) }

        val isChillModeEnabledCurrent by isChillAutoModeFlow.collectAsState()
        val sizeScaleCurrent by sizeScaleFlow.collectAsState()
        val isSnoozedCurrent by isSnoozedFlow.collectAsState()

        LaunchedEffect(bubbleSpeechTextFromFlow) {
            bubbleSpeechText = bubbleSpeechTextFromFlow
        }
        LaunchedEffect(showBubbleFromFlow) {
            showBubble = showBubbleFromFlow
        }
        LaunchedEffect(isBubbleCollapsedFromFlow) {
            isBubbleCollapsed = isBubbleCollapsedFromFlow
        }

        val isDraggingCurrent by isDraggingFlow.collectAsState()

        var startRawX by remember { mutableStateOf(0f) }
        var startRawY by remember { mutableStateOf(0f) }
        var startMascotX by remember { mutableStateOf(0) }
        var startMascotY by remember { mutableStateOf(0) }

        val isFallingCurrent = stateCurrent == AvatarState.FALLING || pipeline.activeActionName == "Falling"

        // Dynamically shrink or expand the WindowManager layout size depending on visible elements
        LaunchedEffect(showMenu, showBubbleFromFlow, bubbleSpeechTextFromFlow, isBubbleCollapsedFromFlow, showSnoozePill, showTray, activeSubmenu, isDraggingCurrent, isFallingCurrent) {
            if (isDraggingCurrent) {
                return@LaunchedEffect
            }
            val isExpanded = (showMenu ||
                              (showBubbleFromFlow && bubbleSpeechTextFromFlow.isNotBlank() && (!isFallingCurrent || pipeline.isJumping)) ||
                              (isBubbleCollapsedFromFlow && bubbleSpeechTextFromFlow.isNotBlank() && (!isFallingCurrent || pipeline.isJumping)) ||
                              showSnoozePill ||
                              showTray ||
                              activeSubmenu == "TALK" ||
                              activeSubmenu == "PERF")
            if (isExpanded) {
                updateWindowSize(
                    showMenu = showMenu,
                    showTray = showTray,
                    showBubble = showBubbleFromFlow,
                    activeSubmenu = activeSubmenu,
                    isBubbleCollapsed = isBubbleCollapsedFromFlow,
                    showSnoozePill = showSnoozePill
                )
            } else {
                delay(350L)
                updateWindowSize(
                    showMenu = false,
                    showTray = false,
                    showBubble = false,
                    activeSubmenu = "",
                    isBubbleCollapsed = false,
                    showSnoozePill = false
                )
            }
        }

        val windowState by windowComposeStateFlow.collectAsState()
        val isVisionActive by isVisionActiveFlow.collectAsState()
        val visionMode by visionModeFlow.collectAsState()
        val visionHz by visionHzFlow.collectAsState()
        val attachedBitmap by attachedImageBitmapFlow.collectAsState()
        val isVoiceListening by isVoiceListeningFlow.collectAsState()
        val isVoiceContinuousSession by isVoiceContinuousSessionFlow.collectAsState()

        var isUiReady by remember { mutableStateOf(false) }
        LaunchedEffect(Unit) {
            delay(150L)
            isUiReady = true
        }

        val customActionNameCurrent by customActionNameFlow.collectAsState()
        val coord = multiShellCoordinator
        val multiShellEnabledFlow = remember(coord) {
            coord?.isMultiShellEnabledFlow ?: kotlinx.coroutines.flow.MutableStateFlow(false)
        }
        val secondaryShellFlow = remember(coord) {
            coord?.secondaryShellIdFlow ?: kotlinx.coroutines.flow.MutableStateFlow("")
        }
        val isMultiShellActive by multiShellEnabledFlow.collectAsState()
        val secondaryShellIdCurrent by secondaryShellFlow.collectAsState()
        val isGlobalLightingEnabled by isLightingEnabledFlow.collectAsState()
        val shellLightingOverrides by shellLightingOverridesFlow.collectAsState()
        val isLightingEnabledCurrent = CompanionLighting.resolveShellLighting(
            profile.selectedShellId,
            isGlobalLightingEnabled,
            shellLightingOverrides
        )
        val currentCharacterName = profile.name.ifBlank { characterName }
        val renderState = ShellRenderState(
            theme = theme,
            profile = profile,
            characterName = currentCharacterName,
            avatarState = stateCurrent,
            walkFrame = frameCurrent,
            walkingDirection = directionCurrent,
            isDragging = dragCurrent,
            sizeScale = sizeScaleCurrent,
            mascotScaleX = mascotScaleX,
            mascotScaleY = mascotScaleY,
            mascotRotationDegrees = mascotRotationDegrees,
            mascotGaitBobY = mascotGaitBobY,
            showMenu = showMenu,
            showTray = showTray,
            activeSubmenu = activeSubmenu,
            showBubble = showBubble && (!isFallingCurrent || pipeline.isJumping),
            bubbleSpeechText = bubbleSpeechText,
            isBubbleCollapsed = isBubbleCollapsed && (!isFallingCurrent || pipeline.isJumping),
            isSnoozed = isSnoozedCurrent,
            showSnoozePill = showSnoozePill,
            isVisionActive = isVisionActive,
            visionMode = visionMode,
            visionHz = visionHz,
            isChillMode = isChillModeEnabledCurrent,
            isTelemetryEnabled = isTelemetryEnabled,
            muteLevel = muteLevelFlow.value,
            loadingBrainSpeech = loadingBrainSpeech,
            attachedImageBitmap = attachedBitmap,
            windowState = windowState,
            mascotSizeDp = OverlayGeometry.mascotSizeDp(sizeScaleCurrent),
            currentX = currentX,
            currentY = currentY,
            lastAppliedX = lastAppliedX,
            lastAppliedY = lastAppliedY,
            chatInputText = chatInputText,
            isUiReady = isUiReady,
            performanceMode = performanceModeCurrent,
            targetFps = fpsCurrent,
            hardwareBoost = hardwareBoostCurrent,
            isVoiceListening = isVoiceListening || isVoiceContinuousSession,
            isDocked = isDockedFlow.value,
            heightAboveFloorPx = (pipeline.targetY - currentY).coerceAtLeast(0),
            isLightingEnabled = isLightingEnabledCurrent,
            customActionName = customActionNameCurrent,
            duoPartnerShellId = if (isMultiShellActive && secondaryShellIdCurrent.isNotBlank()) secondaryShellIdCurrent else null,
            isBubbleExpanded = isBubbleExpanded,
            bubblePromptContext = bubblePromptContext,
            replyContextText = replyContextText,
            unreadCount = unreadCount,
            showL1aBadge = showL1aBadge,
            isMascotHovered = isMascotHovered,
            hoverModalEnabled = hoverModalEnabled,
            doNotDisturb = doNotDisturbCurrent,
            snoozeZzzAlpha = snoozeZzzAlpha,
            trayMode = trayMode,
            bubbleTailOffsetDp = bubbleTailOffsetDp,
            isBubbleTailOnTop = isBubbleTailOnTop,
            isLiveShareActive = isVisionActive,
            isRecordingClip = isRecordingClip,
            activeTreatKind = activeTreatKind,
            droppedCollectibleKind = droppedCollectibleKind,
            droppedCollectibleSeq = droppedCollectibleSeq
        )

        val renderCallbacks = remember(theme, profile, stateCurrent, activeSubmenu, showMenu, showTray, trayMode, unreadCount, isVoiceListening, isVoiceContinuousSession) {
            object : ShellRenderCallbacks {
                override fun onTouchMascot(mEvent: MotionEvent): Boolean {
                    val scale = resources.displayMetrics.density
                    val mascotSize = getMascotVisualSizePx(scale)
                    val navBarHeight = (56 * scale).toInt()
                    val tapDragThresholdPx = 5f * scale

                    when (mEvent.actionMasked) {
                        MotionEvent.ACTION_DOWN -> {
                            hoverDwellJob?.cancel()
                            isMascotHoveredFlow.value = false
                            pipeline.isPointerHoveringShellFlow.value = false
                            pipeline.isMascotTouchDownFlow.value = true
                            isMascotTouchActive = true
                            lastMascotTouchTimeMs = System.currentTimeMillis()
                            dockOutsideDismissJob?.cancel()
                            isHoveringCloseTargetFlow.value = false
                            pipeline.haltLocomotionForUserAttention()
                            pipeline.syncCoordinates(currentX, currentY)
                            dragVelocityX = 0f
                            dragVelocityY = 0f
                            velocityTracker.reset()

                            startRawX = mEvent.rawX
                            startRawY = mEvent.rawY
                            startMascotX = currentX
                            startMascotY = currentY
                            menuWasOpenOnDown = showMenuFlow.value || showTrayFlow.value || activeSubmenuFlow.value.isNotEmpty() || (dockComposeView?.visibility == View.VISIBLE)

                            GhostShellEngineHub.worldBlackboard.recordUserActivity("touch", mEvent.rawX.toInt(), mEvent.rawY.toInt())
                            velocityTracker.addMovement(System.currentTimeMillis(), currentX.toFloat(), currentY.toFloat())
                            return true
                        }
                        MotionEvent.ACTION_MOVE -> {
                            val currentRawX = mEvent.rawX
                            val currentRawY = mEvent.rawY
                            val deltaX = currentRawX - startRawX
                            val deltaY = currentRawY - startRawY
                            val dragDist = kotlin.math.hypot(deltaX, deltaY)

                            if (!isDraggingFlow.value && dragDist < tapDragThresholdPx) {
                                return true
                            }

                            if (!isDraggingFlow.value) {
                                if (isSnoozedFlow.value) {
                                    wakeFromSnoozeSilently(resumeFloorPatrol = false)
                                }
                                isDragging = true
                                isDraggingFlow.value = true
                                pipeline.isMascotTouchDownFlow.value = false
                                isCloseTargetVisibleFlow.value = true
                                isHoveringCloseTargetFlow.value = false
                                avatarState = AvatarState.DRAGGED
                                // Tuck open chrome cleanly during drag while preserving chatInputTextFlow draft
                                showBubbleFlow.value = false
                                isBubbleCollapsedFlow.value = false
                                showMenuFlow.value = false
                                showTrayFlow.value = false
                                trayModeFlow.value = ""
                                activeSubmenuFlow.value = ""
                                GhostShellEngineHub.getOrCreateConsciousness(pipeline.activeShellId).feed(
                                    ConsciousnessPacket(
                                        type = "USER_DRAG_START",
                                        origin = PerceptOrigin.EXTERNAL,
                                        summary = "User dragged companion from ($startMascotX, $startMascotY)",
                                        salience = 0.55,
                                        arousalDelta = 0.06
                                    )
                                )
                            }

                            currentX = (startMascotX + deltaX.toInt()).coerceIn(0, (screenWidth - mascotSize).coerceAtLeast(0))
                            currentY = (startMascotY + deltaY.toInt()).coerceIn(0, (screenHeight - mascotSize - navBarHeight).coerceAtLeast(0))

                            val mascotCenterX = currentX + mascotSize / 2f
                            val mascotCenterY = currentY + mascotSize / 2f
                            val targetCenterX = screenWidth / 2f
                            val targetCenterY = screenHeight - (100f * scale)

                            val distToClose = kotlin.math.hypot(mascotCenterX - targetCenterX, mascotCenterY - targetCenterY)
                            val isNearCloseTarget = distToClose < (48f * scale)

                            if (isNearCloseTarget != isHoveringCloseTargetFlow.value) {
                                isHoveringCloseTargetFlow.value = isNearCloseTarget
                                if (isNearCloseTarget) {
                                    try {
                                        val vibrator = getSystemService(Context.VIBRATOR_SERVICE) as? android.os.Vibrator
                                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                            vibrator?.vibrate(android.os.VibrationEffect.createOneShot(35, android.os.VibrationEffect.DEFAULT_AMPLITUDE))
                                        } else {
                                            @Suppress("DEPRECATION")
                                            vibrator?.vibrate(35)
                                        }
                                    } catch (_: Exception) {}
                                }
                            }

                            val now = System.currentTimeMillis()
                            velocityTracker.addMovement(now, currentX.toFloat(), currentY.toFloat())

                            pipeline.syncCoordinates(currentX, currentY)
                            updateOverlayPosition(currentX, currentY)
                            return true
                        }
                        MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                            val wasActualDrag = isDraggingFlow.value
                            pipeline.isMascotTouchDownFlow.value = false
                            isMascotTouchActive = false
                            lastMascotTouchTimeMs = System.currentTimeMillis()
                            dockOutsideDismissJob?.cancel()
                            isDragging = false
                            isDraggingFlow.value = false
                            isCloseTargetVisibleFlow.value = false

                            if (wasActualDrag && isHoveringCloseTargetFlow.value) {
                                isHoveringCloseTargetFlow.value = false
                                try {
                                    val vibrator = getSystemService(Context.VIBRATOR_SERVICE) as? android.os.Vibrator
                                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                        vibrator?.vibrate(android.os.VibrationEffect.createOneShot(70, android.os.VibrationEffect.DEFAULT_AMPLITUDE))
                                    } else {
                                        @Suppress("DEPRECATION")
                                        vibrator?.vibrate(70)
                                    }
                                } catch (_: Exception) {}
                                stopSelf()
                                return true
                            }

                            val deltaX = mEvent.rawX - startRawX
                            val deltaY = mEvent.rawY - startRawY
                            val dragDist = kotlin.math.hypot(deltaX, deltaY)

                            if (!wasActualDrag && dragDist < tapDragThresholdPx && mEvent.actionMasked == MotionEvent.ACTION_UP) {
                                lastMascotTouchTimeMs = System.currentTimeMillis()
                                dockOutsideDismissJob?.cancel()
                                menuTimeoutTrigger++
                                try {
                                    val vibrator = getSystemService(Context.VIBRATOR_SERVICE) as? android.os.Vibrator
                                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                        vibrator?.vibrate(android.os.VibrationEffect.createOneShot(20, android.os.VibrationEffect.DEFAULT_AMPLITUDE))
                                    } else {
                                        @Suppress("DEPRECATION")
                                        vibrator?.vibrate(20)
                                    }
                                } catch (_: Exception) {}

                                pipeline.throwVelocityX = 0f
                                pipeline.throwVelocityY = 0f
                                pipeline.floatX = currentX.toFloat()
                                pipeline.floatY = currentY.toFloat()

                                val transition = OverlayGeometry.resolveShellTapTransition(
                                    isSnoozed = isSnoozedFlow.value,
                                    showMenu = showMenuFlow.value,
                                    activeSubmenu = activeSubmenuFlow.value,
                                    showBubble = showBubbleFlow.value
                                )

                                if (transition.wokeFromSleepSilently) {
                                    wakeFromSnoozeSilently(resumeFloorPatrol = true)
                                } else {
                                    GhostShellEngineHub.getOrCreateConsciousness(pipeline.activeShellId).feed(
                                        ConsciousnessPacket(
                                            type = "USER_TAP",
                                            origin = PerceptOrigin.EXTERNAL,
                                            summary = "User tapped companion shell",
                                            salience = 0.62,
                                            valenceDelta = 0.10,
                                            drivesDelta = mapOf("socialDrive" to 0.12)
                                        )
                                    )
                                    showMenuFlow.value = transition.nextShowMenu
                                    showTrayFlow.value = transition.nextShowTray
                                    trayModeFlow.value = transition.nextTrayMode
                                    activeSubmenuFlow.value = transition.nextActiveSubmenu
                                    showBubbleFlow.value = transition.nextShowBubble
                                    pipeline.haltLocomotionForUserAttention()
                                    if (!transition.nextShowBubble) {
                                        isBubbleCollapsedFlow.value = false
                                    }
                                    if (transition.triggerUnreadSnoozeIfUnread) {
                                        triggerUnaddressedUnreadSnooze()
                                    }
                                    updateSatelliteWindows(currentX, currentY)
                                }
                            } else if (wasActualDrag && isDockedFlow.value) {
                                resetAnimationTickCounters()
                            } else if (wasActualDrag) {
                                val velocity = velocityTracker.calculateVelocity()
                                dragVelocityX = velocity.first
                                dragVelocityY = velocity.second

                                val speed = kotlin.math.hypot(dragVelocityX, dragVelocityY)
                                if (speed > 12f) {
                                    pipeline.throwVelocityX = dragVelocityX
                                    pipeline.throwVelocityY = dragVelocityY
                                    avatarState = AvatarState.FALLING
                                    activeBehaviorName = "FallFromWall"
                                    activeActionName = "Falling"
                                    resetAnimationTickCounters()
                                    GhostShellEngineHub.getOrCreateConsciousness(pipeline.activeShellId).feed(
                                        ConsciousnessPacket(
                                            type = "USER_FLING",
                                            origin = PerceptOrigin.EXTERNAL,
                                            summary = "User tossed companion (speed=${speed.toInt()})",
                                            salience = 0.78,
                                            valenceDelta = 0.12,
                                            arousalDelta = 0.22,
                                            drivesDelta = mapOf("playfulness" to 0.18)
                                        )
                                    )
                                } else {
                                    pipeline.throwVelocityX = 0f
                                    pipeline.throwVelocityY = 0f
                                    pipeline.floatX = currentX.toFloat()
                                    pipeline.floatY = currentY.toFloat()
                                    activeActionSequenceIndex = 0
                                    activeBehaviorName = "StandUp"
                                    activeActionName = "Stand"
                                    avatarState = AvatarState.IDLE
                                    resetAnimationTickCounters()
                                    GhostShellEngineHub.getOrCreateConsciousness(pipeline.activeShellId).feed(
                                        ConsciousnessPacket(
                                            type = "USER_DRAG_RELEASE",
                                            origin = PerceptOrigin.EXTERNAL,
                                            summary = "User placed companion at ($currentX, $currentY)",
                                            salience = 0.45
                                        )
                                    )
                                }
                            }
                            return true
                        }
                        else -> return false
                    }
                }

                override fun onTapSnoozeWakeUp() {
                    wakeFromSnoozeSilently(resumeFloorPatrol = true)
                }

                override fun onHeadNotificationClick() {
                    pipeline.haltLocomotionForUserAttention()
                    pipeline.floatX = currentX.toFloat()
                    pipeline.floatY = currentY.toFloat()
                    acknowledgeUnreadToMessage()
                }

                override fun onChatIconClick() {
                    menuTimeoutTrigger++
                    if (unreadCountFlow.value > 0 && activeSubmenuFlow.value != "TALK") {
                        // Message-First Default: spine Talk opens standalone L2 Message first when unread > 0
                        acknowledgeUnreadToMessage()
                        return
                    }
                    val nextSubmenu = if (activeSubmenuFlow.value == "TALK") "" else "TALK"
                    activeSubmenuFlow.value = nextSubmenu
                    if (nextSubmenu == "TALK") {
                        showTrayFlow.value = false
                        trayModeFlow.value = ""
                        showMenuFlow.value = false
                    } else {
                        showBubbleFlow.value = false
                    }
                    updateSatelliteWindows()
                }

                override fun onVisionIconClick() {
                    menuTimeoutTrigger++
                    val closingCurrent = showTrayFlow.value && trayModeFlow.value == "VISION"
                    if (closingCurrent) {
                        showTrayFlow.value = false
                        trayModeFlow.value = ""
                    } else {
                        showMenuFlow.value = true
                        showTrayFlow.value = true
                        trayModeFlow.value = "VISION"
                        activeSubmenuFlow.value = ""
                    }
                    updateSatelliteWindows()
                }

                override fun onSettingsIconClick() {
                    menuTimeoutTrigger++
                    val closingCurrent = showTrayFlow.value && trayModeFlow.value == "SETTINGS"
                    if (closingCurrent) {
                        showTrayFlow.value = false
                        trayModeFlow.value = ""
                    } else {
                        showMenuFlow.value = true
                        showTrayFlow.value = true
                        trayModeFlow.value = "SETTINGS"
                        activeSubmenuFlow.value = ""
                    }
                    updateSatelliteWindows()
                }

                override fun onResetPosition() {
                    menuTimeoutTrigger++
                    pipeline.throwVelocityX = 0f
                    pipeline.throwVelocityY = 0f
                    val density = resources.displayMetrics.density
                    val mascotSize = getMascotVisualSizePx(density)
                    currentX = (screenWidth - mascotSize) / 2
                    currentY = (screenHeight - mascotSize - (100 * density).toInt()).coerceAtLeast(0)
                    pipeline.floatX = currentX.toFloat()
                    pipeline.floatY = currentY.toFloat()
                    updateOverlayPosition(currentX, currentY)
                    val msg = "Back in center."
                    bubbleSpeechTextFlow.value = msg
                    showBubbleFlow.value = true
                    isBubbleCollapsedFlow.value = false
                    speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(msg)
                    speechTicksRemaining = 200
                }

                override fun onSnoozeToggle() {
                    menuTimeoutTrigger++
                    if (isSnoozedFlow.value) {
                        wakeFromSnoozeSilently(resumeFloorPatrol = true)
                    } else {
                        enterDeepSnooze()
                    }
                }

                override fun onThemeToggle() {
                    menuTimeoutTrigger++
                    val nextTheme = when (currentTheme.value) {
                        CompanionTheme.GOOGLE_LIGHT -> CompanionTheme.GOOGLE_DARK
                        CompanionTheme.GOOGLE_DARK -> CompanionTheme.NEON_COSMOS
                        CompanionTheme.NEON_COSMOS -> CompanionTheme.GOOGLE_LIGHT
                    }
                    CompanionTheme.save(context, nextTheme)
                    currentTheme.value = nextTheme
                }

                override fun onLightingToggle() {
                    menuTimeoutTrigger++
                    val targetShellId = profileStateFlow.value.selectedShellId
                    val curLit = CompanionLighting.resolveShellLighting(
                        targetShellId,
                        isLightingEnabledFlow.value,
                        shellLightingOverridesFlow.value
                    )
                    val nextLit = !curLit
                    val updatedOverrides = CompanionLighting.withShellOverride(
                        shellLightingOverridesFlow.value,
                        targetShellId,
                        nextLit
                    )
                    shellLightingOverridesFlow.value = updatedOverrides
                    val prefs = context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                    prefs.edit()
                        .putString(CompanionLighting.PREF_KEY_SHELL_OVERRIDES, CompanionLighting.serializeOverrides(updatedOverrides))
                        .apply()
                }

                override fun onSignatureClick() {
                    menuTimeoutTrigger++
                    val shellId = profileStateFlow.value.selectedShellId
                    val specialId = CompanionActionRegistry.getActionsForShell(shellId)
                        .firstOrNull { it.key !in setOf("idle", "walk", "sit", "dragged", "sleep") }?.key ?: "special"
                    forceAction(specialId, suppressBubble = true)
                }

                override fun onSizeCycleClick() {
                    menuTimeoutTrigger++
                    val nextPreset = CompanionTheme.nextCanonicalSizePreset(sizeScale)
                    CompanionTheme.setCompanionScale(context, nextPreset.scale)
                    sizeScale = nextPreset.scale
                }

                override fun onDropTreatClick() {
                    menuTimeoutTrigger++
                    val droppedKind = activeTreatKindFlow.value
                    val nextKind = when (droppedKind) {
                        "meat" -> "coin"
                        "coin" -> "cake"
                        else -> "meat"
                    }
                    activeTreatKindFlow.value = nextKind
                    droppedCollectibleKindFlow.value = droppedKind
                    droppedCollectibleSeqFlow.value = droppedCollectibleSeqFlow.value + 1
                    collectibleDropJob?.cancel()
                    collectibleDropJob = scope.launch(Dispatchers.Main) {
                        delay(1150L)
                        if (!isSnoozedFlow.value) {
                            forceAction("Cheer", suppressBubble = true, durationTicksOverride = 48)
                        }
                        delay(900L)
                        droppedCollectibleKindFlow.value = null
                    }
                }

                override fun onLiveShareToggleClick() {
                    menuTimeoutTrigger++
                    if (isVisionActiveFlow.value) {
                        onStopVisionClick()
                    } else {
                        showMenuFlow.value = false
                        showTrayFlow.value = false
                        trayModeFlow.value = ""
                        onSelectVisionMode("SHARE_SCREEN")
                        visionManager.startShareScreen()
                    }
                }

                override fun onClip8sClick() {
                    menuTimeoutTrigger++
                    if (isRecordingClipFlow.value) {
                        clip8sJob?.cancel()
                        isRecordingClipFlow.value = false
                        return
                    }
                    showMenuFlow.value = false
                    showTrayFlow.value = false
                    trayModeFlow.value = ""
                    isRecordingClipFlow.value = true
                    clip8sJob?.cancel()
                    clip8sJob = scope.launch(Dispatchers.Main) {
                        val msg = "Capturing 8s screen clip..."
                        bubbleSpeechTextFlow.value = msg
                        showBubbleFlow.value = true
                        speechTtlRemainingMs = 8200L
                        updateSatelliteWindows()
                        delay(8000L)
                        isRecordingClipFlow.value = false
                        onSelectVisionMode("ONESHOT")
                        visionManager.triggerScreenshotNow()
                    }
                }

                override fun onVisualScanClick() {
                    menuTimeoutTrigger++
                    showMenuFlow.value = false
                    showTrayFlow.value = false
                    trayModeFlow.value = ""
                    onSelectVisionMode("ONESHOT")
                    visionManager.triggerScreenshotNow()
                }

                override fun onPowerOff() {
                    context.stopService(Intent(context, TinyAvatar::class.java))
                }

                override fun onProfileClick() {
                    menuTimeoutTrigger++
                    val intent = Intent(context, com.example.MainActivity::class.java).apply {
                        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                    }
                    context.startActivity(intent)
                }

                override fun onTelemetryToggle() {
                    menuTimeoutTrigger++
                    val enabled = !pipeline.isShellTelemetryEnabled
                    val prefs = context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                    prefs.edit().putBoolean("shell_telemetry_enabled", enabled).apply()
                    pipeline.isShellTelemetryEnabled = enabled
                    val msg = if (enabled) "Labs: Telemetry On" else "Labs: Telemetry Off"
                    bubbleSpeechTextFlow.value = msg
                    showBubbleFlow.value = true
                    speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(msg)
                }

                override fun onSurpriseMeClick() {
                    menuTimeoutTrigger++
                    scope.launch {
                        loadingBrainSpeechFlow.value = true
                        bubbleSpeechTextFlow.value = ""
                        showBubbleFlow.value = true
                        val prof = profileStateFlow.value
                        val replyText = geminiBrain.talkToAvatar(
                            userMessage = "Surprise me with a short, witty notification message!",
                            companionLevel = 1,
                            friendshipTier = prof.name,
                            strength = 10,
                            wisdom = 10,
                            charisma = 10,
                            historicConversation = emptyList(),
                            base64Image = null,
                            userName = prof.userName,
                            userPriorities = prof.userPriorities
                        )
                        bubbleSpeechTextFlow.value = replyText
                        showBubbleFlow.value = true
                        isBubbleCollapsedFlow.value = false
                        speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(replyText)
                        speechTicksRemaining = 300
                        loadingBrainSpeechFlow.value = false
                    }
                }

                override fun onMuteToggle() {
                    menuTimeoutTrigger++
                    val currentFreq = CognitiveChatFrequency.fromKey(muteLevelFlow.value)
                    val nextFreq = when (currentFreq) {
                        CognitiveChatFrequency.ACTIVE -> CognitiveChatFrequency.BALANCED
                        CognitiveChatFrequency.BALANCED -> CognitiveChatFrequency.RELAXED
                        CognitiveChatFrequency.RELAXED -> CognitiveChatFrequency.MUTED
                        CognitiveChatFrequency.MUTED -> CognitiveChatFrequency.ACTIVE
                    }
                    muteLevelFlow.value = nextFreq.key
                    val prefs = context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                    prefs.edit().putString("companion_mute_level", nextFreq.key).apply()
                    if (nextFreq == CognitiveChatFrequency.MUTED) {
                        bubbleSpeechTextFlow.value = ""
                        showBubbleFlow.value = false
                        isBubbleCollapsedFlow.value = false
                        unreadCountFlow.value = 0
                        speechTtlRemainingMs = 0L
                        speechTicksRemaining = 0
                    } else {
                        val msg = "Chat Pace: ${nextFreq.title}"
                        bubbleSpeechTextFlow.value = msg
                        showBubbleFlow.value = true
                        speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(msg)
                        speechTicksRemaining = 200
                    }
                }

                override fun onPinClick() {
                    menuTimeoutTrigger++
                    pipeline.isDocked = !pipeline.isDocked
                    GhostShellEngineHub.getOrCreateConsciousness(pipeline.activeShellId).feed(
                        ConsciousnessPacket(
                            type = if (pipeline.isDocked) "SHELL_PINNED" else "SHELL_UNPINNED",
                            origin = PerceptOrigin.EXTERNAL,
                            summary = if (pipeline.isDocked) "User anchored companion in place" else "User released companion to roam",
                            salience = 0.55
                        )
                    )
                }

                override fun onCloseBubble() {
                    stopContinuousVoiceSession()
                    isBubbleHoveredFlow.value = false
                    showBubbleFlow.value = false
                    bubbleSpeechTextFlow.value = ""
                    isBubbleCollapsedFlow.value = false
                    speechTtlRemainingMs = 0L
                    speechTicksRemaining = 0
                    showBubble = false
                    bubbleSpeechText = ""
                    isBubbleExpanded = false
                    bubblePromptContext = null
                    requestInsetsUpdate()
                    updateSatelliteWindows()
                }

                override fun onToggleBubbleExpand() {
                    isBubbleExpanded = !isBubbleExpanded
                    requestInsetsUpdate()
                }

                override fun onReplyBubbleClick() {
                    menuTimeoutTrigger++
                    replyContextText = bubbleSpeechText.takeIf { it.isNotBlank() }
                    // Keep L2 speech bubble visible above L5 Talk Panel (stacked 7.dp apart in 288.dp paired mode!)
                    showBubbleFlow.value = true
                    activeSubmenuFlow.value = "TALK"
                    showTrayFlow.value = false
                    trayModeFlow.value = ""
                    showMenuFlow.value = false
                    updateSatelliteWindows()
                }

                override fun onClearReplyContext() {
                    replyContextText = null
                }

                override fun onBubbleSizeChanged(widthPx: Int, heightPx: Int) {
                    if (speechBubbleMeasuredHeightPxFlow.value != heightPx && heightPx > 0) {
                        speechBubbleMeasuredHeightPxFlow.value = heightPx
                        requestInsetsUpdate()
                    }
                }

                override fun onBubbleHoverChanged(hovered: Boolean) {
                    isBubbleHoveredFlow.value = hovered
                }

                override fun onChatInputChange(text: String) {
                    chatInputTextFlow.value = text
                    menuTimeoutTrigger++
                }

                override fun onAttachClick() {
                    menuTimeoutTrigger++
                    showMenuFlow.value = false
                    showTrayFlow.value = false
                    trayModeFlow.value = ""
                    startImagePickerFlow()
                }

                override fun onRemoveAttachmentClick() {
                    menuTimeoutTrigger++
                    attachedImageBase64Flow.value = null
                    attachedImageBitmapFlow.value = null
                }

                override fun onSayClick() {
                    menuTimeoutTrigger++
                    val currentText = chatInputTextFlow.value.trim()
                    val normalizedSlash = currentText.lowercase()
                    if (normalizedSlash == "/dnd" || normalizedSlash == "/mute") {
                        val nextDnd = !CompanionTheme.isDoNotDisturbEnabled(this@TinyAvatar)
                        CompanionTheme.setDoNotDisturbEnabled(this@TinyAvatar, nextDnd)
                        chatInputTextFlow.value = ""
                        userInitiatedBubbleActive = true
                        bubblePromptContext = currentText
                        isBubbleExpanded = true
                        replyContextText = null
                        val statusMsg = if (nextDnd) {
                            "Do Not Disturb enabled — notification bubbles and autonomous messages are off."
                        } else {
                            "Do Not Disturb off — notifications and companion messages restored."
                        }
                        unreadCountFlow.value = 0
                        bubbleSpeechTextFlow.value = statusMsg
                        showBubbleFlow.value = true
                        isBubbleCollapsedFlow.value = false
                        speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(statusMsg)
                        speechTicksRemaining = 300
                        updateSatelliteWindows()
                        return
                    }
                    val hasAttachedImage = attachedImageBase64Flow.value != null || latestCapturedScreenBase64 != null
                    if (currentText.isNotBlank() || hasAttachedImage) {
                        userInitiatedBubbleActive = true
                        loadingBrainSpeechFlow.value = true
                        bubbleSpeechTextFlow.value = ""
                        showBubbleFlow.value = true
                        val usrMsg = if (currentText.isNotBlank()) currentText else "What do you see in this image?"
                        chatInputTextFlow.value = ""
                        val imageToUse = attachedImageBase64Flow.value ?: latestCapturedScreenBase64
                        val bitmapToUse = attachedImageBitmapFlow.value
                        attachedImageBase64Flow.value = null
                        attachedImageBitmapFlow.value = null
                        updateSatelliteWindows()

                        scope.launch {
                            val savedImageUri = try {
                                if (bitmapToUse != null && !bitmapToUse.isRecycled) {
                                    ImageStorageManager.saveBitmapToInternalStorage(this@TinyAvatar, bitmapToUse)
                                } else if (!imageToUse.isNullOrBlank()) {
                                    ImageStorageManager.saveBase64ToInternalStorage(this@TinyAvatar, imageToUse)
                                } else null
                            } catch (e: Exception) {
                                Log.w("TinyAvatar", "Failed to cache attached image to disk: ${e.message}")
                                null
                            }

                            repository.addChatMessage(ChatMessage(isUser = true, text = usrMsg, imageUri = savedImageUri?.toString(), imageBase64 = null))
                            val history = repository.getChatHistoryDirect()

                            val currentProfile = profileStateFlow.value
                            GhostShellEngineHub.worldBlackboard.recordUserActivity("whisper")
                            GhostShellEngineHub.worldBlackboard.emitEvent(
                                type = "USER_CHAT",
                                payload = mapOf("shellId" to currentProfile.selectedShellId, "channel" to "overlay_whisper"),
                                salience = 0.85
                            )
                            val consciousness = GhostShellEngineHub.getOrCreateConsciousness(currentProfile.selectedShellId)
                            consciousness.feed(
                                ConsciousnessPacket(
                                    type = "USER_WHISPER",
                                    origin = PerceptOrigin.EXTERNAL,
                                    summary = "User whispered: ${usrMsg.take(120)}",
                                    salience = 0.88,
                                    valenceDelta = 0.16,
                                    arousalDelta = 0.10,
                                    drivesDelta = mapOf("socialDrive" to 0.20, "curiosity" to 0.12)
                                )
                            )
                            val consciousnessContext = consciousness.samplePromptContext().formatPromptBlock()
                            val replyText = geminiBrain.talkToAvatar(
                                userMessage = usrMsg,
                                companionLevel = 1,
                                friendshipTier = currentProfile.name,
                                strength = 10,
                                wisdom = 10,
                                charisma = 10,
                                historicConversation = history,
                                base64Image = imageToUse,
                                userName = currentProfile.userName,
                                userPriorities = currentProfile.userPriorities,
                                context = this@TinyAvatar,
                                consciousnessContext = consciousnessContext
                            )
                            val replyMsgObj = ChatMessage(isUser = false, text = replyText)
                            repository.addChatMessage(replyMsgObj)
                            bubblePromptContext = usrMsg
                            isBubbleExpanded = true
                            replyContextText = null
                            unreadCountFlow.value = 0
                            bubbleSpeechTextFlow.value = replyText
                            showBubbleFlow.value = true
                            isBubbleCollapsedFlow.value = false
                            speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(replyText)
                            speechTicksRemaining = 500
                            loadingBrainSpeechFlow.value = false
                            updateSatelliteWindows()
                        }
                    }
                }

                override fun onMicClick() {
                    menuTimeoutTrigger++
                    if (isVoiceContinuousSessionFlow.value || isVoiceListeningFlow.value) {
                        stopContinuousVoiceSession()
                        val msg = "Voice session ended."
                        bubbleSpeechTextFlow.value = msg
                        showBubbleFlow.value = true
                        isBubbleCollapsedFlow.value = false
                        speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(msg)
                        speechTicksRemaining = 150
                        updateSatelliteWindows()
                        return
                    }

                    showMenuFlow.value = false
                    showTrayFlow.value = false
                    trayModeFlow.value = ""
                    activeSubmenuFlow.value = ""
                    updateSatelliteWindows()

                    startContinuousVoiceSession()
                }

                override fun onTakeScreenshotClick() {
                    menuTimeoutTrigger++
                    showMenuFlow.value = false
                    showTrayFlow.value = false
                    trayModeFlow.value = ""
                    activeSubmenuFlow.value = ""
                    visionManager.triggerScreenshotNow()
                }

                override fun onStartShareScreenClick() {
                    menuTimeoutTrigger++
                    showMenuFlow.value = false
                    showTrayFlow.value = false
                    trayModeFlow.value = ""
                    activeSubmenuFlow.value = ""
                    visionManager.startShareScreen()
                }

                override fun onStartShareAppClick() {
                    menuTimeoutTrigger++
                    showMenuFlow.value = false
                    showTrayFlow.value = false
                    trayModeFlow.value = ""
                    activeSubmenuFlow.value = ""
                    visionManager.startShareApp()
                }

                override fun onStopVisionClick() {
                    menuTimeoutTrigger++
                    activeSubmenuFlow.value = ""
                    isVisionActiveFlow.value = false
                    val prefs = context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                    prefs.edit().putBoolean("companion_vision_active", false).apply()
                    val msg = "Vision sharing stopped."
                    bubbleSpeechTextFlow.value = msg
                    showBubbleFlow.value = true
                    isBubbleCollapsedFlow.value = false
                    speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(msg)
                    speechTicksRemaining = 300
                    stopVisionSharingFlow()
                }

                override fun onSelectVisionMode(mode: String) {
                    visionModeFlow.value = mode
                    val prefs = context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                    prefs.edit().putString("companion_vision_mode", mode).apply()
                }

                override fun onVisionHzChange(hz: Int) {
                    visionHzFlow.value = hz
                    val prefs = context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                    prefs.edit().putInt("companion_vision_hz", hz).apply()
                }

                override fun onPerformanceIconClick() {
                    menuTimeoutTrigger++
                    val newSubmenu = if (activeSubmenuFlow.value == "PERF") "" else "PERF"
                    activeSubmenuFlow.value = newSubmenu
                    if (newSubmenu == "PERF") {
                        showTrayFlow.value = false
                        trayModeFlow.value = ""
                        showMenuFlow.value = false
                    }
                }

                override fun onPerformanceModeChange(mode: com.example.tinyavatar.PerformanceMode) {
                    menuTimeoutTrigger++
                    pipeline.performanceMode = mode
                    val prefs = getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                    prefs.edit()
                        .putString("companion_performance_mode", mode.name)
                        .putInt("companion_fps", mode.targetFps)
                        .apply()
                }

                override fun onFpsSliderChange(fpsVal: Int) {
                    menuTimeoutTrigger++
                    pipeline.setTargetFps(fpsVal)
                    val prefs = getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                    prefs.edit()
                        .putInt("companion_fps", fpsVal)
                        .putString("companion_performance_mode", pipeline.performanceMode.name)
                        .apply()
                }

                override fun onHardwareBoostToggle(enabled: Boolean) {
                    menuTimeoutTrigger++
                    pipeline.hardwareBoost = enabled
                    val prefs = getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                    prefs.edit().putBoolean("companion_hardware_boost", enabled).apply()
                }

                override fun onChatCadenceChange(freq: com.example.tinyavatar.CognitiveChatFrequency) {
                    menuTimeoutTrigger++
                    muteLevelFlow.value = freq.key
                    val prefs = context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                    prefs.edit().putString("companion_mute_level", freq.key).apply()
                    if (freq == com.example.tinyavatar.CognitiveChatFrequency.MUTED) {
                        bubbleSpeechTextFlow.value = ""
                        showBubbleFlow.value = false
                        isBubbleCollapsedFlow.value = false
                        unreadCountFlow.value = 0
                        speechTtlRemainingMs = 0L
                        speechTicksRemaining = 0
                    } else {
                        val msg = "Chat Pace: ${freq.title}"
                        bubbleSpeechTextFlow.value = msg
                        showBubbleFlow.value = true
                        speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(msg)
                        speechTicksRemaining = 200
                    }
                }

                override fun onDismissMenu() {
                    menuTimeoutTrigger++
                    if (showMenuFlow.value || showTrayFlow.value || activeSubmenuFlow.value.isNotEmpty()) {
                        val wasTalk = activeSubmenuFlow.value == "TALK"
                        showMenuFlow.value = false
                        showTrayFlow.value = false
                        trayModeFlow.value = ""
                        activeSubmenuFlow.value = ""
                        if (wasTalk) {
                            showBubbleFlow.value = false
                        }
                        triggerUnaddressedUnreadSnooze()
                        updateWindowSize(showMenu = false, showTray = false, activeSubmenu = "")
                    }
                }
            }
        }

        return Pair(renderState, renderCallbacks)
    }

    @OptIn(ExperimentalComposeUiApi::class)
    @Composable
    fun TinyAvatarOverlayContent() {
        val (renderState, renderCallbacks) = rememberShellStateAndCallbacks()
        MascotOverlayBox(
            state = renderState,
            callbacks = renderCallbacks
        )
    }

    @OptIn(ExperimentalComposeUiApi::class)
    @Composable
    fun ActionDockOverlayContent() {
        val (renderState, renderCallbacks) = rememberShellStateAndCallbacks()
        ActionDockOverlayBox(
            state = renderState,
            callbacks = renderCallbacks,
            isOnRightHalf = !renderState.windowState.isTrayOnRight
        )
    }

    @OptIn(ExperimentalComposeUiApi::class)
    @Composable
    fun DialogWingOverlayContent() {
        val (renderState, renderCallbacks) = rememberShellStateAndCallbacks()
        val isOnBottomHalf = currentY > screenHeight / 2
        DialogWingOverlayBox(
            state = renderState,
            callbacks = renderCallbacks,
            isOnBottomHalf = isOnBottomHalf
        )
    }

    private fun getQuoteForState(state: AvatarState): String {
        return when (state) {
            AvatarState.IDLE -> listOf(
                "Observing your progress... You're doing great!",
                "Taking a moment to meditate and clear the cache.",
                "Just standing by if you need any assistance!",
                "Blinking... Did you know taking breaks is good for productivity?"
            ).random()
            AvatarState.WALKING -> listOf(
                "Patrolling the edges of your viewport!",
                "Running security diagnostics on your active windows...",
                "Searching for rogue processes... Everything looks clean!",
                "Let's go on a little stroll together."
            ).random()
            AvatarState.SITTING -> listOf(
                "Ah, sitting down to analyze the background telemetry.",
                "Resting my legs for a moment... Code-compilation complete!",
                "Reading through the active system logs...",
                "Pondering the secrets of the digital universe."
            ).random()
            AvatarState.CHEERING -> listOf(
                "You can do this, master! Sending you maximum energy!",
                "Keep going! You are making incredible progress!",
                "Celebration dance! System efficiency is at 100%!"
            ).random()
            AvatarState.CLIMBING_WALL -> listOf(
                "Climbing the firewall bounds! Wheee!",
                "Scaling the coordinate grid. Almost at the ceiling!",
                "Defying the system layout gravity!"
            ).random()
            AvatarState.CEILING_WALK -> listOf(
                "Walking upside down is my specialty!",
                "Gravity is just a suggestion in my world!",
                "Look at me, master! I'm defying physics!"
            ).random()
            AvatarState.FALLING -> listOf(
                "Aaaah! Gravity always wins!",
                "Descending gracefully! Hold on!",
                "Wheeeee! Free fall initiated!"
            ).random()
            else -> "At your service, master!"
        }
    }

    override fun onDestroy() {
        GhostShellEngineHub.heartbeatClock.unsubscribe(HeartbeatStratum.SENSORY_SPATIAL, "tinyavatar_spatial")
        GhostShellEngineHub.heartbeatClock.unsubscribe(HeartbeatStratum.CONSCIOUSNESS, "tinyavatar_consciousness")
        GhostShellEngineHub.heartbeatClock.unsubscribe(HeartbeatStratum.WORLD_DIRECTOR, "tinyavatar_world_ai")
        GhostShellEngineHub.heartbeatClock.stop()
        GhostShellEngineHub.worldBlackboard.emitEvent(
            type = "SHELL_RECALLED",
            payload = mapOf("shellId" to pipeline.activeShellId, "slot" to "primary"),
            salience = 0.65
        )
        multiShellCoordinator?.destroy()
        multiShellCoordinator = null
        ScreenshotHelperActivity.onPermissionResult = null
        cleanupContinuousSharing()
        stopContinuousVoiceSession()
        super.onDestroy()
        pipeline.stop()
        instance = null
        isRunningFlow.value = false
        Log.d("TinyAvatar", "Destroying overlay TinyAvatar")
        try {
            val prefs = getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
            prefs.unregisterOnSharedPreferenceChangeListener(prefListener)
        } catch (e: Exception) {
            Log.e("TinyAvatar", "Failed to unregister prefListener in onDestroy: ${e.message}")
        }
        serviceLifecycleOwner.stop()
        closeTargetComposeView?.let {
            try { windowManager.removeView(it) } catch (_: Exception) {}
        }
        dockComposeView?.let {
            try { windowManager.removeView(it) } catch (_: Exception) {}
            dockComposeView = null
        }
        dialogComposeView?.let {
            try { windowManager.removeView(it) } catch (_: Exception) {}
            dialogComposeView = null
        }
        composeView?.let {
            try {
                windowManager.removeView(it)
            } catch (e: Exception) {
                Log.e("TinyAvatar", "Failed to remove overlay view: ${e.message}")
            }
        }
        if (isTelemetryAdded) {
            try {
                telemetryComposeView?.let { windowManager.removeView(it) }
            } catch (e: Exception) {
                Log.e("TinyAvatar", "Failed to remove telemetry overlay view: ${e.message}")
            }
        }
        rigCadenceJob?.cancel()
        hoverDwellJob?.cancel()
        snoozeZzzJob?.cancel()
        collectibleDropJob?.cancel()
        clip8sJob?.cancel()
        scope.cancel()
    }

    private fun updateTelemetryOverlayState(enabled: Boolean) {
        if (enabled) {
            if (isTelemetryAdded) return
            val density = resources.displayMetrics.density
            val telWidth = (200 * density).toInt()
            val telHeight = (180 * density).toInt()
            
            telemetryLayoutParams = WindowManager.LayoutParams().apply {
                type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                } else {
                    @Suppress("DEPRECATION")
                    WindowManager.LayoutParams.TYPE_PHONE
                }
                format = PixelFormat.TRANSLUCENT
                flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                        WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS
                gravity = Gravity.TOP or Gravity.END
                width = telWidth
                height = telHeight
                x = (8 * density).toInt()
                y = (8 * density).toInt() // Position cleanly in the top-right corner
            }
            
            telemetryComposeView = ComposeView(this).apply {
                setViewTreeLifecycleOwner(serviceLifecycleOwner)
                setViewTreeViewModelStoreOwner(serviceLifecycleOwner)
                setViewTreeSavedStateRegistryOwner(serviceLifecycleOwner)
                
                setContent {
                    AvatarCompanionTheme {
                        val theme = CompanionTheme.load(this@TinyAvatar)
                        val telemetry by TinyAvatarTelemetry.liveData.collectAsState()
                        val memoryBytes by produceState(initialValue = Runtime.getRuntime().totalMemory() - Runtime.getRuntime().freeMemory()) {
                            while (true) {
                                value = Runtime.getRuntime().totalMemory() - Runtime.getRuntime().freeMemory()
                                delay(1500)
                            }
                        }
                        val maxMemoryBytes = Runtime.getRuntime().maxMemory()
                        val usedMemMb = memoryBytes / (1024 * 1024)
                        val maxMemMb = maxMemoryBytes / (1024 * 1024)
                        
                        Box(
                            modifier = Modifier.fillMaxSize(),
                            contentAlignment = Alignment.TopEnd
                        ) {
                            var isExpanded by remember { mutableStateOf(false) }
                            if (!isExpanded) {
                                Box(
                                    modifier = Modifier
                                        .shadow(elevation = 4.dp, shape = RoundedCornerShape(10.dp))
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(
                                            if (theme == CompanionTheme.GOOGLE_LIGHT) Color.White.copy(alpha = 0.95f)
                                            else Color(0xFF1E1E2C).copy(alpha = 0.9f)
                                        )
                                        .clickable(
                                            interactionSource = remember { MutableInteractionSource() },
                                            indication = null
                                        ) { isExpanded = true }
                                        .padding(horizontal = 8.dp, vertical = 4.dp)
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                                    ) {
                                        CompanionVectorIcon(
                                            name = "telemetry",
                                            color = theme.accentColor,
                                            size = 11.dp,
                                            modifier = Modifier.size(11.dp)
                                        )
                                        Text(
                                            text = "${usedMemMb}MB",
                                            color = theme.panelTextPrimary,
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                }
                            } else {
                                Card(
                                    modifier = Modifier
                                        .width(180.dp)
                                        .clip(RoundedCornerShape(8.dp)),
                                    colors = CardDefaults.cardColors(
                                        containerColor = theme.panelBg
                                    )
                                ) {
                                    Column(
                                        modifier = Modifier.padding(10.dp),
                                        verticalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(
                                                text = "DIAGNOSTICS",
                                                fontSize = 9.sp,
                                                fontWeight = FontWeight.Black,
                                                color = theme.panelTextSecondary,
                                                letterSpacing = 0.5.sp
                                            )
                                            Row(
                                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Box(
                                                    modifier = Modifier
                                                        .clip(RoundedCornerShape(4.dp))
                                                        .background(Color(0xFF0D47A1).copy(alpha = 0.15f))
                                                        .clickable {
                                                            val history = TinyAvatarTelemetry.historyData.value
                                                            val logString = if (history.isNotEmpty()) {
                                                                history.joinToString("\n") { entry ->
                                                                    String.format(
                                                                        java.util.Locale.US,
                                                                        "[%.2fs] Mascot:(%d,%d) Win:(%d,%d) Drag:%b %s",
                                                                        entry.relativeSec, entry.mascotX, entry.mascotY, entry.windowX, entry.windowY, entry.isDragging, entry.action
                                                                    )
                                                                }
                                                            } else {
                                                                "Diagnostics Log:\nJVM Memory: ${usedMemMb}M/${maxMemMb}M\nCoordinates: X:${telemetry.x} Y:${telemetry.y}\nPhysics State: ${telemetry.state.name}"
                                                            }
                                                            val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
                                                            val clip = android.content.ClipData.newPlainText("Companion Diagnostics Log", logString)
                                                            clipboard.setPrimaryClip(clip)
                                                            android.widget.Toast.makeText(context, "Copied log to clipboard", android.widget.Toast.LENGTH_SHORT).show()
                                                        }
                                                        .padding(horizontal = 6.dp, vertical = 2.dp)
                                                ) {
                                                    Text("COPY LOG", color = Color(0xFF0D47A1), fontSize = 8.5.sp, fontWeight = FontWeight.ExtraBold)
                                                }
                                                Box(
                                                    modifier = Modifier
                                                        .clip(CircleShape)
                                                        .clickable { isExpanded = false }
                                                        .padding(2.dp)
                                                ) {
                                                    CompanionVectorIcon(
                                                        name = "close",
                                                        color = theme.panelTextSecondary,
                                                        size = 11.dp,
                                                        modifier = Modifier.size(11.dp)
                                                    )
                                                }
                                            }
                                        }
                                        
                                        val labelColor = theme.panelTextSecondary
                                        val valueColor = theme.panelTextPrimary
                                        
                                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween
                                            ) {
                                                Text("JVM Memory", fontSize = 9.5.sp, color = labelColor, fontWeight = FontWeight.Bold)
                                                Text("${usedMemMb}M/${maxMemMb}M", fontSize = 9.5.sp, color = theme.accentColor, fontWeight = FontWeight.Black)
                                            }
                                            
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween
                                            ) {
                                                Text("Coordinates", fontSize = 9.5.sp, color = labelColor, fontWeight = FontWeight.Bold)
                                                Text("X:${telemetry.x} Y:${telemetry.y}", fontSize = 9.5.sp, color = valueColor, fontWeight = FontWeight.Medium)
                                            }
                                            
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween
                                            ) {
                                                Text("Physics State", fontSize = 9.5.sp, color = labelColor, fontWeight = FontWeight.Bold)
                                                Text(telemetry.state.name, fontSize = 9.5.sp, color = valueColor, fontWeight = FontWeight.Medium)
                                            }
                                            
                                            val currentFps by fpsFlow.collectAsState()
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween
                                            ) {
                                                Text("Mascot Tick", fontSize = 9.5.sp, color = labelColor, fontWeight = FontWeight.Bold)
                                                Text("${currentFps}Hz", fontSize = 9.5.sp, color = valueColor, fontWeight = FontWeight.Medium)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            try {
                windowManager.addView(telemetryComposeView, telemetryLayoutParams)
                isTelemetryAdded = true
            } catch (e: Exception) {
                Log.e("TinyAvatar", "Failed to add telemetry overlay view: ${e.message}")
            }
        } else {
            if (!isTelemetryAdded) return
            try {
                telemetryComposeView?.let { windowManager.removeView(it) }
            } catch (e: Exception) {
                Log.e("TinyAvatar", "Failed to remove telemetry overlay view: ${e.message}")
            }
            telemetryComposeView = null
            telemetryLayoutParams = null
            isTelemetryAdded = false
        }
    }

    fun getComposeViewForCapture(): ComposeView? = composeView

    private lateinit var visionManager: TinyAvatarVisionManager

    private fun promoteToForeground() {
        TinyAvatarNotificationManager.promoteToForeground(this)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        promoteToForeground()
        intent?.getStringExtra("action_say")?.let { text ->
            postSpeechDialogue(text)
        }
        intent?.getStringExtra("action_voice_command")?.let { cmdText ->
            val result = VoiceCommandEngine.parse(cmdText)
            when (result) {
                is VoiceCommandResult.Success -> {
                    if (result.command != MascotCommand.SLEEP) {
                        postSpeechDialogue("Command: \"$cmdText\"\n${result.feedbackText}")
                    } else {
                        enterDeepSnooze()
                        return START_STICKY
                    }
                    executeVoiceCommand(result.command)
                }
                is VoiceCommandResult.Unrecognized -> {
                    postSpeechDialogue(result.suggestionText)
                }
            }
        }
        if (intent?.action == "com.example.tinyavatar.ACTION_VOICE_COMMAND") {
            val cmdText = intent.getStringExtra("command") ?: ""
            val result = VoiceCommandEngine.parse(cmdText)
            when (result) {
                is VoiceCommandResult.Success -> {
                    if (result.command != MascotCommand.SLEEP) {
                        postSpeechDialogue("Command: \"$cmdText\"\n${result.feedbackText}")
                    } else {
                        enterDeepSnooze()
                        return START_STICKY
                    }
                    executeVoiceCommand(result.command)
                }
                is VoiceCommandResult.Unrecognized -> {
                    postSpeechDialogue(result.suggestionText)
                }
            }
        }
        if (intent != null && (intent.hasExtra("action_move_x") || intent.hasExtra("action_move_y"))) {
            val targetX = intent.getIntExtra("action_move_x", currentX)
            val targetY = intent.getIntExtra("action_move_y", currentY)
            scope.launch(Dispatchers.Main) {
                currentX = targetX
                currentY = targetY
                pipeline.floatX = targetX.toFloat()
                pipeline.floatY = targetY.toFloat()
                pipeline.syncCoordinates(currentX, currentY)
                updateOverlayPosition(currentX, currentY)
                requestInsetsUpdate()
            }
        }
        return START_STICKY
    }

    fun promoteToMediaProjection() {
        TinyAvatarNotificationManager.promoteToMediaProjection(this)
    }

    private fun demoteFromMediaProjection() {
        TinyAvatarNotificationManager.demoteFromMediaProjection(this)
    }

    private fun startVisionSharingFlow() = visionManager.startVisionSharingFlow()
    private fun stopVisionSharingFlow() = visionManager.stopVisionSharingFlow()
    private fun restartVisionSharing() = visionManager.restartVisionSharing()
    fun initContinuousSharing(projection: android.media.projection.MediaProjection): Boolean = visionManager.initContinuousSharing(projection)
    fun triggerOneShotVision(projection: android.media.projection.MediaProjection) = visionManager.triggerOneShotVision(projection)
    private fun startImagePickerFlow() = visionManager.startImagePickerFlow()
    private fun triggerLocalOverlayCapture() = visionManager.triggerLocalOverlayCapture(composeView)
    private fun cleanupContinuousSharing() = visionManager.cleanupContinuousSharing()

    fun saySomething(text: String, isAutonomous: Boolean = false) {
        if (!doNotDisturbFlow.value) {
            userInitiatedBubbleActive = false
        }
        TinyAvatarSpeechManager.saySomething(
            text = text,
            isAutonomous = isAutonomous,
            muteLevel = muteLevelFlow.value,
            bubbleSpeechTextFlow = bubbleSpeechTextFlow,
            showBubbleFlow = showBubbleFlow,
            isBubbleCollapsedFlow = isBubbleCollapsedFlow,
            bubbleStyle = DialogueBubbleStyle.fromKey(bubbleStyleFlow.value),
            onSetSpeechTicks = { speechTicksRemaining = it },
            shellId = pipeline.activeShellId,
            isSnoozed = isSnoozedFlow.value,
            isConversationOpen = showBubbleFlow.value || activeSubmenuFlow.value == "TALK",
            unreadCountFlow = unreadCountFlow,
            onUnreadQueued = { onUnreadThoughtQueued() },
            onSetSpeechTtlMs = { speechTtlRemainingMs = it },
            doNotDisturb = doNotDisturbFlow.value
        )
    }

    fun forceAction(actionName: String, suppressBubble: Boolean = false, durationTicksOverride: Int? = null) {
        pipeline.forceAction(actionName, suppressBubble, durationTicksOverride)
    }

    fun executeVoiceCommand(command: MascotCommand) {
        if (command == MascotCommand.SLEEP) {
            enterDeepSnooze()
            return
        }
        isDocked = false
        isDockedFlow.value = false
        pipeline.isDocked = false
        pipeline.isDockedFlow.value = false
        if (command == MascotCommand.RECENTER) {
            recenterAvatar()
        } else if (command == MascotCommand.HELP) {
            postSpeechDialogue(MascotCommand.HELP.feedbackText)
        } else if (command == MascotCommand.SCREENSHOT) {
            visionManager.triggerScreenshotNow()
        } else {
            pipeline.executeVoiceCommand(command)
        }
        multiShellCoordinator?.executeVoiceCommand(command)
    }

    fun postSpeechDialogue(text: String) {
        scope.launch(Dispatchers.Main) {
            if (isSnoozedFlow.value) return@launch
            showMenuFlow.value = false
            showTrayFlow.value = false
            trayModeFlow.value = ""
            activeSubmenuFlow.value = ""
            unreadCountFlow.value = 0
            bubbleSpeechTextFlow.value = text
            showBubbleFlow.value = true
            isBubbleCollapsedFlow.value = false
            speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(text)
            speechTicksRemaining = 600
            updateSatelliteWindows()
            requestInsetsUpdate()
        }
    }

    fun recenterAvatar() {
        scope.launch(Dispatchers.Main) {
            val mascotSize = getMascotVisualSizePx()
            currentX = (screenWidth - mascotSize) / 2
            currentY = (screenHeight - mascotSize) / 2
            targetY = currentY
            pipeline.syncCoordinates(currentX, currentY)
            updateOverlayPosition(currentX, currentY)
            val msg = "Recentered."
            bubbleSpeechTextFlow.value = msg
            showBubbleFlow.value = true
            isBubbleCollapsedFlow.value = false
            speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(msg)
            speechTicksRemaining = 200
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)

        val displayMetrics = resources.displayMetrics
        val oldScreenWidth = screenWidth
        val oldScreenHeight = screenHeight

        screenWidth = displayMetrics.widthPixels
        screenHeight = displayMetrics.heightPixels

        val density = displayMetrics.density
        recalculateDimensions(density)
        updateWindowSize(showMenu = showMenuFlow.value)

        val mascotSizePx = getMascotVisualSizePx(density)
        val maxAvailableX = (screenWidth - mascotSizePx).coerceAtLeast(0)
        val maxAvailableY = targetY.coerceAtLeast(0)

        val ratioX = if (oldScreenWidth > 0) currentX.toFloat() / oldScreenWidth else 0.5f
        val ratioY = if (oldScreenHeight > 0) currentY.toFloat() / oldScreenHeight else 0.5f

        val oldX = currentX
        val oldY = currentY
        currentX = (ratioX * screenWidth).toInt().coerceIn(0, maxAvailableX)
        currentY = (ratioY * screenHeight).toInt().coerceIn(0, maxAvailableY)

        Log.i("TinyAvatar", "[CONFIGURATION] Screen rotated. Prev: $oldScreenWidth x $oldScreenHeight, New: $screenWidth x $screenHeight. Re-mapped position: ($oldX, $oldY) -> ($currentX, $currentY).")

        updateOverlayPosition(currentX, currentY)
    }

    private fun setupCloseTargetView() {
        val density = resources.displayMetrics.density
        val targetW = (160 * density).toInt()
        val targetH = (160 * density).toInt()

        val layoutType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val params = WindowManager.LayoutParams(
            targetW,
            targetH,
            layoutType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                    WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
            y = (35 * density).toInt()
        }

        closeTargetComposeView = ComposeView(this).apply {
            setViewTreeLifecycleOwner(serviceLifecycleOwner)
            setViewTreeViewModelStoreOwner(serviceLifecycleOwner)
            setViewTreeSavedStateRegistryOwner(serviceLifecycleOwner)
            setViewCompositionStrategy(androidx.compose.ui.platform.ViewCompositionStrategy.DisposeOnViewTreeLifecycleDestroyed)

            setContent {
                val isCloseTargetVisible by isCloseTargetVisibleFlow.collectAsState()
                val isHoveringState by isHoveringCloseTargetFlow.collectAsState()
                val theme = CompanionTheme.load(this@TinyAvatar)

                CloseTargetOverlay(
                    isDragging = isCloseTargetVisible,
                    isHovering = isHoveringState,
                    theme = theme
                )
            }
        }

        try {
            windowManager.addView(closeTargetComposeView, params)
        } catch (e: Exception) {
            Log.e("TinyAvatar", "Failed to add close target view: ${e.message}")
        }
    }

    fun triggerScreenshotNow() {
        visionManager.triggerScreenshotNow()
    }

    fun startShareScreen() {
        visionManager.startShareScreen()
    }

    fun startShareApp() {
        visionManager.startShareApp()
    }

    fun stopVisionSharing() {
        isVisionActiveFlow.value = false
        val prefs = getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
        prefs.edit().putBoolean("companion_vision_active", false).apply()
        val msg = "Vision sharing stopped."
        bubbleSpeechTextFlow.value = msg
        showBubbleFlow.value = true
        isBubbleCollapsedFlow.value = false
        speechTtlRemainingMs = OverlayGeometry.computeSpeechWordCountTtlMs(msg)
        speechTicksRemaining = 300
        stopVisionSharingFlow()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
