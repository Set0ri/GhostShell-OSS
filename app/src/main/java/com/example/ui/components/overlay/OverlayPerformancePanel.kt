package com.example.ui.components.overlay

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.tinyavatar.GhostShellEngineHub
import com.example.tinyavatar.GovernorProfileId
import com.example.tinyavatar.PerformanceMode
import com.example.ui.components.icons.CompanionVectorIcon
import com.example.ui.theme.EnergyGreen
import java.util.Locale

/**
 * OverlayPerformancePanel (Matte-Velvet Liquid Glass, Zero Borders, Zero Raw Emojis).
 */
@Composable
fun OverlayPerformancePanel(
    performanceMode: PerformanceMode,
    targetFps: Int,
    hardwareBoost: Boolean,
    isTelemetryEnabled: Boolean,
    onModeSelected: (PerformanceMode) -> Unit,
    onFpsChanged: (Int) -> Unit,
    onHardwareBoostToggle: (Boolean) -> Unit,
    onTelemetryToggle: (Boolean) -> Unit,
    onCloseClicked: () -> Unit,
    modifier: Modifier = Modifier,
    theme: CompanionTheme = CompanionTheme.GOOGLE_DARK,
    characterName: String = "Companion"
) {
    val accentColor = when (performanceMode) {
        PerformanceMode.ECO -> Color(0xFF34A853)
        PerformanceMode.BALANCED -> Color(0xFF1A73E8)
        PerformanceMode.TURBO -> Color(0xFFFF9800)
        PerformanceMode.ULTRA -> Color(0xFF9C27B0)
    }

    val frameBudgetMs = if (targetFps > 0) 1000f / targetFps else 16.6f

    Column(
        modifier = modifier
            .fillMaxWidth()
            .shadow(elevation = 12.dp, shape = RoundedCornerShape(20.dp), spotColor = Color.Black.copy(alpha = 0.35f))
            .clip(RoundedCornerShape(20.dp))
            .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) {}
            .background(theme.panelBg)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(CircleShape)
                        .background(accentColor.copy(alpha = 0.18f)),
                    contentAlignment = Alignment.Center
                ) {
                    CompanionVectorIcon(
                        name = performanceMode.iconName,
                        color = accentColor,
                        size = 16.dp
                    )
                }
                Column {
                    Text(
                        text = "Performance & Engine",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = theme.panelTextPrimary
                    )
                    Text(
                        text = "Tune physics tick speed & hardware budget",
                        fontSize = 10.sp,
                        color = theme.panelTextSecondary
                    )
                }
            }

            val closeInteraction = remember { MutableInteractionSource() }
            Box(
                modifier = Modifier
                    .size(30.dp)
                    .clip(CircleShape)
                    .background(theme.trayHoverBg)
                    .clickable(interactionSource = closeInteraction, indication = null, onClick = onCloseClicked),
                contentAlignment = Alignment.Center
            ) {
                CompanionVectorIcon(
                    name = "close",
                    interactionSource = closeInteraction,
                    color = theme.panelTextSecondary,
                    size = 14.dp
                )
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            PerformanceMode.entries.forEach { mode ->
                val isSelected = performanceMode == mode
                val chipAccent = when (mode) {
                    PerformanceMode.ECO -> Color(0xFF34A853)
                    PerformanceMode.BALANCED -> Color(0xFF1A73E8)
                    PerformanceMode.TURBO -> Color(0xFFFF9800)
                    PerformanceMode.ULTRA -> Color(0xFF9C27B0)
                }

                val interactionSource = remember { MutableInteractionSource() }
                val isPressed by interactionSource.collectIsPressedAsState()
                val scale by animateFloatAsState(
                    targetValue = if (isPressed) 0.94f else 1.0f,
                    animationSpec = spring(
                        dampingRatio = Spring.DampingRatioMediumBouncy,
                        stiffness = Spring.StiffnessLow
                    ),
                    label = "mode_chip_scale"
                )

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .graphicsLayer {
                            scaleX = scale
                            scaleY = scale
                        }
                        .clip(RoundedCornerShape(10.dp))
                        .background(
                            if (isSelected) chipAccent.copy(alpha = 0.22f)
                            else theme.trayHoverBg
                        )
                        .clickable(
                            interactionSource = interactionSource,
                            indication = null
                        ) {
                            GhostShellEngineHub.heartbeatClock.setKinematicsHz(mode.targetFps.toDouble())
                            GhostShellEngineHub.resourceGovernor.applyProfile(
                                GovernorProfileId.fromFps(mode.targetFps)
                            )
                            onModeSelected(mode)
                            onFpsChanged(mode.targetFps)
                        }
                        .padding(vertical = 7.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        CompanionVectorIcon(
                            name = mode.iconName,
                            interactionSource = interactionSource,
                            color = if (isSelected) chipAccent else theme.panelTextSecondary,
                            size = 14.dp
                        )
                        Text(
                            text = mode.displayName,
                            fontSize = 10.sp,
                            fontWeight = if (isSelected) FontWeight.Black else FontWeight.Bold,
                            color = if (isSelected) chipAccent else theme.panelTextSecondary
                        )
                        Text(
                            text = "${mode.targetFps}Hz",
                            fontSize = 9.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (isSelected) chipAccent.copy(alpha = 0.85f) else theme.panelTextSecondary.copy(alpha = 0.6f)
                        )
                    }
                }
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(theme.trayHoverBg)
                .padding(horizontal = 10.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Physics Clock Rate",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = theme.panelTextPrimary
                )
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    val isClean24 = targetFps == 24
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .background(
                                if (isClean24) Color(0xFF00BFA5).copy(alpha = 0.22f)
                                else theme.trayHoverBg
                            )
                            .clickable {
                                GhostShellEngineHub.heartbeatClock.setKinematicsHz(24.0)
                                GhostShellEngineHub.resourceGovernor.applyProfile(
                                    GovernorProfileId.CLEAN
                                )
                                onFpsChanged(24)
                            }
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                    ) {
                        Text(
                            text = "24 Clean",
                            fontSize = 9.5.sp,
                            fontWeight = FontWeight.Black,
                            color = if (isClean24) Color(0xFF00BFA5) else theme.panelTextSecondary
                        )
                    }
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .background(accentColor.copy(alpha = 0.15f))
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                    ) {
                        Text(
                            text = "${String.format(Locale.US, "%.1f", frameBudgetMs)} ms",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Black,
                            color = accentColor
                        )
                    }
                    Text(
                        text = "${targetFps} Hz",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = accentColor
                    )
                }
            }

            Slider(
                value = targetFps.toFloat(),
                onValueChange = { newVal -> onFpsChanged(newVal.toInt()) },
                valueRange = 15f..120f,
                colors = SliderDefaults.colors(
                    thumbColor = accentColor,
                    activeTrackColor = accentColor,
                    inactiveTrackColor = theme.panelTextSecondary.copy(alpha = 0.20f)
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(28.dp)
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(text = "15Hz (Eco)", fontSize = 9.sp, color = theme.panelTextSecondary.copy(alpha = 0.7f))
                Text(text = "60Hz (Standard)", fontSize = 9.sp, color = theme.panelTextSecondary.copy(alpha = 0.7f))
                Text(text = "120Hz (Ultra)", fontSize = 9.sp, color = theme.panelTextSecondary.copy(alpha = 0.7f))
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(12.dp))
                    .background(theme.trayHoverBg)
                    .padding(horizontal = 10.dp, vertical = 8.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 4.dp)) {
                        Text(
                            text = "GPU Boost",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = theme.panelTextPrimary
                        )
                        Text(
                            text = "Zero fling lag",
                            fontSize = 9.sp,
                            color = theme.panelTextSecondary
                        )
                    }
                    Switch(
                        checked = hardwareBoost,
                        onCheckedChange = onHardwareBoostToggle,
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = accentColor,
                            checkedTrackColor = accentColor.copy(alpha = 0.35f)
                        ),
                        modifier = Modifier.scale(0.8f)
                    )
                }
            }

            Box(
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(12.dp))
                    .background(theme.trayHoverBg)
                    .padding(horizontal = 10.dp, vertical = 8.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 4.dp)) {
                        Text(
                            text = "HUD Bounds",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = theme.panelTextPrimary
                        )
                        Text(
                            text = "Live vectors",
                            fontSize = 9.sp,
                            color = theme.panelTextSecondary
                        )
                    }
                    Switch(
                        checked = isTelemetryEnabled,
                        onCheckedChange = onTelemetryToggle,
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = EnergyGreen,
                            checkedTrackColor = EnergyGreen.copy(alpha = 0.35f)
                        ),
                        modifier = Modifier.scale(0.8f)
                    )
                }
            }
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(8.dp))
                .background(theme.trayHoverBg)
                .padding(horizontal = 10.dp, vertical = 6.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(6.dp)
                            .clip(CircleShape)
                            .background(EnergyGreen)
                    )
                    Text(
                        text = "Engine: Invariant Zero-Jitter",
                        fontSize = 9.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = theme.panelTextSecondary
                    )
                }
                Text(
                    text = "${targetFps} FPS • ${String.format(Locale.US, "%.1f", frameBudgetMs)}ms",
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Bold,
                    color = accentColor
                )
            }
        }
    }
}
