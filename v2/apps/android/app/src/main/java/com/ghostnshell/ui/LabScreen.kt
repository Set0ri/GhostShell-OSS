package com.ghostnshell.ui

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
import androidx.compose.material3.Icon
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
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .clip(CircleShape)
                    .background(theme.accentPrimary.copy(alpha = 0.22f)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = Icons.Rounded.Science,
                    contentDescription = "Studio Lab",
                    tint = theme.accentPrimary,
                    modifier = Modifier.size(20.dp),
                )
            }
            Column {
                Text(
                    text = "Character Studio & Motion Lab",
                    color = theme.textPrimary,
                    fontSize = 17.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    text = "DualTrackShowcase & 5-Zone Secondary Motion",
                    color = theme.textSecondary,
                    fontSize = 11.5.sp,
                )
            }
        }

        GlassFlowPillGroup(
            options = listOf(
                "0" to "DualTrack Showcase",
                "1" to "4x4 Green Grid Slicer",
                "2" to "18-Joint Pose Mapper",
            ),
            selectedKey = selectedTab,
            onSelect = { selectedTab = it },
            compact = true,
        )

        when (selectedTab) {
            "0" -> {
                DualTrackPreviewCard(
                    engineHandle = engineHandle,
                    secondaryMotionAmplitude = secondaryMotionAmplitude,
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
                            Icon(imageVector = Icons.Rounded.GridOn, contentDescription = "Grid", tint = theme.accentPrimary)
                            Text(
                                text = "4x4 Green Calibration Grid Turnaround Slicer",
                                color = theme.textPrimary,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                        }
                        Text(
                            text = "Detects [4x4_GREEN_GRID_LOCK] RGBA calibration boundaries (#00FF00 / #00BC00 / #009800) and slices cels into walk, sit, jump, and climb strips with zero subpixel bleed.",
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
                                selected = true,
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
                            Icon(imageVector = Icons.Rounded.Speed, contentDescription = "Pose", tint = theme.accentPrimary)
                            Text(
                                text = "18-Joint SpriteSkeleton2D Pose Mapper",
                                color = theme.textPrimary,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                        }
                        Text(
                            text = "2-pass Chamfer/EDT medial-axis ridge solver maps joints from Crown to AnkleR with independent planted-sole pins locked at FLOOR_Y = 236.",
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
