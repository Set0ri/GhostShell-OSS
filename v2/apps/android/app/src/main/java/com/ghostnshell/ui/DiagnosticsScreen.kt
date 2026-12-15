package com.ghostnshell.ui

import com.ghostnshell.motion.AnimatedShellIcon
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.bool
import com.ghostnshell.overlay.GhostOverlayService
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.runtime.collectAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.BugReport
import androidx.compose.material.icons.rounded.Memory
import androidx.compose.material.icons.rounded.Speed
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.SpriteCache
import com.ghostnshell.sensory.CrashDiagnosticStore
import kotlinx.coroutines.delay

/** Runtime settings are targets. Heap and sprite memory are sampled on device. */
@Composable
fun DiagnosticsScreen(
    engineHandle: Long = 0L,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val theme = LocalGhostTheme.current

    var world by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    // Memory counters
    var jvmUsedMb by remember { mutableLongStateOf(0L) }
    var jvmMaxMb by remember { mutableLongStateOf(0L) }
    var spriteCacheKb by remember { mutableIntStateOf(0) }
    val spriteCacheMaxKb = remember { SpriteCache.maxSizeKb() }

    // Crash report state
    var pendingCrash by remember { mutableStateOf<String?>(null) }
    var refreshTick by remember { mutableIntStateOf(0) }

    LaunchedEffect(refreshTick) {
        pendingCrash = CrashDiagnosticStore.readPendingReport(context)
    }

    // 1-second telemetry loop
    LaunchedEffect(engineHandle) {
        val rt = Runtime.getRuntime()
        while (true) {
            if (engineHandle != 0L) world = NativeEngine.executeRpcAsync(engineHandle, "engine.get_world_state")
            jvmUsedMb = (rt.totalMemory() - rt.freeMemory()) / (1024L * 1024L)
            jvmMaxMb = rt.maxMemory() / (1024L * 1024L)
            spriteCacheKb = SpriteCache.sizeKb()

            delay(1000L)
        }
    }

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
                modifier = Modifier.weight(1f),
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
                    AnimatedShellIcon(
                        imageVector = Icons.Rounded.Speed,
                        contentDescription = "Diagnostics",
                        tint = theme.accentPrimary,
                        modifier = Modifier.size(20.dp),
                    )
                }
                Column {
                    Text(
                        text = "Performance",
                        color = theme.textPrimary,
                        fontSize = 17.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = "Rendering and memory",
                        color = theme.textSecondary,
                        fontSize = 13.sp,
                    )
                }
            }

            // Runtime Mode Chip (Native JNI vs Managed)
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .background(
                        if (NativeEngine.isJniLoaded) theme.accentSecondary.copy(alpha = 0.22f)
                        else theme.accentPrimary.copy(alpha = 0.22f)
                    )
                    .padding(horizontal = 10.dp, vertical = 5.dp),
            ) {
                Text(
                    text = if (NativeEngine.isJniLoaded && NativeEngine.getManagedRuntime(engineHandle) == null) "Native" else "Managed",
                    color = if (NativeEngine.isJniLoaded) theme.accentSecondary else theme.accentPrimary,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold,
                )
            }
        }

        OverlayDiagnostics(engineHandle)
        LiquidGlassCard(Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("Rendering targets", color = theme.textPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    val fps = world.numInt("target_fps")
                    val hz = world.numInt("physics_hz")
                    MetricBox("Frame rate", if (fps > 0) "$fps fps" else "—", theme.accentPrimary, Modifier.weight(1f))
                    MetricBox("Physics", if (hz > 0) "$hz Hz" else "—", theme.textPrimary, Modifier.weight(1f))
                }
                Text("Change these targets in Device settings.", color = theme.textSecondary, fontSize = 14.sp)
            }
        }

        // Section 3: Memory Breakdown & 32MB SpriteCache Utilization
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    AnimatedShellIcon(
                        imageVector = Icons.Rounded.Memory,
                        contentDescription = "Memory",
                        tint = theme.accentPrimary,
                        modifier = Modifier.size(18.dp),
                    )
                    Text(
                        text = "Memory in use",
                        color = theme.textPrimary,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    MetricBox(
                        title = "App memory",
                        value = "$jvmUsedMb / $jvmMaxMb MB",
                        accentColor = theme.accentPrimary,
                        modifier = Modifier.weight(1f),
                    )
                    Spacer(modifier = Modifier.width(10.dp))
                    MetricBox(
                        title = "Shell artwork",
                        value = "${spriteCacheKb / 1024} / ${spriteCacheMaxKb / 1024} MB",
                        accentColor = theme.textPrimary,
                        modifier = Modifier.weight(1f),
                    )
                }

                // SpriteCache Utilization Bar
                val cacheFraction = (spriteCacheKb.toFloat() / spriteCacheMaxKb.toFloat()).coerceIn(0.01f, 1f)
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(8.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(theme.cardElevated),
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth(cacheFraction)
                            .height(8.dp)
                            .clip(RoundedCornerShape(999.dp))
                            .background(theme.accentSecondary),
                    )
                }
            }
        }

        // Section 4: Crash Diagnostic Dump Viewer
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        AnimatedShellIcon(
                            imageVector = Icons.Rounded.BugReport,
                            contentDescription = "Crash",
                            tint = if (pendingCrash != null) Color(0xFFF87171) else theme.accentSecondary,
                            modifier = Modifier.size(18.dp),
                        )
                        Text(
                            text = "Crash report",
                            color = theme.textPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        GlassPillButton(
                            text = "Refresh", compact = true,
                            onClick = { refreshTick++ },
                        )
                        if (pendingCrash != null) {
                            GlassPillButton(
                                text = "Clear",
                                compact = true,
                                onClick = {
                                    CrashDiagnosticStore.clearReport(context)
                                    pendingCrash = null
                                    refreshTick++
                                },
                            )
                        }
                    }
                }

                if (pendingCrash != null) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xFF1E1010))
                            .padding(12.dp),
                    ) {
                        Text(
                            text = pendingCrash!!,
                            color = Color(0xFFFCA5A5),
                            fontSize = 10.5.sp,
                            fontFamily = FontFamily.Monospace,
                            lineHeight = 14.sp,
                        )
                    }
                } else {
                    Text(
                        text = "No crash reports to review.",
                        color = theme.textSecondary,
                        fontSize = 13.sp,
                    )
                }
            }
        }
    }
}

@Composable
private fun MetricBox(
    title: String,
    value: String,
    accentColor: Color,
    modifier: Modifier = Modifier,
) {
    val theme = LocalGhostTheme.current
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .background(theme.cardElevated)
            .padding(horizontal = 12.dp, vertical = 10.dp),
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(text = title, color = theme.textSecondary, fontSize = 13.sp)
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = value,
                color = accentColor,
                fontSize = 13.5.sp,
                fontWeight = FontWeight.SemiBold,
            )
        }
    }
}

/** Same controls in Settings and Lab. The engine owns the debug geometry flag. */
@Composable
internal fun OverlayDiagnostics(engineHandle: Long) {
    val theme = LocalGhostTheme.current
    val telemetry by GhostOverlayService.telemetryEnabled.collectAsState()
    val active by GhostOverlayService.activeFlow.collectAsState()
    var boxes by remember(engineHandle) { mutableStateOf(false) }
    var error by remember { mutableStateOf(false) }
    LaunchedEffect(engineHandle, active) {
        boxes = NativeEngine.executeRpcMap(engineHandle, "engine.get_world_state").bool("bounding_boxes_enabled")
    }
    LiquidGlassCard(Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Overlay diagnostics", color = theme.textPrimary, fontWeight = FontWeight.SemiBold, fontSize = 17.sp)
            DiagnosticToggle("Telemetry", "Frame rate, memory and shell position.", telemetry) {
                GhostOverlayService.setTelemetryEnabled(it)
            }
            DiagnosticToggle("Bounding boxes", "Show shell bounds and interaction zones.", boxes) { enabled ->
                val state = NativeEngine.executeRpcMap(engineHandle, "lab.toggle_bounding_boxes", mapOf("enabled" to enabled))
                boxes = state.bool("bounding_boxes_enabled", boxes)
                error = boxes != enabled
                GhostOverlayService.activeInstance?.shellView?.syncFromEngine()
            }
            if (error) Text("Couldn’t change the bounding boxes.", color = theme.textPrimary, fontSize = 13.sp)
            if (!active && (telemetry || boxes)) Text("Choose Deploy in Shells to see the overlay.",
                color = theme.textSecondary, fontSize = 13.sp)
        }
    }
}

@Composable
private fun DiagnosticToggle(label: String, hint: String, enabled: Boolean, onChange: (Boolean) -> Unit) {
    val theme = LocalGhostTheme.current
    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f).padding(end = 10.dp)) {
            Text(label, color = theme.textPrimary, fontWeight = FontWeight.Medium, fontSize = 15.sp)
            Text(hint, color = theme.textSecondary, fontSize = 13.sp, lineHeight = 18.sp)
        }
        GlassToggleSwitch(checked = enabled, onCheckedChange = onChange,
            modifier = Modifier.semantics { contentDescription = label })
    }
}
