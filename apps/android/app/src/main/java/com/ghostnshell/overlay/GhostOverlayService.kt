package com.ghostnshell.overlay

import androidx.core.widget.doOnTextChanged

import com.ghostnshell.sensory.ScreenShare
import com.ghostnshell.mobile.ShellSizing
import com.ghostnshell.sensory.chatParams

import com.ghostnshell.mobile.TrayMetrics
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.content.res.Configuration
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.PorterDuff
import android.graphics.PixelFormat
import android.graphics.Rect
import android.hardware.input.InputManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.TextView
import com.ghostnshell.CompanionSnapshot
import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numDouble
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.obj
import com.ghostnshell.engine.optStr
import com.ghostnshell.engine.str
import com.ghostnshell.sensory.AndroidSensoryController
import com.ghostnshell.ui.GhostThemeSpec
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlin.math.abs
import kotlin.math.min
import kotlin.math.pow

/** Reserve the shell's grab area for dragging when its window reaches a side edge. */
private class ShellTouchHandle(context: Context) : View(context) {
    private var stage: ShellOverlayView? = null
    private var actor: CompanionSnapshot? = null
    private var center = 0f
    private var feet = 0f
    private var half = 0f

    fun present(owner: ShellOverlayView, snap: CompanionSnapshot, frame: ShellOverlayView.ShellFrame,
                lp: WindowManager.LayoutParams) {
        stage = owner
        actor = snap
        // The minimum touch target is larger than compact artwork. Preserve the
        // true offset when the touch window is clamped to a screen edge.
        center = frame.x - lp.x
        feet = frame.feet - lp.y
        half = frame.half
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        // This is a dedicated translucent window. Clear only its backing surface,
        // including pixels that were opaque on the last pose.
        canvas.drawColor(Color.TRANSPARENT, PorterDuff.Mode.CLEAR)
        val snap = actor ?: return
        stage?.drawSprite(canvas, snap, center, feet, half)
    }

    override fun onDetachedFromWindow() {
        actor = null
        stage = null
        super.onDetachedFromWindow()
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            // Bound the exclusion even when the user scales a shell up.
            val height = min(h, (ShellSizing.TOUCH_DP * resources.displayMetrics.density).toInt())
            val top = (h - height) / 2
            systemGestureExclusionRects = listOf(Rect(0, top, w, top + height))
        }
    }
}

/**
 * Decoupled Mascot-Anchored 2.0 Satellite Overlay Service (`GhostOverlayService.kt`).
 *
 * Implements the Canonical Shell UI Rig 2.0 Architecture:
 * - Full-screen pass-through `ShellOverlayView` (120 dp base cell, 87 px at 420 dpi by default)
 * - Per-companion scaled touch handles `(120 * dp * sizeScale).coerceAtLeast(48 * dp)` with 1-click wake & `140ms` hover dwell
 * - `L1a` Standalone sculpted filled vector notification bubble (`OverlayNotificationBubbleView`, `28x27.dp`)
 * - `L3` Minimal Hover Pill + Unified Combined Hover-Notification Pill (`OverlayHoverPillController`, `hoverModalEnabled`)
 * - `L2` Minimal Companion Chat Message Modal (`OverlaySpeechBubbleController`) with inside `x` close (`close_message`),
 *   3-dot thinking indicator, dynamic beak, bottom-right `↩` Reply pill (`open_reply`), and paused TTL
 * - `L4/L6` Constant-`162.dp`-high two-tone outward-expanding 3-Button Wing (`Talk`, `Vision`, 8-tooth `Settings` spine
 *   + `2x3` Vision & `3x3` Settings drawer, `left-wing` child-order reversal, zero resting icon circles)
 * - Decoupled `L5` Antigravity-style Talk Composer (`talkComposerLp`, independent window from `wing-shell`)
 * - Scenario 1 — Variant B Spatial Solver (`OverlaySatelliteMath.resolveShellChromeLayout`)
 * - Snooze `4.8s` floating `z · z · Z` vector wave (`OverlaySnoozeZzzView`) -> total silence -> 1-click wake
 */
class GhostOverlayService : Service() {

    private lateinit var windowManager: WindowManager
    private val mainHandler = Handler(Looper.getMainLooper())
    private var engineHandle: Long = 0L
    internal var sensory: AndroidSensoryController? = null

    internal var shellView: ShellOverlayView? = null
    internal val companionTouchHandles: LinkedHashMap<Int, Pair<View, WindowManager.LayoutParams>> = LinkedHashMap()
    internal var touchHandleView: View? = null
    internal var touchHandleLp: WindowManager.LayoutParams? = null

    internal var trayWidgets: OverlayTrayWidgets? = null
    internal var trayLayoutParams: WindowManager.LayoutParams? = null
    private var hintLp: WindowManager.LayoutParams? = null
    internal var talkComposerLp: WindowManager.LayoutParams? = null

    internal var bubbleBadge: OverlayNotificationBubbleView? = null
    private var bubbleBadgeLp: WindowManager.LayoutParams? = null
    private var bubbleCountView: TextView? = null

    internal var hoverPill: OverlayHoverPillController? = null
    private var hoverPillLp: WindowManager.LayoutParams? = null

    internal var snoozePill: OverlaySnoozeZzzView? = null
    private var snoozePillLp: WindowManager.LayoutParams? = null

    internal var speechBubble: OverlaySpeechBubbleController? = null
    private var speechBubbleLp: WindowManager.LayoutParams? = null

    internal var closeTargetView: OverlayCloseTargetView? = null
    private var closeTargetLp: WindowManager.LayoutParams? = null

    internal var diagnosticsHud: DiagnosticsHudController? = null
    private var diagnosticsHudLp: WindowManager.LayoutParams? = null

    private var themeIndex: Int = 0
    private var treatCycleIdx: Int = 0
    internal var activeCompanionId: Int = 1
    private var windowsAttached: Boolean = false
    private val statsHudVisible get() = telemetryEnabled.value
    private val closeLocation = IntArray(2)
    private val editorBounds = Rect()
    private val stageOrigin = IntArray(2)
    private var isAiStreaming: Boolean = false
    private var turnId = 0L
    private var composerReply: Pair<Int, String>? = null
    private fun notifyOverlay(message: String) {
        android.widget.Toast.makeText(this, message, android.widget.Toast.LENGTH_SHORT).show()
    }
    private var dictationTarget: Int? = null
    private var week: FirstWeek? = null
    private var nextMomentCheck = 0L

    private val idleCollapseRunnable = Runnable {
        if (!windowsAttached || engineHandle == 0L) return@Runnable
        if (sensory?.isMicListening == true || isAiStreaming) {
            scheduleIdleCollapse()
            return@Runnable
        }
        val tw = trayWidgets ?: return@Runnable
        if (tw.root.visibility == View.VISIBLE) {
            val r = NativeEngine.executeRpcMap(
                engineHandle,
                "ui.companion_control",
                mapOf("companion_id" to activeCompanionId, "command" to "close_ui"),
            )
            syncOverlayUiFromState(r)
        }
    }

    override fun onCreate() {
        super.onCreate()
        // Only the explicit Deploy action should open the overlay permission screen.
        if (!Settings.canDrawOverlays(this) || !startForegroundNotification(includeMediaProjection = false)) {
            isActive = false
            activeInstance = null
            stopSelf()
            return
        }

        val dm = resources.displayMetrics
        val dp = dm.density.coerceAtLeast(1f)
        engineHandle = NativeEngine.ensureSharedHandle(filesDir, dm.widthPixels, dm.heightPixels, spawnDefaults = true)
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager

        sensory = AndroidSensoryController(applicationContext, { engineHandle }, { activeCompanionId }).apply {
            sandboxViewProvider = { shellView }
            onTranscriptOverride = { spoken ->
                val tw = trayWidgets
                val target = dictationTarget
                if (target != null && (target != activeCompanionId || tw?.chatRow?.visibility != View.VISIBLE)) {
                    // Closing the composer during recognition must never turn dictation into a send.
                    val recipient = ShellShortcuts.crew(engineHandle).firstOrNull { it.numInt("companion_id") == target }
                    if (recipient != null) {
                        val draft = (recipient.str("draft_text").trim() + " " + spoken).trim()
                        ShellShortcuts.control(engineHandle, target, "set_draft", mapOf("text" to draft))
                    }
                    true
                } else if (tw != null && tw.chatRow.visibility == View.VISIBLE) {
                    val cur = tw.chatInput.text?.toString()?.trim().orEmpty()
                    val merged = if (cur.isEmpty()) spoken else "$cur $spoken"
                    tw.chatInput.setText(merged)
                    tw.chatInput.setSelection(merged.length)
                    tw.updateMicState(false)
                    scheduleIdleCollapse()
                    true
                } else {
                    tw?.updateMicState(false)
                    false
                }
            }
            onLiveStreamStopped = { refreshVisionBanner() }
            onProjectionStopped = {
                refreshVisionBanner()
                finishChatSnapshot(false)
                if (activeInstance === this@GhostOverlayService) {
                    startForegroundNotification(includeMediaProjection = false)
                }
            }
            onMicCaptureChanged = { capturing -> trayWidgets?.updateMicState?.invoke(capturing) }
            onMicStopped = {
                if (activeInstance === this@GhostOverlayService) {
                    startForegroundNotification(hasMediaProjection(), includeMicrophone = false)
                }
            }
            onSpokenChatReply = { res ->
                if (windowsAttached) {
                    val reply = SpeechBubbleSanitizer.sanitize(res.str("reply"))
                    if (reply.isNotBlank()) {
                        composerReply = res.numInt("companion_id", activeCompanionId) to reply
                        _chatRevision.value++
                        val activeAuthor = res.str("character_name").ifBlank {
                            shellView?.companionMetaFor(activeCompanionId)?.str("shell_id")?.replaceFirstChar { it.uppercase() } ?: "Companion"
                        }
                        speechBubble?.showOrUpdateSpeech(
                            authorName = activeAuthor,
                            speechText = reply,
                            attachmentThumb = null,
                            showReplyPill = trayWidgets?.chatRow?.visibility != View.VISIBLE,
                        )
                        shellView?.syncFromEngine()
                        refreshWorldHud()
                    }
                }
            }
        }

        val overlayType = WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY

        // 1. Full-Screen Pass-Through Stage (`alpha <= 0.80f` on API 31+ via InputManager)
        val stage = ShellOverlayView(this, engineHandle, isObserverMode = false) { cid, res ->
            activeCompanionId = cid
            syncOverlayUiFromState(res)
        }.apply {
            suppressCanvasSpeechBubbles = true
            spriteInHandle = { id ->
                // addView registers the owner before the first traversal. Waiting
                // for attach would paint a duplicate during that first frame.
                companionTouchHandles[id]?.first?.visibility == View.VISIBLE
            }
            if (NativeEngine.bindings.direct) explorer = ScreenExplorer(engineHandle)
            onFrameTick = { snaps, frameCount ->
                syncTouchHandlePosition(snaps, dp)
                syncSatelliteWindowsPosition(snaps, dp)
                if (frameCount % 15 == 0) refreshWorldHud()
            }
            onDragMoveScreen = { _, rawX, rawY ->
                hoverPill?.onHoverSignal(false, dwellMs = 0L)
                handleMascotDragMove(rawX, rawY, dp)
            }
            onDragEndScreen = { cid, rawX, rawY, isCancelled ->
                handleMascotDragEnd(cid, rawX, rawY, isCancelled, dp)
            }
        }
        val stageLp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            overlayType,
            // Use the same inset origin as the individual handles and floating tray.
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                alpha = resolveSafePassThroughAlpha()
            }
        }
        windowManager.addView(stage, stageLp)
        shellView = stage

        // 2. Keep a finger-sized handle even for the compact default.
        val handleSizePx = (ShellSizing.TOUCH_DP * dp).toInt()
        val handleLp = WindowManager.LayoutParams(
            handleSizePx,
            handleSizePx,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = (dm.widthPixels / 4).coerceAtLeast(16)
            y = (dm.heightPixels - handleSizePx - (72 * dp).toInt()).coerceAtLeast(48)
        }
        val handleView = View(this).apply {
            setOnTouchListener { _, ev -> stage.handleScreenTouch(ev) }
            setOnHoverListener { _, ev ->
                handleShellHoverEvent(activeCompanionId, ev)
                false
            }
        }
        windowManager.addView(handleView, handleLp)
        touchHandleView = handleView
        touchHandleLp = handleLp

        // 3. Bottom-Center `160dp x 160dp` Magnetic Close-Target (`alpha = 1.0f`)
        val closeSizePx = (160 * dp).toInt()
        val ctView = OverlayCloseTargetView(this, dp).apply { visibility = View.GONE }
        val ctLp = WindowManager.LayoutParams(
            closeSizePx,
            closeSizePx,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
            y = (16 * dp).toInt()
            alpha = 1.0f
        }
        windowManager.addView(ctView, ctLp)
        closeTargetView = ctView
        closeTargetLp = ctLp

        // 4. L2 Minimal Companion Chat Message Modal (`OverlaySpeechBubbleController`)
        val sbCtrl = OverlaySpeechBubbleController(
            context = this,
            dp = dp,
            onOpenReply = {
                val r = NativeEngine.executeRpcMap(
                    engineHandle,
                    "ui.companion_control",
                    mapOf("companion_id" to activeCompanionId, "command" to "open_reply", "open" to true),
                )
                syncOverlayUiFromState(r)
            },
            onDismiss = {
                composerReply = null
                val editing = trayWidgets?.chatRow?.isShown == true
                val closed = ShellShortcuts.control(engineHandle, activeCompanionId, "close_message")
                // close_message also closes the engine's text editor. Restore the editor
                // before syncing either window so scrolling or dismissing a reply keeps IME focus.
                syncOverlayUiFromState(if (editing) ShellShortcuts.control(engineHandle,
                    activeCompanionId, "open_reply", mapOf("open" to true)) else closed)
            },
        )
        val sbLp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = (24 * dp).toInt()
            y = (160 * dp).toInt()
            alpha = 1.0f
        }
        windowManager.addView(sbCtrl.root, sbLp)
        speechBubble = sbCtrl
        speechBubbleLp = sbLp

        // 5. L3 Minimal Hover Pill + Unified Combined Hover-Notification Pill (`OverlayHoverPillController`)
        val hpCtrl = OverlayHoverPillController(
            context = this,
            dp = dp,
            onCombinedUnreadClick = {
                handleNotificationBubbleAcknowledge()
            },
            onHoverStateChanged = { hovered ->
                if (engineHandle != 0L) {
                    NativeEngine.executeRpcMap(
                        engineHandle,
                        "ui.companion_control",
                        mapOf("companion_id" to activeCompanionId, "command" to "set_hovered", "hovered" to hovered),
                    )
                    refreshWorldHud()
                }
            },
        )
        val hpLp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = (40 * dp).toInt()
            y = (200 * dp).toInt()
            alpha = 1.0f
        }
        windowManager.addView(hpCtrl.root, hpLp)
        hoverPill = hpCtrl
        hoverPillLp = hpLp

        // 6. L1a Standalone Small Filled Vector Notification Bubble (`28x27.dp`, Message-First!)
        val (badge, countTv) = OverlayTrayBuilder.buildNotificationBubble(this, dp) {
            handleNotificationBubbleAcknowledge()
        }
        badge.setOnHoverListener { _, ev ->
            when (ev.actionMasked) {
                MotionEvent.ACTION_HOVER_ENTER -> {
                    NativeEngine.executeRpcMap(
                        engineHandle,
                        "ui.companion_control",
                        mapOf("companion_id" to activeCompanionId, "command" to "hover_notif"),
                    )
                    hoverPill?.onHoverSignal(true)
                }
                MotionEvent.ACTION_HOVER_EXIT -> {
                    hoverPill?.onHoverSignal(false)
                }
            }
            false
        }
        val badgeLp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = (48 * dp).toInt()
            y = (220 * dp).toInt()
            alpha = 1.0f
        }
        windowManager.addView(badge, badgeLp)
        bubbleBadge = badge
        bubbleBadgeLp = badgeLp
        bubbleCountView = countTv

        // 7. Snooze `4.8s` Floating `z · z · Z` Vector Wave (`OverlaySnoozeZzzView`)
        val sPill = MascotSnoozePillBuilder.build(this, dp) {
            val r = NativeEngine.executeRpcMap(
                engineHandle,
                "ui.companion_control",
                mapOf("companion_id" to activeCompanionId, "command" to "wake"),
            )
            shellView?.syncFromEngine()
            syncOverlayUiFromState(r)
        }
        val sPillLp = WindowManager.LayoutParams(
            (38 * dp).toInt(),
            (34 * dp).toInt(),
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = (48 * dp).toInt()
            y = (200 * dp).toInt()
            alpha = 1.0f
        }
        windowManager.addView(sPill, sPillLp)
        snoozePill = sPill
        snoozePillLp = sPillLp

        // 8. Top-Right Collapsible Diagnostics HUD (`alpha = 1.0f`)
        val hudCtrl = DiagnosticsHudController(this, dp)
        val hudLp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.END
            x = (12 * dp).toInt()
            y = (44 * dp).toInt()
            alpha = 1.0f
        }
        hudCtrl.enableDrag { dx, dy ->
            val gap = (8 * dp).toInt()
            val maxX = (stage.width - hudCtrl.root.width - gap).coerceAtLeast(gap)
            val maxY = (stage.height - hudCtrl.root.height - gap).coerceAtLeast(gap)
            val rtl = hudCtrl.root.layoutDirection == View.LAYOUT_DIRECTION_RTL
            hudLp.x = (hudLp.x + if (rtl) dx else -dx).coerceIn(gap, maxX)
            hudLp.y = (hudLp.y + dy).coerceIn(gap, maxY)
            if (hudCtrl.root.isAttachedToWindow) windowManager.updateViewLayout(hudCtrl.root, hudLp)
        }
        windowManager.addView(hudCtrl.root, hudLp)
        diagnosticsHud = hudCtrl
        diagnosticsHudLp = hudLp

        // 9. L4/L6 `162.dp` Two-Tone Outward-Expanding Wing-Shell + Decoupled L5 Talk Composer
        val builtTray = OverlayTrayBuilder.buildExpandableTray(
            context = this,
            dp = dp,
            rideButton = {
                val meta = stage.companionMetaFor(activeCompanionId)
                val ride = meta?.let { stage.rides.profile(it.str("shell_id")) }
                ride?.button(meta?.str("air_ride").orEmpty())
            },
            onRailTalkClick = {
                val cur = currentCompanionStateMap()
                val unread = cur?.numInt("unread_count") ?: 0
                if (unread > 0) {
                    handleNotificationBubbleAcknowledge()
                } else {
                    val r = NativeEngine.executeRpcMap(
                        engineHandle,
                        "ui.companion_control",
                        mapOf("companion_id" to activeCompanionId, "command" to "open_reply", "open" to true),
                    )
                    syncOverlayUiFromState(r)
                }
            },
            onSetExpandedMode = { mode ->
                val r = NativeEngine.executeRpcMap(
                    engineHandle,
                    "ui.companion_control",
                    mapOf("companion_id" to activeCompanionId, "command" to "set_expanded_mode", "mode" to mode),
                )
                syncOverlayUiFromState(r)
            },
            onToggleBench = { open ->
                if (!open) {
                    NativeEngine.executeRpcMap(
                        engineHandle,
                        "ui.companion_control",
                        mapOf("companion_id" to activeCompanionId, "command" to "set_expanded_mode", "mode" to null),
                    )
                }
            },
            onToggleChat = { open ->
                val cmd = if (open) "open_reply" else "close_chat"
                val r = NativeEngine.executeRpcMap(
                    engineHandle,
                    "ui.companion_control",
                    mapOf("companion_id" to activeCompanionId, "command" to cmd, "open" to open),
                )
                syncOverlayUiFromState(r)
            },
            onCloseTray = {
                val r = NativeEngine.executeRpcMap(
                    engineHandle,
                    "ui.companion_control",
                    mapOf("companion_id" to activeCompanionId, "command" to "close_ui"),
                )
                syncOverlayUiFromState(r)
            },
            onDockCommand = { cmd -> handleDockCommand(cmd) },
            onCycleTheme = { cycleOverlayTheme() },
            onSensoryPort = { port -> handleSensoryPort(port) },
            onSendChat = { msg, input -> sendOverlayChat(msg, input) },
            onSetSizeScale = { scale ->
                NativeEngine.executeRpcMap(
                    engineHandle,
                    "ui.companion_control",
                    mapOf("companion_id" to activeCompanionId, "command" to "set_size", "size_scale" to scale),
                )
                shellView?.syncFromEngine()
                shellView?.let {
                    syncTouchHandlePosition(it.currentSnapshots(), dp)
                    syncSatelliteWindowsPosition(it.currentSnapshots(), dp)
                }
                refreshWorldHud()
            },
            onDropTreat = {
                val kinds = listOf("meat", "coin", "cake")
                val chosen = kinds[treatCycleIdx % kinds.size]
                treatCycleIdx++
                val r = NativeEngine.executeRpcMap(
                    engineHandle,
                    "ui.companion_control",
                    mapOf("companion_id" to activeCompanionId, "command" to "drop_item", "item_type" to chosen),
                )
                shellView?.syncFromEngine()
                syncOverlayUiFromState(r)
            },
            onSignatureMove = {
                ShellShortcuts.signature(engineHandle, activeCompanionId)
                shellView?.syncFromEngine()
                refreshWorldHud()
            },
            onScanScreen = {
                // /vision requests exactly one consent flow when it needs a frame.
                val tw = trayWidgets
                if (tw != null) {
                    sendOverlayChat("/vision", tw.chatInput, scan = true)
                }
            },
            onDraftChanged = { draft ->
                if (engineHandle != 0L) {
                    NativeEngine.executeRpcMap(
                        engineHandle,
                        "ui.companion_control",
                        mapOf("companion_id" to activeCompanionId, "command" to "set_draft", "text" to draft),
                    )
                }
            },
            onClearAttachment = {
                OverlayAttachmentState.clear(engineHandle)
                trayWidgets?.updateAttachmentPreview?.invoke()
            },
            onStopGeneration = {
                turnId++
                pendingChatSnapshot = null
                speechBubble?.hide()
                isAiStreaming = false
                trayWidgets?.updateStreamingState?.invoke(false)
            },
            onUserActivity = { scheduleIdleCollapse() },
            onOutsideTouch = { downTime ->
                // The reply is a sibling window. Reading it is still inside the conversation.
                val owner = activeCompanionId
                mainHandler.post {
                    if (owner == activeCompanionId && speechBubble?.lastTouchDown != downTime) {
                        collapseOverlayWingsFromOutside()
                    }
                }
            },
            mentionCandidatesProvider = {
                val ws = NativeEngine.executeRpcMap(engineHandle, "engine.get_world_state")
                @Suppress("UNCHECKED_CAST")
                val comps = (ws.arr("companions") as? List<Map<String, Any?>>).orEmpty()
                val live = comps.mapNotNull { it.optStr("shell_id")?.takeIf { s -> s.isNotBlank() } }.distinct()
                live.ifEmpty { listOf("ghostshell", "aria", "luffy") }
            },
        )

        // 9A. `trayLayoutParams` — Dedicated constant-`162.dp`-high Wing-Shell window (ALWAYS `FLAG_NOT_FOCUSABLE`)
        val tLp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = (16 * dp).toInt()
            y = (dm.heightPixels * 0.42f).toInt()
            alpha = 1.0f
        }
        windowManager.addView(builtTray.root, tLp)
        builtTray.chatInput.doOnTextChanged { _, _, before, count ->
            if (count > before && builtTray.chatInput.hasFocus()) stage.rewardInteraction(activeCompanionId, "typing")
        }
        trayWidgets = builtTray
        trayLayoutParams = tLp

        // Keep the label outside the touchable tray. A long command name must never
        // change the hit boxes or shift the icons under a resting thumb.
        val hintParams = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
            PixelFormat.TRANSLUCENT,
        ).apply { gravity = Gravity.TOP or Gravity.START }
        hintLp = hintParams
        windowManager.addView(builtTray.hintLabel, hintParams)

        // 9B. `talkComposerLp` — Decoupled L5 Antigravity-Style Talk Composer window
        val composerWidthPx = (dm.widthPixels - (24 * dp).toInt()).coerceIn((220 * dp).toInt(), (424 * dp).toInt())
        val tcLp = WindowManager.LayoutParams(
            composerWidthPx,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = ((dm.widthPixels - composerWidthPx) / 2).coerceAtLeast(8)
            y = (dm.heightPixels * 0.55f).toInt()
            alpha = 1.0f
            softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
        }
        windowManager.addView(builtTray.chatRow, tcLp)
        talkComposerLp = tcLp

        windowsAttached = true
        if (stage.explorer != null) {
            val prefs = FirstWeek.preferences(this)
            val first = prefs.getLong("first_deploy", 0L).takeIf { it > 0 } ?: System.currentTimeMillis().also {
                prefs.edit().putLong("first_deploy", it).apply()
            }
            week = FirstWeek(first, prefs.getLong("seen", -1))
        }
        isActive = true
        activeInstance = this
        stage.syncFromEngine()
        syncTouchHandlePosition(stage.currentSnapshots(), dp)
        syncSatelliteWindowsPosition(stage.currentSnapshots(), dp)
        refreshWorldHud()
    }

    private fun handleNotificationBubbleAcknowledge() {
        val res = NativeEngine.executeRpcMap(
            engineHandle,
            "ui.bubble_click",
            mapOf("companion_id" to activeCompanionId),
        )
        syncOverlayUiFromState(res)
    }

    private fun handleShellHoverEvent(cid: Int, ev: MotionEvent) {
        when (ev.actionMasked) {
            MotionEvent.ACTION_HOVER_ENTER -> {
                activeCompanionId = cid
                if (engineHandle != 0L) {
                    NativeEngine.executeRpcMap(
                        engineHandle,
                        "ui.companion_control",
                        mapOf("companion_id" to cid, "command" to "set_hovered", "hovered" to true),
                    )
                    shellView?.syncFromEngine()
                }
                hoverPill?.onHoverSignal(true, dwellMs = 140L)
            }
            MotionEvent.ACTION_HOVER_EXIT -> {
                if (engineHandle != 0L) {
                    NativeEngine.executeRpcMap(
                        engineHandle,
                        "ui.companion_control",
                        mapOf("companion_id" to cid, "command" to "set_hovered", "hovered" to false),
                    )
                }
                hoverPill?.onHoverSignal(false, dwellMs = 140L)
            }
        }
    }

    private fun currentCompanionStateMap(): Map<String, Any?>? {
        if (engineHandle == 0L) return null
        val ws = NativeEngine.executeRpcMap(engineHandle, "engine.get_world_state")
        @Suppress("UNCHECKED_CAST")
        val comps = (ws.arr("companions") as? List<Map<String, Any?>>).orEmpty()
        return comps.firstOrNull { it.numInt("companion_id") == activeCompanionId } ?: comps.firstOrNull()
    }

    private fun resolveSafePassThroughAlpha(): Float {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val im = getSystemService(Context.INPUT_SERVICE) as? InputManager
            val maxAllowed = runCatching { im?.maximumObscuringOpacityForTouch ?: 0.80f }.getOrDefault(0.80f)
            return min(0.80f, (maxAllowed * 0.98f).coerceIn(0.45f, 0.80f))
        }
        return 1.0f
    }

    internal fun syncTouchHandlePosition(snaps: List<CompanionSnapshot>, dp: Float) {
        if (!windowsAttached) return
        val stage = shellView ?: return
        if (snaps.isEmpty()) {
            // The last shell can also be recalled from Shelldex while the overlay is running.
            if (companionTouchHandles.isNotEmpty()) {
                companionTouchHandles.values.forEach { (view, _) -> runCatching { windowManager.removeView(view) } }
                companionTouchHandles.clear()
                stopSelf()
            }
            return
        }
        val dm = resources.displayMetrics
        val stageWidth = stage.width.takeIf { it > 0 } ?: dm.widthPixels
        val stageHeight = stage.height.takeIf { it > 0 } ?: dm.heightPixels
        val liveIds = snaps.map { it.companionId }.toHashSet()
        val staleIds = companionTouchHandles.keys.filter { it !in liveIds }
        for (staleId in staleIds) {
            companionTouchHandles.remove(staleId)?.let { (v, _) -> runCatching { windowManager.removeView(v) } }
        }
        touchHandleView?.takeIf { hv -> companionTouchHandles.values.none { it.first === hv } }?.let { fallbackHv ->
            runCatching { windowManager.removeView(fallbackHv) }
        }
        for (snap in snaps) {
            val frame = stage.shellFrame(snap)
            val minTouch = (ShellSizing.TOUCH_DP * dp).toInt()
            val handleWidth = kotlin.math.ceil(frame.radius * 2f).toInt().coerceAtLeast(minTouch)
            val handleHeight = kotlin.math.ceil(frame.half * 2f + frame.depth).toInt().coerceAtLeast(minTouch)
            val targetX = (frame.x - handleWidth * .5f).toInt().coerceIn(0, (stageWidth - handleWidth).coerceAtLeast(0))
            val targetY = (frame.centerY + frame.depth * .5f - handleHeight * .5f).toInt()
                .coerceIn(0, (stageHeight - handleHeight).coerceAtLeast(0))
            val existing = companionTouchHandles[snap.companionId]
            if (existing != null) {
                val (hv, lp) = existing
                if (lp.x != targetX || lp.y != targetY || lp.width != handleWidth || lp.height != handleHeight) {
                    lp.width = handleWidth
                    lp.height = handleHeight
                    lp.x = targetX
                    lp.y = targetY
                    runCatching { windowManager.updateViewLayout(hv, lp) }
                }
                (hv as ShellTouchHandle).present(stage, snap, frame, lp)
            } else {
                val cid = snap.companionId
                val lp = WindowManager.LayoutParams(
                    handleWidth,
                    handleHeight,
                    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
                    PixelFormat.TRANSLUCENT,
                ).apply {
                    // Full opacity is confined to the existing touchable handle.
                    // Only effects use the pass-through stage's opacity allowance.
                    alpha = 1f
                    gravity = Gravity.TOP or Gravity.START
                    x = targetX
                    y = targetY
                }
                val hv = ShellTouchHandle(this).apply {
                    setOnHoverListener { _, ev ->
                        handleShellHoverEvent(cid, ev)
                        false
                    }
                    setOnTouchListener { _, ev ->
                        if (ev.actionMasked == MotionEvent.ACTION_DOWN) {
                            week?.interrupt(android.os.SystemClock.uptimeMillis())
                            stage.explorer?.performing = false
                        }
                        val handled = stage.handleCompanionTouch(cid, ev)
                        if (handled && cid in companionTouchHandles) {
                            activeCompanionId = cid
                            if (ev.actionMasked != MotionEvent.ACTION_DOWN) {
                                syncTouchHandlePosition(stage.currentSnapshots(), dp)
                            }
                            companionTouchHandles[cid]?.let {
                                touchHandleView = it.first
                                touchHandleLp = it.second
                            }
                        }
                        handled
                    }
                }
                hv.present(stage, snap, frame, lp)
                windowManager.addView(hv, lp)
                companionTouchHandles[cid] = hv to lp
            }
        }
        if (activeCompanionId !in companionTouchHandles && companionTouchHandles.isNotEmpty()) {
            activeCompanionId = companionTouchHandles.keys.first()
        }
        (companionTouchHandles[activeCompanionId] ?: companionTouchHandles.values.firstOrNull())?.let {
            touchHandleView = it.first
            touchHandleLp = it.second
        }
    }

    internal fun syncSatelliteWindowsPosition(snaps: List<CompanionSnapshot>, dp: Float) {
        if (!windowsAttached || snaps.isEmpty()) return
        val dm = resources.displayMetrics
        val stage = shellView ?: return
        val stageWidth = stage.width.takeIf { it > 0 } ?: dm.widthPixels
        var stageHeight = stage.height.takeIf { it > 0 } ?: dm.heightPixels
        val activeSnap = snaps.firstOrNull { it.companionId == activeCompanionId } ?: snaps.first()
        val (mx, my, mascotHalf) = stage.shellFrame(activeSnap)
        val meta = stage.companionMetaFor(activeSnap.companionId)
        val rawShellId = ((meta?.get("shell_id") as? String) ?: activeSnap.companionId.toString()).trim().lowercase().removeSuffix("_shimeji")
        val spriteTopRatio = if (rawShellId.endsWith("_24fps")) 0.24f else 0.18f
        val headCrownY = (my - mascotHalf * 2.0f + mascotHalf * 2.0f * spriteTopRatio).toInt()
        val marginPx = (8 * dp).toInt()

        val tw = trayWidgets
        val sb = speechBubble
        val hp = hoverPill
        val wingOpen = tw?.root?.visibility == View.VISIBLE
        val msgOpen = sb?.root?.visibility == View.VISIBLE
        val chatOpen = tw?.chatRow?.visibility == View.VISIBLE
        if (chatOpen && tw != null && tw.chatRow.isAttachedToWindow) {
            // Non-focusable windows can extend behind the keyboard. Use the
            // focused editor's visible bottom, without subtracting the IME twice.
            tw.chatRow.getWindowVisibleDisplayFrame(editorBounds)
            stage.getLocationOnScreen(stageOrigin)
            val visible = editorBounds.bottom - stageOrigin[1]
            if (visible > 0) stageHeight = min(stageHeight, visible)
        }

        val expectedDrawerW = when {
            tw?.visionGrid?.visibility == View.VISIBLE -> (TrayMetrics.VISION * dp).toInt()
            tw?.settingsGrid?.visibility == View.VISIBLE -> (TrayMetrics.SETTINGS * dp).toInt()
            else -> 0
        }
        val wingW = (TrayMetrics.SPINE * dp).toInt() + expectedDrawerW
        val wingH = tw?.root?.height?.takeIf { it > 0 } ?: (TrayMetrics.HEIGHT * dp).toInt()
        val msgW = sb?.root?.width?.takeIf { it > 0 } ?: (196 * dp).toInt()
        val msgH = sb?.root?.height?.takeIf { it > 0 } ?: (68 * dp).toInt()
        val chatW = tw?.chatRow?.width?.takeIf { it > 0 } ?: (talkComposerLp?.width ?: (280 * dp).toInt())
        val chatH = tw?.chatRow?.height?.takeIf { it > 0 } ?: (84 * dp).toInt()
        val hoverW = hp?.root?.width?.takeIf { it > 0 } ?: (116 * dp).toInt()
        val hoverH = hp?.root?.height?.takeIf { it > 0 } ?: (24 * dp).toInt()

        if (msgOpen) {
            sb?.alignWithComposer(if (chatOpen) chatW else 0)
            sb?.limitReadingHeight(stageHeight - (116 * dp).toInt() - if (chatOpen) chatH else 0)
        }
        // Reserve the full hit target even when a tiny shell sits on the floor or ceiling.
        val anchorHalf = maxOf(mascotHalf, ShellSizing.TOUCH_DP * dp * .5f).coerceAtMost(stageHeight / 2f)
        val placement = OverlaySatelliteMath.resolveShellChromeLayout(
            mascotX = mx,
            mascotY = (my - mascotHalf + anchorHalf).coerceIn(2 * anchorHalf, stageHeight.toFloat()),
            mascotHalfPx = anchorHalf,
            screenWidthPx = stageWidth,
            screenHeightPx = stageHeight,
            dp = dp,
            wingOpen = wingOpen,
            wingWidthPx = wingW,
            wingHeightPx = wingH,
            messageOpen = msgOpen,
            messageWidthPx = msgW,
            messageHeightPx = msgH,
            chatOpen = chatOpen,
            chatWidthPx = chatW,
            chatHeightPx = chatH,
            hoverWidthPx = hoverW,
            hoverHeightPx = hoverH,
        )

        // Per-shell touch windows are added last and can otherwise intercept the
        // bottom row of a neighbour's tray. Restore the hit area as soon as it clears.
        for (snap in snaps) {
            val (handle, lp) = companionTouchHandles[snap.companionId] ?: continue
            fun overlaps(x: Int, y: Int, w: Int, h: Int) =
                lp.x < x + w && lp.x + lp.width > x && lp.y < y + h && lp.y + lp.height > y
            val behind = !snap.isDragging && (
                (wingOpen && overlaps(placement.wingX, placement.wingY, wingW, wingH)) ||
                (msgOpen && overlaps(placement.messageX, placement.messageY, msgW, msgH)) ||
                (chatOpen && overlaps(placement.talkX, placement.talkY, chatW, chatH)))
            val visibility = if (behind) View.INVISIBLE else View.VISIBLE
            if (handle.visibility != visibility) {
                handle.visibility = visibility
                stage.invalidate()
            }
        }

        // 1. L1a Unread message above the shell
        bubbleBadge?.takeIf { it.visibility == View.VISIBLE }?.let { bv ->
            bv.updateShellSizeDp((mascotHalf * 2f) / dp)
            val lp = bubbleBadgeLp ?: return@let
            val s = bv.notifScale
            val bw = bv.width.takeIf { it > 0 } ?: (48f * dp * s.coerceAtLeast(1f)).toInt()
            val bh = bv.height.takeIf { it > 0 } ?: (48f * dp * s.coerceAtLeast(1f)).toInt()
            val bx = (mx + mascotHalf * 0.25f).toInt().coerceIn(marginPx, (stageWidth - bw - marginPx).coerceAtLeast(marginPx))
            val by = (headCrownY - bh + (2.5f * dp * s).toInt() - (4.5f * dp).toInt()).coerceIn(marginPx, (stageHeight - bh - marginPx).coerceAtLeast(marginPx))
            if (abs(lp.x - bx) >= 3 || abs(lp.y - by) >= 3) {
                lp.x = bx
                lp.y = by
                runCatching { windowManager.updateViewLayout(bv, lp) }
            }
        }

        // 2. Snooze `4.8s` Floating `Zzz` Wave (`38x34.dp` above head crown)
        snoozePill?.takeIf { it.visibility == View.VISIBLE }?.let { sv ->
            val lp = snoozePillLp ?: return@let
            val sw = sv.width.takeIf { it > 0 } ?: (38 * dp).toInt()
            val sh = sv.height.takeIf { it > 0 } ?: (34 * dp).toInt()
            val sxPos = (mx - sw * 0.5f).toInt().coerceIn(marginPx, (stageWidth - sw - marginPx).coerceAtLeast(marginPx))
            val syPos = (headCrownY - sh - (4 * dp).toInt()).coerceIn(marginPx, (stageHeight - sh - marginPx).coerceAtLeast(marginPx))
            if (abs(lp.x - sxPos) >= 3 || abs(lp.y - syPos) >= 3) {
                lp.x = sxPos
                lp.y = syPos
                runCatching { windowManager.updateViewLayout(sv, lp) }
            }
        }

        // 3. L3 Hover Pill / Combined Hover-Notification Pill (`7.dp` above head crown)
        if (hp != null && hp.root.visibility == View.VISIBLE) {
            val lp = hoverPillLp
            if (lp != null && (abs(lp.x - placement.hoverX) >= 3 || abs(lp.y - placement.hoverY) >= 3)) {
                lp.x = placement.hoverX
                lp.y = placement.hoverY
                runCatching { windowManager.updateViewLayout(hp.root, lp) }
            }
        }

        // 4. L2 Speech Modal (`15.dp` above head crown, Variant B split, or `7.dp` above L5 Talk Composer)
        if (sb != null && msgOpen) {
            sb.configurePlacement(
                bubbleLeftPx = placement.messageX,
                bubbleWidthPx = msgW,
                mascotCenterXPx = mx,
                showBeak = placement.showBeak,
                flippedBelow = placement.messageFlippedBelow,
                showReplyPill = placement.showReplyPill,
            )
            val lp = speechBubbleLp
            if (lp != null && (abs(lp.x - placement.messageX) >= 3 || abs(lp.y - placement.messageY) >= 3)) {
                lp.x = placement.messageX
                lp.y = placement.messageY
                runCatching { windowManager.updateViewLayout(sb.root, lp) }
            }
        }

        // 5. L4/L6 `162.dp` Two-Tone Wing-Shell (`left-wing` / `right-wing` reversal)
        if (tw != null && wingOpen) {
            tw.setWingSide(placement.isLeftWing)
            val hint = tw.hintLabel
            val hintParams = hintLp
            if (hintParams != null && hint.visibility == View.VISIBLE) {
                val room = (stageWidth - 2 * marginPx).coerceAtLeast(1)
                hint.measure(View.MeasureSpec.makeMeasureSpec(room, View.MeasureSpec.AT_MOST),
                    View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED))
                val hx = (placement.wingX + (wingW - hint.measuredWidth) / 2)
                    .coerceIn(marginPx, (stageWidth - marginPx - hint.measuredWidth).coerceAtLeast(marginPx))
                val above = placement.wingY - hint.measuredHeight - marginPx
                val hy = if (above >= marginPx) above else placement.wingY + wingH + marginPx
                if (hintParams.x != hx || hintParams.y != hy) {
                    hintParams.x = hx
                    hintParams.y = hy
                    runCatching { windowManager.updateViewLayout(hint, hintParams) }
                }
            }
            val tLp = trayLayoutParams
            if (tLp != null && (abs(tLp.x - placement.wingX) >= 3 || abs(tLp.y - placement.wingY) >= 3)) {
                tLp.x = placement.wingX
                tLp.y = placement.wingY
                runCatching { windowManager.updateViewLayout(tw.root, tLp) }
            }
        }

        // 6. Decoupled L5 Talk Composer (`7.dp` above head crown)
        if (tw != null && chatOpen) {
            val tcLp = talkComposerLp
            if (tcLp != null && (abs(tcLp.x - placement.talkX) >= 3 || abs(tcLp.y - placement.talkY) >= 3)) {
                tcLp.x = placement.talkX
                tcLp.y = placement.talkY
                runCatching { windowManager.updateViewLayout(tw.chatRow, tcLp) }
            }
        }
    }

    // MotionEvent.rawX/Y are display coordinates. Use the actual window location,
    // including system bars, cutouts and rotation, for both feedback and release.
    internal fun closeProximity(view: View, x: Float, y: Float, dp: Float): CloseTargetProximity {
        val dm = resources.displayMetrics
        val laidOut = view.isLaidOut && view.width > 0 && view.height > 0
        if (laidOut) view.getLocationOnScreen(closeLocation)
        val cx = if (laidOut) closeLocation[0] + view.width * .5f else dm.widthPixels * .5f
        val cy = if (laidOut) closeLocation[1] + view.height * .5f else dm.heightPixels - 96f * dp
        return OverlaySatelliteMath.computeCloseTargetProximity(x, y, cx, cy, 48f * dp)
    }

    private fun handleMascotDragMove(rawX: Float, rawY: Float, dp: Float) {
        val ct = closeTargetView ?: return
        if (ct.visibility != View.VISIBLE) {
            ct.resetState()
            ct.visibility = View.VISIBLE
        }
        val prox = closeProximity(ct, rawX, rawY, dp)
        if (ct.updateProximity(prox)) {
            ct.performHapticFeedback(android.view.HapticFeedbackConstants.CLOCK_TICK)
        }
    }

    private fun handleMascotDragEnd(cid: Int, rawX: Float, rawY: Float, isCancelled: Boolean, dp: Float): Boolean {
        val ct = closeTargetView ?: return false
        val wasVisible = ct.visibility == View.VISIBLE
        ct.visibility = View.GONE
        if (!wasVisible || isCancelled) {
            ct.resetState()
            return false
        }
        val prox = closeProximity(ct, rawX, rawY, dp)
        ct.resetState()
        if (!prox.isSnapped || shellView?.companionMetaFor(cid)?.bool("is_pinned") == true) return false

        shellView?.performHapticFeedback(if (Build.VERSION.SDK_INT >= 30)
            android.view.HapticFeedbackConstants.CONFIRM else android.view.HapticFeedbackConstants.VIRTUAL_KEY)
        recallShell(cid)
        return true
    }

    private fun recallShell(cid: Int) {
        if (shellView?.currentSnapshots().orEmpty().size <= 1) {
            stopSelf()
            return
        }
        NativeEngine.executeRpcMap(engineHandle, "engine.despawn_companion", mapOf("companion_id" to cid))
        shellView?.let {
            it.syncFromEngine()
            syncTouchHandlePosition(it.currentSnapshots(), resources.displayMetrics.density.coerceAtLeast(1f))
        }
        refreshWorldHud()
        // Reconcile the open home screen even when the service itself remains active.
        _lineupRevision.value += 1
    }

    private var pendingChatSnapshot: ((Boolean) -> Unit)? = null

    internal fun finishChatSnapshot(captured: Boolean) {
        val complete = pendingChatSnapshot
        pendingChatSnapshot = null
        complete?.invoke(captured)
    }

    private fun localShortcut(text: String, input: EditText): Boolean {
        if (!text.startsWith("/")) return false
        val name = text.drop(1).trim().lowercase()
        val group = name.startsWith("all ")
        val verb = name.removePrefix("all ").trim()
        val cid = activeCompanionId
        if (name in setOf("ride", "fly", "hover", "resume", "land")) {
            if (controlRide(name)) {
                input.setText("")
                ShellShortcuts.control(engineHandle, cid, "set_draft", mapOf("text" to ""))
            }
            return true
        }
        val result = when {
            verb in ShellShortcuts.actions && (group || verb != "cheer") ->
                ShellShortcuts.play(engineHandle, verb, cid, group) > 0
            name == "size" -> { ShellShortcuts.cycleSize(engineHandle, cid); true }
            name == "signature" -> { ShellShortcuts.signature(engineHandle, cid); true }
            name == "theme" -> { cycleOverlayTheme(); true }
            name in setOf("meat", "coin", "cake") -> {
                ShellShortcuts.control(engineHandle, cid, "drop_item", mapOf("item_type" to name))
                true
            }
            name in setOf("pin", "snooze", "wake", "center", "light") -> {
                ShellShortcuts.control(engineHandle, cid, if (name == "light") "toggle_shell_lighting" else name)
                true
            }
            else -> return false // /vision, /cheer, /clear and chat stay on the native TalkBar.
        }
        if (result) input.setText("")
        else android.widget.Toast.makeText(this, "No free shells right now.", android.widget.Toast.LENGTH_SHORT).show()
        shellView?.syncFromEngine()
        refreshWorldHud()
        return true
    }

    private fun sendOverlayChat(msg: String, input: EditText, scan: Boolean = false) {
        if (isAiStreaming || localShortcut(msg, input)) return
        if (ScreenShare.owner != null && ScreenShare.frame == null && !OverlayAttachmentState.hasAttachment() &&
            (!msg.startsWith("/") || msg.substringBefore(" ") == "/vision")) {
            android.widget.Toast.makeText(this, "Waiting for the first screen frame. Try again in a moment.",
                android.widget.Toast.LENGTH_SHORT).show()
            return
        }
        if (!scan && msg.isNotBlank()) shellView?.rewardInteraction(activeCompanionId,
            if (msg.startsWith("/")) "play" else "chat")
        val request = ++turnId
        composerReply = null
        isAiStreaming = true
        trayWidgets?.updateStreamingState?.invoke(true)
        trayWidgets?.collapseTools?.invoke()
        val targetCid = activeCompanionId
        speechBubble?.showThinking(currentCompanionStateMap()?.str("name").orEmpty())
        // A tray scan is independent of the message being composed, including its photo.
        val attachedThumb = if (scan) null else OverlayAttachmentState.thumbnailBitmap
        val attachedImage = if (scan) null else OverlayAttachmentState.base64Jpeg
        if (!scan) {
            input.setText("")
            ShellShortcuts.control(engineHandle, targetCid, "set_draft", mapOf("text" to ""))
        }
        fun failed(reason: String) {
            isAiStreaming = false
            trayWidgets?.updateStreamingState?.invoke(false)
            speechBubble?.hide()
            if (!scan && targetCid == activeCompanionId && input.text.isBlank()) {
                input.setText(msg)
                input.setSelection(msg.length)
            }
            notifyOverlay(reason)
        }
        NativeEngine.executeRpcBg(
            engineHandle,
            "talk_bar.send",
            chatParams(msg, attachedImage, targetCid),
        ) { res ->
            if (!windowsAttached || request != turnId) return@executeRpcBg
            val sCtrl = sensory
            if (res.bool("trigger_vision_capture") && sCtrl != null && !sCtrl.isRecordingClip && pendingChatSnapshot == null) {
                pendingChatSnapshot = done@{ captured ->
                    if (!windowsAttached || request != turnId) return@done
                    if (!captured || targetCid != activeCompanionId) {
                        failed("Screen capture cancelled or unavailable.")
                        return@done
                    }
                    NativeEngine.executeRpcBg(
                        engineHandle,
                        "talk_bar.send",
                        chatParams(msg, sCtrl.takeSnapshot(), targetCid),
                    ) follow@{ followRes ->
                        if (!windowsAttached || request != turnId) return@follow
                        if (followRes.isEmpty()) {
                            failed("Couldn’t send the screenshot. Try again.")
                            return@follow
                        }
                        isAiStreaming = false
                        trayWidgets?.updateStreamingState?.invoke(false)
                        val followReply = SpeechBubbleSanitizer.sanitize(followRes.str("reply"))
                        if (followReply.isBlank() || followRes.bool("is_snoozed")) {
                            failed("No reply. Check the shell and your model settings.")
                            return@follow
                        }
                        composerReply = targetCid to followReply
                        _chatRevision.value++
                        val followAuthor = followRes.str("character_name").ifBlank { "Companion" }
                        if (followReply.isNotBlank() && !followRes.bool("is_snoozed")) {
                            speechBubble?.showOrUpdateSpeech(
                                authorName = followAuthor,
                                speechText = followReply,
                                attachmentThumb = attachedThumb,
                                showReplyPill = trayWidgets?.chatRow?.visibility != View.VISIBLE,
                            )
                        } else {
                            speechBubble?.hide()
                        }
                        if (attachedImage != null && OverlayAttachmentState.base64Jpeg === attachedImage) OverlayAttachmentState.clear(0L)
                        trayWidgets?.updateAttachmentPreview?.invoke()
                        shellView?.syncFromEngine()
                        refreshWorldHud()
                    }
                }
                when {
                    sCtrl.localSandboxCapture || sCtrl.isLiveSharing -> finishChatSnapshot(sCtrl.captureScreenshot()["ok"] != false)
                    sCtrl.hasMediaProjection() -> finishChatSnapshot(false)
                    else -> handleVisionSubpanelCommand("snapshot", 0)
                }
                return@executeRpcBg
            }
            isAiStreaming = false
            trayWidgets?.updateStreamingState?.invoke(false)
            if (res.isEmpty()) {
                failed("Couldn’t send. Try again.")
                return@executeRpcBg
            }
            val responder = res.numInt("companion_id", targetCid)
            if (msg.startsWith("@") && activeCompanionId == targetCid && responder != targetCid &&
                shellView?.currentSnapshots()?.any { it.companionId == responder } == true) {
                ShellShortcuts.control(engineHandle, targetCid, "close_ui")
                activeCompanionId = responder
            }
            val reply = SpeechBubbleSanitizer.sanitize(res.str("reply"))
            if (reply.isEmpty() && res.str("slash_command").isBlank()) {
                failed(if (res.bool("is_snoozed")) "Wake this shell to chat." else "No reply received. Try sending again.")
                return@executeRpcBg
            }
            if (reply.isNotEmpty() && res.str("slash_command").isBlank()) composerReply = responder to reply
            _chatRevision.value++
            val activeAuthor = res.str("character_name").ifBlank { "Companion" }
            val mutedByDndToggle = res.str("slash_command") == "dnd" && res.bool("do_not_disturb")
            if (reply.isNotBlank() && !res.bool("is_snoozed") && !mutedByDndToggle) {
                speechBubble?.showOrUpdateSpeech(
                    authorName = activeAuthor,
                    speechText = reply,
                    attachmentThumb = attachedThumb,
                    showReplyPill = trayWidgets?.chatRow?.visibility != View.VISIBLE,
                )
            } else {
                speechBubble?.hide()
            }
            if (attachedImage != null && OverlayAttachmentState.base64Jpeg === attachedImage) OverlayAttachmentState.clear(0L)
            trayWidgets?.updateAttachmentPreview?.invoke()
            shellView?.syncFromEngine()
            syncOverlayUiFromState(res)
        }
    }

    private fun handleSensoryPort(port: ShellOverlayView.MultimodalPort) {
        when (port) {
            ShellOverlayView.MultimodalPort.MIC_VOICE -> {
                if (sensory?.isMicListening == true) sensory?.stopMicVoice()
                else runCatching {
                    startActivity(Intent(this, OverlayMicrophoneActivity::class.java).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
                    })
                }.onFailure { notifyOverlay("Microphone unavailable") }
            }
            ShellOverlayView.MultimodalPort.PHOTO_FILE_ATTACH -> {
                OverlayImagePickerActivity.launchFromOverlay(this)
            }
            ShellOverlayView.MultimodalPort.SCREENSHOT -> handleVisionSubpanelCommand("snapshot", 0)
            ShellOverlayView.MultimodalPort.SCREEN_RECORDING -> {
                val sens = sensory ?: return
                when {
                    sens.isRecordingClip -> {
                        sens.stopClipCapture()
                        refreshVisionBanner()
                    }
                    sens.localSandboxCapture -> notifyOverlay("Turn off local capture to record a screen clip")
                    sens.hasMediaProjection() -> notifyOverlay("Finish the current capture first")
                    else -> OverlayMediaProjectionActivity.launchFromOverlay(this, OverlayMediaProjectionActivity.MODE_CLIP)
                }
            }
            ShellOverlayView.MultimodalPort.LIVE_SCREENSHARE -> {
                if (ScreenShare.owner != null) {
                    ScreenShare.owner?.stopLiveScreenShare()
                    refreshVisionBanner()
                } else {
                    handleVisionSubpanelCommand("live_start", 0)
                }
            }
        }
    }

    private fun handleVisionSubpanelCommand(cmd: String, hzArg: Int) {
        val sens = sensory ?: return
        if (sens.isRecordingClip || (sens.hasMediaProjection() && !sens.isLiveSharing)) {
            notifyOverlay("Finish the current capture first")
            return
        }
        when (cmd) {
            "snapshot" -> {
                if (ScreenShare.owner != null && pendingChatSnapshot == null) {
                    showScreenshotDraft(ScreenShare.frame)
                } else if (!sens.localSandboxCapture && !sens.hasMediaProjection()) {
                    OverlayMediaProjectionActivity.launchFromOverlay(this, OverlayMediaProjectionActivity.MODE_SNAPSHOT, sens.visionHz)
                } else {
                    if (sens.captureScreenshot()["ok"] == true) onSnapshotReady(sens)
                    else finishChatSnapshot(false)
                    refreshVisionBanner()
                }
            }
            "live_start" -> {
                if (!sens.localSandboxCapture && !sens.hasMediaProjection()) {
                    OverlayMediaProjectionActivity.launchFromOverlay(this, OverlayMediaProjectionActivity.MODE_LIVE, sens.visionHz)
                } else {
                    startForegroundNotification(includeMediaProjection = sens.hasMediaProjection())
                    sens.startLiveScreenShare(sens.visionHz)
                    refreshVisionBanner()
                }
            }
            "stop" -> {
                sens.stopLiveScreenShare()
                refreshVisionBanner()
            }
            "set_hz" -> {
                val cleanHz = hzArg.coerceIn(1, 5)
                sens.visionHz = cleanHz
                NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("vision_hz" to cleanHz))
                if (sens.isLiveSharing) sens.startLiveScreenShare(cleanHz)
                refreshVisionBanner()
            }
            "toggle_sandbox" -> {
                if (sens.isLiveSharing) sens.stopLiveScreenShare()
                sens.localSandboxCapture = !sens.localSandboxCapture
                NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("local_sandbox_capture" to sens.localSandboxCapture))
                refreshVisionBanner()
            }
        }
    }

    private fun refreshVisionBanner() {
        val sens = sensory ?: return
        trayWidgets?.updateVisionStatus?.invoke(ScreenShare.owner != null, sens.isRecordingClip)
    }

    private fun controlRide(request: String): Boolean {
        val stage = shellView ?: return false
        val id = activeCompanionId
        val meta = currentCompanionStateMap() ?: return false
        val ride = stage.rides.profile(meta.str("shell_id")) ?: return false
        val snap = stage.currentSnapshots().firstOrNull { it.companionId == id } ?: return false
        val mode = meta.str("air_ride")
        val next = when (request) {
            "ride" -> if (mode == "fly") "land" else "fly"
            "resume" -> "fly"
            else -> request
        }
        if (meta.bool("is_pinned") || meta.bool("is_snoozed") || snap.isDragging) {
            notifyOverlay("Wake or unpin this shell to fly.")
            return false
        }
        val result = ShellShortcuts.control(engineHandle, id, "ride_$next", stage.rideDimensions(snap, ride))
        if (!result.bool("ok")) {
            notifyOverlay(if (next == "land") "Already on the ground." else "Can’t start this ride right now.")
            return false
        }
        val closed = ShellShortcuts.control(engineHandle, id, "close_ui")
        stage.syncFromEngine()
        syncOverlayUiFromState(closed)
        return true
    }

    private fun handleDockCommand(command: String) {
        when (command) {
            "toggle_stats" -> setTelemetryEnabled(!statsHudVisible)
            "exit_overlay" -> recallShell(activeCompanionId)
            "ride" -> controlRide("ride")
            "toggle_shell_lighting" -> {
                val r = NativeEngine.executeRpcMap(
                    engineHandle,
                    "ui.companion_control",
                    mapOf("companion_id" to activeCompanionId, "command" to "toggle_shell_lighting"),
                )
                shellView?.syncFromEngine()
                syncOverlayUiFromState(r)
            }
            else -> {
                val r = NativeEngine.executeRpcMap(
                    engineHandle,
                    "ui.companion_control",
                    mapOf("companion_id" to activeCompanionId, "command" to command),
                )
                shellView?.syncFromEngine()
                syncOverlayUiFromState(r)
            }
        }
    }

    private fun cycleOverlayTheme() {
        val all = GhostThemeSpec.ALL_THEMES
        val curTheme = NativeEngine.executeRpcMap(engineHandle, "engine.ping").str("theme", com.ghostnshell.engine.DEFAULT_THEME)
        val curSpec = GhostThemeSpec.byName(curTheme)
        val curIdx = all.indexOf(curSpec).coerceAtLeast(0)
        themeIndex = (curIdx + 1) % all.size
        val next = all[themeIndex]
        NativeEngine.executeRpcMap(engineHandle, "theme.set", mapOf("theme" to next.name))
        com.ghostnshell.ui.GhostThemeBus.notifyThemeChanged(next.name)
        refreshWorldHud()
    }

    private fun collapseOverlayWingsFromOutside() {
        if (!windowsAttached || engineHandle == 0L) return
        val tw = trayWidgets ?: return
        val hadWing = tw.root.visibility == View.VISIBLE
        val hadChat = tw.chatRow.visibility == View.VISIBLE
        if (!hadWing && !hadChat) return
        if (hadWing) {
            val r = NativeEngine.executeRpcMap(
                engineHandle,
                "ui.companion_control",
                mapOf("companion_id" to activeCompanionId, "command" to "close_ui"),
            )
            syncOverlayUiFromState(r)
        } else if (hadChat) {
            val r = NativeEngine.executeRpcMap(
                engineHandle,
                "ui.companion_control",
                mapOf("companion_id" to activeCompanionId, "command" to "close_chat"),
            )
            syncOverlayUiFromState(r)
        }
    }

    private fun scheduleIdleCollapse() {
        mainHandler.removeCallbacks(idleCollapseRunnable)
        val tw = trayWidgets ?: return
        if (tw.root.visibility == View.VISIBLE) {
            mainHandler.postDelayed(idleCollapseRunnable, 20_000L)
        }
    }

    private fun syncOverlayUiFromState(res: Map<String, Any?>) {
        val expMode = res.optStr("expanded_mode")
        trayWidgets?.setExpandedModeUi?.invoke(expMode)
        res.optStr("draft_text")?.let { trayWidgets?.syncDraftInput?.invoke(it) }
        updateTrayVisibility(
            buttonBarOpen = res.bool("button_tray_open"),
            chatOpen = res.bool("chat_open"),
            benchOpen = res.bool("expanded_panel_open"),
        )
        refreshWorldHud()
    }

    internal fun updateTrayVisibility(buttonBarOpen: Boolean, chatOpen: Boolean, benchOpen: Boolean) {
        val widgets = trayWidgets ?: return
        val wasChatOpen = widgets.chatRow.visibility == View.VISIBLE

        // `widgets.root` is strictly the L4/L6 `162.dp` Wing-Shell; `widgets.chatRow` is the decoupled L5 Composer!
        val revealing = buttonBarOpen && widgets.root.visibility != View.VISIBLE
        widgets.root.visibility = if (buttonBarOpen) View.VISIBLE else View.GONE
        if (revealing) widgets.root.revealConversation(resources.displayMetrics.density)
        widgets.buttonBarContainer.visibility = if (buttonBarOpen) View.VISIBLE else View.GONE
        widgets.benchScroll.visibility = if (buttonBarOpen && benchOpen) View.VISIBLE else View.GONE
        widgets.chatRow.visibility = if (chatOpen) View.VISIBLE else View.GONE
        if (chatOpen && !wasChatOpen) widgets.chatRow.revealConversation(resources.displayMetrics.density)

        // Wing-Shell (`trayLayoutParams`) ALWAYS keeps `FLAG_NOT_FOCUSABLE`
        trayLayoutParams?.let { tLp ->
            val wingFlags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH
            if (tLp.flags != wingFlags && windowsAttached) {
                tLp.flags = wingFlags
                runCatching { windowManager.updateViewLayout(widgets.root, tLp) }
            }
        }

        // Decoupled L5 Talk Composer (`talkComposerLp`) drops `FLAG_NOT_FOCUSABLE` ONLY when `chatOpen`
        talkComposerLp?.let { tcLp ->
            val desiredComposerFlags = if (chatOpen) {
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH
            } else {
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                    WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH
            }
            tcLp.softInputMode = if (chatOpen) {
                WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE or WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE
            } else {
                WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
            }
            if (tcLp.flags != desiredComposerFlags && windowsAttached) {
                tcLp.flags = desiredComposerFlags
                runCatching { windowManager.updateViewLayout(widgets.chatRow, tcLp) }
            }
        }

        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
        if (chatOpen && !wasChatOpen) {
            widgets.updateAttachmentPreview()
            widgets.chatInput.requestFocus()
            // Wait for the separate overlay window to acquire IME focus after its flags change.
            widgets.chatInput.postDelayed({
                if (widgets.chatRow.isShown && widgets.chatInput.hasFocus()) {
                    runCatching { imm?.showSoftInput(widgets.chatInput, InputMethodManager.SHOW_IMPLICIT) }
                }
            }, 160L)
        } else if (!chatOpen && wasChatOpen) {
            widgets.collapseTools()
            widgets.chatInput.clearFocus()
            runCatching { imm?.hideSoftInputFromWindow(widgets.chatInput.windowToken, 0) }
        }

        if (buttonBarOpen || chatOpen) {
            if (buttonBarOpen) scheduleIdleCollapse() else mainHandler.removeCallbacks(idleCollapseRunnable)
            val dp = resources.displayMetrics.density.coerceAtLeast(1f)
            shellView?.let { syncSatelliteWindowsPosition(it.currentSnapshots(), dp) }
        } else {
            mainHandler.removeCallbacks(idleCollapseRunnable)
        }
    }

    private fun onSnapshotReady(controller: AndroidSensoryController) {
        // Only an explicit /vision request sends immediately. Snap always opens a reviewable draft.
        if (pendingChatSnapshot != null) finishChatSnapshot(true)
        else showScreenshotDraft(controller.takeSnapshot())
    }

    private fun showScreenshotDraft(jpeg: String?) {
        val preview = jpeg?.let { com.ghostnshell.ui.decodeBase64ThumbSafe(it) }
        if (preview == null) {
            android.widget.Toast.makeText(this, "No frame yet. Try another snapshot.", android.widget.Toast.LENGTH_SHORT).show()
            return
        }
        OverlayAttachmentState.thumbnailBitmap = preview
        OverlayAttachmentState.filename = "Screenshot"
        OverlayAttachmentState.base64Jpeg = jpeg
        onOverlayAttachmentReady()
    }

    internal fun onOverlayAttachmentReady() {
        mainHandler.post {
            if (!windowsAttached || engineHandle == 0L) return@post
            val r = NativeEngine.executeRpcMap(
                engineHandle,
                "ui.companion_control",
                mapOf("companion_id" to activeCompanionId, "command" to "open_reply", "open" to true),
            )
            trayWidgets?.updateAttachmentPreview?.invoke()
            syncOverlayUiFromState(r)
        }
    }

    internal fun onMicrophoneGranted() {
        val sens = sensory ?: return
        if (sens.isMicListening) return
        if (!startForegroundNotification(sens.hasMediaProjection(), includeMicrophone = true)) return
        dictationTarget = activeCompanionId.takeIf { trayWidgets?.chatRow?.visibility == View.VISIBLE }
        sens.toggleMicVoice(onTranscript = { refreshWorldHud() })
    }

    internal fun onMediaProjectionGranted(resultCode: Int, data: Intent, mode: String, hz: Int) {
        val sens = sensory ?: return
        if (sens.hasMediaProjection() || sens.localSandboxCapture ||
            !startForegroundNotification(includeMediaProjection = true)) {
            finishChatSnapshot(false)
            return
        }
        if (!sens.bindMediaProjection(resultCode, data, waitForPicker = mode != OverlayMediaProjectionActivity.MODE_CLIP)) {
            startForegroundNotification(includeMediaProjection = false)
            finishChatSnapshot(false)
            notifyOverlay("Screen capture could not start")
            return
        }
        sens.visionHz = hz.coerceIn(1, 5)
        when (mode) {
            OverlayMediaProjectionActivity.MODE_LIVE -> sens.startLiveScreenShare(sens.visionHz)
            OverlayMediaProjectionActivity.MODE_CLIP -> {
                if (sens.toggleClipCapture()) notifyOverlay("Recording clip…")
            }
            else -> {
                // Leave the selected app visible while Android dismisses its picker.
                if (trayWidgets?.root?.visibility == View.VISIBLE) idleCollapseRunnable.run()
                sens.captureSingleFrame { onSnapshotReady(sens) }
            }
        }
        refreshVisionBanner()
    }

    // Reuse the HUD's snapshots. No alarm, background worker, model call or automatic capture.
    private fun updateFirstWeek(crew: List<Map<String, Any?>>, dnd: Boolean) {
        val director = week ?: return
        val view = shellView ?: return
        val explorer = view.explorer ?: return
        val now = android.os.SystemClock.uptimeMillis()
        if (now < nextMomentCheck) return
        nextMomentCheck = now + if (director.playing) 180 else 500
        val wall = System.currentTimeMillis()
        if (director.waiting(wall, now)) return
        val prefs = FirstWeek.preferences(this)
        val quiet = dnd || !prefs.getBoolean("enabled", true) || (crew.size > 1 && prefs.getString("encounters", "Natural") == "Off") || isAiStreaming ||
            sensory?.isMicListening == true || sensory?.hasMediaProjection() == true ||
            ScreenShare.owner != null || !com.ghostnshell.mobile.shellMotionEnabled() ||
            getSystemService(android.app.KeyguardManager::class.java)?.isKeyguardLocked == true ||
            getSystemService(android.os.PowerManager::class.java)?.isInteractive != true ||
            (Build.VERSION.SDK_INT >= 30 && view.rootWindowInsets?.isVisible(android.view.WindowInsets.Type.ime()) == true) ||
            crew.any { FirstWeek.busy(it) }
        val available = if (quiet) emptyList() else crew.filter { FirstWeek.available(it) }.map { it.numInt("companion_id") }
        director.update(wall, now, activeCompanionId, available, quiet,
            play = { actor, beat, line ->
                NativeEngine.executeRpcMap(engineHandle, "ui.companion_control", mapOf(
                    "companion_id" to actor, "command" to "phone_moment", "action" to beat.action,
                    "duration_secs" to beat.ms / 1000.0, "line" to line,
                )).bool("ok")
            },
            started = { prefs.edit().putLong("seen", it).apply() },
            climb = { explorer.inviteClimb(it, now) },
        )
        explorer.performing = director.playing
    }

    private fun observeShare(cur: Map<String, Any?>?, quiet: Boolean) {
        val view = shellView ?: return
        val approval = ScreenShare.approval ?: run { view.explorer?.hint = null; return }
        if (cur == null || quiet || approval.busy || approval.frameNumber == ScreenShare.number) return
        val now = android.os.SystemClock.uptimeMillis()
        if (now < approval.next || !FirstWeek.available(cur) || isAiStreaming ||
            getSystemService(android.app.KeyguardManager::class.java)?.isKeyguardLocked != false ||
            getSystemService(android.os.PowerManager::class.java)?.isInteractive != true ||
            (Build.VERSION.SDK_INT >= 30 && view.rootWindowInsets?.isVisible(android.view.WindowInsets.Type.ime()) == true)) return
        val jpeg = ScreenShare.frame ?: return
        val id = cur.numInt("companion_id")
        val shell = cur.str("shell_id")
        val handle = engineHandle
        approval.next = now + 180000
        approval.busy = true
        approval.frameNumber = ScreenShare.number
        NativeEngine.executeRpcBg(handle, "ai.body_observation", mapOf("provider" to approval.provider,
            "companion_id" to id, "shell_id" to shell, "image" to jpeg)) { result ->
            approval.busy = false
            if (!result.bool("ok") || handle != engineHandle || shellView !== view ||
                approval !== ScreenShare.approval || activeCompanionId != id || isAiStreaming ||
                android.os.SystemClock.uptimeMillis() - now > 20000 ||
                (Build.VERSION.SDK_INT >= 30 && view.rootWindowInsets?.isVisible(android.view.WindowInsets.Type.ime()) == true)) return@executeRpcBg
            val updated = view.companionMetaFor(id) ?: return@executeRpcBg
            if (updated.str("shell_id") != shell || updated.bool("quiet") || FirstWeek.busy(updated)) return@executeRpcBg
            view.explorer?.hint = Triple(id, result.str("bias"), now + 60000)
            val line = result.str("line")
            if (line.isNotBlank() && line != approval.lastLine && now >= approval.nextLine) {
                approval.lastLine = line
                approval.nextLine = now + 300000
                NativeEngine.executeRpcMap(handle, "ui.companion_control", mapOf(
                    "companion_id" to id, "command" to "visual_comment", "line" to line))
            }
        }
    }

    internal fun refreshWorldHud() {
        if (engineHandle == 0L) return
        val ws = NativeEngine.executeRpcMap(engineHandle, "engine.get_world_state")
        val themeName = ws.optStr("theme")
        val hoverEnabled = ws.bool("hover_modal_enabled", true)
        val doNotDisturb = ws.bool("do_not_disturb", false)

        @Suppress("UNCHECKED_CAST")
        val comps = (ws.arr("companions") as? List<Map<String, Any?>>).orEmpty()
        val cur = comps.firstOrNull { it.numInt("companion_id") == activeCompanionId } ?: comps.firstOrNull()

        updateFirstWeek(comps, doNotDisturb)
        observeShare(cur, doNotDisturb)
        val isSnoozed = cur?.bool("is_snoozed") == true
        val snoozeZzzVis = cur?.bool("snooze_zzz_visible") == true
        val snoozeZzzRemMs = cur?.numDouble("snooze_zzz_remaining_ms", 0.0)?.toLong() ?: 0L
        val isPinned = cur?.bool("is_pinned") == true
        val lightingEnabled = cur?.bool("lighting_enabled", true) ?: true
        val buttonTrayOpen = cur?.bool("button_tray_open") == true
        val expandedPanelOpen = cur?.bool("expanded_panel_open") == true
        val expandedMode = cur?.optStr("expanded_mode")
        val chatOpen = cur?.bool("chat_open") == true
        val msgModalOpen = cur?.bool("message_modal_open") == true
        val draftText = cur?.str("draft_text").orEmpty()
        val hideChatBubble = cur?.bool("chat_bubble_hidden") == true
        val unread = if (doNotDisturb || hideChatBubble) 0 else (cur?.numInt("unread_count") ?: 0)
        val bubbleVis = !doNotDisturb && !hideChatBubble && (cur?.bool("bubble_visible") == true)
        val shellId = cur?.str("shell_id") ?: "ghostshell"
        val charName = cur?.optStr("name")?.takeIf { it.isNotBlank() }
            ?: shellId.replace('_', ' ').replaceFirstChar { it.uppercase() }
        val sizeScale = cur?.numDouble("size_scale", ShellSizing.DEFAULT.toDouble())?.toFloat() ?: ShellSizing.DEFAULT

        // 1. Snooze `4.8s` Floating `Zzz` Wave (`View.GONE` after `4.8s`!)
        snoozePill?.updateSnoozeWave(isSnoozed && snoozeZzzVis, snoozeZzzRemMs)

        // 2. Sync Wing-Shell & Talk Composer chrome states
        trayWidgets?.let { tw ->
            val recipient = charName.substringBefore(" (")
            val hint = when {
                sensory?.isMicCapturing == true -> "Listening…"
                recipient.length <= 11 && resources.configuration.screenWidthDp >= 350 -> "Message $recipient"
                else -> "Message"
            }
            if (tw.chatInput.contentDescription != "Message $recipient") tw.chatInput.contentDescription = "Message $recipient"
            if (tw.chatInput.hint != hint) tw.chatInput.hint = hint
            tw.setExpandedModeUi(expandedMode)
            tw.updateSizeReadout(sizeScale)
            tw.syncDraftInput(draftText)
            tw.updateTalkUnreadBadge(if (buttonTrayOpen && !chatOpen && !isSnoozed) unread else 0)
            tw.updateCompanionToggleStates(
                isPinned,
                lightingEnabled,
                ScreenShare.owner != null,
                sensory?.isMicCapturing == true,
                themeName,
            )
            if ((tw.root.visibility == View.VISIBLE) != buttonTrayOpen ||
                (tw.chatRow.visibility == View.VISIBLE) != chatOpen
            ) {
                updateTrayVisibility(
                    buttonBarOpen = buttonTrayOpen,
                    chatOpen = chatOpen,
                    benchOpen = expandedPanelOpen,
                )
            }
        }

        // 3. L2 Speech Modal (`OverlaySpeechBubbleController`) + TTL Pause
        speechBubble?.applyTheme(themeName)
        speechBubble?.setTtlPaused(buttonTrayOpen || expandedPanelOpen || chatOpen || isAiStreaming)
        // A direct reply belongs to this conversation, independently of
        // ambient speech, unread badges or a subsequent world-state refresh.
        if (!chatOpen || isSnoozed || composerReply?.first != activeCompanionId) composerReply = null
        val speech = composerReply?.second ?: SpeechBubbleSanitizer.sanitize(cur?.optStr("speech"))
        val showSpeechModal = !isSnoozed && speech.isNotEmpty() &&
            (composerReply != null || msgModalOpen || (!bubbleVis && !hideChatBubble))
        if (!showSpeechModal || isAiStreaming) {
            if (!isAiStreaming) speechBubble?.hide()
        } else {
            speechBubble?.showOrUpdateSpeech(
                authorName = charName,
                speechText = speech,
                showReplyPill = !chatOpen,
            )
        }

        // 4. L3 Hover Pill + Unified Combined Hover-Notification Pill
        val suppressHover = isSnoozed || buttonTrayOpen || expandedPanelOpen || chatOpen || (speechBubble?.root?.visibility == View.VISIBLE)
        hoverPill?.updateState(
            companionName = charName,
            isPinned = isPinned,
            unreadCount = unread,
            hoverEnabled = hoverEnabled,
            suppressed = suppressHover,
            themeName = themeName,
        )

        // 5. L1a Standalone Filled Notification Bubble (hidden when Combined Hover Pill or Tray is open!)
        val combinedHoverShowing = hoverPill?.isShowingCombinedUnread() == true
        val showStandaloneNotif = !isSnoozed && bubbleVis && unread > 0 &&
            !buttonTrayOpen && !expandedPanelOpen && !chatOpen && !combinedHoverShowing
        bubbleBadge?.updateUnread(unread, showStandaloneNotif, themeName)

        val dp = resources.displayMetrics.density.coerceAtLeast(1f)
        shellView?.let { syncSatelliteWindowsPosition(it.currentSnapshots(), dp) }

        diagnosticsHud?.root?.visibility = if (statsHudVisible) View.VISIBLE else View.GONE
        if (statsHudVisible) {
            val px = cur?.numDouble("x")?.toInt() ?: 0
            val py = cur?.numDouble("y")?.toInt() ?: 0
            val act = locomotionPose(cur?.str("action").orEmpty(), cur?.numInt("locomotion_state") ?: 0)
            val hz = ws.numInt("physics_hz", ws.obj("performance_mode")?.numInt("physics_hz") ?: 0)
            diagnosticsHud?.applyTheme(themeName)
            diagnosticsHud?.updateMetrics(px, py, act, hz, comps.size, shellView?.measuredFps ?: 0, charName.substringBefore(" ("))
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        if (!windowsAttached || engineHandle == 0L) return
        val dm = resources.displayMetrics
        val dp = dm.density.coerceAtLeast(1f)
        val newW = dm.widthPixels.coerceAtLeast(320)
        val newH = dm.heightPixels.coerceAtLeast(480)
        NativeEngine.executeRpcMap(
            engineHandle,
            "engine.resize",
            mapOf("width" to newW, "height" to newH),
        )
        talkComposerLp?.let { tcLp ->
            tcLp.width = (dm.widthPixels - (24 * dp).toInt()).coerceIn((220 * dp).toInt(), (424 * dp).toInt())
            trayWidgets?.chatRow?.let { cr -> runCatching { windowManager.updateViewLayout(cr, tcLp) } }
        }
        shellView?.syncFromEngine()
        shellView?.let {
            syncTouchHandlePosition(it.currentSnapshots(), dp)
            syncSatelliteWindowsPosition(it.currentSnapshots(), dp)
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_ATTACHMENT_READY -> onOverlayAttachmentReady()
        }
        return START_STICKY
    }

    override fun onDestroy() {
        isActive = false
        if (activeInstance === this) activeInstance = null
        mainHandler.removeCallbacksAndMessages(null)
        pendingChatSnapshot = null
        sensory?.release()
        if (windowsAttached) {
            shellView?.currentSnapshots()?.forEach { snap ->
                if (!shellView?.companionMetaFor(snap.companionId)?.str("air_ride").isNullOrBlank()) {
                    ShellShortcuts.control(engineHandle, snap.companionId, "ride_land")
                }
            }
            runCatching { shellView?.let { windowManager.removeView(it) } }
            for ((hv, _) in companionTouchHandles.values) {
                runCatching { windowManager.removeView(hv) }
            }
            touchHandleView?.takeIf { hv -> companionTouchHandles.values.none { it.first === hv } }?.let { fallbackHv ->
                runCatching { windowManager.removeView(fallbackHv) }
            }
            companionTouchHandles.clear()
            runCatching { closeTargetView?.let { windowManager.removeView(it) } }
            runCatching { speechBubble?.root?.let { windowManager.removeView(it) } }
            runCatching { hoverPill?.root?.let { windowManager.removeView(it) } }
            runCatching { bubbleBadge?.let { windowManager.removeView(it) } }
            runCatching { snoozePill?.let { windowManager.removeView(it) } }
            runCatching { diagnosticsHud?.root?.let { windowManager.removeView(it) } }
            runCatching { trayWidgets?.root?.let { windowManager.removeView(it) } }
            runCatching { trayWidgets?.hintLabel?.let { windowManager.removeView(it) } }
            runCatching { trayWidgets?.chatRow?.let { windowManager.removeView(it) } }
        }
        windowsAttached = false
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun startForegroundNotification(
        includeMediaProjection: Boolean,
        includeMicrophone: Boolean = sensory?.isMicListening == true,
    ): Boolean = try {
        val channelId = "ghostnshell_overlay_v2"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = checkNotNull(getSystemService(NotificationManager::class.java))
            nm.createNotificationChannel(NotificationChannel(channelId, "GhostNShell 2.0 Overlay", NotificationManager.IMPORTANCE_LOW))
            val notif = Notification.Builder(this, channelId)
                .setContentTitle("GhostNShell 2.0 Active")
                .setContentText(when {
                    includeMediaProjection && includeMicrophone -> "Sharing screen and listening"
                    includeMediaProjection -> "Sharing screen"
                    includeMicrophone -> "Listening for voice input"
                    else -> "Floating companions & Living Light active"
                })
                .setSmallIcon(android.R.drawable.sym_def_app_icon)
                .build()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                var types = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                } else 0
                if (includeMediaProjection) types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
                if (includeMicrophone && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
                }
                startForeground(2001, notif, types)
            } else {
                startForeground(2001, notif)
            }
        }
        true
    } catch (e: SecurityException) {
        notifyOverlay("Access unavailable. Try again from GhostShell.")
        false
    }

    companion object {
        const val ACTION_ATTACHMENT_READY = "com.ghostnshell.overlay.ACTION_ATTACHMENT_READY"
        const val EXTRA_PICK_ATTACHMENT = "com.ghostnshell.overlay.PICK_ATTACHMENT"

        // Local diagnostics are opt-in for this process, independent of the engine's bounding boxes.
        private val _telemetryEnabled = MutableStateFlow(false)
        internal val telemetryEnabled: StateFlow<Boolean> get() = _telemetryEnabled
        internal fun setTelemetryEnabled(enabled: Boolean) {
            _telemetryEnabled.value = enabled
            activeInstance?.refreshWorldHud()
        }

        private val _chatRevision = MutableStateFlow(0L)
        internal val chatRevision: StateFlow<Long> get() = _chatRevision
        private val _lineupRevision = MutableStateFlow(0L)
        internal val lineupRevision: StateFlow<Long> get() = _lineupRevision
        private val _activeFlow = MutableStateFlow(false)
        val activeFlow: StateFlow<Boolean> get() = _activeFlow

        var isActive: Boolean
            get() = _activeFlow.value
            set(value) {
                _activeFlow.value = value
            }

        @Volatile
        internal var activeInstance: GhostOverlayService? = null

        fun computeSnoozeDurationSeconds(k: Int): Double =
            min(300.0, 5.0 * 2.0.pow(k.coerceAtLeast(0).toDouble()))
    }
}
