package com.example.ui.components.overlay

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.hoverable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.tinyavatar.debugBounds
import com.example.ui.components.icons.CompanionVectorIcon

private val HOVER_PARENS_REGEX = Regex("""\s*\(.*?\)\s*""")
private val HOVER_FPS_TAG_REGEX = Regex("""\b\d+f(?:ps)?\b""", RegexOption.IGNORE_CASE)
private val MULTI_SPACE_REGEX = Regex("""\s+""")

internal fun formatHoverPersonaName(rawName: String): String {
    val cleaned = rawName
        .replace(HOVER_PARENS_REGEX, " ")
        .replace(HOVER_FPS_TAG_REGEX, "")
        .replace(MULTI_SPACE_REGEX, " ")
        .trim()
    return cleaned.ifEmpty { rawName.trim().ifEmpty { "Shell" } }
}

/**
 * MascotHoverPill (Shell UI Rig L3 — Minimal Identity Pill & Concentric Combined Hover-Notification Pill).
 *
 * 1:1 parity with Desktop Electron `overlay_app.js` & `overlay.css`:
 *  - Positioned `5.dp` above the visible head crown on pointer/stylus hover (`140ms` dwell).
 *  - Strips technical frame-rate tags (`"Lucy 24f"` -> `"Lucy"`) for an intimate persona nameplate.
 *  - When `unreadCount == 0`: Minimal `24.dp` borderless pill (`● Name` + optional muted state dot & label).
 *  - When `unreadCount > 0`: Concentric clickable `26.dp` Combined Pill (`Name` + unified `18.dp` inner
 *    unread capsule containing solid `11.5.dp` chat icon + tabular count, subtle translucent emerald tint
 *    at rest that illuminates to solid `#10B981` on hover/press; omits redundant left green dot and strictly
 *    omits message preview text).
 */
@Composable
fun MascotHoverPill(
    visible: Boolean,
    characterName: String,
    unreadCount: Int,
    statusSubtitle: String? = null,
    statusDotColor: Color = CompanionTheme.EmeraldBadgeColor,
    theme: CompanionTheme,
    mascotLeftDp: Dp,
    mascotTopDp: Dp,
    mascotSizeDp: Dp,
    headCrownOffsetDp: Dp = 0.dp,
    maxWindowWidthDp: Dp,
    onOpenUnreadMessage: () -> Unit,
    isTelemetryEnabled: Boolean = false,
    modifier: Modifier = Modifier
) {
    val density = LocalDensity.current
    var measuredWidthPx by remember { mutableIntStateOf(0) }
    val isCombinedUnread = unreadCount > 0
    val cleanCharacterName = remember(characterName) { formatHoverPersonaName(characterName) }
    val cleanSubtitle = remember(statusSubtitle) {
        statusSubtitle?.trim()?.removePrefix("·")?.trim()?.takeIf { it.isNotEmpty() }
    }
    val uiScale = OverlayGeometry.uiChromeScale(mascotSizeDp)
    val pillHeightDp = (if (isCombinedUnread) OverlayGeometry.CombinedHoverPillHeight else OverlayGeometry.HoverPillHeight) * uiScale

    val estWidthDp = if (measuredWidthPx > 0) {
        with(density) { measuredWidthPx.toDp() }
    } else if (isCombinedUnread) {
        92.dp * uiScale
    } else {
        72.dp * uiScale
    }

    val mascotCenterXDp = mascotLeftDp + mascotSizeDp / 2
    val pillLeftDp = (mascotCenterXDp - estWidthDp / 2).coerceIn(
        2.dp,
        (maxWindowWidthDp - estWidthDp - 2.dp).coerceAtLeast(2.dp)
    )
    val crownTopDp = mascotTopDp + headCrownOffsetDp
    val pillTopDp = (crownTopDp - OverlayGeometry.HoverCrownGap - pillHeightDp).coerceAtLeast(1.dp)

    val interactionSource = remember { MutableInteractionSource() }
    val isHovered by interactionSource.collectIsHoveredAsState()
    val isPressed by interactionSource.collectIsPressedAsState()
    val isHighlighted = isCombinedUnread && (isHovered || isPressed)

    val restingChipBg = if (theme == CompanionTheme.GOOGLE_LIGHT) {
        Color(0x2110B981)
    } else {
        Color(0x2B10B981)
    }
    val restingChipInk = if (theme == CompanionTheme.GOOGLE_LIGHT) {
        Color(0xFF059669)
    } else {
        Color(0xFF34D399)
    }
    val chipBgColor by animateColorAsState(
        targetValue = if (isHighlighted) CompanionTheme.EmeraldBadgeColor else restingChipBg,
        animationSpec = tween(160),
        label = "hoverNotifChipBg"
    )
    val chipInkColor by animateColorAsState(
        targetValue = if (isHighlighted) Color.White else restingChipInk,
        animationSpec = tween(160),
        label = "hoverNotifChipInk"
    )

    AnimatedVisibility(
        visible = visible,
        enter = fadeIn(tween(140)) + scaleIn(tween(150), initialScale = 0.94f),
        exit = fadeOut(tween(110)) + scaleOut(tween(110), targetScale = 0.96f),
        modifier = modifier
            .offset(x = pillLeftDp, y = pillTopDp)
            .onSizeChanged { measuredWidthPx = it.width }
            .debugBounds(isTelemetryEnabled, "L3 Hover Pill", Color.Cyan)
    ) {
        val baseModifier = Modifier
            .height(pillHeightDp)
            .shadow(elevation = 10.dp, shape = CircleShape, spotColor = Color.Black.copy(alpha = 0.30f))
            .clip(CircleShape)
            .background(theme.bubbleBg)
            .let { mod ->
                if (isCombinedUnread) {
                    mod
                        .hoverable(interactionSource = interactionSource)
                        .clickable(
                            interactionSource = interactionSource,
                            indication = null,
                            onClick = onOpenUnreadMessage
                        )
                } else {
                    mod
                }
            }
            .padding(
                start = (if (isCombinedUnread) 11.dp else 10.dp) * uiScale,
                end = (if (isCombinedUnread) 4.dp else 10.dp) * uiScale
            )

        Row(
            modifier = baseModifier,
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center
        ) {
            if (!isCombinedUnread) {
                Box(
                    modifier = Modifier
                        .size(5.dp * uiScale)
                        .clip(CircleShape)
                        .background(statusDotColor)
                )
                Spacer(modifier = Modifier.width(6.dp * uiScale))
            }

            Text(
                text = cleanCharacterName,
                color = theme.bubbleText,
                fontSize = (11.5f * uiScale).sp,
                fontWeight = FontWeight.SemiBold,
                letterSpacing = (-0.14).sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )

            if (isCombinedUnread) {
                Spacer(modifier = Modifier.width(7.dp * uiScale))
                val countLabel = if (unreadCount > 9) "9+" else unreadCount.toString()
                Row(
                    modifier = Modifier
                        .height(18.dp * uiScale)
                        .clip(CircleShape)
                        .background(chipBgColor)
                        .padding(horizontal = 7.dp * uiScale),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center
                ) {
                    CompanionVectorIcon(
                        name = "hover_chat",
                        color = chipInkColor,
                        size = 11.5.dp * uiScale
                    )
                    Spacer(modifier = Modifier.width(3.5.dp * uiScale))
                    Text(
                        text = countLabel,
                        color = chipInkColor,
                        style = TextStyle(
                            fontSize = (10f * uiScale).sp,
                            fontWeight = FontWeight.Bold,
                            lineHeight = (10f * uiScale).sp,
                            fontFeatureSettings = "tnum"
                        ),
                        textAlign = TextAlign.Center,
                        maxLines = 1
                    )
                }
            } else if (cleanSubtitle != null) {
                Spacer(modifier = Modifier.width(5.5.dp * uiScale))
                Box(
                    modifier = Modifier
                        .size(2.5.dp * uiScale)
                        .clip(CircleShape)
                        .background(theme.panelTextSecondary.copy(alpha = 0.55f))
                )
                Spacer(modifier = Modifier.width(5.5.dp * uiScale))
                Text(
                    text = cleanSubtitle,
                    color = theme.panelTextSecondary,
                    fontSize = (10.5f * uiScale).sp,
                    fontWeight = FontWeight.Medium,
                    maxLines = 1
                )
            }
        }
    }
}
