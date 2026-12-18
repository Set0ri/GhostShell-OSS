package com.example.ui.screens

import android.content.Context
import androidx.activity.compose.BackHandler
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.CompanionProfile
import com.example.data.CompanionRepository
import com.example.ui.components.CompanionShell
import com.example.ui.components.CompanionShellRegistry
import com.example.ui.components.ShellType
import com.example.ui.components.icons.CompanionVectorIcon
import com.example.ui.components.overlay.CompanionTheme
import kotlin.math.sin

/**
 * 4 Canonical View Angles for Base Candidate Shell Designer (Milestone 2 R2).
 * Fulfills Feature F7.2 ('VIEW_3_4_PERSPECTIVE', 'VIEW_FRONT', 'VIEW_SIDE', 'VIEW_BACK').
 */
enum class CanonicalViewAngle(
    val id: String,
    val label: String,
    val testKey: String,
    val description: String
) {
    VIEW_3_4_PERSPECTIVE(
        id = "perspective",
        label = "3/4 Hero",
        testKey = "VIEW_3_4_PERSPECTIVE",
        description = "Canonical hero viewpoint highlighting 3D volume, asymmetric accessories, and dynamic depth."
    ),
    VIEW_FRONT(
        id = "front",
        label = "Front View",
        testKey = "VIEW_FRONT",
        description = "Bilateral symmetry anchor, centered visor/optics, chest insignia, and balanced stance."
    ),
    VIEW_SIDE(
        id = "side",
        label = "Side Profile",
        testKey = "VIEW_SIDE",
        description = "Profile silhouette, helm brow projection, spine posture curvature, and weapon/cape depth."
    ),
    VIEW_BACK(
        id = "back",
        label = "Rear View",
        testKey = "VIEW_BACK",
        description = "Rear hairstyle flow, wing/booster rig attachment, and rear aura exhaust venting."
    );

    companion object {
        fun fromId(raw: String?): CanonicalViewAngle {
            if (raw.isNullOrBlank()) return VIEW_3_4_PERSPECTIVE
            val norm = raw.trim()
            return entries.firstOrNull {
                it.id.equals(norm, ignoreCase = true) ||
                it.testKey.equals(norm, ignoreCase = true) ||
                it.name.equals(norm, ignoreCase = true)
            } ?: VIEW_3_4_PERSPECTIVE
        }
    }
}

/**
 * Strongly typed Custom Shell Candidate representation.
 * Fulfills Feature F7.1 (Contract requires name, archetype, colors, accessory, finish).
 */
data class CustomShellCandidate(
    val name: String = "Nova",
    val archetype: String = "CYBER_SHINOBI",
    val colors: List<String> = listOf("#38BDF8", "#818CF8"),
    val primaryColor: Color = Color(0xFF38BDF8),
    val accentColor: Color = Color(0xFF818CF8),
    val auraColor: Color = Color(0xFF2DD4BF),
    val accessory: String = "holo_visor",
    val finish: String = "SATIN_DAMASCUS",
    val hairStyle: String = "spiky_cyber",
    val outfit: String = "stealth_nanoweave",
    val scale: Float = 1.0f,
    val hue: Float = 195f,
    val views: Map<String, String> = mapOf(
        "perspective" to "procedural://perspective",
        "front" to "procedural://front",
        "side" to "procedural://side",
        "back" to "procedural://back"
    ),
    val isGreenlit: Boolean = false
)

/**
 * Formal Studio Lifecycle State Machine.
 * Transitions: DRAFTING -> VALIDATING -> REVIEW_READY -> GREENLIT -> ACTIONS_GENERATED -> REGISTERED.
 */
enum class StudioLifecycleState {
    DRAFTING,
    VALIDATING,
    REVIEW_READY,
    GREENLIT,
    ACTIONS_GENERATED,
    REGISTERED
}

/**
 * Custom Shell Build Studio Composable for Android Jetpack Compose.
 * Strictly adheres to the Zero Borders Policy (0 .border() modifier calls),
 * elevated liquid-glass translucent paper surfaces, and dual bespoke materiality.
 */
@Composable
fun CustomShellBuildStudioPanel(
    theme: CompanionTheme,
    profile: CompanionProfile,
    repository: CompanionRepository,
    onClose: () -> Unit,
    onShellRegistered: (CompanionShell) -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    BackHandler { onClose() }

    var studioState by remember { mutableStateOf(StudioLifecycleState.DRAFTING) }
    var activeViewAngle by remember { mutableStateOf(CanonicalViewAngle.VIEW_3_4_PERSPECTIVE) }
    var validationErrorMessage by remember { mutableStateOf<String?>(null) }
    var isTurntableSpinning by remember { mutableStateOf(false) }

    // Candidate State with default parameters
    var candidateName by remember { mutableStateOf("Nova") }
    var selectedArchetype by remember { mutableStateOf("CYBER_SHINOBI") }
    var candidateHue by remember { mutableFloatStateOf(195f) }
    var candidateScale by remember { mutableFloatStateOf(1.0f) }
    var selectedAccessory by remember { mutableStateOf("holo_visor") }
    var selectedFinish by remember { mutableStateOf("SATIN_DAMASCUS") }
    var selectedAuraHex by remember { mutableStateOf("#2DD4BF") }

    // Derive reactive primary & accent colors from Hue
    val candidatePrimaryColor = remember(candidateHue) {
        Color.hsv(candidateHue.coerceIn(0f, 360f), 0.75f, 0.95f)
    }
    val candidateAccentColor = remember(candidateHue) {
        Color.hsv((candidateHue + 40f).mod(360f), 0.65f, 0.98f)
    }
    val candidateAuraColor = remember(selectedAuraHex) {
        try {
            Color(android.graphics.Color.parseColor(selectedAuraHex))
        } catch (_: Exception) {
            Color(0xFF2DD4BF)
        }
    }

    // Assemble current candidate
    val currentCandidate = remember(
        candidateName, selectedArchetype, candidateHue, candidateScale,
        selectedAccessory, selectedFinish, selectedAuraHex, studioState
    ) {
        CustomShellCandidate(
            name = candidateName,
            archetype = selectedArchetype,
            colors = listOf(
                String.format("#%06X", (0xFFFFFF and candidatePrimaryColor.hashCode())),
                String.format("#%06X", (0xFFFFFF and candidateAccentColor.hashCode()))
            ),
            primaryColor = candidatePrimaryColor,
            accentColor = candidateAccentColor,
            auraColor = candidateAuraColor,
            accessory = selectedAccessory,
            finish = selectedFinish,
            scale = candidateScale,
            hue = candidateHue,
            views = mapOf(
                "perspective" to "procedural://perspective",
                "front" to "procedural://front",
                "side" to "procedural://side",
                "back" to "procedural://back"
            ),
            isGreenlit = studioState == StudioLifecycleState.GREENLIT ||
                         studioState == StudioLifecycleState.ACTIONS_GENERATED ||
                         studioState == StudioLifecycleState.REGISTERED
        )
    }

    // Turntable animation ticks
    var ticks by remember { mutableIntStateOf(0) }
    LaunchedEffect(Unit) {
        while (true) {
            kotlinx.coroutines.delay(42L)
            ticks++
        }
    }

    fun validateCandidate(): Boolean {
        val trimmed = candidateName.trim()
        if (trimmed.length < 2) {
            validationErrorMessage = "Candidate name must be at least 2 non-whitespace characters"
            return false
        }
        if (trimmed.length > 40) {
            validationErrorMessage = "Candidate name cannot exceed 40 characters"
            return false
        }
        validationErrorMessage = null
        return true
    }

    val containerBg = when (theme) {
        CompanionTheme.GOOGLE_LIGHT -> Color.White.copy(alpha = 0.92f)
        CompanionTheme.GOOGLE_DARK -> Color(0xFF0F172A).copy(alpha = 0.94f)
        CompanionTheme.NEON_COSMOS -> Color(0xFF0B1020).copy(alpha = 0.94f)
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .shadow(
                elevation = 8.dp,
                shape = RoundedCornerShape(22.dp),
                ambientColor = Color.Black.copy(alpha = 0.08f)
            )
            .clip(RoundedCornerShape(22.dp))
            .background(containerBg)
    ) {
        // Satin Damascus surface overlay
        SatinDamascusSurfaceOverlay(theme = theme)

        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(14.dp)
        ) {
            // Header Row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(32.dp)
                            .clip(CircleShape)
                            .background(theme.accentColor.copy(alpha = 0.18f)),
                        contentAlignment = Alignment.Center
                    ) {
                        CompanionVectorIcon(
                            name = "zap",
                            color = theme.accentColor,
                            size = 16.dp
                        )
                    }
                    Column {
                        Text(
                            text = "Custom Shell Build Studio",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Black,
                            color = theme.panelTextPrimary
                        )
                        Text(
                            text = when (studioState) {
                                StudioLifecycleState.DRAFTING -> "Step 1: 4-View Base Candidate Designer"
                                StudioLifecycleState.REVIEW_READY -> "Step 2: Turnaround Review & Validation Gate"
                                StudioLifecycleState.GREENLIT -> "Step 3: Action Animation Synthesis Unlocked"
                                else -> "Custom Shell Builder"
                            },
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.Medium,
                            color = theme.panelTextSecondary
                        )
                    }
                }

                // Close Button (Zero borders)
                Box(
                    modifier = Modifier
                        .size(32.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(
                            if (theme == CompanionTheme.GOOGLE_LIGHT) Color(0xFFE2E8F0)
                            else Color(0xFF1E293B)
                        )
                        .clickable { onClose() },
                    contentAlignment = Alignment.Center
                ) {
                    CompanionVectorIcon(
                        name = "close",
                        color = theme.panelTextSecondary,
                        size = 14.dp
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Main Content Area
            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                if (validationErrorMessage != null) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xFFEF4444).copy(alpha = 0.15f))
                            .padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        CompanionVectorIcon(name = "zap", color = Color(0xFFEF4444), size = 14.dp)
                        Text(
                            text = validationErrorMessage ?: "",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = Color(0xFFEF4444)
                        )
                    }
                }

                when (studioState) {
                    StudioLifecycleState.DRAFTING -> {
                        StudioDraftingDeck(
                            candidate = currentCandidate,
                            activeViewAngle = activeViewAngle,
                            onSelectViewAngle = { activeViewAngle = it },
                            ticks = ticks,
                            isTurntableSpinning = isTurntableSpinning,
                            onToggleTurntable = { isTurntableSpinning = !isTurntableSpinning },
                            theme = theme,
                            onNameChange = { candidateName = it },
                            onArchetypeChange = { selectedArchetype = it },
                            onHueChange = { candidateHue = it },
                            onScaleChange = { candidateScale = it },
                            onAccessoryChange = { selectedAccessory = it },
                            onFinishChange = { selectedFinish = it },
                            onAuraHexChange = { selectedAuraHex = it },
                            onProceedToReview = {
                                if (validateCandidate()) {
                                    studioState = StudioLifecycleState.REVIEW_READY
                                }
                            }
                        )
                    }

                    StudioLifecycleState.REVIEW_READY,
                    StudioLifecycleState.GREENLIT -> {
                        StudioReviewTurnaroundDeck(
                            candidate = currentCandidate,
                            ticks = ticks,
                            theme = theme,
                            isGreenlit = studioState == StudioLifecycleState.GREENLIT,
                            onRevise = {
                                studioState = StudioLifecycleState.DRAFTING
                            },
                            onGreenlight = {
                                studioState = StudioLifecycleState.GREENLIT
                            },
                            onRegister = {
                                val timestamp = System.currentTimeMillis()
                                val shellId = "custom_${timestamp}_shimeji"
                                val newShell = CompanionShell(
                                    id = shellId,
                                    name = currentCandidate.name,
                                    description = "Custom companion shell forged in the Build Studio. Archetype: ${currentCandidate.archetype}.",
                                    type = ShellType.CUSTOM_HOLO,
                                    bannerColor = currentCandidate.primaryColor,
                                    accentColor = currentCandidate.accentColor,
                                    isFree = true,
                                    deployCount = "1",
                                    customHoloStyle = currentCandidate.archetype
                                )
                                CompanionShellRegistry.register(newShell)

                                val cardRecord = CharacterCardRecord(
                                    shellId = shellId,
                                    displayName = currentCandidate.name,
                                    archetype = currentCandidate.archetype.lowercase(),
                                    relationship = CharacterCardPrefsStore.getUserRelationship(context),
                                    personality = "Custom synthetic companion endowed with ${currentCandidate.archetype} neural persona.",
                                    backgroundLore = "Forged in the GhostShell 2.0 Custom Shell Build Studio.",
                                    greetingLine = "Neural connection established. Ready for deployment!",
                                    isCustom = true
                                )
                                CharacterCardPrefsStore.saveCard(context, cardRecord)

                                studioState = StudioLifecycleState.REGISTERED
                                onShellRegistered(newShell)
                            }
                        )
                    }

                    StudioLifecycleState.REGISTERED -> {
                        StudioRegistrationSuccessCard(
                            candidate = currentCandidate,
                            theme = theme,
                            onDismiss = onClose
                        )
                    }

                    else -> {}
                }
            }
        }
    }
}

/**
 * Alias Composable for GhostShellBuildStudioContract.
 */
@Composable
fun GhostShellBuildStudio(
    theme: CompanionTheme,
    profile: CompanionProfile,
    repository: CompanionRepository,
    onClose: () -> Unit,
    onShellRegistered: (CompanionShell) -> Unit,
    modifier: Modifier = Modifier
) {
    CustomShellBuildStudioPanel(
        theme = theme,
        profile = profile,
        repository = repository,
        onClose = onClose,
        onShellRegistered = onShellRegistered,
        modifier = modifier
    )
}

/**
 * Interactive Drafting Deck: Active Viewport Canvas + 4-View Switcher Tabs + Parametric Sliders.
 */
@Composable
fun StudioDraftingDeck(
    candidate: CustomShellCandidate,
    activeViewAngle: CanonicalViewAngle,
    onSelectViewAngle: (CanonicalViewAngle) -> Unit,
    ticks: Int,
    isTurntableSpinning: Boolean,
    onToggleTurntable: () -> Unit,
    theme: CompanionTheme,
    onNameChange: (String) -> Unit,
    onArchetypeChange: (String) -> Unit,
    onHueChange: (Float) -> Unit,
    onScaleChange: (Float) -> Unit,
    onAccessoryChange: (String) -> Unit,
    onFinishChange: (String) -> Unit,
    onAuraHexChange: (String) -> Unit,
    onProceedToReview: () -> Unit
) {
    val stageBg = if (theme == CompanionTheme.GOOGLE_LIGHT) Color(0xFFF1F5F9) else Color(0xFF070B14)

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(210.dp)
            .shadow(elevation = 4.dp, shape = RoundedCornerShape(18.dp), ambientColor = Color.Black.copy(alpha = 0.06f))
            .clip(RoundedCornerShape(18.dp))
            .background(stageBg)
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val center = Offset(size.width * 0.5f, size.height * 0.52f)
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        candidate.auraColor.copy(alpha = 0.28f),
                        candidate.auraColor.copy(alpha = 0.08f),
                        Color.Transparent
                    ),
                    center = center,
                    radius = size.width * 0.42f
                ),
                radius = size.width * 0.42f,
                center = center
            )
        }

        Canvas(
            modifier = Modifier
                .size(170.dp)
                .align(Alignment.Center)
        ) {
            val effAngle = if (isTurntableSpinning) {
                val cycle = (ticks / 30) % 4
                CanonicalViewAngle.entries[cycle]
            } else {
                activeViewAngle
            }
            drawCanonicalCandidateView(
                viewAngle = effAngle,
                candidate = candidate,
                ticks = ticks,
                theme = theme
            )
        }

        Row(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(bottom = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .background(Color.Black.copy(alpha = 0.45f))
                    .clickable { onToggleTurntable() }
                    .padding(horizontal = 9.dp, vertical = 4.dp)
            ) {
                Text(
                    text = if (isTurntableSpinning) "↻ Turntable: ON" else "↻ Turntable: OFF",
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    color = if (isTurntableSpinning) candidate.auraColor else Color.White
                )
            }
        }
    }

    // 4 Canonical View Switcher Tabs (F7.2 mapping)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        CanonicalViewAngle.entries.forEach { angle ->
            val isSelected = activeViewAngle == angle
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(12.dp))
                    .background(
                        if (isSelected) theme.accentColor.copy(alpha = 0.22f)
                        else if (theme == CompanionTheme.GOOGLE_LIGHT) Color(0xFFE2E8F0)
                        else Color(0xFF1E293B)
                    )
                    .clickable { onSelectViewAngle(angle) }
                    .padding(horizontal = 12.dp, vertical = 7.dp)
            ) {
                Text(
                    text = angle.label,
                    fontSize = 11.5.sp,
                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                    color = if (isSelected) theme.accentColor else theme.panelTextSecondary
                )
            }
        }
    }

    // Parametric Customization Stack
    Column(
        verticalArrangement = Arrangement.spacedBy(10.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        // Name Input
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                text = "Companion Name",
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                color = theme.panelTextSecondary
            )
            val inputBg = if (theme == CompanionTheme.GOOGLE_LIGHT) Color(0xFFE2E8F0) else Color(0xFF151D31)
            BasicTextField(
                value = candidate.name,
                onValueChange = onNameChange,
                singleLine = true,
                textStyle = TextStyle(color = theme.panelTextPrimary, fontSize = 13.sp, fontWeight = FontWeight.Bold),
                cursorBrush = SolidColor(theme.accentColor),
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(inputBg)
                    .padding(horizontal = 12.dp, vertical = 9.dp)
            )
        }

        // Archetype Selector
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                text = "Chassis Archetype",
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                color = theme.panelTextSecondary
            )
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                listOf("CYBER_SHINOBI", "NEO_CHIBI", "MECHA_TITAN", "ARCANE_FAMILIAR", "KAWAII_SPIRIT").forEach { arch ->
                    val isSel = candidate.archetype == arch
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(
                                if (isSel) theme.accentColor.copy(alpha = 0.20f)
                                else if (theme == CompanionTheme.GOOGLE_LIGHT) Color(0xFFE8EEF7)
                                else Color(0xFF1A2338)
                            )
                            .clickable { onArchetypeChange(arch) }
                            .padding(horizontal = 10.dp, vertical = 5.dp)
                    ) {
                        Text(
                            text = arch.replace("_", " "),
                            fontSize = 10.5.sp,
                            fontWeight = if (isSel) FontWeight.Bold else FontWeight.Medium,
                            color = if (isSel) theme.accentColor else theme.panelTextSecondary
                        )
                    }
                }
            }
        }

        // Primary Hue Slider (0 .. 360, F7.3)
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text("Core Matrix Hue", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = theme.panelTextSecondary)
                Text("${candidate.hue.toInt()}°", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = theme.accentColor)
            }
            Slider(
                value = candidate.hue,
                onValueChange = onHueChange,
                valueRange = 0f..360f,
                colors = SliderDefaults.colors(
                    thumbColor = candidate.primaryColor,
                    activeTrackColor = candidate.primaryColor,
                    inactiveTrackColor = Color.Gray.copy(alpha = 0.25f)
                ),
                modifier = Modifier.fillMaxWidth().height(26.dp)
            )
        }

        // Body Scale Slider (0.5 .. 1.5, F7.3)
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text("Chassis Scale", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = theme.panelTextSecondary)
                Text(String.format("%.2fx", candidate.scale), fontSize = 11.sp, fontWeight = FontWeight.Bold, color = theme.accentColor)
            }
            Slider(
                value = candidate.scale,
                onValueChange = onScaleChange,
                valueRange = 0.5f..1.5f,
                colors = SliderDefaults.colors(
                    thumbColor = theme.accentColor,
                    activeTrackColor = theme.accentColor,
                    inactiveTrackColor = Color.Gray.copy(alpha = 0.25f)
                ),
                modifier = Modifier.fillMaxWidth().height(26.dp)
            )
        }

        // Material Finish Selector
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                text = "Bespoke Material Finish",
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                color = theme.panelTextSecondary
            )
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                listOf(
                    "SATIN_DAMASCUS" to "#4 Damascus",
                    "THERMOPTIC_TWILL" to "#1 Twill",
                    "BLOWN_GLASS" to "Blown Glass",
                    "OBSIDIAN_MATTE" to "Obsidian"
                ).forEach { (finKey, finLabel) ->
                    val isSel = candidate.finish == finKey
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(
                                if (isSel) theme.accentColor.copy(alpha = 0.20f)
                                else if (theme == CompanionTheme.GOOGLE_LIGHT) Color(0xFFE8EEF7)
                                else Color(0xFF1A2338)
                            )
                            .clickable { onFinishChange(finKey) }
                            .padding(horizontal = 10.dp, vertical = 5.dp)
                    ) {
                        Text(
                            text = finLabel,
                            fontSize = 10.5.sp,
                            fontWeight = if (isSel) FontWeight.Bold else FontWeight.Medium,
                            color = if (isSel) theme.accentColor else theme.panelTextSecondary
                        )
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(6.dp))

        // CTA Button (Zero Borders)
        Button(
            onClick = onProceedToReview,
            modifier = Modifier
                .fillMaxWidth()
                .height(44.dp),
            colors = ButtonDefaults.buttonColors(containerColor = theme.accentColor),
            shape = RoundedCornerShape(14.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                CompanionVectorIcon(name = "check", color = Color.White, size = 16.dp)
                Text(
                    text = "Review & Greenlight 4 Canonical Views",
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
            }
        }
    }
}

/**
 * 4-View Turnaround Gallery Review Deck displaying all 4 canonical views simultaneously in a 2x2 grid.
 */
@Composable
fun StudioReviewTurnaroundDeck(
    candidate: CustomShellCandidate,
    ticks: Int,
    theme: CompanionTheme,
    isGreenlit: Boolean,
    onRevise: () -> Unit,
    onGreenlight: () -> Unit,
    onRegister: () -> Unit
) {
    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Diagnostic Status Banner
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(
                    if (isGreenlit) Color(0xFF10B981).copy(alpha = 0.16f)
                    else theme.accentColor.copy(alpha = 0.14f)
                )
                .padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                CompanionVectorIcon(
                    name = if (isGreenlit) "check_circle" else "vision",
                    color = if (isGreenlit) Color(0xFF10B981) else theme.accentColor,
                    size = 16.dp
                )
                Text(
                    text = if (isGreenlit) "Candidate GREENLIT — Action Generation Unlocked"
                           else "Diagnostic Verification Passed: Review Turnaround",
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = if (isGreenlit) Color(0xFF10B981) else theme.panelTextPrimary
                )
            }

            Text(
                text = "4 / 4 Views OK",
                fontSize = 10.sp,
                fontWeight = FontWeight.ExtraBold,
                color = if (isGreenlit) Color(0xFF10B981) else theme.accentColor
            )
        }

        // TurnaroundGrid (2x2 Quad Display, F9.2)
        TurnaroundGrid(candidate = candidate, ticks = ticks, theme = theme)

        // Candidate Metadata Specs Card
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(if (theme == CompanionTheme.GOOGLE_LIGHT) Color(0xFFF1F5F9) else Color(0xFF131A2D))
                .padding(10.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("Designation", fontSize = 11.sp, color = theme.panelTextSecondary)
                Text(candidate.name, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = theme.panelTextPrimary)
            }
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("Archetype", fontSize = 11.sp, color = theme.panelTextSecondary)
                Text(candidate.archetype, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = theme.accentColor)
            }
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("Material Finish", fontSize = 11.sp, color = theme.panelTextSecondary)
                Text(candidate.finish, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = theme.panelTextPrimary)
            }
        }

        // Action Buttons Row (Zero borders)
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Button(
                onClick = onRevise,
                modifier = Modifier.weight(1f).height(44.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = if (theme == CompanionTheme.GOOGLE_LIGHT) Color(0xFFCBD5E1) else Color(0xFF243048)
                ),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text(
                    text = "Revise Design",
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = theme.panelTextPrimary
                )
            }

            if (!isGreenlit) {
                Button(
                    onClick = onGreenlight,
                    modifier = Modifier.weight(1f).height(44.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF10B981)),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        CompanionVectorIcon(name = "sparkles", color = Color.White, size = 15.dp)
                        Text(
                            text = "Greenlight Candidate",
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                    }
                }
            } else {
                Button(
                    onClick = onRegister,
                    modifier = Modifier.weight(1f).height(44.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = theme.accentColor),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        CompanionVectorIcon(name = "check", color = Color.White, size = 15.dp)
                        Text(
                            text = "Register Shell",
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                    }
                }
            }
        }
    }
}

/**
 * 2x2 Quad Turnaround Gallery Grid displaying all 4 canonical views.
 */
@Composable
fun TurnaroundGrid(
    candidate: CustomShellCandidate,
    ticks: Int,
    theme: CompanionTheme,
    modifier: Modifier = Modifier
) {
    val cardBg = if (theme == CompanionTheme.GOOGLE_LIGHT) Color(0xFFF8FAFC) else Color(0xFF0D1220)

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        // Row 1: Perspective (3/4) & Front
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .height(130.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(cardBg),
                contentAlignment = Alignment.Center
            ) {
                Canvas(modifier = Modifier.size(100.dp)) {
                    drawCanonicalCandidateView(CanonicalViewAngle.VIEW_3_4_PERSPECTIVE, candidate, ticks, theme)
                }
                Text(
                    text = "3/4 Perspective",
                    fontSize = 9.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = theme.panelTextSecondary,
                    modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 4.dp)
                )
            }

            Box(
                modifier = Modifier
                    .weight(1f)
                    .height(130.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(cardBg),
                contentAlignment = Alignment.Center
            ) {
                Canvas(modifier = Modifier.size(100.dp)) {
                    drawCanonicalCandidateView(CanonicalViewAngle.VIEW_FRONT, candidate, ticks, theme)
                }
                Text(
                    text = "Front View",
                    fontSize = 9.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = theme.panelTextSecondary,
                    modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 4.dp)
                )
            }
        }

        // Row 2: Side & Back
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .height(130.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(cardBg),
                contentAlignment = Alignment.Center
            ) {
                Canvas(modifier = Modifier.size(100.dp)) {
                    drawCanonicalCandidateView(CanonicalViewAngle.VIEW_SIDE, candidate, ticks, theme)
                }
                Text(
                    text = "Side Profile",
                    fontSize = 9.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = theme.panelTextSecondary,
                    modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 4.dp)
                )
            }

            Box(
                modifier = Modifier
                    .weight(1f)
                    .height(130.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(cardBg),
                contentAlignment = Alignment.Center
            ) {
                Canvas(modifier = Modifier.size(100.dp)) {
                    drawCanonicalCandidateView(CanonicalViewAngle.VIEW_BACK, candidate, ticks, theme)
                }
                Text(
                    text = "Rear View",
                    fontSize = 9.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = theme.panelTextSecondary,
                    modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 4.dp)
                )
            }
        }
    }
}

/**
 * Registration Success Card.
 */
@Composable
fun StudioRegistrationSuccessCard(
    candidate: CustomShellCandidate,
    theme: CompanionTheme,
    onDismiss: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(if (theme == CompanionTheme.GOOGLE_LIGHT) Color(0xFFF1F5F9) else Color(0xFF0F172A))
            .padding(18.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Box(
            modifier = Modifier
                .size(44.dp)
                .clip(CircleShape)
                .background(Color(0xFF10B981).copy(alpha = 0.2f)),
            contentAlignment = Alignment.Center
        ) {
            CompanionVectorIcon(name = "check_circle", color = Color(0xFF10B981), size = 26.dp)
        }

        Text(
            text = "${candidate.name} Successfully Registered!",
            fontSize = 15.sp,
            fontWeight = FontWeight.Black,
            color = theme.panelTextPrimary
        )

        Text(
            text = "Your custom companion shell is now ready on the Wardrobe pedestal and deployable into the roaming companion swarm.",
            fontSize = 11.5.sp,
            color = theme.panelTextSecondary,
            textAlign = TextAlign.Center
        )

        Button(
            onClick = onDismiss,
            modifier = Modifier.fillMaxWidth().height(42.dp),
            colors = ButtonDefaults.buttonColors(containerColor = theme.accentColor),
            shape = RoundedCornerShape(12.dp)
        ) {
            Text("Go to Wardrobe", fontWeight = FontWeight.Bold, color = Color.White)
        }
    }
}

/**
 * Live Canvas procedural rendering of the 4 canonical views (Hero 3/4, Front, Side Profile, Rear View).
 */
fun DrawScope.drawCanonicalCandidateView(
    viewAngle: CanonicalViewAngle,
    candidate: CustomShellCandidate,
    ticks: Int,
    theme: CompanionTheme
) {
    val cx = size.width * 0.5f
    val cy = size.height * 0.52f
    val breathing = sin(ticks * 0.12f) * 2.5f
    val scale = candidate.scale.coerceIn(0.5f, 1.5f)

    when (viewAngle) {
        CanonicalViewAngle.VIEW_3_4_PERSPECTIVE -> {
            drawOval(
                color = Color.Black.copy(alpha = 0.35f),
                topLeft = Offset(cx - 24.dp.toPx() * scale, size.height - 12.dp.toPx()),
                size = Size(48.dp.toPx() * scale, 8.dp.toPx() * scale)
            )

            drawRoundRect(
                color = candidate.primaryColor,
                topLeft = Offset(cx - 16.dp.toPx() * scale, cy - 6.dp.toPx() * scale + breathing),
                size = Size(32.dp.toPx() * scale, 34.dp.toPx() * scale),
                cornerRadius = CornerRadius(10.dp.toPx() * scale, 10.dp.toPx() * scale)
            )

            drawCircle(
                color = candidate.accentColor,
                radius = 6.dp.toPx() * scale,
                center = Offset(cx - 2.dp.toPx() * scale, cy + 8.dp.toPx() * scale + breathing)
            )

            drawCircle(
                color = candidate.primaryColor,
                radius = 20.dp.toPx() * scale,
                center = Offset(cx, cy - 24.dp.toPx() * scale + breathing)
            )

            val visorPath = Path().apply {
                moveTo(cx - 15.dp.toPx() * scale, cy - 27.dp.toPx() * scale + breathing)
                lineTo(cx + 17.dp.toPx() * scale, cy - 25.dp.toPx() * scale + breathing)
                lineTo(cx + 14.dp.toPx() * scale, cy - 19.dp.toPx() * scale + breathing)
                lineTo(cx - 12.dp.toPx() * scale, cy - 21.dp.toPx() * scale + breathing)
                close()
            }
            drawPath(visorPath, color = candidate.auraColor)

            drawCircle(
                color = Color.White.copy(alpha = 0.85f),
                radius = 2.dp.toPx() * scale,
                center = Offset(cx - 4.dp.toPx() * scale, cy - 25.dp.toPx() * scale + breathing)
            )
        }

        CanonicalViewAngle.VIEW_FRONT -> {
            drawOval(
                color = Color.Black.copy(alpha = 0.35f),
                topLeft = Offset(cx - 26.dp.toPx() * scale, size.height - 12.dp.toPx()),
                size = Size(52.dp.toPx() * scale, 8.dp.toPx() * scale)
            )

            drawRoundRect(
                color = candidate.primaryColor,
                topLeft = Offset(cx - 18.dp.toPx() * scale, cy - 6.dp.toPx() * scale + breathing),
                size = Size(36.dp.toPx() * scale, 34.dp.toPx() * scale),
                cornerRadius = CornerRadius(10.dp.toPx() * scale, 10.dp.toPx() * scale)
            )

            drawCircle(
                color = candidate.accentColor,
                radius = 7.dp.toPx() * scale,
                center = Offset(cx, cy + 8.dp.toPx() * scale + breathing)
            )

            drawCircle(
                color = candidate.primaryColor,
                radius = 21.dp.toPx() * scale,
                center = Offset(cx, cy - 24.dp.toPx() * scale + breathing)
            )

            drawRoundRect(
                color = candidate.auraColor,
                topLeft = Offset(cx - 16.dp.toPx() * scale, cy - 27.dp.toPx() * scale + breathing),
                size = Size(32.dp.toPx() * scale, 7.dp.toPx() * scale),
                cornerRadius = CornerRadius(3.dp.toPx() * scale, 3.dp.toPx() * scale)
            )

            drawCircle(Color.White.copy(alpha = 0.85f), 2.dp.toPx() * scale, Offset(cx - 7.dp.toPx() * scale, cy - 24.dp.toPx() * scale + breathing))
            drawCircle(Color.White.copy(alpha = 0.85f), 2.dp.toPx() * scale, Offset(cx + 7.dp.toPx() * scale, cy - 24.dp.toPx() * scale + breathing))
        }

        CanonicalViewAngle.VIEW_SIDE -> {
            drawOval(
                color = Color.Black.copy(alpha = 0.32f),
                topLeft = Offset(cx - 18.dp.toPx() * scale, size.height - 12.dp.toPx()),
                size = Size(36.dp.toPx() * scale, 8.dp.toPx() * scale)
            )

            drawRoundRect(
                color = candidate.primaryColor,
                topLeft = Offset(cx - 12.dp.toPx() * scale, cy - 6.dp.toPx() * scale + breathing),
                size = Size(24.dp.toPx() * scale, 34.dp.toPx() * scale),
                cornerRadius = CornerRadius(8.dp.toPx() * scale, 8.dp.toPx() * scale)
            )

            drawCircle(
                color = candidate.primaryColor,
                radius = 19.dp.toPx() * scale,
                center = Offset(cx, cy - 24.dp.toPx() * scale + breathing)
            )

            val sideVisor = Path().apply {
                moveTo(cx + 2.dp.toPx() * scale, cy - 27.dp.toPx() * scale + breathing)
                lineTo(cx + 21.dp.toPx() * scale, cy - 24.dp.toPx() * scale + breathing)
                lineTo(cx + 17.dp.toPx() * scale, cy - 19.dp.toPx() * scale + breathing)
                lineTo(cx + 2.dp.toPx() * scale, cy - 21.dp.toPx() * scale + breathing)
                close()
            }
            drawPath(sideVisor, color = candidate.auraColor)

            drawLine(
                color = candidate.accentColor,
                start = Offset(cx - 11.dp.toPx() * scale, cy - 14.dp.toPx() * scale + breathing),
                end = Offset(cx - 18.dp.toPx() * scale, cy + 22.dp.toPx() * scale + breathing),
                strokeWidth = 3.dp.toPx() * scale
            )
        }

        CanonicalViewAngle.VIEW_BACK -> {
            drawOval(
                color = Color.Black.copy(alpha = 0.35f),
                topLeft = Offset(cx - 24.dp.toPx() * scale, size.height - 12.dp.toPx()),
                size = Size(48.dp.toPx() * scale, 8.dp.toPx() * scale)
            )

            drawRoundRect(
                color = candidate.primaryColor,
                topLeft = Offset(cx - 18.dp.toPx() * scale, cy - 6.dp.toPx() * scale + breathing),
                size = Size(36.dp.toPx() * scale, 34.dp.toPx() * scale),
                cornerRadius = CornerRadius(10.dp.toPx() * scale, 10.dp.toPx() * scale)
            )

            drawCircle(
                color = candidate.primaryColor,
                radius = 21.dp.toPx() * scale,
                center = Offset(cx, cy - 24.dp.toPx() * scale + breathing)
            )

            drawRoundRect(
                color = candidate.auraColor,
                topLeft = Offset(cx - 10.dp.toPx() * scale, cy - 10.dp.toPx() * scale + breathing),
                size = Size(20.dp.toPx() * scale, 6.dp.toPx() * scale),
                cornerRadius = CornerRadius(2.dp.toPx() * scale, 2.dp.toPx() * scale)
            )

            drawCircle(candidate.accentColor, 4.dp.toPx() * scale, Offset(cx - 10.dp.toPx() * scale, cy + 12.dp.toPx() * scale + breathing))
            drawCircle(candidate.accentColor, 4.dp.toPx() * scale, Offset(cx + 10.dp.toPx() * scale, cy + 12.dp.toPx() * scale + breathing))
        }
    }
}
