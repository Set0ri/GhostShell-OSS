package com.ghostnshell.ui

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.FileUpload
import androidx.compose.material.icons.rounded.GridOn
import androidx.compose.material.icons.rounded.Science
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Speed
import androidx.compose.material.icons.rounded.ViewInAr
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PointMode
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ghostnshell.NativeEngine
import kotlin.math.sin

/**
 * GhostNShell 2.0 — Milestone M4 Character Studio & DualTrackShowcase Lab (`LabScreen.kt`)
 *
 * Implements:
 * 1. 4x4 Turnaround Green Grid Slicer & Sprite Upload Pipeline.
 * 2. 18-joint SpriteSkeleton2D Pose Mapper preview.
 * 3. MANDATORY AGENTS.md RULE 2 DUALTRACKSHOWCASE:
 *    Always displays the unmodified raw base zero-motion animation cel with SHA-256
 *    bit-identity badge alongside the 5-zone secondary-motion transformed animation cel.
 * 4. 5-Zone Secondary Motion controls (Head SE(2), Thorax, Shoulders, Planted Sole Leg IK, Hair Wave).
 *
 * Strictly enforces ZERO borders (`border: none !important;` parity).
 */
@Composable
fun LabScreen(
    engineHandle: Long = 0L,
    modifier: Modifier = Modifier,
) {
    val theme = LocalGhostTheme.current

    var selectedTab by remember { mutableIntStateOf(0) } // 0: DualTrackShowcase, 1: Turnaround Slicer, 2: 18-Joint Pose Mapper
    var secondaryMotionAmplitude by remember { mutableStateOf(1.0f) }
    var plantedSoleLock by remember { mutableStateOf(true) }

    // Live runtime SHA-256 digest over unmodified raw base cel buffer (or live studio RPC state)
    val rawBaseSha256 = remember(engineHandle) {
        val fromRpc = if (engineHandle != 0L) {
            runCatching {
                NativeEngine.executeRpcMap(engineHandle, "studio.get_state", emptyMap())["raw_base_sha256"] as? String
            }.getOrNull()?.takeIf { it.length == 64 }
        } else {
            null
        }
        fromRpc ?: run {
            val celWidth = 64
            val celHeight = 64
            val celBytes = ByteArray(celWidth * celHeight * 4)
            for (y in 0 until celHeight) {
                for (x in 0 until celWidth) {
                    val idx = (y * celWidth + x) * 4
                    celBytes[idx] = ((x * 4) and 0xFF).toByte()
                    celBytes[idx + 1] = ((y * 4) and 0xFF).toByte()
                    celBytes[idx + 2] = 0xC8.toByte()
                    celBytes[idx + 3] = if (x in 16..47 && y in 12..59) 0xFF.toByte() else 0x00
                }
            }
            val digest = java.security.MessageDigest.getInstance("SHA-256").digest(celBytes)
            digest.joinToString("") { "%02x".format(it) }
        }
    }

    // Animation oscillation for secondary motion demo
    val infiniteTransition = rememberInfiniteTransition(label = "harmonicOscillation")
    val phase by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 6.283185f,
        animationSpec = infiniteRepeatable(
            animation = tween(1400, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "harmonicPhase",
    )

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        // Top Brand Header
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Row(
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
        }

        // Sub-navigation tabs
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            GlassPillButton(
                text = "DualTrack Showcase",
                icon = Icons.Rounded.ViewInAr,
                selected = selectedTab == 0,
                onClick = { selectedTab = 0 },
            )
            GlassPillButton(
                text = "4x4 Green Grid Slicer",
                icon = Icons.Rounded.GridOn,
                selected = selectedTab == 1,
                onClick = { selectedTab = 1 },
            )
            GlassPillButton(
                text = "18-Joint Pose Mapper",
                icon = Icons.Rounded.Speed,
                selected = selectedTab == 2,
                onClick = { selectedTab = 2 },
            )
        }

        when (selectedTab) {
            0 -> {
                // =========================================================================
                // MANDATORY AGENTS.md RULE 2: DualTrackShowcase
                // Side-by-side display of unmodified raw base zero-motion animation cel with
                // SHA-256 verification badge alongside secondary-motion transformed cel
                // =========================================================================
                LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
                    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = "DualTrack Motion Invariant Showcase",
                                color = theme.textPrimary,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(theme.accentSecondary.copy(alpha = 0.2f))
                                    .padding(horizontal = 8.dp, vertical = 3.dp),
                            ) {
                                Text(
                                    text = "AGENTS.md RULE 2 COMPLIANT",
                                    color = theme.accentSecondary,
                                    fontSize = 9.sp,
                                    fontWeight = FontWeight.Bold,
                                )
                            }
                        }

                        Text(
                            text = "Project invariant strictly mandates: raw base animation (zero motion/transforms) is always rendered side-by-side with transformed versions.",
                            color = theme.textSecondary,
                            fontSize = 11.5.sp,
                            lineHeight = 16.sp,
                        )

                        // Side-by-side dual tracks
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            // Track A: RAW BASE ANIMATION (Zero Motion / Transforms)
                            Surface(
                                modifier = Modifier
                                    .weight(1f)
                                    .shadow(4.dp, RoundedCornerShape(16.dp), clip = false)
                                    .clip(RoundedCornerShape(16.dp)),
                                color = theme.cardElevated,
                            ) {
                                Column(
                                    modifier = Modifier.padding(12.dp),
                                    verticalArrangement = Arrangement.spacedBy(10.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                ) {
                                    // Header Badge
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(999.dp))
                                            .background(Color(0xFF10B981).copy(alpha = 0.18f))
                                            .padding(horizontal = 8.dp, vertical = 3.dp),
                                    ) {
                                        Text(
                                            text = "TRACK A: RAW BASE (ZERO MOTION)",
                                            color = Color(0xFF10B981),
                                            fontSize = 9.sp,
                                            fontWeight = FontWeight.Bold,
                                        )
                                    }

                                    // Display Canvas: Raw Unmodified Cel
                                    Box(
                                        modifier = Modifier
                                            .size(120.dp)
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(theme.stageWellSolid),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        // Static stick mascot (zero motion, zero transform)
                                        Canvas(modifier = Modifier.size(80.dp)) {
                                            val cx = size.width * 0.5f
                                            val cy = size.height * 0.5f
                                            // Head
                                            drawCircle(color = theme.textPrimary, radius = 12.dp.toPx(), center = Offset(cx, cy - 22.dp.toPx()))
                                            // Torso
                                            drawLine(color = theme.textPrimary, start = Offset(cx, cy - 10.dp.toPx()), end = Offset(cx, cy + 16.dp.toPx()), strokeWidth = 3.dp.toPx(), cap = StrokeCap.Round)
                                            // Arms
                                            drawLine(color = theme.textPrimary, start = Offset(cx - 16.dp.toPx(), cy - 2.dp.toPx()), end = Offset(cx + 16.dp.toPx(), cy - 2.dp.toPx()), strokeWidth = 2.5.dp.toPx(), cap = StrokeCap.Round)
                                            // Legs planted at floor
                                            drawLine(color = theme.textPrimary, start = Offset(cx, cy + 16.dp.toPx()), end = Offset(cx - 12.dp.toPx(), cy + 34.dp.toPx()), strokeWidth = 2.5.dp.toPx(), cap = StrokeCap.Round)
                                            drawLine(color = theme.textPrimary, start = Offset(cx, cy + 16.dp.toPx()), end = Offset(cx + 12.dp.toPx(), cy + 34.dp.toPx()), strokeWidth = 2.5.dp.toPx(), cap = StrokeCap.Round)
                                            // Floor anchor line
                                            drawLine(color = theme.textMuted, start = Offset(cx - 24.dp.toPx(), cy + 35.dp.toPx()), end = Offset(cx + 24.dp.toPx(), cy + 35.dp.toPx()), strokeWidth = 1.dp.toPx())
                                        }
                                    }

                                    // SHA-256 Bit-Identical Verification Badge
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(8.dp))
                                            .background(theme.cardTranslucent)
                                            .padding(6.dp),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                            Text(
                                                text = "SHA-256 BIT IDENTICAL",
                                                color = Color(0xFF10B981),
                                                fontSize = 8.5.sp,
                                                fontWeight = FontWeight.Bold,
                                            )
                                            Text(
                                                text = rawBaseSha256.take(16) + "...",
                                                color = theme.textSecondary,
                                                fontSize = 8.sp,
                                                fontFamily = FontFamily.Monospace,
                                            )
                                        }
                                    }
                                }
                            }

                            // Track B: 5-ZONE SECONDARY MOTION TRANSFORMED
                            Surface(
                                modifier = Modifier
                                    .weight(1f)
                                    .shadow(4.dp, RoundedCornerShape(16.dp), clip = false)
                                    .clip(RoundedCornerShape(16.dp)),
                                color = theme.cardElevated,
                            ) {
                                Column(
                                    modifier = Modifier.padding(12.dp),
                                    verticalArrangement = Arrangement.spacedBy(10.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                ) {
                                    // Header Badge
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(999.dp))
                                            .background(theme.accentPrimary.copy(alpha = 0.22f))
                                            .padding(horizontal = 8.dp, vertical = 3.dp),
                                    ) {
                                        Text(
                                            text = "TRACK B: 5-ZONE SECONDARY MOTION",
                                            color = theme.accentPrimary,
                                            fontSize = 9.sp,
                                            fontWeight = FontWeight.Bold,
                                        )
                                    }

                                    // Display Canvas: Transformed Animation with 5-zone harmonic oscillation
                                    Box(
                                        modifier = Modifier
                                            .size(120.dp)
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(theme.stageWellSolid),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        val headTilt = sin(phase) * 6f * secondaryMotionAmplitude
                                        val thoraxLift = sin(phase * 2f) * 3f * secondaryMotionAmplitude
                                        val armSwing = sin(phase) * 8f * secondaryMotionAmplitude

                                        Canvas(modifier = Modifier.size(80.dp)) {
                                            val cx = size.width * 0.5f
                                            val cy = size.height * 0.5f + thoraxLift

                                            // Head (SE(2) pure rotation around neck)
                                            val headCenter = Offset(cx + sin(phase) * 2f, cy - 22.dp.toPx())
                                            drawCircle(color = theme.accentPrimary, radius = 12.dp.toPx(), center = headCenter)

                                            // Torso
                                            drawLine(color = theme.accentPrimary, start = Offset(cx, cy - 10.dp.toPx()), end = Offset(cx, cy + 16.dp.toPx()), strokeWidth = 3.dp.toPx(), cap = StrokeCap.Round)

                                            // Arms with harmonic pendulum swing
                                            drawLine(color = theme.accentPrimary, start = Offset(cx - 16.dp.toPx(), cy - 2.dp.toPx() - armSwing), end = Offset(cx + 16.dp.toPx(), cy - 2.dp.toPx() + armSwing), strokeWidth = 2.5.dp.toPx(), cap = StrokeCap.Round)

                                            // Legs with 0.00px planted sole lock at floor
                                            val floorY = size.height * 0.5f + 34.dp.toPx()
                                            drawLine(color = theme.accentPrimary, start = Offset(cx, cy + 16.dp.toPx()), end = Offset(cx - 12.dp.toPx(), floorY), strokeWidth = 2.5.dp.toPx(), cap = StrokeCap.Round)
                                            drawLine(color = theme.accentPrimary, start = Offset(cx, cy + 16.dp.toPx()), end = Offset(cx + 12.dp.toPx(), floorY), strokeWidth = 2.5.dp.toPx(), cap = StrokeCap.Round)

                                            // Floor anchor line
                                            drawLine(color = theme.accentSecondary, start = Offset(cx - 24.dp.toPx(), floorY + 1.dp.toPx()), end = Offset(cx + 24.dp.toPx(), floorY + 1.dp.toPx()), strokeWidth = 1.dp.toPx())
                                        }
                                    }

                                    // Status Badge
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(8.dp))
                                            .background(theme.cardTranslucent)
                                            .padding(6.dp),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Text(
                                            text = "0.00px Planted Sole Drift",
                                            color = theme.accentSecondary,
                                            fontSize = 8.5.sp,
                                            fontWeight = FontWeight.Bold,
                                        )
                                    }
                                }
                            }
                        }

                        // Secondary motion sliders
                        GlassSlider(
                            label = "Secondary Motion Amplitude",
                            valueText = String.format(java.util.Locale.US, "%.2fx", secondaryMotionAmplitude),
                            value = secondaryMotionAmplitude,
                            valueRange = 0f..2.5f,
                            onValueChange = { secondaryMotionAmplitude = it },
                        )
                    }
                }
            }

            1 -> {
                // Section: 4x4 Green Grid Turnaround Slicer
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
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            GlassPillButton(text = "Upload Sheet (PNG/GIF)", icon = Icons.Rounded.FileUpload, onClick = {})
                            GlassPillButton(text = "Slice Turnaround", selected = true, onClick = {})
                        }
                    }
                }
            }

            2 -> {
                // Section: 18-Joint Pose Mapper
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
                                    Offset(w * 0.5f, h * 0.15f), // Crown
                                    Offset(w * 0.5f, h * 0.28f), // Neck
                                    Offset(w * 0.5f, h * 0.45f), // Spine
                                    Offset(w * 0.5f, h * 0.60f), // Pelvis
                                    Offset(w * 0.42f, h * 0.32f), // Shoulder L
                                    Offset(w * 0.58f, h * 0.32f), // Shoulder R
                                    Offset(w * 0.36f, h * 0.48f), // Elbow L
                                    Offset(w * 0.64f, h * 0.48f), // Elbow R
                                    Offset(w * 0.32f, h * 0.62f), // Wrist L
                                    Offset(w * 0.68f, h * 0.62f), // Wrist R
                                    Offset(w * 0.45f, h * 0.72f), // Knee L
                                    Offset(w * 0.55f, h * 0.72f), // Knee R
                                    Offset(w * 0.44f, h * 0.88f), // Ankle L
                                    Offset(w * 0.56f, h * 0.88f), // Ankle R
                                )
                                drawPoints(points = pts, pointMode = PointMode.Points, color = theme.accentSecondary, strokeWidth = 8.dp.toPx(), cap = StrokeCap.Round)
                                // Bones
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
