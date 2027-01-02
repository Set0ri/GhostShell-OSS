package com.ghostnshell.overlay

import android.graphics.drawable.InsetDrawable
import androidx.compose.ui.graphics.Color as UiColor
import androidx.compose.ui.graphics.compositeOver
import com.ghostnshell.mobile.PhoneControl
import com.ghostnshell.mobile.ShellSizing
import androidx.compose.ui.graphics.toArgb
import com.ghostnshell.mobile.FloatingChrome

import com.ghostnshell.mobile.TrayMetrics
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import com.ghostnshell.mobile.ChatMark
import android.graphics.Typeface
import android.graphics.Paint
import android.os.Handler
import android.os.Looper
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.animation.OvershootInterpolator
import android.view.inputmethod.EditorInfo
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.math.abs
import kotlin.math.pow
import kotlin.math.sin

class OverlayTrayWidgets(
    val root: LinearLayout,
    val buttonBarContainer: LinearLayout,
    val spineColumn: LinearLayout,
    val drawerContainer: FrameLayout,
    val visionGrid: LinearLayout,
    val settingsGrid: LinearLayout,
    val hintLabel: TextView,
    val chatRow: LinearLayout,
    val benchScroll: HorizontalScrollView,
    val chatInput: EditText,
    val collapseTools: () -> Unit,
    val setExpandedModeUi: (String?) -> Unit,
    val setWingSide: (Boolean) -> Unit,
    val updateTalkUnreadBadge: (Int) -> Unit,
    val syncDraftInput: (String) -> Unit,
    val updateCompanionToggleStates: (Boolean, Boolean, Boolean, Boolean, String?) -> Unit,
    val refreshBespokeActions: (String) -> Unit,
    val updateAttachmentPreview: () -> Unit,
    val updateStreamingState: (Boolean) -> Unit,
    val updateMicState: (Boolean) -> Unit,
    val updateVisionStatus: (sharing: Boolean, recording: Boolean) -> Unit,
    val updateSizeReadout: (Float) -> Unit,
)

/** A single count treatment for the floating message, hover strip and tray. */
internal fun TextView.styleUnread(dp: Float, light: Boolean, surface: Int) {
    gravity = Gravity.CENTER
    typeface = Typeface.DEFAULT_BOLD
    includeFontPadding = false
    importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
    minimumWidth = (20 * dp).toInt()
    minimumHeight = minimumWidth
    setPadding((5 * dp).toInt(), 0, (5 * dp).toInt(), 0)
    // This fixed-size glyph mirrors the complete, scalable count in the parent's spoken label.
    setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, 11 * dp)
    val chrome = if (light) FloatingChrome.Day else FloatingChrome.Night
    setTextColor(chrome.countInk.toArgb())
    background = OverlayVectorIcons.glassCardBackground(
        chrome.count.compositeOver(UiColor(surface)).toArgb(), 999f,
    ).apply { setStroke((1.6f * dp).toInt().coerceAtLeast(1), surface) }
}

private fun unreadLabel(count: Int) = if (count == 1) "1 unread message" else "$count unread messages"

/** Keep a full finger target even above the smallest shell. Animate only on arrival. */
class OverlayNotificationBubbleView(
    context: Context,
    private val dp: Float,
    onBubbleClick: () -> Unit,
) : LinearLayout(context) {
    val countBadgeView = TextView(context)
    internal var notifScale: Float = 1f
        private set
    private var unreadCount = 0
    private var theme = com.ghostnshell.engine.DEFAULT_THEME
    private var palette = OverlayVectorIcons.resolveNotificationBubblePalette(theme)
    private val pen = Paint(Paint.ANTI_ALIAS_FLAG)
    private val eyes = Paint(Paint.ANTI_ALIAS_FLAG)

    fun currentPalette() = palette

    init {
        gravity = Gravity.TOP or Gravity.END
        setWillNotDraw(false)
        visibility = View.GONE
        addView(countBadgeView)
        syncBadgeMetrics()
        setOnClickListener { onBubbleClick() }
    }

    fun updateShellSizeDp(shellSizeDp: Float) {
        val scale = (shellSizeDp / 60f).coerceAtLeast(.3f).pow(.38f).coerceIn(.9f, 1.35f)
        if (abs(scale - notifScale) < .01f) return
        notifScale = scale
        syncBadgeMetrics()
        invalidate()
    }

    private fun syncBadgeMetrics() {
        val s = dp * notifScale.coerceAtLeast(1f)
        minimumWidth = (48 * s).toInt()
        minimumHeight = minimumWidth
        countBadgeView.styleUnread(s, palette.isLight, palette.fillTopArgb)
        countBadgeView.layoutParams = LayoutParams(LayoutParams.WRAP_CONTENT, (20 * s).toInt())
    }

    fun updateUnread(count: Int, shouldShow: Boolean, themeName: String? = null) {
        if (!themeName.isNullOrBlank() && theme != themeName) {
            theme = themeName
            palette = OverlayVectorIcons.resolveNotificationBubblePalette(theme)
            syncBadgeMetrics()
            invalidate()
        }
        if (!shouldShow || count <= 0) {
            if (visibility != View.GONE) {
                animate().cancel()
                visibility = View.GONE
            }
            unreadCount = 0
            return
        }
        if (count == unreadCount && visibility == View.VISIBLE) return
        val arrived = count > unreadCount
        unreadCount = count
        contentDescription = unreadLabel(count)
        countBadgeView.text = OverlayVectorIcons.formatCompactBadgeCount(count)
        visibility = View.VISIBLE
        if (arrived && isAttachedToWindow && android.animation.ValueAnimator.areAnimatorsEnabled()) {
            scaleX = .84f
            scaleY = .84f
            animate().scaleX(1f).scaleY(1f).setDuration(220L)
                .setInterpolator(OvershootInterpolator(1.1f)).start()
        } else {
            scaleX = 1f
            scaleY = 1f
        }
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val s = dp * notifScale
        val cx = width * .45f
        val cy = height * .58f
        pen.color = palette.shadowArgb
        ChatMark.draw(canvas, cx, cy + 1.7f * s, 42 * s, pen)
        pen.color = palette.fillTopArgb
        eyes.color = palette.dotInkArgb
        ChatMark.draw(canvas, cx, cy, 42 * s, pen, eyes)
    }
}

object OverlayTrayBuilder {

    val CANONICAL_SIZE_PRESETS = ShellSizing.presets.mapIndexed { i, scale ->
        val label = ShellSizing.percent(scale)
        val size = listOf("Tiny", "Compact", "Standard", "Large")[i]
        Triple(label, scale, "$size · ${ShellSizing.dp(scale)} dp")
    }

    private val SLASH_COMMAND_SPECS: List<Pair<String, String>> = listOf(
        "/jump" to "Jump",
        "/wave" to "Wave",
        "/dance" to "Dance",
        "/sit" to "Sit",
        "/popcorn" to "Popcorn",
        "/all jump" to "Jump together",
        "/all dance" to "Dance together",
        "/all wave" to "Wave together",
        "/all cheer" to "Cheer together",
        "/all sit" to "Sit together",
        "/meat" to "Drop a treat",
        "/coin" to "Drop a coin",
        "/cake" to "Drop cake",
        "/snooze" to "Snooze",
        "/wake" to "Wake companion",
        "/pin" to "Pin / unpin spot",
        "/size" to "Cycle shell size",
        "/theme" to "Switch UI theme",
        "/light" to "Toggle Living Light",
        "/signature" to "Signature move",
        "/fly" to "Start an air ride",
        "/hover" to "Hover here",
        "/resume" to "Resume flight",
        "/land" to "End the ride",
        "/center" to "Center on floor",
        "/clear" to "Clear chat",
    )

    fun nextCanonicalSizePreset(currentScale: Float) = CANONICAL_SIZE_PRESETS[ShellSizing.nextIndex(currentScale)]

    fun formatCanonicalSizeLabel(scale: Float): String {
        val percent = ShellSizing.percent(scale)
        val dpVal = ShellSizing.dp(scale)
        return "$percent (${dpVal}dp)"
    }

    fun buildNotificationBubble(
        context: Context,
        dp: Float,
        onBubbleClick: () -> Unit,
    ): Pair<OverlayNotificationBubbleView, TextView> {
        val view = OverlayNotificationBubbleView(context, dp, onBubbleClick)
        return view to view.countBadgeView
    }

    fun buildExpandableTray(
        context: Context,
        dp: Float,
        rideButton: () -> String? = { null },
        onRailTalkClick: () -> Unit = {},
        onSetExpandedMode: (String?) -> Unit = {},
        onToggleBench: (Boolean) -> Unit = {},
        onToggleChat: (Boolean) -> Unit = {},
        onCloseTray: () -> Unit = {},
        onDockCommand: (String) -> Unit = {},
        onCycleTheme: () -> Unit = {},
        onZenMode: () -> Unit = {},
        onSensoryPort: (ShellOverlayView.MultimodalPort) -> Unit = {},
        onSelectAction: (String) -> Unit = {},
        onSendChat: (String, EditText) -> Unit = { _, _ -> },
        onSetSizeScale: (Float) -> Unit = {},
        onDropTreat: () -> Unit = {},
        onSignatureMove: () -> Unit = {},
        onScanScreen: () -> Unit = {},
        onDraftChanged: (String) -> Unit = {},
        onVisionCommand: (String, Int) -> Unit = { _, _ -> },
        onPerfCommand: (String, Int) -> Unit = { _, _ -> },
        onBehaviorSelect: (String) -> Unit = {},
        onClearAttachment: () -> Unit = {},
        onStopGeneration: () -> Unit = {},
        onUserActivity: () -> Unit = {},
        onOutsideTouch: (Long) -> Unit = {},
        mentionCandidatesProvider: () -> List<String> = { listOf("ghostshell", "aria", "luffy") },
    ): OverlayTrayWidgets {
        @Suppress("UNUSED_PARAMETER")
        val legacyHooks = Triple(onCloseTray, onZenMode, Triple(onSelectAction, onVisionCommand, onPerfCommand to onBehaviorSelect))

        val uiHandler = Handler(Looper.getMainLooper())
        var chrome = FloatingChrome.Night
        var themeApplied = false
        val wingHeightPx = (TrayMetrics.HEIGHT * dp).toInt()
        val spineWidthPx = (TrayMetrics.SPINE * dp).toInt()
        val visionDrawerWidthPx = (TrayMetrics.VISION * dp).toInt()
        val settingsDrawerWidthPx = (TrayMetrics.SETTINGS * dp).toInt()
        val outerCornerPx = PhoneControl.TRAY_RADIUS * dp

        var activeExpandedMode: String? = null // null | "vision" | "settings"
        var isLeftWingSide = false
        var trayUnread = 0
        fun secondaryInk() = chrome.secondary.toArgb()
        var isPinnedNow = false
        var isLightingNow = true
        var isLiveShareNow = false
        var isRecordingNow = false
        val composerMics = mutableListOf<ShellIconView>()
        var isMicListeningNow = false
        var currentSizeScale = ShellSizing.DEFAULT
        var isStreamingNow = false
        var suppressDraftWatcher = false

        lateinit var microTooltip: TextView
        lateinit var wingShellBar: LinearLayout
        lateinit var spineColumn: LinearLayout
        lateinit var drawerContainer: FrameLayout
        lateinit var visionGrid: LinearLayout
        lateinit var settingsGrid: LinearLayout
        lateinit var talkUnreadBadge: TextView
        lateinit var micDotView: View

        lateinit var talkSpineBtn: FrameLayout
        lateinit var visionSpineBtn: FrameLayout
        lateinit var settingsSpineBtn: FrameLayout
        lateinit var pinTileBtn: FrameLayout
        lateinit var lightTileBtn: FrameLayout
        lateinit var liveShareTileBtn: FrameLayout
        lateinit var voiceTileBtn: FrameLayout

        val syncTiles = linkedMapOf<View, () -> Unit>()
        var exploring = false
        var preview: View? = null
        val tileLocation = IntArray(2)

        val hideTooltipRunnable = Runnable { microTooltip.visibility = View.GONE }
        fun showMicroTooltip(label: String) {
            onUserActivity()
            val hidden = microTooltip.visibility != View.VISIBLE
            microTooltip.text = label
            microTooltip.visibility = View.VISIBLE
            if (hidden) microTooltip.revealConversation(dp)
            uiHandler.removeCallbacks(hideTooltipRunnable)
            if (!exploring) uiHandler.postDelayed(hideTooltipRunnable, 1650L)
        }

        fun previewTile(tile: View?) {
            if (preview === tile) return
            val previous = preview
            preview = tile
            syncTiles[previous]?.invoke()
            if (tile != null) {
                syncTiles[tile]?.invoke()
                showMicroTooltip(tile.contentDescription.toString())
                if (previous != null) tile.performHapticFeedback(android.view.HapticFeedbackConstants.CLOCK_TICK)
            }
        }

        // A 40dp rounded square within the 48dp target. Long press reveals the action.
        fun tileHighlight(fill: Int) = InsetDrawable(
            OverlayVectorIcons.glassCardBackground(fill, PhoneControl.BUTTON_RADIUS * dp),
            (PhoneControl.TILE_INSET * dp).toInt(),
        )

        fun makeIconTile(
            glyph: OverlayVectorIcons.Glyph,
            tooltipText: () -> String,
            tileSizeDp: Float = TrayMetrics.TARGET.toFloat(),
            iconSizeDp: Float = 26f,
            isDanger: Boolean = false,
            isActiveProvider: () -> Boolean = { false },
            onClick: () -> Unit,
        ): FrameLayout {
            var hovered = false
            var pressed = false
            val iconSzPx = (iconSizeDp * dp).toInt()
            val iconView = ShellIconView(context).apply {
                val baseTint = if (isDanger) chrome.danger.toArgb() else secondaryInk()
                setGlyph(glyph, baseTint, iconSzPx, capturing = false)
            }

            val frame = FrameLayout(context).apply {
                val sz = (tileSizeDp * dp).toInt()
                layoutParams = LinearLayout.LayoutParams(sz, sz)
                addView(iconView, FrameLayout.LayoutParams(iconSzPx, iconSzPx, Gravity.CENTER))
            }
            var lastState: List<Any>? = null

            fun syncTileVisual() {
                val active = isActiveProvider()
                val title = tooltipText()
                val desc = if (glyph == OverlayVectorIcons.Glyph.CHAT && trayUnread > 0)
                    "Chat, ${unreadLabel(trayUnread)}" else title
                // The service polls several times a second. Only redraw when a tile actually changes.
                val inspecting = preview === frame
                val state = listOf(active, pressed, hovered, inspecting, frame.hasFocus(), chrome, desc)
                if (state == lastState) return
                lastState = state
                frame.contentDescription = desc
                frame.isSelected = active
                val fill = when {
                    inspecting -> chrome.selection
                    pressed && !exploring -> chrome.hover
                    active -> chrome.selection
                    hovered || frame.hasFocus() -> chrome.pill
                    else -> null
                }
                frame.background = fill?.let { tileHighlight(it.toArgb()) }
                val tint = when {
                    isDanger -> chrome.danger
                    inspecting || active -> chrome.accent
                    (pressed && !exploring) || hovered -> chrome.ink
                    else -> chrome.secondary
                }
                val capturing = active && when (glyph) {
                    OverlayVectorIcons.Glyph.MIC, OverlayVectorIcons.Glyph.SCREENSHARE, OverlayVectorIcons.Glyph.VIDEO -> true
                    else -> false
                }
                val icon = if (glyph != OverlayVectorIcons.Glyph.RIDE) glyph else when {
                    title == "Center" -> OverlayVectorIcons.Glyph.CENTER
                    title.startsWith("Land") -> OverlayVectorIcons.Glyph.LAND
                    else -> glyph
                }
                iconView.setGlyph(icon, tint.toArgb(), iconSzPx, capturing)
            }

            syncTiles[frame] = ::syncTileVisual
            frame.setOnFocusChangeListener { _, _ -> syncTileVisual() }
            frame.setOnHoverListener { _, ev ->
                when (ev.actionMasked) {
                    MotionEvent.ACTION_HOVER_ENTER -> {
                        hovered = true
                        syncTileVisual()
                        showMicroTooltip(tooltipText())
                    }
                    MotionEvent.ACTION_HOVER_EXIT -> {
                        hovered = false
                        syncTileVisual()
                    }
                }
                false
            }
            frame.setOnTouchListener { _, ev ->
                when (ev.actionMasked) {
                    MotionEvent.ACTION_DOWN -> {
                        pressed = true
                        iconView.animate().scaleX(.84f).scaleY(.84f).setDuration(75L).start()
                        syncTileVisual()
                    }
                    MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                        pressed = false
                        iconView.animate().scaleX(1f).scaleY(1f).setDuration(210L)
                            .setInterpolator(OvershootInterpolator(1.3f)).start()
                        syncTileVisual()
                    }
                }
                false
            }
            frame.setOnLongClickListener {
                if (pressed) {
                    pressed = false
                    exploring = true
                    iconView.animate().scaleX(1f).scaleY(1f).setDuration(140L).start()
                    previewTile(frame)
                } else showMicroTooltip(tooltipText())
                true
            }
            frame.setOnClickListener {
                onUserActivity()
                onClick()
                syncTileVisual()
            }
            return frame
        }

        fun refreshAllTileVisuals() {
            syncTiles.values.forEach { it() }
            for (mic in composerMics) {
                val box = mic.parent as? FrameLayout ?: continue
                val tint = if (isMicListeningNow) chrome.danger.toArgb() else secondaryInk()
                mic.setGlyph(OverlayVectorIcons.Glyph.MIC, tint, (24 * dp).toInt(), isMicListeningNow)
                val label = if (isMicListeningNow) "Stop listening" else mic.tag as String
                if (box.contentDescription != label) {
                    box.contentDescription = label
                    box.tooltipText = label
                }
            }
        }

        fun syncTwoToneSurfacesAndOrder() {
            val spineFill = chrome.spine.toArgb()
            val drawerFill = chrome.drawer.toArgb()
            val drawerOpen = activeExpandedMode != null

            visionGrid.visibility = if (activeExpandedMode == "vision") View.VISIBLE else View.GONE
            settingsGrid.visibility = if (activeExpandedMode == "settings") View.VISIBLE else View.GONE
            drawerContainer.visibility = if (drawerOpen) View.VISIBLE else View.GONE
            if (drawerOpen) {
                val targetW = if (activeExpandedMode == "vision") visionDrawerWidthPx else settingsDrawerWidthPx
                drawerContainer.layoutParams = LinearLayout.LayoutParams(targetW, wingHeightPx)
            }

            if (!drawerOpen) {
                spineColumn.background = OverlayVectorIcons.glassCardBackground(spineFill, outerCornerPx)
            } else if (isLeftWingSide) {
                // Left-Wing: `[drawer | spine]` — drawer rounds on left, spine rounds on right
                drawerContainer.background = OverlayVectorIcons.sidedRoundedBackground(drawerFill, outerCornerPx, 0f)
                spineColumn.background = OverlayVectorIcons.sidedRoundedBackground(spineFill, 0f, outerCornerPx)
            } else {
                // Right-Wing: `[spine | drawer]` — spine rounds on left, drawer rounds on right
                spineColumn.background = OverlayVectorIcons.sidedRoundedBackground(spineFill, outerCornerPx, 0f)
                drawerContainer.background = OverlayVectorIcons.sidedRoundedBackground(drawerFill, 0f, outerCornerPx)
            }

            // Reverse child order `[drawer, spine]` on `left-wing`, `[spine, drawer]` on `right-wing`
            val desiredFirst: View = if (isLeftWingSide) drawerContainer else spineColumn
            if (wingShellBar.childCount == 2 && wingShellBar.getChildAt(0) !== desiredFirst) {
                wingShellBar.removeAllViews()
                if (isLeftWingSide) {
                    wingShellBar.addView(drawerContainer)
                    wingShellBar.addView(spineColumn)
                } else {
                    wingShellBar.addView(spineColumn)
                    wingShellBar.addView(drawerContainer)
                }
            }
            refreshAllTileVisuals()
        }

        fun revealDrawer() {
            if (!android.animation.ValueAnimator.areAnimatorsEnabled()) return
            // Let the tools unfold outward from the spine, even on a left-facing tray.
            val grid = if (activeExpandedMode == "vision") visionGrid else settingsGrid
            for (r in 0 until grid.childCount) {
                val row = grid.getChildAt(r) as LinearLayout
                for (i in 0 until row.childCount) {
                    val tile = row.getChildAt(i)
                    val col = if (isLeftWingSide) row.childCount - 1 - i else i
                    tile.animate().cancel()
                    tile.scaleX = .76f
                    tile.scaleY = .76f
                    tile.animate().scaleX(1f).scaleY(1f).setStartDelay(26L * (r + col))
                        .setDuration(240L).setInterpolator(OvershootInterpolator(1.15f)).start()
                }
            }
            drawerContainer.animate().cancel()
            drawerContainer.alpha = .45f
            drawerContainer.translationX = (if (isLeftWingSide) 1 else -1) * 10f * dp
            drawerContainer.animate().alpha(1f).translationX(0f).setDuration(180L)
                .setInterpolator(android.view.animation.DecelerateInterpolator()).start()
        }

        // --- 1. `56x162.dp` Darker Vertical Spine (`Talk`, `Vision`, 8-Tooth Gear `Settings`) ---
        spineColumn = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(spineWidthPx, wingHeightPx)
            val vp = (5 * dp).toInt()
            setPadding(0, vp, 0, vp)

            talkSpineBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.CHAT,
                tooltipText = { "Chat" },
            ) {
                onRailTalkClick()
            }
            talkUnreadBadge = TextView(context).apply {
                styleUnread(dp, false, OverlayVectorIcons.DARK_SPINE)
                visibility = View.GONE
                layoutParams = FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, (20 * dp).toInt(),
                    Gravity.TOP or Gravity.END)
            }
            micDotView = View(context).apply {
                val d = (7 * dp).toInt()
                layoutParams = FrameLayout.LayoutParams(d, d, Gravity.BOTTOM or Gravity.END).apply {
                    bottomMargin = (3 * dp).toInt()
                    marginEnd = (3 * dp).toInt()
                }
                background = OverlayVectorIcons.circleBackground(OverlayVectorIcons.DANGER_RED)
                visibility = View.GONE
            }
            talkSpineBtn.addView(talkUnreadBadge)
            talkSpineBtn.addView(micDotView)
            addView(talkSpineBtn, LinearLayout.LayoutParams((TrayMetrics.TARGET * dp).toInt(), (TrayMetrics.TARGET * dp).toInt()).apply {
                bottomMargin = (4 * dp).toInt()
            })

            visionSpineBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.EYE,
                tooltipText = { if (isLiveShareNow) "Vision, sharing screen" else "Vision & Capture" },
                isActiveProvider = { activeExpandedMode == "vision" },
            ) {
                val next = if (activeExpandedMode == "vision") null else "vision"
                activeExpandedMode = next
                syncTwoToneSurfacesAndOrder()
                if (next != null) revealDrawer()
                onToggleBench(next != null)
                onSetExpandedMode(next)
            }
            addView(visionSpineBtn, LinearLayout.LayoutParams((TrayMetrics.TARGET * dp).toInt(), (TrayMetrics.TARGET * dp).toInt()).apply {
                bottomMargin = (4 * dp).toInt()
            })

            settingsSpineBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.SETTINGS,
                tooltipText = { "Shell tools" },
                isActiveProvider = { activeExpandedMode == "settings" },
            ) {
                val next = if (activeExpandedMode == "settings") null else "settings"
                activeExpandedMode = next
                syncTwoToneSurfacesAndOrder()
                if (next != null) revealDrawer()
                onToggleBench(next != null)
                onSetExpandedMode(next)
            }
            addView(settingsSpineBtn, LinearLayout.LayoutParams((TrayMetrics.TARGET * dp).toInt(), (TrayMetrics.TARGET * dp).toInt()))
        }

        // --- 2A. Outward-Expanding `Vision` Drawer (`2x3` Grid, `114x162.dp`, NO Close Button) ---
        visionGrid = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            visibility = View.GONE
            layoutParams = FrameLayout.LayoutParams(visionDrawerWidthPx, wingHeightPx)
            val p = (6 * dp).toInt()
            setPadding(p, p, p, p)

            voiceTileBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.MIC,
                tooltipText = { if (isMicListeningNow) "Stop listening" else "Voice input" },
                isActiveProvider = { isMicListeningNow },
            ) { onSensoryPort(ShellOverlayView.MultimodalPort.MIC_VOICE) }

            val snapTileBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.CAMERA,
                tooltipText = { "Snap Screenshot" },
            ) { onSensoryPort(ShellOverlayView.MultimodalPort.SCREENSHOT) }

            val attachTileBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.CLIP,
                tooltipText = { "Attach File" },
            ) { onSensoryPort(ShellOverlayView.MultimodalPort.PHOTO_FILE_ATTACH) }

            liveShareTileBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.SCREENSHARE,
                tooltipText = { if (isLiveShareNow) "Stop sharing" else "Live Share" },
                isActiveProvider = { isLiveShareNow },
            ) { onSensoryPort(ShellOverlayView.MultimodalPort.LIVE_SCREENSHARE) }

            val clipTileBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.VIDEO,
                tooltipText = { if (isRecordingNow) "Stop Recording" else "Record Clip" },
                isActiveProvider = { isRecordingNow },
            ) { onSensoryPort(ShellOverlayView.MultimodalPort.SCREEN_RECORDING) }

            val scanTileBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.SCAN,
                tooltipText = { "Scan Screen" },
            ) { onScanScreen() }

            val visionRows = listOf(
                listOf(voiceTileBtn, snapTileBtn),
                listOf(attachTileBtn, liveShareTileBtn),
                listOf(clipTileBtn, scanTileBtn),
            )
            for ((rIdx, rowItems) in visionRows.withIndex()) {
                addView(LinearLayout(context).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER
                    layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
                    for ((cIdx, tile) in rowItems.withIndex()) {
                        addView(tile, LinearLayout.LayoutParams((TrayMetrics.TARGET * dp).toInt(), (TrayMetrics.TARGET * dp).toInt()).apply {
                            if (cIdx == 0) marginEnd = (6 * dp).toInt()
                            if (rIdx < 2) bottomMargin = (2 * dp).toInt()
                        })
                    }
                })
            }
        }

        // --- 2B. Outward-Expanding `Settings` Drawer (`3x3` Grid, `164x162.dp`, NO Close Button) ---
        settingsGrid = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            visibility = View.GONE
            layoutParams = FrameLayout.LayoutParams(settingsDrawerWidthPx, wingHeightPx)
            val p = (6 * dp).toInt()
            setPadding(p, p, p, p)

            val signatureBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.SIGNATURE,
                tooltipText = { "Signature" },
            ) { onSignatureMove() }

            pinTileBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.PIN,
                tooltipText = { if (isPinnedNow) "Unpin" else "Pin" },
                isActiveProvider = { isPinnedNow },
            ) { onDockCommand("pin") }

            val snoozeBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.MOON,
                tooltipText = { "Snooze" },
            ) { onDockCommand("snooze") }

            val sizeCycleBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.SIZE_SCALE,
                tooltipText = { "Size · ${formatCanonicalSizeLabel(currentSizeScale)}" },
            ) {
                val (_, nextScale, toastLbl) = nextCanonicalSizePreset(currentSizeScale)
                currentSizeScale = nextScale
                showMicroTooltip(toastLbl)
                onSetSizeScale(nextScale)
            }

            lightTileBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.SPARK,
                tooltipText = { if (isLightingNow) "Living Light: ON" else "Living Light: OFF" },
                isActiveProvider = { isLightingNow },
            ) { onDockCommand("toggle_shell_lighting") }

            val themeBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.PALETTE,
                tooltipText = { "Switch Theme" },
            ) { onCycleTheme() }

            val treatBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.TREAT,
                tooltipText = { "Drop Treat" },
            ) { onDropTreat() }

            val rideBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.RIDE,
                tooltipText = { rideButton() ?: "Center" },
                isActiveProvider = { rideButton()?.let { !it.startsWith("Fly") } == true },
            ) { onDockCommand(if (rideButton() == null) "center" else "ride") }

            val dismissBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.POWER,
                tooltipText = { "Recall" },
                isDanger = true,
            ) { onDockCommand("exit_overlay") }

            val settingsRows = listOf(
                listOf(signatureBtn, pinTileBtn, snoozeBtn),
                listOf(sizeCycleBtn, lightTileBtn, themeBtn),
                listOf(treatBtn, rideBtn, dismissBtn),
            )
            for ((rIdx, rowItems) in settingsRows.withIndex()) {
                addView(LinearLayout(context).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER
                    layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
                    for ((cIdx, tile) in rowItems.withIndex()) {
                        addView(tile, LinearLayout.LayoutParams((TrayMetrics.TARGET * dp).toInt(), (TrayMetrics.TARGET * dp).toInt()).apply {
                            if (cIdx < 2) marginEnd = (4 * dp).toInt()
                            if (rIdx < 2) bottomMargin = (2 * dp).toInt()
                        })
                    }
                })
            }
        }

        drawerContainer = FrameLayout(context).apply {
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(settingsDrawerWidthPx, wingHeightPx)
            addView(visionGrid)
            addView(settingsGrid)
        }

        wingShellBar = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, wingHeightPx)
            addView(spineColumn)
            addView(drawerContainer)
        }

        microTooltip = TextView(context).apply {
            text = ""
            setTextColor(Color.rgb(241, 245, 249))
            textSize = 13f
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            maxLines = 2
            gravity = Gravity.CENTER
            includeFontPadding = false
            visibility = View.GONE
            background = OverlayVectorIcons.glassCardBackground(OverlayVectorIcons.DARK_SPINE, 12 * dp)
            setPadding((14 * dp).toInt(), (8 * dp).toInt(), (14 * dp).toInt(), (8 * dp).toInt())
        }

        val benchScroll = HorizontalScrollView(context).apply {
            visibility = View.GONE
        }

        // `root` (`wingRoot`) — Strictly the L4/L6 3-Button-High (`162.dp`) Wing-Shell window!
        val root = object : LinearLayout(context) {
            override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
                if (ev.actionMasked == MotionEvent.ACTION_OUTSIDE) {
                    onOutsideTouch(ev.downTime)
                    return false
                }
                onUserActivity()
                if (exploring) {
                    if (ev.actionMasked == MotionEvent.ACTION_MOVE) {
                        val tile = syncTiles.keys.firstOrNull {
                            if (!it.isShown) return@firstOrNull false
                            it.getLocationOnScreen(tileLocation)
                            ev.rawX >= tileLocation[0] && ev.rawX < tileLocation[0] + it.width &&
                                ev.rawY >= tileLocation[1] && ev.rawY < tileLocation[1] + it.height
                        }
                        if (tile != null) previewTile(tile)
                    } else if (ev.actionMasked == MotionEvent.ACTION_UP || ev.actionMasked == MotionEvent.ACTION_CANCEL) {
                        // End the original press without clicking, even if the last preview was Recall.
                        MotionEvent.obtain(ev).also {
                            it.action = MotionEvent.ACTION_CANCEL
                            super.dispatchTouchEvent(it)
                            it.recycle()
                        }
                        exploring = false
                        previewTile(null)
                        uiHandler.postDelayed(hideTooltipRunnable, 650L)
                    }
                    return true
                }
                return super.dispatchTouchEvent(ev)
            }

            override fun onVisibilityChanged(changedView: View, visibility: Int) {
                super.onVisibilityChanged(changedView, visibility)
                if (visibility != View.VISIBLE) {
                    exploring = false
                    previewTile(null)
                    uiHandler.removeCallbacks(hideTooltipRunnable)
                    microTooltip.visibility = View.GONE
                }
            }
        }.apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            background = null
            visibility = View.GONE
            addView(wingShellBar)
        }

        syncTwoToneSurfacesAndOrder()

        // =========================================================================
        // 3. DECOUPLED L5 TALK COMPOSER (`chatRow` / `OverlayTalkBar`)
        //    Independent top-level container (NEVER inside `wingRoot`!)
        // =========================================================================
        lateinit var chatInput: EditText
        lateinit var photoPill: LinearLayout
        lateinit var photoThumbView: ImageView
        lateinit var removePhoto: ImageView
        lateinit var photoNameView: TextView
        lateinit var voiceBox: FrameLayout
        lateinit var dictateTool: View
        lateinit var sendBtnBox: FrameLayout
        lateinit var sendBtnIcon: ImageView
        lateinit var popupScroll: HorizontalScrollView
        lateinit var popupRow: LinearLayout

        lateinit var toolButton: FrameLayout
        lateinit var tools: LinearLayout

        fun setTools(open: Boolean) {
            popupScroll.visibility = View.GONE
            tools.visibility = if (open) View.VISIBLE else View.GONE
            toolButton.isSelected = open
            toolButton.contentDescription = if (open) "Close tools" else "Message tools"
            toolButton.tooltipText = toolButton.contentDescription
            toolButton.background = tileHighlight((if (open) chrome.selection else chrome.pill).toArgb())
            val icon = toolButton.getChildAt(0)
            val angle = if (open) 45f else 0f
            icon.animate().cancel()
            if (com.ghostnshell.mobile.shellMotionEnabled() && icon.isShown) {
                icon.animate().rotation(angle).setDuration(165L).start()
            } else icon.rotation = angle
            if (open) tools.revealConversation(dp)
        }

        fun closeTools() = setTools(false)

        fun TextView.styleSuggestion() {
            setTextColor(chrome.ink.toArgb())
            background = OverlayVectorIcons.glassCardBackground(chrome.pill.toArgb(), PhoneControl.BUTTON_RADIUS * dp)
        }

        fun syncSendButton() {
            val ready = chatInput.text.isNotBlank() || OverlayAttachmentState.hasAttachment()
            val listening = isMicListeningNow && !isStreamingNow
            val state = Triple(chrome, ready, isStreamingNow to listening)
            if (sendBtnBox.tag == state) return
            sendBtnBox.tag = state
            val sending = (ready && !listening) || isStreamingNow
            val toggle = sendBtnBox.visibility == View.VISIBLE
            sendBtnBox.isEnabled = sending
            sendBtnBox.visibility = if (sending) View.VISIBLE else View.GONE
            voiceBox.visibility = if (sending) View.GONE else View.VISIBLE
            dictateTool.visibility = if (ready && !isStreamingNow && !listening) View.VISIBLE else View.GONE
            val micFill = if (listening) chrome.danger.copy(alpha = .13f) else chrome.pill
            voiceBox.background = InsetDrawable(OverlayVectorIcons.circleBackground(micFill.toArgb()), (3 * dp).toInt())
            if (toggle != sending) (if (sending) sendBtnBox else voiceBox).revealConversation(dp)
            sendBtnBox.contentDescription = if (isStreamingNow) "Stop" else "Send"
            val fill = when {
                isStreamingNow -> chrome.danger.copy(alpha = .18f)
                ready -> chrome.ink
                else -> chrome.pill
            }
            val ink = when {
                isStreamingNow -> chrome.danger
                ready -> chrome.elevated
                else -> chrome.secondary
            }
            val glyph = if (isStreamingNow) OverlayVectorIcons.Glyph.STOP else OverlayVectorIcons.Glyph.SEND
            val size = if (isStreamingNow) 14 else 23
            sendBtnBox.background = InsetDrawable(OverlayVectorIcons.circleBackground(fill.toArgb()), (3 * dp).toInt())
            sendBtnIcon.setImageDrawable(OverlayVectorIcons.icon(glyph, ink.toArgb(), (size * dp).toInt()))
        }

        fun addSuggestion(label: String, token: String, onSelect: () -> Unit) {
            popupRow.addView(TextView(context).apply {
                text = label
                contentDescription = "$label, $token"
                tooltipText = token
                textSize = 14f
                typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
                minimumHeight = (48 * dp).toInt()
                gravity = Gravity.CENTER
                styleSuggestion()
                setPadding((16 * dp).toInt(), (5 * dp).toInt(), (16 * dp).toInt(), (5 * dp).toInt())
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT,
                ).apply { marginEnd = (6 * dp).toInt() }
                setOnClickListener {
                    onUserActivity()
                    popupScroll.visibility = View.GONE
                    onSelect()
                }
            })
        }

        fun showSuggestions(prefix: String) {
            popupRow.removeAllViews()
            val mention = prefix.startsWith("@")
            if (mention) {
                val query = prefix.drop(1)
                for (name in mentionCandidatesProvider().filter { it.startsWith(query, true) }) {
                    val title = name.removeSuffix("_24fps").split('_').joinToString(" ") { it.replaceFirstChar(Char::uppercase) }
                    addSuggestion(if (name == "ghostshell") "GhostShell" else title, "@$name") {
                        val draft = chatInput.text.toString()
                        val rest = if (draft.trimStart().startsWith("@")) draft.trimStart().substringAfter(" ", "") else draft
                        val next = "@$name $rest"
                        chatInput.setText(next)
                        chatInput.setSelection(next.length)
                    }
                }
            } else {
                val typed = chatInput.text.toString().trimStart()
                if (typed.isNotBlank() && !typed.startsWith("/")) {
                    android.widget.Toast.makeText(context, "Send your draft first.", android.widget.Toast.LENGTH_SHORT).show()
                    return
                }
                for ((cmd, label) in SLASH_COMMAND_SPECS) {
                    if (!cmd.startsWith(prefix, true) || cmd.equals(prefix, true)) continue
                    addSuggestion(label, cmd) {
                        chatInput.setText("$cmd ")
                        chatInput.setSelection(chatInput.length())
                    }
                }
            }
            popupScroll.scrollTo(0, 0)
            popupScroll.visibility = if (popupRow.childCount == 0) View.GONE else View.VISIBLE
        }

        val toolbarIcons = mutableListOf<Pair<ShellIconView, OverlayVectorIcons.Glyph>>()

        fun refreshToolbar() {
            for ((icon, glyph) in toolbarIcons) {
                val sharing = glyph == OverlayVectorIcons.Glyph.SCREENSHARE
                val active = sharing && isLiveShareNow
                if (sharing) {
                    val tile = icon.parent as FrameLayout
                    tile.contentDescription = if (active) "Stop sharing" else "Share screen"
                    tile.tooltipText = tile.contentDescription
                    tile.isSelected = active
                    tile.background = if (active) tileHighlight(chrome.selection.toArgb()) else null
                }
                icon.setGlyph(glyph, if (active) chrome.accent.toArgb() else secondaryInk(), (24 * dp).toInt(), active)
            }
        }
        fun makeToolbarIconBtn(glyph: OverlayVectorIcons.Glyph, desc: String, onClick: () -> Unit): FrameLayout {
            val iconSz = (24 * dp).toInt()
            val iv = ShellIconView(context).apply {
                setGlyph(glyph, secondaryInk(), iconSz, false)
                toolbarIcons.add(this to glyph)
                if (glyph == OverlayVectorIcons.Glyph.MIC) {
                    tag = desc
                    composerMics.add(this)
                }
            }
            return FrameLayout(context).apply {
                val sz = (TrayMetrics.TARGET * dp).toInt()
                layoutParams = LinearLayout.LayoutParams(sz, sz)
                contentDescription = desc
                tooltipText = desc
                addView(iv, FrameLayout.LayoutParams(iconSz, iconSz, Gravity.CENTER))
                setOnHoverListener { v, ev ->
                    when (ev.actionMasked) {
                        MotionEvent.ACTION_HOVER_ENTER -> v.background = tileHighlight(chrome.hover.toArgb())
                        MotionEvent.ACTION_HOVER_EXIT -> if (v.isSelected) {
                            v.background = tileHighlight(chrome.selection.toArgb())
                        } else if (glyph == OverlayVectorIcons.Glyph.PLUS) {
                            v.background = tileHighlight(chrome.pill.toArgb())
                        } else if (v === voiceBox) {
                            v.background = InsetDrawable(OverlayVectorIcons.circleBackground(chrome.pill.toArgb()), (3 * dp).toInt())
                        } else v.background = null
                    }
                    false
                }
                setOnClickListener {
                    onUserActivity()
                    onClick()
                }
            }
        }

        val sharingStatus = TextView(context).apply {
            text = "Sharing screen  ·  Stop"
            contentDescription = "Stop sharing screen"
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            gravity = Gravity.CENTER
            minimumHeight = (48 * dp).toInt()
            textSize = 14f
            visibility = View.GONE
            setOnClickListener { if (isLiveShareNow) onSensoryPort(ShellOverlayView.MultimodalPort.LIVE_SCREENSHARE) }
        }
        fun syncSharingStatus() {
            sharingStatus.visibility = if (isLiveShareNow) View.VISIBLE else View.GONE
            sharingStatus.setTextColor(chrome.selectedText.toArgb())
            sharingStatus.background = tileHighlight(chrome.selection.toArgb())
        }
        val chatRow = object : ConversationSwipe(context, down = true, dismiss = {
            closeTools()
            onToggleChat(false)
        }) {
            override fun allowSwipe(ev: MotionEvent): Boolean =
                !chatInput.hasSelection() && !chatInput.canScrollVertically(-1) && !chatInput.canScrollVertically(1)

            override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
                if (ev.actionMasked == MotionEvent.ACTION_OUTSIDE) {
                    onOutsideTouch(ev.downTime)
                    return false
                }
                onUserActivity()
                return super.dispatchTouchEvent(ev)
            }
        }.apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
            val inset = (8 * dp).toInt()
            setPadding(inset, inset, inset, inset)

            addView(sharingStatus)

            // Interactive `/slash` & `@mention` Popup Strip
            popupScroll = HorizontalScrollView(context).apply {
                isHorizontalScrollBarEnabled = false
                visibility = View.GONE
                setPadding(0, 0, 0, (6 * dp).toInt())
                popupRow = LinearLayout(context).apply {
                    orientation = LinearLayout.HORIZONTAL
                }
                addView(popupRow)
            }
            addView(popupScroll)

            // Attachment Preview Chip Row (`photoPill`)
            photoPill = LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                visibility = View.GONE
                val cph = (8 * dp).toInt()
                val cpv = (2 * dp).toInt()
                setPadding(cph, cpv, cpv, cpv)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                ).apply { bottomMargin = (8 * dp).toInt() }

                photoThumbView = ImageView(context).apply {
                    val sz = (40 * dp).toInt()
                    layoutParams = LinearLayout.LayoutParams(sz, sz)
                    background = OverlayVectorIcons.glassCardBackground(chrome.spine.toArgb(), 9 * dp)
                    clipToOutline = true
                    scaleType = ImageView.ScaleType.CENTER_CROP
                }
                addView(photoThumbView)
                photoNameView = TextView(context).apply {
                    maxLines = 1
                    ellipsize = android.text.TextUtils.TruncateAt.END
                    text = "Attached"
                    textSize = 15f
                    setPadding((8 * dp).toInt(), 0, (8 * dp).toInt(), 0)
                }
                addView(photoNameView, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
                removePhoto = ShellIconView(context, followParent = false).apply {
                    contentDescription = "Remove attachment"
                    layoutParams = LinearLayout.LayoutParams((48 * dp).toInt(), (48 * dp).toInt())
                    scaleType = ImageView.ScaleType.CENTER
                    setOnClickListener {
                        onUserActivity()
                        onClearAttachment()
                    }
                }
                addView(removePhoto)
            }
            addView(photoPill)

            // Auto-growing borderless `EditText` (`1..4` lines)
            chatInput = EditText(context).apply {
                hint = "Message"
                contentDescription = "Message"
                textSize = 17f
                setLineSpacing(2 * dp, 1f)
                background = null
                minLines = 1
                maxLines = 4
                inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES or InputType.TYPE_TEXT_FLAG_MULTI_LINE
                imeOptions = EditorInfo.IME_ACTION_SEND or EditorInfo.IME_FLAG_NO_EXTRACT_UI
                setPadding((7 * dp).toInt(), (11 * dp).toInt(), (8 * dp).toInt(), (11 * dp).toInt())
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                )
                addTextChangedListener(object : TextWatcher {
                    override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
                    override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
                    override fun afterTextChanged(s: Editable?) {
                        syncSendButton()
                        if (suppressDraftWatcher) return
                        val cur = s?.toString().orEmpty()
                        onDraftChanged(cur)
                        val trimmed = cur.trimStart()
                        when {
                            trimmed.startsWith("/") && (!trimmed.contains(' ') || trimmed.startsWith("/all ")) -> showSuggestions(trimmed)
                            trimmed.startsWith("@") && !trimmed.contains(' ') -> showSuggestions(trimmed)
                            else -> popupScroll.visibility = View.GONE
                        }
                    }
                })
                setOnEditorActionListener { _, actionId, _ ->
                    if (actionId == EditorInfo.IME_ACTION_SEND || actionId == EditorInfo.IME_ACTION_DONE) {
                        val msg = text?.toString()?.trim().orEmpty()
                        if (!isMicListeningNow && !isStreamingNow && (msg.isNotEmpty() || OverlayAttachmentState.hasAttachment())) {
                            popupScroll.visibility = View.GONE
                            onSendChat(msg.ifEmpty { "Look at this photo" }, this)
                        }
                        true
                    } else {
                        false
                    }
                }
            }
            // Keep the whole row inside a 320dp phone, even with an IME and attachment.
            tools = LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                visibility = View.GONE
                fun tool(name: String, glyph: OverlayVectorIcons.Glyph, callback: () -> Unit) {
                    val button = makeToolbarIconBtn(glyph, name) {
                        closeTools()
                        callback()
                    }
                    if (glyph == OverlayVectorIcons.Glyph.MIC) dictateTool = button
                    addView(button, LinearLayout.LayoutParams(0, (TrayMetrics.TARGET * dp).toInt(), 1f))
                }
                tool("Attach photo", OverlayVectorIcons.Glyph.CLIP) { onSensoryPort(ShellOverlayView.MultimodalPort.PHOTO_FILE_ATTACH) }
                tool("Share screen", OverlayVectorIcons.Glyph.SCREENSHARE) { onSensoryPort(ShellOverlayView.MultimodalPort.LIVE_SCREENSHARE) }
                tool("Dictate into message", OverlayVectorIcons.Glyph.MIC) { onSensoryPort(ShellOverlayView.MultimodalPort.MIC_VOICE) }
                tool("Mention a shell", OverlayVectorIcons.Glyph.AT_SIGN) { showSuggestions("@") }
                tool("Quick actions", OverlayVectorIcons.Glyph.SIGNATURE) { showSuggestions("/") }
            }
            addView(tools)
            addView(LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                minimumHeight = (TrayMetrics.TARGET * dp).toInt()
                addView(makeToolbarIconBtn(OverlayVectorIcons.Glyph.CHEVRON_DOWN, "Minimize") {
                    closeTools()
                    onToggleChat(false)
                })
                toolButton = makeToolbarIconBtn(OverlayVectorIcons.Glyph.PLUS, "Message tools") {
                    setTools(tools.visibility != View.VISIBLE)
                    refreshToolbar()
                }
                addView(toolButton)
                addView(chatInput, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
                voiceBox = makeToolbarIconBtn(OverlayVectorIcons.Glyph.MIC, "Voice input") {
                    closeTools()
                    onSensoryPort(ShellOverlayView.MultimodalPort.MIC_VOICE)
                }
                addView(voiceBox)

                sendBtnIcon = ShellIconView(context)
                sendBtnBox = FrameLayout(context).apply {
                    val sz = (TrayMetrics.TARGET * dp).toInt()
                    layoutParams = LinearLayout.LayoutParams(sz, sz)
                    contentDescription = "Send"
                    addView(sendBtnIcon, FrameLayout.LayoutParams((26 * dp).toInt(), (26 * dp).toInt(), Gravity.CENTER))
                    setOnClickListener {
                        onUserActivity()
                        if (isStreamingNow) {
                            onStopGeneration()
                        } else {
                            val msg = chatInput.text?.toString()?.trim().orEmpty()
                            if (!isMicListeningNow && !isStreamingNow && (msg.isNotEmpty() || OverlayAttachmentState.hasAttachment())) {
                                popupScroll.visibility = View.GONE
                                onSendChat(msg.ifEmpty { "Look at this photo" }, chatInput)
                            }
                        }
                    }
                }
                addView(sendBtnBox)
                syncSendButton()
            })
        }

        val setExpandedModeUi: (String?) -> Unit = { rawMode ->
            val norm = when (rawMode?.trim()?.lowercase()) {
                "vision" -> "vision"
                "settings", "controls" -> "settings"
                else -> null
            }
            if (activeExpandedMode != norm) {
                activeExpandedMode = norm
                syncTwoToneSurfacesAndOrder()
            }
        }

        val setWingSide: (Boolean) -> Unit = { leftSide ->
            if (isLeftWingSide != leftSide) {
                isLeftWingSide = leftSide
                syncTwoToneSurfacesAndOrder()
            }
        }

        val updateTalkUnreadBadge: (Int) -> Unit = { unread ->
            if (trayUnread != unread) {
                trayUnread = unread
                refreshAllTileVisuals()
            }
            if (unread > 0) {
                talkUnreadBadge.text = OverlayVectorIcons.formatCompactBadgeCount(unread)
                talkUnreadBadge.visibility = View.VISIBLE
            } else {
                talkUnreadBadge.visibility = View.GONE
            }
        }

        val syncDraftInput: (String) -> Unit = { draft ->
            val cur = chatInput.text?.toString().orEmpty()
            if (cur != draft && !chatInput.hasFocus()) {
                suppressDraftWatcher = true
                chatInput.setText(draft)
                chatInput.setSelection(draft.length)
                suppressDraftWatcher = false
            }
        }

        val updateCompanionToggleStates: (Boolean, Boolean, Boolean, Boolean, String?) -> Unit = { pinned, lighting, liveShare, micActive, themeName ->
            val next = FloatingChrome.forName(themeName)
            val sharingChanged = isLiveShareNow != liveShare
            isPinnedNow = pinned
            isLightingNow = lighting
            isLiveShareNow = liveShare
            val micChanged = isMicListeningNow != micActive
            isMicListeningNow = micActive
            if (micChanged) syncSendButton()
            micDotView.visibility = if (micActive) View.VISIBLE else View.GONE
            val themeChanged = !themeApplied || next != chrome
            chrome = next
            if (themeChanged || sharingChanged) {
                syncSharingStatus()
                refreshToolbar()
            }
            if (themeChanged) {
                themeApplied = true
                talkUnreadBadge.styleUnread(dp, chrome.light, chrome.spine.toArgb())
                chatRow.background = OverlayVectorIcons.glassCardBackground(chrome.elevated.toArgb(), PhoneControl.COMPOSER_RADIUS * dp)
                microTooltip.background = OverlayVectorIcons.glassCardBackground(chrome.elevated.toArgb(), 12 * dp)
                microTooltip.setTextColor(chrome.ink.toArgb())
                photoPill.background = OverlayVectorIcons.glassCardBackground(chrome.pill.toArgb(), PhoneControl.BUTTON_RADIUS * dp)
                photoThumbView.background = OverlayVectorIcons.glassCardBackground(chrome.spine.toArgb(), 9 * dp)
                photoNameView.setTextColor(chrome.ink.toArgb())
                removePhoto.setImageDrawable(OverlayVectorIcons.icon(OverlayVectorIcons.Glyph.CLOSE, secondaryInk(), (21 * dp).toInt()))
                for (i in 0 until popupRow.childCount) (popupRow.getChildAt(i) as? TextView)?.styleSuggestion()
                chatInput.setHintTextColor(secondaryInk())
                chatInput.setTextColor(chrome.ink.toArgb())
                toolButton.background = tileHighlight((if (toolButton.isSelected) chrome.selection else chrome.pill).toArgb())
                chatInput.highlightColor = chrome.selection.toArgb()
                syncSendButton()
                syncTwoToneSurfacesAndOrder()
            } else {
                refreshAllTileVisuals()
            }
        }

        val updateAttachment: () -> Unit = {
            val thumb = OverlayAttachmentState.thumbnailBitmap
            if (thumb != null && !thumb.isRecycled) {
                photoThumbView.setImageBitmap(thumb)
                photoNameView.text = OverlayAttachmentState.filename ?: "Photo attached"
                photoPill.visibility = View.VISIBLE
            } else {
                photoPill.visibility = View.GONE
            }
            syncSendButton()
        }

        val updateStream: (Boolean) -> Unit = { streaming ->
            isStreamingNow = streaming
            syncSendButton()
        }

        val updateMic: (Boolean) -> Unit = { listening ->
            isMicListeningNow = listening
            syncSendButton()
            micDotView.visibility = if (listening) View.VISIBLE else View.GONE
            refreshAllTileVisuals()
        }

        val updateSize: (Float) -> Unit = { scale ->
            currentSizeScale = scale.coerceIn(0.01f, 2.50f)
        }

        updateCompanionToggleStates(isPinnedNow, isLightingNow, isLiveShareNow, isMicListeningNow, null)
        return OverlayTrayWidgets(
            root = root,
            buttonBarContainer = wingShellBar,
            spineColumn = spineColumn,
            drawerContainer = drawerContainer,
            visionGrid = visionGrid,
            settingsGrid = settingsGrid,
            collapseTools = { closeTools() },
            hintLabel = microTooltip,
            chatRow = chatRow,
            benchScroll = benchScroll,
            chatInput = chatInput,
            setExpandedModeUi = setExpandedModeUi,
            setWingSide = setWingSide,
            updateTalkUnreadBadge = updateTalkUnreadBadge,
            syncDraftInput = syncDraftInput,
            updateCompanionToggleStates = updateCompanionToggleStates,
            refreshBespokeActions = { _ -> },
            updateAttachmentPreview = updateAttachment,
            updateStreamingState = updateStream,
            updateMicState = updateMic,
            updateVisionStatus = { live, recording ->
                if (isLiveShareNow != live) {
                    isLiveShareNow = live
                    syncSharingStatus()
                    refreshToolbar()
                }
                isRecordingNow = recording
                refreshAllTileVisuals()
            },
            updateSizeReadout = updateSize,
        )
    }
}
