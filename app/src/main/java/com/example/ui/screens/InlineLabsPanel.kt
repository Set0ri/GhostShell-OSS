package com.example.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.tinyavatar.TinyAvatarTelemetry
import com.example.ui.components.icons.CompanionVectorIcon
import com.example.ui.components.overlay.CompanionTheme
import com.example.ui.theme.EnergyGreen
import com.example.ui.theme.WarningOrange
import kotlinx.coroutines.launch
import kotlin.math.exp

private data class LabsEventEntry(
    val timestamp: String,
    val category: String,
    val message: String
)

@Composable
fun InlineLabsPanel(
    theme: CompanionTheme,
    showDevHud: Boolean,
    onShowDevHudChange: (Boolean) -> Unit,
    isDocked: Boolean,
    onDockedChange: (Boolean) -> Unit,
    physicsFps: Int,
    onPhysicsFpsChange: (Int) -> Unit,
    activeShellId: String,
    activeAction: String,
    onActionClicked: (String) -> Unit
) {
    val coroutineScope = rememberCoroutineScope()
    val telemetry by TinyAvatarTelemetry.liveData.collectAsState()

    var activeOptionalFeatures by remember {
        mutableStateOf(
            setOf(
                com.example.tinyavatar.OptionalFeature.STREAMING_SPEECH,
                com.example.tinyavatar.OptionalFeature.AUTONOMOUS_TOOLS,
                com.example.tinyavatar.OptionalFeature.DEV_TELEMETRY_HUD
            )
        )
    }
    var streamDemoOutput by remember { mutableStateOf<String?>(null) }
    var toolDemoOutput by remember { mutableStateOf<String?>(null) }
    var toolCycleIndex by remember { mutableIntStateOf(0) }
    val currentPerformanceMode = remember(physicsFps) {
        com.example.tinyavatar.PerformanceMode.fromFps(physicsFps)
    }

    // Internal Homeostatic Drives & Boltzmann Action Sampler state (1:1 parity with Desktop labs.js)
    var driveEnergy by remember { mutableFloatStateOf(0.76f) }
    var driveCuriosity by remember { mutableFloatStateOf(0.68f) }
    var driveSocial by remember { mutableFloatStateOf(0.58f) }
    var driveFocus by remember { mutableFloatStateOf(0.72f) }
    var boltzmannTau by remember { mutableFloatStateOf(0.65f) }
    var logFilter by remember { mutableStateOf("All") }
    var eventLog by remember {
        mutableStateOf(
            listOf(
                LabsEventEntry("00:01", "Physics", "60Hz kinematics stratum synchronized with floor surface"),
                LabsEventEntry("00:04", "Sensory", "PermissionGate verified local-only transient frame buffer"),
                LabsEventEntry("00:09", "AI", "ConsciousnessStream homeostatic drives within nominal equilibrium"),
                LabsEventEntry("00:14", "Physics", "Boltzmann action sampler updated candidate policy weights")
            )
        )
    }

    val locomotion = listOf("Stand", "Walk", "Run", "Dash", "Creep")
    val resting = listOf("Sit", "SitAndLookUp", "SitAndLookAtMouse", "SitAndSpinHeadAction", "SitWithLegsUp", "SitWithLegsDown", "SitAndDangleLegs", "Sprawl")
    val acrobatics = listOf("GrabCeiling", "ClimbCeiling", "GrabWall", "ClimbWall", "Jumping", "Falling", "Bouncing", "Tripping")
    val interactive = listOf("Pinched", "Resisting", "FallWithIe", "WalkWithIe", "RunWithIe", "ThrowIe")

    val cardBg = if (theme == CompanionTheme.GOOGLE_LIGHT) {
        Color.White.copy(alpha = 0.92f)
    } else {
        theme.panelBg.copy(alpha = 0.94f)
    }
    val surfaceBg = if (theme == CompanionTheme.GOOGLE_LIGHT) {
        Color.Black.copy(alpha = 0.04f)
    } else {
        Color.White.copy(alpha = 0.06f)
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 6.dp, vertical = 6.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // 1. Clean Single-Word "Labs" Header + Dev HUD Pill
        item {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 4.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Labs",
                        fontSize = 22.sp,
                        fontWeight = FontWeight.Black,
                        color = theme.panelTextPrimary
                    )
                    Text(
                        text = "Internal drives, action sampling, live telemetry, behavior bench, and event stream.",
                        fontSize = 11.5.sp,
                        color = theme.panelTextSecondary
                    )
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(if (showDevHud) theme.accentColor.copy(alpha = 0.16f) else surfaceBg)
                        .clickable { onShowDevHudChange(!showDevHud) }
                        .padding(horizontal = 12.dp, vertical = 7.dp)
                ) {
                    Text("Dev HUD", color = theme.panelTextPrimary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    Box(
                        modifier = Modifier
                            .size(7.dp)
                            .clip(CircleShape)
                            .background(if (showDevHud) EnergyGreen else Color.Gray)
                    )
                }
            }
        }

        // 2. Internal Homeostatic Drives (Pure Single-Column)
        item {
            LabsGlassCard(title = "Internal Homeostatic Drives", cardBg = cardBg, theme = theme) {
                LabsDriveSlider("Energy", driveEnergy, theme, surfaceBg) { driveEnergy = it }
                LabsDriveSlider("Curiosity", driveCuriosity, theme, surfaceBg) { driveCuriosity = it }
                LabsDriveSlider("Social Bond", driveSocial, theme, surfaceBg) { driveSocial = it }
                LabsDriveSlider("Focus Respect", driveFocus, theme, surfaceBg) { driveFocus = it }
            }
        }

        // 3. Boltzmann Action Sampler (Pure Single-Column)
        item {
            val utilities = remember(driveEnergy, driveCuriosity, driveSocial, driveFocus) {
                listOf(
                    "Walk & Patrol" to (0.55f * driveEnergy + 0.45f * driveCuriosity),
                    "Lounge & Rest" to ((1f - driveEnergy) * 0.7f + driveFocus * 0.3f),
                    "Wall Climb" to (0.6f * driveEnergy + 0.4f * driveCuriosity - 0.15f),
                    "Observe & Whisper" to (0.6f * driveSocial + 0.4f * (1f - driveFocus))
                )
            }
            val probs = remember(utilities, boltzmannTau) {
                val tau = boltzmannTau.coerceAtLeast(0.12f)
                val exps = utilities.map { exp((it.second / tau).toDouble()).toFloat() }
                val sum = exps.sum().coerceAtLeast(0.0001f)
                utilities.mapIndexed { idx, pair -> pair.first to (exps[idx] / sum) }
            }

            LabsGlassCard(title = "Boltzmann Action Sampler", cardBg = cardBg, theme = theme) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("Sampling Temperature (τ)", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = theme.panelTextSecondary)
                    Text(String.format("%.2f", boltzmannTau), fontSize = 11.5.sp, fontWeight = FontWeight.Black, color = theme.accentColor)
                }
                Slider(
                    value = boltzmannTau,
                    onValueChange = { boltzmannTau = it },
                    valueRange = 0.15f..1.50f,
                    colors = SliderDefaults.colors(
                        thumbColor = theme.accentColor,
                        activeTrackColor = theme.accentColor,
                        inactiveTrackColor = surfaceBg
                    )
                )
                probs.forEach { (actionLabel, p) ->
                    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(actionLabel, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = theme.panelTextPrimary)
                            Text("${(p * 100).toInt()}%", fontSize = 11.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, color = theme.accentColor)
                        }
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(6.dp)
                                .clip(RoundedCornerShape(999.dp))
                                .background(surfaceBg)
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth(p.coerceIn(0.02f, 1f))
                                    .fillMaxHeight()
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(theme.accentColor)
                            )
                        }
                    }
                }
            }
        }

        // 4. Real-Time Telemetry Stack (Pure Single-Column — zero 2-column rows!)
        item {
            LabsGlassCard(title = "Real-Time Engine Telemetry", cardBg = cardBg, theme = theme) {
                TelemetryStatCard(
                    title = "Coordinates",
                    value = "X: ${telemetry.x} | Y: ${telemetry.y}",
                    accentColor = theme.accentColor,
                    theme = theme,
                    iconName = "deploy",
                    modifier = Modifier.fillMaxWidth()
                )
                TelemetryStatCard(
                    title = "Contact Surface",
                    value = telemetry.contactSurface,
                    accentColor = EnergyGreen,
                    theme = theme,
                    iconName = "cpu",
                    modifier = Modifier.fillMaxWidth()
                )
                TelemetryStatCard(
                    title = "Active Behavior",
                    value = telemetry.activeBehavior,
                    accentColor = WarningOrange,
                    theme = theme,
                    iconName = "testing",
                    modifier = Modifier.fillMaxWidth()
                )
                TelemetryStatCard(
                    title = "Physics Loop",
                    value = "${telemetry.physicsFps} Hz",
                    accentColor = theme.accentColor,
                    theme = theme,
                    iconName = "fps",
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        // 5. Sensory Modalities, Governor & World AI Director (Single-Column)
        item {
            GhostShell10SensoryAndWorldSection(
                theme = theme,
                activeShellId = activeShellId,
                physicsFps = physicsFps,
                cardBg = cardBg
            )
        }

        // 6. XML Behavior Test Bench
        item {
            LabsGlassCard(title = "Behavior Action Test Bench", cardBg = cardBg, theme = theme) {
                ActionCategoryRow(
                    title = "Locomotion",
                    actions = locomotion,
                    activeAction = activeAction,
                    onActionClicked = { act ->
                        eventLog = listOf(LabsEventEntry("LIVE", "Physics", "Forced behavior action: $act")) + eventLog.take(19)
                        onActionClicked(act)
                    },
                    theme = theme
                )
                ActionCategoryRow(
                    title = "Rest & Lounging",
                    actions = resting,
                    activeAction = activeAction,
                    onActionClicked = { act ->
                        eventLog = listOf(LabsEventEntry("LIVE", "Physics", "Forced lounge action: $act")) + eventLog.take(19)
                        onActionClicked(act)
                    },
                    theme = theme
                )
                ActionCategoryRow(
                    title = "Acrobatics & Climbs",
                    actions = acrobatics,
                    activeAction = activeAction,
                    onActionClicked = { act ->
                        eventLog = listOf(LabsEventEntry("LIVE", "Physics", "Forced climb/acrobatic action: $act")) + eventLog.take(19)
                        onActionClicked(act)
                    },
                    theme = theme
                )
                ActionCategoryRow(
                    title = "Items & Interactions",
                    actions = interactive,
                    activeAction = activeAction,
                    onActionClicked = { act ->
                        eventLog = listOf(LabsEventEntry("LIVE", "Physics", "Forced interactive action: $act")) + eventLog.take(19)
                        onActionClicked(act)
                    },
                    theme = theme
                )
            }
        }

        // 7. Streaming & Tool Harness Bench
        item {
            FeatureLabDemoPanel(
                theme = theme,
                activeMode = currentPerformanceMode,
                onModeChange = { newMode -> onPhysicsFpsChange(newMode.targetFps) },
                activeFeatures = activeOptionalFeatures,
                onToggleFeature = { feat ->
                    activeOptionalFeatures = if (activeOptionalFeatures.contains(feat)) {
                        activeOptionalFeatures - feat
                    } else {
                        activeOptionalFeatures + feat
                    }
                },
                onSimulateStream = {
                    coroutineScope.launch {
                        streamDemoOutput = "Streaming tokens from Gemini..."
                        eventLog = listOf(LabsEventEntry("LIVE", "AI", "Initiated Gemini streaming token bench")) + eventLog.take(19)
                        val brain = com.example.network.GeminiBrain()
                        brain.streamTalkToAvatar(
                            userMessage = "Show me your spirit!",
                            companionLevel = 5,
                            friendshipTier = "Captain",
                            strength = 10,
                            wisdom = 10,
                            charisma = 10,
                            historicConversation = emptyList(),
                            performanceMode = currentPerformanceMode
                        ).collect { chunk ->
                            streamDemoOutput = chunk
                        }
                    }
                },
                onSimulateToolCall = {
                    val brain = com.example.network.GeminiBrain()
                    val testCases = listOf(
                        Pair("change_pose", "Jumping"),
                        Pair("say_dialogue", "Ahoy Captain! ✨"),
                        Pair("recenter", "center"),
                        Pair("change_pose", "action=SitAndDangleLegs&msg=Taking a breather")
                    )
                    val (tool, param) = testCases[toolCycleIndex % testCases.size]
                    toolCycleIndex++
                    val res = brain.executeAutonomousTool(tool, param, currentPerformanceMode)
                    val statusTag = if (res.isSuccess) "PASSED" else "GATED"
                    toolDemoOutput = "[$statusTag in ${res.latencyMs}ms] ${res.toolName} ➔ ${res.telemetryNotice}"
                    eventLog = listOf(LabsEventEntry("LIVE", "AI", "Tool call ${res.toolName}: $statusTag")) + eventLog.take(19)
                },
                streamOutput = streamDemoOutput,
                toolOutput = toolDemoOutput
            )
        }

        // 8. Inline Live Event & Consciousness Log (Zero nested scrollbar — expands cleanly inside page!)
        item {
            val visibleEvents = remember(eventLog, logFilter) {
                if (logFilter == "All") eventLog else eventLog.filter { it.category == logFilter }
            }
            LabsGlassCard(title = "Live Event & Consciousness Log", cardBg = cardBg, theme = theme) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        modifier = Modifier.horizontalScroll(rememberScrollState())
                    ) {
                        listOf("All", "Physics", "Sensory", "AI").forEach { f ->
                            val isSel = logFilter == f
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(if (isSel) theme.accentColor else surfaceBg)
                                    .clickable { logFilter = f }
                                    .padding(horizontal = 11.dp, vertical = 5.dp)
                            ) {
                                Text(
                                    text = f,
                                    fontSize = 10.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (isSel) Color.White else theme.panelTextPrimary
                                )
                            }
                        }
                    }

                    Text(
                        text = "Clear",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = theme.accentColor,
                        modifier = Modifier.clickable { eventLog = emptyList() }
                    )
                }

                if (visibleEvents.isEmpty()) {
                    Text(
                        text = "No events recorded for this filter.",
                        fontSize = 11.5.sp,
                        color = theme.panelTextSecondary
                    )
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        visibleEvents.forEach { ev ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(surfaceBg)
                                    .padding(horizontal = 10.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Text(
                                    text = ev.timestamp,
                                    fontSize = 9.5.sp,
                                    fontFamily = FontFamily.Monospace,
                                    color = theme.panelTextSecondary
                                )
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(6.dp))
                                        .background(theme.accentColor.copy(alpha = 0.14f))
                                        .padding(horizontal = 6.dp, vertical = 2.dp)
                                ) {
                                    Text(
                                        text = ev.category,
                                        fontSize = 9.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = theme.accentColor
                                    )
                                }
                                Text(
                                    text = ev.message,
                                    fontSize = 11.sp,
                                    color = theme.panelTextPrimary,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun LabsDriveSlider(
    label: String,
    value: Float,
    theme: CompanionTheme,
    trackBg: Color,
    onChange: (Float) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(label, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = theme.panelTextPrimary)
            Text("${(value * 100).toInt()}%", fontSize = 11.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, color = theme.accentColor)
        }
        Slider(
            value = value,
            onValueChange = onChange,
            valueRange = 0f..1f,
            colors = SliderDefaults.colors(
                thumbColor = theme.accentColor,
                activeTrackColor = theme.accentColor,
                inactiveTrackColor = trackBg
            )
        )
    }
}

@Composable
private fun LabsGlassCard(
    title: String,
    cardBg: Color,
    theme: CompanionTheme,
    content: @Composable ColumnScope.() -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .shadow(elevation = 3.dp, shape = RoundedCornerShape(20.dp), ambientColor = Color.Black.copy(alpha = 0.04f))
            .clip(RoundedCornerShape(20.dp))
            .background(cardBg)
            .padding(horizontal = 16.dp, vertical = 15.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Text(
            text = title,
            fontSize = 14.sp,
            fontWeight = FontWeight.Black,
            color = theme.panelTextPrimary
        )
        content()
    }
}

@Composable
private fun GhostShell10SensoryAndWorldSection(
    theme: CompanionTheme,
    activeShellId: String,
    physicsFps: Int,
    cardBg: Color
) {
    var refreshTick by remember { mutableIntStateOf(0) }
    var expandedModalityId by remember { mutableStateOf<String?>(null) }

    val hub = com.example.tinyavatar.GhostShellEngineHub
    val privacyPaused = remember(refreshTick) { hub.permissionGate.privacyShieldPaused }
    val modalities = remember(refreshTick, physicsFps) { hub.sensoryRegistry.listModalities() }
    val consciousness = remember(activeShellId, refreshTick) {
        hub.getOrCreateConsciousness(activeShellId).getSnapshot()
    }
    val worldSnap = remember(refreshTick) { hub.worldAiDirector.getSnapshot() }
    val surfaceBg = if (theme == CompanionTheme.GOOGLE_LIGHT) Color.Black.copy(alpha = 0.04f) else Color.White.copy(alpha = 0.06f)

    LabsGlassCard(title = "Sensory Stratum & World Director", cardBg = cardBg, theme = theme) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Global Privacy Shutter",
                fontSize = 11.5.sp,
                fontWeight = FontWeight.Bold,
                color = theme.panelTextSecondary
            )
            val shutterBg = if (privacyPaused) WarningOrange.copy(alpha = 0.20f) else EnergyGreen.copy(alpha = 0.16f)
            val shutterColor = if (privacyPaused) WarningOrange else EnergyGreen
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .background(shutterBg)
                    .clickable {
                        hub.permissionGate.setPrivacyShield(!privacyPaused)
                        refreshTick++
                    }
                    .padding(horizontal = 10.dp, vertical = 4.dp)
            ) {
                Text(
                    text = if (privacyPaused) "PAUSED" else "LIVE",
                    fontSize = 9.5.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = shutterColor
                )
            }
        }

        modalities.forEach { mod ->
            val isExpanded = expandedModalityId == mod.id
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(surfaceBg)
                    .clickable { expandedModalityId = if (isExpanded) null else mod.id }
                    .padding(horizontal = 12.dp, vertical = 9.dp),
                verticalArrangement = Arrangement.spacedBy(5.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        CompanionVectorIcon(
                            name = mod.iconName,
                            color = if (mod.enabled) theme.accentColor else theme.panelTextSecondary,
                            size = 15.dp
                        )
                        Column {
                            Text(
                                text = mod.displayName,
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = theme.panelTextPrimary
                            )
                            Text(
                                text = "${mod.qualityLevel.name} · P${mod.priority}",
                                fontSize = 9.5.sp,
                                fontFamily = FontFamily.Monospace,
                                color = theme.panelTextSecondary
                            )
                        }
                    }

                    val toggleBg = if (mod.enabled) EnergyGreen.copy(alpha = 0.18f) else theme.panelTextPrimary.copy(alpha = 0.06f)
                    val toggleText = if (mod.enabled) EnergyGreen else theme.panelTextSecondary
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(toggleBg)
                            .clickable {
                                hub.sensoryRegistry.setModalityEnabled(mod.id, !mod.enabled)
                                refreshTick++
                            }
                            .padding(horizontal = 10.dp, vertical = 4.dp)
                    ) {
                        Text(
                            text = if (mod.enabled) "ON" else "OFF",
                            fontSize = 9.5.sp,
                            fontWeight = FontWeight.Black,
                            color = toggleText
                        )
                    }
                }
                if (isExpanded) {
                    Text(
                        text = "${mod.shortHint} · Est +${mod.estFrameMs}ms / +${mod.estCpuPct}% CPU",
                        fontSize = 9.5.sp,
                        color = theme.panelTextSecondary
                    )
                }
            }
        }

        // Single-column summary cards (zero 2-column rows)
        TelemetryStatCard(
            title = "Heartbeat Strata",
            value = "${physicsFps}Hz · 4Hz · 1Hz · 0.2Hz",
            accentColor = theme.accentColor,
            theme = theme,
            iconName = "fps",
            modifier = Modifier.fillMaxWidth()
        )
        TelemetryStatCard(
            title = "Consciousness Stream",
            value = "${consciousness.moodDescriptor} · Energy ${(consciousness.drives.energy * 100).toInt()}%",
            accentColor = EnergyGreen,
            theme = theme,
            iconName = "sparkle",
            modifier = Modifier.fillMaxWidth()
        )
        TelemetryStatCard(
            title = "World AI Director",
            value = "${worldSnap.phase.name} · Flow ${(worldSnap.flowStateScore * 100).toInt()}% · Excitement ${(worldSnap.excitement * 100).toInt()}%",
            accentColor = WarningOrange,
            theme = theme,
            iconName = "telemetry",
            modifier = Modifier.fillMaxWidth()
        )
    }
}
