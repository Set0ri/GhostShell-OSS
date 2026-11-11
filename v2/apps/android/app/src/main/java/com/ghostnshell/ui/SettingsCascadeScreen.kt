package com.ghostnshell.ui

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import androidx.compose.foundation.Image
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Cancel
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.CloudDownload
import androidx.compose.material.icons.rounded.Layers
import androidx.compose.material.icons.rounded.Memory
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.Speed
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.ShellCatalogData
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numDouble
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.obj
import com.ghostnshell.engine.optStr
import com.ghostnshell.engine.str
import com.ghostnshell.overlay.SpriteAssetRenderer
import java.util.Locale
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun SettingsCascadeScreen(
    engineHandle: Long,
    activeThemeName: String = "Obsidian",
    onThemeChanged: (String) -> Unit = {},
) {
    val context = LocalContext.current
    val spriteRenderer = remember(context) { SpriteAssetRenderer(context) }
    val theme = LocalGhostTheme.current
    val scope = rememberCoroutineScope()
    var selectedTier by remember { mutableStateOf("system") }
    var targetShellId by remember { mutableStateOf("aria") }
    var cascadeResp by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var onboardingState by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var gemmaBanner by remember { mutableStateOf("") }
    var customFps by remember { mutableStateOf("60") }
    var customHz by remember { mutableStateOf("120") }
    var customConc by remember { mutableStateOf("4") }

    var primarySize by remember { mutableFloatStateOf(0.50f) }
    var secondarySize by remember { mutableFloatStateOf(0.50f) }
    var perShellSize by remember { mutableFloatStateOf(0.50f) }
    var hoverModalEnabled by remember { mutableStateOf(true) }
    var doNotDisturb by remember { mutableStateOf(false) }
    var hasPerShellSizeOverride by remember { mutableStateOf(false) }
    var perShellLightingOn by remember { mutableStateOf(true) }
    var paceMul by remember { mutableFloatStateOf(1.0f) }
    var gravityScale by remember { mutableFloatStateOf(1.0f) }
    var bounceRestitution by remember { mutableFloatStateOf(0.42f) }
    var floorFriction by remember { mutableFloatStateOf(0.88f) }
    var autoItemSpawn by remember { mutableStateOf(false) }
    var itemSpawnSecs by remember { mutableIntStateOf(20) }
    var localSandbox by remember { mutableStateOf(false) }
    var focusPrioritiesDraft by remember { mutableStateOf("") }
    var initializedFocus by remember { mutableStateOf(false) }

    var knownCatalogIds by remember { mutableStateOf<Set<String>>(emptySet()) }
    var aiHubModels by remember { mutableStateOf<List<Pair<String, String>>>(emptyList()) }

    fun resolveUiShellKey(raw: String): String {
        return ShellCatalogData.canonicalizeShellId(raw, knownCatalogIds)
    }

    fun reload() {
        val catShells = (NativeEngine.executeRpcMap(engineHandle, "catalog.list_shells")["shells"] as? List<*>).orEmpty()
        val fetchedIds = catShells.mapNotNull { (it as? Map<*, *>)?.get("id")?.toString() }.toSet()
        if (fetchedIds.isNotEmpty()) {
            knownCatalogIds = fetchedIds
        }
        val hubRes = NativeEngine.executeRpcMap(engineHandle, "ai.get_hub_state")
        val parsedHubModels = LinkedHashMap<String, String>()
        (hubRes.arr("models").orEmpty()).forEach { raw ->
            val m = raw as? Map<*, *> ?: return@forEach
            val mid = m["id"]?.toString()?.trim().orEmpty()
            if (mid.isNotEmpty()) {
                val label = m["name"]?.toString()?.trim().takeUnless { it.isNullOrEmpty() } ?: mid
                parsedHubModels[mid] = label
            }
        }
        (hubRes.arr("providers").orEmpty()).forEach { pRaw ->
            val p = pRaw as? Map<*, *> ?: return@forEach
            ((p["models"] as? List<*>).orEmpty()).forEach { raw ->
                val m = raw as? Map<*, *> ?: return@forEach
                val mid = m["id"]?.toString()?.trim().orEmpty()
                if (mid.isNotEmpty() && !parsedHubModels.containsKey(mid)) {
                    val label = m["name"]?.toString()?.trim().takeUnless { it.isNullOrEmpty() } ?: mid
                    parsedHubModels[mid] = label
                }
            }
        }
        aiHubModels = parsedHubModels.entries.map { it.key to it.value }
        val normTarget = ShellCatalogData.canonicalizeShellId(targetShellId, if (fetchedIds.isNotEmpty()) fetchedIds else knownCatalogIds)
        val r = NativeEngine.executeRpcMap(
            engineHandle,
            "settings.get_cascade",
            mapOf("main_shell_id" to "antigravity", "companion_id" to normTarget),
        )
        cascadeResp = r
        onboardingState = NativeEngine.executeRpcMap(engineHandle, "onboarding.get_state")
        r.optStr("theme")?.takeIf { it.isNotBlank() }?.let { rawTheme ->
            val resolvedName = GhostThemeSpec.byName(rawTheme).name
            if (!resolvedName.equals(activeThemeName, ignoreCase = true)) {
                onThemeChanged(resolvedName)
            }
        }
        val pm = r.obj("performance_mode").orEmpty()
        customFps = pm.numInt("target_fps", 60).toString()
        customHz = pm.numInt("physics_hz", 60).toString()
        customConc = pm.numInt("max_concurrency", 4).toString()

        val cObj = r.obj("cascade").orEmpty()
        primarySize = cObj.numDouble("primary_size_scale", 0.50).toFloat().coerceIn(0.01f, 2.50f)
        secondarySize = cObj.numDouble("secondary_size_scale", 0.50).toFloat().coerceIn(0.01f, 2.50f)
        hoverModalEnabled = cObj.bool("hover_modal_enabled", r.bool("hover_modal_enabled", true))
        doNotDisturb = cObj.bool("do_not_disturb", r.bool("do_not_disturb", false))
        val psMap = cObj.obj("per_shell_size_scales").orEmpty()
        val rawPs = (psMap[targetShellId] as? Number)?.toFloat() ?: (psMap[normTarget] as? Number)?.toFloat()
        hasPerShellSizeOverride = rawPs != null
        perShellSize = (rawPs ?: secondarySize).coerceIn(0.01f, 2.50f)
        val loMap = cObj.obj("per_shell_lighting_overrides").orEmpty()
        val globalLight = pm.bool("lighting_enabled", true)
        perShellLightingOn = (loMap[targetShellId] as? Boolean) ?: (loMap[normTarget] as? Boolean) ?: globalLight
        paceMul = cObj.numDouble("pace_multiplier", 1.0).toFloat().coerceIn(0.25f, 2.00f)
        gravityScale = cObj.numDouble("gravity_scale", 1.0).toFloat().coerceIn(0.50f, 3.00f)
        bounceRestitution = cObj.numDouble("bounce_restitution", 0.42).toFloat().coerceIn(0.10f, 0.95f)
        floorFriction = cObj.numDouble("floor_friction", 0.88).toFloat().coerceIn(0.70f, 0.99f)
        autoItemSpawn = cObj.bool("auto_item_spawn_enabled", false)
        itemSpawnSecs = cObj.numInt("item_spawn_interval_secs", 20).coerceIn(5, 60)
        localSandbox = cObj.bool("local_sandbox_capture", false)
        if (!initializedFocus) {
            focusPrioritiesDraft = cObj.str("user_focus_priorities", "")
            initializedFocus = true
        }
    }

    LaunchedEffect(engineHandle, targetShellId) {
        reload()
    }

    val gemmaStatus = onboardingState.str("status", "NotInstalled")
    val gemmaProgress = onboardingState.numDouble("progress_percent", 0.0).toFloat().coerceIn(0f, 100f)
    LaunchedEffect(engineHandle, gemmaStatus) {
        while (gemmaStatus == "Downloading") {
            delay(400L)
            val polled = NativeEngine.executeRpcAsync(engineHandle, "onboarding.get_state")
            onboardingState = polled
            val ns = polled.str("status")
            if (ns == "VerifiedReady") {
                gemmaBanner = "Local Gemma 2B verified on disk."
                break
            } else if (ns == "Failed") {
                gemmaBanner = polled.str("last_error", "Download failed.")
                break
            } else if (ns != "Downloading") {
                break
            }
        }
    }

    val cascade = cascadeResp.obj("cascade").orEmpty()
    val resolvedMain = cascadeResp.obj("resolved_preview")?.obj("main_shell").orEmpty()
    val resolvedOther = cascadeResp.obj("resolved_preview")?.obj("other_shell").orEmpty()
    val perfMap = cascadeResp.obj("performance_mode").orEmpty()
    val perfModeName = perfMap.str("mode", "Balanced")
    val lightingOn = perfMap.bool("lighting_enabled", true)
    val hardwareBoost = perfMap.bool("hardware_boost", false)

    val sysObj = cascade.obj("system").orEmpty()
    val userDisplayName = resolveCascadeUserDisplayName(cascade)
    var userNameDraft by remember { mutableStateOf(userDisplayName) }
    var lastSyncedUserName by remember { mutableStateOf(userDisplayName) }
    if (userDisplayName != lastSyncedUserName) {
        lastSyncedUserName = userDisplayName
        if (userNameDraft.trim() != userDisplayName) {
            userNameDraft = userDisplayName
        }
    }
    val normTarget = resolveUiShellKey(targetShellId)
    val otherShellsObj = cascade.obj("other_shells")
    val activeProfile: Map<String, Any?> = when (selectedTier) {
        "system" -> mapOf(
            "chat_ai" to (sysObj["default_chat_ai"] ?: "Default"),
            "speech_cadence" to sysObj.str("default_speech_cadence", "Default"),
            "physical_behavior" to (sysObj["default_physical_behavior"] ?: "Default"),
            "chat_display_mode" to sysObj.str("default_chat_display_mode", "NotificationBubble"),
            "model_override" to (sysObj.optStr("default_model_override") ?: ""),
        )
        "main_shell" -> cascade.obj("main_shell").orEmpty()
        "other_shells" -> cascade.obj("other_shells_default").orEmpty()
        else -> (otherShellsObj?.obj(targetShellId) ?: otherShellsObj?.obj(normTarget)).orEmpty()
    }
    val activeModelOverride = activeProfile.optStr("model_override")?.trim().orEmpty()

    val rawChatField = activeProfile["chat_ai"]
    val activeChatMode = when (rawChatField) {
        is String -> rawChatField
        is Map<*, *> -> if (rawChatField.containsKey("Custom")) "Custom" else "Default"
        else -> "Default"
    }
    val rawPhysField = activeProfile["physical_behavior"]
    val activePhysMode = when (rawPhysField) {
        is String -> rawPhysField
        is Map<*, *> -> if (rawPhysField.containsKey("Random")) "Random" else "Default"
        else -> "Default"
    }
    val customChatMap = (rawChatField as? Map<*, *>)?.get("Custom") as? Map<*, *>
    fun normalizeTriggerLabel(raw: String?): String = when {
        raw == null || raw.isBlank() -> ""
        raw.equals("api", ignoreCase = true) -> "API"
        else -> raw
    }
    val curInitialTrigger = normalizeTriggerLabel(customChatMap?.get("initial")?.toString()).ifEmpty { "Phrase" }
    val curFollowUpTrigger = normalizeTriggerLabel(customChatMap?.get("follow_up")?.toString()).ifEmpty { "Generative" }

    fun formatChatRoute(raw: Any?): String = when (raw) {
        is String -> raw
        is Map<*, *> -> {
            val cm = raw["Custom"] as? Map<*, *>
            if (cm != null) "Custom(${cm["initial"]}->${cm["follow_up"]})" else "Custom"
        }
        else -> "Generative"
    }

    fun updateField(key: String, value: Any) {
        val payload = if (key == "chat_ai" && value == "Custom") {
            mapOf(
                "tier" to selectedTier,
                "companion_id" to normTarget,
                "chat_ai" to mapOf("Custom" to mapOf("initial" to curInitialTrigger, "follow_up" to curFollowUpTrigger)),
                "custom_initial" to curInitialTrigger,
                "custom_follow_up" to curFollowUpTrigger,
            )
        } else {
            mapOf("tier" to selectedTier, "companion_id" to normTarget, key to value)
        }
        NativeEngine.executeRpcMap(
            engineHandle,
            "settings.update_cascade",
            payload,
        )
        reload()
    }

    val overlayGranted = remember(cascadeResp) { runCatching { Settings.canDrawOverlays(context) }.getOrDefault(false) }
    val micGranted = remember(cascadeResp) {
        ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // 1. 8 Liquid-Glass Themes (including GoogleLight, Catppuccin & DarkGlass)
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(text = "8 Liquid-Glass Ambient Themes", color = GhostGlassPalette.TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    for (spec in GhostThemeSpec.ALL_THEMES) {
                        GlassPillButton(
                            text = spec.name,
                            icon = Icons.Rounded.Palette,
                            selected = GhostThemeSpec.byName(activeThemeName) == spec,
                            onClick = {
                                NativeEngine.executeRpcMap(engineHandle, "theme.set", mapOf("theme" to spec.name))
                                GhostThemeBus.notifyThemeChanged(spec.name)
                                onThemeChanged(spec.name)
                                reload()
                            },
                        )
                    }
                }
            }
        }

        // 2. Companion Size (60dp Default + 75%/100%/145% Presets), Hover Modal & Physics Dynamics Card
        val canonicalSizePresets = listOf(
            "75% (45dp)" to 0.375f,
            "100% (60dp)" to 0.50f,
            "145% (87dp)" to 0.725f,
        )
        fun formatShellSizeLabel(scale: Float): String {
            val dpVal = kotlin.math.round(120f * scale).toInt()
            val relPct = kotlin.math.round((scale / 0.50f) * 100f).toInt()
            return "${relPct}% (${dpVal}dp)"
        }
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(text = "Companion Size (60dp Default) & Shell Chrome", color = GhostGlassPalette.TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                        Text(text = "On-Hover Shell Modal", color = GhostGlassPalette.TextPrimary, fontSize = 13.5.sp)
                        Text(text = "Minimal status & combined unread pill on stylus/mouse hover.", color = GhostGlassPalette.TextMuted, fontSize = 11.5.sp)
                    }
                    GlassToggleSwitch(
                        checked = hoverModalEnabled,
                        onCheckedChange = { next ->
                            hoverModalEnabled = next
                            NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("hover_modal_enabled" to next))
                        },
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                        Text(text = "Do Not Disturb", color = GhostGlassPalette.TextPrimary, fontSize = 13.5.sp)
                        Text(text = "Turn off notification bubble and autonomous companion messages.", color = GhostGlassPalette.TextMuted, fontSize = 11.5.sp)
                    }
                    GlassToggleSwitch(
                        checked = doNotDisturb,
                        onCheckedChange = { next ->
                            doNotDisturb = next
                            NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("do_not_disturb" to next))
                        },
                    )
                }

                GlassSlider(
                    label = "Primary Mascot Size",
                    valueText = formatShellSizeLabel(primarySize),
                    value = primarySize,
                    valueRange = 0.01f..2.50f,
                    onValueChange = { next ->
                        primarySize = next
                        NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("primary_size_scale" to next))
                    },
                )
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    for ((presetLabel, presetScale) in canonicalSizePresets) {
                        GlassPillButton(
                            text = presetLabel,
                            selected = kotlin.math.abs(primarySize - presetScale) < 0.015f,
                            onClick = {
                                primarySize = presetScale
                                NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("primary_size_scale" to presetScale))
                            },
                        )
                    }
                }

                GlassSlider(
                    label = "Partner / Swarm Mascot Size",
                    valueText = formatShellSizeLabel(secondarySize),
                    value = secondarySize,
                    valueRange = 0.01f..2.50f,
                    onValueChange = { next ->
                        secondarySize = next
                        NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("secondary_size_scale" to next))
                    },
                )
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    for ((presetLabel, presetScale) in canonicalSizePresets) {
                        GlassPillButton(
                            text = "Partner $presetLabel",
                            selected = kotlin.math.abs(secondarySize - presetScale) < 0.015f,
                            onClick = {
                                secondarySize = presetScale
                                NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("secondary_size_scale" to presetScale))
                            },
                        )
                    }
                }

                val normPreviewShell = resolveUiShellKey(targetShellId)
                GlassSlider(
                    label = "Per-Shell Size Override ($normPreviewShell)",
                    valueText = if (hasPerShellSizeOverride) formatShellSizeLabel(perShellSize) else "Inherit (${formatShellSizeLabel(perShellSize)})",
                    value = perShellSize,
                    valueRange = 0.01f..2.50f,
                    onValueChange = { next ->
                        perShellSize = next
                        hasPerShellSizeOverride = true
                        NativeEngine.executeRpcMap(
                            engineHandle,
                            "settings.update_cascade",
                            mapOf("tier" to "other_shell", "companion_id" to normPreviewShell, "shell_id" to normPreviewShell, "shell_size_scale" to next, "size_scale" to next),
                        )
                    },
                )
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    for ((presetLabel, presetScale) in canonicalSizePresets) {
                        GlassPillButton(
                            text = "Shell $presetLabel",
                            selected = hasPerShellSizeOverride && kotlin.math.abs(perShellSize - presetScale) < 0.015f,
                            onClick = {
                                perShellSize = presetScale
                                hasPerShellSizeOverride = true
                                NativeEngine.executeRpcMap(
                                    engineHandle,
                                    "settings.update_cascade",
                                    mapOf("tier" to "other_shell", "companion_id" to normPreviewShell, "shell_id" to normPreviewShell, "shell_size_scale" to presetScale, "size_scale" to presetScale),
                                )
                            },
                        )
                    }
                    if (hasPerShellSizeOverride) {
                        GlassPillButton(
                            text = "Reset Shell Scale",
                            selected = false,
                            onClick = {
                                hasPerShellSizeOverride = false
                                perShellSize = secondarySize
                                NativeEngine.executeRpcMap(
                                    engineHandle,
                                    "settings.update_cascade",
                                    mapOf("tier" to "other_shell", "companion_id" to normPreviewShell, "shell_id" to normPreviewShell, "reset_shell_size" to true),
                                )
                            },
                        )
                    }
                }

                // Live Scale & Living Light Stage Preview Card
                val activePreviewScale = if (selectedTier == "other_shell") perShellSize else primarySize
                val previewBoxDp = (120f * activePreviewScale).coerceIn(16f, 180f).dp
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(theme.cardElevated)
                        .padding(12.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = "Live Scale & Lighting Preview (${formatShellSizeLabel(activePreviewScale)})",
                            color = GhostGlassPalette.TextSecondary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium,
                        )
                        GlassPillButton(
                            text = if (perShellLightingOn) "Shell Light: ON" else "Shell Light: OFF",
                            selected = perShellLightingOn,
                            onClick = {
                                val nextLight = !perShellLightingOn
                                perShellLightingOn = nextLight
                                NativeEngine.executeRpcMap(
                                    engineHandle,
                                    "settings.update_cascade",
                                    mapOf("shell_lighting_id" to normPreviewShell, "shell_lighting_enabled" to nextLight),
                                )
                            },
                        )
                    }
                    val previewBmp = remember(normPreviewShell) { spriteRenderer.loadPreviewBitmap(normPreviewShell) }
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(188.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        if (perShellLightingOn) {
                            Box(
                                modifier = Modifier
                                    .size(previewBoxDp * 1.18f)
                                    .clip(CircleShape)
                                    .background(theme.ambientGlowA),
                            )
                        }
                        Box(
                            modifier = Modifier
                                .size(previewBoxDp)
                                .clip(RoundedCornerShape(16.dp))
                                .background(theme.accentPrimary.copy(alpha = 0.22f)),
                            contentAlignment = Alignment.Center,
                        ) {
                            if (previewBmp != null && !previewBmp.isRecycled) {
                                Image(
                                    bitmap = previewBmp.asImageBitmap(),
                                    contentDescription = normPreviewShell,
                                    modifier = Modifier.fillMaxSize().padding(4.dp),
                                    contentScale = ContentScale.Fit,
                                )
                            } else {
                                Text(
                                    text = normPreviewShell.take(3).uppercase(Locale.US),
                                    color = GhostGlassPalette.TextPrimary,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                )
                            }
                        }
                    }
                }

                GlassSlider(
                    label = "Movement Pace Multiplier",
                    valueText = String.format(Locale.US, "%.2fx", paceMul),
                    value = paceMul,
                    valueRange = 0.25f..2.00f,
                    onValueChange = { next ->
                        paceMul = next
                        NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("pace_multiplier" to next))
                    },
                )

                GlassSlider(
                    label = "Gravity Scale",
                    valueText = String.format(Locale.US, "%.2fG", gravityScale),
                    value = gravityScale,
                    valueRange = 0.50f..3.00f,
                    onValueChange = { next ->
                        gravityScale = next
                        NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("gravity_scale" to next))
                    },
                )

                GlassSlider(
                    label = "Wall & Floor Bounce Restitution",
                    valueText = String.format(Locale.US, "%.2f", bounceRestitution),
                    value = bounceRestitution,
                    valueRange = 0.10f..0.95f,
                    onValueChange = { next ->
                        bounceRestitution = next
                        NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("bounce_restitution" to next))
                    },
                )

                GlassSlider(
                    label = "Floor Friction",
                    valueText = String.format(Locale.US, "%.2f", floorFriction),
                    value = floorFriction,
                    valueRange = 0.70f..0.99f,
                    onValueChange = { next ->
                        floorFriction = next
                        NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("floor_friction" to next))
                    },
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                        Text(text = "Autonomous Foraging Item Spawner", color = GhostGlassPalette.TextPrimary, fontSize = 13.5.sp)
                        Text(text = "Periodically drops pirate meat, coins & treats on stage.", color = GhostGlassPalette.TextMuted, fontSize = 11.5.sp)
                    }
                    GlassToggleSwitch(
                        checked = autoItemSpawn,
                        onCheckedChange = { next ->
                            autoItemSpawn = next
                            NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("auto_item_spawn_enabled" to next))
                        },
                    )
                }

                if (autoItemSpawn) {
                    GlassSlider(
                        label = "Item Spawn Interval",
                        valueText = "${itemSpawnSecs}s",
                        value = itemSpawnSecs.toFloat(),
                        valueRange = 5f..60f,
                        onValueChange = { next ->
                            val secs = next.toInt().coerceIn(5, 60)
                            itemSpawnSecs = secs
                            NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("item_spawn_interval_secs" to secs))
                        },
                    )
                }
            }
        }

        // 3. Non-Clobbering 3-Tier Settings Cascade + Model Override + User Focus Priorities
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(text = "Non-Clobbering 3-Tier Settings Cascade", color = GhostGlassPalette.TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                Text(text = "Updating System never overwrites explicit Main or Other Shell overrides ('Default' inherits cleanly).", color = GhostGlassPalette.TextSecondary, fontSize = 12.sp)

                GlassTextField(
                    value = userNameDraft,
                    onValueChange = { next ->
                        userNameDraft = next
                        val effective = next.trim().ifEmpty { "Explorer" }
                        lastSyncedUserName = effective
                        NativeEngine.executeRpcMap(
                            engineHandle,
                            "settings.update_cascade",
                            mapOf("tier" to selectedTier, "companion_id" to targetShellId, "user_display_name" to next),
                        )
                    },
                    labelText = "User Display Name ({{user}})",
                    modifier = Modifier.fillMaxWidth(),
                )

                GlassTextField(
                    value = focusPrioritiesDraft,
                    onValueChange = { next ->
                        focusPrioritiesDraft = next
                        NativeEngine.executeRpcMap(
                            engineHandle,
                            "settings.update_cascade",
                            mapOf("user_focus_priorities" to next),
                        )
                    },
                    labelText = "User Focus Priorities (injected only when non-blank)",
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = false,
                )

                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    GlassPillButton(text = "Tier 1: System", icon = Icons.Rounded.Tune, selected = selectedTier == "system", onClick = { selectedTier = "system" })
                    GlassPillButton(text = "Tier 2: Main Shell", selected = selectedTier == "main_shell", onClick = { selectedTier = "main_shell" })
                    GlassPillButton(text = "Tier 3: All Other Shells", selected = selectedTier == "other_shells", onClick = { selectedTier = "other_shells" })
                    GlassPillButton(text = "Tier 4: Per-Shell ($targetShellId)", selected = selectedTier == "other_shell", onClick = { selectedTier = "other_shell" })
                }

                if (selectedTier == "other_shell") {
                    GlassTextField(value = targetShellId, onValueChange = { targetShellId = it }, labelText = "Other Shell ID (e.g. aria, draco_24fps, luffy_24fps)", modifier = Modifier.fillMaxWidth())
                }

                val chatModes = listOf("Default", "Static", "Generative", "Antigravity", "API", "Custom")
                Text(text = "Chat AI Route ($activeChatMode):", color = GhostGlassPalette.TextPrimary, fontSize = 12.5.sp)
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    for (m in chatModes) {
                        GlassPillButton(text = m, selected = activeChatMode == m, onClick = { updateField("chat_ai", m) })
                    }
                }

                val modelOverrideChoices = remember(aiHubModels, activeModelOverride) {
                    val merged = LinkedHashMap<String, String>()
                    merged[""] = "Default (Inherit)"
                    merged["local_gemma"] = "Local Gemma 2B"
                    merged["antigravity_agent"] = "Antigravity Agent"
                    for ((mid, mLabel) in aiHubModels) {
                        if (!merged.containsKey(mid)) {
                            merged[mid] = mLabel
                        }
                    }
                    for ((mid, mLabel) in listOf(
                        "gemini-2.5-flash" to "Gemini 2.5 Flash",
                        "gemini-2.5-pro" to "Gemini 2.5 Pro",
                        "claude-3-7-sonnet" to "Claude 3.7 Sonnet",
                        "openrouter/auto" to "OpenRouter Auto",
                        "gpt-4o-mini" to "GPT-4o Mini",
                    )) {
                        if (!merged.containsKey(mid)) {
                            merged[mid] = mLabel
                        }
                    }
                    if (activeModelOverride.isNotBlank() && !merged.containsKey(activeModelOverride)) {
                        merged[activeModelOverride] = activeModelOverride
                    }
                    merged.entries.map { it.key to it.value }
                }
                Text(
                    text = "Model Override (${activeModelOverride.ifEmpty { "Default" }}):",
                    color = GhostGlassPalette.TextPrimary,
                    fontSize = 12.5.sp,
                )
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    for ((optVal, optLabel) in modelOverrideChoices) {
                        GlassPillButton(
                            text = optLabel,
                            selected = activeModelOverride == optVal,
                            onClick = { updateField("model_override", optVal) },
                        )
                    }
                }

                if (activeChatMode == "Custom") {
                    val triggers = listOf("Phrase", "Generative", "API", "Antigravity")
                    Text(text = "Initial Message Trigger ($curInitialTrigger):", color = GhostGlassPalette.TextSecondary, fontSize = 12.sp)
                    Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        for (tr in triggers) {
                            GlassPillButton(
                                text = "Init: $tr",
                                selected = curInitialTrigger.equals(tr, ignoreCase = true),
                                onClick = {
                                    NativeEngine.executeRpcMap(
                                        engineHandle,
                                        "settings.update_cascade",
                                        mapOf(
                                            "tier" to selectedTier,
                                            "companion_id" to normTarget,
                                            "chat_ai" to mapOf("Custom" to mapOf("initial" to tr, "follow_up" to curFollowUpTrigger)),
                                            "custom_initial" to tr,
                                            "custom_follow_up" to curFollowUpTrigger,
                                        ),
                                    )
                                    reload()
                                },
                            )
                        }
                    }
                    Text(text = "Follow-Up Trigger ($curFollowUpTrigger):", color = GhostGlassPalette.TextSecondary, fontSize = 12.sp)
                    Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        for (tr in triggers) {
                            GlassPillButton(
                                text = "Follow: $tr",
                                selected = curFollowUpTrigger.equals(tr, ignoreCase = true),
                                onClick = {
                                    NativeEngine.executeRpcMap(
                                        engineHandle,
                                        "settings.update_cascade",
                                        mapOf(
                                            "tier" to selectedTier,
                                            "companion_id" to normTarget,
                                            "chat_ai" to mapOf("Custom" to mapOf("initial" to curInitialTrigger, "follow_up" to tr)),
                                            "custom_initial" to curInitialTrigger,
                                            "custom_follow_up" to tr,
                                        ),
                                    )
                                    reload()
                                },
                            )
                        }
                    }
                }

                val cadences = listOf("Default", "None", "Idle", "Chill", "Zen", "Active", "Emotional")
                Text(text = "Speech Cadence:", color = GhostGlassPalette.TextPrimary, fontSize = 12.5.sp)
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    for (c in cadences) {
                        GlassPillButton(text = c, selected = activeProfile.str("speech_cadence", "Default") == c, onClick = { updateField("speech_cadence", c) })
                    }
                }

                val physList = listOf("Default", "Idle", "Zen", "Chill", "Balanced", "Active", "Emotional", "Random")
                Text(text = "Physical Behavior ($activePhysMode):", color = GhostGlassPalette.TextPrimary, fontSize = 12.5.sp)
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    for (p in physList) {
                        GlassPillButton(text = p, selected = activePhysMode == p, onClick = { updateField("physical_behavior", p) })
                    }
                }

                val dispModes = if (selectedTier == "system") listOf("NotificationBubble", "ShowChatMessage", "HideChatBubble") else listOf("Default", "NotificationBubble", "ShowChatMessage", "HideChatBubble")
                val curDisp = when (selectedTier) {
                    "system" -> sysObj.optStr("default_chat_display_mode")
                        ?: sysObj.optStr("chat_display_mode")
                        ?: "NotificationBubble"
                    "main_shell" -> cascade.optStr("main_shell_chat_display_mode")
                        ?: activeProfile.optStr("chat_display_mode")
                        ?: "Default"
                    "other_shells" -> cascade.optStr("other_shells_default_chat_display_mode")
                        ?: activeProfile.optStr("chat_display_mode")
                        ?: "Default"
                    else -> {
                        val dmMap = cascade.obj("other_shell_chat_display_modes")
                        dmMap?.optStr(targetShellId)
                            ?: dmMap?.optStr(normTarget)
                            ?: activeProfile.optStr("chat_display_mode")
                            ?: "Default"
                    }
                }
                Text(text = "Chat Display Mode:", color = GhostGlassPalette.TextPrimary, fontSize = 12.5.sp)
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    for (dm in dispModes) {
                        val isSel = curDisp == dm || (dm == "NotificationBubble" && curDisp == "NotificationBadge")
                        GlassPillButton(text = dm, selected = isSel, onClick = { updateField("chat_display_mode", dm) })
                    }
                }

                val resMainModel = resolvedMain.optStr("model_override")?.takeIf { it.isNotBlank() } ?: "Auto"
                val resOtherModel = resolvedOther.optStr("model_override")?.takeIf { it.isNotBlank() } ?: "Auto"
                Text(
                    text = "Effective Main: ${formatChatRoute(resolvedMain["chat_ai"])} [$resMainModel] / ${resolvedMain.str("speech_cadence")} / ${resolvedMain.str("chat_display_mode")}  |  Other($targetShellId): ${formatChatRoute(resolvedOther["chat_ai"])} [$resOtherModel] / ${resolvedOther.str("speech_cadence")}",
                    color = theme.accentSecondary,
                    fontSize = 11.5.sp,
                )
            }
        }

        // 3b. Local Gemma 2B Quantized Runtime Management Card
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(text = "Local Gemma 2B Quantized Runtime", color = GhostGlassPalette.TextPrimary, fontSize = 15.5.sp, fontWeight = FontWeight.SemiBold)
                Text(
                    text = "Status: $gemmaStatus (${String.format(Locale.US, "%.1f", gemmaProgress)}%)  |  Model: ${onboardingState.str("model_id", "gemma-2-2b-it-Q4_K_M")}",
                    color = if (gemmaStatus == "VerifiedReady") GhostGlassPalette.AccentEmerald else GhostGlassPalette.TextSecondary,
                    fontSize = 12.sp,
                )
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    GlassPillButton(
                        text = if (gemmaStatus == "Downloading") "Streaming..." else "Download Gemma 2B",
                        icon = Icons.Rounded.CloudDownload,
                        selected = gemmaStatus == "Downloading",
                        enabled = gemmaStatus != "Downloading",
                        onClick = {
                            gemmaBanner = "Starting real HTTP SHA-256 weight download..."
                            scope.launch {
                                val next = NativeEngine.executeRpcAsync(
                                    engineHandle,
                                    "onboarding.update",
                                    mapOf("action" to "start_download", "download_checked" to true, "async_download" to true),
                                )
                                onboardingState = next
                                gemmaBanner = when (next.str("status")) {
                                    "VerifiedReady" -> "Local Gemma 2B verified on disk."
                                    "Failed" -> next.str("last_error", "Download failed.")
                                    else -> "Streaming quantized weights in background..."
                                }
                            }
                        },
                    )
                    GlassPillButton(
                        text = "Verify File",
                        icon = Icons.Rounded.CheckCircle,
                        selected = gemmaStatus == "VerifiedReady",
                        onClick = {
                            scope.launch {
                                val v = NativeEngine.executeRpcAsync(engineHandle, "onboarding.update", mapOf("action" to "verify_file"))
                                onboardingState = v
                                gemmaBanner = if (v.str("status") == "VerifiedReady") {
                                    "Verified local Gemma weights on disk."
                                } else {
                                    v.str("last_error", "Weights file not found on disk yet.")
                                }
                            }
                        },
                    )
                    GlassPillButton(
                        text = "Cancel",
                        icon = Icons.Rounded.Cancel,
                        onClick = {
                            scope.launch {
                                onboardingState = NativeEngine.executeRpcAsync(engineHandle, "onboarding.update", mapOf("action" to "cancel_download"))
                                gemmaBanner = "Cancelled download cleanly."
                            }
                        },
                    )
                }
                if (gemmaBanner.isNotEmpty()) {
                    Text(text = gemmaBanner, color = theme.accentSecondary, fontSize = 11.5.sp)
                }
            }
        }

        // 4. Performance Modes, GPU Boost & Living Light Toggle
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(text = "Performance Profile, GPU Boost & Living Light", color = GhostGlassPalette.TextPrimary, fontSize = 15.5.sp, fontWeight = FontWeight.SemiBold)
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    for (pm in listOf("Eco", "Balanced", "Turbo", "Ultra", "HighestPerformance", "HighestQuality", "Custom")) {
                        GlassPillButton(
                            text = pm,
                            icon = Icons.Rounded.Speed,
                            selected = perfModeName.equals(pm, ignoreCase = true),
                            onClick = {
                                NativeEngine.executeRpcMap(engineHandle, "engine.set_performance_mode", mapOf("mode" to pm))
                                reload()
                            },
                        )
                    }
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(text = "Living Light Dynamic Shadows & Starlight Motes", color = GhostGlassPalette.TextSecondary, fontSize = 13.sp)
                    GlassToggleSwitch(
                        checked = lightingOn,
                        onCheckedChange = { next ->
                            val params = if (perfModeName.equals("Custom", ignoreCase = true)) {
                                mapOf(
                                    "mode" to "Custom",
                                    "lighting_enabled" to next,
                                    "target_fps" to (customFps.toIntOrNull() ?: 60),
                                    "physics_hz" to (customHz.toIntOrNull() ?: 60),
                                )
                            } else {
                                mapOf("mode" to perfModeName, "lighting_enabled" to next)
                            }
                            NativeEngine.executeRpcMap(engineHandle, "engine.set_performance_mode", params)
                            reload()
                        },
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(text = "Hardware GPU Render Boost", color = GhostGlassPalette.TextSecondary, fontSize = 13.sp)
                    GlassToggleSwitch(
                        checked = hardwareBoost,
                        onCheckedChange = { next ->
                            NativeEngine.executeRpcMap(engineHandle, "engine.set_performance_mode", mapOf("hardware_boost" to next))
                            reload()
                        },
                    )
                }
                if (perfModeName == "Custom") {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        GlassTextField(value = customFps, onValueChange = { customFps = it }, labelText = "FPS", modifier = Modifier.weight(1f))
                        GlassTextField(value = customHz, onValueChange = { customHz = it }, labelText = "Phys Hz", modifier = Modifier.weight(1f))
                        GlassTextField(value = customConc, onValueChange = { customConc = it }, labelText = "Threads", modifier = Modifier.weight(1f))
                    }
                    GlassPillButton(
                        text = "Apply Custom Budgets",
                        selected = true,
                        onClick = {
                            NativeEngine.executeRpcMap(
                                engineHandle,
                                "engine.set_performance_mode",
                                mapOf("mode" to "Custom", "target_fps" to (customFps.toIntOrNull() ?: 60), "physics_hz" to (customHz.toIntOrNull() ?: 120), "max_concurrency" to (customConc.toIntOrNull() ?: 4), "lighting_enabled" to lightingOn),
                            )
                            reload()
                        },
                    )
                }
            }
        }

        // 5. Sensory Privacy & OS Permission Status Deep-Links
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(text = "Sensory Sandbox & OS Permissions", color = GhostGlassPalette.TextPrimary, fontSize = 15.5.sp, fontWeight = FontWeight.SemiBold)

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                        Text(text = "Local Sandbox Screen Capture", color = GhostGlassPalette.TextPrimary, fontSize = 13.5.sp)
                        Text(text = "Captures only GhostNShell stage without OS MediaProjection dialog.", color = GhostGlassPalette.TextMuted, fontSize = 11.5.sp)
                    }
                    GlassToggleSwitch(
                        checked = localSandbox,
                        onCheckedChange = { next ->
                            localSandbox = next
                            NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("local_sandbox_capture" to next))
                        },
                    )
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(theme.cardElevated)
                        .padding(10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(text = "Display Over Other Apps", color = GhostGlassPalette.TextPrimary, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                        Text(
                            text = if (overlayGranted) "Status: Granted" else "Status: Required for Floating Overlay",
                            color = if (overlayGranted) GhostGlassPalette.AccentEmerald else GhostGlassPalette.AccentAmber,
                            fontSize = 11.5.sp,
                        )
                    }
                    GlassPillButton(
                        text = if (overlayGranted) "Manage" else "Grant",
                        icon = Icons.Rounded.Layers,
                        selected = !overlayGranted,
                        onClick = {
                            runCatching {
                                context.startActivity(
                                    Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${context.packageName}")).apply {
                                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                    },
                                )
                            }
                        },
                    )
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(theme.cardElevated)
                        .padding(10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(text = "Microphone Voice Dictation", color = GhostGlassPalette.TextPrimary, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                        Text(
                            text = if (micGranted) "Status: Granted" else "Status: Optional for Voice Commands",
                            color = if (micGranted) GhostGlassPalette.AccentEmerald else GhostGlassPalette.TextSecondary,
                            fontSize = 11.5.sp,
                        )
                    }
                    GlassPillButton(
                        text = "App Settings",
                        icon = Icons.Rounded.Mic,
                        onClick = {
                            runCatching {
                                context.startActivity(
                                    Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}")).apply {
                                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                    },
                                )
                            }
                        },
                    )
                }
            }
        }
        Spacer(modifier = Modifier.height(12.dp))
    }
}

internal fun resolveCascadeUserDisplayName(cascade: Map<String, Any?>): String {
    return cascade.optStr("user_display_name")?.trim()?.takeIf { it.isNotEmpty() }
        ?: cascade.obj("system")?.optStr("user_display_name")?.trim()?.takeIf { it.isNotEmpty() }
        ?: "Explorer"
}
