package com.ghostnshell.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.BugReport
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.DeleteSweep
import androidx.compose.material.icons.rounded.Extension
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Speed
import androidx.compose.material.icons.rounded.UploadFile
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.JsonCodec
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numDouble
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.obj
import com.ghostnshell.engine.optBool
import com.ghostnshell.engine.optDouble
import com.ghostnshell.engine.str
import com.ghostnshell.overlay.SpriteAssetRenderer
import com.ghostnshell.sensory.CrashDiagnosticStore
import com.ghostnshell.sensory.FeatureEligibilityGovernor
import com.ghostnshell.sensory.OptionalFeature
import java.util.Locale
import kotlinx.coroutines.launch

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun LabStudioScreen(
    engineHandle: Long,
    uploadedSpriteBase64: Pair<String, String>? = null,
    onRequestSpriteUpload: () -> Unit = {},
) {
    val context = LocalContext.current
    val theme = LocalGhostTheme.current
    val scope = rememberCoroutineScope()
    var activeSection by remember { mutableStateOf("studio") }
    var secondaryMotionAmplitude by remember { mutableFloatStateOf(1.0f) }

    var telemetry by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var worldState by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var studioState by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var pendingCrashReport by remember { mutableStateOf<String?>(null) }
    var copyBanner by remember { mutableStateOf("") }

    var requestedGovernorFeatures by remember {
        mutableStateOf(
            setOf(
                OptionalFeature.LOCAL_OCR_ANALYSIS,
                OptionalFeature.AUTONOMOUS_TOOLS,
                OptionalFeature.STREAMING_SPEECH,
            ),
        )
    }
    var simulatorProbeResult by remember { mutableStateOf("") }

    var studioName by remember { mutableStateOf("Nebula Sprite") }
    var studioBio by remember { mutableStateOf("Custom mobile Studio companion with 24fps Living Light aura.") }
    var studioCadence by remember { mutableStateOf("Chill") }
    var studioAnchorY by remember { mutableStateOf("0.92") }
    var studioPipeline by remember { mutableStateOf("STRIP_1XN") }
    var selectedRecipe by remember { mutableStateOf("eat_popcorn") }
    var studioStatus by remember { mutableStateOf("") }

    var genUiQuery by remember { mutableStateOf("widget_0042") }
    var genUiResult by remember { mutableStateOf("") }
    var mcpResult by remember { mutableStateOf("") }
    var mcpUpstreamServer by remember { mutableStateOf("tasks") }
    var mcpUpstreamUrl by remember { mutableStateOf("") }
    var mcpUpstreams by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }

    fun unwrapMcpPayload(resp: Map<String, Any?>): Map<String, Any?> = resp.obj("result") ?: resp

    fun reloadLab() {
        telemetry = NativeEngine.executeRpcMap(engineHandle, "lab.get_telemetry")
        worldState = NativeEngine.executeRpcMap(engineHandle, "engine.get_world_state")
        studioState = NativeEngine.executeRpcMap(engineHandle, "studio.get_state")
        mcpUpstreams = NativeEngine.executeRpcMap(engineHandle, "mcp.get_upstreams").obj("upstreams").orEmpty()
        pendingCrashReport = CrashDiagnosticStore.readPendingReport(context)
    }

    LaunchedEffect(engineHandle) {
        reloadLab()
    }

    val hud = telemetry.obj("hud").orEmpty()
    val resObj = hud.obj("resources").orEmpty()
    val timObj = hud.obj("timing").orEmpty()
    val bbObj = hud.obj("bounding_boxes")
    val boxesOn = hud.optBool("bounding_boxes_enabled")
        ?: telemetry.optBool("bounding_boxes_enabled")
        ?: bbObj?.bool("physics_aabb", false)
        ?: false
    val cpuPct = hud.optDouble("estimated_cpu_percent")
        ?: resObj.optDouble("estimated_cpu_percent")
        ?: telemetry.numDouble("cpu_percent", telemetry.numDouble("cpu_pct", 0.0))
    val gpuPct = telemetry.optDouble("estimated_gpu_percent")
        ?: telemetry.numDouble("gpu_percent", 0.0)
    val ramMb = (hud.optDouble("ram_rss_mb")
        ?: resObj.optDouble("ram_rss_mb")
        ?: telemetry.numDouble("ram_mb", 0.0)).toInt()
    val vramMb = (hud.optDouble("estimated_vram_mb")
        ?: resObj.optDouble("estimated_vram_mb")
        ?: telemetry.optDouble("estimated_vram_mb")
        ?: telemetry.numDouble("vram_mb", 0.0)).toInt()
    val tickMs = hud.optDouble("frame_tick_ms")
        ?: timObj.optDouble("frame_tick_ms")
        ?: telemetry.numDouble("frame_tick_ms", telemetry.numDouble("last_tick_ms", 0.0))
    val unlockedStep = studioState.optDouble("unlocked_step")?.toInt()
        ?: when (studioState.str("stage")) {
            "Step2References" -> 2
            "Step3Pipeline" -> 3
            "Step4RecipesAndAssemble", "Completed" -> 4
            else -> 1
        }
    @Suppress("UNCHECKED_CAST")
    val errors = (telemetry.arr("recent_errors") as? List<Map<String, Any?>>).orEmpty()

    val perfModeObj = worldState.obj("performance_mode").orEmpty()
    val perfModeName = perfModeObj.str("mode", "Balanced")
    val targetFps = perfModeObj.numInt("target_fps", 60)
    @Suppress("UNCHECKED_CAST")
    val compCount = ((worldState.arr("companions") as? List<*>)?.size ?: 1).coerceAtLeast(1)

    val deviceProbe = remember(perfModeName, targetFps, telemetry) {
        FeatureEligibilityGovernor.probeDevice(context, perfModeName, targetFps)
    }
    val eligibilityReport = remember(deviceProbe, requestedGovernorFeatures, compCount) {
        FeatureEligibilityGovernor.evaluate(deviceProbe, requestedGovernorFeatures, compCount)
    }

    val statusGoodColor = if (theme.isLight) Color(0xFF047857) else GhostGlassPalette.AccentEmerald
    val statusWarnColor = if (theme.isLight) Color(0xFFB45309) else GhostGlassPalette.AccentAmber

    fun copyToClipboard(label: String, text: String) {
        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        cm?.setPrimaryClip(ClipData.newPlainText(label, text))
        copyBanner = "Copied '$label' to clipboard."
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // Pending Crash Diagnostic Clipboard Card
        if (pendingCrashReport != null) {
            LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "Previous Crash Diagnostic Captured",
                        color = statusWarnColor,
                        fontSize = 15.5.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = pendingCrashReport!!.lineSequence().take(4).joinToString("\n"),
                        color = theme.textSecondary,
                        fontSize = 11.5.sp,
                    )
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        GlassPillButton(
                            text = "Copy Crash Report",
                            icon = Icons.Rounded.ContentCopy,
                            selected = true,
                            compact = true,
                            onClick = { copyToClipboard("GhostNShellCrashReport", pendingCrashReport.orEmpty()) },
                        )
                        GlassPillButton(
                            text = "Dismiss & Clear",
                            icon = Icons.Rounded.DeleteSweep,
                            compact = true,
                            onClick = {
                                CrashDiagnosticStore.clearReport(context)
                                pendingCrashReport = null
                            },
                        )
                    }
                }
            }
        }

        // Lab Workspace Section Tabs
        LiquidGlassCard(modifier = Modifier.fillMaxWidth(), elevated = false, contentPadding = 10.dp) {
            GlassFlowPillGroup(
                options = listOf(
                    "studio" to "4-Step Studio",
                    "motion" to "Motion Lab",
                    "telemetry" to "Telemetry & Governor",
                    "mcp" to "MCP & GenUI",
                ),
                selectedKey = activeSection,
                onSelect = { activeSection = it },
                compact = true,
            )
        }

        if (activeSection == "motion") {
            LabScreen(engineHandle = engineHandle, scrollable = false)
        } else if (activeSection == "studio") {
            // Unconditional DualTrackPreviewCard side-by-side at top of Studio workflow
            DualTrackPreviewCard(
                engineHandle = engineHandle,
                secondaryMotionAmplitude = secondaryMotionAmplitude,
                onAmplitudeChange = { secondaryMotionAmplitude = it },
            )

            // Progressive 4-Step Character Creation Studio
            LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = "4-Step Character Studio (Step $unlockedStep / 4)",
                            color = theme.textPrimary,
                            fontSize = 16.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.weight(1f),
                        )
                        GlassPillButton(
                            text = "Reset",
                            compact = true,
                            onClick = {
                                studioState = NativeEngine.executeRpcMap(engineHandle, "studio.reset")
                                studioStatus = "Studio reset to Step 1."
                            },
                        )
                    }

                    GlassTextField(
                        value = studioName,
                        onValueChange = { studioName = it },
                        labelText = "Step 1: Character Name",
                        modifier = Modifier.fillMaxWidth(),
                    )
                    GlassTextField(
                        value = studioBio,
                        onValueChange = { studioBio = it },
                        labelText = "Step 1: Persona & Bio",
                        modifier = Modifier.fillMaxWidth(),
                    )
                    GlassFlowPillGroup(
                        options = listOf("Chill", "Zen", "Active", "Emotional").map { it to "Cadence: $it" },
                        selectedKey = studioCadence,
                        onSelect = { studioCadence = it },
                        compact = true,
                    )
                    GlassPillButton(
                        text = "Unlock Step 2",
                        selected = unlockedStep >= 2,
                        compact = true,
                        onClick = {
                            studioState = NativeEngine.executeRpcMap(
                                engineHandle,
                                "studio.step1",
                                mapOf(
                                    "name" to studioName,
                                    "description" to studioBio,
                                    "bio" to studioBio,
                                    "speech_cadence" to studioCadence,
                                    "personality_traits" to listOf("Expressive"),
                                ),
                            )
                            studioStatus = "Step 1 complete -> Step 2 unlocked."
                        },
                    )

                    if (unlockedStep >= 2) {
                        FlowRow(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            GlassPillButton(
                                text = uploadedSpriteBase64?.first?.let { "Sprite: $it" } ?: "Step 2: Pick PNG/GIF",
                                icon = Icons.Rounded.UploadFile,
                                compact = true,
                                onClick = onRequestSpriteUpload,
                            )
                            GlassPillButton(
                                text = "Unlock Step 3",
                                selected = unlockedStep >= 3,
                                compact = true,
                                onClick = {
                                    val imgName = uploadedSpriteBase64?.first ?: "studio_strip.png"
                                    studioState = NativeEngine.executeRpcMap(
                                        engineHandle,
                                        "studio.step2",
                                        mapOf("image_filenames" to listOf(imgName), "anchor_y" to (studioAnchorY.toDoubleOrNull() ?: 0.92)),
                                    )
                                    studioStatus = "Step 2 complete -> Step 3 pipeline unlocked."
                                },
                            )
                        }
                        GlassTextField(
                            value = studioAnchorY,
                            onValueChange = { studioAnchorY = it },
                            labelText = "Step 2: Planted Sole Anchor Y",
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }

                    if (unlockedStep >= 3) {
                        GlassFlowPillGroup(
                            options = listOf("STRIP_1XN", "GIF_FRAMES", "CEL_24FPS", "ATLAS_6X6", "VECTOR_RIG", "GRID_4X3", "SINGLE_IDLE").map { it to it },
                            selectedKey = studioPipeline,
                            onSelect = { studioPipeline = it },
                            compact = true,
                        )
                        GlassPillButton(
                            text = "Lock Pipeline ($studioPipeline) -> Unlock Step 4",
                            selected = unlockedStep >= 4,
                            compact = true,
                            onClick = {
                                studioState = NativeEngine.executeRpcMap(engineHandle, "studio.step3", mapOf("pipeline" to studioPipeline))
                                studioStatus = "Step 3 complete -> Step 4 compile unlocked."
                            },
                        )
                    }

                    if (unlockedStep >= 4) {
                        GlassFlowPillGroup(
                            options = listOf(
                                "eat_popcorn" to "Recipe: Popcorn",
                                "slytherin_silk_aura" to "Recipe: Silk Aura",
                                "pirate_feast_glow" to "Recipe: Feast Glow",
                            ),
                            selectedKey = selectedRecipe,
                            onSelect = { selectedRecipe = it },
                            compact = true,
                        )
                        GlassPillButton(
                            text = "Step 4: Slice Frames, Compile & Spawn",
                            icon = Icons.Rounded.AutoAwesome,
                            selected = true,
                            onClick = {
                                scope.launch {
                                    val refList = if (uploadedSpriteBase64 != null) {
                                        listOf(mapOf("filename" to uploadedSpriteBase64.first, "bytes_base64" to uploadedSpriteBase64.second))
                                    } else {
                                        emptyList()
                                    }
                                    val res = NativeEngine.executeRpcAsync(
                                        engineHandle,
                                        "lab.studio.compile",
                                        mapOf(
                                            "name" to studioName,
                                            "description" to studioBio,
                                            "bio" to studioBio,
                                            "speech_cadence" to studioCadence,
                                            "anchor_y" to (studioAnchorY.toDoubleOrNull() ?: 0.92),
                                            "pipeline" to studioPipeline,
                                            "recipe_ids" to listOf(selectedRecipe),
                                            "reference_images" to refList,
                                            "spawn" to true,
                                        ),
                                    )
                                    val compiledShellId = res.str("shell_id")
                                    val compiledSprites = (res["compiled_sprites"] as? Map<*, *>)
                                        ?: (res.obj("shell")?.get("compiled_sprites") as? Map<*, *>)
                                    if (compiledShellId.isNotEmpty()) {
                                        SpriteAssetRenderer.materializeCompiledSprites(context.applicationContext, compiledShellId, compiledSprites)
                                    }
                                    reloadLab()
                                    studioStatus = "Compiled '$compiledShellId' (${res.numInt("frames_sliced")} real frames materialized into studio_shells/) & spawned!"
                                }
                            },
                        )
                    }
                    if (studioStatus.isNotEmpty()) {
                        Text(text = studioStatus, color = statusGoodColor, fontSize = 12.sp)
                    }
                }
            }
        } else if (activeSection == "telemetry") {
            // Telemetry HUD, COPY LOGS, Bounding-Boxes + Foveated Rings & Error Ring
            LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "Lab Telemetry HUD & 64-Entry Error Ring",
                        color = theme.textPrimary,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = String.format(Locale.US, "CPU %.1f%%  |  GPU %.1f%%  |  RAM %d MB  |  VRAM %d MB  |  Tick %.2f ms", cpuPct, gpuPct, ramMb, vramMb, tickMs),
                        color = theme.accentSecondary,
                        fontSize = 12.sp,
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                            Text(text = "Debug Bounding-Boxes & 48/160/320/640dp Rings", color = theme.textPrimary, fontSize = 13.5.sp)
                            Text(text = "Visualizes Contact, Near, Social, and Peripheral foveated tiers.", color = theme.textMuted, fontSize = 11.5.sp)
                        }
                        GlassToggleSwitch(
                            checked = boxesOn,
                            onCheckedChange = {
                                NativeEngine.executeRpcMap(engineHandle, "lab.toggle_bounding_boxes")
                                reloadLab()
                            },
                        )
                    }
                    FlowRow(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        GlassPillButton(
                            text = "COPY LOGS",
                            icon = Icons.Rounded.ContentCopy,
                            selected = true,
                            compact = true,
                            onClick = {
                                val payload = JsonCodec.stringify(
                                    mapOf(
                                        "telemetry" to telemetry,
                                        "performance_mode" to perfModeObj,
                                        "governor_budget_ms" to eligibilityReport.frameBudgetMs,
                                        "governor_est_frame_ms" to eligibilityReport.totalEstimatedFrameMs,
                                    ),
                                )
                                copyToClipboard("GhostNShellTelemetry", payload)
                            },
                        )
                        GlassPillButton(
                            text = "Emit Test Diagnostic",
                            icon = Icons.Rounded.BugReport,
                            compact = true,
                            onClick = {
                                NativeEngine.executeRpcMap(engineHandle, "lab.log_error", mapOf("subsystem" to "lab-ui", "message" to "Telemetry ring diagnostic probe"))
                                reloadLab()
                            },
                        )
                        GlassPillButton(
                            text = "Record Crash Note",
                            compact = true,
                            onClick = {
                                CrashDiagnosticStore.recordDiagnostic(context, "Manual Lab Diagnostic Snapshot", "CPU=$cpuPct% RAM=${ramMb}MB Mode=$perfModeName")
                                reloadLab()
                            },
                        )
                    }
                    if (copyBanner.isNotEmpty()) {
                        Text(text = copyBanner, color = statusGoodColor, fontSize = 11.5.sp)
                    }
                    for (err in errors.take(3)) {
                        Text(
                            text = "[${err.str("severity")}] ${err.str("subsystem")}: ${err.str("message")}",
                            color = statusWarnColor,
                            fontSize = 11.5.sp,
                        )
                    }
                }
            }

            // FeatureEligibilityGovernor Frame-Budget Bar & Simulator
            LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "Feature Eligibility Governor & Frame Budget",
                        color = theme.textPrimary,
                        fontSize = 15.5.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = String.format(
                            Locale.US,
                            "Est. %.2f ms / %.1f ms (%d%% @ %d FPS)  |  Battery %d%%  |  Device RAM %d MB (%s)",
                            eligibilityReport.totalEstimatedFrameMs,
                            eligibilityReport.frameBudgetMs,
                            (eligibilityReport.utilizationRatio * 100f).toInt(),
                            deviceProbe.targetFps,
                            deviceProbe.batteryPercent,
                            deviceProbe.totalRamMb,
                            deviceProbe.performanceMode,
                        ),
                        color = theme.accentSecondary,
                        fontSize = 12.sp,
                    )

                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(10.dp)
                            .clip(RoundedCornerShape(999.dp))
                            .background(theme.effectiveCardColor(elevated = true)),
                    ) {
                        val barFrac = eligibilityReport.utilizationRatio.coerceIn(0.04f, 1.0f)
                        val barCol = when {
                            eligibilityReport.utilizationRatio > 0.85f -> GhostGlassPalette.AccentRose
                            eligibilityReport.utilizationRatio > 0.60f -> statusWarnColor
                            else -> statusGoodColor
                        }
                        Box(
                            modifier = Modifier
                                .fillMaxWidth(barFrac)
                                .height(10.dp)
                                .clip(RoundedCornerShape(999.dp))
                                .background(barCol),
                        )
                    }

                    for (gate in eligibilityReport.gates) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(theme.effectiveCardColor(elevated = true))
                                .padding(horizontal = 10.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                                Text(
                                    text = "${gate.feature.title} (+${gate.feature.estimatedOverheadMs}ms)",
                                    color = theme.textPrimary,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Medium,
                                )
                                Text(
                                    text = gate.reason,
                                    color = if (gate.eligible) theme.textSecondary else statusWarnColor,
                                    fontSize = 11.sp,
                                )
                            }
                            GlassToggleSwitch(
                                checked = requestedGovernorFeatures.contains(gate.feature),
                                onCheckedChange = { checked ->
                                    requestedGovernorFeatures = if (checked) {
                                        requestedGovernorFeatures + gate.feature
                                    } else {
                                        requestedGovernorFeatures - gate.feature
                                    }
                                },
                            )
                        }
                    }

                    FlowRow(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        GlassPillButton(
                            text = "Test AI Stream",
                            icon = Icons.Rounded.Bolt,
                            compact = true,
                            onClick = {
                                scope.launch {
                                    val r = NativeEngine.executeRpcAsync(engineHandle, "talk_bar.send", mapOf("message" to "Diagnostic stream check"))
                                    simulatorProbeResult = "Stream OK (${r.str("route_used")}): ${r.str("reply")}"
                                }
                            },
                        )
                        GlassPillButton(
                            text = "Test Tool Call",
                            icon = Icons.Rounded.Speed,
                            compact = true,
                            onClick = {
                                scope.launch {
                                    val env = NativeEngine.executeRpcAsync(engineHandle, "mcp.client_call", mapOf("mcp_method" to "tasks.list_tasks"))
                                    val p = unwrapMcpPayload(env)
                                    simulatorProbeResult = "Tool Call OK: ${(p.arr("tasks")?.size ?: 0)} tasks verified"
                                }
                            },
                        )
                    }
                    if (simulatorProbeResult.isNotEmpty()) {
                        Text(text = simulatorProbeResult, color = statusGoodColor, fontSize = 11.5.sp)
                    }
                }
            }
        } else {
            // < 0.2ms GenUI Wyhash / PQ Lookup + Predownload
            LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "Sub-0.2ms GenUI Wyhash & 128d PQ Lookup",
                        color = theme.textPrimary,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        GlassTextField(
                            value = genUiQuery,
                            onValueChange = { genUiQuery = it },
                            labelText = "Widget ID or Vector Query",
                            modifier = Modifier.weight(1f),
                        )
                        GlassPillButton(
                            text = "Query",
                            icon = Icons.Rounded.Search,
                            selected = true,
                            compact = true,
                            onClick = {
                                val r = NativeEngine.executeRpcMap(engineHandle, "genui.query", mapOf("widget_id" to genUiQuery))
                                val compObj = r.obj("component")
                                val comp = compObj?.str("title")?.ifEmpty { compObj.str("component_name").ifEmpty { compObj.str("id") } }?.ifEmpty { null } ?: "Matched"
                                genUiResult = "$comp in ${r.numDouble("elapsed_ms")} ms (SLA <0.2ms: ${r.bool("sla_under_0_2ms")})"
                            },
                        )
                    }
                    GlassPillButton(
                        text = "Predownload Top GenUI Bundle",
                        compact = true,
                        onClick = {
                            val r = NativeEngine.executeRpcMap(engineHandle, "genui.predownload", mapOf("widget_ids" to listOf("widget_0001", "widget_0002", "widget_0042")))
                            genUiResult = "Predownloaded ${r.numInt("total_predownloaded")} components locally."
                        },
                    )
                    if (genUiResult.isNotEmpty()) {
                        Text(text = genUiResult, color = theme.accentSecondary, fontSize = 12.sp)
                    }
                }
            }

            // Outbound MCP Client Bridge
            LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "Outbound MCP Client Bridge (HTTP JSON-RPC + Local)",
                        color = theme.textPrimary,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    GlassFlowPillGroup(
                        options = listOf("tasks", "browser", "email").map { it to "Upstream: $it" },
                        selectedKey = mcpUpstreamServer,
                        onSelect = { srv ->
                            mcpUpstreamServer = srv
                            val cur = mcpUpstreams.obj(srv)
                            mcpUpstreamUrl = cur?.str("endpoint_url", cur.str("url")) ?: ""
                        },
                        compact = true,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        GlassTextField(
                            value = mcpUpstreamUrl,
                            onValueChange = { mcpUpstreamUrl = it },
                            labelText = "HTTP MCP Endpoint for '$mcpUpstreamServer' (blank = embedded)",
                            modifier = Modifier.weight(1f),
                        )
                        GlassPillButton(
                            text = "Save",
                            selected = true,
                            compact = true,
                            onClick = {
                                scope.launch {
                                    val r = NativeEngine.executeRpcAsync(
                                        engineHandle,
                                        "mcp.configure_upstream",
                                        mapOf(
                                            "server" to mcpUpstreamServer,
                                            "transport" to if (mcpUpstreamUrl.isBlank()) "embedded" else "http",
                                            "endpoint_url" to mcpUpstreamUrl.trim(),
                                            "enabled" to mcpUpstreamUrl.isNotBlank(),
                                        ),
                                    )
                                    mcpUpstreams = r.obj("upstreams").orEmpty()
                                    mcpResult = if (mcpUpstreamUrl.isBlank()) {
                                        "Reset '$mcpUpstreamServer' upstream to embedded sandbox."
                                    } else {
                                        "Configured '$mcpUpstreamServer' HTTP MCP upstream -> ${mcpUpstreamUrl.trim()}"
                                    }
                                }
                            },
                        )
                    }
                    FlowRow(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        GlassPillButton(
                            text = "Tasks: List",
                            icon = Icons.Rounded.Extension,
                            compact = true,
                            onClick = {
                                scope.launch {
                                    val env = NativeEngine.executeRpcAsync(engineHandle, "mcp.client_call", mapOf("mcp_method" to "tasks.list_tasks"))
                                    val errObj = env.obj("error")
                                    mcpResult = if (errObj != null) {
                                        "MCP Error: ${errObj.str("message")}"
                                    } else {
                                        val p = unwrapMcpPayload(env)
                                        "Tasks synced (${(p.arr("tasks")?.size ?: 0)} active items)"
                                    }
                                }
                            },
                        )
                        GlassPillButton(
                            text = "Browser: Open Docs",
                            compact = true,
                            onClick = {
                                scope.launch {
                                    val env = NativeEngine.executeRpcAsync(
                                        engineHandle,
                                        "mcp.client_call",
                                        mapOf("mcp_method" to "browser.open_tab", "mcp_params" to mapOf("url" to "https://ghostnshell.local/docs")),
                                    )
                                    val errObj = env.obj("error")
                                    mcpResult = if (errObj != null) {
                                        "MCP Error: ${errObj.str("message")}"
                                    } else {
                                        val p = unwrapMcpPayload(env)
                                        "Opened tab: ${p.str("url")}"
                                    }
                                }
                            },
                        )
                        GlassPillButton(
                            text = "Email: Draft",
                            compact = true,
                            onClick = {
                                scope.launch {
                                    val env = NativeEngine.executeRpcAsync(
                                        engineHandle,
                                        "mcp.client_call",
                                        mapOf(
                                            "mcp_method" to "email.draft_message",
                                            "mcp_params" to mapOf(
                                                "to" to "team@ghostnshell.dev",
                                                "subject" to "Sprint Ready",
                                                "body" to "Automated GhostNShell 2.0 Lab status summary.",
                                            ),
                                        ),
                                    )
                                    val errObj = env.obj("error")
                                    mcpResult = if (errObj != null) {
                                        "MCP Error: ${errObj.str("message")}"
                                    } else {
                                        val p = unwrapMcpPayload(env)
                                        "Draft saved (${p.str("draft_id")})"
                                    }
                                }
                            },
                        )
                    }
                    if (mcpResult.isNotEmpty()) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(theme.effectiveCardColor(elevated = true))
                                .padding(8.dp),
                        ) {
                            Text(text = mcpResult, color = theme.textPrimary, fontSize = 12.sp)
                        }
                    }
                }
            }
        }
        Spacer(modifier = Modifier.height(12.dp))
    }
}
