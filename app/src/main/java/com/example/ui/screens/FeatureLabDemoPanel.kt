package com.example.ui.screens

import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.tinyavatar.*
import com.example.ui.components.icons.CompanionVectorIcon
import com.example.ui.components.overlay.CompanionTheme

/**
 * Interactive Feature Lab & Performance Test Bench.
 * Showcases optional secondary features, real-time performance budget telemetry,
 * mode-based eligibility gating (Eco / Super Performant Mode), and live simulation triggers.
 *
 * Adheres strictly to Nobel-class elevated paper patterns with ZERO borders.
 */
@Composable
fun FeatureLabDemoPanel(
    theme: CompanionTheme,
    activeMode: PerformanceMode,
    onModeChange: (PerformanceMode) -> Unit,
    activeFeatures: Set<OptionalFeature>,
    onToggleFeature: (OptionalFeature) -> Unit,
    onSimulateStream: () -> Unit,
    onSimulateToolCall: () -> Unit,
    streamOutput: String? = null,
    toolOutput: String? = null,
    modifier: Modifier = Modifier
) {
    val budget = remember(activeFeatures, activeMode) {
        FeatureEligibilityGovernor.calculateCumulativeBudget(activeFeatures, activeMode)
    }

    var expandedFeatureId by remember { mutableStateOf<String?>(null) }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // 1. HEADER SECTION
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = "COGNITIVE LABS & GOVERNOR",
                    fontSize = 11.sp,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Black,
                    color = theme.accentColor,
                    letterSpacing = 1.sp
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = "Feature Eligibility & Performance Budget",
                    fontSize = 14.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = theme.panelTextPrimary
                )
            }

            // Power Tier indicator pill
            val powerColor = when (budget.aggregatePowerTier) {
                PowerTier.LOW -> Color(0xFF34A853)
                PowerTier.MEDIUM -> Color(0xFFFBBC04)
                PowerTier.HIGH -> Color(0xFFEA4335)
            }
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(12.dp))
                    .background(powerColor.copy(alpha = 0.15f))
                    .padding(horizontal = 10.dp, vertical = 6.dp)
            ) {
                Text(
                    text = "${budget.aggregatePowerTier.symbol} ${budget.aggregatePowerTier.label}",
                    color = powerColor,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
            }
        }

        // 2. PERFORMANCE PROFILE SELECTOR (Tactile chips)
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(
                text = "Performance Profile Engine",
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                color = theme.panelTextSecondary
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                PerformanceMode.entries.forEach { mode ->
                    val isSelected = activeMode == mode
                    val chipBg by animateColorAsState(
                        targetValue = if (isSelected) theme.accentColor else theme.panelTextPrimary.copy(alpha = 0.05f),
                        animationSpec = tween(200),
                        label = "mode_chip_bg"
                    )
                    val chipTextColor by animateColorAsState(
                        targetValue = if (isSelected) Color.White else theme.panelTextPrimary,
                        animationSpec = tween(200),
                        label = "mode_chip_text"
                    )

                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(44.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(chipBg)
                            .clickable { onModeChange(mode) },
                        contentAlignment = Alignment.Center
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.Center
                        ) {
                            Text(
                                text = "${mode.emoji} ${mode.displayName}",
                                color = chipTextColor,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.ExtraBold,
                                maxLines = 1
                            )
                            Text(
                                text = "${mode.targetFps} FPS",
                                color = if (isSelected) Color.White.copy(alpha = 0.8f) else theme.panelTextSecondary,
                                fontSize = 9.sp,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }

        // 3. CUMULATIVE PERFORMANCE BUDGET GAUGE (Elevated Paper Surface)
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .shadow(elevation = 6.dp, shape = RoundedCornerShape(18.dp))
                .clip(RoundedCornerShape(18.dp))
                .background(if (theme == CompanionTheme.GOOGLE_LIGHT) Color.White else Color(0xFF1E1836))
                .padding(16.dp)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Frame Budget Allocation",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = theme.panelTextPrimary
                    )

                    Text(
                        text = "${String.format("%.1f", budget.totalFrameOverheadMs)} ms / ${String.format("%.1f", budget.frameBudgetMs)} ms (${String.format("%.0f", budget.budgetUtilizationPercent)}%)",
                        fontSize = 11.sp,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold,
                        color = if (budget.isOverBudget) Color(0xFFEA4335) else theme.accentColor
                    )
                }

                // Smooth animated progress bar
                val animatedProgress by animateFloatAsState(
                    targetValue = (budget.budgetUtilizationPercent / 100f).coerceIn(0f, 1f),
                    animationSpec = spring(dampingRatio = 0.7f, stiffness = Spring.StiffnessMediumLow),
                    label = "budget_progress"
                )

                val barColor = when {
                    budget.budgetUtilizationPercent <= 35f -> Color(0xFF34A853)
                    budget.budgetUtilizationPercent <= 75f -> Color(0xFFFBBC04)
                    else -> Color(0xFFEA4335)
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(8.dp)
                        .clip(RoundedCornerShape(4.dp))
                        .background(theme.panelTextPrimary.copy(alpha = 0.08f))
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth(animatedProgress)
                            .fillMaxHeight()
                            .clip(RoundedCornerShape(4.dp))
                            .background(barColor)
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Status: ${budget.budgetHealth}",
                        fontSize = 10.sp,
                        color = theme.panelTextSecondary,
                        fontWeight = FontWeight.Medium
                    )
                    Text(
                        text = "+${String.format("%.1f", budget.totalCpuPercent)}% CPU Overhead",
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.SemiBold,
                        color = theme.panelTextSecondary
                    )
                }
            }
        }

        // 4. OPTIONAL FEATURES MATRIX (Elevated Cards with Zero Borders)
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(
                text = "Optional Modular Capabilities",
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                color = theme.panelTextSecondary
            )

            OptionalFeature.entries.forEach { feature ->
                val isChecked = activeFeatures.contains(feature)
                val eligibility = remember(feature, activeMode) {
                    FeatureEligibilityGovernor.evaluate(feature, activeMode)
                }
                val isExpanded = expandedFeatureId == feature.id

                val cardBg = when {
                    !eligibility.isEligible -> if (theme == CompanionTheme.GOOGLE_LIGHT) Color(0xFFF9F5F5) else Color(0xFF1B1522)
                    isChecked -> if (theme == CompanionTheme.GOOGLE_LIGHT) Color(0xFFF0F4FF) else Color(0xFF221C3A)
                    else -> if (theme == CompanionTheme.GOOGLE_LIGHT) Color.White else Color(0xFF1A142A)
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .shadow(elevation = if (isChecked && eligibility.isEligible) 4.dp else 2.dp, shape = RoundedCornerShape(16.dp))
                        .clip(RoundedCornerShape(16.dp))
                        .background(cardBg)
                        .clickable {
                            expandedFeatureId = if (isExpanded) null else feature.id
                        }
                        .padding(14.dp)
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(36.dp)
                                        .clip(CircleShape)
                                        .background(theme.accentColor.copy(alpha = if (isChecked && eligibility.isEligible) 0.2f else 0.08f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    CompanionVectorIcon(
                                        name = feature.iconName,
                                        color = if (isChecked && eligibility.isEligible) theme.accentColor else theme.panelTextSecondary,
                                        size = 18.dp
                                    )
                                }

                                Column {
                                    Text(
                                        text = feature.displayName,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = theme.panelTextPrimary
                                    )

                                    // Dynamic Eligibility Badge
                                    Text(
                                        text = eligibility.statusBadge,
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = if (!eligibility.isEligible) Color(0xFFEA4335) else theme.accentColor
                                    )
                                }
                            }

                            // Switch Toggle (Disabled with clear rationale if ineligible)
                            Switch(
                                checked = isChecked && eligibility.isEligible,
                                onCheckedChange = {
                                    if (eligibility.isEligible) {
                                        onToggleFeature(feature)
                                    }
                                },
                                enabled = eligibility.isEligible,
                                colors = SwitchDefaults.colors(
                                    checkedThumbColor = Color.White,
                                    checkedTrackColor = theme.accentColor,
                                    uncheckedThumbColor = theme.panelTextSecondary,
                                    uncheckedTrackColor = theme.panelTextPrimary.copy(alpha = 0.1f),
                                    disabledCheckedTrackColor = Color.Gray.copy(alpha = 0.3f),
                                    disabledUncheckedTrackColor = Color.Gray.copy(alpha = 0.15f)
                                )
                            )
                        }

                        // Short description
                        Text(
                            text = feature.shortDescription,
                            fontSize = 11.sp,
                            color = theme.panelTextSecondary,
                            lineHeight = 15.sp
                        )

                        // Progressive Disclosure: Expanded Telemetry & Fallback Reason
                        AnimatedVisibility(
                            visible = isExpanded,
                            enter = expandVertically() + fadeIn(),
                            exit = shrinkVertically() + fadeOut()
                        ) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(theme.panelTextPrimary.copy(alpha = 0.04f))
                                    .padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                if (!eligibility.isEligible) {
                                    Text(
                                        text = "⚠️ Gated Rationale: ${eligibility.reason}",
                                        fontSize = 10.5.sp,
                                        color = Color(0xFFEA4335),
                                        fontWeight = FontWeight.SemiBold
                                    )
                                    Text(
                                        text = "🛡️ Fallback Mode: ${eligibility.fallbackBehavior}",
                                        fontSize = 10.sp,
                                        color = theme.panelTextSecondary,
                                        fontWeight = FontWeight.Medium
                                    )
                                }

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(
                                        text = "CPU Impact: +${eligibility.impact.cpuPercent}%",
                                        fontSize = 10.sp,
                                        fontFamily = FontFamily.Monospace,
                                        color = theme.panelTextSecondary
                                    )
                                    Text(
                                        text = "Frame Cost: ${eligibility.impact.frameOverheadMs} ms",
                                        fontSize = 10.sp,
                                        fontFamily = FontFamily.Monospace,
                                        color = theme.panelTextSecondary
                                    )
                                    Text(
                                        text = "RAM: +${eligibility.impact.memoryMb} MB",
                                        fontSize = 10.sp,
                                        fontFamily = FontFamily.Monospace,
                                        color = theme.panelTextSecondary
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // 5. INTERACTIVE SIMULATION & DEMO TEST BENCH
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                text = "Live Interactive Test Bench",
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                color = theme.panelTextSecondary
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                // Test Streaming Speech Button
                Button(
                    onClick = onSimulateStream,
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = theme.accentColor),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Text(
                        text = "💬 Test Stream",
                        color = Color.White,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1
                    )
                }

                // Test AI Tool Execution Button
                Button(
                    onClick = onSimulateToolCall,
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (theme == CompanionTheme.GOOGLE_LIGHT) Color(0xFF1E8E3E) else Color(0xFF00C853)
                    ),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Text(
                        text = "⚡ Test Tool Call",
                        color = Color.White,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1
                    )
                }
            }

            // Live Demo Output Log Box (if simulated)
            if (!streamOutput.isNullOrBlank() || !toolOutput.isNullOrBlank()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (theme == CompanionTheme.GOOGLE_LIGHT) Color(0xFFF1F3F4) else Color(0xFF110B22))
                        .padding(12.dp)
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(
                            text = "DEMO SIMULATION OUTPUT",
                            fontSize = 9.sp,
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.Black,
                            color = theme.accentColor
                        )
                        if (!streamOutput.isNullOrBlank()) {
                            Text(
                                text = "💬 Speech Stream: \"$streamOutput\"",
                                fontSize = 11.sp,
                                color = theme.panelTextPrimary,
                                fontWeight = FontWeight.Medium
                            )
                        }
                        if (!toolOutput.isNullOrBlank()) {
                            Text(
                                text = "⚡ Tool Result: $toolOutput",
                                fontSize = 11.sp,
                                fontFamily = FontFamily.Monospace,
                                color = theme.accentColor,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }
    }
}
