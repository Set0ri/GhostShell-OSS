package com.ghostnshell.ui

import com.ghostnshell.mobile.ShellSizing
import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.material.icons.rounded.Mic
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
import androidx.compose.ui.graphics.Color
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

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SettingsCascadeScreen(
    engineHandle: Long,
    activeThemeName: String = GhostThemeSpec.GoogleLight.name,
    onThemeChanged: (String) -> Unit = {},
    onOpenVision: (() -> Unit)? = null,
) {
    val context = LocalContext.current
    val spriteRenderer = remember(context) { SpriteAssetRenderer(context) }
    val theme = LocalGhostTheme.current
    val scope = rememberCoroutineScope()
    var selectedTier by remember { mutableStateOf("system") }
    var targetShellId by remember { mutableStateOf("ghostshell") }
    var cascadeResp by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var onboardingState by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var gemmaBanner by remember { mutableStateOf("") }
    var customFps by remember { mutableStateOf("60") }
    var customHz by remember { mutableStateOf("120") }
    var customConc by remember { mutableStateOf("4") }

    var primarySize by remember { mutableFloatStateOf(ShellSizing.DEFAULT) }
    var secondarySize by remember { mutableFloatStateOf(ShellSizing.DEFAULT) }
    var perShellSize by remember { mutableFloatStateOf(ShellSizing.DEFAULT) }
    var hoverModalEnabled by remember { mutableStateOf(true) }
    var doNotDisturb by remember { mutableStateOf(false) }
    val moments = remember(context) { com.ghostnshell.overlay.FirstWeek.preferences(context) }
    var exploration by remember { mutableStateOf(moments.getString("exploration", "Balanced") ?: "Balanced") }
    var encounters by remember { mutableStateOf(moments.getString("encounters", "Natural") ?: "Natural") }
    var momentsOn by remember { mutableStateOf(moments.getBoolean("enabled", true)) }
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

    fun resolveUiShellKey(raw: String): String =
        ShellCatalogData.canonicalizeShellId(raw, knownCatalogIds)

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
        primarySize = cObj.numDouble("primary_size_scale", ShellSizing.DEFAULT.toDouble()).toFloat().coerceIn(0.01f, 2.50f)
        secondarySize = cObj.numDouble("secondary_size_scale", ShellSizing.DEFAULT.toDouble()).toFloat().coerceIn(0.01f, 2.50f)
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
            if (cm != null) "Custom (${cm["initial"]} -> ${cm["follow_up"]})" else "Custom"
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
    val statusGoodColor = if (theme.isLight) Color(0xFF047857) else GhostGlassPalette.AccentEmerald
    var category by remember { mutableStateOf("shell") }
    val statusWarnColor = if (theme.isLight) Color(0xFFB45309) else GhostGlassPalette.AccentAmber

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        GlassSegmentedRow(
            options = listOf("shell" to "Shell", "profile" to "Profile", "ai" to "AI", "device" to "Device", "privacy" to "Privacy"),
            selectedKey = category,
            onSelect = { category = it },
        )
        if (category == "profile") {
            LiquidGlassCard(Modifier.fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                    Text("Your profile", fontSize = 19.sp, color = theme.textPrimary, fontWeight = FontWeight.Bold)
                    Text("Choose what your shells call you and what you’d like them to keep in mind.",
                        fontSize = 14.sp, lineHeight = 20.sp, color = theme.textSecondary)
                    GlassTextField(
                        value = userNameDraft,
                        onValueChange = { next ->
                            userNameDraft = next
                            val effective = next.trim().ifEmpty { "Explorer" }
                            lastSyncedUserName = effective
                            NativeEngine.executeRpcMap(
                                engineHandle,
                                "settings.update_cascade",
                                mapOf("user_display_name" to next),
                            )
                        },
                        labelText = "Your name",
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
                        labelText = "Priorities (optional)",
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = false,
                    )

                    Text("Changes save automatically.", color = theme.textSecondary, fontSize = 13.sp)
                }
            }
        }
        if (category == "shell") {
        val canonicalSizePresets = ShellSizing.presets.map { ShellSizing.percent(it) to it }
        fun formatShellSizeLabel(scale: Float) = "${ShellSizing.percent(scale)} (${ShellSizing.dp(scale)}dp)"
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "On-screen shell",
                    color = theme.textPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.SemiBold,
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                        Text(text = "Show on hover", color = theme.textPrimary, fontSize = 13.5.sp)
                        Text(
                            text = "See status with a mouse or stylus.",
                            color = theme.textMuted,
                            fontSize = 11.5.sp,
                        )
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
                        Text(text = "Do Not Disturb", color = theme.textPrimary, fontSize = 13.5.sp)
                        Text(
                            text = "Pause alerts and check-ins.",
                            color = theme.textMuted,
                            fontSize = 11.5.sp,
                        )
                    }
                    GlassToggleSwitch(
                        checked = doNotDisturb,
                        onCheckedChange = { next ->
                            doNotDisturb = next
                            NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("do_not_disturb" to next))
                        },
                    )
                }

                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f).padding(end = 10.dp)) {
                        Text("First week together", color = theme.textPrimary, fontSize = 13.5.sp)
                        Text("Occasional greetings and playful moments.",
                            color = theme.textMuted, fontSize = 11.5.sp)
                    }
                    GlassToggleSwitch(checked = momentsOn, onCheckedChange = { enabled ->
                        momentsOn = enabled
                        moments.edit().putBoolean("enabled", enabled).apply()
                    })
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                        Text(text = "Drop treats automatically", color = theme.textPrimary, fontSize = 13.5.sp)
                        Text(
                            text = "Scatter coins and treats on the stage.",
                            color = theme.textMuted,
                            fontSize = 11.5.sp,
                        )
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
                        label = "Time between treats",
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

        LiquidGlassCard(Modifier.fillMaxWidth(), contentPadding = 12.dp) {
            com.ghostnshell.mobile.CardBackSettings(theme.textPrimary, theme.chrome.accent)
        }

        LiquidGlassCard(Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                GlassSlider(
                    label = "Shell size",
                    valueText = formatShellSizeLabel(primarySize),
                    value = primarySize,
                    valueRange = 0.01f..2.50f,
                    onValueChange = { next ->
                        primarySize = next
                        NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("primary_size_scale" to next))
                    },
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    for ((presetLabel, presetScale) in canonicalSizePresets) {
                        GlassPillButton(
                            text = presetLabel, modifier = Modifier.weight(1f), compactInset = 4.dp,
                            selected = kotlin.math.abs(primarySize - presetScale) < 0.015f,
                            compact = true,
                            onClick = {
                                primarySize = presetScale
                                NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("primary_size_scale" to presetScale))
                            },
                        )
                    }
                }

                SettingsDisclosure("Individual sizes") {
                    GlassSlider(
                        label = "Partner size",
                        valueText = formatShellSizeLabel(secondarySize),
                        value = secondarySize,
                        valueRange = 0.01f..2.50f,
                        onValueChange = { next ->
                            secondarySize = next
                            NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("secondary_size_scale" to next))
                        },
                    )
                    FlowRow(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        for ((presetLabel, presetScale) in canonicalSizePresets) {
                            GlassPillButton(
                                text = presetLabel, compactInset = 10.dp,
                                selected = kotlin.math.abs(secondarySize - presetScale) < 0.015f,
                                compact = true,
                                onClick = {
                                    secondarySize = presetScale
                                    NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("secondary_size_scale" to presetScale))
                                },
                            )
                        }
                    }

                    val normPreviewShell = resolveUiShellKey(targetShellId)
                    val targetCleanTitle = remember(normPreviewShell) {
                        MobileUiFormatters.formatShellDisplay(normPreviewShell, "", "Companion", 0L).cleanTitle
                    }
                    GlassSlider(
                        label = "Size for $targetCleanTitle",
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
                    FlowRow(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        for ((presetLabel, presetScale) in canonicalSizePresets) {
                            GlassPillButton(
                                text = presetLabel, compactInset = 10.dp,
                                selected = hasPerShellSizeOverride && kotlin.math.abs(perShellSize - presetScale) < 0.015f,
                                compact = true,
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
                                text = "Reset size",
                                selected = false,
                                compact = true,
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
                            .background(theme.effectiveCardColor(elevated = true))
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
                                text = "Scale Preview (${formatShellSizeLabel(activePreviewScale)})",
                                color = theme.textSecondary,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                modifier = Modifier.weight(1f),
                            )
                            GlassPillButton(
                                text = if (perShellLightingOn) "Light: ON" else "Light: OFF",
                                selected = perShellLightingOn,
                                compact = true,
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
                                        .background(theme.ambientGlowA.copy(alpha = 0.20f)),
                                )
                            }
                            Box(
                                modifier = Modifier
                                    .size(previewBoxDp)
                                    .clip(RoundedCornerShape(16.dp))
                                    .background(theme.accentPrimary.copy(alpha = 0.18f)),
                                contentAlignment = Alignment.Center,
                            ) {
                                if (previewBmp != null && !previewBmp.isRecycled) {
                                    Image(
                                        bitmap = previewBmp.asImageBitmap(),
                                        contentDescription = targetCleanTitle,
                                        modifier = Modifier.fillMaxSize().padding(4.dp),
                                        contentScale = ContentScale.Fit,
                                    )
                                } else {
                                    Text(
                                        text = normPreviewShell.take(3).uppercase(Locale.US),
                                        color = theme.textPrimary,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                    )
                                }
                            }
                        }
                    }
                }

                SettingsDisclosure("Movement & physics", String.format(Locale.US, "%.2f×", paceMul)) {
                    GlassSlider(
                        label = "Movement speed",
                        valueText = String.format(Locale.US, "%.2fx", paceMul),
                        value = paceMul,
                        valueRange = 0.25f..2.00f,
                        onValueChange = { next ->
                            paceMul = next
                            NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("pace_multiplier" to next))
                        },
                    )

                    GlassSlider(
                        label = "Gravity",
                        valueText = String.format(Locale.US, "%.2fG", gravityScale),
                        value = gravityScale,
                        valueRange = 0.50f..3.00f,
                        onValueChange = { next ->
                            gravityScale = next
                            NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("gravity_scale" to next))
                        },
                    )

                    GlassSlider(
                        label = "Bounce",
                        valueText = String.format(Locale.US, "%.2f", bounceRestitution),
                        value = bounceRestitution,
                        valueRange = 0.10f..0.95f,
                        onValueChange = { next ->
                            bounceRestitution = next
                            NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("bounce_restitution" to next))
                        },
                    )

                    GlassSlider(
                        label = "Floor friction",
                        valueText = String.format(Locale.US, "%.2f", floorFriction),
                        value = floorFriction,
                        valueRange = 0.70f..0.99f,
                        onValueChange = { next ->
                            floorFriction = next
                            NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("floor_friction" to next))
                        },
                    )
                }
            }
        }
        }
        if (category == "ai") {
        // 3. Non-Clobbering 3-Tier Settings Cascade + Model Override + User Focus Priorities
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "AI preferences",
                    color = theme.textPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    text = "Choose Default to use your system preferences.",
                    color = theme.textSecondary,
                    fontSize = 12.sp,
                )

                val targetDisplayName = remember(targetShellId) {
                    MobileUiFormatters.formatShellDisplay(targetShellId, "", "Companion", 0L).cleanTitle
                }
                GlassFlowPillGroup(
                    options = listOf(
                        "system" to "System",
                        "main_shell" to "Main",
                        "other_shells" to "Partners",
                        "other_shell" to "$targetDisplayName",
                    ),
                    selectedKey = selectedTier,
                    onSelect = { selectedTier = it },
                    compact = true,
                )

                if (selectedTier == "other_shell") {
                    GlassFlowPillGroup(
                        options = listOf(
                            "ghostshell" to "GhostShell",
                            "vesper" to "Vesper",
                            "aria" to "Toko",
                            "kaori" to "Kaori",
                            "pip" to "Pip",
                        ),
                        selectedKey = normTarget,
                        onSelect = { targetShellId = MobileUiFormatters.editableShellId(it) },
                        compact = true,
                    )
                    GlassTextField(
                        value = targetShellId,
                        onValueChange = { targetShellId = it },
                        labelText = "Custom Companion ID (e.g. ghostshell, vesper, toko, kaori)",
                        modifier = Modifier.fillMaxWidth(),
                    )
                }

                Text(text = "Chat provider · $activeChatMode", color = theme.textPrimary, fontSize = 12.5.sp, fontWeight = FontWeight.Medium)
                GlassFlowPillGroup(
                    options = listOf("Default", "Static", "Generative", "Antigravity", "API", "Custom").map { it to it },
                    selectedKey = activeChatMode,
                    onSelect = { updateField("chat_ai", it) },
                    compact = true,
                )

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
                    text = "Model · ${activeModelOverride.ifEmpty { "Default" }}",
                    color = theme.textPrimary,
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.Medium,
                )
                GlassFlowPillGroup(
                    options = modelOverrideChoices,
                    selectedKey = activeModelOverride,
                    onSelect = { updateField("model_override", it) },
                    compact = true,
                )

                if (activeChatMode == "Custom") {
                    val triggers = listOf("Phrase", "Generative", "API", "Antigravity")
                    Text(text = "Initial Trigger ($curInitialTrigger):", color = theme.textSecondary, fontSize = 12.sp)
                    GlassFlowPillGroup(
                        options = triggers.map { it to "Init: $it" },
                        selectedKey = triggers.firstOrNull { it.equals(curInitialTrigger, ignoreCase = true) } ?: curInitialTrigger,
                        onSelect = { tr ->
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
                        compact = true,
                    )
                    Text(text = "Follow-Up Trigger ($curFollowUpTrigger):", color = theme.textSecondary, fontSize = 12.sp)
                    GlassFlowPillGroup(
                        options = triggers.map { it to "Follow: $it" },
                        selectedKey = triggers.firstOrNull { it.equals(curFollowUpTrigger, ignoreCase = true) } ?: curFollowUpTrigger,
                        onSelect = { tr ->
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
                        compact = true,
                    )
                }

                Text(text = "How often to speak", color = theme.textPrimary, fontSize = 12.5.sp, fontWeight = FontWeight.Medium)
                GlassFlowPillGroup(
                    options = listOf("Default", "None", "Idle", "Chill", "Zen", "Active", "Emotional").map { it to it },
                    selectedKey = activeProfile.str("speech_cadence", "Default"),
                    onSelect = { updateField("speech_cadence", it) },
                    compact = true,
                )

                if (selectedTier == "system") {
                    Text("Screen exploration", color = theme.textPrimary, fontSize = 13.sp)
                    GlassFlowPillGroup(options = listOf("Edges", "Balanced", "Adventurous").map { it to it },
                        selectedKey = exploration, compact = true, onSelect = {
                            exploration = it
                            moments.edit().putString("exploration", it).apply()
                        })
                    Text("Encounters", color = theme.textPrimary, fontSize = 13.sp)
                    GlassFlowPillGroup(options = listOf("Off", "Natural", "Frequent").map { it to it },
                        selectedKey = encounters, compact = true, onSelect = {
                            encounters = it
                            moments.edit().putString("encounters", it).apply()
                        })
                }
                Text(text = "Movement · $activePhysMode", color = theme.textPrimary, fontSize = 12.5.sp, fontWeight = FontWeight.Medium)
                GlassFlowPillGroup(
                    options = listOf("Default", "Idle", "Zen", "Chill", "Balanced", "Active", "Emotional", "Random").map { it to it },
                    selectedKey = activePhysMode,
                    onSelect = { updateField("physical_behavior", it) },
                    compact = true,
                )

                val dispModes = if (selectedTier == "system") {
                    listOf("NotificationBubble", "ShowChatMessage", "HideChatBubble")
                } else {
                    listOf("Default", "NotificationBubble", "ShowChatMessage", "HideChatBubble")
                }
                val rawDisp = when (selectedTier) {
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
                val curDisp = if (rawDisp == "NotificationBadge") "NotificationBubble" else rawDisp
                Text(text = "New messages", color = theme.textPrimary, fontSize = 12.5.sp, fontWeight = FontWeight.Medium)
                GlassFlowPillGroup(
                    options = dispModes.map { it to MobileUiFormatters.humanizeDisplayMode(it) },
                    selectedKey = curDisp,
                    onSelect = { updateField("chat_display_mode", it) },
                    compact = true,
                )

                val resMainModel = resolvedMain.optStr("model_override")?.takeIf { it.isNotBlank() } ?: "Auto"
                val resOtherModel = resolvedOther.optStr("model_override")?.takeIf { it.isNotBlank() } ?: "Auto"
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(theme.effectiveCardColor(elevated = true))
                        .padding(10.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Text(
                        text = "Current settings",
                        color = theme.textPrimary,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = "Main Companion: ${formatChatRoute(resolvedMain["chat_ai"])} · $resMainModel · ${resolvedMain.str("speech_cadence")} · ${MobileUiFormatters.humanizeDisplayMode(resolvedMain.str("chat_display_mode"))}",
                        color = theme.accentSecondary,
                        fontSize = 11.5.sp,
                    )
                    Text(
                        text = "$targetDisplayName: ${formatChatRoute(resolvedOther["chat_ai"])} · $resOtherModel · ${resolvedOther.str("speech_cadence")} · ${MobileUiFormatters.humanizeDisplayMode(resolvedOther.str("chat_display_mode"))}",
                        color = theme.textSecondary,
                        fontSize = 11.5.sp,
                    )
                }
            }
        }

        // 3b. Gemma 2B on this device Management Card
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Gemma 2B on this device",
                    color = theme.textPrimary,
                    fontSize = 15.5.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    text = "Status: $gemmaStatus (${String.format(Locale.US, "%.1f", gemmaProgress)}%)  |  Model: ${onboardingState.str("model_id", "gemma-2-2b-it-Q4_K_M")}",
                    color = if (gemmaStatus == "VerifiedReady") statusGoodColor else theme.textSecondary,
                    fontSize = 12.sp,
                )
                FlowRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    GlassPillButton(
                        text = if (gemmaStatus == "Downloading") "Streaming..." else "Download Gemma 2B",
                        icon = Icons.Rounded.CloudDownload,
                        selected = gemmaStatus == "Downloading",
                        enabled = gemmaStatus != "Downloading",
                        compact = true,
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
                        compact = true,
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
                        compact = true,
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

        }
        if (category == "device") {
        // 4. Performance Modes, GPU Boost & Living Light Toggle
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Performance",
                    color = theme.textPrimary,
                    fontSize = 15.5.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                val perfModes = listOf("Eco", "Balanced", "Turbo", "Ultra", "HighestPerformance", "HighestQuality", "Custom")
                GlassFlowPillGroup(
                    options = perfModes.map { it to MobileUiFormatters.humanizePerfMode(it) },
                    selectedKey = perfModes.firstOrNull { it.equals(perfModeName, ignoreCase = true) } ?: perfModeName,
                    onSelect = { pm ->
                        NativeEngine.executeRpcMap(engineHandle, "engine.set_performance_mode", mapOf("mode" to pm))
                        reload()
                    },
                    compact = true,
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = "Light and shadows",
                        color = theme.textSecondary,
                        fontSize = 13.sp,
                        modifier = Modifier.weight(1f).padding(end = 10.dp),
                    )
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
                    Text(
                        text = "GPU acceleration",
                        color = theme.textSecondary,
                        fontSize = 13.sp,
                        modifier = Modifier.weight(1f).padding(end = 10.dp),
                    )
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
                        text = "Apply limits",
                        primary = true,
                        onClick = {
                            NativeEngine.executeRpcMap(
                                engineHandle,
                                "engine.set_performance_mode",
                                mapOf(
                                    "mode" to "Custom",
                                    "target_fps" to (customFps.toIntOrNull() ?: 60),
                                    "physics_hz" to (customHz.toIntOrNull() ?: 120),
                                    "max_concurrency" to (customConc.toIntOrNull() ?: 4),
                                    "lighting_enabled" to lightingOn,
                                ),
                            )
                            reload()
                        },
                    )
                }
            }
        }

        }
        if (category == "privacy") {
        // 5. Sensory Privacy & OS Permission Status Deep-Links
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Permissions",
                    color = theme.textPrimary,
                    fontSize = 15.5.sp,
                    fontWeight = FontWeight.SemiBold,
                )

                if (onOpenVision != null) GlassPillButton(
                    text = if (com.ghostnshell.sensory.ScreenShare.owner != null) "Stop sharing" else "Vision",
                    onClick = onOpenVision,
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                        Text(text = "Capture Stage only", color = theme.textPrimary, fontSize = 13.5.sp)
                        Text(
                            text = "Exclude other apps from capture.",
                            color = theme.textMuted,
                            fontSize = 11.5.sp,
                        )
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
                        .background(theme.effectiveCardColor(elevated = true))
                        .padding(10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                        Text(text = "Display over other apps", color = theme.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                        Text(
                            text = if (overlayGranted) "Allowed" else "Status: Required for Floating Overlay",
                            color = if (overlayGranted) statusGoodColor else statusWarnColor,
                            fontSize = 11.5.sp,
                        )
                    }
                    GlassPillButton(
                        text = if (overlayGranted) "Manage" else "Grant",
                        icon = Icons.Rounded.Layers,
                        selected = !overlayGranted,
                        compact = true,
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
                        .background(theme.effectiveCardColor(elevated = true))
                        .padding(10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                        Text(text = "Microphone", color = theme.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                        Text(
                            text = if (micGranted) "Allowed" else "For voice commands",
                            color = if (micGranted) statusGoodColor else theme.textSecondary,
                            fontSize = 11.5.sp,
                        )
                    }
                    GlassPillButton(
                        text = "App settings",
                        icon = Icons.Rounded.Mic,
                        compact = true,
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
        }
        Spacer(modifier = Modifier.height(12.dp))
    }
}

internal fun resolveCascadeUserDisplayName(cascade: Map<String, Any?>): String {
    return cascade.optStr("user_display_name")?.trim()?.takeIf { it.isNotEmpty() }
        ?: cascade.obj("system")?.optStr("user_display_name")?.trim()?.takeIf { it.isNotEmpty() }
        ?: "Explorer"
}
