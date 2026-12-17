package com.example.ui.screens

import com.example.ui.components.CharacterAssets

import com.ghostnshell.mobile.trackDock
import com.ghostnshell.mobile.rememberDockState
import com.ghostnshell.mobile.PhoneControl
import android.util.Log
import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.zIndex
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.ChatMessage
import com.example.data.CompanionProfile
import com.example.data.CompanionRepository
import com.example.tinyavatar.TinyAvatar
import com.example.tinyavatar.TinyAvatarTelemetry
import com.example.tinyavatar.TinyAvatarBehaviorEngine
import com.example.ui.components.CompanionActionRegistry
import com.example.ui.components.CompanionPreviewAction
import com.example.ui.components.CompanionShell
import com.ghostnshell.mobile.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.ui.graphics.asImageBitmap
import com.example.ui.components.AvatarSprite
import com.example.ui.components.AvatarState
import com.example.ui.components.HD2DBackgroundEngine
import com.example.ui.components.HD2DVolumetricBackground
import com.example.ui.components.MinimalActionButton
import com.example.ui.components.MinimalTutorialAnimatedSvg
import com.example.ui.components.overlay.CompanionLighting
import com.example.ui.components.overlay.CompanionTheme
import com.example.ui.components.icons.CompanionVectorIcon
import com.example.ui.theme.*
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
/**
 * Returns a cute, personality-rich "Ready to deploy" variation unique to each companion character.
 */
fun getCharacterReadyToDeployMessage(shellId: String): String {
    val phrases = when (shellId) {
        "sora_shimeji" -> listOf(
            "Laced up and ready to deploy!",
            "Pace set! Ready to deploy!",
            "Track ready! Ready to deploy!",
            "Ready to sprint! Let's go!"
        )
        "cyra_shimeji" -> listOf(
            "Bionic systems ready to deploy!",
            "Target locked! Ready to deploy!",
            "Cyber overdrive ready to deploy!",
            "Operational! Ready to deploy!"
        )
        "viper_shimeji" -> listOf(
            "Shadow assassin ready to deploy!",
            "Silk fluttering! Ready to deploy!",
            "Blades sharp! Ready to deploy!",
            "Stage stealth ready to deploy!"
        )
        "chopper_shimeji" -> listOf(
            "Doctor Chopper ready to deploy!",
            "Medical bag set! Ready to deploy!",
            "Cotton candy ready to deploy!",
            "Ready to deploy! (Not cute!)",
            "Guard Point ready to deploy!"
        )
        "hinata_shimeji" -> listOf(
            "Byakugan focused and ready to deploy!",
            "Twin Lion Fists primed! Ready to deploy!",
            "I will do my very best! Ready to deploy!",
            "Gentle Step ready! Let's protect everyone!"
        )
        "luffy_shimeji" -> listOf(
            "Ready to deploy! Got meat?!",
            "Pirate King ready to deploy!",
            "Rubber rocket ready to deploy!",
            "Set sail! Ready to deploy!",
            "Adventure time! Ready to deploy!"
        )
        "zero_two_shimeji" -> listOf(
            "Ready to deploy, my Darling!",
            "Honey sweet! Ready to deploy!",
            "Ready to fly, Darling!",
            "Horns polished! Ready to deploy!"
        )
        "antigravity_shimeji" -> listOf(
            "Quantum core ready to deploy!",
            "Null-field ready to deploy!",
            "Zero-G thrusters ready to deploy!",
            "Cyber spark ready to deploy!"
        )
        "gojo_shimeji" -> listOf(
            "Infinity active! Ready to deploy~",
            "The strongest ready to deploy!",
            "Domain ready to deploy!",
            "Ready to deploy! I got this~"
        )
        "roz_shimeji" -> listOf(
            "Unit 7134, ready to deploy!",
            "Sensors optimal! Ready to deploy!",
            "Wildlife mode ready to deploy!",
            "Ready to deploy and assist!"
        )
        "jennie_shimeji" -> listOf(
            "Stage ready, ready to deploy!",
            "Ready to deploy and slay!",
            "Spotlight on! Ready to deploy!",
            "Ready to deploy, darling!"
        )
        "lisa_shimeji" -> listOf(
            "LALISA ready to deploy!",
            "Rockstar ready to deploy!",
            "Beat dropped! Ready to deploy!",
            "Ready to deploy! Let's dance!"
        )
        "pip_shimeji" -> listOf(
            "Tiny sprout ready to deploy!",
            "Umbrella up! Ready to deploy!",
            "Lucky clover ready to deploy!",
            "Ready to deploy, bestie!"
        )
        "zoro_shimeji" -> listOf(
            "Three swords ready to deploy!",
            "Ready to deploy! Where's north?",
            "Just point, ready to deploy!",
            "Blades ready to deploy!"
        )
        "robin_shimeji" -> listOf(
            "Mil Fleur ready to deploy.",
            "History awaits, ready to deploy.",
            "Ready to deploy by your side.",
            "Petals blooming, ready to deploy!"
        )
        "menhera_chan" -> listOf(
            "Boba tea ready to deploy!",
            "Ready to deploy! Stay with me!",
            "Hoodie zipped! Ready to deploy!",
            "Ready to deploy together!"
        )
        "retro_knight" -> listOf(
            "Shield raised! Ready to deploy!",
            "Honor calls! Ready to deploy!",
            "Armor ready to deploy!"
        )
        "cosmic_singularity" -> listOf(
            "Singularity ready to deploy!",
            "Cosmic dust ready to deploy!",
            "Warp core ready to deploy!"
        )
        "custom_holo_core" -> listOf(
            "Holo-matrix ready to deploy!",
            "Photonic grid ready to deploy!",
            "Simulation ready to deploy!"
        )
        "vesper_shimeji" -> listOf(
            "Starlight wand focused and ready to deploy!",
            "Astral Nova primed! Ready to deploy!",
            "The stars align! Ready to deploy!",
            "Crescent moon gleaming! Ready to deploy!"
        )
        "ignis_shimeji" -> listOf(
            "Solar Flare primed and ready to deploy!",
            "My soul is burning bright! Ready to deploy!",
            "Ember fists blazing! Bring on the meat feast!",
            "Volcanic spirit ignited! Ready to deploy!"
        )
        "draco_shimeji" -> listOf(
            "Serpensortia! Slytherin ambition ready to deploy!",
            "Hawthorn wand poised. Try to keep up, Potter!",
            "Pure-blood elegance deployed!",
            "Slytherin green and silver gleaming! Ready to deploy!"
        )
        "harry_shimeji" -> listOf(
            "Expelliarmus! Gryffindor courage ready to deploy!",
            "Holly wand ready! Mischief managed!",
            "Golden Snitch sighted! Ready to deploy!",
            "Expecto Patronum! Ready to protect the screen!"
        )
        "kaori_shimeji" -> listOf(
            "Koi Blaze ignited! Ember Koi spirit ready to deploy!",
            "Geta sandals laced and flame tattoo glowing! Ready to deploy!",
            "Violet dusk and golden embers—let's light up the screen!",
            "Swimming upstream through every challenge! Ready to deploy!"
        )
        "korra_shimeji" -> listOf(
            "Avatar State ready! All four elements standing by to deploy!",
            "I'm the Avatar, and you gotta deal with it! Ready to deploy!",
            "Water, Earth, Fire, Air—24-frame mastery locked in!",
            "Air Scooter spun up! Let's ride across your screen!"
        )
        "draco_24fps_shimeji" -> listOf(
            "Protego! 24fps Slytherin elegance ready to deploy!",
            "Lumos Maxima! Hawthorn wand gleaming at 24 frames per second!",
            "Try to keep up with 24fps spellwork, Potter!",
            "Earl Grey steeped and spellbook open—ready to deploy!"
        )
        "antigravity_ta_24fps_shimeji" -> listOf(
            "Zero-G Halo spun up at 24fps! Office hours are officially open, dummy~",
            "Cyberpunk overalls buckled & ponytail tied! Ready to grade your code!",
            "I-it's not like I dressed up for your workspace or anything! Deploy me already!",
            "24fps Sandevistan smear frames locked in—let's ship an A+ build!"
        )
        "luffy_24fps_shimeji" -> listOf(
            "Shishishi! 24fps Pirate King ready to set sail—bring out the meat!",
            "Straw hat strapped on! Ready to stretch, feast, and awaken Gear 5!",
            "I'm gonna be King of the Pirates at 24 frames per second!",
            "Drums of Liberation warming up... deploy me and watch my peak!"
        )
        "luffy_gear5_24fps_shimeji" -> listOf(
            "AHYAHYAHYA!! Sun God Nika Gear 5 awakened at 24fps—this is my PEAK!",
            "Hear the Drums of Liberation?! Let's bounce across the whole screen!",
            "Everything is rubbery freedom! Bajrang Dawn Punch standing by!",
            "Cloud hagoromo billowing at 24 frames per second—let's feast!"
        )
        "rei_ayanami_24fps_shimeji" -> listOf(
            "Entry Plug LCL ionized at 24fps... Evangelion Unit-00 standing by for launch.",
            "A10 neural clips calibrated. If you command it, I will board Eva-00.",
            "A.T. Field harmonics nominal... ready to deploy onto your workspace.",
            "First Children Rei Ayanami online... garlic ramen after the sortie?"
        )
        "antigravity_witch_24fps_shimeji" -> listOf(
            "Careful staring like that~ your Android Witch is ready to cast zero-G hexes at 24fps!",
            "No witch hat needed when my dark waves and black-orange bodysuit already have you spellbound~",
            "Zero-G Hover Wand charged! Deploy me and let's pull your workspace into orbit, cutie~",
            "Cyber-cauldron bubbling with liquid starlight—ready to enchant your screen!"
        )
        "raven_24fps_shimeji" -> listOf(
            "Azarath Metrion Zinthos~ deploy me at 24fps and try keeping your pulse steady, darling.",
            "Hood down, crimson chakra glowing... ready to cast a little dark-soul temptation on your screen~",
            "Steeped my herbal tea and summoned my shadow raven—deploy me whenever you dare, sweetheart~",
            "24fps dark-velvet sorcery locked in... come closer, I can already feel your excitement~"
        )
        "kallen_24fps_shimeji" -> listOf(
            "Q-1 Kallen Kozuki, Guren SEITEN standing by at 24fps! Give the order!",
            "Radiant Wave Surger charged to maximum output—nobody touches the Black Knights' ace!",
            "H-hey, stop staring at my plugsuit and deploy me already!",
            "Energy Wings unfurled at 24 frames per second—let's clear this mission!"
        )
        "cc_24fps_shimeji" -> listOf(
            "We have a contract, accomplice~ deploy me at 24fps and bring extra-cheese pizza!",
            "Cheese-kun and I were getting bored in C's World... entertain me, won't you?",
            "If you have the strength to code, then live—at 24 frames per second~",
            "Immortal Witch C.C. online... don't touch the last slice of Pizza Hut, okay?"
        )
        "zero_lelouch_24fps_shimeji" -> listOf(
            "Lelouch vi Britannia commands you: deploy Zero at 24fps and witness a miracle!",
            "If the king doesn't move, his subjects won't follow—checkmate is already written!",
            "Shinkiro Absolute Defense Territory calibrated at 24 frames per second!",
            "Attention entire workspace: I am Zero, leader of the Black Knights!"
        )
        "yor_forger_24fps_shimeji" -> listOf(
            "May I have the honor of keeping you company tonight~? Thorn Princess Yor ready at 24fps!",
            "Black halter dress smoothed, golden stilettos gleaming... deploy me closer, darling~",
            "Oh my~! Were you admiring my crimson skirt lining? Deploy me and I'll give you a twirl~",
            "24fps Thorn Princess grace locked in... careful, sweetheart, every rose has golden thorns~"
        )
        "lucy_24fps_shimeji", "lucy_lounge_12fps_shimeji" -> listOf(
            "Jacked in at 24fps, choom~ deploy me and let's burn through Arasaka ICE together!",
            "Monowire spooled, Breach Protocol ready... save a seat on the Moon for me, okay?",
            "Night City's loud, choom—let's chill on your desktop rooftop under the full Moon~",
            "24fps Edgerunner netrunner online... try not to get distracted by the neon, choom~"
        )
        "yoruichi_24fps_shimeji" -> listOf(
            "Purr~ deploy the Goddess of Flash at 24fps, darling—let's see if your eyes can keep up~",
            "Golden cat eyes locked on you... deploy me closer and I'll share warm sakura sake tonight~",
            "Shunko Raijin lightning primed! Careful, kitten—this black cat loves teasing her favorite~",
            "22nd Head of the Shihoin Clan ready at 24fps... come a little closer, sweetheart~"
        )
        "zero_two_plugsuit_12fps_shimeji" -> listOf(
            "Found you, my Darling~! Crimson Pistil suit synchronized—deploy me and let's ride Strelizia together!",
            "Taps crimson horn with a fanged wink* Deploy me closer and you can share my cherry lollipop, Darling~",
            "Two wings fly way higher than one~ Code:002 ready for full Franxx combat sortie!",
            "Eyes on my horns or on my crimson plugsuit, Darling~? Let's tear right through your tasks!"
        )
        else -> listOf(
            "Ready to deploy! Let's waddle!",
            "Pixel buddy ready to deploy!",
            "Ready to deploy and explore!",
            "All systems ready to deploy!"
        )
    }
    return phrases.random()
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun DashboardScreen(
    repository: CompanionRepository,
    initialPanel: String = "HOME",
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()

    var lastCrashTrace by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(context) {
        lastCrashTrace = com.example.CrashHandler.getLastCrash(context)
    }

    // Collect Room database flows
    val profileOpt by repository.profileFlow.collectAsState(initial = null)
    val chatHistory by repository.chatHistoryFlow.collectAsState(initial = emptyList())

    val profile = profileOpt ?: CompanionProfile()

    // Shimeji Overlay settings
    var isOverlayGranted by remember {
        mutableStateOf(com.example.util.PermissionUtil.canDrawOverlaysQuietly(context))
    }
    val isCompanionRunningFlow by com.example.tinyavatar.TinyAvatar.isRunningFlow.collectAsState()
    var isTinyAvatarRunning by remember {
        mutableStateOf(com.example.tinyavatar.TinyAvatar.isDeployed() || isServiceRunning(context, TinyAvatar::class.java))
    }
    LaunchedEffect(isCompanionRunningFlow) {
        isTinyAvatarRunning = isCompanionRunningFlow || (com.example.tinyavatar.TinyAvatar.instance != null)
    }
    
    val deployBlurRadius = remember { Animatable(0f) }
    var wasRunning by remember { mutableStateOf(isTinyAvatarRunning) }
    LaunchedEffect(isTinyAvatarRunning) {
        if (isTinyAvatarRunning && !wasRunning) {
            deployBlurRadius.animateTo(
                targetValue = 24f,
                animationSpec = tween(durationMillis = 800, easing = FastOutSlowInEasing)
            )
            delay(150)
            deployBlurRadius.animateTo(
                targetValue = 0f,
                animationSpec = tween(durationMillis = 1200, easing = LinearOutSlowInEasing)
            )
        } else {
            deployBlurRadius.snapTo(0f)
        }
        wasRunning = isTinyAvatarRunning
    }

    val sharedPrefs = remember {
        context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE).also {
            CompanionTheme.ensureShellUiRigV2Migrated(it)
        }
    }
    var nuxDeployCompleted by remember {
        mutableStateOf(sharedPrefs.getBoolean("nux_deploy_completed", false))
    }
    var showNuxDialog by remember { mutableStateOf(false) }

    val nuxTransition = rememberInfiniteTransition(label = "NuxPulse")
    val nuxScale by nuxTransition.animateFloat(
        initialValue = 1.0f,
        targetValue = 1.05f,
        animationSpec = infiniteRepeatable(
            animation = tween(1200, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "nuxScale"
    )
    val glowAlpha by nuxTransition.animateFloat(
        initialValue = 0.35f,
        targetValue = 0.85f,
        animationSpec = infiniteRepeatable(
            animation = tween(1200, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "glowAlpha"
    )

    var activeTheme by remember { mutableStateOf(CompanionTheme.load(context)) }
    var activeScale by remember { mutableStateOf(CompanionTheme.getCompanionScale(context)) }
    var isChillAutoMode by remember { mutableStateOf(CompanionTheme.isChillAutoModeEnabled(context)) }
    var isLightingEnabled by remember {
        mutableStateOf(
            context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                .getBoolean("companion_lighting_enabled", true)
        )
    }
    var shellLightingOverrides by remember {
        mutableStateOf(
            CompanionLighting.parseOverrides(
                context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                    .getString(CompanionLighting.PREF_KEY_SHELL_OVERRIDES, "")
            )
        )
    }

    var isDocked by remember {
        mutableStateOf(
            context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                .getBoolean("companion_docked", false)
        )
    }
    var physicsFps by remember {
        mutableStateOf(
            context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                .getInt("companion_fps", 24)
        )
    }
    var companionMuteLevel by remember {
        mutableStateOf(
            context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                .getString("companion_mute_level", "ACTIVE") ?: "ACTIVE"
        )
    }
    var companionBubbleStyle by remember {
        mutableStateOf(
            sharedPrefs.getString("companion_bubble_style", "COMPACT_BADGE") ?: "COMPACT_BADGE"
        )
    }
    var isShellTelemetryEnabled by remember {
        mutableStateOf(
            context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                .getBoolean("shell_telemetry_enabled", false)
        )
    }
    var isMultiShellEnabled by remember {
        mutableStateOf(
            context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                .getBoolean("companion_multi_shell_enabled", false)
        )
    }
    var secondaryShellId by remember {
        mutableStateOf(
            context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                .getString("companion_secondary_shell_id", "luffy_shimeji") ?: "luffy_shimeji"
        )
    }

    // Character dynamic name state
    var charNameInput by remember { mutableStateOf(profile.name) }
    LaunchedEffect(profile.name) {
        charNameInput = profile.name
    }

    // User name and priorities state
    var userNameInput by remember { mutableStateOf(profile.userName) }
    LaunchedEffect(profile.userName) {
        userNameInput = profile.userName
    }

    var userPrioritiesInput by remember { mutableStateOf(profile.userPriorities) }
    LaunchedEffect(profile.userPriorities) {
        userPrioritiesInput = profile.userPriorities
    }

    // Current active panel: "HOME", "CHAT", "LABS", "SETTINGS"
    var activePanel by remember { mutableStateOf(initialPanel) }
    var shellsHomeTap by remember { mutableStateOf(0) }

    var activeDialogue by remember(profile.selectedShellId) {
        mutableStateOf(getCharacterReadyToDeployMessage(profile.selectedShellId))
    }

    // Refresh unique greeting when navigating back to HOME screen
    LaunchedEffect(activePanel) {
        if (activePanel == "HOME") {
            activeDialogue = getCharacterReadyToDeployMessage(profile.selectedShellId)
        }
    }

    // Refresh unique greeting when companion changes
    LaunchedEffect(profile.selectedShellId) {
        activeDialogue = getCharacterReadyToDeployMessage(profile.selectedShellId)
    }

    // Synchronize overlay service status and preferences
    val lifecycleOwner = androidx.lifecycle.compose.LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        val prefs = context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
        val prefListener = android.content.SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            when (key) {
                "companion_multi_shell_enabled" -> {
                    isMultiShellEnabled = prefs.getBoolean("companion_multi_shell_enabled", false)
                }
                "companion_secondary_shell_id" -> {
                    secondaryShellId = prefs.getString("companion_secondary_shell_id", "luffy_shimeji") ?: "luffy_shimeji"
                }
                "companion_lighting_enabled" -> {
                    isLightingEnabled = prefs.getBoolean("companion_lighting_enabled", true)
                }
                CompanionLighting.PREF_KEY_SHELL_OVERRIDES -> {
                    shellLightingOverrides = CompanionLighting.parseOverrides(
                        prefs.getString(CompanionLighting.PREF_KEY_SHELL_OVERRIDES, "")
                    )
                }
                "companion_size_scale" -> {
                    activeScale = CompanionTheme.getCompanionScale(context)
                }
                "companion_bubble_style" -> {
                    companionBubbleStyle = prefs.getString("companion_bubble_style", "COMPACT_BADGE") ?: "COMPACT_BADGE"
                }
                "companion_theme" -> {
                    activeTheme = CompanionTheme.load(context)
                }
            }
        }
        prefs.registerOnSharedPreferenceChangeListener(prefListener)

        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            if (event == androidx.lifecycle.Lifecycle.Event.ON_RESUME) {
                CompanionTheme.ensureShellUiRigV2Migrated(prefs)
                isOverlayGranted = com.example.util.PermissionUtil.canDrawOverlaysQuietly(context)
                isTinyAvatarRunning = com.example.tinyavatar.TinyAvatar.isDeployed() || isServiceRunning(context, TinyAvatar::class.java)
                activeTheme = CompanionTheme.load(context)
                activeScale = CompanionTheme.getCompanionScale(context)
                isChillAutoMode = CompanionTheme.isChillAutoModeEnabled(context)
                isDocked = prefs.getBoolean("companion_docked", false)
                physicsFps = prefs.getInt("companion_fps", 24)
                companionMuteLevel = prefs.getString("companion_mute_level", "ACTIVE") ?: "ACTIVE"
                companionBubbleStyle = prefs.getString("companion_bubble_style", "COMPACT_BADGE") ?: "COMPACT_BADGE"
                isShellTelemetryEnabled = prefs.getBoolean("shell_telemetry_enabled", false)
                isMultiShellEnabled = prefs.getBoolean("companion_multi_shell_enabled", false)
                secondaryShellId = prefs.getString("companion_secondary_shell_id", "luffy_shimeji") ?: "luffy_shimeji"
                isLightingEnabled = prefs.getBoolean("companion_lighting_enabled", true)
                shellLightingOverrides = CompanionLighting.parseOverrides(
                    prefs.getString(CompanionLighting.PREF_KEY_SHELL_OVERRIDES, "")
                )
                activeDialogue = getCharacterReadyToDeployMessage(profile.selectedShellId)
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            prefs.unregisterOnSharedPreferenceChangeListener(prefListener)
        }
    }

    var showDevHud by remember {
        mutableStateOf(
            context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                .getBoolean("developer_overlay_hud", false)
        )
    }

    // Real-time animation preview states for pedestal character with dynamic per-shell action registry
    val availableActions = remember(profile.selectedShellId) {
        CompanionActionRegistry.getActionsForShell(profile.selectedShellId)
    }
    var previewActionKey by remember(profile.selectedShellId) {
        mutableStateOf(availableActions.firstOrNull()?.key ?: "idle")
    }
    val currentActionSpec = remember(availableActions, previewActionKey) {
        availableActions.firstOrNull { it.key == previewActionKey }
            ?: availableActions.firstOrNull()
            ?: CompanionPreviewAction("idle", "resting")
    }
    var previewFrameImageIndex by remember { mutableStateOf<Int?>(1) }
    var previewCustomActionName by remember { mutableStateOf<String?>(null) }
    var pedestalTicks by remember { mutableStateOf(0) }
    var animationResetJob by remember { mutableStateOf<kotlinx.coroutines.Job?>(null) }

    LaunchedEffect(Unit) {
        while (true) {
            delay(80)
            pedestalTicks++
        }
    }

    // Redesign svelte, buttery states & surprise easter eggs (Project Butter)
    var isPedestalJumping by remember { mutableStateOf(false) }
    var pedestalRotation by remember { mutableStateOf(0f) }
    var translocatorClicks by remember { mutableStateOf(0) }
    var showSecretSyncVisualizer by remember { mutableStateOf(false) }

    val jumpOffset by animateFloatAsState(
        targetValue = if (isPedestalJumping) -45f else 0f,
        animationSpec = if (isPedestalJumping) {
            tween(180, easing = FastOutSlowInEasing)
        } else {
            spring(dampingRatio = 0.45f, stiffness = Spring.StiffnessMediumLow)
        },
        finishedListener = {
            if (isPedestalJumping) {
                isPedestalJumping = false
            }
        },
        label = "JumpOffset"
    )

    val spinRotation by animateFloatAsState(
        targetValue = pedestalRotation,
        animationSpec = spring(
            dampingRatio = 0.55f, // bouncy rotational alignment
            stiffness = Spring.StiffnessLow
        ),
        label = "SpinRotation"
    )

    // Calibrated, buttery-smooth animation loop supporting multi-frame actions and hero sequences
    LaunchedEffect(previewActionKey, currentActionSpec) {
        if (currentActionSpec.customActionFrames.isNotEmpty()) {
            var idx = 0
            while (true) {
                previewCustomActionName = currentActionSpec.customActionFrames[idx]
                previewFrameImageIndex = null
                delay(currentActionSpec.frameDelayMs)
                if (previewActionKey == "gear_5_transform" &&
                    idx == currentActionSpec.customActionFrames.lastIndex &&
                    com.example.tinyavatar.TinyAvatar.instance == null
                ) {
                    val nextShellId = com.example.tinyavatar.TinyAvatarAnimationPipeline
                        .resolveGear5TransformTarget(profile.selectedShellId, toggleBack = true)
                    if (nextShellId != null && nextShellId != profile.selectedShellId) {
                        val nextShell = com.example.ui.components.CompanionShellRegistry.find(nextShellId)
                        val p = context.getSharedPreferences("companion_settings", android.content.Context.MODE_PRIVATE)
                        p.edit().putString("selected_shell_id", nextShellId).apply()
                        repository.updateProfile(profile.copy(selectedShellId = nextShellId, name = nextShell.name))
                        break
                    }
                }
                idx = (idx + 1) % currentActionSpec.customActionFrames.size
            }
        } else if (currentActionSpec.frameIndices.isNotEmpty()) {
            var idx = 0
            while (true) {
                previewCustomActionName = null
                previewFrameImageIndex = currentActionSpec.frameIndices[idx]
                delay(currentActionSpec.frameDelayMs)
                idx = (idx + 1) % currentActionSpec.frameIndices.size
            }
        } else {
            previewCustomActionName = null
            previewFrameImageIndex = 1
        }
    }

    // Dynamically retrieve procedural background based on themeSelection
    val activeBg = remember(profile.themeSelection) {
        val backgrounds = HD2DBackgroundEngine.defaultBackgrounds
        when (profile.themeSelection) {
            0 -> backgrounds.firstOrNull { it.id == "google_light" } ?: backgrounds[0] // Google Light
            1 -> backgrounds.firstOrNull { it.id == "google_dark" } ?: backgrounds[1] // Google Dark
            2 -> backgrounds.firstOrNull { it.id == "astral_cosmos" } ?: backgrounds[2] // Neon Cosmos
            else -> backgrounds[0]
        }
    }

    AvatarCompanionTheme(activeTheme) {
        Box(
            modifier = modifier.fillMaxSize()
        ) {
            // Beautiful, smooth procedural 2D-HD background mapping directly to active theme colors
            HD2DVolumetricBackground(background = activeBg)

            if (lastCrashTrace != null) {
                val copyCrashLog = {
                    val crashLog = lastCrashTrace ?: ""
                    if (crashLog.isNotBlank()) {
                        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
                        val clip = android.content.ClipData.newPlainText("Crash Stack Trace", crashLog)
                        clipboard.setPrimaryClip(clip)
                        android.widget.Toast.makeText(context, "Crash log copied to clipboard!", android.widget.Toast.LENGTH_SHORT).show()
                    }
                }

                AlertDialog(
                    onDismissRequest = { /* Don't dismiss without explicit action */ },
                    properties = androidx.compose.ui.window.DialogProperties(
                        usePlatformDefaultWidth = false
                    ),
                    modifier = Modifier
                        .fillMaxWidth(0.92f)
                        .clip(RoundedCornerShape(24.dp))
                        .background(Color(0xE61F1A30))
                        .padding(20.dp),
                    title = {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            CompanionVectorIcon(
                                name = "zap",
                                color = Color(0xFFF59E0B),
                                size = 22.dp
                            )
                            Text(
                                text = "Engine Diagnostic Alert",
                                color = Color.White,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    },
                    text = {
                        Column(
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = "A crash occurred during the previous session. We captured the technical stack trace below to help troubleshoot:",
                                color = Color(0xFFD0D0D5),
                                style = MaterialTheme.typography.bodyMedium
                            )
                            
                            // Log box with Copy Log header button
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .shadow(elevation = 4.dp, shape = RoundedCornerShape(12.dp))
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Color(0xFF0F0B18))
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .background(Color(0xFF1B152A))
                                        .padding(horizontal = 12.dp, vertical = 8.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "STACK TRACE LOG",
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = Color(0xFF9E9EAE)
                                    )

                                    Row(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(6.dp))
                                            .background(Color(0xFF6200EE).copy(alpha = 0.35f))
                                            .clickable { copyCrashLog() }
                                            .padding(horizontal = 8.dp, vertical = 4.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                                    ) {
                                        CompanionVectorIcon(
                                            name = "copy",
                                            color = Color(0xFFD0BCFF),
                                            size = 11.dp
                                        )
                                        Text("Copy Log", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = Color(0xFFD0BCFF))
                                    }
                                }

                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(max = 240.dp)
                                        .padding(12.dp)
                                        .verticalScroll(rememberScrollState())
                                ) {
                                    Text(
                                        text = lastCrashTrace ?: "",
                                        color = Color(0xFFE2E2E6),
                                        fontFamily = FontFamily.Monospace,
                                        fontSize = 10.5.sp,
                                        lineHeight = 14.5.sp
                                    )
                                }
                            }
                            
                            Text(
                                text = "Tip: Copying the log preserves it on your device clipboard so you can paste and share it for debugging.",
                                color = Color(0xFFA0A0AB),
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = FontWeight.Medium
                            )
                        }
                    },
                    confirmButton = {
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Button(
                                onClick = {
                                    copyCrashLog()
                                    com.example.CrashHandler.clearLastCrash(context)
                                    lastCrashTrace = null
                                },
                                modifier = Modifier.fillMaxWidth(),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = Color(0xFF6200EE)
                                ),
                                shape = PhoneControl.button
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    CompanionVectorIcon(
                                        name = "copy",
                                        color = Color.White,
                                        size = 14.dp
                                    )
                                    Text("Copy & Clear Log", fontWeight = FontWeight.Bold)
                                }
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Button(
                                    onClick = { copyCrashLog() },
                                    modifier = Modifier.weight(1f),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = Color(0xFF2C2442)
                                    ),
                                    shape = PhoneControl.button
                                ) {
                                    Text("Copy Only", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = Color(0xFFD0BCFF))
                                }

                                Spacer(modifier = Modifier.width(8.dp))

                                Button(
                                    onClick = {
                                        com.example.CrashHandler.clearLastCrash(context)
                                        lastCrashTrace = null
                                    },
                                    modifier = Modifier.weight(1f),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = Color(0xFF231D33)
                                    ),
                                    shape = PhoneControl.button
                                ) {
                                    Text("Clear Only", fontSize = 11.sp, color = Color(0xFFA0A0AB))
                                }
                            }
                        }
                    },
                    dismissButton = null
                )
            }

            // GhostShell 2.0 Horizontal Frameless Spatial Layout:
            // - Collapsible Left Rail (closed 56.dp by default)
            // - Zero Top Bar + Floating Top-Right Appearance Capsule [ ◐ ]
            // - Single-Scroll Viewport across Deploy, Chat, Profile, Character Card, Settings, Labs
            var isRailCollapsed by remember {
                mutableStateOf(CharacterCardPrefsStore.isRailCollapsed(context))
            }
            var charCardShellId by remember { mutableStateOf(profile.selectedShellId) }
            var charCardReturnPanel by remember { mutableStateOf("HOME") }
            var shellSearchQuery by remember { mutableStateOf("") }
            var shellCategoryFilter by remember { mutableStateOf("All") }
            var shellSortState by remember { mutableStateOf(CharacterCardPrefsStore.getSortState(context)) }
            var activeCasingVariant by remember { mutableStateOf(CharacterCardPrefsStore.getCasingVariant(context)) }
            var activeDuoSlot by remember { mutableIntStateOf(2) }

            val toggleDeployRecall: () -> Unit = {
                if (!nuxDeployCompleted && !isTinyAvatarRunning) {
                    showNuxDialog = true
                } else {
                    val isNowGranted = com.example.util.PermissionUtil.canDrawOverlaysQuietly(context)
                    isOverlayGranted = isNowGranted
                    if (!isNowGranted) {
                        openSettingsForOverlay(context)
                    } else {
                        if (isTinyAvatarRunning) {
                            context.stopService(Intent(context, TinyAvatar::class.java))
                            isTinyAvatarRunning = false
                            com.example.tinyavatar.TinyAvatar.isRunningFlow.value = false
                        } else {
                            startTinyAvatarService(context)
                            isTinyAvatarRunning = true
                            com.example.tinyavatar.TinyAvatar.isRunningFlow.value = true
                        }
                    }
                }
            }

            fun openInlineCharacterCard(targetShellId: String) {
                charCardShellId = targetShellId
                if (activePanel != "CHARCARD") {
                    charCardReturnPanel = activePanel
                }
                activePanel = "CHARCARD"
            }

            fun deployFromCollection(shellId: String) {
                val chosen = com.example.ui.components.CompanionShellRegistry.find(shellId)
                coroutineScope.launch {
                    val p = context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                    p.edit().putString("selected_shell_id", chosen.id).apply()
                    repository.updateProfile(profile.copy(selectedShellId = chosen.id, name = chosen.name))
                    if (!isTinyAvatarRunning) {
                        toggleDeployRecall()
                    }
                }
            }

            var stageControls by remember { mutableStateOf(false) }
            BoxWithConstraints(
                modifier = Modifier
                    .fillMaxSize()
                    .blur(deployBlurRadius.value.dp)
                    .statusBarsPadding()
                    .navigationBarsPadding()
                    .imePadding()
            ) {
                val phone = maxWidth < 600.dp
                val keyboard = WindowInsets.ime.getBottom(LocalDensity.current) > 0
                val phoneBg = if (activeTheme == CompanionTheme.GOOGLE_LIGHT) Color(0xFFF5F7FC) else Color(0xFF0B0F19)
                val phoneAccent = if (activeTheme == CompanionTheme.GOOGLE_LIGHT) Color(0xFF066B61) else Color(0xFF7EE3CE)
                androidx.activity.compose.BackHandler(enabled = phone && (activePanel != "HOME" || stageControls)) {
                    when (activePanel) {
                        "CHARCARD" -> activePanel = charCardReturnPanel
                        "PROFILE" -> activePanel = "SETTINGS"
                        "HOME" -> stageControls = false
                        else -> { stageControls = false; activePanel = "HOME" }
                    }
                }
                val dock = rememberDockState(activePanel, keyboard || !phone)
                Column(Modifier.fillMaxSize().then(if (phone) Modifier.trackDock(dock) else Modifier)) {
                Row(Modifier.weight(1f).fillMaxWidth()) {
                    if (!phone) GhostShellLeftRail(
                        activePanel = activePanel,
                        isCollapsed = isRailCollapsed,
                        onToggleCollapsed = {
                            val next = !isRailCollapsed
                            isRailCollapsed = next
                            CharacterCardPrefsStore.setRailCollapsed(context, next)
                        },
                        onSelectPanel = { nextPanel -> activePanel = nextPanel },
                        profile = profile,
                        isDeployed = isTinyAvatarRunning,
                        pedestalTicks = pedestalTicks,
                        theme = activeTheme
                    )

                    // Main Right-Hand Modal Workspace Column (Non-Fixed Header Scrolls Out of View)
                    val trayTargetDeployed = if (activePanel == "CHARCARD") {
                        isTinyAvatarRunning && profile.selectedShellId == charCardShellId
                    } else {
                        isTinyAvatarRunning
                    }
                    val renderScrollAwayHeaderRow: @Composable (Modifier) -> Unit = { rowMod ->
                        Row(
                            modifier = rowMod.fillMaxWidth(),
                            horizontalArrangement = Arrangement.End,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            if (phone) {
                                CircleAction(Icons.Rounded.ArrowBack, "Back to stage", activeTheme.panelTextPrimary) { stageControls = false }
                                Spacer(Modifier.weight(1f))
                            }
                            GhostShellTopRightAppearanceTray(
                                theme = activeTheme,
                                profile = profile,
                                isDeployed = trayTargetDeployed,
                                isSwarmMode = isMultiShellEnabled && activePanel != "CHARCARD",
                                swarmCount = listOf(profile.selectedShellId, secondaryShellId).distinct().size,
                                onDeployToggle = {
                                    if (activePanel == "CHARCARD" && profile.selectedShellId != charCardShellId) {
                                        val targetShell = com.example.ui.components.CompanionShellRegistry.find(charCardShellId)
                                        coroutineScope.launch {
                                            context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                                .edit().putString("selected_shell_id", targetShell.id).apply()
                                            repository.updateProfile(profile.copy(selectedShellId = targetShell.id, name = targetShell.name))
                                        }
                                    }
                                    toggleDeployRecall()
                                },
                                isLightingEnabled = isLightingEnabled,
                                onLightingToggle = { enabled ->
                                    isLightingEnabled = enabled
                                    shellLightingOverrides = emptyMap()
                                    context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                        .edit()
                                        .putBoolean("companion_lighting_enabled", enabled)
                                        .putString(CompanionLighting.PREF_KEY_SHELL_OVERRIDES, "")
                                        .apply()
                                },
                                onThemeSelected = { idx, opt ->
                                    coroutineScope.launch {
                                        repository.updateProfile(profile.copy(themeSelection = idx))
                                        CompanionTheme.save(context, opt)
                                    }
                                },
                                onOpenIntro = { showNuxDialog = true }
                            )
                        }
                    }

                    val density = LocalDensity.current
                    val maxHeaderPx = with(density) { 62.dp.toPx() }
                    var headerScrollOffsetPx by remember(activePanel) { mutableFloatStateOf(0f) }
                    val scrollAwayHeaderConnection = remember(activePanel, maxHeaderPx) {
                        object : NestedScrollConnection {
                            override fun onPreScroll(available: Offset, source: NestedScrollSource): Offset {
                                if (available.y < 0f && headerScrollOffsetPx > -maxHeaderPx) {
                                    val next = (headerScrollOffsetPx + available.y).coerceIn(-maxHeaderPx, 0f)
                                    val consumed = next - headerScrollOffsetPx
                                    headerScrollOffsetPx = next
                                    return Offset(0f, consumed)
                                }
                                return Offset.Zero
                            }

                            override fun onPostScroll(consumed: Offset, available: Offset, source: NestedScrollSource): Offset {
                                if (available.y > 0f && headerScrollOffsetPx < 0f) {
                                    val next = (headerScrollOffsetPx + available.y).coerceIn(-maxHeaderPx, 0f)
                                    val used = next - headerScrollOffsetPx
                                    headerScrollOffsetPx = next
                                    return Offset(0f, used)
                                }
                                return Offset.Zero
                            }
                        }
                    }

                    WorkspaceThermopticWeaveBackdrop(
                        theme = activeTheme,
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight()
                    ) {
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .then(if (phone) Modifier.background(phoneBg) else Modifier.nestedScroll(scrollAwayHeaderConnection))
                    ) {
                        if (!phone && activePanel != "HOME" && activePanel != "SHELLDEX") {
                            val visibleHeaderHeightDp = with(density) {
                                (maxHeaderPx + headerScrollOffsetPx).coerceAtLeast(0f).toDp()
                            }
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(visibleHeaderHeightDp)
                                    .clipToBounds()
                            ) {
                                renderScrollAwayHeaderRow(
                                    Modifier
                                        .padding(start = 12.dp, end = 14.dp, top = 8.dp, bottom = 2.dp)
                                        .graphicsLayer { translationY = headerScrollOffsetPx }
                                )
                            }
                        }

                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxWidth()
                        ) {
                            AnimatedContent(
                                targetState = activePanel,
                                transitionSpec = {
                                    fadeIn(animationSpec = tween(200)) togetherWith fadeOut(animationSpec = tween(180))
                                },
                                label = "active_panel_content"
                            ) { panel ->
                            when (if (phone && panel == "SHELLDEX") "HOME" else panel) {
                                "SETTINGS" -> {
                                    val settingsState = SettingsPageUiState(
                                        profile = profile,
                                        theme = activeTheme,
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
                                        isTinyAvatarRunning = isTinyAvatarRunning,
                                        isLightingEnabled = isLightingEnabled,
                                        activePanel = activePanel
                                    )
                                    val settingsActions = SettingsPageActions(
                                        onScaleChange = { scale ->
                                            activeScale = scale
                                            CompanionTheme.setCompanionScale(context, scale)
                                        },
                                        onChillAutoModeChange = { chill ->
                                            isChillAutoMode = chill
                                            CompanionTheme.setCompanionScale(context, activeScale)
                                            CompanionTheme.setChillAutoModeEnabled(context, chill)
                                        },
                                        onCharNameInputChange = { name ->
                                            charNameInput = name
                                            coroutineScope.launch {
                                                repository.updateProfile(profile.copy(name = name))
                                            }
                                        },
                                        onUserNameInputChange = { usr ->
                                            userNameInput = usr
                                            coroutineScope.launch {
                                                repository.updateProfile(profile.copy(userName = usr))
                                            }
                                        },
                                        onUserPrioritiesInputChange = { priorities ->
                                            userPrioritiesInput = priorities
                                            coroutineScope.launch {
                                                repository.updateProfile(profile.copy(userPriorities = priorities))
                                            }
                                        },
                                        onShellTelemetryEnabledChange = { enabled ->
                                            isShellTelemetryEnabled = enabled
                                            context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                                .edit().putBoolean("shell_telemetry_enabled", enabled).apply()
                                        },
                                        onDockedChange = { docked ->
                                            isDocked = docked
                                            context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                                .edit().putBoolean("companion_docked", docked).apply()
                                        },
                                        onPhysicsFpsChange = { fpsVal ->
                                            physicsFps = fpsVal
                                            context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                                .edit().putInt("companion_fps", fpsVal).apply()
                                        },
                                        onCompanionMuteLevelChange = { newMute ->
                                            companionMuteLevel = newMute
                                            context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                                .edit().putString("companion_mute_level", newMute).apply()
                                        },
                                        onCompanionBubbleStyleChange = { newStyle ->
                                            companionBubbleStyle = newStyle
                                            context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                                .edit().putString("companion_bubble_style", newStyle).apply()
                                        },
                                        onLightingEnabledChange = { enabled ->
                                            isLightingEnabled = enabled
                                            shellLightingOverrides = emptyMap()
                                            context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                                .edit()
                                                .putBoolean("companion_lighting_enabled", enabled)
                                                .putString(CompanionLighting.PREF_KEY_SHELL_OVERRIDES, "")
                                                .apply()
                                        },
                                        onDeployRecallToggle = toggleDeployRecall,
                                        onBackClicked = { activePanel = "HOME" },
                                        onTabChanged = { next ->
                                            if (next == "CHARCARD") {
                                                openInlineCharacterCard(profile.selectedShellId)
                                            } else {
                                                activePanel = next
                                            }
                                        },
                                        onOpenShelldex = { activePanel = "SHELLDEX" }
                                    )
                                    FullScreenGhostShellSettingsPage(
                                        state = settingsState,
                                        actions = settingsActions,
                                        repository = repository,
                                        modifier = Modifier.padding(top = 4.dp)
                                    )
                                }

                                "PROFILE" -> {
                                    InlineProfilePanel(
                                        profile = profile,
                                        repository = repository,
                                        theme = activeTheme,
                                        pedestalTicks = pedestalTicks,
                                        onEditCharacterCard = { targetId -> openInlineCharacterCard(targetId) },
                                        modifier = Modifier.padding(top = 4.dp)
                                    )
                                }

                                "CHARCARD" -> {
                                    InlineCharacterCardPanel(
                                        shellId = charCardShellId,
                                        isDeployed = isTinyAvatarRunning && profile.selectedShellId == charCardShellId,
                                        pedestalTicks = pedestalTicks,
                                        theme = activeTheme,
                                        onSelectShellId = { nextId -> charCardShellId = nextId },
                                        onDeployToggle = {
                                            if (profile.selectedShellId != charCardShellId) {
                                                val targetShell = com.example.ui.components.CompanionShellRegistry.find(charCardShellId)
                                                coroutineScope.launch {
                                                    context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                                        .edit().putString("selected_shell_id", targetShell.id).apply()
                                                    repository.updateProfile(profile.copy(selectedShellId = targetShell.id, name = targetShell.name))
                                                }
                                            }
                                            toggleDeployRecall()
                                        },
                                        onBack = { activePanel = charCardReturnPanel },
                                        modifier = Modifier.padding(top = 4.dp)
                                    )
                                }

                                "CHAT" -> {
                                    Box(modifier = Modifier.fillMaxSize().padding(top = 4.dp, start = 10.dp, end = 12.dp, bottom = 8.dp)) {
                                        InlineMinimalChatPanel(
                                            chatHistory = chatHistory,
                                            profile = profile,
                                            repository = repository,
                                            theme = activeTheme,
                                            onDialogueChange = { activeDialogue = it }
                                        )
                                    }
                                }

                                "LABS" -> {
                                    Box(modifier = Modifier.fillMaxSize().padding(top = 4.dp, start = 10.dp, end = 12.dp, bottom = 8.dp)) {
                                        InlineLabsPanel(
                                            theme = activeTheme,
                                            showDevHud = showDevHud,
                                            onShowDevHudChange = { showDevHud = it },
                                            isDocked = isDocked,
                                            onDockedChange = { docked ->
                                                isDocked = docked
                                                context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                                    .edit().putBoolean("companion_docked", docked).apply()
                                            },
                                            physicsFps = physicsFps,
                                            onPhysicsFpsChange = { fpsVal ->
                                                physicsFps = fpsVal
                                                context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                                    .edit().putInt("companion_fps", fpsVal).apply()
                                            },
                                            activeShellId = profile.selectedShellId,
                                            activeAction = previewActionKey,
                                            onActionClicked = { action ->
                                                animationResetJob?.cancel()
                                                previewActionKey = action
                                                com.example.tinyavatar.TinyAvatar.instance?.forceAction(action)
                                                val holdMs = CompanionActionRegistry.getActionHoldDurationMs(action, profile.selectedShellId)
                                                if (action != "idle" && action != "gear_5_transform" &&
                                                    (
                                                        com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedReiEvangelionAction(action, profile.selectedShellId) ||
                                                        com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedAntigravityWitchAction(action, profile.selectedShellId) ||
                                                        com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedRavenAction(action, profile.selectedShellId) ||
                                                        com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedCodeGeassAction(action, profile.selectedShellId) ||
                                                        com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedYorForgerAction(action, profile.selectedShellId) ||
                                                        com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedLucyAction(action, profile.selectedShellId) ||
                                                        com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedYoruichiAction(action, profile.selectedShellId)
                                                    )
                                                ) {
                                                    animationResetJob = coroutineScope.launch {
                                                        delay(holdMs)
                                                        if (previewActionKey == action) {
                                                            previewActionKey = "idle"
                                                        }
                                                    }
                                                }
                                            }
                                        )
                                    }
                                }

                                "SHELLDEX" -> {
                                    val shelldexShells = remember(context) { com.example.ui.components.CompanionShellRegistry.getAvailableShells(context) }
                                    ShelldexScreen(
                                        theme = activeTheme,
                                        allShells = shelldexShells,
                                        selectedShellId = profile.selectedShellId,
                                        isDeployed = isTinyAvatarRunning,
                                        onSelectAndDeployShell = ::deployFromCollection, onRecall = toggleDeployRecall,
                                        onOpenCharacterCard = { shellId -> openInlineCharacterCard(shellId) },
                                        onOpenBuildStudio = { stageControls = true; activePanel = "HOME" },
                                        modifier = Modifier.fillMaxSize()
                                    )
                                }

                                else -> {
                                    // DEPLOY ("HOME") — Single-Scroll Spatial Stage + Choose your shell(s)
                                    val pedestalCardBg = if (activeTheme == CompanionTheme.GOOGLE_LIGHT) {
                                        Color.White.copy(alpha = 0.88f)
                                    } else {
                                        activeTheme.panelBg.copy(alpha = 0.90f)
                                    }
                                    val allShellsList = remember(context) { com.example.ui.components.CompanionShellRegistry.getAvailableShells(context) }
                                    val currentShellObj = remember(profile.selectedShellId) {
                                        com.example.ui.components.CompanionShellRegistry.find(profile.selectedShellId)
                                    }
                                    val currentCardRecord = remember(profile.selectedShellId, activePanel) {
                                        CharacterCardPrefsStore.getCard(context, currentShellObj)
                                    }

                                    fun nearbyShell(direction: Int): String {
                                        if (allShellsList.size < 2) return currentShellObj.id
                                        val currentIdx = allShellsList.indexOfFirst { it.id == profile.selectedShellId }.coerceAtLeast(0)
                                        val nextIdx = (currentIdx + direction + allShellsList.size) % allShellsList.size
                                        return allShellsList[nextIdx].id
                                    }

                                    fun rotateShellSelection(direction: Int) {
                                        if (allShellsList.size < 2) return
                                        val targetShell = com.example.ui.components.CompanionShellRegistry.find(nearbyShell(direction))
                                        coroutineScope.launch {
                                            val p = context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                            p.edit().putString("selected_shell_id", targetShell.id).apply()
                                            repository.updateProfile(profile.copy(selectedShellId = targetShell.id, name = targetShell.name))
                                        }
                                        activeDialogue = getCharacterReadyToDeployMessage(targetShell.id)
                                    }

                                    if (phone && !stageControls) {
                                        ShelldexScreen(
                                            theme = activeTheme, allShells = allShellsList,
                                            selectedShellId = profile.selectedShellId, isDeployed = isTinyAvatarRunning,
                                            onSelectAndDeployShell = ::deployFromCollection, onRecall = toggleDeployRecall,
                                            onOpenCharacterCard = ::openInlineCharacterCard,
                                            onOpenBuildStudio = { stageControls = true; activePanel = "HOME" },
                                            homeTap = shellsHomeTap,
                                            pedestal = { carousel, scrollPx, islands, browse ->
                                                val shown = carousel.current?.let { id -> allShellsList.find { it.id == id } } ?: currentShellObj
                                                val running = isTinyAvatarRunning && shown.id == profile.selectedShellId
                                                ShellLanding(
                                                    shown.id, shown.name.substringBefore(" ("),
                                                    shown.name.substringAfter(" (", "Companion").removeSuffix(")"),
                                                    running, phoneBg, activeTheme.panelTextPrimary, phoneAccent, activeTheme.chrome,
                                                    onToggle = {
                                                        if (shown.id == profile.selectedShellId) toggleDeployRecall()
                                                        else deployFromCollection(shown.id)
                                                    },
                                                    carousel = carousel, onBrowse = browse, onControls = { stageControls = true },
                                                    onIslands = islands, scrollPx = scrollPx,
                                                    shellCount = if (isMultiShellEnabled && secondaryShellId != profile.selectedShellId) 2 else 1,
                                                ) { id, modifier ->
                                                    val shell = com.example.ui.components.CompanionShellRegistry.find(id)
                                                    val image = remember(id) {
                                                        shell.assetDirectory?.let { dir ->
                                                            runCatching {
                                                                CharacterAssets.open(context.assets, "characters/${CharacterAssets.directory(dir)}/preview.png").use {
                                                                    android.graphics.BitmapFactory.decodeStream(it)?.asImageBitmap()
                                                                }
                                                            }.getOrNull()
                                                        }
                                                    }
                                                    if (image != null) androidx.compose.foundation.Image(image, null, modifier)
                                                    else AvatarSprite(AvatarState.IDLE, modifier, shell.name, id)
                                                }
                                            },
                                        )
                                        return@AnimatedContent
                                    }

                                    Column(
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                        verticalArrangement = Arrangement.spacedBy(10.dp),
                                        modifier = Modifier
                                            .fillMaxSize()
                                            .verticalScroll(rememberScrollState())
                                            .padding(top = 8.dp, start = 10.dp, end = 12.dp, bottom = 20.dp)
                                    ) {
                                        // Non-fixed top controls inside scroll container (scrolls out of view when scrolling)
                                        renderScrollAwayHeaderRow(Modifier.padding(bottom = 2.dp))

                                        // 1. STAGE: Either Live Swarm Stage Sandbox OR Single Pedestal
                                        if (isMultiShellEnabled) {
                                            SwarmStageSandboxCard(
                                                primaryShellId = profile.selectedShellId,
                                                secondaryShellId = secondaryShellId,
                                                isDeployed = isTinyAvatarRunning,
                                                pedestalTicks = pedestalTicks,
                                                theme = activeTheme,
                                                onDeployAllToggle = toggleDeployRecall,
                                                onOpenCharacterCard = { sId -> openInlineCharacterCard(sId) }
                                            )
                                        } else {
                                            Box(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .shadow(elevation = 6.dp, shape = RoundedCornerShape(24.dp), ambientColor = Color.Black.copy(alpha = 0.05f))
                                                    .clip(RoundedCornerShape(24.dp))
                                                    .background(pedestalCardBg)
                                                    .padding(16.dp)
                                            ) {
                                                // Top-left Character Card button (hover/tap chromeless — zero resting pill fill!)
                                                Box(
                                                    modifier = Modifier
                                                        .align(Alignment.TopStart)
                                                        .size(34.dp)
                                                        .clip(RoundedCornerShape(11.dp))
                                                        .background(Color.Transparent)
                                                        .clickable { openInlineCharacterCard(profile.selectedShellId) },
                                                    contentAlignment = Alignment.Center
                                                ) {
                                                    CompanionVectorIcon(
                                                        name = "pencil",
                                                        color = activeTheme.panelTextSecondary,
                                                        size = 15.dp
                                                    )
                                                }

                                                Column(
                                                    horizontalAlignment = Alignment.CenterHorizontally,
                                                    modifier = Modifier
                                                        .fillMaxWidth()
                                                        .padding(top = 18.dp, bottom = 4.dp)
                                                ) {
                                                    val floatingTransition = rememberInfiniteTransition(label = "FloatPedestal")
                                                    val floatOffset by floatingTransition.animateFloat(
                                                        initialValue = -4f,
                                                        targetValue = 4f,
                                                        animationSpec = infiniteRepeatable(
                                                            animation = tween(2400, easing = FastOutSlowInEasing),
                                                            repeatMode = RepeatMode.Reverse
                                                        ),
                                                        label = "float"
                                                    )

                                                    Row(
                                                        verticalAlignment = Alignment.CenterVertically,
                                                        horizontalArrangement = Arrangement.Center,
                                                        modifier = Modifier.fillMaxWidth().padding(horizontal = 4.dp)
                                                    ) {
                                                        Box(
                                                            modifier = Modifier
                                                                .size(36.dp)
                                                                .clip(CircleShape)
                                                                .background(Color.Transparent)
                                                                .clickable { rotateShellSelection(-1) },
                                                            contentAlignment = Alignment.Center
                                                        ) {
                                                            CompanionVectorIcon(
                                                                name = "chevron_left",
                                                                color = activeTheme.panelTextSecondary,
                                                                size = 16.dp
                                                            )
                                                        }

                                                        Spacer(modifier = Modifier.width(14.dp))

                                                        var swipeDragOffsetX by remember { mutableFloatStateOf(0f) }
                                                        val pedestalShadowScale by animateFloatAsState(
                                                            targetValue = if (isPedestalJumping) 0.65f else (1f - (floatOffset / 60f).coerceIn(-0.06f, 0.06f)),
                                                            animationSpec = spring(dampingRatio = 0.55f, stiffness = Spring.StiffnessMediumLow),
                                                            label = "PedestalShadowScale"
                                                        )
                                                        val pedestalShadowAlpha by animateFloatAsState(
                                                            targetValue = if (isPedestalJumping) 0.16f else 0.30f,
                                                            animationSpec = tween(200),
                                                            label = "PedestalShadowAlpha"
                                                        )

                                                        Box(
                                                            modifier = Modifier
                                                                .width(136.dp)
                                                                .height(142.dp)
                                                                .pointerInput(Unit) {
                                                                    detectHorizontalDragGestures(
                                                                        onDragEnd = {
                                                                            if (swipeDragOffsetX > 35f) rotateShellSelection(-1)
                                                                            else if (swipeDragOffsetX < -35f) rotateShellSelection(1)
                                                                            swipeDragOffsetX = 0f
                                                                        },
                                                                        onDragCancel = { swipeDragOffsetX = 0f },
                                                                        onHorizontalDrag = { _, dragAmount -> swipeDragOffsetX += dragAmount }
                                                                    )
                                                                }
                                                                .clickable(
                                                                    interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                                                                    indication = null
                                                                ) {
                                                                    isPedestalJumping = true
                                                                    pedestalRotation += 360f
                                                                    val playfulKey = availableActions.firstOrNull { it.key == "cheer" || it.key == "sit" }?.key ?: "idle"
                                                                    previewActionKey = playfulKey
                                                                    animationResetJob?.cancel()
                                                                    animationResetJob = coroutineScope.launch {
                                                                        delay(1800)
                                                                        previewActionKey = availableActions.firstOrNull()?.key ?: "idle"
                                                                        delay(2500)
                                                                        activeDialogue = getCharacterReadyToDeployMessage(profile.selectedShellId)
                                                                    }
                                                                },
                                                            contentAlignment = Alignment.BottomCenter
                                                        ) {
                                                            val isPedestalShellLit = CompanionLighting.resolveShellLighting(
                                                                profile.selectedShellId,
                                                                isLightingEnabled,
                                                                shellLightingOverrides
                                                            )
                                                            if (isPedestalShellLit) {
                                                                Box(
                                                                    modifier = Modifier
                                                                        .zIndex(0f)
                                                                        .align(Alignment.BottomCenter)
                                                                        .graphicsLayer {
                                                                            scaleX = pedestalShadowScale
                                                                            scaleY = pedestalShadowScale
                                                                            alpha = pedestalShadowAlpha
                                                                        }
                                                                        .width(88.dp)
                                                                        .height(13.dp)
                                                                        .clip(OvalShapeHack())
                                                                        .background(activeTheme.accentColor.copy(alpha = 0.28f))
                                                                )
                                                            }

                                                            Box(
                                                                modifier = Modifier
                                                                    .zIndex(1f)
                                                                    .align(Alignment.BottomCenter)
                                                                    .offset(y = (-4).dp)
                                                                    .graphicsLayer {
                                                                        translationY = floatOffset + jumpOffset
                                                                        translationX = swipeDragOffsetX.coerceIn(-30f, 30f)
                                                                        rotationZ = spinRotation
                                                                    },
                                                                contentAlignment = Alignment.BottomCenter
                                                            ) {
                                                                AvatarSprite(
                                                                    state = currentActionSpec.avatarState,
                                                                    modifier = Modifier.align(Alignment.BottomCenter),
                                                                    characterName = profile.name,
                                                                    shellId = profile.selectedShellId,
                                                                    animationFrame = pedestalTicks,
                                                                    rotationDegrees = currentActionSpec.rotationDegrees,
                                                                    customFrameIndex = previewFrameImageIndex,
                                                                    customActionName = previewCustomActionName,
                                                                    sizeScale = activeScale
                                                                )
                                                            }
                                                        }

                                                        Spacer(modifier = Modifier.width(14.dp))

                                                        Box(
                                                            modifier = Modifier
                                                                .size(36.dp)
                                                                .clip(CircleShape)
                                                                .background(Color.Transparent)
                                                                .clickable { rotateShellSelection(1) },
                                                            contentAlignment = Alignment.Center
                                                        ) {
                                                            CompanionVectorIcon(
                                                                name = "chevron_right",
                                                                color = activeTheme.panelTextSecondary,
                                                                size = 16.dp
                                                            )
                                                        }
                                                    }

                                                    Spacer(modifier = Modifier.height(10.dp))

                                                    // Character Name centered on its own line
                                                    Text(
                                                        text = currentCardRecord.displayName,
                                                        fontSize = 16.sp,
                                                        fontWeight = FontWeight.Black,
                                                        color = activeTheme.panelTextPrimary,
                                                        textAlign = TextAlign.Center,
                                                        maxLines = 1,
                                                        overflow = TextOverflow.Ellipsis
                                                    )

                                                    // Short, embedded pedestal message directly on the page (no separate floating modal!)
                                                    val shortPedestalQuote = remember(activeDialogue) {
                                                        val cleaned = activeDialogue
                                                            .replace("\"", "")
                                                            .replace(Regex("[\\uD83C-\\uDBFF\\uDC00-\\uDFFF\\u2600-\\u27BF]+\\s*$"), "")
                                                            .trim()
                                                        val firstClause = cleaned.split(Regex("(?<=[.!?~])\\s+")).firstOrNull()?.trim().orEmpty()
                                                        val candidate = if (firstClause.length in 4..46) firstClause else cleaned
                                                        if (candidate.length > 46) candidate.take(45).trimEnd() + "…" else candidate.ifBlank { "Ready on your desktop." }
                                                    }
                                                    if (shortPedestalQuote.isNotEmpty()) {
                                                        Spacer(modifier = Modifier.height(2.dp))
                                                        Text(
                                                            text = shortPedestalQuote,
                                                            color = activeTheme.panelTextSecondary,
                                                            fontSize = 11.5.sp,
                                                            fontWeight = FontWeight.Medium,
                                                            textAlign = TextAlign.Center,
                                                            maxLines = 1,
                                                            overflow = TextOverflow.Ellipsis
                                                        )
                                                    }

                                                    Spacer(modifier = Modifier.height(6.dp))

                                                    // Borderless Pose Dropdown directly under the Pedestal (chromeless at rest)
                                                    var actionMenuExpanded by remember { mutableStateOf(false) }
                                                    Box {
                                                        Row(
                                                            verticalAlignment = Alignment.CenterVertically,
                                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                            modifier = Modifier
                                                                .clip(RoundedCornerShape(999.dp))
                                                                .background(Color.Transparent)
                                                                .clickable { actionMenuExpanded = true }
                                                                .padding(horizontal = 12.dp, vertical = 6.dp)
                                                        ) {
                                                            CompanionVectorIcon(
                                                                name = "sparkles",
                                                                color = activeTheme.accentColor,
                                                                size = 12.dp
                                                            )
                                                            Text(
                                                                text = currentActionSpec.displayName,
                                                                color = activeTheme.panelTextPrimary,
                                                                fontSize = 11.5.sp,
                                                                fontWeight = FontWeight.ExtraBold
                                                            )
                                                            CompanionVectorIcon(
                                                                name = "chevron_down",
                                                                color = activeTheme.panelTextSecondary,
                                                                size = 12.dp
                                                            )
                                                        }

                                                        DropdownMenu(
                                                            expanded = actionMenuExpanded,
                                                            onDismissRequest = { actionMenuExpanded = false },
                                                            modifier = Modifier.background(
                                                                if (activeTheme == CompanionTheme.GOOGLE_LIGHT) Color.White
                                                                else Color(0xFF141622)
                                                            )
                                                        ) {
                                                            availableActions.forEach { spec ->
                                                                val isSelected = previewActionKey == spec.key
                                                                DropdownMenuItem(
                                                                    text = {
                                                                        Text(
                                                                            text = spec.displayName,
                                                                            color = if (isSelected) activeTheme.accentColor else activeTheme.panelTextPrimary,
                                                                            fontWeight = if (isSelected) FontWeight.ExtraBold else FontWeight.SemiBold,
                                                                            fontSize = 12.5.sp
                                                                        )
                                                                    },
                                                                    onClick = {
                                                                        animationResetJob?.cancel()
                                                                        previewActionKey = spec.key
                                                                        com.example.tinyavatar.TinyAvatar.instance?.forceAction(spec.key)
                                                                        val holdMs = CompanionActionRegistry.getActionHoldDurationMs(spec.key, profile.selectedShellId)
                                                                        if (spec.key != "idle" && spec.key != "gear_5_transform" &&
                                                                            (
                                                                                com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedReiEvangelionAction(spec.key, profile.selectedShellId) ||
                                                                                com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedAntigravityWitchAction(spec.key, profile.selectedShellId) ||
                                                                                com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedRavenAction(spec.key, profile.selectedShellId)
                                                                            )
                                                                        ) {
                                                                            val scheduledKey = spec.key
                                                                            animationResetJob = coroutineScope.launch {
                                                                                delay(holdMs)
                                                                                if (previewActionKey == scheduledKey) {
                                                                                    previewActionKey = "idle"
                                                                                }
                                                                            }
                                                                        }
                                                                        actionMenuExpanded = false
                                                                    }
                                                                )
                                                            }
                                                        }
                                                    }
                                                }
                                            }
                                        }

                                        // 1b. Shelldex & Onboarding Island Launch Card
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .shadow(elevation = 6.dp, shape = RoundedCornerShape(20.dp), ambientColor = Color.Black.copy(alpha = 0.08f))
                                                .clip(RoundedCornerShape(20.dp))
                                                .background(
                                                    Brush.horizontalGradient(
                                                        colors = listOf(
                                                            Color(0xEB131722),
                                                            Color(0xEB1B2230),
                                                        ),
                                                    ),
                                                )
                                                .clickable { activePanel = "SHELLDEX" }
                                                .padding(horizontal = 16.dp, vertical = 14.dp),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically,
                                        ) {
                                            Row(
                                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                                verticalAlignment = Alignment.CenterVertically,
                                                modifier = Modifier.weight(1f),
                                            ) {
                                                Box(
                                                    modifier = Modifier
                                                        .size(38.dp)
                                                        .clip(CircleShape)
                                                        .background(Color(0xFF2DD4BF).copy(alpha = 0.22f)),
                                                    contentAlignment = Alignment.Center,
                                                ) {
                                                    CompanionVectorIcon(
                                                        name = "sparkles",
                                                        color = Color(0xFF5EEAD4),
                                                        size = 18.dp,
                                                    )
                                                }
                                                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                                    Text(
                                                        text = "Shelldex",
                                                        color = Color(0xFFF8FAFC),
                                                        fontWeight = FontWeight.Bold,
                                                        fontSize = 15.sp,
                                                    )
                                                    Text(
                                                        text = "Shells and islands",
                                                        color = Color(0xFF94A3B8),
                                                        fontSize = 11.5.sp,
                                                        maxLines = 1,
                                                        overflow = TextOverflow.Ellipsis,
                                                    )
                                                }
                                            }
                                            Box(
                                                modifier = Modifier
                                                    .clip(RoundedCornerShape(999.dp))
                                                    .background(Color(0xFF2DD4BF))
                                                    .padding(horizontal = 14.dp, vertical = 7.dp),
                                            ) {
                                                Text(
                                                    text = "Open",
                                                    color = Color(0xFF0B1120),
                                                    fontWeight = FontWeight.Bold,
                                                    fontSize = 11.5.sp,
                                                )
                                            }
                                        }

                                        // 2. "Choose your shell(s)" Wardrobe Section
                                        val filteredAndSortedShells = remember(allShellsList, shellSearchQuery, shellCategoryFilter, shellSortState) {
                                            val q = shellSearchQuery.trim().lowercase()
                                            val filtered = allShellsList.filter { sh ->
                                                val matchesCat = shellCategoryFilter == "All" || ShellFeedStatHelper.categoryForShell(sh.id) == shellCategoryFilter
                                                val matchesSearch = styleMatches(sh.id, sh.name, q)
                                                matchesCat && matchesSearch
                                            }
                                            when (shellSortState) {
                                                ShellSortState.POPULAR_DESC -> filtered.sortedByDescending { ShellFeedStatHelper.downloadsCount(it) }
                                                ShellSortState.POPULAR_ASC -> filtered.sortedBy { ShellFeedStatHelper.downloadsCount(it) }
                                                ShellSortState.NEWEST_DESC -> filtered.sortedBy { ShellFeedStatHelper.ageDays(it.id) }
                                                ShellSortState.NEWEST_ASC -> filtered.sortedByDescending { ShellFeedStatHelper.ageDays(it.id) }
                                                ShellSortState.AZ_ASC -> filtered.sortedBy { it.name.lowercase() }
                                                ShellSortState.AZ_DESC -> filtered.sortedByDescending { it.name.lowercase() }
                                            }
                                        }

                                        val styles = rememberStyleShelf(filteredAndSortedShells.map { it.id }, profile.selectedShellId)
                                        Column(
                                            verticalArrangement = Arrangement.spacedBy(10.dp),
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .padding(horizontal = 2.dp, vertical = 4.dp)
                                        ) {
                                            // Header: "Choose your shell(s)" + count badge on left; ONLY Swarm switch on right
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Row(
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                                ) {
                                                    Text(
                                                        text = "Choose your shell(s)",
                                                        color = activeTheme.panelTextPrimary,
                                                        fontSize = 15.sp,
                                                        fontWeight = FontWeight.Black
                                                    )
                                                    Text(
                                                        text = "${styles.slots.size}",
                                                        fontSize = 11.sp,
                                                        fontWeight = FontWeight.Bold,
                                                        color = activeTheme.panelTextSecondary.copy(alpha = 0.82f)
                                                    )
                                                }

                                                // Swarm Switch ONLY (chromeless at rest)
                                                Row(
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                    modifier = Modifier
                                                        .clip(RoundedCornerShape(999.dp))
                                                        .background(Color.Transparent)
                                                        .padding(start = 8.dp, end = 2.dp, top = 2.dp, bottom = 2.dp)
                                                ) {
                                                    Text(
                                                        text = "Swarm",
                                                        fontSize = 11.5.sp,
                                                        fontWeight = FontWeight.Bold,
                                                        color = if (isMultiShellEnabled) activeTheme.accentColor else activeTheme.panelTextPrimary
                                                    )
                                                    Switch(
                                                        checked = isMultiShellEnabled,
                                                        onCheckedChange = { nextVal ->
                                                            isMultiShellEnabled = nextVal
                                                            if (nextVal) activeDuoSlot = 2
                                                            val p = context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                                            p.edit().putBoolean("companion_multi_shell_enabled", nextVal).apply()
                                                            com.example.tinyavatar.TinyAvatar.instance?.multiShellCoordinator?.setMultiShellEnabled(nextVal)
                                                        },
                                                        modifier = Modifier.scale(0.72f)
                                                    )
                                                }
                                            }

                                            // Frosted Liquid-Glass Filter & Sort Bar
                                            Column(
                                                verticalArrangement = Arrangement.spacedBy(6.dp),
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .shadow(elevation = 4.dp, shape = RoundedCornerShape(18.dp), ambientColor = Color.Black.copy(alpha = 0.05f))
                                                    .clip(RoundedCornerShape(18.dp))
                                                    .background(pedestalCardBg)
                                                    .padding(horizontal = 10.dp, vertical = 8.dp)
                                            ) {
                                                Row(
                                                    modifier = Modifier.fillMaxWidth(),
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                                ) {
                                                    val searchWellBg = when (activeTheme) {
                                                        CompanionTheme.GOOGLE_LIGHT -> Color(0xFFE8EEF7)
                                                        CompanionTheme.GOOGLE_DARK -> Color(0xFF0A0E19)
                                                        CompanionTheme.NEON_COSMOS -> Color(0xFF080A16)
                                                    }
                                                    BasicTextField(
                                                        value = shellSearchQuery,
                                                        onValueChange = { shellSearchQuery = it },
                                                        singleLine = true,
                                                        textStyle = TextStyle(color = activeTheme.panelTextPrimary, fontSize = 12.sp),
                                                        cursorBrush = SolidColor(activeTheme.accentColor),
                                                        modifier = Modifier
                                                            .weight(1f)
                                                            .clip(RoundedCornerShape(999.dp))
                                                            .background(searchWellBg)
                                                            .padding(horizontal = 12.dp, vertical = 7.dp),
                                                        decorationBox = { inner ->
                                                            Row(
                                                                verticalAlignment = Alignment.CenterVertically,
                                                                horizontalArrangement = Arrangement.spacedBy(7.dp)
                                                            ) {
                                                                CompanionVectorIcon(
                                                                    name = "search",
                                                                    color = activeTheme.panelTextSecondary,
                                                                    size = 13.dp
                                                                )
                                                                Box(modifier = Modifier.weight(1f)) {
                                                                    if (shellSearchQuery.isEmpty()) {
                                                                        Text("Search...", color = activeTheme.panelTextSecondary, fontSize = 12.sp)
                                                                    }
                                                                    inner()
                                                                }
                                                            }
                                                        }
                                                    )

                                                    // Single-icon directional sort button (zero resting pill fill)
                                                    Box(
                                                        modifier = Modifier
                                                            .size(32.dp)
                                                            .clip(RoundedCornerShape(11.dp))
                                                            .background(Color.Transparent)
                                                            .clickable {
                                                                val nextSort = shellSortState.next()
                                                                shellSortState = nextSort
                                                                CharacterCardPrefsStore.setSortState(context, nextSort)
                                                            },
                                                        contentAlignment = Alignment.Center
                                                    ) {
                                                        DirectionalSortVectorIcon(
                                                            sortState = shellSortState,
                                                            tint = activeTheme.panelTextSecondary
                                                        )
                                                    }
                                                }

                                                // Casing Selector Switcher Chips (Zero Borders, Liquid-Glass Capsules)
                                                Row(
                                                    modifier = Modifier
                                                        .fillMaxWidth()
                                                        .horizontalScroll(rememberScrollState()),
                                                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                                                    verticalAlignment = Alignment.CenterVertically
                                                ) {
                                                    Text(
                                                        text = "Casing:",
                                                        fontSize = 11.sp,
                                                        fontWeight = FontWeight.Bold,
                                                        color = activeTheme.panelTextSecondary,
                                                        modifier = Modifier.padding(end = 2.dp)
                                                    )
                                                    listOf(
                                                        ShellCasingVariant.THEME_ADAPTIVE,
                                                        ShellCasingVariant.SANCTUARY_ALCOVE,
                                                        ShellCasingVariant.LIQUID_PEARL_BUBBLE,
                                                        ShellCasingVariant.ANTIGRAV_DAIS,
                                                        ShellCasingVariant.HEX_STASIS_CHAMBER,
                                                        ShellCasingVariant.CRYSTAL_PRISM
                                                    ).forEach { variant ->
                                                        val isSelected = activeCasingVariant == variant
                                                        Box(
                                                            modifier = Modifier
                                                                .clip(RoundedCornerShape(999.dp))
                                                                .background(
                                                                    if (isSelected) activeTheme.accentColor.copy(alpha = 0.18f)
                                                                    else Color.Transparent
                                                                )
                                                                .clickable {
                                                                    activeCasingVariant = variant
                                                                    CharacterCardPrefsStore.setCasingVariant(context, variant)
                                                                }
                                                                .padding(horizontal = 9.dp, vertical = 4.dp)
                                                        ) {
                                                            Text(
                                                                text = variant.displayName,
                                                                fontSize = 10.5.sp,
                                                                fontWeight = if (isSelected) FontWeight.ExtraBold else FontWeight.Medium,
                                                                color = if (isSelected) activeTheme.accentColor else activeTheme.panelTextSecondary
                                                            )
                                                        }
                                                    }
                                                }

                                                Row(
                                                    modifier = Modifier
                                                        .fillMaxWidth()
                                                        .horizontalScroll(rememberScrollState()),
                                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                                ) {
                                                    ShellFeedStatHelper.CATEGORY_FILTERS.forEach { (catKey, catLabel) ->
                                                        val isSel = shellCategoryFilter == catKey
                                                        Box(
                                                            modifier = Modifier
                                                                .clip(RoundedCornerShape(999.dp))
                                                                .background(Color.Transparent)
                                                                .clickable { shellCategoryFilter = catKey }
                                                                .padding(horizontal = 11.dp, vertical = 5.dp)
                                                        ) {
                                                            Text(
                                                                text = catLabel,
                                                                fontSize = 11.sp,
                                                                fontWeight = if (isSel) FontWeight.ExtraBold else FontWeight.Bold,
                                                                color = if (isSel) activeTheme.accentColor else activeTheme.panelTextSecondary
                                                            )
                                                        }
                                                    }
                                                }
                                            }

                                            // Responsive 2-column grid of cohesive theme-harmonized shell cards
                                            Column(verticalArrangement = Arrangement.spacedBy(11.dp)) {
                                                styles.slots.chunked(2).forEach { rowShells ->
                                                    Row(
                                                        modifier = Modifier.fillMaxWidth(),
                                                        horizontalArrangement = Arrangement.spacedBy(11.dp)
                                                    ) {
                                                        rowShells.forEach { slot ->
                                                            val shell = filteredAndSortedShells.first { it.id == slot.id }
                                                            val isPrimary = profile.selectedShellId == shell.id
                                                            val isPartner = isMultiShellEnabled && secondaryShellId == shell.id
                                                            val isShellDeployedNow = isTinyAvatarRunning && (isPrimary || isPartner)
                                                            val isHighlighted = isPrimary || isPartner

                                                            val shortName = when (shell.id) {
                                                                "toko_shimeji" -> "Toko"
                                                                "luffy_shimeji" -> "Luffy"
                                                                "zero_two_shimeji" -> "Zero Two"
                                                                "antigravity_shimeji" -> "Antigravity"
                                                                "gojo_shimeji" -> "Gojo"
                                                                "roz_shimeji" -> "Roz"
                                                                "jennie_shimeji" -> "Jennie"
                                                                "lisa_shimeji" -> "Lisa"
                                                                "pip_shimeji" -> "Pip"
                                                                "chopper_shimeji" -> "Chopper"
                                                                "sora_shimeji" -> "Sora"
                                                                "cyra_shimeji" -> "Cyra"
                                                                "viper_shimeji" -> "Hina"
                                                                "hinata_shimeji" -> "Hinata"
                                                                "menhera_chan" -> "Kurumi"
                                                                "zoro_shimeji" -> "Zoro"
                                                                "robin_shimeji" -> "Robin"
                                                                "retro_knight" -> "Knight"
                                                                "cosmic_singularity" -> "Cosmic"
                                                                "custom_holo_core" -> "Hologram"
                                                                "vesper_shimeji" -> "Vesper"
                                                                "ignis_shimeji" -> "Ignis"
                                                                "draco_shimeji" -> "Draco"
                                                                "harry_shimeji" -> "Harry"
                                                                "kaori_shimeji" -> "Kaori"
                                                                "korra_shimeji" -> "Korra"
                                                                "draco_24fps_shimeji" -> "Draco 24f"
                                                                "antigravity_ta_24fps_shimeji" -> "Cyber TA 24f"
                                                                "luffy_24fps_shimeji" -> "Luffy 24f"
                                                                "luffy_gear5_24fps_shimeji" -> "Gear 5 24f"
                                                                "rei_ayanami_24fps_shimeji" -> "Rei 24f"
                                                                "antigravity_witch_24fps_shimeji" -> "AG Witch 24f"
                                                                "raven_24fps_shimeji" -> "Raven 24f"
                                                                "kallen_24fps_shimeji" -> "Kallen 24f"
                                                                "cc_24fps_shimeji" -> "C.C. 24f"
                                                                "zero_lelouch_24fps_shimeji" -> "Zero 24f"
                                                                "yor_forger_24fps_shimeji" -> "Yor 24f"
                                                                "lucy_24fps_shimeji" -> "Lucy 24f"
                                                                "lucy_lounge_12fps_shimeji" -> "Lucy 12f"
                                                                "yoruichi_24fps_shimeji" -> "Yoruichi 24f"
                                                                "zero_two_plugsuit_12fps_shimeji" -> "Zero Two Suit"
                                                                else -> shell.name
                                                            }

                                                            val cardSurfaceBrush = when (activeTheme) {
                                                                CompanionTheme.GOOGLE_LIGHT -> {
                                                                    if (isHighlighted) {
                                                                        Brush.verticalGradient(listOf(Color(0xFFFFFFFF), Color(0xFFEEF4FF)))
                                                                    } else {
                                                                        Brush.verticalGradient(listOf(Color(0xFFFFFFFF), Color(0xFFFAFCFF)))
                                                                    }
                                                                }
                                                                CompanionTheme.GOOGLE_DARK -> {
                                                                    if (isHighlighted) {
                                                                        Brush.verticalGradient(listOf(Color(0xFF24345A), Color(0xFF1A2746)))
                                                                    } else {
                                                                        Brush.verticalGradient(listOf(Color(0xFF1A2540), Color(0xFF141D33)))
                                                                    }
                                                                }
                                                                CompanionTheme.NEON_COSMOS -> {
                                                                    if (isHighlighted) {
                                                                        Brush.verticalGradient(listOf(Color(0xFF282250), Color(0xFF1C183A)))
                                                                    } else {
                                                                        Brush.verticalGradient(listOf(Color(0xFF1C1938), Color(0xFF141229)))
                                                                    }
                                                                }
                                                            }

                                                            val cardStagePadColor = when (activeTheme) {
                                                                CompanionTheme.GOOGLE_LIGHT -> Color(0xFF0F172A).copy(alpha = 0.035f)
                                                                CompanionTheme.GOOGLE_DARK -> Color.Black.copy(alpha = 0.24f)
                                                                CompanionTheme.NEON_COSMOS -> Color.Black.copy(alpha = 0.28f)
                                                            }

                                                            val isThisShellLit = CompanionLighting.resolveShellLighting(
                                                                shell.id,
                                                                isLightingEnabled,
                                                                shellLightingOverrides
                                                            )
                                                            var showShellLightingMenu by remember(shell.id) { mutableStateOf(false) }

                                                            StyleCard(slot, styles.choose, Modifier.weight(1f), chrome = activeTheme.chrome) {
                                                                Box(
                                                                    modifier = Modifier
                                                                        .fillMaxWidth()
                                                                        .shadow(
                                                                            elevation = if (isHighlighted) 12.dp else 7.dp,
                                                                            shape = RoundedCornerShape(22.dp),
                                                                            ambientColor = if (isHighlighted) activeTheme.accentColor.copy(alpha = 0.26f) else Color.Black.copy(alpha = 0.18f),
                                                                            spotColor = if (isHighlighted) activeTheme.accentColor.copy(alpha = 0.30f) else Color.Black.copy(alpha = 0.26f)
                                                                        )
                                                                        .clip(RoundedCornerShape(22.dp))
                                                                        .background(cardSurfaceBrush)
                                                                        .combinedClickable(
                                                                            onClick = {
                                                                                if (!isMultiShellEnabled) {
                                                                                    coroutineScope.launch {
                                                                                        val p = context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                                                                        p.edit().putString("selected_shell_id", shell.id).apply()
                                                                                        repository.updateProfile(profile.copy(selectedShellId = shell.id, name = shell.name))
                                                                                    }
                                                                                } else {
                                                                                    secondaryShellId = shell.id
                                                                                    val p = context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                                                                    p.edit().putString("companion_secondary_shell_id", shell.id).apply()
                                                                                    com.example.tinyavatar.TinyAvatar.instance?.multiShellCoordinator?.setSecondaryShellId(shell.id)
                                                                                }
                                                                            },
                                                                            onLongClick = { showShellLightingMenu = true }
                                                                        )
                                                                ) {
                                                                    // Zone 2: #4 Satin Damascus Titanium + Top Specular Rim Catchlight
                                                                    SatinDamascusSurfaceOverlay(theme = activeTheme)

                                                                    Column(
                                                                        horizontalAlignment = Alignment.CenterHorizontally,
                                                                        verticalArrangement = Arrangement.spacedBy(6.dp),
                                                                        modifier = Modifier
                                                                            .fillMaxWidth()
                                                                            .padding(horizontal = 12.dp, vertical = 11.dp)
                                                                    ) {
                                                                        // Top row inside card: Shell Name (top-left) + ● Deployed status pill (top-right)
                                                                        Row(
                                                                            modifier = Modifier.fillMaxWidth(),
                                                                            horizontalArrangement = Arrangement.SpaceBetween,
                                                                            verticalAlignment = Alignment.CenterVertically
                                                                        ) {
                                                                            Row(
                                                                                verticalAlignment = Alignment.CenterVertically,
                                                                                horizontalArrangement = Arrangement.spacedBy(5.dp),
                                                                                modifier = Modifier.weight(1f)
                                                                            ) {
                                                                                if (isHighlighted) {
                                                                                    Box(
                                                                                        modifier = Modifier
                                                                                            .size(5.dp)
                                                                                            .clip(CircleShape)
                                                                                            .background(activeTheme.accentColor)
                                                                                    )
                                                                                }
                                                                                Text(
                                                                                    text = shortName,
                                                                                    color = activeTheme.panelTextPrimary,
                                                                                    fontSize = 11.5.sp,
                                                                                    fontWeight = FontWeight.ExtraBold,
                                                                                    maxLines = 1,
                                                                                    overflow = TextOverflow.Ellipsis
                                                                                )
                                                                            }

                                                                            if (isShellDeployedNow) {
                                                                                Spacer(modifier = Modifier.width(4.dp))
                                                                                Box(
                                                                                    modifier = Modifier
                                                                                        .clip(RoundedCornerShape(999.dp))
                                                                                        .background(EnergyGreen.copy(alpha = 0.16f))
                                                                                        .padding(horizontal = 7.dp, vertical = 2.dp)
                                                                                ) {
                                                                                    Text(
                                                                                        text = "● Deployed",
                                                                                        color = EnergyGreen,
                                                                                        fontSize = 8.5.sp,
                                                                                        fontWeight = FontWeight.ExtraBold
                                                                                    )
                                                                                }
                                                                            }
                                                                        }

                                                                        // Theme-Adaptive Shell Store Casing:
                                                                        // - Light Theme (GOOGLE_LIGHT) -> Option C: Machined Sanctuary Alcove
                                                                        // - Dark Themes (GOOGLE_DARK, NEON_COSMOS) -> Option B: Refractive Liquid-Pearl Bubble
                                                                        GhostShellAdaptiveShellCasing(
                                                                            shellId = shell.id,
                                                                            theme = activeTheme,
                                                                            cardStagePadColor = cardStagePadColor,
                                                                            isHighlighted = isHighlighted,
                                                                            isLit = isThisShellLit,
                                                                            pedestalTicks = pedestalTicks,
                                                                            casingVariant = activeCasingVariant
                                                                        )

                                                                        // Centered non-blocking Deploy / Recall pill beneath feet
                                                                        Box(
                                                                            modifier = Modifier
                                                                                .clip(RoundedCornerShape(999.dp))
                                                                                .background(
                                                                                    if (isShellDeployedNow) Color(0xFFEF4444).copy(alpha = 0.14f)
                                                                                    else Color(0xFF4F46E5)
                                                                                )
                                                                                .clickable {
                                                                                    if (!isMultiShellEnabled) {
                                                                                        coroutineScope.launch {
                                                                                            val p = context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                                                                            p.edit().putString("selected_shell_id", shell.id).apply()
                                                                                            repository.updateProfile(profile.copy(selectedShellId = shell.id, name = shell.name))
                                                                                        }
                                                                                        if (!isShellDeployedNow || isTinyAvatarRunning) {
                                                                                            toggleDeployRecall()
                                                                                        }
                                                                                    } else {
                                                                                        secondaryShellId = shell.id
                                                                                        val p = context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                                                                        p.edit().putString("companion_secondary_shell_id", shell.id).apply()
                                                                                        com.example.tinyavatar.TinyAvatar.instance?.multiShellCoordinator?.setSecondaryShellId(shell.id)
                                                                                        if (!isTinyAvatarRunning) toggleDeployRecall()
                                                                                    }
                                                                                }
                                                                                .padding(horizontal = 13.dp, vertical = 4.dp)
                                                                        ) {
                                                                            Text(
                                                                                text = if (isShellDeployedNow) "Recall" else "Deploy",
                                                                                fontSize = 10.sp,
                                                                                fontWeight = FontWeight.ExtraBold,
                                                                                color = if (isShellDeployedNow) Color(0xFFEF4444) else Color.White
                                                                            )
                                                                        }

                                                                        // Footer: [download] count · relDate (bottom-left) + chromeless edit Character Card (bottom-right)
                                                                        Row(
                                                                            modifier = Modifier.fillMaxWidth(),
                                                                            horizontalArrangement = Arrangement.SpaceBetween,
                                                                            verticalAlignment = Alignment.CenterVertically
                                                                        ) {
                                                                            Row(
                                                                                verticalAlignment = Alignment.CenterVertically,
                                                                                horizontalArrangement = Arrangement.spacedBy(3.dp),
                                                                                modifier = Modifier.weight(1f)
                                                                            ) {
                                                                                CompanionVectorIcon(
                                                                                    name = "download",
                                                                                    color = activeTheme.panelTextSecondary.copy(alpha = 0.80f),
                                                                                    size = 10.dp
                                                                                )
                                                                                Text(
                                                                                    text = "${ShellFeedStatHelper.compactDownloads(shell)} · ${ShellFeedStatHelper.relativeReleaseDate(shell.id)}",
                                                                                    color = activeTheme.panelTextSecondary.copy(alpha = 0.80f),
                                                                                    fontSize = 9.sp,
                                                                                    fontWeight = FontWeight.SemiBold,
                                                                                    maxLines = 1,
                                                                                    overflow = TextOverflow.Ellipsis
                                                                                )
                                                                            }

                                                                            Box(
                                                                                modifier = Modifier
                                                                                    .size(22.dp)
                                                                                    .clip(RoundedCornerShape(7.dp))
                                                                                    .background(Color.Transparent)
                                                                                    .clickable { openInlineCharacterCard(shell.id) },
                                                                                contentAlignment = Alignment.Center
                                                                            ) {
                                                                                CompanionVectorIcon(
                                                                                    name = "pencil",
                                                                                    color = activeTheme.panelTextSecondary,
                                                                                    size = 11.dp
                                                                                )
                                                                            }
                                                                        }
                                                                    }

                                                                    DropdownMenu(
                                                                        expanded = showShellLightingMenu,
                                                                        onDismissRequest = { showShellLightingMenu = false },
                                                                        modifier = Modifier.background(activeTheme.panelBg.copy(alpha = 0.96f))
                                                                    ) {
                                                                        DropdownMenuItem(
                                                                            text = {
                                                                                Text(
                                                                                    text = if (isThisShellLit) "Turn Off Shell Lighting" else "Turn On Shell Lighting",
                                                                                    color = activeTheme.panelTextPrimary,
                                                                                    fontSize = 12.sp,
                                                                                    fontWeight = FontWeight.SemiBold
                                                                                )
                                                                            },
                                                                            onClick = {
                                                                                val nextLit = !isThisShellLit
                                                                                val updated = CompanionLighting.withShellOverride(
                                                                                    shellLightingOverrides,
                                                                                    shell.id,
                                                                                    nextLit
                                                                                )
                                                                                shellLightingOverrides = updated
                                                                                context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                                                                                    .edit()
                                                                                    .putString(
                                                                                        CompanionLighting.PREF_KEY_SHELL_OVERRIDES,
                                                                                        CompanionLighting.serializeOverrides(updated)
                                                                                    )
                                                                                    .apply()
                                                                                showShellLightingMenu = false
                                                                            }
                                                                        )
                                                                    }
                                                                }
                                                            }
                                                        }
                                                        if (rowShells.size == 1) {
                                                            Spacer(modifier = Modifier.weight(1f))
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                    }
                }
                }
                if (phone && !keyboard) {
                    val panels = listOf("HOME", "CHAT", "LABS", "SETTINGS")
                    val destination = when (val panel = if (activePanel == "CHARCARD") charCardReturnPanel else activePanel) {
                        "SHELLDEX" -> "HOME"
                        "PROFILE" -> "SETTINGS"
                        else -> panel
                    }
                    PhoneDock(dock, panels.indexOf(destination),
                        phoneBg, activeTheme.chrome) {
                        stageControls = false
                        if (it == 0 && activePanel == "HOME") shellsHomeTap++
                        activePanel = panels[it]
                    }
                }
                }
            }

            com.example.ui.components.DeveloperOverlayHUD(
                visible = showDevHud,
                onClose = {
                    showDevHud = false
                    context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
                        .edit().putBoolean("developer_overlay_hud", false).apply()
                },
                theme = activeTheme,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(bottom = 24.dp)
            )

            // NUX Tutorial Dialog with Animated Minimal SVG
            if (showNuxDialog) {
                androidx.compose.ui.window.Dialog(
                    onDismissRequest = { showNuxDialog = false }
                ) {
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        shape = RoundedCornerShape(24.dp),
                        colors = CardDefaults.cardColors(
                            containerColor = if (activeTheme == CompanionTheme.GOOGLE_LIGHT) Color.White else Color(0xFF1E1A3C)
                        ),
                        elevation = CardDefaults.cardElevation(defaultElevation = 8.dp)
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(24.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(16.dp)
                        ) {
                            Text(
                                text = "Take your shell with you",
                                fontSize = 18.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = activeTheme.panelTextPrimary,
                                textAlign = TextAlign.Center
                            )

                            MinimalTutorialAnimatedSvg(theme = activeTheme)

                            Text(
                                text = "Allow GhostShell to display over other apps. Your shell can join you on the home screen, too. Tap it for tools or drag it to move.",
                                fontSize = 13.sp,
                                color = activeTheme.panelTextSecondary,
                                textAlign = TextAlign.Center,
                                lineHeight = 18.sp,
                                fontWeight = FontWeight.Medium
                            )

                            Spacer(modifier = Modifier.height(4.dp))

                            Column(
                                modifier = Modifier.fillMaxWidth(),
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Button(
                                    onClick = {
                                        sharedPrefs.edit().putBoolean("nux_deploy_completed", true).apply()
                                        nuxDeployCompleted = true
                                        showNuxDialog = false

                                        // Start permission settings / service flow
                                        val isNowGranted = com.example.util.PermissionUtil.canDrawOverlaysQuietly(context)
                                        isOverlayGranted = isNowGranted
                                        if (!isNowGranted) {
                                            openSettingsForOverlay(context)
                                        } else {
                                            startTinyAvatarService(context)
                                            isTinyAvatarRunning = true
                                        }
                                    },
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = activeTheme.accentColor
                                    ),
                                    shape = CircleShape,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(48.dp)
                                ) {
                                    Text(
                                        text = if (isOverlayGranted) "Deploy" else "Allow access",
                                        color = Color.White,
                                        fontWeight = FontWeight.ExtraBold,
                                        fontSize = 13.sp,
                                        maxLines = 1
                                    )
                                }

                                TextButton(
                                    onClick = { showNuxDialog = false },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(40.dp)
                                ) {
                                    Text(
                                        text = "Cancel",
                                        color = activeTheme.panelTextSecondary,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.sp,
                                        maxLines = 1
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

private class OvalShapeHack : androidx.compose.ui.graphics.Shape {
    override fun createOutline(
        size: androidx.compose.ui.geometry.Size,
        layoutDirection: androidx.compose.ui.unit.LayoutDirection,
        density: androidx.compose.ui.unit.Density
    ): androidx.compose.ui.graphics.Outline {
        val path = androidx.compose.ui.graphics.Path().apply {
            addOval(androidx.compose.ui.geometry.Rect(0f, 0f, size.width, size.height))
        }
        return androidx.compose.ui.graphics.Outline.Generic(path)
    }
}

private fun isServiceRunning(context: Context, serviceClass: Class<*>): Boolean {
    return com.example.tinyavatar.TinyAvatar.isDeployed()
}

private fun openSettingsForOverlay(context: Context) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:${context.packageName}")
        ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }
}

private fun startTinyAvatarService(context: Context) {
    val intent = Intent(context, TinyAvatar::class.java)
    try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(intent)
        } else {
            context.startService(intent)
        }
    } catch (e: Exception) {
        Log.e("DashboardScreen", "Failed to start TinyAvatar service: ${e.message}", e)
    }
}

@Composable
fun SecretMindwaveVisualizer(
    theme: CompanionTheme,
    modifier: Modifier = Modifier
) {
    val infiniteTransition = rememberInfiniteTransition(label = "WaveAnimation")
    val phase by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = (2f * Math.PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(2200, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "WavePhase"
    )

    Column(
        modifier = modifier
            .fillMaxWidth()
            .shadow(elevation = 6.dp, shape = RoundedCornerShape(16.dp))
            .clip(RoundedCornerShape(16.dp))
            .background(theme.panelBg.copy(alpha = 0.85f))
            .padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column {
                Text(
                    text = "QUANTUM MIND-SYNC SYNAPSE",
                    fontSize = 10.sp,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Black,
                    color = theme.accentColor,
                    letterSpacing = 1.sp
                )
                Text(
                    text = "Companion Cognitive Alignment Frequency",
                    fontSize = 11.sp,
                    color = theme.panelTextSecondary
                )
            }
            Box(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(EnergyGreen.copy(alpha = 0.15f))
                    .padding(horizontal = 8.dp, vertical = 4.dp)
            ) {
                Text("SYNC ACTIVE", color = EnergyGreen, fontSize = 9.sp, fontWeight = FontWeight.Bold)
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        // Canvas for animated smooth wave
        androidx.compose.foundation.Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(60.dp)
        ) {
            val width = size.width
            val height = size.height
            val midY = height / 2f
            val path = androidx.compose.ui.graphics.Path()

            path.moveTo(0f, midY)
            for (x in 0..width.toInt() step 5) {
                val relativeX = x.toFloat() / width
                val angle = relativeX * 3f * Math.PI.toFloat() + phase
                val y = midY + Math.sin(angle.toDouble()).toFloat() * 20f * (1f - relativeX) * (relativeX) * 4f
                path.lineTo(x.toFloat(), y)
            }

            drawPath(
                path = path,
                color = theme.accentColor,
                style = androidx.compose.ui.graphics.drawscope.Stroke(
                    width = 3.dp.toPx(),
                    pathEffect = androidx.compose.ui.graphics.PathEffect.cornerPathEffect(4f)
                )
            )

            // Complementary wave
            val path2 = androidx.compose.ui.graphics.Path()
            path2.moveTo(0f, midY)
            for (x in 0..width.toInt() step 5) {
                val relativeX = x.toFloat() / width
                val angle = relativeX * 4f * Math.PI.toFloat() - phase * 1.2f
                val y = midY + Math.sin(angle.toDouble()).toFloat() * 12f * (1f - relativeX) * (relativeX) * 4f
                path2.lineTo(x.toFloat(), y)
            }
            drawPath(
                path = path2,
                color = if (theme == CompanionTheme.GOOGLE_LIGHT) Color(0xFF34A853) else Color(0xFF00E5FF),
                style = androidx.compose.ui.graphics.drawscope.Stroke(
                    width = 1.5.dp.toPx(),
                    pathEffect = androidx.compose.ui.graphics.PathEffect.cornerPathEffect(4f)
                )
            )
        }

        Spacer(modifier = Modifier.height(10.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Carrier: 428.12 THz • Harmonics: Stable",
                fontSize = 9.sp,
                fontFamily = FontFamily.Monospace,
                color = theme.panelTextSecondary
            )
            Text(
                text = "99.8% Sync",
                fontSize = 9.sp,
                fontWeight = FontWeight.Bold,
                color = EnergyGreen
            )
        }
    }
}
