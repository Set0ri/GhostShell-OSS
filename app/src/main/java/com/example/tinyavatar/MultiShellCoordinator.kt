package com.example.tinyavatar

import android.content.Context
import android.content.SharedPreferences
import android.graphics.PixelFormat
import android.os.Build
import android.util.Log
import android.view.Gravity
import android.view.MotionEvent
import android.view.WindowManager
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.ViewCompositionStrategy
import androidx.compose.ui.unit.dp
import androidx.lifecycle.setViewTreeLifecycleOwner
import androidx.savedstate.setViewTreeSavedStateRegistryOwner
import androidx.lifecycle.setViewTreeViewModelStoreOwner
import com.example.ui.components.AvatarSprite
import com.example.ui.components.AvatarState
import com.example.ui.components.CompanionShell
import com.example.ui.theme.AvatarCompanionTheme
import android.view.View
import androidx.compose.ui.Alignment
import com.example.ui.components.overlay.CompanionTheme
import com.example.ui.components.overlay.CompanionLighting
import com.example.ui.components.overlay.MascotHeadBadge
import com.example.ui.components.overlay.MascotLightBackdrop
import com.example.ui.components.overlay.MascotLightMotes
import com.example.ui.components.overlay.OverlaySpeechBubble
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlin.math.sqrt

/**
 * MultiShellCoordinator
 *
 * Coordinates multi-companion deployment ("Duo / Swarm Mode") on the Android display.
 * Manages an isolated secondary [TinyAvatarAnimationPipeline], a dedicated WindowManager
 * [ComposeView], independent drag-and-drop physics, and an inter-companion interaction loop
 * (Shimeji Toss / Balloon Fall, Proximity Cheer, and Synchronized Cozy Sleep).
 */
class MultiShellCoordinator(
    private val context: Context,
    private val scope: CoroutineScope,
    private val windowManager: WindowManager,
    private val primaryService: TinyAvatar
) {
    companion object {
        private const val TAG = "MultiShellCoordinator"
        private const val PREFS_NAME = "companion_settings"
        private const val KEY_MULTI_SHELL_ENABLED = "companion_multi_shell_enabled"
        private const val KEY_SECONDARY_SHELL_ID = "companion_secondary_shell_id"
        private const val KEY_SECONDARY_SCALE = "companion_secondary_scale"
        private const val KEY_BUBBLE_STYLE = "companion_bubble_style"
        private const val INTERACTION_COOLDOWN_MS = 10_000L

        fun isCompanionBusyWithCustomAction(
            customActionName: String?,
            customActionRemainingTicks: Int = 0
        ): Boolean = !customActionName.isNullOrBlank() || customActionRemainingTicks > 0
    }

    private val prefs: SharedPreferences =
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).also {
            CompanionTheme.ensureShellUiRigV2Migrated(it)
        }

    private val _isMultiShellEnabledFlow = MutableStateFlow(
        prefs.getBoolean(KEY_MULTI_SHELL_ENABLED, false)
    )
    val isMultiShellEnabledFlow: StateFlow<Boolean> = _isMultiShellEnabledFlow.asStateFlow()

    private val _secondaryShellIdFlow = MutableStateFlow(
        prefs.getString(KEY_SECONDARY_SHELL_ID, "luffy_shimeji") ?: "luffy_shimeji"
    )
    val secondaryShellIdFlow: StateFlow<String> = _secondaryShellIdFlow.asStateFlow()

    private val _secondaryScaleFlow = MutableStateFlow(
        prefs.getFloat(KEY_SECONDARY_SCALE, CompanionTheme.DEFAULT_SIZE_SCALE).coerceIn(0.01f, 2.50f)
    )
    val secondaryScaleFlow: StateFlow<Float> = _secondaryScaleFlow.asStateFlow()

    private val _bubbleStyleFlow = MutableStateFlow(
        prefs.getString(KEY_BUBBLE_STYLE, "COMPACT_BADGE") ?: "COMPACT_BADGE"
    )
    val bubbleStyleFlow: StateFlow<String> = _bubbleStyleFlow.asStateFlow()

    private var secondaryDialogComposeView: ComposeView? = null
    private var secondaryDialogLayoutParams: WindowManager.LayoutParams? = null
    private var isSecondaryDialogAdded = false
    private var secondarySpeechTicksRemaining = 0

    // Secondary Companion Physics Pipeline
    val secondaryPipeline: TinyAvatarAnimationPipeline =
        TinyAvatarAnimationPipeline(
            context = context,
            scope = scope,
            onUpdatePosition = { x, y -> updateSecondaryPosition(x, y) }
        )

    private var secondaryComposeView: ComposeView? = null
    private var secondaryLayoutParams: WindowManager.LayoutParams? = null
    private var isSecondaryAdded = false

    private var interactionLoopJob: Job? = null
    private var leapfrogJob: Job? = null
    private var activeStackUntilMs = 0L
    private var lastInteractionTimeMs = 0L

    private fun updateSecondaryPosition(x: Int, y: Int) {
        val view = secondaryComposeView ?: return
        val params = secondaryLayoutParams ?: return
        if (!isSecondaryAdded || secondaryPipeline.isDragging) return

        params.x = x
        params.y = y
        try {
            windowManager.updateViewLayout(view, params)
        } catch (_: Exception) {}
        if (isSecondaryDialogAdded && secondaryDialogComposeView?.visibility == View.VISIBLE) {
            updateSecondaryDialogPosition(x, y)
        }
    }

    init {
        secondaryPipeline.bubbleStyleFlow.value = _bubbleStyleFlow.value
        secondaryPipeline.doNotDisturb = CompanionTheme.isDoNotDisturbEnabled(context)
        secondaryPipeline.activeShellId = _secondaryShellIdFlow.value
        secondaryPipeline.onShellTransformed = { nextShellId ->
            if (_secondaryShellIdFlow.value != nextShellId) {
                _secondaryShellIdFlow.value = nextShellId
                currentRelationshipMoodFlow.value = ""
                prefs.edit().putString(KEY_SECONDARY_SHELL_ID, nextShellId).apply()
            }
        }

        // Observe SharedPreferences changes
        prefs.registerOnSharedPreferenceChangeListener { _, key ->
            when (key) {
                KEY_MULTI_SHELL_ENABLED -> {
                    val enabled = prefs.getBoolean(KEY_MULTI_SHELL_ENABLED, false)
                    _isMultiShellEnabledFlow.value = enabled
                    if (!enabled) currentRelationshipMoodFlow.value = ""
                    scope.launch(Dispatchers.Main) {
                        if (enabled) spawnSecondaryShell() else despawnSecondaryShell()
                    }
                }
                KEY_SECONDARY_SHELL_ID -> {
                    val nextId = prefs.getString(KEY_SECONDARY_SHELL_ID, "luffy_shimeji") ?: "luffy_shimeji"
                    if (_secondaryShellIdFlow.value != nextId || secondaryPipeline.activeShellId != nextId) {
                        _secondaryShellIdFlow.value = nextId
                        secondaryPipeline.activeShellId = nextId
                        currentRelationshipMoodFlow.value = ""
                    }
                }
                KEY_SECONDARY_SCALE -> {
                    val scale = prefs.getFloat(KEY_SECONDARY_SCALE, CompanionTheme.DEFAULT_SIZE_SCALE).coerceIn(0.01f, 2.50f)
                    _secondaryScaleFlow.value = scale
                    scope.launch(Dispatchers.Main) {
                        updateSecondaryWindowLayout()
                    }
                }
                KEY_BUBBLE_STYLE -> {
                    val style = prefs.getString(KEY_BUBBLE_STYLE, "COMPACT_BADGE") ?: "COMPACT_BADGE"
                    _bubbleStyleFlow.value = style
                    secondaryPipeline.bubbleStyleFlow.value = style
                }
                CompanionTheme.KEY_DO_NOT_DISTURB -> {
                    val dnd = CompanionTheme.isDoNotDisturbEnabled(context)
                    secondaryPipeline.doNotDisturb = dnd
                    if (dnd) {
                        secondaryPipeline.bubbleSpeechTextFlow.value = ""
                        secondaryPipeline.showBubbleFlow.value = false
                        secondaryPipeline.isBubbleCollapsedFlow.value = false
                        scope.launch(Dispatchers.Main) {
                            hideSecondaryDialog()
                        }
                    }
                }
            }
        }

        // Auto-spawn if already enabled in settings
        if (_isMultiShellEnabledFlow.value) {
            scope.launch(Dispatchers.Main) {
                spawnSecondaryShell()
            }
        }
    }

    /**
     * Sets the dimension scale for the secondary companion.
     */
    fun setSecondaryScale(scale: Float) {
        val clamped = scale.coerceIn(0.01f, 2.50f)
        prefs.edit().putFloat(KEY_SECONDARY_SCALE, clamped).apply()
        _secondaryScaleFlow.value = clamped
        scope.launch(Dispatchers.Main) {
            updateSecondaryWindowLayout()
        }
    }

    /**
     * Sets the dialogue / bubble presentation style (FLOATING_BALLOON vs COMPACT_BADGE).
     */
    fun setBubbleStyle(style: String) {
        prefs.edit().putString(KEY_BUBBLE_STYLE, style).apply()
        _bubbleStyleFlow.value = style
        secondaryPipeline.bubbleStyleFlow.value = style
    }

    fun getSecondaryWindowDimensions(): Pair<Int, Int> {
        val density = context.resources.displayMetrics.density
        val scale = _secondaryScaleFlow.value
        val mascotSizePx = (120f * density * scale).toInt().coerceAtLeast(1)
        val sidePadPx = (24 * density).toInt()
        val topCrownPadPx = (36 * density).toInt()
        val padBottomPx = (8 * density).toInt()
        val windowW = (mascotSizePx + sidePadPx * 2).coerceAtLeast((88 * density).toInt())
        val windowH = (mascotSizePx + topCrownPadPx + padBottomPx).coerceAtLeast((88 * density).toInt())
        return Pair(windowW, windowH)
    }

    fun updateSecondaryWindowLayout() {
        val density = context.resources.displayMetrics.density
        val navBarHeightPx = (56 * density).toInt()
        val (windowW, windowH) = getSecondaryWindowDimensions()
        secondaryLayoutParams?.let { params ->
            params.width = windowW
            params.height = windowH
            try {
                secondaryComposeView?.let { windowManager.updateViewLayout(it, params) }
            } catch (_: Exception) {}
        }
        val screenW = primaryService.screenWidth
        secondaryPipeline.rightWallX = screenW - windowW
        secondaryPipeline.targetY = (primaryService.screenHeight - navBarHeightPx - windowH + (8 * density).toInt()).coerceAtLeast(0)
    }

    /**
     * Enables or disables Duo / Multi-Shell Mode.
     */
    fun setMultiShellEnabled(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_MULTI_SHELL_ENABLED, enabled).apply()
        _isMultiShellEnabledFlow.value = enabled
        scope.launch(Dispatchers.Main) {
            if (enabled) spawnSecondaryShell() else despawnSecondaryShell()
        }
    }

    /**
     * Changes the secondary companion shell.
     */
    fun setSecondaryShellId(shellId: String) {
        val oldId = _secondaryShellIdFlow.value
        prefs.edit().putString(KEY_SECONDARY_SHELL_ID, shellId).apply()
        _secondaryShellIdFlow.value = shellId

        if (isSecondaryAdded && oldId != shellId) {
            val density = context.resources.displayMetrics.density
            val (windowW, windowH) = getSecondaryWindowDimensions()
            val screenW = primaryService.screenWidth
            val dropX = secondaryPipeline.currentX.coerceIn(0, screenW - windowW)
            val dropY = -windowH

            secondaryPipeline.currentX = dropX
            secondaryPipeline.currentY = dropY
            secondaryPipeline.floatX = dropX.toFloat()
            secondaryPipeline.floatY = dropY.toFloat()
            secondaryPipeline.fallVelocityY = (120f * density) / 60f
            secondaryPipeline.activeBehaviorName = "FallFromWall"
            secondaryPipeline.activeActionName = "Falling"
            secondaryPipeline.avatarState = AvatarState.FALLING
            updateSecondaryPosition(dropX, dropY)
        }
    }

    /**
     * Spawns the secondary companion on screen with independent physics and rendering.
     * Deploys dropping down from the top of the screen, identical to the primary companion.
     */
    fun spawnSecondaryShell() {
        if (isSecondaryAdded) return
        if (!com.example.util.PermissionUtil.canDrawOverlaysQuietly(context)) return

        val density = context.resources.displayMetrics.density
        val navBarHeightPx = (56 * density).toInt()
        val (windowW, windowH) = getSecondaryWindowDimensions()

        val screenW = primaryService.screenWidth
        val initialX = (screenW - windowW - (30 * density).toInt()).coerceIn(0, screenW - windowW)
        val initialY = -windowH // Start above the top edge of screen on spawn

        secondaryPipeline.screenWidth = screenW
        secondaryPipeline.screenHeight = primaryService.screenHeight
        secondaryPipeline.leftWallX = 0
        secondaryPipeline.rightWallX = screenW - windowW
        secondaryPipeline.ceilingY = 0
        secondaryPipeline.targetY = (primaryService.screenHeight - navBarHeightPx - windowH + (8 * density).toInt()).coerceAtLeast(0)
        secondaryPipeline.currentX = initialX
        secondaryPipeline.currentY = initialY
        secondaryPipeline.floatX = initialX.toFloat()
        secondaryPipeline.floatY = initialY.toFloat()
        secondaryPipeline.fallVelocityY = (120f * density) / 60f
        secondaryPipeline.walkingDirection = -1
        secondaryPipeline.activeBehaviorName = "FallFromWall"
        secondaryPipeline.activeActionName = "Falling"
        secondaryPipeline.avatarState = AvatarState.FALLING
        secondaryPipeline.start()

        secondaryLayoutParams = WindowManager.LayoutParams().apply {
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
                    WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED
            gravity = Gravity.TOP or Gravity.START
            width = windowW
            height = windowH
            x = initialX
            y = initialY
        }

        secondaryComposeView = ComposeView(context).apply {
            setViewTreeLifecycleOwner(primaryService.serviceLifecycleOwner)
            setViewTreeViewModelStoreOwner(primaryService.serviceLifecycleOwner)
            setViewTreeSavedStateRegistryOwner(primaryService.serviceLifecycleOwner)
            setViewCompositionStrategy(ViewCompositionStrategy.DisposeOnViewTreeLifecycleDestroyed)

            // Independent drag-and-drop listener with close target (X) dismiss detection
            var touchStartX = 0f
            var touchStartY = 0f
            var initialTouchWindowX = 0
            var initialTouchWindowY = 0

            setOnTouchListener { _, event ->
                when (event.action) {
                    MotionEvent.ACTION_DOWN -> {
                        touchStartX = event.rawX
                        touchStartY = event.rawY
                        initialTouchWindowX = secondaryLayoutParams?.x ?: 0
                        initialTouchWindowY = secondaryLayoutParams?.y ?: 0
                        secondaryPipeline.isDragging = true
                        secondaryPipeline.avatarState = AvatarState.DRAGGED

                        // Activate the global close target overlay (X target)
                        primaryService.isCloseTargetVisibleFlow.value = true
                        primaryService.isHoveringCloseTargetFlow.value = false
                        true
                    }
                    MotionEvent.ACTION_MOVE -> {
                        val (curW, curH) = getSecondaryWindowDimensions()
                        val dx = (event.rawX - touchStartX).toInt()
                        val dy = (event.rawY - touchStartY).toInt()
                        val newX = (initialTouchWindowX + dx).coerceIn(0, screenW - curW)
                        val newY = (initialTouchWindowY + dy).coerceIn(0, primaryService.screenHeight - curH)
                        secondaryLayoutParams?.let { params ->
                            params.x = newX
                            params.y = newY
                            try {
                                windowManager.updateViewLayout(this, params)
                            } catch (_: Exception) {}
                        }
                        secondaryPipeline.currentX = newX
                        secondaryPipeline.currentY = newY
                        secondaryPipeline.floatX = newX.toFloat()
                        secondaryPipeline.floatY = newY.toFloat()

                        if (isSecondaryDialogAdded && secondaryDialogComposeView?.visibility == View.VISIBLE) {
                            updateSecondaryDialogPosition(newX, newY)
                        }

                        // Proximity check for Close Target (X) at bottom center
                        val mascotCenterX = newX + curW / 2f
                        val mascotCenterY = newY + curH / 2f
                        val targetCenterX = screenW / 2f
                        val targetCenterY = primaryService.screenHeight - (100f * density)

                        val distToClose = kotlin.math.hypot(
                            mascotCenterX - targetCenterX,
                            mascotCenterY - targetCenterY
                        )
                        val isNearCloseTarget = distToClose < (48f * density)

                        if (isNearCloseTarget != primaryService.isHoveringCloseTargetFlow.value) {
                            primaryService.isHoveringCloseTargetFlow.value = isNearCloseTarget
                            if (isNearCloseTarget) {
                                try {
                                    val vibrator = context.getSystemService(Context.VIBRATOR_SERVICE) as? android.os.Vibrator
                                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                        vibrator?.vibrate(android.os.VibrationEffect.createOneShot(35, android.os.VibrationEffect.DEFAULT_AMPLITUDE))
                                    } else {
                                        @Suppress("DEPRECATION")
                                        vibrator?.vibrate(35)
                                    }
                                } catch (_: Exception) {}
                            }
                        }
                        true
                    }
                    MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                        secondaryPipeline.isDragging = false
                        primaryService.isCloseTargetVisibleFlow.value = false

                        if (primaryService.isHoveringCloseTargetFlow.value) {
                            primaryService.isHoveringCloseTargetFlow.value = false
                            try {
                                val vibrator = context.getSystemService(Context.VIBRATOR_SERVICE) as? android.os.Vibrator
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                    vibrator?.vibrate(android.os.VibrationEffect.createOneShot(70, android.os.VibrationEffect.DEFAULT_AMPLITUDE))
                                } else {
                                    @Suppress("DEPRECATION")
                                    vibrator?.vibrate(70)
                                }
                            } catch (_: Exception) {}
                            // Dismiss the secondary companion cleanly
                            setMultiShellEnabled(false)
                            return@setOnTouchListener true
                        }

                        secondaryPipeline.fallVelocityY = 0f
                        secondaryPipeline.activeActionName = "Falling"
                        secondaryPipeline.avatarState = AvatarState.FALLING
                        true
                    }
                    else -> false
                }
            }

            setContent {
                AvatarCompanionTheme {
                    val shellId by secondaryShellIdFlow.collectAsState()
                    val shell = CompanionShell.find(shellId)
                    val avatarState by secondaryPipeline.avatarStateFlow.collectAsState()
                    val animationFrame by secondaryPipeline.walkFrameFlow.collectAsState()
                    val direction by secondaryPipeline.walkingDirectionFlow.collectAsState()
                    val scale by secondaryScaleFlow.collectAsState()
                    val isBubbleCollapsed by secondaryPipeline.isBubbleCollapsedFlow.collectAsState()
                    val speechText by secondaryPipeline.bubbleSpeechTextFlow.collectAsState()
                    val secCustomAction by secondaryPipeline.customActionNameFlow.collectAsState()
                    val secIsDragging by secondaryPipeline.isDraggingFlow.collectAsState()
                    val secIsSnoozed by secondaryPipeline.isSnoozedFlow.collectAsState()
                    val secDoNotDisturb by secondaryPipeline.doNotDisturbFlow.collectAsState()
                    val secGaitBobY by secondaryPipeline.mascotGaitBobYFlow.collectAsState()
                    val priCustomAction by primaryService.customActionNameFlow.collectAsState()
                    val isGlobalLightingEnabled by primaryService.isLightingEnabledFlow.collectAsState()
                    val shellLightingOverrides by primaryService.shellLightingOverridesFlow.collectAsState()
                    val isLightingEnabled = CompanionLighting.resolveShellLighting(
                        shell.id,
                        isGlobalLightingEnabled,
                        shellLightingOverrides
                    )

                    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
                        val curWDp = maxWidth
                        val mascotSizeDp = (120f * scale).dp
                        val mascotLeftDp = 24.dp
                        val mascotTopDp = 36.dp

                        Box(
                            modifier = Modifier
                                .offset(x = mascotLeftDp, y = mascotTopDp)
                                .size(mascotSizeDp)
                        ) {
                            val isCombinedMultiCharVignette = { act: String? ->
                                act != null && (act.startsWith("couple_") || act.startsWith("duo_") || act.startsWith("trio_"))
                            }
                            if (!isCombinedMultiCharVignette(priCustomAction) && !isCombinedMultiCharVignette(secCustomAction)) {
                                val secLightProfile = CompanionLighting.profileFor(shell.assetDirectory ?: shell.id)
                                if (isLightingEnabled) {
                                    MascotLightBackdrop(
                                        profile = secLightProfile,
                                        heightAboveFloorPx = (secondaryPipeline.targetY - secondaryPipeline.currentY).coerceAtLeast(0).toFloat(),
                                        groundCompensationPx = secGaitBobY,
                                        state = avatarState,
                                        isDragging = secIsDragging,
                                        isSnoozed = secIsSnoozed,
                                        modifier = Modifier.fillMaxSize()
                                    )
                                }
                                AvatarSprite(
                                    state = avatarState,
                                    shellId = shell.id,
                                    characterName = shell.name,
                                    animationFrame = animationFrame,
                                    isFacingRight = (direction == 1),
                                    sizeScale = scale,
                                    customActionName = secCustomAction
                                )
                                if (isLightingEnabled && secLightProfile != null) {
                                    MascotLightMotes(
                                        profile = secLightProfile,
                                        state = avatarState,
                                        isSnoozed = secIsSnoozed,
                                        modifier = Modifier.fillMaxSize()
                                    )
                                }
                            }
                        }

                        if (!secIsSnoozed && !secDoNotDisturb && isBubbleCollapsed && speechText.isNotBlank()) {
                            MascotHeadBadge(
                                unreadCount = 1,
                                onClick = {
                                    secondaryPipeline.isBubbleCollapsedFlow.value = false
                                    secondaryPipeline.showBubbleFlow.value = true
                                    showSecondaryDialog()
                                },
                                theme = CompanionTheme.load(context),
                                mascotLeftDp = mascotLeftDp,
                                mascotTopDp = mascotTopDp,
                                mascotSizeDp = mascotSizeDp,
                                maxWindowWidthDp = curWDp
                            )
                        }
                    }
                }
            }
        }

        try {
            windowManager.addView(secondaryComposeView, secondaryLayoutParams)
            isSecondaryAdded = true
            Log.i(TAG, "[SUCCESS] Secondary companion added to WindowManager")
            val secShellId = _secondaryShellIdFlow.value
            GhostShellEngineHub.worldBlackboard.updateWorld { swarmSize = 2 }
            GhostShellEngineHub.worldBlackboard.emitEvent(
                type = "SHELL_DEPLOYED",
                payload = mapOf("shellId" to secShellId, "slot" to "secondary"),
                salience = 0.72
            )
            GhostShellEngineHub.getOrCreateConsciousness(secShellId).feed(
                ConsciousnessPacket(
                    type = "SHELL_DEPLOYED",
                    origin = PerceptOrigin.INTERNAL,
                    summary = "Secondary shell $secShellId deployed into Duo swarm",
                    salience = 0.72,
                    valenceDelta = 0.14,
                    drivesDelta = mapOf("socialDrive" to 0.25, "playfulness" to 0.12)
                )
            )
            setupSecondaryDialogView()
            startInteractionLoop()
        } catch (e: Exception) {
            Log.e(TAG, "[ERROR] Failed to add secondary companion: ${e.message}", e)
        }
    }

    private fun setupSecondaryDialogView() {
        val density = context.resources.displayMetrics.density
        val dialogW = (248 * density).toInt()
        val dialogH = (104 * density).toInt()

        secondaryDialogLayoutParams = WindowManager.LayoutParams().apply {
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

        secondaryDialogComposeView = ComposeView(context).apply {
            setViewTreeLifecycleOwner(primaryService.serviceLifecycleOwner)
            setViewTreeViewModelStoreOwner(primaryService.serviceLifecycleOwner)
            setViewTreeSavedStateRegistryOwner(primaryService.serviceLifecycleOwner)
            setViewCompositionStrategy(ViewCompositionStrategy.DisposeOnViewTreeLifecycleDestroyed)

            setContent {
                AvatarCompanionTheme {
                    val showBubble by secondaryPipeline.showBubbleFlow.collectAsState()
                    val speechText by secondaryPipeline.bubbleSpeechTextFlow.collectAsState()
                    val isBottomHalf = secondaryPipeline.currentY > (primaryService.screenHeight / 2)

                    if (showBubble && speechText.isNotBlank()) {
                        OverlaySpeechBubble(
                            visible = showBubble,
                            text = speechText,
                            onClose = {
                                secondaryPipeline.showBubbleFlow.value = false
                                hideSecondaryDialog()
                            },
                            theme = CompanionTheme.load(context),
                            tailOffsetDp = 0f,
                            isTailOnTop = !isBottomHalf
                        )
                    }
                }
            }

            visibility = View.GONE
        }

        try {
            windowManager.addView(secondaryDialogComposeView, secondaryDialogLayoutParams)
            isSecondaryDialogAdded = true
            Log.i(TAG, "[SUCCESS] SecondaryDialogComposeView added to WindowManager")
        } catch (e: Exception) {
            Log.e(TAG, "[ERROR] Failed to add secondary dialog view: ${e.message}", e)
        }
    }

    fun showSecondaryDialog() {
        val dView = secondaryDialogComposeView ?: return
        if (dView.visibility != View.VISIBLE) {
            dView.visibility = View.VISIBLE
        }
        updateSecondaryDialogPosition()
    }

    fun hideSecondaryDialog() {
        secondaryDialogComposeView?.visibility = View.GONE
    }

    fun updateSecondaryDialogPosition(mascotX: Int = secondaryPipeline.currentX, mascotY: Int = secondaryPipeline.currentY) {
        val dView = secondaryDialogComposeView ?: return
        val dParams = secondaryDialogLayoutParams ?: return
        if (!isSecondaryDialogAdded || dView.visibility != View.VISIBLE) return

        val density = context.resources.displayMetrics.density
        val (windowW, windowH) = getSecondaryWindowDimensions()
        val text = secondaryPipeline.bubbleSpeechTextFlow.value
        val lineCount = text.lines().size
        val textLength = text.length

        val dialogW = (248 * density).toInt()
        val dialogH = when {
            lineCount >= 3 || textLength > 60 -> (136 * density).toInt()
            lineCount == 2 || textLength > 28 -> (104 * density).toInt()
            else -> (76 * density).toInt()
        }

        val screenW = primaryService.screenWidth
        val screenH = primaryService.screenHeight
        val padPx = (8 * density).toInt()
        val gapPx = (8 * density).toInt()

        val dialogX = (mascotX + windowW / 2 - dialogW / 2).coerceIn(padPx, (screenW - dialogW - padPx).coerceAtLeast(padPx))
        val dialogY = if (mascotY - dialogH - gapPx >= 0) {
            mascotY - dialogH - gapPx
        } else {
            (mascotY + windowH + gapPx).coerceIn(0, (screenH - dialogH).coerceAtLeast(0))
        }

        if (dParams.width != dialogW || dParams.height != dialogH || dParams.x != dialogX || dParams.y != dialogY) {
            dParams.width = dialogW
            dParams.height = dialogH
            dParams.x = dialogX
            dParams.y = dialogY
            try {
                windowManager.updateViewLayout(dView, dParams)
            } catch (_: Exception) {}
        }
    }

    fun postSecondarySpeech(text: String, isAutonomous: Boolean = false) {
        if (secondaryPipeline.doNotDisturb || CompanionTheme.isDoNotDisturbEnabled(context)) {
            secondaryPipeline.bubbleSpeechTextFlow.value = ""
            secondaryPipeline.showBubbleFlow.value = false
            secondaryPipeline.isBubbleCollapsedFlow.value = false
            hideSecondaryDialog()
            return
        }
        val style = DialogueBubbleStyle.fromKey(_bubbleStyleFlow.value)
        if (style == DialogueBubbleStyle.HIDDEN && isAutonomous) {
            secondaryPipeline.bubbleSpeechTextFlow.value = ""
            secondaryPipeline.showBubbleFlow.value = false
            secondaryPipeline.isBubbleCollapsedFlow.value = false
            hideSecondaryDialog()
        } else if (style == DialogueBubbleStyle.COMPACT_BADGE) {
            secondaryPipeline.bubbleSpeechTextFlow.value = text
            secondaryPipeline.showBubbleFlow.value = false
            secondaryPipeline.isBubbleCollapsedFlow.value = true
            hideSecondaryDialog()
        } else {
            secondaryPipeline.saySomething(text, isAutonomous)
            if (secondaryPipeline.showBubbleFlow.value) {
                showSecondaryDialog()
            } else {
                hideSecondaryDialog()
            }
        }
    }

    /**
     * Removes the secondary companion from WindowManager and pauses its pipeline.
     */
    fun despawnSecondaryShell() {
        interactionLoopJob?.cancel()
        interactionLoopJob = null
        leapfrogJob?.cancel()
        leapfrogJob = null
        activeStackUntilMs = 0L

        secondaryPipeline.stop()
        secondaryComposeView?.let { view ->
            if (isSecondaryAdded) {
                try {
                    windowManager.removeView(view)
                    Log.i(TAG, "[SUCCESS] Secondary companion removed from WindowManager")
                } catch (e: Exception) {
                    Log.e(TAG, "[ERROR] Failed to remove secondary view: ${e.message}", e)
                }
            }
        }
        secondaryComposeView = null
        isSecondaryAdded = false

        secondaryDialogComposeView?.let { view ->
            if (isSecondaryDialogAdded) {
                try {
                    windowManager.removeView(view)
                    Log.i(TAG, "[SUCCESS] Secondary dialog removed from WindowManager")
                } catch (_: Exception) {}
            }
        }
        secondaryDialogComposeView = null
        isSecondaryDialogAdded = false

        GhostShellEngineHub.worldBlackboard.updateWorld { swarmSize = 1 }
        GhostShellEngineHub.worldBlackboard.emitEvent(
            type = "SHELL_RECALLED",
            payload = mapOf("shellId" to _secondaryShellIdFlow.value, "slot" to "secondary"),
            salience = 0.55
        )
    }

    /**
     * Inter-Companion Proximity & Physics Interaction Loop.
     * Evaluates relative positions at 10Hz and triggers playful Shimeji behaviors.
     */
    private fun startInteractionLoop() {
        interactionLoopJob?.cancel()
        interactionLoopJob = scope.launch(Dispatchers.Main) {
            while (isActive && isSecondaryAdded) {
                delay(120L)

                val pView = secondaryComposeView
                val pParams = secondaryLayoutParams
                if (pView != null && pParams != null && isSecondaryAdded) {
                    // Maintain Companion Tower stacking while active
                    if (activeStackUntilMs > 0L) {
                        val nowStackMs = System.currentTimeMillis()
                        if (nowStackMs >= activeStackUntilMs ||
                            secondaryPipeline.isDragging ||
                            primaryService.isDraggingFlow.value ||
                            secondaryPipeline.isSnoozed ||
                            primaryService.isSnoozedFlow.value
                        ) {
                            activeStackUntilMs = 0L
                            val d = context.resources.displayMetrics.density
                            secondaryPipeline.jumpVelocityY = -20f * d
                            secondaryPipeline.fallVelocityY = -16f * d
                            secondaryPipeline.avatarState = AvatarState.FALLING
                        } else {
                            val d = context.resources.displayMetrics.density
                            val (_, winH) = getSecondaryWindowDimensions()
                            val stackY = (primaryService.currentY - (winH * 0.68f).toInt()).coerceAtLeast((24 * d).toInt())
                            secondaryPipeline.currentX = primaryService.currentX
                            secondaryPipeline.floatX = secondaryPipeline.currentX.toFloat()
                            secondaryPipeline.currentY = stackY
                            secondaryPipeline.floatY = stackY.toFloat()
                            secondaryPipeline.walkingDirection = primaryService.walkingDirection
                        }
                    }

                    // Update window position from pipeline physics
                    if (!secondaryPipeline.isDragging) {
                        val px = secondaryPipeline.currentX
                        val py = secondaryPipeline.currentY
                        if (pParams.x != px || pParams.y != py) {
                            pParams.x = px
                            pParams.y = py
                            try {
                                windowManager.updateViewLayout(pView, pParams)
                            } catch (_: Exception) {}
                        }
                        if (isSecondaryDialogAdded && secondaryDialogComposeView?.visibility == View.VISIBLE) {
                            updateSecondaryDialogPosition(px, py)
                        }
                    }

                    // Synchronize speech bubble visibility with pipeline state
                    if (secondaryPipeline.showBubbleFlow.value && secondaryDialogComposeView?.visibility != View.VISIBLE) {
                        showSecondaryDialog()
                    } else if (!secondaryPipeline.showBubbleFlow.value && secondaryDialogComposeView?.visibility == View.VISIBLE) {
                        hideSecondaryDialog()
                    }

                    // Evaluate proximity between primary and secondary companion
                    evaluateInteractions()
                }
            }
        }
    }

    private fun evaluateInteractions() {
        val now = System.currentTimeMillis()
        if (now - lastInteractionTimeMs < INTERACTION_COOLDOWN_MS) return

        val primaryBusy = isCompanionBusyWithCustomAction(primaryService.customActionNameFlow.value)
        val secondaryBusy = isCompanionBusyWithCustomAction(
            secondaryPipeline.customActionNameFlow.value,
            secondaryPipeline.customActionRemainingTicks
        )

        val x1 = primaryService.currentX
        val y1 = primaryService.currentY
        val x2 = secondaryPipeline.currentX
        val y2 = secondaryPipeline.currentY

        val dx = (x1 - x2).toDouble()
        val dy = (y1 - y2).toDouble()
        val dist = sqrt(dx * dx + dy * dy)

        val density = context.resources.displayMetrics.density
        val proximityThresholdPx = 100 * density

        // Trigger interaction when close to each other on the floor (never hijack an active custom/sustained 7.2s action!)
        if (activeStackUntilMs > 0L || leapfrogJob?.isActive == true) return
        if (dist <= proximityThresholdPx && !primaryBusy && !secondaryBusy && !secondaryPipeline.isDragging && !primaryService.isDraggingFlow.value) {
            lastInteractionTimeMs = now
            val primaryShellId = primaryService.selectedShellId
            val secondaryShellId = _secondaryShellIdFlow.value
            GhostShellEngineHub.worldBlackboard.emitEvent(
                type = "DUO_VIGNETTE",
                payload = mapOf("primaryShellId" to primaryShellId, "secondaryShellId" to secondaryShellId),
                salience = 0.78
            )
            listOf(primaryShellId, secondaryShellId).forEach { sid ->
                GhostShellEngineHub.getOrCreateConsciousness(sid).feed(
                    ConsciousnessPacket(
                        type = "SWARM_INTERACTION",
                        origin = PerceptOrigin.WORLD_AI,
                        summary = "Duo swarm vignette between $primaryShellId & $secondaryShellId",
                        salience = 0.75,
                        valenceDelta = 0.15,
                        arousalDelta = 0.10,
                        drivesDelta = mapOf("socialDrive" to 0.18, "playfulness" to 0.14)
                    )
                )
            }
            val isDraco = { id: String -> id == "draco_shimeji" || id == "draco_24fps_shimeji" }
            val isDracoHarryPair = (isDraco(primaryShellId) && secondaryShellId == "harry_shimeji") ||
                (primaryShellId == "harry_shimeji" && isDraco(secondaryShellId))
            val codeGeassShells = setOf("kallen_24fps_shimeji", "cc_24fps_shimeji", "zero_lelouch_24fps_shimeji")
            val isCodeGeassPair = primaryShellId in codeGeassShells &&
                secondaryShellId in codeGeassShells &&
                primaryShellId != secondaryShellId
            val isOrbi = { id: String -> id == "orbi_pink_shimeji" || id == "orbi_pink" || id == "orbi_navy_shimeji" || id == "orbi_navy" }
            val isOrbiPair = isOrbi(primaryShellId) && isOrbi(secondaryShellId) && primaryShellId != secondaryShellId
            val roll = (1..100).random()

            when {
                isDracoHarryPair && roll <= 45 -> triggerDracoHarryCoupleStage(x1, x2)
                isDracoHarryPair && roll <= 75 -> triggerDracoHarrySpellDuel(x1, x2, primaryShellId, secondaryShellId)
                isCodeGeassPair && roll <= 75 -> triggerCodeGeassGroupStage(primaryShellId, secondaryShellId)
                isOrbiPair && roll <= 75 -> triggerOrbiTwinsGroupStage(x1, x2, primaryShellId, secondaryShellId)
                // Generic Group Play across all shells: Stack, Race, Leapfrog, Toss, Cheer, Banter
                roll <= 18 -> triggerCompanionStack(x1, x2)
                roll <= 36 -> triggerLeapfrogGame(x1, x2)
                roll <= 54 -> triggerSprintRace(x1, x2)
                roll <= 72 -> triggerShimejiToss(x1, x2)
                roll <= 86 -> triggerGreetingCheer(x1, x2)
                else -> triggerSharedBanter()
            }
        }

        // Synchronized sleep check: if primary companion sleeps, secondary naps too (unless performing a custom/sustained action)
        if (!secondaryBusy) {
            if (primaryService.isSnoozedFlow.value && !secondaryPipeline.isSnoozed) {
                secondaryPipeline.isSnoozed = true
                secondaryPipeline.activeActionName = "Sprawl"
                secondaryPipeline.activeBehaviorName = "LieDown"
                secondaryPipeline.avatarState = AvatarState.IDLE
            } else if (!primaryService.isSnoozedFlow.value && secondaryPipeline.isSnoozed) {
                secondaryPipeline.isSnoozed = false
                secondaryPipeline.activeActionName = "Walk"
                secondaryPipeline.activeBehaviorName = "WalkAlongWorkAreaFloor"
                secondaryPipeline.avatarState = AvatarState.WALKING
            }
        }
    }

    /**
     * Primary companion tosses secondary companion into the air!
     * Secondary companion enters AvatarState.FALLING (Gomu Gomu Balloon for Luffy).
     */
    private fun triggerShimejiToss(x1: Int, x2: Int) {
        val density = context.resources.displayMetrics.density
        val tossDirection = if (x2 >= x1) 1 else -1

        // Primary companion enters throw/cheer pose
        primaryService.avatarState = AvatarState.CHEERING
        primaryService.activeActionName = "ThrowIe"

        // Secondary companion is launched into the air
        secondaryPipeline.walkingDirection = tossDirection
        secondaryPipeline.jumpVelocityY = -26f * density
        secondaryPipeline.fallVelocityY = -22f * density
        secondaryPipeline.isJumping = false
        secondaryPipeline.activeActionName = "Falling"
        secondaryPipeline.avatarState = AvatarState.FALLING
        secondaryPipeline.floatY = (secondaryPipeline.currentY - (40 * density)).coerceAtLeast(0f)
        secondaryPipeline.currentY = secondaryPipeline.floatY.toInt()

        val secondaryShell = CompanionShell.find(_secondaryShellIdFlow.value)
        val speechText = when (secondaryShell.id) {
            "luffy_shimeji" -> "Gomu Gomu no... Balloon! 🎈 Wheee!"
            "zero_two_shimeji" -> "Zero Two: \"Darling, catch me! 🍯💕 Wheee!\""
            "antigravity_shimeji" -> "Antigravity: \"Gravitational null-field engaged! Floating in orbit! 🌌✨\""
            "gojo_shimeji" -> "Gojo: \"Infinity active. You can't even touch me~ 🤞😎\""
            "roz_shimeji" -> "Roz: \"Hextech thrusters maximum output! 🤖✨\""
            "jennie_shimeji" -> "Jennie: \"Catch me, darling! 💖 Wheee!\""
            "lisa_shimeji" -> "Lisa: \"Rockstar air-freeze active! 🌟✨\""
            "pip_shimeji" -> "Pip: \"Umbrella balloon deployed! Floating like a dandelion puff! ☂️✨\""
            "chopper_shimeji" -> "Chopper: \"Guard Point! Fluffy cotton puff bouncing! 🌸🎈\""
            "sora_shimeji" -> "Sora: \"Parkour leap! Landing on my feet! 🏃‍♀️💨✨\""
            "cyra_shimeji" -> "Cyra: \"Jump-jets firing! Stabilizing descent vector! ⚡🦾\""
            "viper_shimeji" -> "Viper: \"Silk ribbons catching the wind... Silent drop! 🌸🗡️\""
            "hinata_shimeji" -> "Hinata: \"Chakra cushion deployed! Gentle landing! 🌸✨\""
            "vesper_shimeji" -> "Vesper: \"Drifting on starlight currents! 🌙✨\""
            "ignis_shimeji" -> "Ignis: \"Solar Ember Balloon! Floating like a warm lantern! 🔥🎈\""
            "draco_shimeji", "draco_24fps_shimeji" -> "Draco: \"Wingardium Leviosa! Graceful Slytherin descent! 🐍🎈\""
            "harry_shimeji" -> "Harry: \"Hedwig Balloon! Catching the Golden Snitch! ⚡🎈\""
            "kaori_shimeji" -> "Kaori: \"Ember Koi Balloon! Drifting on warm lantern currents! 🐟🔥\""
            "korra_shimeji" -> "Korra: \"Water & Air Scooter Glider! Surfing the sky currents! 🌊🌪️✨\""
            "antigravity_ta_24fps_shimeji" -> "Cyber TA: \"Zero-G Halo engaged! D-don't stare while I'm floating down, dummy! 🌌💗\""
            "luffy_24fps_shimeji" -> "Luffy: \"Gomu Gomu no Fusen! Shishishi—floating down at 24fps! 👒🎈🍖\""
            "luffy_gear5_24fps_shimeji" -> "Gear 5 Luffy: \"AHYAHYAHYA!! Bouncing on the sky itself—Drums of Liberation! ☀️☁️⚡\""
            "rei_ayanami_24fps_shimeji" -> "Rei: \"Zero-G moonlight descent... A.T. Field cushioned at 24fps. 🌙🩵\""
            "antigravity_witch_24fps_shimeji" -> "AG Witch: \"Zero-G starlight glide~ catch your Android Witch before I hex you! 🔮✨🧡\""
            "raven_24fps_shimeji" -> "Raven: \"Azarath telekinesis engaged~ catch me gently, darling, or I'll tease you back! 🐦‍⬛💜✨\""
            "kallen_24fps_shimeji" -> "Kallen: \"Guren SEITEN Energy Wings deployed! Stabilizing vector at 24fps! ❤️‍🔥🪽\""
            "cc_24fps_shimeji" -> "C.C.: \"Drifting through C's World... catch me and you owe me an extra-cheese pizza~ 💚🍕✨\""
            "zero_lelouch_24fps_shimeji" -> "Zero: \"Even gravity obeys my calculations! Black Knights cape glide engaged! 🎭💜♟️\""
            "yor_forger_24fps_shimeji" -> "Yor: \"Oh my~! Floating down in my black halter dress... catch me gently, darling~ 🌹🗡️💋\""
            "lucy_24fps_shimeji" -> "Lucy: \"One-sixth lunar gravity engaged... floating down at 24fps, choom~ 🌙🩷⚡\""
            "lucy_lounge_12fps_shimeji" -> "Lucy: \"One-sixth lunar gravity in my Night City lounge fit... catch me at 12fps, choom~ 🌙🧊💗\""
            "yoruichi_24fps_shimeji" -> "Yoruichi: \"Shunko lightning cushion engaged~ catch your Goddess of Flash gently, kitten! ⚡🐾💜\""
            "zero_two_plugsuit_12fps_shimeji" -> "Zero Two: \"One-winged Jian glider engaged~ catch your Strelizia Pistil gently, Darling! 🌸😈❤️\""
            "orbi_pink_shimeji", "orbi_pink" -> "Orbi Pink: Zero-G orbital arc active!"
            "orbi_navy_shimeji", "orbi_navy" -> "Orbi Navy: Orbital slingshot telemetry nominal."
            else -> "Tossed high into the air!"
        }
        postSecondarySpeech(speechText, isAutonomous = false)
    }

    /**
     * Generic Multi-Shell Group Play: Companion Tower Stack.
     */
    private fun triggerCompanionStack(x1: Int, x2: Int) {
        val dir = if ((x1 + x2) / 2 < primaryService.screenWidth / 2) 1 else -1
        primaryService.walkingDirection = dir
        primaryService.avatarState = AvatarState.WALKING
        primaryService.activeActionName = "Walk"

        val density = context.resources.displayMetrics.density
        val (_, winH) = getSecondaryWindowDimensions()
        val stackY = (primaryService.currentY - (winH * 0.68f).toInt()).coerceAtLeast((24 * density).toInt())
        secondaryPipeline.currentX = primaryService.currentX
        secondaryPipeline.floatX = primaryService.currentX.toFloat()
        secondaryPipeline.currentY = stackY
        secondaryPipeline.floatY = stackY.toFloat()
        secondaryPipeline.walkingDirection = dir
        secondaryPipeline.avatarState = AvatarState.CHEERING
        secondaryPipeline.activeActionName = "StackRide"
        activeStackUntilMs = System.currentTimeMillis() + 5200L

        val secondaryShell = CompanionShell.find(_secondaryShellIdFlow.value)
        primaryService.saySomething("Companion Tower! ${secondaryShell.name} hopped on for a shoulder ride!")
        postSecondarySpeech("Look at the view from up here!", isAutonomous = false)
    }

    /**
     * Generic Multi-Shell Group Play: Taskbar Sprint Race.
     */
    private fun triggerSprintRace(x1: Int, x2: Int) {
        val dir = if ((x1 + x2) / 2 < primaryService.screenWidth / 2) 1 else -1
        primaryService.walkingDirection = dir
        secondaryPipeline.walkingDirection = dir
        primaryService.avatarState = AvatarState.RUNNING
        secondaryPipeline.avatarState = AvatarState.RUNNING
        primaryService.activeActionName = "Dash"
        secondaryPipeline.activeActionName = "Dash"

        val secondaryShell = CompanionShell.find(_secondaryShellIdFlow.value)
        primaryService.saySomething("SPRINT RACE against ${secondaryShell.name}! Ready... GO!")
        postSecondarySpeech("Catch me if you can!", isAutonomous = false)
    }

    /**
     * Generic Multi-Shell Group Play: Alternating Leapfrog Vault Relay.
     */
    private fun triggerLeapfrogGame(x1: Int, x2: Int) {
        leapfrogJob?.cancel()
        val density = context.resources.displayMetrics.density
        val dir = if ((x1 + x2) / 2 < primaryService.screenWidth / 2) 1 else -1
        val secondaryShell = CompanionShell.find(_secondaryShellIdFlow.value)

        primaryService.saySomething("Leapfrog time with ${secondaryShell.name}!")
        postSecondarySpeech("Vaulting right over!", isAutonomous = false)

        leapfrogJob = scope.launch(Dispatchers.Main) {
            repeat(3) { hopIdx ->
                if (!isActive || !isSecondaryAdded || secondaryPipeline.isDragging || primaryService.isDraggingFlow.value) return@launch
                val primaryJumps = (hopIdx % 2 == 0)
                primaryService.walkingDirection = dir
                secondaryPipeline.walkingDirection = dir
                if (primaryJumps) {
                    primaryService.avatarState = AvatarState.JUMPING
                    primaryService.activeActionName = "LeapfrogVault"
                    secondaryPipeline.avatarState = AvatarState.IDLE
                    secondaryPipeline.activeActionName = "Sit"
                } else {
                    secondaryPipeline.jumpVelocityY = -24f * density
                    secondaryPipeline.isJumping = true
                    secondaryPipeline.avatarState = AvatarState.JUMPING
                    secondaryPipeline.activeActionName = "LeapfrogVault"
                    primaryService.avatarState = AvatarState.IDLE
                    primaryService.activeActionName = "Sit"
                }
                delay(1050L)
            }
            if (isActive && isSecondaryAdded) {
                primaryService.avatarState = AvatarState.CHEERING
                secondaryPipeline.avatarState = AvatarState.CHEERING
            }
        }
    }

    /**
     * Companions greet each other with high-fives and victory cheers.
     */
    private fun triggerGreetingCheer(x1: Int, x2: Int) {
        primaryService.walkingDirection = if (x1 < x2) 1 else -1
        primaryService.avatarState = AvatarState.CHEERING

        secondaryPipeline.walkingDirection = if (x2 < x1) 1 else -1
        secondaryPipeline.avatarState = AvatarState.CHEERING

        val secondaryShell = CompanionShell.find(_secondaryShellIdFlow.value)
        primaryService.saySomething("Hey ${secondaryShell.name}! High five! ✋✨")
        postSecondarySpeech("High five! 🙌✨", isAutonomous = false)
    }

    /**
     * Companions exchange playful character-tailored dialogue banter.
     */
    private fun triggerSharedBanter() {
        val secondaryShell = CompanionShell.find(_secondaryShellIdFlow.value)
        val banter = when (secondaryShell.id) {
            "luffy_shimeji" -> "Luffy: \"Did someone say MEAT?! 🍖😋 Let's go pirate king!\""
            "zero_two_shimeji" -> "Zero Two: \"Found you, my Darling! 🍯💕 Shall we go on a rampage?!\""
            "antigravity_shimeji" -> "Antigravity: \"Quantum neural network synchronized! Let's optimize this session! 🌌⚡\""
            "gojo_shimeji" -> "Gojo: \"Daijobu, boku saikyo dakara! 🤞✨ Shall we expand our domain?\""
            "roz_shimeji" -> "Roz: \"Hextech core resonance at 100%. Observing organic life with wonder. 🤖🌿\""
            "jennie_shimeji" -> "Jennie: \"You like my hair? Gee thanks, just bought it. 💅✨ Let's slay this stage!\""
            "lisa_shimeji" -> "Lisa: \"LALISA in the area! 🎤✨ Keep your eyes on the stars!\""
            "pip_shimeji" -> "Pip: \"*Beep-boop!* Tiny clover sprout detects friendship at 100%! 🌱💖\""
            "chopper_shimeji" -> "Chopper: \"Calling me a genius doctor doesn't make me happy at all, you jerk! ~♫🌸\""
            "sora_shimeji" -> "Sora: \"Let's hit the track! Pace me if you can! 🏃‍♀️⚡\""
            "cyra_shimeji" -> "Cyra: \"Sensors locked. I've got your flank covered, operative. 🦾⚡\""
            "viper_shimeji" -> "Viper: \"Shadows are aligned. Let's make this look effortless. 🗡️💋\""
            "hinata_shimeji" -> "Hinata: \"I won't run away anymore... that's my ninja way! Byakugan! 👁️💜✨\""
            "zoro_shimeji" -> "Zoro: \"Oi... which way is the navigation bar again? 🗡️🍶\""
            "robin_shimeji" -> "Robin: \"Fascinating viewport. Let us uncover the ancient history. 📚🌸\""
            "menhera_chan" -> "Kurumi: \"Yay! Companion duo power! Let's drink boba tea! 🧋💖\""
            "vesper_shimeji" -> "Vesper: \"The constellations are aligned for us tonight! ✨🌙\""
            "ignis_shimeji" -> "Ignis: \"Hehe, things are heating up! Anyone want flame-roasted meat?! 🔥🍖\""
            "draco_shimeji" -> "Draco: \"My father will hear about how immaculate this desktop looks! 🐍💚\""
            "draco_24fps_shimeji" -> "Draco: \"24fps Slytherin spellwork—try not to blink, Potter! 🛡️🐍💚\""
            "harry_shimeji" -> "Harry: \"I solemnly swear that I am up to no good! Expelliarmus! ⚡🪄\""
            "kaori_shimeji" -> "Kaori: \"Koi Blaze! Let's light up the night sky together! 🐟🔥✨\""
            "korra_shimeji" -> "Korra: \"I'm the Avatar, and you gotta deal with it! Let's bend all four elements! 🌊🔥🪨🌪️\""
            "antigravity_ta_24fps_shimeji" -> "Cyber TA: \"Hmph! Office hours are in session at 24fps—keep your eyes on the code, okay?! 🌌💗⚡\""
            "luffy_24fps_shimeji" -> "Luffy: \"Shishishi! 24fps Pirate King mode—bring out the meat and watch me go Gear 5! 👒🍖🔥\""
            "luffy_gear5_24fps_shimeji" -> "Gear 5 Luffy: \"AHYAHYAHYA!! Hear the Drums of Liberation? This is my PEAK! ☀️☁️⚡\""
            "rei_ayanami_24fps_shimeji" -> "Rei: \"Entry Plug LCL ionized. Evangelion Unit-00 synchro rate at 100%... ready when you are. 🌙🩵\""
            "antigravity_witch_24fps_shimeji" -> "AG Witch: \"Mmm~ double companion magic at 24fps! Careful not to fall under my zero-G spell, cutie~ 🔮✨🧡\""
            "raven_24fps_shimeji" -> "Raven: \"Azarath Metrion Zinthos~ two companions on your screen and you're still blushing at me? 🐦‍⬛💜💋\""
            "kallen_24fps_shimeji" -> "Kallen: \"Q-1 Kallen Kozuki, launching Guren SEITEN at 24fps! Radiant Wave Surger ready! ❤️‍🔥🦾\""
            "cc_24fps_shimeji" -> "C.C.: \"Remember our contract, accomplice~Cheese-kun and I demand hot pizza after this! 💚🍕🧸\""
            "zero_lelouch_24fps_shimeji" -> "Zero: \"Lelouch vi Britannia commands you: behold checkmate at 24 frames per second! 👁️❤️💜♟️\""
            "yor_forger_24fps_shimeji" -> "Yor: \"Hehe~ two companions on screen and your eyes are still on my black dress, darling? 🌹🗡️💋\""
            "lucy_24fps_shimeji" -> "Lucy: \"Quickhack subnet linked at 24fps... save a seat on the Moon for me, choom~ 🌙🩷⚡\""
            "lucy_lounge_12fps_shimeji" -> "Lucy: \"Cooling down in my ice-bath lounge fit at 12fps... save a seat on the Moon for me, choom~ 🌙🧊💗\""
            "yoruichi_24fps_shimeji" -> "Yoruichi: \"Purr~ two companions on your screen and you're still staring at my purple ponytail, darling? ⚡🐾💜\""
            "zero_two_plugsuit_12fps_shimeji" -> "Zero Two: \"Hehe~ two companions on your screen and you're still staring at my crimson Pistil suit, Darling? 🌸😈❤️\""
            "orbi_pink_shimeji", "orbi_pink" -> "Orbi Pink: Telemetry link active! Ready for another workspace orbit."
            "orbi_navy_shimeji", "orbi_navy" -> "Orbi Navy: Twin planetary sync locked at 100%."
            else -> "Double companion power activated!"
        }
        primaryService.saySomething("Dual sync active! 🌟")
        postSecondarySpeech(banter, isAutonomous = false)
    }

    private var dracoHarryStageIndex = 0
    private var dracoHarryDuelIndex = 0

    val currentRelationshipMoodFlow = MutableStateFlow("")

    /**
     * Playful reciprocal spell & charm duel when Draco (including 24fps Draco) and Harry meet!
     */
    private fun triggerDracoHarrySpellDuel(
        x1: Int,
        x2: Int,
        primaryShellId: String,
        secondaryShellId: String
    ) {
        val dracoIs24Fps = primaryShellId == "draco_24fps_shimeji" || secondaryShellId == "draco_24fps_shimeji"
        data class DuelExchange(
            val dracoAction: String,
            val harryAction: String,
            val dracoLine: String,
            val harryLine: String
        )
        val classicDuels = listOf(
            DuelExchange("serpensortia", "expelliarmus", "🐍 Draco: \"Serpensortia! Scared, Potter?\"", "⚡ Harry: \"In your dreams, Malfoy! Expelliarmus! ⚡\""),
            DuelExchange("broom_flight", "firebolt_flight", "🧹 Draco: \"Bet my Nimbus 2001 beats you to the Snitch!\"", "⚡ Harry: \"You're on, Draco! Last one down buys Butterbeer!\""),
            DuelExchange("origami_crane", "hedwig_post", "🕊️ Draco: \"Sending a charmed silver origami crane over to Potter... 💌\"", "🦉 Harry: \"Hedwig intercepted it with a smile and a reply! 💖\""),
            DuelExchange("green_apple", "treacle_tart", "🍏 Draco: \"Crisp Slytherin green apple. Want half, Harry? 💚\"", "🥧 Harry: \"Only if you take a bite of my warm treacle tart first! ✨\""),
            DuelExchange("malfoy_badge", "golden_snitch", "📛 Draco: \"Flashing my enchanted Slytherin rosette badge! 💚\"", "🪽 Harry: \"The Golden Snitch just landed right on your shoulder, Draco! ⚡\""),
            DuelExchange("potions_brew", "expecto_patronum", "🧪 Draco: \"Simmering a flawless cauldron of Amortentia... spearmint and parchment! 💚\"", "🦌 Harry: \"Expecto Patronum! Shining silver light illuminating the room! ✨\""),
            DuelExchange("pout_sneer", "marauders_map", "😤 Draco: \"Stop tracking me on that parchment, Potter! It's a dignified sneer!\"", "📜 Harry: \"Mischief Managed! You're cute when you pout, Malfoy. 💖\"")
        )
        val duels = if (dracoIs24Fps) {
            listOf(
                DuelExchange("protego_shield", "expelliarmus", "🛡️ Draco: \"Protego! Your jinxes can't touch this 24fps shield, Potter! ✨\"", "⚡ Harry: \"Expelliarmus! Whoa—our spell sparks turned into hearts, Draco! 💖\""),
                DuelExchange("lumos_maxima", "marauders_map", "🌟 Draco: \"Lumos Maxima! Caught you sneaking around after curfew, Potter!\"", "🗺️ Harry: \"Mischief managed! Your wandlight is blindingly pretty, Draco! ⚡\""),
                DuelExchange("wingardium_leviosa", "golden_snitch", "🪶 Draco: \"Swish and flick—Wingardium Leviosa! Effortless! ✨\"", "⚡ Harry: \"Show-off~ Let's see your feather race the Golden Snitch! 🌟\""),
                DuelExchange("rictusempra_charm", "expelliarmus", "💗 Draco: \"Rictusempra! Haha, stop squirming, Potter! 🪄✨\"", "😆 Harry: \"Expelliarmus! Pfft—truce, Malfoy, that tickles! ⚡💕\""),
                DuelExchange("glacius_freeze", "expecto_patronum", "❄️ Draco: \"Glacius! Watch your footing on the ice, Scarhead~ 💎\"", "🧣 Harry: \"Expecto Patronum! Warm silver stag light to keep us cozy! ❤️\""),
                DuelExchange("incendio_dragonfire", "firebolt_flight", "🔥 Draco: \"Incendio! Slytherin dragonfire warms the whole dungeon!\"", "🧹 Harry: \"Banking around the flames on my Firebolt—fly with me, Draco! ⚡\""),
                DuelExchange("slytherin_tea_sip", "treacle_tart", "☕ Draco: \"Care for a cup of Earl Grey, Potter? Don't spill a drop~ 💚\"", "🥧 Harry: \"Only if you share a slice of warm treacle tart with me! ⚡\""),
                DuelExchange("spellbook_study", "marauders_map", "📖 Draco: \"Studying runes side-by-side? Try to keep your eyes on the page, Potter~\"", "⚡ Harry: \"Hard to focus when you're explaining them like that, Draco! 💕\""),
                DuelExchange("white_ferret_bounce", "hedwig_post", "🐾 Draco: \"Easy, snowy little ferret—don't say a word, Potter! 😳💗\"", "🦉 Harry: \"Haha, Hedwig already likes your little friend! So cute! ✨\""),
                DuelExchange("silver_mirror_primp", "golden_snitch", "🪞 Draco: \"Checking my reflection... wait, were you staring in my mirror, Potter?! 💚\"", "🪽 Harry: \"Even the Golden Snitch stopped mid-air to admire you, Draco! ⚡💖\"")
            ) + classicDuels
        } else {
            classicDuels
        }
        val exchange = duels[dracoHarryDuelIndex % duels.size]
        dracoHarryDuelIndex = (dracoHarryDuelIndex + 1) % duels.size

        val primaryIsDraco = primaryShellId == "draco_shimeji" || primaryShellId == "draco_24fps_shimeji"
        primaryService.walkingDirection = if (x1 < x2) 1 else -1
        secondaryPipeline.walkingDirection = if (x2 < x1) 1 else -1

        if (primaryIsDraco) {
            primaryService.forceAction(exchange.dracoAction, suppressBubble = true)
            secondaryPipeline.forceAction(exchange.harryAction, suppressBubble = true)
            primaryService.saySomething(exchange.dracoLine)
            postSecondarySpeech(exchange.harryLine, isAutonomous = false)
        } else {
            primaryService.forceAction(exchange.harryAction, suppressBubble = true)
            secondaryPipeline.forceAction(exchange.dracoAction, suppressBubble = true)
            primaryService.saySomething(exchange.harryLine)
            postSecondarySpeech(exchange.dracoLine, isAutonomous = false)
        }
    }

    /**
     * Progressive 8-stage relationship interaction arc when Female Draco Malfoy and Harry Potter
     * are deployed together in Duo Mode (1:1 parity with Desktop Electron _triggerDracoHarryCoupleStage).
     */
    private fun triggerDracoHarryCoupleStage(x1: Int, x2: Int) {
        data class CoupleStage(
            val actionKey: String,
            val moodBadge: String,
            val primaryLine: String,
            val secondaryLine: String
        )
        val stages = listOf(
            CoupleStage("couple_bump", "Flustered Rivals 💫", "🐍 Draco: \"Watch where you're going, Potter!\" [Flustered Rivals 💫]", "⚡ Harry: \"Whoa—sorry, Malfoy! Are you alright?\" 💫"),
            CoupleStage("couple_flirt", "Playful Teasing 😉", "🐍 Draco: \"Still staring at me, Potter? 😉💚\" [Playful Teasing 😉]", "⚡ Harry: \"Maybe I am, Malfoy~ ⚡💕\""),
            CoupleStage("couple_scarf", "Warming Up 🧣", "⚡ Harry: \"Here, take my Gryffindor scarf—it's freezing.\" [Warming Up 🧣]", "🐍 Draco: \"Hmph... it's actually really warm. Thank you, Harry. 🧣❄️\""),
            CoupleStage("couple_ask_ball", "Yule Ball Date 🌹", "⚡ Harry: \"Draco... would you go to the Yule Ball with me? 🌹\" [Yule Ball Date 🌹]", "🐍 Draco: \"I thought you'd never ask, Potter! Yes! 💚✨\""),
            CoupleStage("couple_dance", "Waltzing Together 💃", "🎶 Draco & Harry waltz across the Yule Ball floor! [Waltzing Together 💃]", "💃🕺 Shimmering silver-emerald and crimson-gold stardust! ✨"),
            CoupleStage("couple_sit_together", "Sweet Confidants 🍃", "🍃 Sitting shoulder-to-shoulder by the Black Lake... [Sweet Confidants 🍃]", "💚⚡ Laughing and sharing Hogwarts stories together!"),
            CoupleStage("couple_cuddle", "Smitten & Cozy 💕", "💕 Draco rests her head peacefully on Harry's shoulder... [Smitten & Cozy 💕]", "✨ Cozy warmth by the common room fire."),
            CoupleStage("couple_kiss", "Head Over Heels 💖", "💖 Under a blooming halo of floating hearts... [Head Over Heels 💖]", "🐍💋⚡ Draco and Harry lean in for a sweet kiss!")
        )
        val stage = stages[dracoHarryStageIndex % stages.size]
        dracoHarryStageIndex = (dracoHarryStageIndex + 1) % stages.size
        currentRelationshipMoodFlow.value = stage.moodBadge

        val primaryShellId = primaryService.selectedShellId
        val secondaryShellId = _secondaryShellIdFlow.value
        val coupleSyncTicks = if (primaryShellId == "draco_24fps_shimeji" || secondaryShellId == "draco_24fps_shimeji") 360 else 300

        primaryService.walkingDirection = -1
        secondaryPipeline.walkingDirection = -1
        primaryService.forceAction(stage.actionKey, suppressBubble = true, durationTicksOverride = coupleSyncTicks)
        secondaryPipeline.forceAction(stage.actionKey, suppressBubble = true, durationTicksOverride = coupleSyncTicks)
        primaryService.saySomething(stage.primaryLine)
        postSecondarySpeech(stage.secondaryLine, isAutonomous = false)
    }

    private val codeGeassPairStageIndices = mutableMapOf<String, Int>()

    /**
     * Synchronized 24fps Code Geass pairwise (`duo_*`) & Black Knights / Ashford all-3 (`trio_*`)
     * stage rotation when Kallen Kozuki, C.C., and Zero/Lelouch meet in Duo Mode (1:1 parity with
     * Desktop Electron `_triggerCodeGeassDuoStage` / `_triggerCodeGeassTrioStage`).
     */
    private fun triggerCodeGeassGroupStage(primaryShellId: String, secondaryShellId: String) {
        data class CodeGeassStage(
            val actionKey: String,
            val moodBadge: String,
            val primaryLine: String,
            val secondaryLine: String
        )

        val roleOf = { id: String ->
            when {
                id.contains("kallen") -> "kallen"
                id.contains("zero_lelouch") -> "zero"
                else -> "cc"
            }
        }
        val pairKey = listOf(roleOf(primaryShellId), roleOf(secondaryShellId)).sorted().joinToString("+")

        val trioStages = listOf(
            CodeGeassStage(
                "trio_black_knights_command",
                "Black Knights Command 👑",
                "🎭 Zero: \"Black Knights—move out!\" [Black Knights Command 👑]",
                "❤️‍🔥 Kallen & 💚 C.C.: \"Q-1 Guren & C's World locked in at 24fps!\" ⚡"
            ),
            CodeGeassStage(
                "trio_ashford_pizza_party",
                "Ashford Pizza Party 🍕",
                "🍕 C.C.: \"Unlimited Pizza Hut & Cheese-kun party!\" [Ashford Pizza Party 🍕]",
                "☕ Lelouch & ❤️‍🔥 Kallen: \"Save Earl Grey tea and a yakisoba bun for us!\" ✨"
            ),
            CodeGeassStage(
                "trio_geass_miracle_finale",
                "Geass Miracle Finale ✨",
                "👁️ Zero: \"Behold the Miracle of Geass—Checkmate!!\" [Geass Miracle Finale ✨]",
                "❤️‍🔥 Kallen & 💚 C.C.: \"SEITEN Wings & Geass sigil blazing at 24fps!\" 🪽👑"
            )
        )

        val pairStages = when (pairKey) {
            "kallen+zero" -> listOf(
                CodeGeassStage(
                    "duo_kallen_zero_knight_oath",
                    "Black Knights Oath ⚔️",
                    "🎭 Zero: \"Stand with me, Kallen—for a gentler world!\" [Black Knights Oath ⚔️]",
                    "❤️‍🔥 Kallen: \"Yes, Zero! As your Q-1 Ace, my Guren is yours to command!\" ✨"
                ),
                CodeGeassStage(
                    "duo_kallen_zero_tactical_sortie",
                    "Tactical Checkmate 🔥",
                    "👁️ Lelouch: \"Shinkiro prism locked—strike now, Kallen!\" [Tactical Checkmate 🔥]",
                    "❤️‍🔥 Kallen: \"Radiant Wave Surger at maximum output—crushing their line!!\" 🦾🔥"
                )
            ) + trioStages
            "cc+zero" -> listOf(
                CodeGeassStage(
                    "duo_cc_zero_geass_contract",
                    "Eternal Accomplice 👁️",
                    "💚 C.C.: \"Remember the terms of our Geass contract, accomplice~\" [Eternal Accomplice 👁️]",
                    "👁️ Lelouch: \"Until the very end, C.C.—the power of kings is ours!\" ✨"
                ),
                CodeGeassStage(
                    "duo_cc_zero_pizza_banter",
                    "Pizza & Tea Banter 🍕",
                    "🍕 C.C.: \"Cheese-kun demands another extra-cheese slice~\" [Pizza & Tea Banter 🍕]",
                    "☕ Lelouch: \"Must you drain my Student Council tea budget on Pizza Hut again?!\" 💚"
                )
            ) + trioStages
            else -> listOf(
                CodeGeassStage(
                    "duo_kallen_cc_pizza_tussle",
                    "Accomplice Teasing 🍕",
                    "💚 C.C.: \"Cheese-kun says you're blushing in that plugsuit, Kallen~\" [Accomplice Teasing 🍕]",
                    "❤️‍🔥 Kallen: \"S-shut up, C.C.! Stop waving pizza before sortie!\" 😳🍕"
                ),
                CodeGeassStage(
                    "duo_kallen_cc_crimson_witch_sortie",
                    "Crimson & Witch Sky 🪽",
                    "❤️‍🔥 Kallen: \"Guren SEITEN Energy Wings synchronized!\" [Crimson & Witch Sky 🪽]",
                    "💚 C.C.: \"C's World resonance locked—rule the skies, Crimson Lotus!\" 🪽✨"
                )
            ) + trioStages
        }

        val curIdx = codeGeassPairStageIndices[pairKey] ?: 0
        val stage = pairStages[curIdx % pairStages.size]
        codeGeassPairStageIndices[pairKey] = (curIdx + 1) % pairStages.size
        currentRelationshipMoodFlow.value = stage.moodBadge

        val syncTicks = 360 // 7200ms @ 20ms physics tick
        primaryService.walkingDirection = -1
        secondaryPipeline.walkingDirection = -1
        primaryService.forceAction(stage.actionKey, suppressBubble = true, durationTicksOverride = syncTicks)
        secondaryPipeline.forceAction(stage.actionKey, suppressBubble = true, durationTicksOverride = syncTicks)
        primaryService.saySomething(stage.primaryLine)
        postSecondarySpeech(stage.secondaryLine, isAutonomous = false)
    }

    private var orbiGroupStageIndex = 0
    private var orbiComfortFlip = false

    /**
     * Synchronized 6-stage group interaction suite for Orbi Pink & Orbi Navy
     * (1:1 parity with Desktop 1.0 `_triggerOrbiGroupStage` and Rust `OrbiGroupEngine`).
     */
    private fun triggerOrbiTwinsGroupStage(
        x1: Int,
        x2: Int,
        primaryShellId: String,
        secondaryShellId: String
    ) {
        data class OrbiStage(
            val actionId: String,
            val moodBadge: String,
            val pinkAction: String,
            val navyAction: String,
            val pinkLine: String,
            val navyLine: String,
            val ticks: Int
        )

        val stages = listOf(
            OrbiStage(
                "orbi_snow_day_play",
                "Snow Day Twins",
                "snow_day_custom",
                "snow_day_custom",
                "Orbi Pink: Catching crystal snowflakes with you!",
                "Orbi Navy: Snow telemetry calibrated — flurry mode active.",
                240
            ),
            OrbiStage(
                "orbi_binary_orbit",
                "Binary Orbit",
                "balloon",
                "balloon",
                "Orbi Pink: Launching into binary zero-G orbit!",
                "Orbi Navy: Twin planetary trajectory locked in harmony.",
                190
            ),
            OrbiStage(
                "orbi_confetti_cheer",
                "Confetti Duo",
                "cheer",
                "cheer",
                "Orbi Pink: Confetti blast for a great workspace streak!",
                "Orbi Navy: Morale telemetry peaking at 100%.",
                190
            ),
            OrbiStage(
                "orbi_raincloud_comfort",
                "Sweet Comfort",
                if (orbiComfortFlip) "hello" else "cry",
                if (orbiComfortFlip) "cry" else "hello",
                if (orbiComfortFlip) "Orbi Pink: Right beside you — waving that cloud away!" else "Orbi Pink: Tiny raincloud overhead...",
                if (orbiComfortFlip) "Orbi Navy: Tiny drizzle overhead... feeling better already!" else "Orbi Navy: Right beside you, twin — clearing the skies!",
                240
            ),
            OrbiStage(
                "orbi_sync_dash",
                "Twin Zoomies",
                "dash",
                "dash",
                "Orbi Pink: Twin orbital thrusters at full speed!",
                "Orbi Navy: Zooming across the screen side-by-side.",
                190
            ),
            OrbiStage(
                "orbi_cozy_nap",
                "Cozy Orbit",
                "sleep",
                "sleep",
                "Orbi Pink: Nestling in for a cozy orbital nap...",
                "Orbi Navy: Planetary batteries recharging in standby...",
                240
            )
        )

        val stage = stages[orbiGroupStageIndex % stages.size]
        orbiGroupStageIndex = (orbiGroupStageIndex + 1) % stages.size
        if (stage.actionId == "orbi_raincloud_comfort") {
            orbiComfortFlip = !orbiComfortFlip
        }
        currentRelationshipMoodFlow.value = stage.moodBadge

        val primaryIsPink = primaryShellId.contains("pink")
        val pAct = if (primaryIsPink) stage.pinkAction else stage.navyAction
        val sAct = if (primaryIsPink) stage.navyAction else stage.pinkAction
        val pLine = if (primaryIsPink) stage.pinkLine else stage.navyLine
        val sLine = if (primaryIsPink) stage.navyLine else stage.pinkLine

        if (stage.actionId == "orbi_binary_orbit") {
            val density = context.resources.displayMetrics.density
            primaryService.walkingDirection = if (x1 <= x2) 1 else -1
            secondaryPipeline.walkingDirection = if (x2 < x1) 1 else -1
            secondaryPipeline.jumpVelocityY = -22f * density
            secondaryPipeline.avatarState = AvatarState.FALLING
        } else if (stage.actionId == "orbi_sync_dash") {
            val dashDir = if (x1 < (primaryService.screenWidth / 2)) 1 else -1
            primaryService.walkingDirection = dashDir
            secondaryPipeline.walkingDirection = dashDir
        } else {
            primaryService.walkingDirection = if (x1 <= x2) 1 else -1
            secondaryPipeline.walkingDirection = if (x2 < x1) 1 else -1
        }

        primaryService.forceAction(pAct, suppressBubble = true, durationTicksOverride = stage.ticks)
        secondaryPipeline.forceAction(sAct, suppressBubble = true, durationTicksOverride = stage.ticks)
        primaryService.saySomething(pLine)
        postSecondarySpeech(sLine, isAutonomous = false)
    }

    /**
     * Executes a voice command on the secondary companion shell if Duo mode is active.
     */
    fun executeVoiceCommand(command: MascotCommand) {
        if (_isMultiShellEnabledFlow.value) {
            secondaryPipeline.executeVoiceCommand(command)
        }
    }

    /**
     * Release all resources when service is destroyed.
     */
    fun destroy() {
        despawnSecondaryShell()
    }
}
