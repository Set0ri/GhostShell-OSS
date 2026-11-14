package com.ghostnshell.overlay

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.content.res.Configuration
import android.graphics.PixelFormat
import android.hardware.input.InputManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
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

/**
 * Decoupled Mascot-Anchored 2.0 Satellite Overlay Service (`GhostOverlayService.kt`).
 *
 * Implements the Canonical Shell UI Rig 2.0 Architecture:
 * - Full-screen pass-through `ShellOverlayView` (`120.dp` base cell, `50%` = `60.dp` default)
 * - Per-companion scaled touch handles `(120 * dp * sizeScale).coerceAtLeast(48 * dp)` with 1-click wake & `140ms` hover dwell
 * - `L1a` Standalone sculpted filled vector notification bubble (`OverlayNotificationBubbleView`, `28x27.dp`)
 * - `L3` Minimal Hover Pill + Unified Combined Hover-Notification Pill (`OverlayHoverPillController`, `hoverModalEnabled`)
 * - `L2` Minimal Companion Chat Message Modal (`OverlaySpeechBubbleController`) with inside `x` close (`close_message`),
 *   3-dot thinking indicator, dynamic beak, bottom-right `↩` Reply pill (`open_reply`), and paused TTL
 * - `L4/L6` Constant-`126.dp`-high two-tone outward-expanding 3-Button Wing (`Talk`, `Vision`, 8-tooth `Settings` spine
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
    private var statsHudVisible: Boolean = false
    private var isAiStreaming: Boolean = false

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
        startForegroundNotification(includeMediaProjection = false)
        if (!Settings.canDrawOverlays(this)) {
            isActive = false
            activeInstance = null
            startActivity(Intent(this, PermissionRequestActivity::class.java).apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) })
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
                if (tw != null && tw.chatRow.visibility == View.VISIBLE) {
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
            onLiveStreamStopped = {
                startForegroundNotification(includeMediaProjection = false)
                refreshVisionBanner()
            }
            onSpokenChatReply = { res ->
                if (windowsAttached) {
                    val reply = res.str("reply")
                    if (reply.isNotBlank()) {
                        trayWidgets?.chatReplyView?.text = reply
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
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                alpha = resolveSafePassThroughAlpha()
            }
        }
        windowManager.addView(stage, stageLp)
        shellView = stage

        // 2. Initial Active Companion Touch Handle (`60dp` at default `0.50f` scale)
        val handleSizePx = (60 * dp).toInt().coerceAtLeast((48 * dp).toInt())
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
                val r = NativeEngine.executeRpcMap(
                    engineHandle,
                    "ui.companion_control",
                    mapOf("companion_id" to activeCompanionId, "command" to "close_message"),
                )
                syncOverlayUiFromState(r)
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
        windowManager.addView(hudCtrl.root, hudLp)
        diagnosticsHud = hudCtrl
        diagnosticsHudLp = hudLp

        // 9. L4/L6 `126.dp` Two-Tone Outward-Expanding Wing-Shell + Decoupled L5 Talk Composer
        val builtTray = OverlayTrayBuilder.buildExpandableTray(
            context = this,
            dp = dp,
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
            onSendChat = { msg, replyTv, input ->
                sendOverlayChat(msg, replyTv, input)
            },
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
                val r = NativeEngine.executeRpcMap(
                    engineHandle,
                    "ui.companion_control",
                    mapOf("companion_id" to activeCompanionId, "command" to "signature"),
                )
                shellView?.syncFromEngine()
                syncOverlayUiFromState(r)
            },
            onScanScreen = {
                handleVisionSubpanelCommand("snapshot", 0)
                val tw = trayWidgets
                if (tw != null) {
                    sendOverlayChat("/vision", tw.chatReplyView, tw.chatInput)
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
                isAiStreaming = false
                trayWidgets?.updateStreamingState?.invoke(false)
            },
            onUserActivity = { scheduleIdleCollapse() },
            onOutsideTouch = { collapseOverlayWingsFromOutside() },
            mentionCandidatesProvider = {
                val ws = NativeEngine.executeRpcMap(engineHandle, "engine.get_world_state")
                @Suppress("UNCHECKED_CAST")
                val comps = (ws.arr("companions") as? List<Map<String, Any?>>).orEmpty()
                val live = comps.mapNotNull { it.optStr("shell_id")?.takeIf { s -> s.isNotBlank() } }.distinct()
                live.ifEmpty { listOf("ghostshell", "aria", "luffy") }
            },
        )

        // 9A. `trayLayoutParams` — Dedicated constant-`126.dp`-high Wing-Shell window (ALWAYS `FLAG_NOT_FOCUSABLE`)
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
        trayWidgets = builtTray
        trayLayoutParams = tLp

        // 9B. `talkComposerLp` — Decoupled L5 Antigravity-Style Talk Composer window
        val composerWidthPx = (dm.widthPixels - (24 * dp).toInt()).coerceIn((220 * dp).toInt(), (312 * dp).toInt())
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
        if (snaps.isEmpty()) return
        val dm = resources.displayMetrics
        val liveIds = snaps.map { it.companionId }.toHashSet()
        val staleIds = companionTouchHandles.keys.filter { it !in liveIds }
        for (staleId in staleIds) {
            companionTouchHandles.remove(staleId)?.let { (v, _) -> runCatching { windowManager.removeView(v) } }
        }
        touchHandleView?.takeIf { hv -> companionTouchHandles.values.none { it.first === hv } }?.let { fallbackHv ->
            runCatching { windowManager.removeView(fallbackHv) }
        }
        for (snap in snaps) {
            val sx = if (snap.screenWidth > 0) dm.widthPixels.toFloat() / snap.screenWidth.toFloat() else 1f
            val sy = if (snap.screenHeight > 0) dm.heightPixels.toFloat() / snap.screenHeight.toFloat() else 1f
            val meta = stage.companionMetaFor(snap.companionId)
            val sScale = ((meta?.get("size_scale") as? Number)?.toFloat() ?: abs(snap.scaleY)).coerceIn(0.01f, 2.50f)
            // Base cell = `120.dp` -> `60.dp` at default `0.50f` (`100%`), minimum `48.dp` accessible touch target
            val handleSizePx = (120f * dp * sScale).toInt().coerceIn((48 * dp).toInt(), (260 * dp).toInt())
            val halfHandle = handleSizePx * 0.5f
            val targetX = (snap.x * sx - halfHandle).toInt().coerceIn(0, (dm.widthPixels - handleSizePx).coerceAtLeast(0))
            val targetY = (snap.y * sy - handleSizePx * 0.92f).toInt().coerceIn(0, (dm.heightPixels - handleSizePx).coerceAtLeast(0))
            val existing = companionTouchHandles[snap.companionId]
            if (existing != null) {
                val (hv, lp) = existing
                if (abs(lp.x - targetX) >= 3 || abs(lp.y - targetY) >= 3 || lp.width != handleSizePx) {
                    lp.width = handleSizePx
                    lp.height = handleSizePx
                    lp.x = targetX
                    lp.y = targetY
                    runCatching { windowManager.updateViewLayout(hv, lp) }
                }
            } else {
                val cid = snap.companionId
                val lp = WindowManager.LayoutParams(
                    handleSizePx,
                    handleSizePx,
                    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
                    PixelFormat.TRANSLUCENT,
                ).apply {
                    gravity = Gravity.TOP or Gravity.START
                    x = targetX
                    y = targetY
                }
                val hv = View(this).apply {
                    setOnHoverListener { _, ev ->
                        handleShellHoverEvent(cid, ev)
                        false
                    }
                    setOnTouchListener { _, ev ->
                        val handled = stage.handleCompanionTouch(cid, ev)
                        if (handled) {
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
        val activeSnap = snaps.firstOrNull { it.companionId == activeCompanionId } ?: snaps.first()
        val sx = if (activeSnap.screenWidth > 0) dm.widthPixels.toFloat() / activeSnap.screenWidth.toFloat() else 1f
        val sy = if (activeSnap.screenHeight > 0) dm.heightPixels.toFloat() / activeSnap.screenHeight.toFloat() else 1f
        val mx = activeSnap.x * sx
        val my = activeSnap.y * sy
        val meta = stage.companionMetaFor(activeSnap.companionId)
        val sScale = ((meta?.get("size_scale") as? Number)?.toFloat() ?: abs(activeSnap.scaleY)).coerceIn(0.15f, 2.50f)
        val mascotHalf = 60f * dp * sScale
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

        val expectedDrawerW = when {
            tw?.visionGrid?.visibility == View.VISIBLE -> (132 * dp).toInt()
            tw?.settingsGrid?.visibility == View.VISIBLE -> (172 * dp).toInt()
            else -> 0
        }
        val wingW = tw?.root?.width?.takeIf { it > 0 } ?: ((46 * dp).toInt() + expectedDrawerW)
        val wingH = tw?.root?.height?.takeIf { it > 0 } ?: (126 * dp).toInt()
        val msgW = sb?.root?.width?.takeIf { it > 0 } ?: (196 * dp).toInt()
        val msgH = sb?.root?.height?.takeIf { it > 0 } ?: (68 * dp).toInt()
        val chatW = tw?.chatRow?.width?.takeIf { it > 0 } ?: (talkComposerLp?.width ?: (280 * dp).toInt())
        val chatH = tw?.chatRow?.height?.takeIf { it > 0 } ?: (84 * dp).toInt()
        val hoverW = hp?.root?.width?.takeIf { it > 0 } ?: (116 * dp).toInt()
        val hoverH = hp?.root?.height?.takeIf { it > 0 } ?: (24 * dp).toInt()

        val placement = OverlaySatelliteMath.resolveShellChromeLayout(
            mascotX = mx,
            mascotY = my,
            mascotHalfPx = mascotHalf,
            screenWidthPx = dm.widthPixels,
            screenHeightPx = dm.heightPixels,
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

        // 1. L1a Standalone Notification Bubble (proportionally scaled `28x27.dp * notifScale` above head crown)
        bubbleBadge?.takeIf { it.visibility == View.VISIBLE }?.let { bv ->
            bv.updateShellSizeDp((mascotHalf * 2f) / dp)
            val lp = bubbleBadgeLp ?: return@let
            val s = bv.notifScale
            val bw = bv.width.takeIf { it > 0 } ?: (34f * dp * s).toInt()
            val bh = bv.height.takeIf { it > 0 } ?: (32f * dp * s).toInt()
            val bx = (mx + mascotHalf * 0.25f).toInt().coerceIn(marginPx, (dm.widthPixels - bw - marginPx).coerceAtLeast(marginPx))
            val by = (headCrownY - bh + (2.5f * dp * s).toInt() - (4.5f * dp).toInt()).coerceIn(marginPx, (dm.heightPixels - bh - marginPx).coerceAtLeast(marginPx))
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
            val sxPos = (mx - sw * 0.5f).toInt().coerceIn(marginPx, (dm.widthPixels - sw - marginPx).coerceAtLeast(marginPx))
            val syPos = (headCrownY - sh - (4 * dp).toInt()).coerceIn(marginPx, (dm.heightPixels - sh - marginPx).coerceAtLeast(marginPx))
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

        // 5. L4/L6 `126.dp` Two-Tone Wing-Shell (`left-wing` / `right-wing` reversal)
        if (tw != null && wingOpen) {
            tw.setWingSide(placement.isLeftWing)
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

    private fun handleMascotDragMove(rawX: Float, rawY: Float, dp: Float) {
        val ct = closeTargetView ?: return
        if (ct.visibility != View.VISIBLE) {
            ct.resetState()
            ct.visibility = View.VISIBLE
        }
        val dm = resources.displayMetrics
        val targetCx = dm.widthPixels * 0.5f
        val targetCy = dm.heightPixels - (96f * dp)
        val prox = OverlaySatelliteMath.computeCloseTargetProximity(rawX, rawY, targetCx, targetCy, 48f * dp)
        if (ct.updateProximity(prox)) {
            triggerHaptic(35L)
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
        val dm = resources.displayMetrics
        val targetCx = dm.widthPixels * 0.5f
        val targetCy = dm.heightPixels - (96f * dp)
        val prox = OverlaySatelliteMath.computeCloseTargetProximity(rawX, rawY, targetCx, targetCy, 48f * dp)
        ct.resetState()
        if (!prox.isSnapped) return false

        triggerHaptic(70L)
        val snapCount = shellView?.currentSnapshots()?.size ?: 1
        if (snapCount <= 1) {
            stopSelf()
        } else {
            NativeEngine.executeRpcMap(engineHandle, "engine.despawn_companion", mapOf("companion_id" to cid))
            shellView?.syncFromEngine()
            shellView?.let { syncTouchHandlePosition(it.currentSnapshots(), dp) }
            refreshWorldHud()
        }
        return true
    }

    private fun sendOverlayChat(msg: String, replyTv: TextView, input: EditText) {
        isAiStreaming = true
        trayWidgets?.updateStreamingState?.invoke(true)
        speechBubble?.showThinking()
        val attachedThumb = OverlayAttachmentState.thumbnailBitmap
        val targetCid = activeCompanionId
        input.setText("")
        NativeEngine.executeRpcMap(
            engineHandle,
            "ui.companion_control",
            mapOf("companion_id" to targetCid, "command" to "set_draft", "text" to ""),
        )
        NativeEngine.executeRpcBg(
            engineHandle,
            "talk_bar.send",
            mapOf("companion_id" to targetCid, "message" to msg),
        ) { res ->
            if (!windowsAttached) return@executeRpcBg
            val sCtrl = sensory
            if (res.bool("trigger_vision_capture") && sCtrl != null && (sCtrl.localSandboxCapture || sCtrl.hasMediaProjection())) {
                sCtrl.captureScreenshot()
                val mm = NativeEngine.executeRpcMap(engineHandle, "ui.multimodal", mapOf("action" to "status"))
                if (mm.bool("has_visual_capture")) {
                    NativeEngine.executeRpcBg(
                        engineHandle,
                        "talk_bar.send",
                        mapOf("companion_id" to targetCid, "message" to msg),
                    ) { followRes ->
                        if (!windowsAttached) return@executeRpcBg
                        isAiStreaming = false
                        trayWidgets?.updateStreamingState?.invoke(false)
                        val followReply = followRes.str("reply")
                        replyTv.text = followReply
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
                        OverlayAttachmentState.clear(0L)
                        trayWidgets?.updateAttachmentPreview?.invoke()
                        shellView?.syncFromEngine()
                        refreshWorldHud()
                    }
                    return@executeRpcBg
                }
            }
            isAiStreaming = false
            trayWidgets?.updateStreamingState?.invoke(false)
            val reply = res.str("reply")
            replyTv.text = reply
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
            OverlayAttachmentState.clear(0L)
            trayWidgets?.updateAttachmentPreview?.invoke()
            if (res.bool("trigger_vision_capture")) {
                handleVisionSubpanelCommand("snapshot", 0)
            }
            shellView?.syncFromEngine()
            syncOverlayUiFromState(res)
        }
    }

    private fun handleSensoryPort(port: ShellOverlayView.MultimodalPort) {
        when (port) {
            ShellOverlayView.MultimodalPort.MIC_VOICE -> {
                sensory?.toggleMicVoice { spoken ->
                    trayWidgets?.chatReplyView?.text = "Heard: $spoken"
                    trayWidgets?.updateMicState?.invoke(false)
                    refreshWorldHud()
                }
                trayWidgets?.updateMicState?.invoke(sensory?.isMicListening == true)
            }
            ShellOverlayView.MultimodalPort.PHOTO_FILE_ATTACH -> {
                OverlayImagePickerActivity.launchFromOverlay(this)
            }
            ShellOverlayView.MultimodalPort.SCREENSHOT -> handleVisionSubpanelCommand("snapshot", 0)
            ShellOverlayView.MultimodalPort.SCREEN_RECORDING -> {
                val rec = sensory?.toggleClipCapture() == true
                trayWidgets?.statusLabel?.text = if (rec) "Recording Clip..." else "Clip Saved"
            }
            ShellOverlayView.MultimodalPort.LIVE_SCREENSHARE -> {
                if (sensory?.isLiveSharing == true) {
                    handleVisionSubpanelCommand("stop", 0)
                } else {
                    handleVisionSubpanelCommand("live_start", 0)
                }
            }
        }
    }

    private fun handleVisionSubpanelCommand(cmd: String, hzArg: Int) {
        val sens = sensory ?: return
        when (cmd) {
            "snapshot" -> {
                if (!sens.localSandboxCapture && !sens.hasMediaProjection()) {
                    OverlayMediaProjectionActivity.launchFromOverlay(this, OverlayMediaProjectionActivity.MODE_SNAPSHOT, sens.visionHz)
                } else {
                    sens.captureScreenshot()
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
                sens.localSandboxCapture = !sens.localSandboxCapture
                NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("local_sandbox_capture" to sens.localSandboxCapture))
                refreshVisionBanner()
            }
        }
    }

    private fun refreshVisionBanner() {
        val sens = sensory ?: return
        val dom = sens.lastHeuristicSummary?.domain
        val status = when {
            sens.isLiveSharing -> "Live ${sens.visionHz}Hz" + (if (dom != null) " · $dom" else "")
            dom != null -> "Ready · Last: $dom"
            else -> "Screen Vision · Idle"
        }
        trayWidgets?.updateVisionStatus?.invoke(status, sens.isLiveSharing, sens.visionHz, sens.localSandboxCapture)
    }

    private fun handleDockCommand(command: String) {
        when (command) {
            "toggle_stats" -> {
                statsHudVisible = !statsHudVisible
                diagnosticsHud?.root?.visibility = if (statsHudVisible) View.VISIBLE else View.GONE
                NativeEngine.executeRpcMap(engineHandle, "lab.toggle_bounding_boxes")
                shellView?.syncFromEngine()
                refreshWorldHud()
            }
            "exit_overlay" -> {
                val snaps = shellView?.currentSnapshots().orEmpty()
                if (snaps.size <= 1) {
                    stopSelf()
                } else {
                    val dp = resources.displayMetrics.density.coerceAtLeast(1f)
                    NativeEngine.executeRpcMap(engineHandle, "engine.despawn_companion", mapOf("companion_id" to activeCompanionId))
                    shellView?.syncFromEngine()
                    shellView?.let { syncTouchHandlePosition(it.currentSnapshots(), dp) }
                    refreshWorldHud()
                }
            }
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
        val curTheme = NativeEngine.executeRpcMap(engineHandle, "engine.ping").str("theme", "Obsidian")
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

        // `widgets.root` is strictly the L4/L6 `126.dp` Wing-Shell; `widgets.chatRow` is the decoupled L5 Composer!
        widgets.root.visibility = if (buttonBarOpen) View.VISIBLE else View.GONE
        widgets.buttonBarContainer.visibility = if (buttonBarOpen) View.VISIBLE else View.GONE
        widgets.benchScroll.visibility = if (buttonBarOpen && benchOpen) View.VISIBLE else View.GONE
        widgets.chatRow.visibility = if (chatOpen) View.VISIBLE else View.GONE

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
        if (chatOpen) {
            widgets.updateAttachmentPreview()
            widgets.chatInput.post {
                widgets.chatInput.requestFocus()
                runCatching { imm?.showSoftInput(widgets.chatInput, InputMethodManager.SHOW_IMPLICIT) }
            }
        } else if (wasChatOpen) {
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

    internal fun onMediaProjectionGranted(resultCode: Int, data: Intent, mode: String, hz: Int) {
        startForegroundNotification(includeMediaProjection = true)
        val sens = sensory ?: return
        val bound = sens.bindMediaProjection(resultCode, data)
        if (!bound) return
        sens.visionHz = hz.coerceIn(1, 5)
        if (mode == OverlayMediaProjectionActivity.MODE_LIVE) {
            sens.startLiveScreenShare(sens.visionHz)
        } else {
            mainHandler.postDelayed({
                sens.captureScreenshot()
                refreshVisionBanner()
            }, 140L)
        }
        refreshVisionBanner()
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
        val sizeScale = cur?.numDouble("size_scale", 0.50)?.toFloat() ?: 0.50f

        // 1. Snooze `4.8s` Floating `Zzz` Wave (`View.GONE` after `4.8s`!)
        snoozePill?.updateSnoozeWave(isSnoozed && snoozeZzzVis, snoozeZzzRemMs)

        // 2. Sync Wing-Shell & Talk Composer chrome states
        trayWidgets?.let { tw ->
            tw.setExpandedModeUi(expandedMode)
            tw.updateSizeReadout(sizeScale)
            tw.syncDraftInput(draftText)
            tw.updateTalkUnreadBadge(if (buttonTrayOpen && !chatOpen && !isSnoozed) unread else 0)
            tw.updateCompanionToggleStates(
                isPinned,
                lightingEnabled,
                sensory?.isLiveSharing == true,
                sensory?.isMicListening == true,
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
        val speech = SpeechBubbleSanitizer.sanitize(cur?.optStr("speech"))
        val showSpeechModal = !isSnoozed && speech.isNotEmpty() && (msgModalOpen || (!bubbleVis && !hideChatBubble))
        if (!showSpeechModal) {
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

        if (statsHudVisible) {
            val px = cur?.numDouble("x")?.toInt() ?: 0
            val py = cur?.numDouble("y")?.toInt() ?: 0
            val act = cur?.str("action") ?: "Stand"
            val hz = ws.obj("performance_mode")?.numInt("physics_hz") ?: 60
            diagnosticsHud?.updateMetrics(px, py, act, hz, comps.size)
        }
    }

    private fun triggerHaptic(durationMs: Long) {
        runCatching {
            val vib: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                (getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vib?.vibrate(VibrationEffect.createOneShot(durationMs, VibrationEffect.DEFAULT_AMPLITUDE))
            } else {
                @Suppress("DEPRECATION")
                vib?.vibrate(durationMs)
            }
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
        NativeEngine.getManagedRuntime(engineHandle)?.sim?.apply {
            screenWidth = newW
            screenHeight = newH
            syncDirectBuffer()
        }
        talkComposerLp?.let { tcLp ->
            tcLp.width = (dm.widthPixels - (24 * dp).toInt()).coerceIn((220 * dp).toInt(), (312 * dp).toInt())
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
            ACTION_UPGRADE_MEDIA_PROJECTION -> startForegroundNotification(includeMediaProjection = true)
            ACTION_ATTACHMENT_READY -> onOverlayAttachmentReady()
        }
        return START_STICKY
    }

    override fun onDestroy() {
        isActive = false
        if (activeInstance === this) activeInstance = null
        mainHandler.removeCallbacksAndMessages(null)
        sensory?.release()
        if (windowsAttached) {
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
            runCatching { trayWidgets?.chatRow?.let { windowManager.removeView(it) } }
        }
        windowsAttached = false
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun startForegroundNotification(includeMediaProjection: Boolean) {
        val channelId = "ghostnshell_overlay_v2"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(NotificationChannel(channelId, "GhostNShell 2.0 Overlay", NotificationManager.IMPORTANCE_LOW))
            val notif = Notification.Builder(this, channelId)
                .setContentTitle("GhostNShell 2.0 Active")
                .setContentText(if (includeMediaProjection) "Floating companions & Live Screen Vision active" else "Floating companions & Living Light active")
                .setSmallIcon(android.R.drawable.sym_def_app_icon)
                .build()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                val fgsType = if (includeMediaProjection) {
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE or ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
                } else {
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                }
                startForeground(2001, notif, fgsType)
            } else {
                startForeground(2001, notif)
            }
        }
    }

    companion object {
        const val ACTION_UPGRADE_MEDIA_PROJECTION = "com.ghostnshell.overlay.UPGRADE_MEDIA_PROJECTION"
        const val ACTION_ATTACHMENT_READY = "com.ghostnshell.overlay.ACTION_ATTACHMENT_READY"
        const val EXTRA_PICK_ATTACHMENT = "com.ghostnshell.overlay.PICK_ATTACHMENT"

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
