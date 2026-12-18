package com.example.ui.screens

import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.selected
import com.ghostnshell.mobile.PhoneControl
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.CompanionProfile
import com.example.data.CompanionRepository
import com.example.tinyavatar.CognitiveChatFrequency
import com.example.tinyavatar.DialogueBubbleStyle
import com.example.ui.components.AvatarSprite
import com.example.ui.components.AvatarState
import com.example.ui.components.CompanionShell
import com.example.ui.components.icons.CompanionVectorIcon
import com.example.ui.components.overlay.CompanionTheme
import com.example.ui.theme.EnergyGreen
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Strongly typed UI state model for the GhostShell 2.0 full-screen single-column Settings suite.
 */
data class SettingsPageUiState(
    val profile: CompanionProfile,
    val theme: CompanionTheme,
    val activeScale: Float,
    val isChillAutoMode: Boolean,
    val charNameInput: String,
    val userNameInput: String,
    val userPrioritiesInput: String,
    val isShellTelemetryEnabled: Boolean,
    val isDocked: Boolean,
    val physicsFps: Int,
    val companionMuteLevel: String,
    val companionBubbleStyle: String = "COMPACT_BADGE",
    val isTinyAvatarRunning: Boolean,
    val isLightingEnabled: Boolean = true,
    val activePanel: String
)

/**
 * Action callbacks for user interactions within the settings and configuration page.
 */
data class SettingsPageActions(
    val onScaleChange: (Float) -> Unit = {},
    val onChillAutoModeChange: (Boolean) -> Unit = {},
    val onCharNameInputChange: (String) -> Unit = {},
    val onUserNameInputChange: (String) -> Unit = {},
    val onUserPrioritiesInputChange: (String) -> Unit = {},
    val onShellTelemetryEnabledChange: (Boolean) -> Unit = {},
    val onDockedChange: (Boolean) -> Unit = {},
    val onPhysicsFpsChange: (Int) -> Unit = {},
    val onCompanionMuteLevelChange: (String) -> Unit = {},
    val onCompanionBubbleStyleChange: (String) -> Unit = {},
    val onLightingEnabledChange: (Boolean) -> Unit = {},
    val onDeployRecallToggle: () -> Unit = {},
    val onBackClicked: () -> Unit = {},
    val onTabChanged: (String) -> Unit = {},
    val onOpenShelldex: () -> Unit = { onTabChanged("SHELLDEX") }
)

@Composable
fun FullScreenGhostShellSettingsPage(
    state: SettingsPageUiState,
    actions: SettingsPageActions,
    repository: CompanionRepository,
    modifier: Modifier = Modifier
) {
    val profile = state.profile
    val theme = state.theme
    val activeScale = state.activeScale
    val onScaleChange = actions.onScaleChange
    val isChillAutoMode = state.isChillAutoMode
    val onChillAutoModeChange = actions.onChillAutoModeChange
    val isShellTelemetryEnabled = state.isShellTelemetryEnabled
    val onShellTelemetryEnabledChange = actions.onShellTelemetryEnabledChange
    val isDocked = state.isDocked
    val onDockedChange = actions.onDockedChange
    val physicsFps = state.physicsFps
    val onPhysicsFpsChange = actions.onPhysicsFpsChange
    val companionMuteLevel = state.companionMuteLevel
    val onCompanionMuteLevelChange = actions.onCompanionMuteLevelChange
    val companionBubbleStyle = state.companionBubbleStyle
    val onCompanionBubbleStyleChange = actions.onCompanionBubbleStyleChange
    val isLightingEnabled = state.isLightingEnabled
    val onLightingEnabledChange = actions.onLightingEnabledChange
    val isTinyAvatarRunning = state.isTinyAvatarRunning
    val onDeployRecallToggle = actions.onDeployRecallToggle
    val onTabChanged = actions.onTabChanged

    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()
    val scrollState = rememberLazyListState()

    var searchQuery by remember { mutableStateOf("") }
    var activeCategory by remember { mutableStateOf("All") }

    var isOverlayGrantedState by remember {
        mutableStateOf(com.example.util.PermissionUtil.canDrawOverlaysQuietly(context))
    }
    var isMicGrantedState by remember {
        mutableStateOf(
            androidx.core.content.ContextCompat.checkSelfPermission(
                context,
                android.Manifest.permission.RECORD_AUDIO
            ) == android.content.pm.PackageManager.PERMISSION_GRANTED
        )
    }

    val lifecycleOwner = androidx.lifecycle.compose.LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            if (event == androidx.lifecycle.Lifecycle.Event.ON_RESUME) {
                isOverlayGrantedState = com.example.util.PermissionUtil.canDrawOverlaysQuietly(context)
                isMicGrantedState = androidx.core.content.ContextCompat.checkSelfPermission(
                    context,
                    android.Manifest.permission.RECORD_AUDIO
                ) == android.content.pm.PackageManager.PERMISSION_GRANTED
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val micPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { isGranted -> isMicGrantedState = isGranted }

    val sharedPrefs = remember {
        context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE).also {
            CompanionTheme.ensureShellUiRigV2Migrated(it)
        }
    }
    var hoverModalEnabled by remember { mutableStateOf(CompanionTheme.isHoverModalEnabled(context)) }
    var doNotDisturb by remember { mutableStateOf(CompanionTheme.isDoNotDisturbEnabled(context)) }
    DisposableEffect(sharedPrefs) {
        val listener = android.content.SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            when (key) {
                CompanionTheme.KEY_HOVER_MODAL_ENABLED -> hoverModalEnabled = CompanionTheme.isHoverModalEnabled(context)
                CompanionTheme.KEY_DO_NOT_DISTURB -> doNotDisturb = CompanionTheme.isDoNotDisturbEnabled(context)
            }
        }
        sharedPrefs.registerOnSharedPreferenceChangeListener(listener)
        onDispose { sharedPrefs.unregisterOnSharedPreferenceChangeListener(listener) }
    }
    var visionMode by remember { mutableStateOf(sharedPrefs.getString("companion_vision_mode", "ONESHOT") ?: "ONESHOT") }
    var visionHz by remember { mutableIntStateOf(sharedPrefs.getInt("companion_vision_hz", 1).coerceIn(1, 3)) }
    var useLocalCapture by remember { mutableStateOf(sharedPrefs.getBoolean("companion_use_local_capture", false)) }
    var customApiKey by remember { mutableStateOf(sharedPrefs.getString("custom_gemini_api_key", "") ?: "") }
    var isApiKeyVisible by remember { mutableStateOf(false) }

    // GhostShell 2.0 plain-English AI sampling & guardrail states
    var aiTemperature by remember { mutableFloatStateOf(CharacterCardPrefsStore.getAiTemperature(context)) }
    var bubbleReplyLength by remember { mutableStateOf(CharacterCardPrefsStore.getBubbleReplyLength(context)) }
    var episodicDepth by remember { mutableIntStateOf(CharacterCardPrefsStore.getEpisodicDepth(context)) }
    var heartbeatCooldownSec by remember { mutableIntStateOf(CharacterCardPrefsStore.getHeartbeatCooldownSec(context)) }
    var hourlyApiCap by remember { mutableIntStateOf(CharacterCardPrefsStore.getHourlyApiCap(context)) }
    var autoQuietTyping by remember { mutableStateOf(CharacterCardPrefsStore.isAutoQuietTyping(context)) }

    var settingsTicks by remember { mutableIntStateOf(0) }
    LaunchedEffect(Unit) {
        while (true) {
            delay(100)
            settingsTicks++
        }
    }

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

    val categories = remember {
        listOf(
            "All",
            "Movement & Body",
            "Behavior & Swarm",
            "Permissions & Privacy",
            "AI, Sampling & Limits"
        )
    }

    fun matchesFilter(sectionCategory: String, keywords: String): Boolean {
        val q = searchQuery.trim().lowercase()
        val catOk = q.isNotEmpty() || activeCategory == "All" || activeCategory == sectionCategory
        val qOk = q.isEmpty() || keywords.lowercase().contains(q) || sectionCategory.lowercase().contains(q)
        return catOk && qOk
    }

    LazyColumn(
        state = scrollState,
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Header + Embedded Settings Search + Category Filter Pills
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Settings",
                            fontSize = 22.sp,
                            fontWeight = FontWeight.Black,
                            color = theme.panelTextPrimary
                        )
                    }
                    Box(Modifier.heightIn(min = PhoneControl.touch).clip(PhoneControl.button)
                        .background(theme.accentColor.copy(.13f))
                        .clickable { onTabChanged("PROFILE") }.padding(horizontal = 17.dp),
                        contentAlignment = Alignment.Center) {
                        Text("Profile", color = theme.panelTextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                    }
                }

                // Embedded Search Bar + Category Pills inside a translucent card
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .shadow(elevation = 3.dp, shape = RoundedCornerShape(20.dp), ambientColor = Color.Black.copy(alpha = 0.04f))
                        .clip(RoundedCornerShape(20.dp))
                        .background(cardBg)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(999.dp))
                            .background(surfaceBg)
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        CompanionVectorIcon(
                            name = "search",
                            color = theme.panelTextSecondary,
                            size = 14.dp
                        )
                        Box(modifier = Modifier.weight(1f)) {
                            BasicTextField(
                                value = searchQuery,
                                onValueChange = { searchQuery = it },
                                singleLine = true,
                                textStyle = TextStyle(color = theme.panelTextPrimary, fontSize = 12.5.sp),
                                cursorBrush = SolidColor(theme.accentColor),
                                modifier = Modifier.fillMaxWidth(),
                                decorationBox = { inner ->
                                    if (searchQuery.isEmpty()) {
                                        Text(
                                            text = "Search settings",
                                            color = theme.panelTextSecondary,
                                            fontSize = 12.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                    inner()
                                }
                            )
                        }
                        if (searchQuery.isNotEmpty()) {
                            Box(
                                modifier = Modifier
                                    .size(20.dp)
                                    .clip(CircleShape)
                                    .clickable { searchQuery = "" },
                                contentAlignment = Alignment.Center
                            ) {
                                CompanionVectorIcon(
                                    name = "x_circle",
                                    color = theme.panelTextSecondary,
                                    size = 14.dp
                                )
                            }
                        }
                    }

                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                        val labels = listOf("All", "Body", "Crew", "Privacy", "AI")
                        categories.forEachIndexed { index, cat ->
                            val isSel = activeCategory == cat
                            Box(Modifier.weight(1f).heightIn(min = PhoneControl.touch).clip(PhoneControl.button)
                                .background(if (isSel) theme.chrome.selection else Color.Transparent)
                                .clickable { activeCategory = cat }, contentAlignment = Alignment.Center) {
                                Text(labels[index], fontSize = 11.5.sp, fontWeight = FontWeight.Bold,
                                    color = if (isSel) theme.chrome.selectedText else theme.panelTextPrimary)
                            }
                        }
                    }
                }
            }
        }

        // SECTION 01 · ACTIVE SHELL SUMMARY (Links to Edit shell & Profile)
        if (matchesFilter("Movement & Body", "active shell character card persona profile deploy recall")) {
            item {
                SettingsElevatedCard(
                    title = "Active Shell",
                    iconName = "sparkle",
                    theme = theme,
                    cardBg = cardBg
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(surfaceBg)
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(46.dp)
                                    .clip(CircleShape)
                                    .background(theme.accentColor.copy(alpha = 0.12f)),
                                contentAlignment = Alignment.Center
                            ) {
                                AvatarSprite(
                                    state = AvatarState.IDLE,
                                    characterName = profile.name,
                                    shellId = profile.selectedShellId,
                                    sizeScale = 0.38f,
                                    animationFrame = settingsTicks
                                )
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = profile.name,
                                    fontSize = 14.5.sp,
                                    fontWeight = FontWeight.Black,
                                    color = theme.panelTextPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "Your current companion",
                                    fontSize = 12.sp,
                                    color = theme.panelTextSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }

                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Box(
                                modifier = Modifier
                                    .weight(1f).heightIn(min = 48.dp)
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(
                                        if (theme == CompanionTheme.GOOGLE_LIGHT) Color.White
                                        else Color.White.copy(alpha = 0.10f)
                                    )
                                    .clickable { onTabChanged("CHARCARD") }
                                    .padding(horizontal = 11.dp, vertical = 7.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = "Edit shell",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = theme.panelTextPrimary
                                )
                            }

                            Box(
                                modifier = Modifier
                                    .weight(1f).heightIn(min = 48.dp)
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(if (isTinyAvatarRunning) Color(0xFFEA4335) else theme.accentColor)
                                    .clickable { onDeployRecallToggle() }
                                    .padding(horizontal = 12.dp, vertical = 7.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = if (isTinyAvatarRunning) "Recall" else "Deploy",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = Color.White
                                )
                            }
                        }
                    }
                }
            }
        }

        // SECTION 02 · MOVEMENT & BODY (Pure Single-Column)
        if (matchesFilter("Movement & Body", "body size scale climb physics frame rate fps ambient light contact shadows")) {
            item {
                SettingsElevatedCard(
                    title = "Movement",
                    iconName = "fps",
                    theme = theme,
                    cardBg = cardBg
                ) {
                    // The exact visual size appears beside the slider.
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Body Size on Screen",
                                color = theme.panelTextSecondary,
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = "${CompanionTheme.formatRelativeRigPercent(activeScale)} (${Math.round(120f * activeScale)}dp)",
                                color = theme.accentColor,
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.Black
                            )
                        }
                        Slider(
                            value = activeScale,
                            onValueChange = onScaleChange,
                            valueRange = 0.01f..2.50f,
                            colors = SliderDefaults.colors(
                                thumbColor = theme.accentColor,
                                activeTrackColor = theme.accentColor,
                                inactiveTrackColor = surfaceBg
                            )
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            CompanionTheme.SHELL_SIZE_PRESETS.forEach { preset ->
                                val isSelected = kotlin.math.abs(activeScale - preset.scale) < 0.015f
                                SettingsSegmentedChip(
                                    label = preset.label,
                                    isSelected = isSelected,
                                    theme = theme,
                                    modifier = Modifier.weight(1f)
                                ) { onScaleChange(preset.scale) }
                            }
                        }
                    }

                    // Surface Roaming vs Pinned
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = "Surface Climbing & Roaming",
                            color = theme.panelTextSecondary,
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            SettingsSegmentedChip(
                                label = "Free Roam & Climb",
                                isSelected = !isDocked,
                                theme = theme,
                                modifier = Modifier.weight(1f)
                            ) { onDockedChange(false) }
                            SettingsSegmentedChip(
                                label = "Pinned in Place",
                                isSelected = isDocked,
                                theme = theme,
                                modifier = Modifier.weight(1f)
                            ) { onDockedChange(true) }
                        }
                    }

                    // Engine Frame Rate
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Frame rate",
                                color = theme.panelTextSecondary,
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = "${physicsFps} FPS",
                                color = theme.accentColor,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Black
                            )
                        }
                        val modes = listOf(24, 30, 60, 90, 120).map { it to it.toString() }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            modes.forEach { (fpsVal, label) ->
                                SettingsSegmentedChip(
                                    label = label,
                                    isSelected = physicsFps == fpsVal,
                                    theme = theme,
                                    modifier = Modifier.weight(1f)
                                ) { onPhysicsFpsChange(fpsVal) }
                            }
                        }
                    }

                    // Living Light & Contact Shadows (Ambient Light)
                    SettingsSwitchRow(
                        title = "Living Light & Contact Shadows",
                        subtitle = "Floor contact shadows, shell aura glow, starlight motes & item effects",
                        checked = isLightingEnabled,
                        onCheckedChange = onLightingEnabledChange,
                        theme = theme,
                        iconName = "sparkle"
                    )
                }
            }
        }

        // SECTION 03 · BEHAVIOR, NOTIFICATIONS & SWARM (Plain-English Single-Column)
        if (matchesFilter("Behavior & Swarm", "activity level chatter whisper notification bubble hover modal pill do not disturb dnd mute silence swarm duo typing quiet")) {
            item {
                var isSwarmEnabled by remember {
                    mutableStateOf(sharedPrefs.getBoolean("companion_multi_shell_enabled", false))
                }
                var secondaryDuoShellId by remember {
                    mutableStateOf(sharedPrefs.getString("companion_secondary_shell_id", "luffy_shimeji") ?: "luffy_shimeji")
                }

                SettingsElevatedCard(
                    title = "Behavior, Notifications & Swarm",
                    iconName = "chat",
                    theme = theme,
                    cardBg = cardBg
                ) {
                    // Activity Level (Plain English for Autonomic Energy & Lounge Tempo)
                    SettingsSwitchRow(
                        title = "Calm Activity Level (Lounge Mode)",
                        subtitle = "Reduces roaming pace and increases cozy sitting/lounging intervals",
                        checked = isChillAutoMode,
                        onCheckedChange = onChillAutoModeChange,
                        theme = theme,
                        iconName = "clock"
                    )

                    // Unprompted Chatter (Plain English for Spontaneous Whispers)
                    val currentFreq = CognitiveChatFrequency.fromKey(companionMuteLevel)
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Unprompted Chatter",
                                color = theme.panelTextSecondary,
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = currentFreq.title,
                                color = theme.accentColor,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Black
                            )
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            CognitiveChatFrequency.entries.forEach { entry ->
                                SettingsSegmentedChip(
                                    label = entry.title,
                                    isSelected = currentFreq == entry,
                                    theme = theme,
                                    modifier = Modifier.weight(1f)
                                ) { onCompanionMuteLevelChange(entry.key) }
                            }
                        }
                    }

                    // Chat Bubble Display: Compact Bubble vs Full Message vs Hide Bubble
                    val currentBubbleStyle = DialogueBubbleStyle.fromKey(companionBubbleStyle)
                    val isBubbleHidden = currentBubbleStyle == DialogueBubbleStyle.HIDDEN
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = "Chat Bubble Display",
                            color = theme.panelTextSecondary,
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            SettingsSegmentedChip(
                                label = "Compact Bubble",
                                isSelected = currentBubbleStyle == DialogueBubbleStyle.COMPACT_BADGE,
                                theme = theme,
                                modifier = Modifier.weight(1f)
                            ) { onCompanionBubbleStyleChange(DialogueBubbleStyle.COMPACT_BADGE.key) }
                            SettingsSegmentedChip(
                                label = "Full Message",
                                isSelected = currentBubbleStyle == DialogueBubbleStyle.FLOATING_BALLOON,
                                theme = theme,
                                modifier = Modifier.weight(1f)
                            ) { onCompanionBubbleStyleChange(DialogueBubbleStyle.FLOATING_BALLOON.key) }
                            SettingsSegmentedChip(
                                label = "Hide Bubble",
                                isSelected = isBubbleHidden,
                                theme = theme,
                                modifier = Modifier.weight(1f)
                            ) { onCompanionBubbleStyleChange(DialogueBubbleStyle.HIDDEN.key) }
                        }
                    }

                    // On-Hover Shell Modal (L3 Minimal Hover Pill + Combined Hover-Notification Pill)
                    SettingsSwitchRow(
                        title = "On-Hover Shell Modal",
                        subtitle = "Show minimal status & unread notification pill above head on pointer/stylus hover",
                        checked = hoverModalEnabled,
                        onCheckedChange = { next ->
                            hoverModalEnabled = next
                            CompanionTheme.setHoverModalEnabled(context, next)
                        },
                        theme = theme,
                        iconName = "sparkle"
                    )

                    // Do Not Disturb (Turn off notification bubble and autonomous companion messages)
                    SettingsSwitchRow(
                        title = "Do Not Disturb",
                        subtitle = "Turn off notification bubble and autonomous companion messages",
                        checked = doNotDisturb,
                        onCheckedChange = { next ->
                            doNotDisturb = next
                            CompanionTheme.setDoNotDisturbEnabled(context, next)
                        },
                        theme = theme,
                        iconName = "bell_off"
                    )

                    // Hide Chat Bubble (Completely hide overhead chat notification & speech bubbles)
                    SettingsSwitchRow(
                        title = "Hide Chat Bubble",
                        subtitle = "Completely hide overhead chat notification and unprompted speech bubbles",
                        checked = isBubbleHidden,
                        onCheckedChange = { next ->
                            onCompanionBubbleStyleChange(
                                if (next) DialogueBubbleStyle.HIDDEN.key else DialogueBubbleStyle.COMPACT_BADGE.key
                            )
                        },
                        theme = theme,
                        iconName = "eye_off"
                    )

                    // Auto-Quiet While Typing
                    SettingsSwitchRow(
                        title = "Auto-Quiet While Typing",
                        subtitle = "Pause unprompted bubbles while you are actively typing",
                        checked = autoQuietTyping,
                        onCheckedChange = { next ->
                            autoQuietTyping = next
                            CharacterCardPrefsStore.setAutoQuietTyping(context, next)
                        },
                        theme = theme
                    )

                    // Multi-Shell Swarm Mode
                    SettingsSwitchRow(
                        title = "Multi-Shell Swarm Mode",
                        subtitle = "Deploy multiple companion shells simultaneously with collision & banter",
                        checked = isSwarmEnabled,
                        onCheckedChange = { next ->
                            isSwarmEnabled = next
                            sharedPrefs.edit().putBoolean("companion_multi_shell_enabled", next).apply()
                            com.example.tinyavatar.TinyAvatar.instance?.multiShellCoordinator?.setMultiShellEnabled(next)
                        },
                        theme = theme,
                        iconName = "cycle"
                    )

                    AnimatedVisibility(
                        visible = isSwarmEnabled,
                        enter = expandVertically() + fadeIn(),
                        exit = shrinkVertically() + fadeOut()
                    ) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.horizontalScroll(rememberScrollState())
                        ) {
                            com.example.ui.components.CompanionShellRegistry.getAvailableShells(context).filter { it.id != profile.selectedShellId }.forEach { sh ->
                                val isSel = secondaryDuoShellId == sh.id
                                Box(
                                    modifier = Modifier
                                        .clip(PhoneControl.button)
                                        .background(if (isSel) theme.chrome.selection else theme.chrome.pill)
                                        .clickable {
                                            secondaryDuoShellId = sh.id
                                            sharedPrefs.edit().putString("companion_secondary_shell_id", sh.id).apply()
                                            com.example.tinyavatar.TinyAvatar.instance?.multiShellCoordinator?.setSecondaryShellId(sh.id)
                                        }
                                        .heightIn(min = PhoneControl.touch).padding(horizontal = PhoneControl.compactInset, vertical = 8.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = sh.name,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (isSel) theme.chrome.selectedText else theme.panelTextPrimary
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // SECTION 04 · PERMISSIONS & PRIVACY (Pure Single-Column)
        if (matchesFilter("Permissions & Privacy", "screen vision snapshot stream local sandbox overlay microphone hud telemetry")) {
            item {
                SettingsElevatedCard(
                    title = "Input Permissions & Privacy",
                    iconName = "vision",
                    theme = theme,
                    cardBg = cardBg
                ) {
                    SettingsPermissionRow(
                        iconName = "deploy",
                        title = "Display Over Other Apps",
                        subtitle = "Allows ${profile.name} to roam on your screen",
                        isGranted = isOverlayGrantedState,
                        theme = theme
                    ) { openSettingsForOverlay(context) }

                    SettingsPermissionRow(
                        iconName = "mic",
                        title = "Microphone Access",
                        subtitle = "Optional live voice interaction",
                        isGranted = isMicGrantedState,
                        theme = theme
                    ) {
                        if (!isMicGrantedState) {
                            micPermissionLauncher.launch(android.Manifest.permission.RECORD_AUDIO)
                        }
                    }

                    // Screen Vision Mode
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = "Screen Vision Mode",
                            color = theme.panelTextSecondary,
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold
                        )
                        val isSnapshot = visionMode == "ONESHOT"
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            SettingsSegmentedChip(
                                label = "On-Demand Snapshot",
                                isSelected = isSnapshot,
                                theme = theme,
                                modifier = Modifier.weight(1f)
                            ) {
                                visionMode = "ONESHOT"
                                sharedPrefs.edit().putString("companion_vision_mode", "ONESHOT").apply()
                            }
                            SettingsSegmentedChip(
                                label = "Live Stream (${visionHz}Hz)",
                                isSelected = !isSnapshot,
                                theme = theme,
                                modifier = Modifier.weight(1f)
                            ) {
                                visionMode = "STREAM"
                                sharedPrefs.edit().putString("companion_vision_mode", "STREAM").apply()
                            }
                        }
                    }

                    SettingsSwitchRow(
                        title = "Local Sandbox Capture",
                        subtitle = "Analyze screen frames in transient memory with zero disk persistence",
                        checked = useLocalCapture,
                        onCheckedChange = { checked ->
                            useLocalCapture = checked
                            sharedPrefs.edit().putBoolean("companion_use_local_capture", checked).apply()
                        },
                        theme = theme,
                        iconName = "security"
                    )

                    SettingsSwitchRow(
                        title = "In-Shell Diagnostics HUD",
                        subtitle = "Show live FPS & surface coordinates next to your shell",
                        checked = isShellTelemetryEnabled,
                        onCheckedChange = onShellTelemetryEnabledChange,
                        theme = theme,
                        iconName = "telemetry"
                    )
                }
            }
        }

        // SECTION 05 · AI, SAMPLING & GUARDRAILS (Pure Single-Column)
        if (matchesFilter("AI, Sampling & Limits", "gemini api key creativity temperature reply length memory depth cooldown budget")) {
            item {
                SettingsElevatedCard(
                    title = "AI, Sampling & Budget Guardrails",
                    iconName = "settings",
                    theme = theme,
                    cardBg = cardBg
                ) {
                    // API Key
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = "Gemini API Key",
                            color = theme.panelTextSecondary,
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(surfaceBg)
                                .padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Box(modifier = Modifier.weight(1f)) {
                                BasicTextField(
                                    value = customApiKey,
                                    onValueChange = { newKey ->
                                        customApiKey = newKey
                                        sharedPrefs.edit().putString("custom_gemini_api_key", newKey.trim()).apply()
                                    },
                                    visualTransformation = if (isApiKeyVisible) androidx.compose.ui.text.input.VisualTransformation.None else androidx.compose.ui.text.input.PasswordVisualTransformation(),
                                    textStyle = TextStyle(
                                        color = theme.panelTextPrimary,
                                        fontSize = 12.sp,
                                        fontFamily = FontFamily.Monospace
                                    ),
                                    cursorBrush = SolidColor(theme.accentColor),
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth(),
                                    decorationBox = { inner ->
                                        if (customApiKey.isEmpty()) {
                                            Text("Enter Gemini API key (optional)...", color = theme.panelTextSecondary, fontSize = 11.5.sp)
                                        }
                                        inner()
                                    }
                                )
                            }
                            Text(
                                text = if (isApiKeyVisible) "Hide" else "Show",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = theme.accentColor,
                                modifier = Modifier.clickable { isApiKeyVisible = !isApiKeyVisible }
                            )
                        }
                    }

                    // Creativity / Temperature
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text("Creativity / Temperature", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = theme.panelTextSecondary)
                            Text(String.format("%.2f", aiTemperature), fontSize = 11.5.sp, fontWeight = FontWeight.Black, color = theme.accentColor)
                        }
                        Slider(
                            value = aiTemperature,
                            onValueChange = {
                                aiTemperature = it
                                CharacterCardPrefsStore.setAiTemperature(context, it)
                            },
                            valueRange = 0.10f..1.40f,
                            colors = SliderDefaults.colors(
                                thumbColor = theme.accentColor,
                                activeTrackColor = theme.accentColor,
                                inactiveTrackColor = surfaceBg
                            )
                        )
                    }

                    // Speech Bubble Reply Length
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("Speech Bubble Reply Length", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = theme.panelTextSecondary)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            listOf("Terse", "Concise", "Detailed").forEach { opt ->
                                SettingsSegmentedChip(
                                    label = opt,
                                    isSelected = bubbleReplyLength == opt,
                                    theme = theme,
                                    modifier = Modifier.weight(1f)
                                ) {
                                    bubbleReplyLength = opt
                                    CharacterCardPrefsStore.setBubbleReplyLength(context, opt)
                                }
                            }
                        }
                    }

                    // Episodic Memory Depth
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text("Episodic Memory Depth", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = theme.panelTextSecondary)
                            Text("$episodicDepth turns", fontSize = 11.5.sp, fontWeight = FontWeight.Black, color = theme.accentColor)
                        }
                        Slider(
                            value = episodicDepth.toFloat(),
                            onValueChange = {
                                episodicDepth = it.toInt()
                                CharacterCardPrefsStore.setEpisodicDepth(context, episodicDepth)
                            },
                            valueRange = 4f..30f,
                            colors = SliderDefaults.colors(
                                thumbColor = theme.accentColor,
                                activeTrackColor = theme.accentColor,
                                inactiveTrackColor = surfaceBg
                            )
                        )
                    }

                    // Background Loop Cooldown & Hourly API Budget
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text("Autonomous Thought Cooldown", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = theme.panelTextSecondary)
                            Text("${heartbeatCooldownSec}s · Cap ${hourlyApiCap}/hr", fontSize = 11.sp, fontWeight = FontWeight.Black, color = theme.accentColor)
                        }
                        Slider(
                            value = heartbeatCooldownSec.toFloat(),
                            onValueChange = {
                                heartbeatCooldownSec = it.toInt()
                                CharacterCardPrefsStore.setHeartbeatCooldownSec(context, heartbeatCooldownSec)
                            },
                            valueRange = 15f..300f,
                            colors = SliderDefaults.colors(
                                thumbColor = theme.accentColor,
                                activeTrackColor = theme.accentColor,
                                inactiveTrackColor = surfaceBg
                            )
                        )
                        Slider(
                            value = hourlyApiCap.toFloat(),
                            onValueChange = {
                                hourlyApiCap = it.toInt()
                                CharacterCardPrefsStore.setHourlyApiCap(context, hourlyApiCap)
                            },
                            valueRange = 5f..120f,
                            colors = SliderDefaults.colors(
                                thumbColor = theme.accentColor,
                                activeTrackColor = theme.accentColor,
                                inactiveTrackColor = surfaceBg
                            )
                        )
                    }
                }
            }
        }

        // Section: Shelldex Onboarding & Pokédex Registry
        if (matchesFilter("Shelldex", "shelldex pokedex floating island egg starter")) {
            item {
                SettingsElevatedCard(
                    title = "Shelldex & Onboarding Islands",
                    iconName = "sparkles",
                    theme = theme,
                    cardBg = cardBg
                ) {
                    Button(
                        onClick = { actions.onOpenShelldex() },
                        shape = RoundedCornerShape(10.dp),
                        elevation = ButtonDefaults.buttonElevation(defaultElevation = 2.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = surfaceBg),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Open Shelldex", color = theme.panelTextPrimary, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
private fun SettingsElevatedCard(
    title: String,
    iconName: String,
    theme: CompanionTheme,
    cardBg: Color,
    content: @Composable ColumnScope.() -> Unit
) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .shadow(
                elevation = 3.dp,
                shape = RoundedCornerShape(20.dp),
                ambientColor = Color.Black.copy(alpha = 0.04f),
                spotColor = Color.Black.copy(alpha = 0.06f)
            )
            .clip(RoundedCornerShape(20.dp))
            .background(cardBg)
            .padding(horizontal = 18.dp, vertical = 16.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(28.dp)
                        .clip(CircleShape)
                        .background(theme.accentColor.copy(alpha = 0.12f)),
                    contentAlignment = Alignment.Center
                ) {
                    CompanionVectorIcon(
                        name = iconName,
                        color = theme.accentColor,
                        size = 15.dp
                    )
                }
                Text(
                    text = title,
                    fontSize = 14.sp,
                    color = theme.panelTextPrimary,
                    fontWeight = FontWeight.Black
                )
            }
            content()
        }
    }
}

@Composable
private fun SettingsSegmentedChip(
    label: String,
    isSelected: Boolean,
    theme: CompanionTheme,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scaleFactor by animateFloatAsState(
        targetValue = if (isPressed) 0.95f else 1.0f,
        animationSpec = spring(dampingRatio = Spring.DampingRatioMediumBouncy, stiffness = Spring.StiffnessLow),
        label = "chip_scale"
    )
    val bgColor by animateColorAsState(
        targetValue = if (isSelected) theme.chrome.selection else theme.chrome.pill,
        label = "chip_bg"
    )

    Box(
        modifier = modifier
            .graphicsLayer {
                scaleX = scaleFactor
                scaleY = scaleFactor
            }
            .heightIn(min = PhoneControl.touch)
            .clip(PhoneControl.button)
            .semantics { selected = isSelected }
            .background(bgColor)
            .clickable(interactionSource = interactionSource, indication = null, onClick = onClick)
            .padding(vertical = 9.dp, horizontal = 12.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = label,
            fontSize = 12.sp, lineHeight = 15.sp,
            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
            color = if (isSelected) theme.chrome.selectedText else theme.panelTextPrimary,
            textAlign = androidx.compose.ui.text.style.TextAlign.Center,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun SettingsSwitchRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    theme: CompanionTheme,
    iconName: String? = null
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(if (theme == CompanionTheme.GOOGLE_LIGHT) Color.Black.copy(alpha = 0.035f) else Color.White.copy(alpha = 0.05f))
            .padding(horizontal = 14.dp, vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            modifier = Modifier.weight(1f).padding(end = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            if (iconName != null) {
                Box(
                    modifier = Modifier
                        .size(32.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(theme.accentColor.copy(alpha = 0.10f)),
                    contentAlignment = Alignment.Center
                ) {
                    CompanionVectorIcon(name = iconName, color = theme.accentColor, size = 16.dp)
                }
            }
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = title,
                    color = theme.panelTextPrimary,
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = subtitle,
                    color = theme.panelTextSecondary,
                    fontSize = 10.5.sp,
                    lineHeight = 14.sp
                )
            }
        }
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Color.White,
                checkedTrackColor = theme.accentColor,
                uncheckedThumbColor = Color.LightGray,
                uncheckedTrackColor = Color.Gray.copy(alpha = 0.25f)
            )
        )
    }
}

@Composable
private fun SettingsPermissionRow(
    iconName: String,
    title: String,
    subtitle: String,
    isGranted: Boolean,
    theme: CompanionTheme,
    onActionClick: () -> Unit
) {
    val statusAccent = if (isGranted) EnergyGreen else Color(0xFFEA4335)
    val statusBg = statusAccent.copy(alpha = 0.14f)

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(if (theme == CompanionTheme.GOOGLE_LIGHT) Color.Black.copy(alpha = 0.035f) else Color.White.copy(alpha = 0.05f))
            .clickable { onActionClick() }
            .padding(horizontal = 14.dp, vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            modifier = Modifier.weight(1f).padding(end = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(statusBg),
                contentAlignment = Alignment.Center
            ) {
                CompanionVectorIcon(name = iconName, color = statusAccent, size = 16.dp)
            }
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = title,
                    color = theme.panelTextPrimary,
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = subtitle,
                    color = theme.panelTextSecondary,
                    fontSize = 10.5.sp,
                    lineHeight = 14.sp
                )
            }
        }
        Box(
            modifier = Modifier
                .clip(RoundedCornerShape(999.dp))
                .background(statusBg)
                .padding(horizontal = 10.dp, vertical = 5.dp)
        ) {
            Text(
                text = if (isGranted) "Granted" else "Grant",
                color = statusAccent,
                fontSize = 10.sp,
                fontWeight = FontWeight.ExtraBold
            )
        }
    }
}

private fun openSettingsForOverlay(context: Context) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:${context.packageName}")
        )
        context.startActivity(intent)
    }
}

/**
 * Backward-compatible overload delegating to strongly typed `SettingsPageUiState` & `SettingsPageActions`.
 */
@Composable
fun FullScreenGhostShellSettingsPage(
    profile: CompanionProfile,
    repository: CompanionRepository,
    theme: CompanionTheme,
    activeScale: Float,
    onScaleChange: (Float) -> Unit,
    isChillAutoMode: Boolean,
    onChillAutoModeChange: (Boolean) -> Unit,
    charNameInput: String,
    onCharNameInputChange: (String) -> Unit,
    userNameInput: String,
    onUserNameInputChange: (String) -> Unit,
    userPrioritiesInput: String,
    onUserPrioritiesInputChange: (String) -> Unit,
    isShellTelemetryEnabled: Boolean,
    onShellTelemetryEnabledChange: (Boolean) -> Unit,
    isDocked: Boolean,
    onDockedChange: (Boolean) -> Unit,
    physicsFps: Int,
    onPhysicsFpsChange: (Int) -> Unit,
    companionMuteLevel: String,
    onCompanionMuteLevelChange: (String) -> Unit,
    companionBubbleStyle: String = "COMPACT_BADGE",
    onCompanionBubbleStyleChange: (String) -> Unit = {},
    isLightingEnabled: Boolean = true,
    onLightingEnabledChange: (Boolean) -> Unit = {},
    isTinyAvatarRunning: Boolean,
    onDeployRecallToggle: () -> Unit,
    onBackClicked: () -> Unit,
    activePanel: String,
    onTabChanged: (String) -> Unit
) {
    val state = SettingsPageUiState(
        profile = profile,
        theme = theme,
        activeScale = activeScale,
        isChillAutoMode = isChillAutoMode,
        charNameInput = charNameInput,
        userNameInput = userNameInput,
        userPrioritiesInput = userPrioritiesInput,
        isShellTelemetryEnabled = isShellTelemetryEnabled,
        isDocked = isDocked,
        physicsFps = physicsFps,
        companionMuteLevel = companionMuteLevel,
        companionBubbleStyle = companionBubbleStyle,
        isLightingEnabled = isLightingEnabled,
        isTinyAvatarRunning = isTinyAvatarRunning,
        activePanel = activePanel
    )
    val actions = SettingsPageActions(
        onScaleChange = onScaleChange,
        onChillAutoModeChange = onChillAutoModeChange,
        onCharNameInputChange = onCharNameInputChange,
        onUserNameInputChange = onUserNameInputChange,
        onUserPrioritiesInputChange = onUserPrioritiesInputChange,
        onShellTelemetryEnabledChange = onShellTelemetryEnabledChange,
        onDockedChange = onDockedChange,
        onPhysicsFpsChange = onPhysicsFpsChange,
        onCompanionMuteLevelChange = onCompanionMuteLevelChange,
        onCompanionBubbleStyleChange = onCompanionBubbleStyleChange,
        onLightingEnabledChange = onLightingEnabledChange,
        onDeployRecallToggle = onDeployRecallToggle,
        onBackClicked = onBackClicked,
        onTabChanged = onTabChanged
    )
    FullScreenGhostShellSettingsPage(
        state = state,
        actions = actions,
        repository = repository
    )
}
