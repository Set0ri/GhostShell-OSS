package com.ghostnshell.ui

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ghostnshell.overlay.PermissionRequestActivity
import kotlin.math.sin

/**
 * GhostShell 2.0 — Pop-Out Hologram Animated SVG Vector Showcase
 *
 * 5-Beat Vector Choreography:
 * 1. Dormant Shell: Desaturated mech shell resting inside miniature mock screen frame
 * 2. Ghost Drift & Double-Take: Unbound spirit floats in, pauses with widened eyes
 * 3. Cockpit Dive & Radial Sync Pulse: Ghost dives into cockpit, #37B396 teal sync wave powers shell
 * 4. Screen Breakout ("Pop Out!"): Leaps outside the mock frame bezel (1.38x scale + parallax shadow)
 * 5. Scrubber Pills & Live "Pop Out Live!" CTA deploying GhostShell onto the desktop/screen overlay
 *
 * Strictly adheres to Zero Borders Policy and Zero Emojis.
 */
@Composable
fun GhostShellIntroAnimatedSvg(
    modifier: Modifier = Modifier,
    onPopOutLive: (() -> Unit)? = null,
) {
    val context = LocalContext.current
    val theme = LocalGhostTheme.current
    var selectedBeat by remember { mutableIntStateOf(0) }

    val transition = rememberInfiniteTransition(label = "GhostShellIntroLoop")
    val loopProgress by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(6800, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "v2LoopProgress",
    )

    val effectiveT = when (selectedBeat) {
        1 -> 0.22f
        2 -> 0.52f
        3 -> 0.82f
        else -> loopProgress
    }

    val panelColor = theme.cardTranslucent
    val cardBg = theme.cardElevated
    val tealAccent = Color(0xFF37B396)
    val tealBand = Color(0xFF338F78)
    val ghostWhite = Color(0xFFFEFEFE)
    val cockpitDark = Color(0xFF28292D)

    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(cardBg)
            .graphicsLayer { clip = false }
            .padding(14.dp),
    ) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            // Stage Viewport with clip = false for Breakout Leap
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(175.dp)
                    .graphicsLayer { clip = false },
                contentAlignment = Alignment.Center,
            ) {
                Canvas(
                    modifier = Modifier
                        .size(width = 280.dp, height = 170.dp)
                        .graphicsLayer { clip = false },
                ) {
                    val w = size.width
                    val h = size.height

                    fun px(ratio: Float) = ratio * w
                    fun py(ratio: Float) = ratio * h

                    // Mock Smartphone Chassis (Zero borders, translucent paper)
                    val phoneW = px(0.72f)
                    val phoneH = py(0.70f)
                    val phoneX = (w - phoneW) / 2f
                    val phoneY = py(0.18f)

                    // Ambient Shadow behind Phone
                    drawRoundRect(
                        color = Color.Black.copy(alpha = 0.24f),
                        topLeft = Offset(phoneX, phoneY + 4.dp.toPx()),
                        size = Size(phoneW, phoneH),
                        cornerRadius = CornerRadius(16.dp.toPx(), 16.dp.toPx()),
                    )
                    // Phone Surface
                    drawRoundRect(
                        color = panelColor,
                        topLeft = Offset(phoneX, phoneY),
                        size = Size(phoneW, phoneH),
                        cornerRadius = CornerRadius(16.dp.toPx(), 16.dp.toPx()),
                    )

                    // Mock Status Bar
                    val barH = 14.dp.toPx()
                    drawRoundRect(
                        color = theme.bgDeep.copy(alpha = 0.45f),
                        topLeft = Offset(phoneX, phoneY),
                        size = Size(phoneW, barH),
                        cornerRadius = CornerRadius(16.dp.toPx(), 16.dp.toPx()),
                    )
                    val dotY = phoneY + barH / 2f
                    drawCircle(color = Color(0xFFFF5F56), radius = 2.5.dp.toPx(), center = Offset(phoneX + 10.dp.toPx(), dotY))
                    drawCircle(color = Color(0xFFFFBD2E), radius = 2.5.dp.toPx(), center = Offset(phoneX + 17.dp.toPx(), dotY))
                    drawCircle(color = Color(0xFF27C93F), radius = 2.5.dp.toPx(), center = Offset(phoneX + 24.dp.toPx(), dotY))

                    // Mock Screen Content Rows
                    drawRoundRect(
                        color = theme.textPrimary.copy(alpha = 0.08f),
                        topLeft = Offset(phoneX + 12.dp.toPx(), phoneY + barH + 8.dp.toPx()),
                        size = Size(phoneW * 0.40f, 4.dp.toPx()),
                        cornerRadius = CornerRadius(2.dp.toPx(), 2.dp.toPx()),
                    )
                    drawRoundRect(
                        color = theme.textPrimary.copy(alpha = 0.05f),
                        topLeft = Offset(phoneX + 12.dp.toPx(), phoneY + barH + 16.dp.toPx()),
                        size = Size(phoneW * 0.25f, 3.dp.toPx()),
                        cornerRadius = CornerRadius(1.5f.dp.toPx(), 1.5f.dp.toPx()),
                    )

                    // Pedestal Dock inside screen
                    val dockW = phoneW * 0.55f
                    val dockH = 10.dp.toPx()
                    val dockX = phoneX + (phoneW - dockW) / 2f
                    val dockY = phoneY + phoneH - dockH - 6.dp.toPx()
                    drawRoundRect(
                        color = tealAccent.copy(alpha = 0.15f),
                        topLeft = Offset(dockX, dockY),
                        size = Size(dockW, dockH),
                        cornerRadius = CornerRadius(5.dp.toPx(), 5.dp.toPx()),
                    )

                    // Trajectory Coordinates
                    val centerX = phoneX + phoneW / 2f
                    val baseShellY = dockY - 20.dp.toPx()

                    val isDormant = effectiveT < 0.46f
                    val shellColor = if (isDormant) Color(0xFF2D453E) else tealAccent
                    val bandColor = if (isDormant) Color(0xFF223530) else tealBand

                    val ghostTargetX = centerX
                    val baseShellWidth = 56.dp.toPx()
                    val baseUnitScale = baseShellWidth / GhostShellVectorPaths.VB_WIDTH
                    val ghostTargetY = baseShellY - GhostShellVectorPaths.GHOST_OFFSET_Y_FROM_SHELL * baseUnitScale

                    val ghostCurrentX: Float
                    val ghostCurrentY: Float
                    val ghostScale: Float
                    val ghostEyesScale: Float
                    val syncRingRadius: Float
                    val syncRingAlpha: Float

                    val avatarBreakoutY: Float
                    val avatarScale: Float
                    val breakoutShadowAlpha: Float

                    if (effectiveT < 0.34f) {
                        val p = effectiveT / 0.34f
                        ghostCurrentX = phoneX - 20.dp.toPx() + (ghostTargetX - (phoneX - 20.dp.toPx())) * p
                        ghostCurrentY = phoneY - 10.dp.toPx() + (ghostTargetY - 16.dp.toPx() - (phoneY - 10.dp.toPx())) * p + sin(p * 3.14f) * -8.dp.toPx()
                        ghostScale = 0.85f + 0.15f * p
                        ghostEyesScale = if (p in 0.65f..0.95f) 1.55f else 1.0f
                        syncRingRadius = 0f
                        syncRingAlpha = 0f
                        avatarBreakoutY = 0f
                        avatarScale = 1.0f
                        breakoutShadowAlpha = 0f
                    } else if (effectiveT < 0.60f) {
                        val p = (effectiveT - 0.34f) / 0.26f
                        val diveArc = sin(p * 3.14f) * -12.dp.toPx()
                        ghostCurrentX = ghostTargetX
                        ghostCurrentY = ghostTargetY - 14.dp.toPx() + (14.dp.toPx() * p) + diveArc
                        ghostScale = 1.0f - (0.08f * p)
                        ghostEyesScale = 1.0f

                        val pulseP = ((p - 0.50f) / 0.50f).coerceIn(0f, 1f)
                        syncRingRadius = 55.dp.toPx() * pulseP
                        syncRingAlpha = (1f - pulseP) * 0.9f

                        avatarBreakoutY = 0f
                        avatarScale = 1.0f
                        breakoutShadowAlpha = 0f
                    } else {
                        val p = (effectiveT - 0.60f) / 0.40f
                        ghostCurrentX = ghostTargetX
                        ghostCurrentY = ghostTargetY
                        ghostScale = 0.92f
                        ghostEyesScale = 1.0f
                        syncRingRadius = 0f
                        syncRingAlpha = 0f

                        val leapArc = if (p < 0.45f) {
                            val lp = p / 0.45f
                            sin(lp * 3.14f) * 48.dp.toPx()
                        } else {
                            30.dp.toPx()
                        }

                        avatarBreakoutY = -leapArc
                        avatarScale = 1.0f + 0.38f * (p.coerceAtMost(0.6f) / 0.6f)
                        breakoutShadowAlpha = (p.coerceAtMost(0.5f) / 0.5f) * 0.55f
                    }

                    // Radial Sync Pulse Shockwave
                    if (syncRingAlpha > 0f) {
                        drawCircle(
                            brush = Brush.radialGradient(
                                colors = listOf(Color(0xFF7CE8D2), tealAccent.copy(alpha = syncRingAlpha), Color.Transparent),
                                center = Offset(centerX, baseShellY),
                            ),
                            radius = syncRingRadius,
                            center = Offset(centerX, baseShellY),
                        )
                    }

                    // Parallax Drop Shadow Cast onto Mock Phone Screen Frame
                    if (breakoutShadowAlpha > 0f) {
                        drawOval(
                            color = Color.Black.copy(alpha = breakoutShadowAlpha),
                            topLeft = Offset(centerX - 36.dp.toPx() * avatarScale, dockY - 2.dp.toPx()),
                            size = Size(72.dp.toPx() * avatarScale, 14.dp.toPx() * avatarScale),
                        )
                    }

                    // Draw Shell at current breakout coordinates with authentic Bezier paths
                    val currentShellX = centerX
                    val currentShellY = baseShellY + avatarBreakoutY
                    val shellUnitScale = avatarScale * baseUnitScale

                    with(GhostShellVectorPaths) {
                        drawShellMech(
                            cx = currentShellX,
                            cy = currentShellY,
                            scale = shellUnitScale,
                            shellColor = shellColor,
                            bandColor = bandColor,
                            cockpitColor = cockpitDark,
                        )
                    }

                    // Ghost Pilot trajectory and authentic Bezier rendering
                    val liveGhostX = if (effectiveT >= 0.60f) currentShellX else ghostCurrentX
                    val liveGhostY = if (effectiveT >= 0.60f) {
                        currentShellY - GhostShellVectorPaths.GHOST_OFFSET_Y_FROM_SHELL * shellUnitScale
                    } else {
                        ghostCurrentY
                    }
                    val liveGhostScale = if (effectiveT >= 0.60f) {
                        shellUnitScale
                    } else {
                        ghostScale * baseUnitScale
                    }

                    with(GhostShellVectorPaths) {
                        drawGhostPilot(
                            gx = liveGhostX,
                            gy = liveGhostY,
                            scale = liveGhostScale,
                            ghostColor = ghostWhite,
                            eyesColor = cockpitDark,
                            eyesScale = ghostEyesScale,
                        )
                    }

                    // Holographic "Pop Out!" Pill
                    if (effectiveT >= 0.72f) {
                        val badgeW = 72.dp.toPx()
                        val badgeH = 14.dp.toPx()
                        val badgeX = currentShellX - badgeW / 2f
                        val badgeY = currentShellY - 36.dp.toPx() * avatarScale
                        drawRoundRect(
                            color = tealAccent,
                            topLeft = Offset(badgeX, badgeY),
                            size = Size(badgeW, badgeH),
                            cornerRadius = CornerRadius(7.dp.toPx(), 7.dp.toPx()),
                        )
                    }
                }
            }

            // Scrubber Pills Row
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                val scrubberPillModifier = { beat: Int ->
                    Modifier
                        .clip(CircleShape)
                        .background(
                            if (selectedBeat == beat) tealAccent.copy(alpha = 0.25f)
                            else theme.cardTranslucent,
                        )
                        .clickable { selectedBeat = beat }
                        .padding(horizontal = 10.dp, vertical = 5.dp)
                }

                Box(modifier = scrubberPillModifier(0)) {
                    Text(
                        text = "Auto Storyboard",
                        fontSize = 11.sp,
                        fontWeight = if (selectedBeat == 0) FontWeight.Bold else FontWeight.Medium,
                        color = if (selectedBeat == 0) tealAccent else theme.textSecondary,
                    )
                }
                Box(modifier = scrubberPillModifier(1)) {
                    Text(
                        text = "1. Drift In",
                        fontSize = 11.sp,
                        fontWeight = if (selectedBeat == 1) FontWeight.Bold else FontWeight.Medium,
                        color = if (selectedBeat == 1) tealAccent else theme.textSecondary,
                    )
                }
                Box(modifier = scrubberPillModifier(2)) {
                    Text(
                        text = "2. Suit Up",
                        fontSize = 11.sp,
                        fontWeight = if (selectedBeat == 2) FontWeight.Bold else FontWeight.Medium,
                        color = if (selectedBeat == 2) tealAccent else theme.textSecondary,
                    )
                }
                Box(modifier = scrubberPillModifier(3)) {
                    Text(
                        text = "3. Pop Out!",
                        fontSize = 11.sp,
                        fontWeight = if (selectedBeat == 3) FontWeight.Bold else FontWeight.Medium,
                        color = if (selectedBeat == 3) tealAccent else theme.textSecondary,
                    )
                }
            }

            // Pop Out Live! CTA Button
            Button(
                onClick = {
                    if (onPopOutLive != null) {
                        onPopOutLive()
                    } else {
                        PermissionRequestActivity.launchOrStartOverlay(context)
                    }
                },
                colors = ButtonDefaults.buttonColors(containerColor = tealAccent),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(42.dp),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Bolt,
                        contentDescription = "Pop Out Live",
                        tint = Color.White,
                        modifier = Modifier.size(16.dp),
                    )
                    Text(
                        text = "Pop Out Live!",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color.White,
                    )
                }
            }

            Text(
                text = "Deploying into the shell allows GhostShell to physically leap out onto your home screen!",
                fontSize = 11.sp,
                fontWeight = FontWeight.Normal,
                color = theme.textSecondary,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(horizontal = 12.dp),
            )
        }
    }
}
