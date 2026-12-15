package com.ghostnshell.ui

import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.semantics.semantics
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
import androidx.compose.runtime.saveable.rememberSaveable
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
    onClearSpriteUpload: () -> Unit = {},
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

    // The packaged Mech Pilot is also a first-release starter. Keep a separate name for edits.
    val starterName = "GhostShell Pilot"
    val starterBio = "A curious little ghost piloting a mint-green mech. Cheerful, helpful and quietly mischievous."
    var studioName by rememberSaveable { mutableStateOf(starterName) }
    var studioBio by rememberSaveable { mutableStateOf(starterBio) }
    val upload = uploadedSpriteBase64
    var studioCadence by rememberSaveable { mutableStateOf("Chill") }
    var studioAnchorY by rememberSaveable { mutableStateOf("0.92") }
    var studioPipeline by rememberSaveable { mutableStateOf("STRIP_1XN") }
    var selectedRecipe by rememberSaveable { mutableStateOf("eat_popcorn") }
    var building by remember { mutableStateOf(false) }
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
    LaunchedEffect(engineHandle, activeSection) {
        while (activeSection == "telemetry") {
            telemetry = NativeEngine.executeRpcAsync(engineHandle, "lab.get_telemetry")
            worldState = NativeEngine.executeRpcAsync(engineHandle, "engine.get_world_state")
            kotlinx.coroutines.delay(1500)
        }
    }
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
                            primary = true,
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

        GlassSegmentedRow(
            options = listOf("studio" to "Create", "motion" to "Motion", "telemetry" to "Usage", "mcp" to "MCP"),
            selectedKey = activeSection,
            onSelect = { activeSection = it },
            iconFor = { key ->
                when (key) {
                    "studio" -> Icons.Rounded.AutoAwesome
                    "motion" -> Icons.Rounded.Bolt
                    "telemetry" -> Icons.Rounded.Speed
                    else -> Icons.Rounded.Extension
                }
            },
        )

        if (activeSection == "motion") {
            LabScreen(engineHandle = engineHandle, scrollable = false, upload = upload)
        } else if (activeSection == "studio") {
            // Progressive 4-Step Character Creation Studio
            LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = "Create Shell",
                            color = theme.textPrimary,
                            fontSize = 20.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.weight(1f),
                        )
                        GlassPillButton(
                            text = "Reset",
                            enabled = !building,
                            compact = true,
                            onClick = {
                                studioState = NativeEngine.executeRpcMap(engineHandle, "studio.reset")
                                studioName = starterName
                                studioBio = starterBio
                                studioCadence = "Chill"
                                studioAnchorY = "0.92"
                                studioPipeline = "STRIP_1XN"
                                selectedRecipe = "eat_popcorn"
                                secondaryMotionAmplitude = 1f
                                onClearSpriteUpload()
                                studioStatus = ""
                            },
                        )
                    }

                    Row(Modifier.fillMaxWidth().semantics { stateDescription = "Step $unlockedStep of 4" },
                        horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                        repeat(4) { step ->
                            val ink by androidx.compose.animation.animateColorAsState(
                                if (step < unlockedStep) theme.accentTertiary else theme.textSecondary.copy(alpha = .14f),
                                label = "Creation step")
                            Box(Modifier.weight(1f).height(4.dp).background(ink, RoundedCornerShape(2.dp)))
                        }
                    }
                    GlassTextField(
                        value = studioName,
                        onValueChange = { studioName = it },
                        labelText = "Shell name",
                        modifier = Modifier.fillMaxWidth(),
                    )
                    GlassTextField(
                        value = studioBio,
                        onValueChange = { studioBio = it },
                        labelText = "Personality",
                        singleLine = false,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    GlassFlowPillGroup(
                        options = listOf("Chill", "Zen", "Active", "Emotional").map { it to it },
                        selectedKey = studioCadence,
                        onSelect = { studioCadence = it },
                        compact = true,
                    )
                    if (unlockedStep == 1) GlassPillButton(
                        text = "Choose sprite",
                        enabled = studioName.isNotBlank(),
                        primary = true,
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
                            studioStatus = "Choose your sprite or continue with the preview."
                        },
                    )

                    if (unlockedStep >= 2) {
                        FlowRow(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            GlassPillButton(
                                text = upload?.first ?: "Replace sprite",
                                icon = Icons.Rounded.UploadFile,
                                compact = true,
                                onClick = onRequestSpriteUpload,
                            )
                            if (unlockedStep == 2) GlassPillButton(
                                text = "Use sprite",
                                primary = true,
                                compact = true,
                                onClick = {
                                    val imgName = upload?.first ?: PILOT_FILE
                                    studioState = NativeEngine.executeRpcMap(
                                        engineHandle,
                                        "studio.step2",
                                        mapOf("image_filenames" to listOf(imgName), "anchor_y" to (studioAnchorY.toDoubleOrNull() ?: 0.92)),
                                    )
                                    studioStatus = "Choose how to read the frames."
                                },
                            )
                        }
                        GlassTextField(
                            value = studioAnchorY,
                            onValueChange = { studioAnchorY = it },
                            labelText = "Foot position",
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }

                    if (unlockedStep >= 3) {
                        GlassFlowPillGroup(
                            options = listOf(
                                "STRIP_1XN" to "Sprite strip", "GIF_FRAMES" to "GIF frames",
                                "CEL_24FPS" to "24 fps", "ATLAS_6X6" to "6 × 6 atlas",
                                "VECTOR_RIG" to "Vector rig", "GRID_4X3" to "4 × 3 grid",
                                "SINGLE_IDLE" to "Still",
                            ),
                            selectedKey = studioPipeline,
                            onSelect = { studioPipeline = it },
                            compact = true,
                        )
                        if (unlockedStep == 3) GlassPillButton(
                            text = "Choose action",
                            primary = true,
                            compact = true,
                            onClick = {
                                studioState = NativeEngine.executeRpcMap(engineHandle, "studio.step3", mapOf("pipeline" to studioPipeline))
                                studioStatus = "Pick an action for your shell."
                            },
                        )
                    }

                    if (unlockedStep >= 4) {
                        GlassFlowPillGroup(
                            options = listOf(
                                "eat_popcorn" to "Popcorn",
                                "slytherin_silk_aura" to "Silk aura",
                                "pirate_feast_glow" to "Feast glow",
                            ),
                            selectedKey = selectedRecipe,
                            onSelect = { selectedRecipe = it },
                            compact = true,
                        )
                        GlassPillButton(
                            text = if (building) "Building…" else "Build and add to stage",
                            enabled = !building && studioName.isNotBlank(),
                            icon = Icons.Rounded.AutoAwesome,
                            primary = true,
                            onClick = {
                                if (building) return@GlassPillButton
                                building = true
                                scope.launch {
                                    try {
                                        val source = upload ?: kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
                                            val bytes = context.assets.open(PILOT_STRIP).use { it.readBytes() }
                                            PILOT_FILE to android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP)
                                        }
                                        val refList = listOf(mapOf("filename" to source.first, "bytes_base64" to source.second))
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
                                            kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
                                                SpriteAssetRenderer.materializeCompiledSprites(context.applicationContext, compiledShellId, compiledSprites)
                                            }
                                        }
                                        reloadLab()
                                        studioStatus = if (compiledShellId.isNotBlank() && res.numInt("spawned_companion_id", -1) >= 0) {
                                            "$studioName is on stage · ${res.numInt("frames_sliced")} frames"
                                        } else "Couldn’t add this shell. Check the image and try again."
                                    } catch (cancel: kotlinx.coroutines.CancellationException) {
                                        throw cancel
                                    } catch (_: Exception) {
                                        studioStatus = "Couldn’t build this shell. Check the sprite and try again."
                                    } finally {
                                        building = false
                                    }
                                }
                            },
                        )
                    }
                    if (studioStatus.isNotEmpty()) {
                        Text(text = studioStatus, color = theme.textSecondary, fontSize = 14.sp)
                    }
                }
            }
            DualTrackPreviewCard(
                engineHandle = engineHandle,
                secondaryMotionAmplitude = secondaryMotionAmplitude,
                onAmplitudeChange = { secondaryMotionAmplitude = it },
                upload = upload,
            )

        } else if (activeSection == "telemetry") {
            OverlayDiagnostics(engineHandle)
            LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "Device estimates",
                        color = theme.textPrimary,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = String.format(Locale.US, "CPU %.1f%%  ·  GPU %.1f%%\nRAM %d MB  ·  VRAM %d MB  ·  %.2f ms", cpuPct, gpuPct, ramMb, vramMb, tickMs),
                        color = theme.accentSecondary,
                        fontSize = 12.sp,
                    )
                    FlowRow(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        GlassPillButton(
                            text = "Copy logs",
                            icon = Icons.Rounded.ContentCopy,
                            primary = true,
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
                            text = "Test log",
                            icon = Icons.Rounded.BugReport,
                            compact = true,
                            onClick = {
                                NativeEngine.executeRpcMap(engineHandle, "lab.log_error", mapOf("subsystem" to "lab-ui", "message" to "Telemetry ring diagnostic probe"))
                                reloadLab()
                            },
                        )
                        GlassPillButton(
                            text = "Crash note",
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
                        text = "Performance budget",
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
                        text = "Find a widget",
                        color = theme.textPrimary,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        GlassTextField(
                            value = genUiQuery,
                            onValueChange = { genUiQuery = it },
                            labelText = "Widget ID or keywords",
                            modifier = Modifier.weight(1f),
                        )
                        GlassPillButton(
                            text = "Query",
                            icon = Icons.Rounded.Search,
                            primary = true,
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
                        text = "Download popular widgets",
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
                        text = "MCP connections",
                        color = theme.textPrimary,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    GlassFlowPillGroup(
                        options = listOf("tasks", "browser", "email").map { it to it.replaceFirstChar { letter -> letter.uppercase() } },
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
                            labelText = "Server URL (optional)",
                            modifier = Modifier.weight(1f),
                        )
                        GlassPillButton(
                            text = "Save",
                            primary = true,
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
                            text = "List tasks",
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
                            text = "Open docs",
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
                            text = "Draft email",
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
