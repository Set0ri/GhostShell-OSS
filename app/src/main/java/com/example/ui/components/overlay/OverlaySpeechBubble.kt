package com.example.ui.components.overlay

import android.graphics.Bitmap
import android.view.MotionEvent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandHorizontally
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.shrinkHorizontally
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.input.pointer.pointerInteropFilter
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.ui.components.icons.CompanionVectorIcon
import com.example.ui.components.icons.GhostShellVectorPaths
import kotlin.math.PI
import kotlin.math.sin

/**
 * Formats inline `` `code` `` chips and `**bold**` spans cleanly inside companion speech bubbles.
 */
private fun formatRichSpeechAnnotatedString(
    rawText: String,
    accentColor: Color
): AnnotatedString = buildAnnotatedString {
    val tokenRegex = Regex("`([^`]+)`|\\*\\*([^*]+)\\*\\*")
    var cursor = 0
    for (match in tokenRegex.findAll(rawText)) {
        if (match.range.first > cursor) {
            append(rawText.substring(cursor, match.range.first))
        }
        val codeToken = match.groups[1]?.value
        val boldToken = match.groups[2]?.value
        if (codeToken != null) {
            withStyle(
                SpanStyle(
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 12.sp,
                    color = accentColor,
                    background = accentColor.copy(alpha = 0.16f)
                )
            ) {
                append(" $codeToken ")
            }
        } else if (boldToken != null) {
            withStyle(SpanStyle(fontWeight = FontWeight.Bold)) {
                append(boldToken)
            }
        }
        cursor = match.range.last + 1
    }
    if (cursor < rawText.length) {
        append(rawText.substring(cursor))
    }
}

@Composable
private fun SpeechThinkingDots(dotColor: Color) {
    val infiniteTransition = rememberInfiniteTransition(label = "l2_thinking_wave")
    val phase by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = (2.0 * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1200, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "thinking_phase"
    )
    Row(
        horizontalArrangement = Arrangement.spacedBy(5.dp),
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier.padding(vertical = 4.dp, horizontal = 2.dp)
    ) {
        for (i in 0..2) {
            val w = sin(phase - i * 0.75f)
            val dy = (-2.2f * w.coerceAtLeast(0f))
            val alpha = (0.42f + 0.58f * ((w + 1f) * 0.5f)).coerceIn(0.35f, 1f)
            Box(
                modifier = Modifier
                    .offset(y = dy.dp)
                    .size(6.dp)
                    .clip(CircleShape)
                    .background(dotColor.copy(alpha = alpha))
            )
        }
    }
}

/**
 * OverlaySpeechBubble (Shell UI Rig L2 — Minimal Companion Chat Message Modal).
 *
 * 1:1 parity with `GhostNShell 2.0/apps/shell_ui_rig/public/js/components/speech_and_hover.js`:
 *  - Pure message body (`max-width: 248.dp` standalone, `288.dp` paired) on `0.80f` matte-velvet glass
 *  - Zero author header, zero 4-button toolbar, zero `YOU` banner, zero quick-reply chips, zero bottom `2.dp` TTL bar, zero borders
 *  - Inside concentric top-right `×` close button (`18.dp` clean tap target at `top: 5.dp, end: 5.dp`)
 *  - Organic quadratic `18x8.dp` Canvas beak tracking shell X (`tailOffsetDp`), flipping cleanly to top when ceiling-clamped
 *  - Bottom-right leftward-expanding Reply pill (`end: 6.dp, bottom: -9.dp`, `23.dp` circular `↩` expanding to `"Reply... ↩"`)
 */
@OptIn(ExperimentalComposeUiApi::class)
@Composable
fun OverlaySpeechBubble(
    visible: Boolean,
    text: String,
    onClose: () -> Unit,
    modifier: Modifier = Modifier,
    imageBitmap: Bitmap? = null,
    author: String? = null,
    theme: CompanionTheme = CompanionTheme.GOOGLE_DARK,
    tailOffsetDp: Float = 0f,
    isTailOnTop: Boolean = false,
    isExpanded: Boolean = false,
    isPairedWithTalk: Boolean = false,
    isThinking: Boolean = false,
    promptContext: String? = null,
    quickReplies: List<String> = emptyList(),
    onReply: (() -> Unit)? = null,
    onCopy: ((String) -> Unit)? = null,
    onToggleExpand: (() -> Unit)? = null,
    onQuickReply: ((String) -> Unit)? = null,
    onHoverChanged: ((Boolean) -> Unit)? = null
) {
    val hasDisplayableContent = text.isNotBlank() || isThinking || imageBitmap != null
    var isReplyHovered by remember { mutableStateOf(false) }
    val replyInteraction = remember { MutableInteractionSource() }
    val isReplyPressed by replyInteraction.collectIsPressedAsState()
    val closeInteraction = remember { MutableInteractionSource() }
    val isClosePressed by closeInteraction.collectIsPressedAsState()

    val showReplyPill = onReply != null && !isPairedWithTalk && !isThinking
    val showBeak = !isPairedWithTalk
    val maxBubbleWidth = if (isPairedWithTalk) OverlayGeometry.TalkPanelWidth else OverlayGeometry.SpeechBubbleWidth
    val cardShape = RoundedCornerShape(17.dp)

    // Bottom clearance inside measured bounds so both the 8.dp beak and -9.dp Reply pill overhang never clip!
    val bottomOverhangSpaceDp = when {
        showReplyPill -> 9.dp
        showBeak && !isTailOnTop -> 8.dp
        else -> 0.dp
    }
    val topBeakSpaceDp = if (showBeak && isTailOnTop) 8.dp else 0.dp

    AnimatedVisibility(
        visible = visible && hasDisplayableContent,
        enter = fadeIn(tween(150)) + scaleIn(tween(170, easing = FastOutSlowInEasing), initialScale = 0.94f),
        exit = fadeOut(tween(120)) + scaleOut(tween(120), targetScale = 0.95f),
        modifier = modifier
    ) {
        Box(
            modifier = Modifier
                .widthIn(min = 96.dp, max = maxBubbleWidth)
                .let {
                    if (isPairedWithTalk) it.fillMaxWidth() else it
                }
                .pointerInteropFilter { event ->
                    when (event.actionMasked) {
                        MotionEvent.ACTION_HOVER_ENTER, MotionEvent.ACTION_HOVER_MOVE -> {
                            onHoverChanged?.invoke(true)
                        }
                        MotionEvent.ACTION_HOVER_EXIT -> {
                            onHoverChanged?.invoke(false)
                            isReplyHovered = false
                        }
                    }
                    false
                }
        ) {
            // Top organic quadratic 18x8.dp beak (when ceiling-clamped below companion feet)
            if (showBeak && isTailOnTop) {
                Canvas(
                    modifier = Modifier
                        .align(Alignment.TopCenter)
                        .offset(x = tailOffsetDp.dp)
                        .size(width = 18.dp, height = 8.dp)
                ) {
                    val sx = size.width / GhostShellVectorPaths.SPEECH_BEAK_VB_WIDTH
                    val sy = size.height / GhostShellVectorPaths.SPEECH_BEAK_VB_HEIGHT
                    withTransform({
                        scale(scaleX = sx, scaleY = sy, pivot = Offset.Zero)
                    }) {
                        drawPath(path = GhostShellVectorPaths.speechBeakUpPath, color = theme.bubbleBg)
                    }
                }
            }

            // Main Matte-Velvet Liquid Glass Message Surface (Zero Borders)
            Box(
                modifier = Modifier
                    .let { if (isPairedWithTalk) it.fillMaxWidth() else it }
                    .padding(top = topBeakSpaceDp, bottom = bottomOverhangSpaceDp)
                    .shadow(
                        elevation = 10.dp,
                        shape = cardShape,
                        spotColor = Color.Black.copy(alpha = 0.34f),
                        clip = false
                    )
                    .clip(cardShape)
                    .background(theme.bubbleBg)
            ) {
                Column(
                    modifier = Modifier
                        .padding(
                            start = 13.dp,
                            end = 25.dp,
                            top = 10.dp,
                            bottom = if (showReplyPill) 13.dp else 10.dp
                        )
                ) {
                    if (imageBitmap != null) {
                        Image(
                            bitmap = imageBitmap.asImageBitmap(),
                            contentDescription = "Attached preview",
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(max = 128.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .padding(bottom = 6.dp),
                            contentScale = ContentScale.Crop
                        )
                    }

                    if (isThinking && text.isBlank()) {
                        SpeechThinkingDots(dotColor = theme.panelTextSecondary)
                    } else if (text.isNotBlank()) {
                        val formattedText = remember(text, theme.accentColor) {
                            formatRichSpeechAnnotatedString(text, theme.accentColor)
                        }
                        Box(
                            modifier = Modifier
                                .heightIn(max = 176.dp)
                                .verticalScroll(rememberScrollState())
                        ) {
                            Text(
                                text = formattedText,
                                fontSize = 13.sp,
                                color = theme.bubbleText,
                                fontWeight = FontWeight.Normal,
                                lineHeight = 18.5.sp,
                                textAlign = TextAlign.Start
                            )
                        }
                    }
                }

                // Inside Concentric Top-Right × Close Button (18.dp tap target at top: 5.dp, end: 5.dp)
                Box(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(top = 5.dp, end = 5.dp)
                        .size(18.dp)
                        .clip(CircleShape)
                        .background(
                            if (isClosePressed) theme.trayHoverBg else Color.Transparent
                        )
                        .clickable(
                            interactionSource = closeInteraction,
                            indication = null,
                            onClick = onClose
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    CompanionVectorIcon(
                        name = "close",
                        color = theme.panelTextSecondary.copy(alpha = 0.82f),
                        size = 10.5.dp
                    )
                }
            }

            // Bottom organic quadratic 18x8.dp beak tracking shell X
            if (showBeak && !isTailOnTop) {
                Canvas(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .padding(bottom = (bottomOverhangSpaceDp - 8.dp).coerceAtLeast(0.dp))
                        .offset(x = tailOffsetDp.dp)
                        .size(width = 18.dp, height = 8.dp)
                ) {
                    val sx = size.width / GhostShellVectorPaths.SPEECH_BEAK_VB_WIDTH
                    val sy = size.height / GhostShellVectorPaths.SPEECH_BEAK_VB_HEIGHT
                    withTransform({
                        scale(scaleX = sx, scaleY = sy, pivot = Offset.Zero)
                    }) {
                        drawPath(path = GhostShellVectorPaths.speechBeakDownPath, color = theme.bubbleBg)
                    }
                }
            }

            // Bottom-Right Leftward-Expanding Reply Pill (`end: 6.dp, bottom: -9.dp` overhang, `23.dp` height)
            if (showReplyPill && onReply != null) {
                val expandReplyLabel = isReplyHovered || isReplyPressed
                val replyPillBg = when (theme) {
                    CompanionTheme.GOOGLE_LIGHT -> Color(0xF2FFFFFF)
                    CompanionTheme.GOOGLE_DARK -> Color(0xEE1E2332)
                    CompanionTheme.NEON_COSMOS -> Color(0xEE221B3D)
                }
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center,
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .padding(end = 6.dp)
                        .height(23.dp)
                        .shadow(elevation = 6.dp, shape = CircleShape, spotColor = Color.Black.copy(alpha = 0.30f))
                        .clip(CircleShape)
                        .background(replyPillBg)
                        .pointerInteropFilter { event ->
                            when (event.actionMasked) {
                                MotionEvent.ACTION_HOVER_ENTER, MotionEvent.ACTION_HOVER_MOVE -> {
                                    isReplyHovered = true
                                    onHoverChanged?.invoke(true)
                                }
                                MotionEvent.ACTION_HOVER_EXIT -> {
                                    isReplyHovered = false
                                }
                            }
                            false
                        }
                        .clickable(
                            interactionSource = replyInteraction,
                            indication = null,
                            onClick = onReply
                        )
                        .padding(
                            start = if (expandReplyLabel) 9.dp else 5.5.dp,
                            end = 5.5.dp
                        )
                ) {
                    AnimatedVisibility(
                        visible = expandReplyLabel,
                        enter = fadeIn(tween(130)) + expandHorizontally(tween(150), expandFrom = Alignment.End),
                        exit = fadeOut(tween(100)) + shrinkHorizontally(tween(120), shrinkTowards = Alignment.End)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = "Reply...",
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = theme.accentColor,
                                maxLines = 1
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                        }
                    }
                    CompanionVectorIcon(
                        name = "reply",
                        color = theme.accentColor,
                        size = 12.dp
                    )
                }
            }
        }
    }
}
