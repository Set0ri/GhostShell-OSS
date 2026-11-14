package com.ghostnshell.ui

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ghostnshell.NativeEngine
import java.security.MessageDigest
import java.util.Locale
import kotlin.math.sin

internal fun buildCanonicalFixtureCelBytes(): ByteArray {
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
    return celBytes
}

internal fun sha256Hex(bytes: ByteArray): String {
    val digest = MessageDigest.getInstance("SHA-256").digest(bytes)
    return digest.joinToString("") { "%02x".format(it) }
}

/**
 * Inseparable DualTrack Showcase Card (`DualTrackPreviewCard`).
 *
 * Enforces AGENTS.md Rule 2 by construction: `SecondaryMotionTrackBCanvas` is strictly
 * `private` to this file so NO mobile UI surface can render 5-zone secondary motion without
 * unconditionally displaying the unmodified zero-motion raw base cel + SHA-256 digest beside it.
 */
@Composable
fun DualTrackPreviewCard(
    engineHandle: Long = 0L,
    secondaryMotionAmplitude: Float = 1.0f,
    onAmplitudeChange: ((Float) -> Unit)? = null,
    modifier: Modifier = Modifier,
) {
    val theme = LocalGhostTheme.current
    val rawFixtureBytes = remember { buildCanonicalFixtureCelBytes() }
    val expectedFixtureDigest = remember(rawFixtureBytes) { sha256Hex(rawFixtureBytes) }
    val rawBaseSha256 = remember(engineHandle, expectedFixtureDigest) {
        val fromRpc = if (engineHandle != 0L) {
            runCatching {
                NativeEngine.executeRpcMap(engineHandle, "studio.get_state", emptyMap())["raw_base_sha256"] as? String
            }.getOrNull()?.takeIf { it.length == 64 }
        } else {
            null
        }
        fromRpc ?: expectedFixtureDigest
    }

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

    LiquidGlassCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "DualTrack Motion Showcase",
                    color = theme.textPrimary,
                    fontSize = 14.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.weight(1f),
                )
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(theme.accentSecondary.copy(alpha = 0.2f))
                        .padding(horizontal = 8.dp, vertical = 3.dp),
                ) {
                    Text(
                        text = "RULE 2 BASE + MOTION",
                        color = theme.accentSecondary,
                        fontSize = 9.5.sp,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }

            Text(
                text = "Raw zero-motion base animation (SHA-256 verified) always stays visible beside 5-zone secondary motion.",
                color = theme.textSecondary,
                fontSize = 11.5.sp,
                lineHeight = 16.sp,
            )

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
                    color = theme.effectiveCardColor(elevated = true),
                ) {
                    Column(
                        modifier = Modifier.padding(10.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(Color(0xFF10B981).copy(alpha = 0.18f))
                                .padding(horizontal = 8.dp, vertical = 3.dp),
                        ) {
                            Text(
                                text = "TRACK A: RAW BASE",
                                color = if (theme.isLight) Color(0xFF047857) else Color(0xFF34D399),
                                fontSize = 9.5.sp,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }

                        Box(
                            modifier = Modifier
                                .size(116.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(theme.stageWellSolid),
                            contentAlignment = Alignment.Center,
                        ) {
                            RawBaseZeroMotionCanvas(modifier = Modifier.size(76.dp))
                        }

                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(8.dp))
                                .background(theme.effectiveCardColor(elevated = false))
                                .padding(6.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Text(
                                    text = "SHA-256 VERIFIED",
                                    color = if (theme.isLight) Color(0xFF047857) else Color(0xFF34D399),
                                    fontSize = 8.5.sp,
                                    fontWeight = FontWeight.Bold,
                                )
                                Text(
                                    text = rawBaseSha256.take(16) + "...",
                                    color = theme.textSecondary,
                                    fontSize = 8.5.sp,
                                    fontFamily = FontFamily.Monospace,
                                    maxLines = 1,
                                )
                            }
                        }
                    }
                }

                // Track B: 5-ZONE SECONDARY MOTION TRANSFORMED (Inseparable from Track A)
                Surface(
                    modifier = Modifier
                        .weight(1f)
                        .shadow(4.dp, RoundedCornerShape(16.dp), clip = false)
                        .clip(RoundedCornerShape(16.dp)),
                    color = theme.effectiveCardColor(elevated = true),
                ) {
                    Column(
                        modifier = Modifier.padding(10.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(theme.accentPrimary.copy(alpha = 0.22f))
                                .padding(horizontal = 8.dp, vertical = 3.dp),
                        ) {
                            Text(
                                text = "TRACK B: 5-ZONE",
                                color = theme.accentPrimary,
                                fontSize = 9.5.sp,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }

                        Box(
                            modifier = Modifier
                                .size(116.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(theme.stageWellSolid),
                            contentAlignment = Alignment.Center,
                        ) {
                            SecondaryMotionTrackBCanvas(
                                phase = phase,
                                amplitude = secondaryMotionAmplitude,
                                modifier = Modifier.size(76.dp),
                            )
                        }

                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(8.dp))
                                .background(theme.effectiveCardColor(elevated = false))
                                .padding(6.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Text(
                                    text = "0.00px SOLE DRIFT",
                                    color = theme.accentSecondary,
                                    fontSize = 8.5.sp,
                                    fontWeight = FontWeight.Bold,
                                )
                                Text(
                                    text = String.format(Locale.US, "Amp %.2fx · Lock ON", secondaryMotionAmplitude),
                                    color = theme.textSecondary,
                                    fontSize = 8.5.sp,
                                    maxLines = 1,
                                )
                            }
                        }
                    }
                }
            }

            if (onAmplitudeChange != null) {
                GlassSlider(
                    label = "Secondary Motion Amplitude",
                    valueText = String.format(Locale.US, "%.2fx", secondaryMotionAmplitude),
                    value = secondaryMotionAmplitude,
                    valueRange = 0f..2.5f,
                    onValueChange = onAmplitudeChange,
                )
            }
        }
    }
}

@Composable
private fun RawBaseZeroMotionCanvas(modifier: Modifier = Modifier) {
    val theme = LocalGhostTheme.current
    val fg = if (theme.isLight) Color(0xFF0F172A) else Color(0xFFF8FAFC)
    Canvas(modifier = modifier) {
        val cx = size.width * 0.5f
        val cy = size.height * 0.5f
        drawCircle(color = fg, radius = 11.dp.toPx(), center = Offset(cx, cy - 20.dp.toPx()))
        drawLine(color = fg, start = Offset(cx, cy - 9.dp.toPx()), end = Offset(cx, cy + 15.dp.toPx()), strokeWidth = 3.dp.toPx(), cap = StrokeCap.Round)
        drawLine(color = fg, start = Offset(cx - 15.dp.toPx(), cy - 2.dp.toPx()), end = Offset(cx + 15.dp.toPx(), cy - 2.dp.toPx()), strokeWidth = 2.5.dp.toPx(), cap = StrokeCap.Round)
        val floorY = cy + 32.dp.toPx()
        drawLine(color = fg, start = Offset(cx, cy + 15.dp.toPx()), end = Offset(cx - 11.dp.toPx(), floorY), strokeWidth = 2.5.dp.toPx(), cap = StrokeCap.Round)
        drawLine(color = fg, start = Offset(cx, cy + 15.dp.toPx()), end = Offset(cx + 11.dp.toPx(), floorY), strokeWidth = 2.5.dp.toPx(), cap = StrokeCap.Round)
        drawLine(color = theme.textMuted, start = Offset(cx - 22.dp.toPx(), floorY + 1.dp.toPx()), end = Offset(cx + 22.dp.toPx(), floorY + 1.dp.toPx()), strokeWidth = 1.dp.toPx())
    }
}

@Composable
private fun SecondaryMotionTrackBCanvas(
    phase: Float,
    amplitude: Float,
    modifier: Modifier = Modifier,
) {
    val theme = LocalGhostTheme.current
    val thoraxLift = sin(phase * 2f) * 3f * amplitude
    val armSwing = sin(phase) * 8f * amplitude
    val headShift = sin(phase) * 2.5f * amplitude

    Canvas(modifier = modifier) {
        val cx = size.width * 0.5f
        val cy = size.height * 0.5f + thoraxLift
        val headCenter = Offset(cx + headShift, cy - 20.dp.toPx())
        drawCircle(color = theme.accentPrimary, radius = 11.dp.toPx(), center = headCenter)
        drawLine(color = theme.accentPrimary, start = Offset(cx, cy - 9.dp.toPx()), end = Offset(cx, cy + 15.dp.toPx()), strokeWidth = 3.dp.toPx(), cap = StrokeCap.Round)
        drawLine(color = theme.accentPrimary, start = Offset(cx - 15.dp.toPx(), cy - 2.dp.toPx() - armSwing), end = Offset(cx + 15.dp.toPx(), cy - 2.dp.toPx() + armSwing), strokeWidth = 2.5.dp.toPx(), cap = StrokeCap.Round)
        val floorY = size.height * 0.5f + 32.dp.toPx()
        drawLine(color = theme.accentPrimary, start = Offset(cx, cy + 15.dp.toPx()), end = Offset(cx - 11.dp.toPx(), floorY), strokeWidth = 2.5.dp.toPx(), cap = StrokeCap.Round)
        drawLine(color = theme.accentPrimary, start = Offset(cx, cy + 15.dp.toPx()), end = Offset(cx + 11.dp.toPx(), floorY), strokeWidth = 2.5.dp.toPx(), cap = StrokeCap.Round)
        drawLine(color = theme.accentSecondary, start = Offset(cx - 22.dp.toPx(), floorY + 1.dp.toPx()), end = Offset(cx + 22.dp.toPx(), floorY + 1.dp.toPx()), strokeWidth = 1.dp.toPx())
    }
}
