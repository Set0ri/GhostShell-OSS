package com.ghostnshell.ui

import com.ghostnshell.motion.AnimatedShellIcon
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.FileUpload
import androidx.compose.material.icons.rounded.GridOn
import androidx.compose.material.icons.rounded.Science
import androidx.compose.material.icons.rounded.Speed
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.PointMode
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * GhostNShell 2.0 — Character Studio & DualTrack Showcase Lab (`LabScreen.kt`)
 *
 * Delegates DualTrack preview exclusively to [DualTrackPreviewCard] so the raw zero-motion
 * base animation is always rendered inseparably alongside 5-zone secondary motion.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun LabScreen(
    engineHandle: Long = 0L,
    scrollable: Boolean = true,
    upload: Pair<String, String>? = null,
    modifier: Modifier = Modifier,
) {
    val theme = LocalGhostTheme.current
    var selectedTab by remember { mutableStateOf("0") }
    var secondaryMotionAmplitude by remember { mutableFloatStateOf(1.0f) }

    val colModifier = if (scrollable) {
        modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp)
    } else {
        modifier.fillMaxWidth()
    }

    Column(
        modifier = colModifier,
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        GlassSegmentedRow(
            options = listOf("0" to "Preview", "1" to "Slice", "2" to "Pose"),
            selectedKey = selectedTab,
            onSelect = { selectedTab = it },
        )

        when (selectedTab) {
            "0" -> {
                DualTrackPreviewCard(
                    engineHandle = engineHandle,
                    secondaryMotionAmplitude = secondaryMotionAmplitude,
                    upload = upload,
                    onAmplitudeChange = { secondaryMotionAmplitude = it },
                )
            }
            "1" -> {
                LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            AnimatedShellIcon(imageVector = Icons.Rounded.GridOn, contentDescription = "Grid", tint = theme.accentPrimary)
                            Text(
                                text = "Slice a sprite sheet",
                                color = theme.textPrimary,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                        }
                        Text(
                            text = "Use a 4 × 4 green grid to split walk, sit, jump and climb frames.",
                            color = theme.textSecondary,
                            fontSize = 11.5.sp,
                            lineHeight = 16.sp,
                        )
                        FlowRow(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            GlassPillButton(
                                text = "Upload Sheet (PNG/GIF)",
                                icon = Icons.Rounded.FileUpload,
                                compact = true,
                                onClick = {},
                            )
                            GlassPillButton(
                                text = "Slice Turnaround",
                                primary = true,
                                compact = true,
                                onClick = {},
                            )
                        }
                    }
                }
            }
            else -> {
                LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            AnimatedShellIcon(imageVector = Icons.Rounded.Speed, contentDescription = "Pose", tint = theme.accentPrimary)
                            Text(
                                text = "Map a pose",
                                color = theme.textPrimary,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                        }
                        Text(
                            text = "Map 18 joints and keep both feet planted.",
                            color = theme.textSecondary,
                            fontSize = 11.5.sp,
                            lineHeight = 16.sp,
                        )
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(160.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(theme.stageWellSolid),
                            contentAlignment = Alignment.Center,
                        ) {
                            Canvas(modifier = Modifier.fillMaxSize()) {
                                val w = size.width
                                val h = size.height
                                val pts = listOf(
                                    Offset(w * 0.5f, h * 0.15f),
                                    Offset(w * 0.5f, h * 0.28f),
                                    Offset(w * 0.5f, h * 0.45f),
                                    Offset(w * 0.5f, h * 0.60f),
                                    Offset(w * 0.42f, h * 0.32f),
                                    Offset(w * 0.58f, h * 0.32f),
                                    Offset(w * 0.36f, h * 0.48f),
                                    Offset(w * 0.64f, h * 0.48f),
                                    Offset(w * 0.32f, h * 0.62f),
                                    Offset(w * 0.68f, h * 0.62f),
                                    Offset(w * 0.45f, h * 0.72f),
                                    Offset(w * 0.55f, h * 0.72f),
                                    Offset(w * 0.44f, h * 0.88f),
                                    Offset(w * 0.56f, h * 0.88f),
                                )
                                drawPoints(points = pts, pointMode = PointMode.Points, color = theme.accentSecondary, strokeWidth = 8.dp.toPx(), cap = StrokeCap.Round)
                                drawLine(color = theme.accentPrimary, start = pts[0], end = pts[1], strokeWidth = 2.dp.toPx())
                                drawLine(color = theme.accentPrimary, start = pts[1], end = pts[2], strokeWidth = 2.dp.toPx())
                                drawLine(color = theme.accentPrimary, start = pts[2], end = pts[3], strokeWidth = 2.dp.toPx())
                                drawLine(color = theme.accentPrimary, start = pts[1], end = pts[4], strokeWidth = 2.dp.toPx())
                                drawLine(color = theme.accentPrimary, start = pts[1], end = pts[5], strokeWidth = 2.dp.toPx())
                                drawLine(color = theme.accentPrimary, start = pts[4], end = pts[6], strokeWidth = 2.dp.toPx())
                                drawLine(color = theme.accentPrimary, start = pts[5], end = pts[7], strokeWidth = 2.dp.toPx())
                                drawLine(color = theme.accentPrimary, start = pts[6], end = pts[8], strokeWidth = 2.dp.toPx())
                                drawLine(color = theme.accentPrimary, start = pts[7], end = pts[9], strokeWidth = 2.dp.toPx())
                                drawLine(color = theme.accentPrimary, start = pts[3], end = pts[10], strokeWidth = 2.dp.toPx())
                                drawLine(color = theme.accentPrimary, start = pts[3], end = pts[11], strokeWidth = 2.dp.toPx())
                                drawLine(color = theme.accentPrimary, start = pts[10], end = pts[12], strokeWidth = 2.dp.toPx())
                                drawLine(color = theme.accentPrimary, start = pts[11], end = pts[13], strokeWidth = 2.dp.toPx())
                            }
                        }
                    }
                }
            }
        }
    }
}
