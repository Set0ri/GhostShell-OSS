package com.ghostnshell.ui

import android.provider.Settings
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
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Cancel
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.CloudDownload
import androidx.compose.material.icons.rounded.FastForward
import androidx.compose.material.icons.rounded.Layers
import androidx.compose.material.icons.rounded.Memory
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numDouble
import com.ghostnshell.engine.numLong
import com.ghostnshell.engine.str
import com.ghostnshell.overlay.PermissionRequestActivity
import java.util.Locale
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun OnboardingScreen(
    engineHandle: Long,
    onCompleted: () -> Unit = {},
) {
    val context = LocalContext.current
    val theme = LocalGhostTheme.current
    val scope = rememberCoroutineScope()
    var state by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var statusBanner by remember { mutableStateOf("") }

    fun reload() {
        state = NativeEngine.executeRpcMap(engineHandle, "onboarding.get_state")
    }

    LaunchedEffect(engineHandle) {
        state = NativeEngine.executeRpcAsync(engineHandle, "onboarding.get_state")
    }

    val checked = state.bool("download_checked", false)
    val status = state.str("status", "NotInstalled")
    val freeBytes = state.numLong("free_space_bytes", 0L)
    val reqBytes = state.numLong("required_bytes", 1_620_000_000L)
    val dlBytes = state.numLong("downloaded_bytes", 0L)
    val totalBytes = state.numLong("total_bytes", reqBytes).coerceAtLeast(1L)
    val sufficient = state.bool("sufficient_space", true)
    val progressPct = state.numDouble("progress_percent", 0.0).toFloat().coerceIn(0f, 100f)
    val runtime = state.str("runtime", "MobileRuntime")
    val modelId = state.str("model_id", "gemma-2-2b-it-Q4_K_M")
    val lastErr = state.str("last_error", "")
    val overlayGranted = remember(state, statusBanner) {
        runCatching { Settings.canDrawOverlays(context) }.getOrDefault(false)
    }

    LaunchedEffect(engineHandle, status) {
        while (status == "Downloading") {
            delay(400L)
            val polled = NativeEngine.executeRpcAsync(engineHandle, "onboarding.get_state")
            state = polled
            val nextStatus = polled.str("status")
            if (nextStatus == "VerifiedReady") {
                statusBanner = "Local Gemma weights verified on disk and ready."
                break
            } else if (nextStatus == "Failed") {
                statusBanner = polled.str("last_error", "Weight stream failed; check network or disk space.")
                break
            } else if (nextStatus != "Downloading") {
                break
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // 1. Procedural 7-Phase Animated Vector Overlay Permission NUX Guide
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "1-Step Floating Companion Overlay Guide",
                    color = GhostGlassPalette.TextPrimary,
                    fontSize = 17.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    text = "Enable 'Allow display over other apps' once so your companions walk, climb walls, and chat seamlessly over any mobile app.",
                    color = GhostGlassPalette.TextSecondary,
                    fontSize = 12.5.sp,
                )

                GhostShellIntroAnimatedSvg(
                    modifier = Modifier.fillMaxWidth(),
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = if (overlayGranted) "Overlay Access: Granted" else "Overlay Access: Tap Grant & Deploy",
                        color = if (overlayGranted) GhostGlassPalette.AccentEmerald else GhostGlassPalette.AccentAmber,
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Medium,
                    )
                    GlassPillButton(
                        text = if (overlayGranted) "Deploy Floating Companion" else "Grant & Deploy",
                        icon = Icons.Rounded.Layers,
                        selected = true,
                        onClick = {
                            PermissionRequestActivity.launchOrStartOverlay(context)
                            statusBanner = "Floating companion overlay requested."
                        },
                    )
                }
            }
        }

        // 2. First-Run Local AI Onboarding
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Memory,
                        contentDescription = "Local Gemma Runtime",
                        tint = theme.accentSecondary,
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "First-Run Local AI Onboarding",
                            color = GhostGlassPalette.TextPrimary,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                        Text(
                            text = "Zero-cost static quotes & cloud APIs work immediately. Local quantized Gemma is 100% optional.",
                            color = GhostGlassPalette.TextSecondary,
                            fontSize = 12.5.sp,
                        )
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
                        Text(
                            text = "Download Quantized Gemma ($modelId)",
                            color = GhostGlassPalette.TextPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Medium,
                        )
                        Text(
                            text = "Unchecked by default to preserve device storage.",
                            color = GhostGlassPalette.TextMuted,
                            fontSize = 12.sp,
                        )
                    }
                    GlassToggleSwitch(
                        checked = checked,
                        onCheckedChange = { next ->
                            scope.launch {
                                state = NativeEngine.executeRpcAsync(
                                    engineHandle,
                                    "onboarding.update",
                                    mapOf("download_checked" to next),
                                )
                            }
                        },
                    )
                }
            }
        }

        // 3. Storage & Quantized Runtime Verification
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Storage & Quantized Runtime Verification",
                    color = GhostGlassPalette.TextPrimary,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                val freeGb = String.format(Locale.US, "%.2f", freeBytes / 1_000_000_000.0)
                val reqGb = String.format(Locale.US, "%.2f", reqBytes / 1_000_000_000.0)
                val dlMb = String.format(Locale.US, "%.1f", dlBytes / 1_000_000.0)
                val totMb = String.format(Locale.US, "%.1f", totalBytes / 1_000_000.0)
                val progressDetail = if (status == "Downloading" || dlBytes > 0L) {
                    "  |  $dlMb / $totMb MB (${String.format(Locale.US, "%.1f", progressPct)}%)"
                } else {
                    ""
                }
                Text(
                    text = "StatFs Usable Free Space: $freeGb GB  |  Required: $reqGb GB  |  Status: $status$progressDetail",
                    color = if (sufficient) GhostGlassPalette.AccentEmerald else GhostGlassPalette.AccentRose,
                    fontSize = 12.5.sp,
                )

                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    GlassPillButton(
                        text = "Android LiteRT (.tflite)",
                        selected = runtime == "MobileRuntime",
                        onClick = {
                            scope.launch {
                                state = NativeEngine.executeRpcAsync(
                                    engineHandle,
                                    "onboarding.update",
                                    mapOf("runtime" to "MobileRuntime"),
                                )
                            }
                        },
                    )
                    GlassPillButton(
                        text = "GGUF Q4_K_M Engine",
                        selected = runtime == "DesktopGguf",
                        onClick = {
                            scope.launch {
                                state = NativeEngine.executeRpcAsync(
                                    engineHandle,
                                    "onboarding.update",
                                    mapOf("runtime" to "DesktopGguf"),
                                )
                            }
                        },
                    )
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(10.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(theme.cardElevated),
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth((progressPct / 100f).coerceIn(if (status == "VerifiedReady") 1f else 0.02f, 1f))
                            .height(10.dp)
                            .clip(RoundedCornerShape(999.dp))
                            .background(if (status == "VerifiedReady") GhostGlassPalette.AccentEmerald else theme.accentPrimary),
                    )
                }

                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    GlassPillButton(
                        text = if (status == "Downloading") "Streaming..." else "Start SHA-256 Stream",
                        icon = Icons.Rounded.CloudDownload,
                        selected = checked || status == "Downloading",
                        enabled = sufficient && status != "Downloading",
                        onClick = {
                            statusBanner = "Starting real HTTP SHA-256 weight download..."
                            scope.launch {
                                val next = NativeEngine.executeRpcAsync(
                                    engineHandle,
                                    "onboarding.update",
                                    mapOf("action" to "start_download", "download_checked" to true, "async_download" to true),
                                )
                                state = next
                                statusBanner = when (next.str("status")) {
                                    "VerifiedReady" -> "Local Gemma weights downloaded & verified."
                                    "Failed" -> next.str("last_error", "Weight stream failed.")
                                    else -> "Streaming quantized Gemma weights in background..."
                                }
                            }
                        },
                    )
                    GlassPillButton(
                        text = "Cancel",
                        icon = Icons.Rounded.Cancel,
                        onClick = {
                            scope.launch {
                                state = NativeEngine.executeRpcAsync(
                                    engineHandle,
                                    "onboarding.update",
                                    mapOf("action" to "cancel_download"),
                                )
                                statusBanner = "Download cancelled cleanly; partial temp file removed."
                            }
                        },
                    )
                    GlassPillButton(
                        text = "Verify Weights File",
                        icon = Icons.Rounded.CheckCircle,
                        selected = status == "VerifiedReady",
                        onClick = {
                            scope.launch {
                                val verified = NativeEngine.executeRpcAsync(
                                    engineHandle,
                                    "onboarding.update",
                                    mapOf("action" to "verify_file"),
                                )
                                state = verified
                                if (verified.str("status") == "VerifiedReady") {
                                    statusBanner = "Verified real quantized Gemma weights on disk."
                                    onCompleted()
                                } else {
                                    statusBanner = verified.str(
                                        "last_error",
                                        "No verified weights file found on disk yet — stream weights or skip for cloud/persona chat.",
                                    )
                                }
                            }
                        },
                    )
                    GlassPillButton(
                        text = "Skip & Enter Studio",
                        icon = Icons.Rounded.FastForward,
                        selected = !checked,
                        onClick = {
                            scope.launch {
                                state = NativeEngine.executeRpcAsync(
                                    engineHandle,
                                    "onboarding.update",
                                    mapOf("action" to "skip"),
                                )
                                onCompleted()
                            }
                        },
                    )
                }

                if (lastErr.isNotEmpty() && status == "Failed") {
                    Text(text = lastErr, color = GhostGlassPalette.AccentRose, fontSize = 12.sp)
                }
                if (statusBanner.isNotEmpty()) {
                    Text(text = statusBanner, color = theme.accentSecondary, fontSize = 12.sp)
                }
            }
        }
        Spacer(modifier = Modifier.height(12.dp))
    }
}

/**
 * Procedural 7-Phase Vector NUX Guide (`4.0s` loop, zero borders, zero external video assets):
 * 1. Phone chassis silhouette -> 2. Settings row -> 3. Cursor glide -> 4. Tap ripple ->
 * 5. Toggle slides ON (`#34D399`) -> 6. Aura bloom -> 7. Companion spawns & bounces!
 */
@Composable
private fun OverlayPermissionAnimatedGuide(modifier: Modifier = Modifier) {
    val theme = LocalGhostTheme.current
    val inf = rememberInfiniteTransition(label = "overlayNuxGuide")
    val t by inf.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 4000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "nuxPhase",
    )

    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        val phoneW = (w * 0.62f).coerceIn(140f, 320f)
        val phoneH = (h * 0.78f).coerceAtLeast(84f)
        val phoneX = (w - phoneW) * 0.5f
        val phoneY = (h - phoneH) * 0.5f

        // Phase 1: Elevated Phone Chassis
        drawRoundRect(
            color = theme.bgDeep.copy(alpha = 0.85f),
            topLeft = Offset(phoneX, phoneY),
            size = Size(phoneW, phoneH),
            cornerRadius = CornerRadius(18.dp.toPx(), 18.dp.toPx()),
        )

        // Phase 2: Settings Permission Card Row inside Phone
        val rowMargin = 14.dp.toPx()
        val rowW = (phoneW - rowMargin * 2f).coerceAtLeast(40f)
        val rowH = 34.dp.toPx()
        val rowX = phoneX + rowMargin
        val rowY = phoneY + phoneH * 0.34f
        drawRoundRect(
            color = theme.cardTranslucent,
            topLeft = Offset(rowX, rowY),
            size = Size(rowW, rowH),
            cornerRadius = CornerRadius(11.dp.toPx(), 11.dp.toPx()),
        )

        // Label placeholder pills ("Allow display over other apps")
        drawRoundRect(
            color = theme.textPrimary.copy(alpha = 0.72f),
            topLeft = Offset(rowX + 12.dp.toPx(), rowY + 10.dp.toPx()),
            size = Size((rowW * 0.52f).coerceAtLeast(24f), 6.dp.toPx()),
            cornerRadius = CornerRadius(3.dp.toPx(), 3.dp.toPx()),
        )
        drawRoundRect(
            color = theme.textSecondary.copy(alpha = 0.45f),
            topLeft = Offset(rowX + 12.dp.toPx(), rowY + 20.dp.toPx()),
            size = Size((rowW * 0.36f).coerceAtLeast(16f), 4.5.dp.toPx()),
            cornerRadius = CornerRadius(3.dp.toPx(), 3.dp.toPx()),
        )

        // Phase 5: Toggle Track & Thumb (slides OFF -> ON between t = 0.35..0.55)
        val toggleProg = ((t - 0.35f) / 0.18f).coerceIn(0f, 1f)
        val togW = 36.dp.toPx()
        val togH = 19.dp.toPx()
        val togX = rowX + rowW - togW - 10.dp.toPx()
        val togY = rowY + (rowH - togH) * 0.5f
        val trackCol = if (toggleProg > 0.5f) Color(0xFF34D399) else theme.textMuted.copy(alpha = 0.45f)
        drawRoundRect(
            color = trackCol,
            topLeft = Offset(togX, togY),
            size = Size(togW, togH),
            cornerRadius = CornerRadius(togH * 0.5f, togH * 0.5f),
        )
        val thumbR = 7.dp.toPx()
        val thumbX = togX + thumbR + 3.dp.toPx() + (togW - thumbR * 2f - 6.dp.toPx()) * toggleProg
        drawCircle(
            color = Color.White,
            radius = thumbR,
            center = Offset(thumbX, togY + togH * 0.5f),
        )

        // Phase 3 & 4: Cursor Glide + Tap Ripple (t = 0.12..0.48)
        if (t in 0.10f..0.52f) {
            val glide = ((t - 0.10f) / 0.25f).coerceIn(0f, 1f)
            val cx = phoneX + phoneW * 0.28f + (togX + togW * 0.5f - (phoneX + phoneW * 0.28f)) * glide
            val cy = phoneY + phoneH * 0.82f + (togY + togH * 0.5f - (phoneY + phoneH * 0.82f)) * glide
            drawCircle(
                color = theme.accentPrimary.copy(alpha = 0.85f),
                radius = 7.dp.toPx(),
                center = Offset(cx, cy),
            )
            if (t >= 0.33f) {
                val rip = ((t - 0.33f) / 0.19f).coerceIn(0f, 1f)
                drawCircle(
                    color = Color(0xFF34D399).copy(alpha = (1f - rip) * 0.55f),
                    radius = (8f + rip * 22f).dp.toPx(),
                    center = Offset(togX + togW * 0.5f, togY + togH * 0.5f),
                )
            }
        }

        // Phase 6 & 7: Living Light Aura + Companion Spawn Bounce (t >= 0.56)
        if (t >= 0.56f) {
            val spawnProg = ((t - 0.56f) / 0.22f).coerceIn(0f, 1f)
            val mx = phoneX + phoneW * 0.30f
            val my = phoneY + phoneH * 0.78f - kotlin.math.sin(spawnProg * Math.PI).toFloat() * 10.dp.toPx()
            drawCircle(
                color = theme.accentSecondary.copy(alpha = 0.32f * spawnProg),
                radius = 22.dp.toPx() * spawnProg,
                center = Offset(mx, my),
            )
            // Cute companion head + body silhouette
            drawCircle(
                color = theme.accentPrimary,
                radius = 9.dp.toPx() * spawnProg,
                center = Offset(mx, my - 5.dp.toPx()),
            )
            drawRoundRect(
                color = Color(0xFF34D399),
                topLeft = Offset(mx - 7.dp.toPx() * spawnProg, my + 2.dp.toPx()),
                size = Size(14.dp.toPx() * spawnProg, 10.dp.toPx() * spawnProg),
                cornerRadius = CornerRadius(5.dp.toPx(), 5.dp.toPx()),
            )
        }
    }
}
