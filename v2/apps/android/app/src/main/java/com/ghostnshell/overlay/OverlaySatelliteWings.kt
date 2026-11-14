package com.ghostnshell.overlay

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToLong
import kotlin.math.sin

data class CloseTargetProximity(
    val distancePx: Float,
    val isSnapped: Boolean,
    val scale: Float,
    val rotationDeg: Float,
)

data class ShellChromePlacement(
    val wingX: Int,
    val wingY: Int,
    val isLeftWing: Boolean,
    val messageX: Int,
    val messageY: Int,
    val messageFlippedBelow: Boolean,
    val showBeak: Boolean,
    val showReplyPill: Boolean,
    val talkX: Int,
    val talkY: Int,
    val hoverX: Int,
    val hoverY: Int,
    val variantBSplitMode: String, // "none" | "horizontal" | "vertical_fallback"
)

/**
 * Mascot-Anchored Satellite Overlay Windows & Pure Geometry Helpers (`OverlaySatelliteWings.kt`).
 *
 * Implements:
 * - Scenario 1 — Variant B Spatial Solver (`resolveShellChromeLayout`)
 * - L2 Minimal Companion Chat Message Modal (`OverlaySpeechBubbleController`) with inside `x` close,
 *   3-dot thinking wave, dynamic beak, bottom-right `↩` Reply pill, and paused reading TTL
 * - L3 Minimal Hover Pill + Unified Combined Hover-Notification Pill (`OverlayHoverPillController`)
 * - Snooze `4.8s` Floating `z · z · Z` Vector Wave (`OverlaySnoozeZzzView` / `MascotSnoozePillBuilder`)
 */
object OverlaySatelliteMath {

    /**
     * Computes mascot-anchored `(wingX, wingY)` in screen pixels (`Gravity.TOP or Gravity.START`).
     * Places the wing beside the mascot (`20dp` gap; right when mascot is in left half, left when in right half),
     * aligns bottom with mascot feet when space allows, and clamps strictly inside `[marginPx, screenDim - wingDim - marginPx]`.
     */
    fun computeWingAnchorPosition(
        mascotX: Float,
        mascotY: Float,
        mascotHalfPx: Float,
        wingWidthPx: Int,
        wingHeightPx: Int,
        screenWidthPx: Int,
        screenHeightPx: Int,
        marginPx: Int,
    ): Pair<Int, Int> {
        val safeW = wingWidthPx.coerceAtLeast(1)
        val safeH = wingHeightPx.coerceAtLeast(1)
        val gap = (marginPx * 2.5f).toInt().coerceAtLeast(14)
        val placeOnRight = mascotX <= screenWidthPx * 0.5f
        val rawX = if (placeOnRight) {
            (mascotX + mascotHalfPx + gap).toInt()
        } else {
            (mascotX - mascotHalfPx - gap - safeW).toInt()
        }
        val maxX = (screenWidthPx - safeW - marginPx).coerceAtLeast(marginPx)
        val clampedX = rawX.coerceIn(marginPx, maxX)

        val rawY = (mascotY - safeH).toInt()
        val maxY = (screenHeightPx - safeH - marginPx).coerceAtLeast(marginPx)
        val clampedY = rawY.coerceIn(marginPx, maxY)
        return clampedX to clampedY
    }

    /**
     * Evaluates `< 48dp` magnetic snap proximity for `OverlayCloseTargetView`.
     */
    fun computeCloseTargetProximity(
        rawX: Float,
        rawY: Float,
        targetCenterX: Float,
        targetCenterY: Float,
        snapRadiusPx: Float,
    ): CloseTargetProximity {
        val dist = hypot(rawX - targetCenterX, rawY - targetCenterY)
        val snapped = dist <= snapRadiusPx
        return CloseTargetProximity(
            distancePx = dist,
            isSnapped = snapped,
            scale = if (snapped) 1.32f else 1.0f,
            rotationDeg = if (snapped) 90f else 0f,
        )
    }

    fun computeSpeechReadingTtlMs(text: String): Long {
        val words = text.trim().split(Regex("\\s+")).count { it.isNotEmpty() }
        val secs = (3.5 + 0.38 * words).coerceIn(4.5, 12.0)
        return (secs * 1000.0).roundToLong()
    }

    /**
     * Resolves non-overlapping placements for L2 Speech Modal, L3 Hover Pill, L4/L6 3-Button Wing,
     * and L5 Talk Composer — including **Scenario 1 Variant B** (Left-Wing Tray + Opposite-Right L2 Message
     * with `>= 18.dp` lateral clearance and narrow portrait corner vertical-stack fallback).
     */
    fun resolveShellChromeLayout(
        mascotX: Float,
        mascotY: Float,
        mascotHalfPx: Float,
        screenWidthPx: Int,
        screenHeightPx: Int,
        dp: Float,
        wingOpen: Boolean,
        wingWidthPx: Int,
        wingHeightPx: Int,
        messageOpen: Boolean,
        messageWidthPx: Int,
        messageHeightPx: Int,
        chatOpen: Boolean,
        chatWidthPx: Int,
        chatHeightPx: Int,
        hoverWidthPx: Int = (116 * dp).toInt(),
        hoverHeightPx: Int = (24 * dp).toInt(),
    ): ShellChromePlacement {
        val marginPx = (8 * dp).toInt().coerceAtLeast(6)
        val wingGapPx = (20 * dp).toInt()
        val msgOverheadPx = (15 * dp).toInt()
        val hoverOverheadPx = (7 * dp).toInt()
        val talkOverheadPx = (7 * dp).toInt()
        val minLateralClearancePx = (18 * dp).toInt()

        val headCrownY = (mascotY - mascotHalfPx * 2.0f).toInt()
        val safeWingW = wingWidthPx.coerceAtLeast((46 * dp).toInt())
        val safeWingH = wingHeightPx.coerceAtLeast((126 * dp).toInt())
        val safeMsgW = messageWidthPx.coerceAtLeast((148 * dp).toInt())
        val safeMsgH = messageHeightPx.coerceAtLeast((52 * dp).toInt())
        val safeChatW = chatWidthPx.coerceAtLeast((240 * dp).toInt())
        val safeChatH = chatHeightPx.coerceAtLeast((78 * dp).toInt())

        // L3 Hover Pill (`7.dp` above head crown, flipping below feet near ceiling)
        val hoverMaxX = (screenWidthPx - hoverWidthPx - marginPx).coerceAtLeast(marginPx)
        val hoverX = (mascotX - hoverWidthPx * 0.5f).toInt().coerceIn(marginPx, hoverMaxX)
        val rawHoverY = headCrownY - hoverOverheadPx - hoverHeightPx
        val hoverY = if (rawHoverY >= marginPx) {
            rawHoverY
        } else {
            (mascotY + (6 * dp)).toInt().coerceAtMost((screenHeightPx - hoverHeightPx - marginPx).coerceAtLeast(marginPx))
        }

        // L5 Decoupled Talk Composer (`7.dp` above head crown, flipping below feet near ceiling)
        val chatMaxX = (screenWidthPx - safeChatW - marginPx).coerceAtLeast(marginPx)
        val talkX = (mascotX - safeChatW * 0.5f).toInt().coerceIn(marginPx, chatMaxX)
        val rawTalkAboveY = headCrownY - talkOverheadPx - safeChatH
        val talkFlippedBelow = rawTalkAboveY < marginPx && (mascotY + (10 * dp) + safeChatH <= screenHeightPx - marginPx)
        val talkMaxY = (screenHeightPx - safeChatH - marginPx).coerceAtLeast(marginPx)
        val talkY = if (talkFlippedBelow) {
            (mascotY + (10 * dp)).toInt().coerceIn(marginPx, talkMaxY)
        } else {
            rawTalkAboveY.coerceIn(marginPx, talkMaxY)
        }

        // Default Wing placement (when standalone)
        val defaultRightSpace = screenWidthPx - marginPx - (mascotX + mascotHalfPx)
        val defaultLeftSpace = (mascotX - mascotHalfPx) - marginPx
        var isLeftWing = if (mascotX <= screenWidthPx * 0.5f) {
            defaultRightSpace < safeWingW + wingGapPx && defaultLeftSpace > defaultRightSpace
        } else {
            !(defaultLeftSpace < safeWingW + wingGapPx && defaultRightSpace > defaultLeftSpace)
        }
        val wingMaxX = (screenWidthPx - safeWingW - marginPx).coerceAtLeast(marginPx)
        val wingMaxY = (screenHeightPx - safeWingH - marginPx).coerceAtLeast(marginPx)
        var wingX = if (isLeftWing) {
            (mascotX - mascotHalfPx - wingGapPx - safeWingW).toInt().coerceIn(marginPx, wingMaxX)
        } else {
            (mascotX + mascotHalfPx + wingGapPx).toInt().coerceIn(marginPx, wingMaxX)
        }
        var wingY = (mascotY - safeWingH).toInt().coerceIn(marginPx, wingMaxY)

        // Default L2 Message placement
        val msgMaxX = (screenWidthPx - safeMsgW - marginPx).coerceAtLeast(marginPx)
        val msgMaxY = (screenHeightPx - safeMsgH - marginPx).coerceAtLeast(marginPx)
        var msgX = (mascotX - safeMsgW * 0.5f).toInt().coerceIn(marginPx, msgMaxX)
        val rawMsgAboveY = headCrownY - msgOverheadPx - safeMsgH
        var msgFlippedBelow = false
        var msgY = if (rawMsgAboveY >= marginPx) {
            rawMsgAboveY.coerceIn(marginPx, msgMaxY)
        } else {
            msgFlippedBelow = true
            (mascotY + (12 * dp)).toInt().coerceIn(marginPx, msgMaxY)
        }
        var showBeak = true
        var showReplyPill = !chatOpen
        var splitMode = "none"

        if (chatOpen && messageOpen) {
            // Coupled L2 + L5 stack: L2 sits `7.dp` snugly above L5 Talk Composer with beak hidden
            showBeak = false
            showReplyPill = false
            msgX = talkX.coerceIn(marginPx, msgMaxX)
            val stackedAboveTalkY = talkY - (7 * dp).toInt() - safeMsgH
            if (stackedAboveTalkY >= marginPx) {
                msgY = stackedAboveTalkY
                msgFlippedBelow = false
            } else {
                msgY = (talkY + safeChatH + (7 * dp).toInt()).coerceIn(marginPx, msgMaxY)
                msgFlippedBelow = true
            }
        } else if (wingOpen && messageOpen && !chatOpen) {
            // SCENARIO 1 — VARIANT B:
            // Primary preference: 3-Button Tray on `left-wing` (expanding leftward) + L2 Message on opposite `right`
            val leftWingX = (mascotX - mascotHalfPx - wingGapPx - safeWingW).toInt()
            val leftWingFits = leftWingX >= marginPx
            val rightMsgMinLeft = max(
                (if (leftWingFits) leftWingX + safeWingW else marginPx) + minLateralClearancePx,
                (mascotX - safeMsgW * 0.36f).toInt(),
            )
            val rightMsgFits = leftWingFits && (rightMsgMinLeft + safeMsgW <= screenWidthPx - marginPx)

            // Mirror candidate when pinned against left screen wall: `right-wing` + `left` Message
            val rightWingX = (mascotX + mascotHalfPx + wingGapPx).toInt()
            val rightWingFits = rightWingX + safeWingW <= screenWidthPx - marginPx
            val leftMsgMaxLeft = min(
                rightWingX - minLateralClearancePx - safeMsgW,
                (mascotX + safeMsgW * 0.36f - safeMsgW).toInt(),
            )
            val leftMsgFits = rightWingFits && (leftMsgMaxLeft >= marginPx)

            if (rightMsgFits) {
                isLeftWing = true
                wingX = leftWingX.coerceIn(marginPx, wingMaxX)
                msgX = rightMsgMinLeft.coerceIn(marginPx, msgMaxX)
                splitMode = "horizontal"
            } else if (leftMsgFits) {
                isLeftWing = false
                wingX = rightWingX.coerceIn(marginPx, wingMaxX)
                msgX = leftMsgMaxLeft.coerceIn(marginPx, msgMaxX)
                splitMode = "horizontal"
            } else {
                // Narrow portrait corner fallback: vertical stack clear of `[Shell + Wing]`
                splitMode = "vertical_fallback"
                isLeftWing = defaultLeftSpace >= defaultRightSpace
                wingX = if (isLeftWing) {
                    (mascotX - mascotHalfPx - wingGapPx - safeWingW).toInt().coerceIn(marginPx, wingMaxX)
                } else {
                    (mascotX + mascotHalfPx + wingGapPx).toInt().coerceIn(marginPx, wingMaxX)
                }
                val combinedTop = min(headCrownY, wingY)
                val combinedBottom = max(mascotY.toInt(), wingY + safeWingH)
                val aboveBothY = combinedTop - msgOverheadPx - safeMsgH
                if (aboveBothY >= marginPx) {
                    msgY = aboveBothY
                    msgFlippedBelow = false
                } else {
                    msgY = (combinedBottom + (14 * dp).toInt()).coerceIn(marginPx, msgMaxY)
                    msgFlippedBelow = true
                }
            }
        }

        return ShellChromePlacement(
            wingX = wingX,
            wingY = wingY,
            isLeftWing = isLeftWing,
            messageX = msgX,
            messageY = msgY,
            messageFlippedBelow = msgFlippedBelow,
            showBeak = showBeak,
            showReplyPill = showReplyPill,
            talkX = talkX,
            talkY = talkY,
            hoverX = hoverX,
            hoverY = hoverY,
            variantBSplitMode = splitMode,
        )
    }
}

/**
 * Bottom-center `160dp x 160dp` magnetic Close-Target View (`OverlayCloseTargetView`).
 */
class OverlayCloseTargetView(context: Context, private val dp: Float) : View(context) {

    var isSnapped: Boolean = false
        private set
    private var currentScale: Float = 1.0f
    private var currentRotation: Float = 0f

    private val haloPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val circlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val xPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 3.0f * dp
        strokeCap = Paint.Cap.ROUND
        color = Color.rgb(248, 250, 252)
    }

    fun updateProximity(prox: CloseTargetProximity): Boolean {
        val newlySnapped = prox.isSnapped && !isSnapped
        if (isSnapped != prox.isSnapped || currentScale != prox.scale) {
            isSnapped = prox.isSnapped
            currentScale = prox.scale
            currentRotation = prox.rotationDeg
            invalidate()
        }
        return newlySnapped
    }

    fun resetState() {
        isSnapped = false
        currentScale = 1.0f
        currentRotation = 0f
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val cx = width * 0.5f
        val cy = height * 0.5f
        val baseRadius = 28f * dp * currentScale
        haloPaint.color = if (isSnapped) Color.argb(95, 234, 67, 53) else Color.argb(65, 15, 23, 42)
        circlePaint.color = if (isSnapped) Color.rgb(234, 67, 53) else OverlayVectorIcons.DARK_SPINE

        canvas.drawCircle(cx, cy, baseRadius * 1.38f, haloPaint)
        canvas.drawCircle(cx, cy, baseRadius, circlePaint)

        canvas.save()
        canvas.translate(cx, cy)
        canvas.rotate(currentRotation)
        val r = 9.5f * dp * currentScale.coerceAtMost(1.18f)
        canvas.drawLine(-r, -r, r, r, xPaint)
        canvas.drawLine(r, -r, -r, r, xPaint)
        canvas.restore()
    }
}

/**
 * Multi-layer Speech Bubble Sanitizer (`SpeechBubbleSanitizer`).
 */
object SpeechBubbleSanitizer {
    private val THOUGHT_BLOCK_REGEX = Regex("<(thought|think)>[\\s\\S]*?</\\1>", RegexOption.IGNORE_CASE)
    private val UNCLOSED_THOUGHT_REGEX = Regex("<(thought|think)>[\\s\\S]*$", RegexOption.IGNORE_CASE)
    private val OODA_TAG_REGEX = Regex("\\[OODA[^\\]]*\\]", RegexOption.IGNORE_CASE)
    private val SCREENSHOT_TAG_REGEX = Regex("\\[Desktop Screenshot[^\\]]*\\]", RegexOption.IGNORE_CASE)
    private val SCREEN_SHARE_TAG_REGEX = Regex("\\[Live Screen Share[^\\]]*\\]", RegexOption.IGNORE_CASE)
    private val ATTACHMENT_TAG_REGEX = Regex("\\[Attached file:[^\\]]*\\]", RegexOption.IGNORE_CASE)
    private val PROVIDER_TAG_REGEX = Regex("\\[(gemini|claude|openai|ollama|deepseek|anthropic|system|chatgpt|assistant|bot)[^\\]]*\\]:?", RegexOption.IGNORE_CASE)
    private val LEADING_PUNCT_REGEX = Regex("^[\\s:\\-–—]+")
    private val MULTI_SPACE_REGEX = Regex("[ \\t\\x0B\\f\\r]+")

    fun sanitize(raw: String?): String {
        if (raw.isNullOrBlank()) return ""
        var text = raw
        text = text.replace(THOUGHT_BLOCK_REGEX, "")
        text = text.replace(UNCLOSED_THOUGHT_REGEX, "")
        text = text.replace(OODA_TAG_REGEX, "")
        text = text.replace(SCREENSHOT_TAG_REGEX, "")
        text = text.replace(SCREEN_SHARE_TAG_REGEX, "")
        text = text.replace(ATTACHMENT_TAG_REGEX, "")
        text = text.replace(PROVIDER_TAG_REGEX, "")
        text = text.replace(LEADING_PUNCT_REGEX, "")
        text = text.replace(MULTI_SPACE_REGEX, " ")
        text = text.replace(Regex("\n\\s*\n"), "\n")
        return text.trim()
    }
}

/**
 * L2 Minimal Companion Chat Message Modal (`OverlaySpeechBubbleController`).
 *
 * - Standalone `15.dp` above head crown, zero bottom progress bar, zero borders (`0.dp`), ~80% alpha matte-velvet
 * - Concentric inside top-right `18.dp` `x` close button (`onDismiss` calls `"close_message"` RPC)
 * - 3-dot wave-animated thinking indicator (`showThinking`)
 * - Dynamic pointer beak (`top` or `bottom`, hidden when coupled `7.dp` above L5 Talk Composer)
 * - Bottom-right `↩` Reply pill (`right: 6.dp`, expands leftward to `"Reply... ↩"` on hover, opens L5 Talk Composer on tap)
 * - Proportional reading TTL that pauses cleanly while `buttonTrayOpen`, `chatOpen`, thinking, streaming, or hovered
 */
class OverlaySpeechBubbleController(
    context: Context,
    private val dp: Float,
    private val onOpenReply: () -> Unit = {},
    private val onDismiss: () -> Unit,
) {
    private val mainHandler = Handler(Looper.getMainLooper())
    val bodyLabel: TextView
    val closeButton: FrameLayout
    val replyButton: LinearLayout
    private val replyLabel: TextView
    private val replyIcon: ImageView
    private val closeIconView: ImageView
    private val imagePreview: ImageView
    private val thinkingDotsView: ThinkingWaveDotsView
    private val cardFrame: FrameLayout
    private val topBeakView: SpeechBeakView
    private val bottomBeakView: SpeechBeakView
    val root: LinearLayout

    private var activeFullText: String = ""
    private var streamWords: List<String> = emptyList()
    private var streamIndex: Int = 0
    private var isThinkingMode: Boolean = false
    private var isLightTheme: Boolean = false
    private var isHovered: Boolean = false
    private var externalPauseTtl: Boolean = false
    private var remainingTtlMs: Long = 0L
    private var ttlLastResumedMs: Long = 0L

    private val streamRunnable = object : Runnable {
        override fun run() {
            if (streamIndex >= streamWords.size) return
            streamIndex = (streamIndex + 2).coerceAtMost(streamWords.size)
            bodyLabel.text = streamWords.subList(0, streamIndex).joinToString(" ")
            if (streamIndex < streamWords.size) {
                mainHandler.postDelayed(this, 24L)
            }
        }
    }

    private val autoDismissRunnable = Runnable {
        if (isTtlPausedNow()) return@Runnable
        dismissModal()
    }

    init {
        val cardFill = OverlayVectorIcons.DARK_SURFACE
        cardFrame = FrameLayout(context).apply {
            background = OverlayVectorIcons.glassCardBackground(cardFill, 18f * dp)
            minimumWidth = (132 * dp).toInt()
        }

        val contentColumn = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            val padStart = (14 * dp).toInt()
            val padTop = (12 * dp).toInt()
            val padEnd = (42 * dp).toInt()
            val padBottom = (40 * dp).toInt()
            setPadding(padStart, padTop, padEnd, padBottom)
        }

        imagePreview = ImageView(context).apply {
            visibility = View.GONE
            scaleType = ImageView.ScaleType.CENTER_CROP
            val sz = (112 * dp).toInt()
            layoutParams = LinearLayout.LayoutParams(sz, sz).apply {
                bottomMargin = (6 * dp).toInt()
            }
        }
        contentColumn.addView(imagePreview)

        thinkingDotsView = ThinkingWaveDotsView(context, dp).apply {
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams((44 * dp).toInt(), (18 * dp).toInt())
        }
        contentColumn.addView(thinkingDotsView)

        bodyLabel = TextView(context).apply {
            text = ""
            setTextColor(Color.rgb(241, 245, 249))
            textSize = 13f
            maxLines = 6
            maxWidth = (242 * dp).toInt()
        }
        contentColumn.addView(bodyLabel)
        cardFrame.addView(contentColumn)

        // Concentric inside top-right `18.dp` `x` close button (resting transparent, circle on hover/press)
        closeIconView = ImageView(context).apply {
            setImageDrawable(OverlayVectorIcons.icon(OverlayVectorIcons.Glyph.CLOSE, Color.rgb(148, 163, 184), (11 * dp).toInt()))
        }
        closeButton = FrameLayout(context).apply {
            val sz = (36 * dp).toInt()
            layoutParams = FrameLayout.LayoutParams(sz, sz, Gravity.TOP or Gravity.END).apply {
                topMargin = (4 * dp).toInt()
                marginEnd = (4 * dp).toInt()
            }
            background = null
            addView(closeIconView, FrameLayout.LayoutParams((12 * dp).toInt(), (12 * dp).toInt(), Gravity.CENTER))
            setOnHoverListener { v, ev ->
                when (ev.actionMasked) {
                    MotionEvent.ACTION_HOVER_ENTER -> v.background = OverlayVectorIcons.circleBackground(Color.argb(46, 255, 255, 255))
                    MotionEvent.ACTION_HOVER_EXIT -> v.background = null
                }
                false
            }
            setOnClickListener { dismissModal() }
        }
        cardFrame.addView(closeButton)

        // Embedded bottom-right `↩` Reply pill (`right: 6.dp`, expands leftward to `"Reply... ↩"` on hover)
        replyLabel = TextView(context).apply {
            text = "Reply..."
            setTextColor(Color.rgb(248, 250, 252))
            textSize = 11f
            visibility = View.GONE
            setPadding((6 * dp).toInt(), 0, (4 * dp).toInt(), 0)
        }
        replyIcon = ImageView(context).apply {
            setImageDrawable(OverlayVectorIcons.icon(OverlayVectorIcons.Glyph.REPLY_LEFT, Color.rgb(226, 232, 240), (13 * dp).toInt()))
            val isz = (13 * dp).toInt()
            layoutParams = LinearLayout.LayoutParams(isz, isz)
        }
        replyButton = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            minimumHeight = (32 * dp).toInt()
            minimumWidth = (36 * dp).toInt()
            background = OverlayVectorIcons.glassCardBackground(Color.argb(42, 255, 255, 255), 999f)
            val ph = (10 * dp).toInt()
            val pv = (6 * dp).toInt()
            setPadding(ph, pv, ph, pv)
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT,
                (32 * dp).toInt(),
                Gravity.BOTTOM or Gravity.END,
            ).apply {
                bottomMargin = (6 * dp).toInt()
                marginEnd = (6 * dp).toInt()
            }
            addView(replyLabel)
            addView(replyIcon)
            setOnHoverListener { _, ev ->
                when (ev.actionMasked) {
                    MotionEvent.ACTION_HOVER_ENTER -> setReplyPillExpanded(true)
                    MotionEvent.ACTION_HOVER_EXIT -> setReplyPillExpanded(false)
                }
                false
            }
            setOnClickListener {
                onOpenReply()
            }
        }
        cardFrame.addView(replyButton)

        topBeakView = SpeechBeakView(context, dp, cardFill, pointsUp = true).apply { visibility = View.GONE }
        bottomBeakView = SpeechBeakView(context, dp, cardFill, pointsUp = false)

        root = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
            addView(
                topBeakView,
                LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, (8 * dp).toInt()),
            )
            addView(cardFrame)
            addView(
                bottomBeakView,
                LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, (8 * dp).toInt()),
            )
            setOnHoverListener { _, ev ->
                when (ev.actionMasked) {
                    MotionEvent.ACTION_HOVER_ENTER -> {
                        isHovered = true
                        syncTtlTimerState()
                    }
                    MotionEvent.ACTION_HOVER_EXIT -> {
                        isHovered = false
                        setReplyPillExpanded(false)
                        syncTtlTimerState()
                    }
                }
                false
            }
        }
    }

    fun setReplyPillExpanded(expanded: Boolean) {
        replyLabel.visibility = if (expanded) View.VISIBLE else View.GONE
        replyButton.background = OverlayVectorIcons.glassCardBackground(
            if (expanded) OverlayVectorIcons.ACCENT_INDIGO else Color.argb(42, 255, 255, 255),
            999f,
        )
    }

    fun applyTheme(themeName: String?) {
        val light = OverlayVectorIcons.isLightThemeName(themeName)
        if (light == isLightTheme) return
        isLightTheme = light
        val fill = if (light) OverlayVectorIcons.LIGHT_SURFACE else OverlayVectorIcons.DARK_SURFACE
        cardFrame.background = OverlayVectorIcons.glassCardBackground(fill, 18f * dp)
        bodyLabel.setTextColor(if (light) Color.rgb(15, 23, 42) else Color.rgb(241, 245, 249))
        topBeakView.setFillColor(fill)
        bottomBeakView.setFillColor(fill)
    }

    fun showThinking() {
        isThinkingMode = true
        activeFullText = ""
        mainHandler.removeCallbacks(streamRunnable)
        mainHandler.removeCallbacks(autoDismissRunnable)
        bodyLabel.visibility = View.GONE
        thinkingDotsView.visibility = View.VISIBLE
        thinkingDotsView.startWave()
        replyButton.visibility = View.GONE
        root.visibility = View.VISIBLE
    }

    fun showOrUpdateSpeech(
        authorName: String,
        speechText: String,
        attachmentThumb: Bitmap? = null,
        showReplyPill: Boolean = true,
    ) {
        @Suppress("UNUSED_PARAMETER")
        val ignoredAuthor = authorName
        val clean = SpeechBubbleSanitizer.sanitize(speechText)
        if (clean.isEmpty()) {
            hide()
            return
        }
        isThinkingMode = false
        thinkingDotsView.stopWave()
        thinkingDotsView.visibility = View.GONE
        bodyLabel.visibility = View.VISIBLE
        replyButton.visibility = if (showReplyPill) View.VISIBLE else View.GONE

        if (attachmentThumb != null && !attachmentThumb.isRecycled) {
            imagePreview.setImageBitmap(attachmentThumb)
            imagePreview.visibility = View.VISIBLE
        } else {
            imagePreview.visibility = View.GONE
        }

        if (clean != activeFullText) {
            activeFullText = clean
            mainHandler.removeCallbacks(streamRunnable)
            val words = clean.split(Regex("\\s+")).filter { it.isNotEmpty() }
            if (words.size <= 3) {
                bodyLabel.text = clean
            } else {
                streamWords = words
                streamIndex = 2
                bodyLabel.text = words.take(2).joinToString(" ")
                mainHandler.postDelayed(streamRunnable, 24L)
            }
            remainingTtlMs = OverlaySatelliteMath.computeSpeechReadingTtlMs(clean)
            ttlLastResumedMs = SystemClock.uptimeMillis()
            syncTtlTimerState()
        }
        root.visibility = View.VISIBLE
    }

    fun setTtlPaused(paused: Boolean) {
        if (externalPauseTtl == paused) return
        externalPauseTtl = paused
        syncTtlTimerState()
    }

    private fun isTtlPausedNow(): Boolean =
        externalPauseTtl || isHovered || isThinkingMode

    private fun syncTtlTimerState() {
        mainHandler.removeCallbacks(autoDismissRunnable)
        if (root.visibility != View.VISIBLE || activeFullText.isEmpty()) return
        val now = SystemClock.uptimeMillis()
        if (isTtlPausedNow()) {
            if (ttlLastResumedMs > 0L) {
                val elapsed = (now - ttlLastResumedMs).coerceAtLeast(0L)
                remainingTtlMs = (remainingTtlMs - elapsed).coerceAtLeast(1800L)
                ttlLastResumedMs = 0L
            }
        } else {
            ttlLastResumedMs = now
            val waitMs = remainingTtlMs.coerceAtLeast(1800L)
            mainHandler.postDelayed(autoDismissRunnable, waitMs)
        }
    }

    fun configurePlacement(
        bubbleLeftPx: Int,
        bubbleWidthPx: Int,
        mascotCenterXPx: Float,
        showBeak: Boolean,
        flippedBelow: Boolean,
        showReplyPill: Boolean,
    ) {
        replyButton.visibility = if (showReplyPill && !isThinkingMode) View.VISIBLE else View.GONE
        if (!showBeak) {
            topBeakView.visibility = View.GONE
            bottomBeakView.visibility = View.GONE
            return
        }
        val safeW = bubbleWidthPx.coerceAtLeast((132 * dp).toInt())
        val frac = ((mascotCenterXPx - bubbleLeftPx) / safeW.toFloat()).coerceIn(0.18f, 0.82f)
        topBeakView.pointerFraction = frac
        bottomBeakView.pointerFraction = frac
        topBeakView.visibility = if (flippedBelow) View.VISIBLE else View.GONE
        bottomBeakView.visibility = if (flippedBelow) View.GONE else View.VISIBLE
    }

    fun updateBeakTargetOffset(bubbleLeftPx: Int, bubbleWidthPx: Int, mascotCenterXPx: Float) {
        configurePlacement(
            bubbleLeftPx = bubbleLeftPx,
            bubbleWidthPx = bubbleWidthPx,
            mascotCenterXPx = mascotCenterXPx,
            showBeak = true,
            flippedBelow = false,
            showReplyPill = replyButton.visibility == View.VISIBLE,
        )
    }

    fun dismissModal() {
        hide()
        onDismiss()
    }

    fun hide() {
        mainHandler.removeCallbacks(streamRunnable)
        mainHandler.removeCallbacks(autoDismissRunnable)
        thinkingDotsView.stopWave()
        activeFullText = ""
        isThinkingMode = false
        root.visibility = View.GONE
    }
}

private class ThinkingWaveDotsView(context: Context, private val dp: Float) : View(context) {
    private val dotPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
        color = Color.rgb(226, 232, 240)
    }
    private var running = false
    private val tickRunnable = object : Runnable {
        override fun run() {
            if (!running) return
            invalidate()
            postDelayed(this, 48L)
        }
    }

    fun startWave() {
        if (running) return
        running = true
        post(tickRunnable)
    }

    fun stopWave() {
        running = false
        removeCallbacks(tickRunnable)
    }

    override fun onDetachedFromWindow() {
        stopWave()
        super.onDetachedFromWindow()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val t = SystemClock.uptimeMillis() / 180.0
        val cy = height * 0.54f
        val r = 2.8f * dp
        for (i in 0 until 3) {
            val phase = t - i * 0.9
            val lift = (sin(phase).coerceAtLeast(0.0) * 3.5 * dp).toFloat()
            val alpha = (115 + (sin(phase) * 0.5 + 0.5) * 140).toInt().coerceIn(80, 255)
            dotPaint.alpha = alpha
            val cx = (9f + i * 9.5f) * dp
            canvas.drawCircle(cx, cy - lift, r, dotPaint)
        }
    }
}

private class SpeechBeakView(
    context: Context,
    private val dp: Float,
    fillArgb: Int,
    private val pointsUp: Boolean,
) : View(context) {
    var pointerFraction: Float = 0.5f
        set(value) {
            if (field != value) {
                field = value
                invalidate()
            }
        }
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
        color = fillArgb
    }
    private val path = Path()

    fun setFillColor(argb: Int) {
        paint.color = argb
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val px = (width * pointerFraction).coerceIn(14f * dp, (width - 14f * dp).coerceAtLeast(14f * dp))
        val hw = 7.5f * dp
        val h = height.toFloat()
        path.reset()
        if (pointsUp) {
            path.moveTo(px - hw, h)
            path.lineTo(px, 0f)
            path.lineTo(px + hw, h)
        } else {
            path.moveTo(px - hw, 0f)
            path.lineTo(px + hw, 0f)
            path.lineTo(px, h)
        }
        path.close()
        canvas.drawPath(path, paint)
    }
}

/**
 * L3 Minimal Hover Pill + Unified Combined Hover-Notification Pill (`OverlayHoverPillController`).
 *
 * - Supports `140ms` dwell on `ACTION_HOVER_ENTER`/`EXIT` (stylus/mouse/DeX + programmatic `setHoveredImmediate`)
 * - Standard Hover (`unreadCount == 0`): `24.dp` borderless pill `● Name` (+ optional `· Pinned`) `7.dp` above head crown
 * - Combined Pill (`unreadCount > 0`): replaces BOTH standalone L1a bubble and hover pill with ONE pill:
 *   `● Name` + filled chat icon (`Glyph.NOTIF_BUBBLE`) + circular emerald count badge (`1..9`, `9+`), NO text preview!
 * - Cleanly disabled (`View.GONE`) when `hoverModalEnabled == false` while standalone L1a stays active.
 */
class OverlayHoverPillController(
    context: Context,
    private val dp: Float,
    private val onCombinedUnreadClick: () -> Unit,
    private val onHoverStateChanged: (Boolean) -> Unit = {},
) {
    private val mainHandler = Handler(Looper.getMainLooper())
    val root: LinearLayout
    val nameLabel: TextView
    val pinnedSuffixLabel: TextView
    val combinedNotifCluster: LinearLayout
    val combinedCountBadge: TextView

    var hoverModalEnabled: Boolean = true
        private set
    var isDwellActive: Boolean = false
        private set
    private var pointerInsideShellOrPill: Boolean = false
    private var currentUnreadCount: Int = 0
    private var suppressedByOtherChrome: Boolean = false

    private val dwellEnterRunnable = Runnable {
        if (pointerInsideShellOrPill && hoverModalEnabled && !suppressedByOtherChrome) {
            isDwellActive = true
            onHoverStateChanged(true)
            refreshVisibility()
        }
    }

    private val dwellExitRunnable = Runnable {
        if (!pointerInsideShellOrPill) {
            isDwellActive = false
            onHoverStateChanged(false)
            refreshVisibility()
        }
    }

    init {
        val statusDot = View(context).apply {
            val d = (6 * dp).toInt()
            layoutParams = LinearLayout.LayoutParams(d, d).apply {
                marginEnd = (6 * dp).toInt()
            }
            background = OverlayVectorIcons.circleBackground(OverlayVectorIcons.EMERALD_BADGE)
        }

        nameLabel = TextView(context).apply {
            text = "GhostShell"
            setTextColor(Color.rgb(248, 250, 252))
            textSize = 11.5f
        }

        pinnedSuffixLabel = TextView(context).apply {
            text = " · Pinned"
            setTextColor(Color.rgb(148, 163, 184))
            textSize = 10.5f
            visibility = View.GONE
        }

        val notifIcon = ImageView(context).apply {
            val sz = (13 * dp).toInt()
            layoutParams = LinearLayout.LayoutParams(sz, sz).apply {
                marginStart = (7 * dp).toInt()
                marginEnd = (4 * dp).toInt()
            }
            setImageDrawable(OverlayVectorIcons.icon(OverlayVectorIcons.Glyph.NOTIF_BUBBLE, Color.rgb(248, 250, 252), sz))
        }

        combinedCountBadge = TextView(context).apply {
            text = "1"
            setTextColor(Color.WHITE)
            textSize = 9.5f
            gravity = Gravity.CENTER
            minimumWidth = (15 * dp).toInt()
            minimumHeight = (15 * dp).toInt()
            background = OverlayVectorIcons.glassCardBackground(OverlayVectorIcons.EMERALD_BADGE, 999f)
            setPadding((4 * dp).toInt(), 0, (4 * dp).toInt(), 0)
        }

        combinedNotifCluster = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            visibility = View.GONE
            addView(notifIcon)
            addView(combinedCountBadge)
        }

        root = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            minimumHeight = (24 * dp).toInt()
            background = OverlayVectorIcons.glassCardBackground(OverlayVectorIcons.DARK_SURFACE, 999f)
            val ph = (10 * dp).toInt()
            val pv = (4 * dp).toInt()
            setPadding(ph, pv, ph, pv)
            visibility = View.GONE
            addView(statusDot)
            addView(nameLabel)
            addView(pinnedSuffixLabel)
            addView(combinedNotifCluster)
            setOnHoverListener { _, ev ->
                when (ev.actionMasked) {
                    MotionEvent.ACTION_HOVER_ENTER -> onHoverSignal(true)
                    MotionEvent.ACTION_HOVER_EXIT -> onHoverSignal(false)
                }
                false
            }
            setOnClickListener {
                if (currentUnreadCount > 0) {
                    onCombinedUnreadClick()
                }
            }
        }
    }

    fun isShowingCombinedUnread(): Boolean =
        root.visibility == View.VISIBLE && currentUnreadCount > 0

    fun onHoverSignal(hovered: Boolean, dwellMs: Long = 140L) {
        pointerInsideShellOrPill = hovered
        mainHandler.removeCallbacks(dwellEnterRunnable)
        mainHandler.removeCallbacks(dwellExitRunnable)
        if (hovered) {
            if (!hoverModalEnabled || suppressedByOtherChrome) return
            if (dwellMs <= 0L) {
                isDwellActive = true
                onHoverStateChanged(true)
                refreshVisibility()
            } else {
                mainHandler.postDelayed(dwellEnterRunnable, dwellMs)
            }
        } else {
            mainHandler.postDelayed(dwellExitRunnable, 75L)
        }
    }

    fun setHoveredImmediate(hovered: Boolean) {
        onHoverSignal(hovered, dwellMs = 0L)
    }

    fun updateState(
        companionName: String,
        isPinned: Boolean,
        unreadCount: Int,
        hoverEnabled: Boolean,
        suppressed: Boolean,
        themeName: String? = null,
    ) {
        hoverModalEnabled = hoverEnabled
        suppressedByOtherChrome = suppressed
        currentUnreadCount = unreadCount.coerceAtLeast(0)
        nameLabel.text = companionName
        pinnedSuffixLabel.visibility = if (isPinned && currentUnreadCount == 0) View.VISIBLE else View.GONE
        if (currentUnreadCount > 0) {
            combinedCountBadge.text = OverlayVectorIcons.formatCompactBadgeCount(currentUnreadCount)
            combinedNotifCluster.visibility = View.VISIBLE
            root.isClickable = true
        } else {
            combinedNotifCluster.visibility = View.GONE
            root.isClickable = false
        }
        val light = OverlayVectorIcons.isLightThemeName(themeName)
        root.background = OverlayVectorIcons.glassCardBackground(
            if (light) OverlayVectorIcons.LIGHT_SURFACE else OverlayVectorIcons.DARK_SURFACE,
            999f,
        )
        nameLabel.setTextColor(if (light) Color.rgb(15, 23, 42) else Color.rgb(248, 250, 252))
        if (!hoverModalEnabled || suppressedByOtherChrome) {
            isDwellActive = false
        }
        refreshVisibility()
    }

    private fun refreshVisibility() {
        val shouldShow = hoverModalEnabled && isDwellActive && !suppressedByOtherChrome
        root.visibility = if (shouldShow) View.VISIBLE else View.GONE
    }
}

/**
 * Snooze `4.8s` Floating `z · z · Z` Vector Wave View (`OverlaySnoozeZzzView` & `MascotSnoozePillBuilder`).
 *
 * Replaces permanent `"Zzz · Tap to wake"` pill with a borderless `38x34.dp` rising vector `Zzz` wave
 * visible ONLY for `4.8s` (`snooze_zzz_visible == true`), fading smoothly over the final `750ms`, then `View.GONE`.
 */
class OverlaySnoozeZzzView(
    context: Context,
    private val dp: Float,
    onWakeClick: () -> Unit,
) : LinearLayout(context) {

    private var fadeMultiplier: Float = 1.0f
    private val zPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
        color = Color.rgb(199, 210, 254)
    }
    private val zPath = Path()
    private val animRunnable = object : Runnable {
        override fun run() {
            if (visibility == View.VISIBLE && isAttachedToWindow) {
                invalidate()
                postDelayed(this, 48L)
            }
        }
    }

    init {
        orientation = HORIZONTAL
        gravity = Gravity.CENTER
        setWillNotDraw(false)
        background = null // Strictly borderless, zero pill wrapper!
        minimumWidth = (38 * dp).toInt()
        minimumHeight = (34 * dp).toInt()
        visibility = View.GONE
        setOnClickListener { onWakeClick() }
    }

    fun updateSnoozeWave(zzzVisible: Boolean, remainingMs: Long) {
        if (!zzzVisible || remainingMs <= 0L) {
            removeCallbacks(animRunnable)
            fadeMultiplier = 0f
            alpha = 1.0f
            visibility = View.GONE
            return
        }
        fadeMultiplier = if (remainingMs < 750L) {
            (remainingMs.toFloat() / 750f).coerceIn(0f, 1f)
        } else {
            1.0f
        }
        alpha = fadeMultiplier
        if (visibility != View.VISIBLE) {
            visibility = View.VISIBLE
            post(animRunnable)
        } else {
            invalidate()
        }
    }

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val w = resolveSize((38 * dp).toInt(), widthMeasureSpec)
        val h = resolveSize((34 * dp).toInt(), heightMeasureSpec)
        setMeasuredDimension(w, h)
    }

    override fun onDetachedFromWindow() {
        removeCallbacks(animRunnable)
        super.onDetachedFromWindow()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val t = SystemClock.uptimeMillis() / 1000.0
        // 3 staggered `z · z · Z` vector glyphs drifting gently upward
        val specs = arrayOf(
            floatArrayOf(0.24f, 0.76f, 3.6f * dp, 0.0f),
            floatArrayOf(0.49f, 0.52f, 4.8f * dp, 0.7f),
            floatArrayOf(0.76f, 0.28f, 6.2f * dp, 1.4f),
        )
        for (spec in specs) {
            val baseX = width * spec[0]
            val baseY = height * spec[1]
            val halfSz = spec[2]
            val phase = t * 2.4 - spec[3]
            val bobY = (sin(phase) * 2.2 * dp).toFloat()
            val waveAlpha = ((0.55 + 0.45 * sin(phase)) * 245.0 * fadeMultiplier).toInt().coerceIn(0, 255)
            zPaint.strokeWidth = (halfSz * 0.34f).coerceAtLeast(1.6f * dp)
            zPaint.alpha = waveAlpha
            val cx = baseX
            val cy = baseY - bobY
            zPath.reset()
            zPath.moveTo(cx - halfSz, cy - halfSz * 0.85f)
            zPath.lineTo(cx + halfSz, cy - halfSz * 0.85f)
            zPath.lineTo(cx - halfSz, cy + halfSz * 0.85f)
            zPath.lineTo(cx + halfSz, cy + halfSz * 0.85f)
            canvas.drawPath(zPath, zPaint)
        }
    }
}

object MascotSnoozePillBuilder {
    fun build(context: Context, dp: Float, onWakeClick: () -> Unit): OverlaySnoozeZzzView =
        OverlaySnoozeZzzView(context, dp, onWakeClick)
}

/**
 * Top-Right Collapsible Diagnostics HUD Window (`DiagnosticsHudController`).
 */
class DiagnosticsHudController(context: Context, dp: Float) {
    private val collapsedPill: TextView
    private val expandedBox: LinearLayout
    private val detailLabel: TextView
    private var isExpanded: Boolean = false
    private var lastJsonSnapshot: String = "{}"
    val root: LinearLayout

    init {
        collapsedPill = TextView(context).apply {
            text = "24MB"
            setTextColor(Color.rgb(45, 212, 191))
            textSize = 11f
            background = OverlayVectorIcons.glassCardBackground(OverlayVectorIcons.DARK_SURFACE, 999f)
            setPadding((10 * dp).toInt(), (5 * dp).toInt(), (10 * dp).toInt(), (5 * dp).toInt())
            setOnClickListener { setExpanded(true) }
        }

        detailLabel = TextView(context).apply {
            text = "Heap: -- MB\nPos: (0, 0)\nState: Stand\nRate: 60 Hz"
            setTextColor(Color.rgb(226, 232, 240))
            textSize = 11f
            setPadding(0, (4 * dp).toInt(), 0, (6 * dp).toInt())
        }

        val copyBtn = TextView(context).apply {
            text = "COPY LOG"
            setTextColor(Color.rgb(15, 23, 42))
            textSize = 10.5f
            gravity = Gravity.CENTER
            background = OverlayVectorIcons.glassCardBackground(Color.rgb(45, 212, 191), 999f)
            setPadding((10 * dp).toInt(), (5 * dp).toInt(), (10 * dp).toInt(), (5 * dp).toInt())
            setOnClickListener {
                val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                cm?.setPrimaryClip(ClipData.newPlainText("GhostNShellDiagnostics", lastJsonSnapshot))
                text = "COPIED"
                postDelayed({ text = "COPY LOG" }, 1400L)
            }
        }

        val collapseBtn = TextView(context).apply {
            text = "HIDE"
            setTextColor(Color.rgb(148, 163, 184))
            textSize = 10.5f
            gravity = Gravity.CENTER
            background = OverlayVectorIcons.glassCardBackground(OverlayVectorIcons.DARK_DRAWER, 999f)
            setPadding((10 * dp).toInt(), (5 * dp).toInt(), (10 * dp).toInt(), (5 * dp).toInt())
            setOnClickListener { setExpanded(false) }
        }

        expandedBox = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
            background = OverlayVectorIcons.glassCardBackground(OverlayVectorIcons.DARK_SURFACE, 16f * dp)
            val p = (10 * dp).toInt()
            setPadding(p, p, p, p)
            addView(TextView(context).apply {
                text = "GhostNShell Telemetry"
                setTextColor(Color.rgb(45, 212, 191))
                textSize = 11.5f
            })
            addView(detailLabel)
            addView(LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                addView(copyBtn, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
                    marginEnd = (6 * dp).toInt()
                })
                addView(collapseBtn)
            })
        }

        root = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.END
            visibility = View.GONE
            addView(collapsedPill)
            addView(expandedBox)
        }
    }

    private fun setExpanded(exp: Boolean) {
        isExpanded = exp
        collapsedPill.visibility = if (exp) View.GONE else View.VISIBLE
        expandedBox.visibility = if (exp) View.VISIBLE else View.GONE
    }

    fun updateMetrics(x: Int, y: Int, stateName: String, physicsHz: Int, companionCount: Int) {
        val rt = Runtime.getRuntime()
        val usedMb = ((rt.totalMemory() - rt.freeMemory()) / (1024L * 1024L)).coerceAtLeast(1L)
        collapsedPill.text = "${usedMb}MB"
        detailLabel.text = "Heap: ${usedMb} MB · Swarm: $companionCount\nPos: ($x, $y)\nState: $stateName\nRate: $physicsHz Hz"
        lastJsonSnapshot = """{"heap_mb":$usedMb,"x":$x,"y":$y,"state":"$stateName","physics_hz":$physicsHz,"companions":$companionCount,"ts":${System.currentTimeMillis()}}"""
    }
}
