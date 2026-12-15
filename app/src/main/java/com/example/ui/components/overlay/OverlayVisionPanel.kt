package com.example.ui.components.overlay

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.ui.components.icons.CompanionVectorIcon

/**
 * GhostShell Minimal Vision Hub Panel (Zero Borders, Zero Raw Emojis, Matte-Velvet Glass).
 */
@Composable
fun OverlayVisionPanel(
    visionMode: String,
    isVisionActive: Boolean,
    visionHz: Int,
    onTakeScreenshotClicked: () -> Unit,
    onStartShareScreenClicked: () -> Unit,
    onStartShareAppClicked: () -> Unit,
    onStopVisionClicked: () -> Unit,
    onSelectMode: (String) -> Unit,
    onHzChanged: (Int) -> Unit,
    onCloseClicked: () -> Unit,
    modifier: Modifier = Modifier,
    theme: CompanionTheme = CompanionTheme.GOOGLE_DARK,
    characterName: String = "Companion"
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .shadow(elevation = 12.dp, shape = RoundedCornerShape(20.dp), spotColor = Color.Black.copy(alpha = 0.35f))
            .clip(RoundedCornerShape(20.dp))
            .background(theme.panelBg)
            .padding(horizontal = 14.dp, vertical = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                CompanionVectorIcon(
                    name = "tray_vision",
                    color = theme.accentColor,
                    size = 16.dp
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = "Vision",
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    color = theme.panelTextPrimary
                )
                Spacer(modifier = Modifier.width(8.dp))

                val statusText = if (isVisionActive) "Live (${visionHz}Hz)" else "Ready"
                val statusBg = if (isVisionActive) CompanionTheme.EmeraldBadgeColor.copy(alpha = 0.16f) else theme.trayHoverBg
                val statusColor = if (isVisionActive) CompanionTheme.EmeraldBadgeColor else theme.panelTextSecondary

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .background(statusBg)
                        .padding(horizontal = 8.dp, vertical = 2.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(6.dp)
                            .clip(CircleShape)
                            .background(statusColor)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = statusText,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = statusColor
                    )
                }
            }

            Box(
                modifier = Modifier
                    .size(28.dp)
                    .clip(CircleShape)
                    .background(theme.trayHoverBg)
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        onClick = onCloseClicked
                    ),
                contentAlignment = Alignment.Center
            ) {
                CompanionVectorIcon(
                    name = "close",
                    color = theme.panelTextSecondary,
                    size = 13.dp
                )
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            MinimalVisionActionCard(
                modifier = Modifier.weight(1f),
                iconName = "camera",
                title = "Snapshot",
                subtitle = "Analyze now",
                accentColor = theme.accentColor,
                isActive = false,
                theme = theme,
                onClick = {
                    onSelectMode("ONESHOT")
                    onTakeScreenshotClicked()
                }
            )

            MinimalVisionActionCard(
                modifier = Modifier.weight(1f),
                iconName = "live_share",
                title = "Live Stream",
                subtitle = if (isVisionActive) "Streaming" else "Watch screen",
                accentColor = CompanionTheme.EmeraldBadgeColor,
                isActive = isVisionActive,
                theme = theme,
                onClick = {
                    onSelectMode("SHARE_SCREEN")
                    if (isVisionActive) {
                        onStopVisionClicked()
                    } else {
                        onStartShareScreenClicked()
                    }
                }
            )
        }

        AnimatedVisibility(
            visible = isVisionActive,
            enter = fadeIn(),
            exit = fadeOut()
        ) {
            Column(modifier = Modifier.padding(top = 10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Rate:",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Medium,
                            color = theme.panelTextSecondary
                        )
                        listOf(1 to "1 Hz", 2 to "2 Hz", 5 to "5 Hz").forEach { (hz, label) ->
                            val isSelected = (visionHz == hz)
                            val pillBg = if (isSelected) CompanionTheme.EmeraldBadgeColor else theme.trayHoverBg
                            val pillText = if (isSelected) Color.White else theme.panelTextSecondary

                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(pillBg)
                                    .clickable(
                                        interactionSource = remember { MutableInteractionSource() },
                                        indication = null,
                                        onClick = { onHzChanged(hz) }
                                    )
                                    .padding(horizontal = 6.dp, vertical = 3.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = label,
                                    fontSize = 10.sp,
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                                    color = pillText
                                )
                            }
                        }
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(Color(0xFFEF4444).copy(alpha = 0.16f))
                            .clickable(
                                interactionSource = remember { MutableInteractionSource() },
                                indication = null,
                                onClick = onStopVisionClicked
                            )
                            .padding(horizontal = 8.dp, vertical = 4.dp)
                    ) {
                        CompanionVectorIcon(
                            name = "stop",
                            color = Color(0xFFEF4444),
                            size = 11.dp
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = "Stop",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFFEF4444)
                        )
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(8.dp))

        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center
        ) {
            CompanionVectorIcon(
                name = "shield_check",
                color = theme.panelTextSecondary.copy(alpha = 0.7f),
                size = 11.dp
            )
            Spacer(modifier = Modifier.width(4.dp))
            Text(
                text = "Private & Secure: Android MediaProjection",
                fontSize = 9.sp,
                color = theme.panelTextSecondary.copy(alpha = 0.7f),
                textAlign = TextAlign.Center
            )
        }
    }
}

@Composable
private fun MinimalVisionActionCard(
    modifier: Modifier = Modifier,
    iconName: String,
    title: String,
    subtitle: String,
    accentColor: Color,
    isActive: Boolean,
    theme: CompanionTheme,
    onClick: () -> Unit
) {
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()

    val scaleFactor by animateFloatAsState(
        targetValue = if (isPressed) 0.94f else 1.0f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessLow
        ),
        label = "vision_card_scale"
    )

    val cardBg = if (isActive) accentColor.copy(alpha = 0.18f) else theme.trayHoverBg

    Box(
        modifier = modifier
            .height(58.dp)
            .graphicsLayer {
                scaleX = scaleFactor
                scaleY = scaleFactor
            }
            .clip(RoundedCornerShape(14.dp))
            .background(cardBg)
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                onClick = onClick
            )
            .padding(horizontal = 10.dp, vertical = 6.dp),
        contentAlignment = Alignment.CenterStart
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(CircleShape)
                    .background(accentColor.copy(alpha = 0.14f)),
                contentAlignment = Alignment.Center
            ) {
                CompanionVectorIcon(
                    name = iconName,
                    interactionSource = interactionSource,
                    color = accentColor,
                    size = 16.dp
                )
            }

            Column {
                Text(
                    text = title,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    color = if (isActive) accentColor else theme.panelTextPrimary
                )
                Text(
                    text = subtitle,
                    fontSize = 9.sp,
                    color = theme.panelTextSecondary
                )
            }
        }
    }
}
