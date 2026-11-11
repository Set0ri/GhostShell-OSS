package com.ghostnshell.overlay

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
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
    val statusLabel: TextView,
    val chatReplyView: TextView,
    val chatRow: LinearLayout,
    val benchScroll: HorizontalScrollView,
    val chatInput: EditText,
    val setExpandedModeUi: (String?) -> Unit,
    val setWingSide: (Boolean) -> Unit,
    val updateTalkUnreadBadge: (Int) -> Unit,
    val syncDraftInput: (String) -> Unit,
    val updateCompanionToggleStates: (Boolean, Boolean, Boolean, Boolean, String?) -> Unit,
    val refreshBespokeActions: (String) -> Unit,
    val updateAttachmentPreview: () -> Unit,
    val updateStreamingState: (Boolean) -> Unit,
    val updateMicState: (Boolean) -> Unit,
    val updateVisionStatus: (String, Boolean, Int, Boolean) -> Unit,
    val updateSizeReadout: (Float) -> Unit,
)

/**
 * L1a Standalone Small Filled Vector Notification Bubble (`OverlayNotificationBubbleView`).
 *
 * - Borderless `28x27.dp` sculpted filled chat-bubble silhouette above head crown (NO outer pill wrapper!)
 * - 3 wave-breathing inner dots, subtle expanding pulse ring, squish-pop entrance animation,
 *   and circular emerald count badge (`1..9`, `9+`).
 * - Clicking calls `ui.bubble_click` -> opens standalone `L2` Speech Modal (`chatOpen = false`).
 */
class OverlayNotificationBubbleView(
    context: Context,
    private val dp: Float,
    onBubbleClick: () -> Unit,
) : LinearLayout(context) {

    val countBadgeView: TextView
    internal var notifScale: Float = 1.0f
    private var unreadCount: Int = 1
    private var currentThemeName: String? = "Obsidian"
    private val shadowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val bubblePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val pulsePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 1.4f * dp
    }
    private val dotPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val silhouettePath = Path()
    private val shadowPath = Path()

    fun currentPalette(): OverlayVectorIcons.NotificationBubblePalette =
        OverlayVectorIcons.resolveNotificationBubblePalette(currentThemeName)

    fun updateShellSizeDp(shellSizeDp: Float) {
        val nextScale = (shellSizeDp / 60f).coerceAtLeast(0.3f).pow(0.38f).coerceIn(0.86f, 1.44f)
        if (abs(nextScale - notifScale) < 0.01f) return
        notifScale = nextScale
        syncBadgeMetrics()
        requestLayout()
        invalidate()
    }

    private fun syncBadgeMetrics() {
        val s = dp * notifScale
        minimumWidth = (34f * s).toInt()
        minimumHeight = (32f * s).toInt()
        val isMultiChar = countBadgeView.text.length > 1
        countBadgeView.textSize = (if (isMultiChar) 8.3f else 9.5f) * notifScale
        val badgeW = ((if (isMultiChar) 17.5f else 16f) * s).toInt()
        val badgeH = (16f * s).toInt()
        countBadgeView.minimumWidth = badgeW
        countBadgeView.minimumHeight = badgeH
        countBadgeView.setPadding((3f * s).toInt(), 0, (3f * s).toInt(), 0)
        countBadgeView.layoutParams = LayoutParams(LayoutParams.WRAP_CONTENT, badgeH)
    }

    private val waveRunnable = object : Runnable {
        override fun run() {
            if (visibility == View.VISIBLE && isAttachedToWindow) {
                invalidate()
                postDelayed(this, 48L)
            }
        }
    }

    init {
        orientation = HORIZONTAL
        gravity = Gravity.TOP or Gravity.END
        setWillNotDraw(false)
        clipChildren = false
        clipToPadding = false
        background = null // Strictly borderless, zero outer pill wrapper!
        minimumWidth = (34 * dp).toInt()
        minimumHeight = (32 * dp).toInt()
        visibility = View.GONE

        countBadgeView = TextView(context).apply {
            text = "1"
            setTextColor(Color.WHITE)
            textSize = 9.5f
            gravity = Gravity.CENTER
            minimumWidth = (16 * dp).toInt()
            minimumHeight = (16 * dp).toInt()
            background = OverlayVectorIcons.glassCardBackground(OverlayVectorIcons.EMERALD_BADGE, 999f)
            setPadding((3f * dp).toInt(), 0, (3f * dp).toInt(), 0)
            layoutParams = LayoutParams(LayoutParams.WRAP_CONTENT, (16 * dp).toInt())
        }
        addView(countBadgeView)

        setOnClickListener { onBubbleClick() }
    }

    fun updateUnread(count: Int, shouldShow: Boolean, themeName: String? = null) {
        unreadCount = count.coerceIn(0, 2)
        if (!themeName.isNullOrBlank()) {
            currentThemeName = themeName
        }
        if (!shouldShow || unreadCount <= 0) {
            removeCallbacks(waveRunnable)
            visibility = View.GONE
            return
        }
        countBadgeView.text = OverlayVectorIcons.formatCompactBadgeCount(unreadCount)
        syncBadgeMetrics()
        if (visibility != View.VISIBLE) {
            visibility = View.VISIBLE
            scaleX = 0.68f
            scaleY = 0.68f
            animate()
                .scaleX(1.0f)
                .scaleY(1.0f)
                .setDuration(220L)
                .setInterpolator(OvershootInterpolator(1.32f))
                .start()
            post(waveRunnable)
        } else {
            invalidate()
        }
    }

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        super.onMeasure(widthMeasureSpec, heightMeasureSpec)
        val s = dp * notifScale
        val w = maxOf(measuredWidth, (34f * s).toInt())
        val h = maxOf(measuredHeight, (32f * s).toInt())
        setMeasuredDimension(w, h)
    }

    override fun onDetachedFromWindow() {
        removeCallbacks(waveRunnable)
        super.onDetachedFromWindow()
    }

    override fun onDraw(canvas: Canvas) {
        val nowMs = SystemClock.uptimeMillis()
        val palette = OverlayVectorIcons.resolveNotificationBubblePalette(currentThemeName)
        val s = dp * notifScale
        val bubbleW = 28f * s
        val bubbleH = 22f * s
        val left = 2f * s
        val top = 4f * s
        val right = left + bubbleW
        val bottom = top + bubbleH
        val cx = (left + right) * 0.5f
        val cy = (top + bottom) * 0.5f

        // 1. Subtle theme-accent expanding pulse ring
        val pulsePhase = ((nowMs % 2400L) / 2400f)
        val pulseAlpha = ((1f - pulsePhase) * 95f).toInt().coerceIn(0, 110)
        pulsePaint.strokeWidth = 1.4f * s
        pulsePaint.color = (palette.pulseRgb and 0x00FFFFFF) or (pulseAlpha shl 24)
        val expand = pulsePhase * 4.5f * s
        canvas.drawRoundRect(
            RectF(left - expand, top - expand, right + expand, bottom + expand),
            (11f * s) + expand,
            (11f * s) + expand,
            pulsePaint,
        )

        // 2. Sculpted borderless shadow + theme-matched vertical gradient silhouette (`28x27.dp * notifScale` total)
        silhouettePath.reset()
        silhouettePath.addRoundRect(RectF(left, top, right, bottom), 11f * s, 11f * s, Path.Direction.CW)
        silhouettePath.moveTo(left + 6.5f * s, bottom - 1.5f * s)
        silhouettePath.lineTo(left + 3.2f * s, top + 27f * s)
        silhouettePath.lineTo(left + 13.0f * s, bottom - 0.8f * s)
        silhouettePath.close()

        shadowPath.set(silhouettePath)
        shadowPath.offset(0f, 1.4f * s)
        shadowPaint.color = palette.shadowArgb
        canvas.drawPath(shadowPath, shadowPaint)

        bubblePaint.shader = LinearGradient(
            left,
            top,
            left,
            top + 27f * s,
            palette.fillTopArgb,
            palette.fillBottomArgb,
            Shader.TileMode.CLAMP,
        )
        canvas.drawPath(silhouettePath, bubblePaint)

        // 3. 3 high-contrast theme-ink wave-breathing horizontal dots (`cx = 9.2 / 14.0 / 18.8`, alpha >= 0.86)
        val dotRgb = palette.dotInkArgb and 0x00FFFFFF
        val t = nowMs / 210.0
        for (i in 0 until 3) {
            val phase = t - i * 0.85
            val bounce = (sin(phase).coerceAtLeast(0.0) * 1.65 * s).toFloat()
            val dotAlpha = (220 + (sin(phase) * 0.5 + 0.5) * 35).toInt().coerceIn(220, 255)
            dotPaint.color = (dotAlpha shl 24) or dotRgb
            val dx = cx + (i - 1) * 4.8f * s
            canvas.drawCircle(dx, cy - bounce, 1.65f * s, dotPaint)
        }

        super.onDraw(canvas)
    }
}

object OverlayTrayBuilder {

    /** Canonical 3-Preset Size Cycle (`75%` = `0.375f` [45dp], `100%` = `0.50f` [60dp], `145%` = `0.725f` [87dp]) */
    val CANONICAL_SIZE_PRESETS: List<Triple<String, Float, String>> = listOf(
        Triple("75%", 0.375f, "Small (75% · 45dp)"),
        Triple("100%", 0.50f, "Default (100% · 60dp)"),
        Triple("145%", 0.725f, "Large (145% · 87dp)"),
    )

    private val SLASH_COMMAND_SPECS: List<Pair<String, String>> = listOf(
        "/meat" to "Drop Pirate Meat",
        "/coin" to "Drop Gold Coin",
        "/cake" to "Drop Shortcake",
        "/snooze" to "Peaceful Zzz sleep",
        "/wake" to "Wake companion",
        "/pin" to "Pin / unpin spot",
        "/hover" to "Toggle hover modal",
        "/size" to "Cycle S / M / L size",
        "/theme" to "Switch UI theme",
        "/light" to "Toggle Living Light",
        "/signature" to "Signature move",
        "/center" to "Center on floor",
        "/clear" to "Clear chat",
    )

    fun nextCanonicalSizePreset(currentScale: Float): Triple<String, Float, String> {
        val nearestIdx = CANONICAL_SIZE_PRESETS.indices.minByOrNull { idx ->
            abs(CANONICAL_SIZE_PRESETS[idx].second - currentScale)
        } ?: 1
        return CANONICAL_SIZE_PRESETS[(nearestIdx + 1) % CANONICAL_SIZE_PRESETS.size]
    }

    fun formatCanonicalSizeLabel(scale: Float): String {
        val pctOfDefault = ((scale / 0.50f) * 100f).toInt().coerceAtLeast(2)
        val dpVal = (120f * scale).toInt().coerceAtLeast(2)
        return "${pctOfDefault}% (${dpVal}dp)"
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
        onSendChat: (String, TextView, EditText) -> Unit = { _, _, _ -> },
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
        onOutsideTouch: () -> Unit = {},
        mentionCandidatesProvider: () -> List<String> = { listOf("ghostshell", "aria", "luffy") },
    ): OverlayTrayWidgets {
        @Suppress("UNUSED_PARAMETER")
        val legacyHooks = Triple(onCloseTray, onZenMode, Triple(onSelectAction, onVisionCommand, onPerfCommand to onBehaviorSelect))

        val uiHandler = Handler(Looper.getMainLooper())
        val wingHeightPx = (126 * dp).toInt()
        val spineWidthPx = (46 * dp).toInt()
        val visionDrawerWidthPx = (132 * dp).toInt()
        val settingsDrawerWidthPx = (172 * dp).toInt()
        val outerCornerPx = 18f * dp

        var activeExpandedMode: String? = null // null | "vision" | "settings"
        var isLeftWingSide = false
        var isLightTheme = false
        var isPinnedNow = false
        var isLightingNow = true
        var isLiveShareNow = false
        var isMicListeningNow = false
        var currentSizeScale = 0.50f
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

        val allInteractiveIcons = ArrayList<Pair<ImageView, OverlayVectorIcons.Glyph>>()

        val hideTooltipRunnable = Runnable { microTooltip.visibility = View.GONE }
        fun showMicroTooltip(label: String) {
            onUserActivity()
            microTooltip.text = label
            microTooltip.visibility = View.VISIBLE
            uiHandler.removeCallbacks(hideTooltipRunnable)
            uiHandler.postDelayed(hideTooltipRunnable, 1450L)
        }

        /**
         * Builds a strictly zero-resting-circle tile (`background = null` at rest;
         * circular/squircle highlight appears ONLY when `isActive`, `isHovered`, or `isPressed`!).
         */
        fun makeIconTile(
            glyph: OverlayVectorIcons.Glyph,
            tooltipText: () -> String,
            tileSizeDp: Float = 36f,
            iconSizeDp: Float = 18f,
            isDanger: Boolean = false,
            isActiveProvider: () -> Boolean = { false },
            onClick: () -> Unit,
        ): FrameLayout {
            var hovered = false
            var pressed = false
            val iconSzPx = (iconSizeDp * dp).toInt()
            val iconView = ImageView(context).apply {
                val baseTint = if (isDanger) Color.rgb(248, 113, 113) else Color.rgb(241, 245, 249)
                setImageDrawable(OverlayVectorIcons.icon(glyph, baseTint, iconSzPx))
            }
            allInteractiveIcons.add(iconView to glyph)

            val frame = FrameLayout(context).apply {
                val sz = (tileSizeDp * dp).toInt()
                layoutParams = LinearLayout.LayoutParams(sz, sz)
                background = null // NO resting icon circle!
                addView(iconView, FrameLayout.LayoutParams(iconSzPx, iconSzPx, Gravity.CENTER))
            }

            fun syncTileVisual() {
                val active = isActiveProvider()
                frame.background = when {
                    active -> OverlayVectorIcons.glassCardBackground(
                        if (isDanger) OverlayVectorIcons.DANGER_RED else OverlayVectorIcons.ACCENT_INDIGO,
                        11f * dp,
                    )
                    pressed -> OverlayVectorIcons.glassCardBackground(
                        if (isDanger) Color.argb(120, 239, 68, 68) else Color.argb(72, 255, 255, 255),
                        11f * dp,
                    )
                    hovered -> OverlayVectorIcons.glassCardBackground(
                        if (isDanger) Color.argb(82, 239, 68, 68) else Color.argb(46, 255, 255, 255),
                        11f * dp,
                    )
                    else -> null // Strictly transparent at rest!
                }
                val tint = when {
                    active -> Color.WHITE
                    isDanger -> Color.rgb(248, 113, 113)
                    isLightTheme -> Color.rgb(15, 23, 42)
                    else -> Color.rgb(241, 245, 249)
                }
                iconView.setImageDrawable(OverlayVectorIcons.icon(glyph, tint, iconSzPx))
            }

            frame.tag = ::syncTileVisual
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
                        syncTileVisual()
                    }
                    MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                        pressed = false
                        syncTileVisual()
                    }
                }
                false
            }
            frame.setOnLongClickListener {
                showMicroTooltip(tooltipText())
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
            fun invokeTag(v: View) {
                @Suppress("UNCHECKED_CAST")
                (v.tag as? (() -> Unit))?.invoke()
                if (v is android.view.ViewGroup) {
                    for (i in 0 until v.childCount) invokeTag(v.getChildAt(i))
                }
            }
            invokeTag(wingShellBar)
        }

        fun syncTwoToneSurfacesAndOrder() {
            val spineFill = if (isLightTheme) OverlayVectorIcons.LIGHT_SPINE else OverlayVectorIcons.DARK_SPINE
            val drawerFill = if (isLightTheme) OverlayVectorIcons.LIGHT_DRAWER else OverlayVectorIcons.DARK_DRAWER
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

        // --- 1. `46x126.dp` Darker Vertical Spine (`Talk`, `Vision`, 8-Tooth Gear `Settings`) ---
        spineColumn = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(spineWidthPx, wingHeightPx)
            val vp = (5 * dp).toInt()
            setPadding(0, vp, 0, vp)

            talkSpineBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.CHAT,
                tooltipText = { "Talk" },
                tileSizeDp = 36f,
                iconSizeDp = 18f,
            ) {
                onRailTalkClick()
            }
            talkUnreadBadge = TextView(context).apply {
                text = "1"
                setTextColor(Color.WHITE)
                textSize = 9f
                gravity = Gravity.CENTER
                minimumWidth = (14 * dp).toInt()
                minimumHeight = (14 * dp).toInt()
                background = OverlayVectorIcons.glassCardBackground(OverlayVectorIcons.EMERALD_BADGE, 999f)
                setPadding((3 * dp).toInt(), 0, (3 * dp).toInt(), 0)
                visibility = View.GONE
                layoutParams = FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.WRAP_CONTENT,
                    (14 * dp).toInt(),
                    Gravity.TOP or Gravity.END,
                ).apply {
                    topMargin = (2 * dp).toInt()
                    marginEnd = (2 * dp).toInt()
                }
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
            addView(talkSpineBtn, LinearLayout.LayoutParams((36 * dp).toInt(), (36 * dp).toInt()).apply {
                bottomMargin = (4 * dp).toInt()
            })

            visionSpineBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.EYE,
                tooltipText = { "Vision & Capture" },
                tileSizeDp = 36f,
                iconSizeDp = 18f,
                isActiveProvider = { activeExpandedMode == "vision" },
            ) {
                val next = if (activeExpandedMode == "vision") null else "vision"
                activeExpandedMode = next
                syncTwoToneSurfacesAndOrder()
                onToggleBench(next != null)
                onSetExpandedMode(next)
            }
            addView(visionSpineBtn, LinearLayout.LayoutParams((36 * dp).toInt(), (36 * dp).toInt()).apply {
                bottomMargin = (4 * dp).toInt()
            })

            settingsSpineBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.SETTINGS,
                tooltipText = { "Settings" },
                tileSizeDp = 36f,
                iconSizeDp = 18f,
                isActiveProvider = { activeExpandedMode == "settings" },
            ) {
                val next = if (activeExpandedMode == "settings") null else "settings"
                activeExpandedMode = next
                syncTwoToneSurfacesAndOrder()
                onToggleBench(next != null)
                onSetExpandedMode(next)
            }
            addView(settingsSpineBtn, LinearLayout.LayoutParams((36 * dp).toInt(), (36 * dp).toInt()))
        }

        // --- 2A. Outward-Expanding `Vision` Drawer (`2x3` Grid, `132x126.dp`, NO Close Button) ---
        visionGrid = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            visibility = View.GONE
            layoutParams = FrameLayout.LayoutParams(visionDrawerWidthPx, wingHeightPx)
            val p = (6 * dp).toInt()
            setPadding(p, p, p, p)

            voiceTileBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.MIC,
                tooltipText = { "Voice" },
                tileSizeDp = 36f,
                isActiveProvider = { isMicListeningNow },
            ) { onSensoryPort(ShellOverlayView.MultimodalPort.MIC_VOICE) }

            val snapTileBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.CAMERA,
                tooltipText = { "Snap Screenshot" },
                tileSizeDp = 36f,
            ) { onSensoryPort(ShellOverlayView.MultimodalPort.SCREENSHOT) }

            val attachTileBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.CLIP,
                tooltipText = { "Attach File" },
                tileSizeDp = 36f,
            ) { onSensoryPort(ShellOverlayView.MultimodalPort.PHOTO_FILE_ATTACH) }

            liveShareTileBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.SCREENSHARE,
                tooltipText = { "Live Share" },
                tileSizeDp = 36f,
                isActiveProvider = { isLiveShareNow },
            ) { onSensoryPort(ShellOverlayView.MultimodalPort.LIVE_SCREENSHARE) }

            val clipTileBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.VIDEO,
                tooltipText = { "Record Clip" },
                tileSizeDp = 36f,
            ) { onSensoryPort(ShellOverlayView.MultimodalPort.SCREEN_RECORDING) }

            val scanTileBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.SCAN,
                tooltipText = { "Scan Screen" },
                tileSizeDp = 36f,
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
                        addView(tile, LinearLayout.LayoutParams((54 * dp).toInt(), (36 * dp).toInt()).apply {
                            if (cIdx == 0) marginEnd = (6 * dp).toInt()
                            if (rIdx < 2) bottomMargin = (2 * dp).toInt()
                        })
                    }
                })
            }
        }

        // --- 2B. Outward-Expanding `Settings` Drawer (`3x3` Grid, `172x126.dp`, NO Close Button) ---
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
                tileSizeDp = 36f,
            ) { onSignatureMove() }

            pinTileBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.PIN,
                tooltipText = { if (isPinnedNow) "Unpin" else "Pin" },
                tileSizeDp = 36f,
                isActiveProvider = { isPinnedNow },
            ) { onDockCommand("pin") }

            val snoozeBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.MOON,
                tooltipText = { "Snooze" },
                tileSizeDp = 36f,
            ) { onDockCommand("snooze") }

            val sizeCycleBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.SIZE_SCALE,
                tooltipText = { "Size · ${formatCanonicalSizeLabel(currentSizeScale)}" },
                tileSizeDp = 36f,
            ) {
                val (_, nextScale, toastLbl) = nextCanonicalSizePreset(currentSizeScale)
                currentSizeScale = nextScale
                showMicroTooltip("Size: $toastLbl")
                onSetSizeScale(nextScale)
            }

            lightTileBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.SPARK,
                tooltipText = { if (isLightingNow) "Living Light: ON" else "Living Light: OFF" },
                tileSizeDp = 36f,
                isActiveProvider = { isLightingNow },
            ) { onDockCommand("toggle_shell_lighting") }

            val themeBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.PALETTE,
                tooltipText = { "Switch Theme" },
                tileSizeDp = 36f,
            ) { onCycleTheme() }

            val treatBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.TREAT,
                tooltipText = { "Drop Treat" },
                tileSizeDp = 36f,
            ) { onDropTreat() }

            val centerBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.CENTER,
                tooltipText = { "Center" },
                tileSizeDp = 36f,
            ) { onDockCommand("center") }

            val dismissBtn = makeIconTile(
                glyph = OverlayVectorIcons.Glyph.POWER,
                tooltipText = { "Dismiss" },
                tileSizeDp = 36f,
                isDanger = true,
            ) { onDockCommand("exit_overlay") }

            val settingsRows = listOf(
                listOf(signatureBtn, pinTileBtn, snoozeBtn),
                listOf(sizeCycleBtn, lightTileBtn, themeBtn),
                listOf(treatBtn, centerBtn, dismissBtn),
            )
            for ((rIdx, rowItems) in settingsRows.withIndex()) {
                addView(LinearLayout(context).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER
                    layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
                    for ((cIdx, tile) in rowItems.withIndex()) {
                        addView(tile, LinearLayout.LayoutParams((48 * dp).toInt(), (36 * dp).toInt()).apply {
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
            textSize = 10.5f
            visibility = View.GONE
            background = OverlayVectorIcons.glassCardBackground(OverlayVectorIcons.DARK_SPINE, 999f)
            setPadding((9 * dp).toInt(), (3.5f * dp).toInt(), (9 * dp).toInt(), (3.5f * dp).toInt())
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply {
                bottomMargin = (4 * dp).toInt()
            }
        }

        val statusLabel = TextView(context).apply {
            text = "GhostShell"
            visibility = View.GONE
        }

        val benchScroll = HorizontalScrollView(context).apply {
            visibility = View.GONE
        }

        // `root` (`wingRoot`) — Strictly the L4/L6 3-Button-High (`126.dp`) Wing-Shell window!
        val root = object : LinearLayout(context) {
            override fun dispatchTouchEvent(ev: MotionEvent?): Boolean {
                if (ev?.actionMasked == MotionEvent.ACTION_OUTSIDE) {
                    onOutsideTouch()
                    return false
                }
                if (ev != null) onUserActivity()
                return super.dispatchTouchEvent(ev)
            }
        }.apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            background = null
            visibility = View.GONE
            addView(microTooltip)
            addView(wingShellBar)
        }

        syncTwoToneSurfacesAndOrder()

        // =========================================================================
        // 3. DECOUPLED L5 TALK COMPOSER (`chatRow` / `OverlayTalkBar`)
        //    Independent top-level container (NEVER inside `wingRoot`!)
        // =========================================================================
        lateinit var chatInput: EditText
        lateinit var chatReplyView: TextView
        lateinit var photoPill: LinearLayout
        lateinit var photoThumbView: ImageView
        lateinit var photoNameView: TextView
        lateinit var sendBtnBox: FrameLayout
        lateinit var sendBtnIcon: ImageView
        lateinit var popupScroll: HorizontalScrollView
        lateinit var popupRow: LinearLayout

        fun populateSlashPopup(filterPrefix: String) {
            popupRow.removeAllViews()
            val q = filterPrefix.lowercase()
            val matches = SLASH_COMMAND_SPECS.filter { (cmd, _) -> q.isEmpty() || cmd.startsWith(q) }
            if (matches.isEmpty()) {
                popupScroll.visibility = View.GONE
                return
            }
            for ((cmd, desc) in matches) {
                val chip = TextView(context).apply {
                    text = "$cmd · $desc"
                    setTextColor(Color.rgb(226, 232, 240))
                    textSize = 11f
                    background = OverlayVectorIcons.glassCardBackground(OverlayVectorIcons.DARK_DRAWER, 999f)
                    setPadding((9 * dp).toInt(), (4 * dp).toInt(), (9 * dp).toInt(), (4 * dp).toInt())
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.WRAP_CONTENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT,
                    ).apply { marginEnd = (5 * dp).toInt() }
                    setOnClickListener {
                        onUserActivity()
                        popupScroll.visibility = View.GONE
                        chatInput.setText("")
                        onDraftChanged("")
                        onSendChat(cmd, chatReplyView, chatInput)
                    }
                }
                popupRow.addView(chip)
            }
            popupScroll.visibility = View.VISIBLE
        }

        fun populateMentionPopup() {
            popupRow.removeAllViews()
            for (cand in mentionCandidatesProvider()) {
                val chip = TextView(context).apply {
                    text = "@$cand"
                    setTextColor(Color.rgb(165, 243, 252))
                    textSize = 11f
                    background = OverlayVectorIcons.glassCardBackground(OverlayVectorIcons.DARK_DRAWER, 999f)
                    setPadding((9 * dp).toInt(), (4 * dp).toInt(), (9 * dp).toInt(), (4 * dp).toInt())
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.WRAP_CONTENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT,
                    ).apply { marginEnd = (5 * dp).toInt() }
                    setOnClickListener {
                        onUserActivity()
                        popupScroll.visibility = View.GONE
                        val nextTxt = "@$cand "
                        chatInput.setText(nextTxt)
                        chatInput.setSelection(nextTxt.length)
                        onDraftChanged(nextTxt)
                    }
                }
                popupRow.addView(chip)
            }
            popupScroll.visibility = View.VISIBLE
        }

        fun makeToolbarIconBtn(glyph: OverlayVectorIcons.Glyph, desc: String, onClick: () -> Unit): FrameLayout {
            val iconSz = (15 * dp).toInt()
            val iv = ImageView(context).apply {
                setImageDrawable(OverlayVectorIcons.icon(glyph, Color.rgb(148, 163, 184), iconSz))
            }
            return FrameLayout(context).apply {
                val sz = (28 * dp).toInt()
                layoutParams = LinearLayout.LayoutParams(sz, sz).apply { marginEnd = (2 * dp).toInt() }
                contentDescription = desc
                background = null // Zero resting circle!
                addView(iv, FrameLayout.LayoutParams(iconSz, iconSz, Gravity.CENTER))
                setOnHoverListener { v, ev ->
                    when (ev.actionMasked) {
                        MotionEvent.ACTION_HOVER_ENTER -> v.background = OverlayVectorIcons.circleBackground(Color.argb(46, 255, 255, 255))
                        MotionEvent.ACTION_HOVER_EXIT -> v.background = null
                    }
                    false
                }
                setOnClickListener {
                    onUserActivity()
                    onClick()
                }
            }
        }

        val chatRow = object : LinearLayout(context) {
            override fun dispatchTouchEvent(ev: MotionEvent?): Boolean {
                if (ev?.actionMasked == MotionEvent.ACTION_OUTSIDE) {
                    onOutsideTouch()
                    return false
                }
                if (ev != null) onUserActivity()
                return super.dispatchTouchEvent(ev)
            }
        }.apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
            background = OverlayVectorIcons.glassCardBackground(OverlayVectorIcons.DARK_SURFACE, 18f * dp)
            val ph = (11 * dp).toInt()
            val pv = (8 * dp).toInt()
            setPadding(ph, pv, ph, pv)

            chatReplyView = TextView(context).apply {
                text = ""
                visibility = View.GONE
            }
            addView(chatReplyView)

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
                background = OverlayVectorIcons.glassCardBackground(OverlayVectorIcons.DARK_DRAWER, 999f)
                val cph = (8 * dp).toInt()
                val cpv = (4 * dp).toInt()
                setPadding(cph, cpv, cph, cpv)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                ).apply { bottomMargin = (6 * dp).toInt() }

                photoThumbView = ImageView(context).apply {
                    val sz = (22 * dp).toInt()
                    layoutParams = LinearLayout.LayoutParams(sz, sz)
                    scaleType = ImageView.ScaleType.CENTER_CROP
                }
                addView(photoThumbView)
                photoNameView = TextView(context).apply {
                    text = "Attached"
                    setTextColor(Color.rgb(226, 232, 240))
                    textSize = 11f
                    setPadding((6 * dp).toInt(), 0, (6 * dp).toInt(), 0)
                }
                addView(photoNameView)
                addView(ImageView(context).apply {
                    setImageDrawable(OverlayVectorIcons.icon(OverlayVectorIcons.Glyph.CLOSE, Color.rgb(248, 113, 113), (13 * dp).toInt()))
                    setOnClickListener {
                        onUserActivity()
                        onClearAttachment()
                    }
                })
            }
            addView(photoPill)

            // Auto-growing borderless `EditText` (`1..4` lines)
            chatInput = EditText(context).apply {
                hint = "Ask anything, @ to mention, / for actions"
                setHintTextColor(Color.rgb(148, 163, 184))
                setTextColor(Color.rgb(248, 250, 252))
                textSize = 13f
                background = null
                minLines = 1
                maxLines = 4
                inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES or InputType.TYPE_TEXT_FLAG_MULTI_LINE
                imeOptions = EditorInfo.IME_ACTION_SEND or EditorInfo.IME_FLAG_NO_EXTRACT_UI
                setPadding((2 * dp).toInt(), (3 * dp).toInt(), (2 * dp).toInt(), (6 * dp).toInt())
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                )
                addTextChangedListener(object : TextWatcher {
                    override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
                    override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
                    override fun afterTextChanged(s: Editable?) {
                        if (suppressDraftWatcher) return
                        val cur = s?.toString().orEmpty()
                        onDraftChanged(cur)
                        val trimmed = cur.trimStart()
                        when {
                            trimmed.startsWith("/") && !trimmed.contains(' ') -> populateSlashPopup(trimmed)
                            trimmed == "@" -> populateMentionPopup()
                            else -> popupScroll.visibility = View.GONE
                        }
                    }
                })
                setOnEditorActionListener { _, actionId, _ ->
                    if (actionId == EditorInfo.IME_ACTION_SEND || actionId == EditorInfo.IME_ACTION_DONE) {
                        val msg = text?.toString()?.trim().orEmpty()
                        if (msg.isNotEmpty() || OverlayAttachmentState.hasAttachment()) {
                            popupScroll.visibility = View.GONE
                            onSendChat(msg.ifEmpty { "Look at this photo" }, chatReplyView, this)
                        }
                        true
                    } else {
                        false
                    }
                }
            }
            addView(chatInput)

            // Bottom Inline Toolbar (`[Minimize v, Attach +, Slash /, Mention @]` ... `[Mic, Send/Stop]`)
            addView(LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                minimumHeight = (30 * dp).toInt()

                // Left group
                addView(makeToolbarIconBtn(OverlayVectorIcons.Glyph.CHEVRON_DOWN, "Minimize") {
                    popupScroll.visibility = View.GONE
                    onToggleChat(false)
                })
                addView(makeToolbarIconBtn(OverlayVectorIcons.Glyph.PLUS, "Attach") {
                    onSensoryPort(ShellOverlayView.MultimodalPort.PHOTO_FILE_ATTACH)
                })
                addView(makeToolbarIconBtn(OverlayVectorIcons.Glyph.SLASH, "Slash Commands") {
                    if (popupScroll.visibility == View.VISIBLE) {
                        popupScroll.visibility = View.GONE
                    } else {
                        populateSlashPopup("")
                    }
                })
                addView(makeToolbarIconBtn(OverlayVectorIcons.Glyph.AT_SIGN, "Mention Companion") {
                    if (popupScroll.visibility == View.VISIBLE) {
                        popupScroll.visibility = View.GONE
                    } else {
                        populateMentionPopup()
                    }
                })

                // Flexible spacer
                addView(View(context), LinearLayout.LayoutParams(0, 1, 1f))

                // Right group: Mic + Send/Stop
                addView(makeToolbarIconBtn(OverlayVectorIcons.Glyph.MIC, "Voice Dictation") {
                    onSensoryPort(ShellOverlayView.MultimodalPort.MIC_VOICE)
                })

                sendBtnIcon = ImageView(context).apply {
                    setImageDrawable(OverlayVectorIcons.icon(OverlayVectorIcons.Glyph.SEND, Color.WHITE, (14 * dp).toInt()))
                }
                sendBtnBox = FrameLayout(context).apply {
                    val sz = (28 * dp).toInt()
                    layoutParams = LinearLayout.LayoutParams(sz, sz).apply { marginStart = (2 * dp).toInt() }
                    background = OverlayVectorIcons.circleBackground(OverlayVectorIcons.ACCENT_INDIGO)
                    addView(sendBtnIcon, FrameLayout.LayoutParams((14 * dp).toInt(), (14 * dp).toInt(), Gravity.CENTER))
                    setOnClickListener {
                        onUserActivity()
                        if (isStreamingNow) {
                            onStopGeneration()
                        } else {
                            val msg = chatInput.text?.toString()?.trim().orEmpty()
                            if (msg.isNotEmpty() || OverlayAttachmentState.hasAttachment()) {
                                popupScroll.visibility = View.GONE
                                onSendChat(msg.ifEmpty { "Look at this photo" }, chatReplyView, chatInput)
                            }
                        }
                    }
                }
                addView(sendBtnBox)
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
            val lightChanged = OverlayVectorIcons.isLightThemeName(themeName) != isLightTheme
            isPinnedNow = pinned
            isLightingNow = lighting
            isLiveShareNow = liveShare
            isMicListeningNow = micActive
            isLightTheme = OverlayVectorIcons.isLightThemeName(themeName)
            micDotView.visibility = if (micActive) View.VISIBLE else View.GONE
            if (lightChanged) {
                chatRow.background = OverlayVectorIcons.glassCardBackground(
                    if (isLightTheme) OverlayVectorIcons.LIGHT_SURFACE else OverlayVectorIcons.DARK_SURFACE,
                    18f * dp,
                )
                chatInput.setTextColor(if (isLightTheme) Color.rgb(15, 23, 42) else Color.rgb(248, 250, 252))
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
        }

        val updateStream: (Boolean) -> Unit = { streaming ->
            isStreamingNow = streaming
            if (streaming) {
                sendBtnBox.background = OverlayVectorIcons.circleBackground(OverlayVectorIcons.DANGER_RED)
                sendBtnIcon.setImageDrawable(OverlayVectorIcons.icon(OverlayVectorIcons.Glyph.STOP, Color.WHITE, (13 * dp).toInt()))
            } else {
                sendBtnBox.background = OverlayVectorIcons.circleBackground(OverlayVectorIcons.ACCENT_INDIGO)
                sendBtnIcon.setImageDrawable(OverlayVectorIcons.icon(OverlayVectorIcons.Glyph.SEND, Color.WHITE, (14 * dp).toInt()))
            }
        }

        val updateMic: (Boolean) -> Unit = { listening ->
            isMicListeningNow = listening
            micDotView.visibility = if (listening) View.VISIBLE else View.GONE
            refreshAllTileVisuals()
        }

        val updateSize: (Float) -> Unit = { scale ->
            currentSizeScale = scale.coerceIn(0.01f, 2.50f)
        }

        return OverlayTrayWidgets(
            root = root,
            buttonBarContainer = wingShellBar,
            spineColumn = spineColumn,
            drawerContainer = drawerContainer,
            visionGrid = visionGrid,
            settingsGrid = settingsGrid,
            statusLabel = statusLabel,
            chatReplyView = chatReplyView,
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
            updateVisionStatus = { _, live, _, _ ->
                isLiveShareNow = live
                refreshAllTileVisuals()
            },
            updateSizeReadout = updateSize,
        )
    }
}
