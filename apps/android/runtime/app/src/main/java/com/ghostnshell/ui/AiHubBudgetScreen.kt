package com.ghostnshell.ui

import androidx.compose.ui.graphics.Color
import androidx.compose.foundation.selection.selectable
import androidx.compose.ui.platform.LocalContext
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.TextButton
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.clickable
import com.ghostnshell.mobile.ProviderKeys
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.Key
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Savings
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numDouble
import com.ghostnshell.engine.numLong
import com.ghostnshell.engine.obj
import com.ghostnshell.engine.str
import java.util.Locale
import kotlinx.coroutines.launch

@Composable
fun AiHubBudgetScreen(engineHandle: Long) {
    val theme = LocalGhostTheme.current
    val scope = rememberCoroutineScope()
    var hubState by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var capInput by remember { mutableStateOf("10.00") }
    var activeProvider by remember { mutableStateOf("gemini") }
    var keyInput by remember(activeProvider) { mutableStateOf("") }
    var showModels by remember { mutableStateOf(false) }
    var removeKey by remember { mutableStateOf(false) }
    var replacing by remember(activeProvider) { mutableStateOf(false) }
    var feedback by remember(activeProvider) { mutableStateOf("") }
    val files = LocalContext.current.filesDir
    var statusMsg by remember { mutableStateOf("") }
    var busyNetwork by remember { mutableStateOf(false) }

    suspend fun reloadAsync() {
        val st = NativeEngine.executeRpcAsync(engineHandle, "ai.get_hub_state")
        if (hubState.isEmpty()) activeProvider = st.str("active_provider", "gemini")
        hubState = st
        val cap = st.obj("budget")?.numDouble("hard_cap_usd", 10.0) ?: 10.0
        capInput = String.format(Locale.US, "%.2f", cap)
    }

    LaunchedEffect(engineHandle) {
        reloadAsync()
    }

    val budget = hubState.obj("budget").orEmpty()
    val spend = budget.numDouble("current_spend_usd", 0.0)
    val hardCap = budget.numDouble("hard_cap_usd", 10.0)
    val remaining = budget.numDouble("remaining_usd", 10.0)
    val ratio = budget.numDouble("utilization_ratio", 0.0).toFloat().coerceIn(0f, 1f)
    val fallbacks = budget.numLong("fallback_invocations", 0L)

    val agy = hubState.obj("antigravity_controller").orEmpty()
    val agyEnabled = agy.bool("enabled", true)
    val autoOptIn = agy.bool("autonomous_opt_in", false)

    @Suppress("UNCHECKED_CAST")
    val providers = (hubState.arr("providers") as? List<Map<String, Any?>>).orEmpty()
    val providerIds = remember(providers) {
        (providers.map { it.str("provider") }.filter { it.isNotBlank() } + listOf("gemini", "claude", "openrouter", "chatgpt")).distinct()
    }

    val provider = providers.firstOrNull { it.str("provider") == activeProvider }.orEmpty()
    val hasKey = provider.bool("has_key")
    val catalog = provider.arr("models").orEmpty().mapNotNull {
        val m = it as? Map<*, *> ?: return@mapNotNull null
        val id = m["id"]?.toString()?.takeIf { id -> id.isNotBlank() } ?: return@mapNotNull null
        id to (m["display_name"] ?: m["name"] ?: id).toString()
    }.distinctBy { it.first }
    val selected = provider.str("selected_model").ifBlank { provider.str("default_model") }.ifBlank { catalog.firstOrNull()?.first.orEmpty() }
    // A selected model can be absent from an offline provider catalog.
    val models = (listOf(selected, provider.str("default_model")).filter { it.isNotBlank() }
        .map { id -> catalog.firstOrNull { it.first == id } ?: (id to id) } + catalog).distinctBy { it.first }
    val names = mapOf("gemini" to "Gemini", "openrouter" to "OpenRouter", "chatgpt" to "OpenAI", "claude" to "Claude")

    fun perform(task: suspend () -> String) {
        if (busyNetwork) return
        busyNetwork = true
        feedback = ""
        scope.launch {
            try {
                feedback = task()
                reloadAsync()
            } finally { busyNetwork = false }
        }
    }

    suspend fun activate(model: String): String {
        val selection = NativeEngine.executeRpcAsync(engineHandle, "ai.select_model",
            mapOf("provider" to activeProvider, "model" to model, "make_active" to true))
        if (!selection.bool("success")) return "Couldn’t select this model. Check the key and try again."
        val settings = NativeEngine.executeRpcEnvelopeAsync(engineHandle, "settings.update_cascade",
            mapOf("tier" to "system", "chat_ai" to "API", "model_override" to ""))
        return if (settings.obj("result") != null) "Default model saved. Try a test message."
            else "Model saved. Check the chat mode in Preferences."
    }

    fun saveKey(value: String) = perform {
        val vault = ProviderKeys(files)
        val saved = withContext(Dispatchers.IO) { runCatching { vault.save(activeProvider, value) }.isSuccess }
        if (!saved) return@perform "Couldn’t store the key securely. Unlock your phone and try again."
        val res = NativeEngine.executeRpcAsync(engineHandle, "ai.set_key", mapOf("provider" to activeProvider, "key" to value))
        if (!res.bool("success")) return@perform "Couldn’t update provider settings. Try again."
        keyInput = ""
        replacing = false
        if (value.isBlank()) "Key removed." else if (selected.isNotEmpty()) activate(selected) else "Key saved. Select a model."
    }

    if (removeKey) AlertDialog(onDismissRequest = { removeKey = false },
        title = { Text("Remove ${names[activeProvider]} key?") },
        text = { Text("To use this provider again, you’ll need to enter the key.") },
        dismissButton = { TextButton({ removeKey = false }) { Text("Cancel") } },
        confirmButton = { TextButton({ removeKey = false; saveKey("") }) { Text("Remove") } })
    if (showModels) {
        var filter by remember { mutableStateOf("") }
        val visible = models.filter { (id, label) -> id.contains(filter, true) || label.contains(filter, true) }
        AlertDialog(onDismissRequest = { showModels = false },
            containerColor = theme.cardElevated,
            title = { Text("Choose a model", color = theme.textPrimary) },
            text = {
                Column {
                    GlassTextField(filter, { filter = it }, "Search or enter a model ID", Modifier.fillMaxWidth())
                    val custom = filter.trim()
                    if (custom.matches(Regex("[A-Za-z0-9][A-Za-z0-9._:/-]{1,159}")) && models.none { it.first == custom }) {
                        TextButton({
                            showModels = false
                            perform { activate(custom) }
                        }) { Text("Use $custom", color = theme.accentPrimary) }
                    }
                    LazyColumn(Modifier.padding(top = 8.dp).heightIn(max = 310.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        items(visible, key = { it.first }) { (id, label) ->
                            Column(Modifier.fillMaxWidth().heightIn(min = 48.dp).clip(RoundedCornerShape(12.dp))
                                .background(if (id == selected) theme.chrome.selection else Color.Transparent)
                                .selectable(id == selected) {
                                showModels = false
                                perform { activate(id) }
                            }.padding(horizontal = 16.dp, vertical = 14.dp)) {
                                Text(label, fontWeight = FontWeight.SemiBold, color = if (id == selected) theme.chrome.selectedText else theme.textPrimary)
                                if (label != id) Text(id, fontSize = 12.sp, color = theme.textSecondary)
                            }
                        }
                        if (visible.isEmpty()) item { Text("No matches", color = theme.textSecondary) }
                    }
                }
            }, confirmButton = { TextButton({ showModels = false }) { Text("Cancel", color = theme.accentPrimary) } })
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        LiquidGlassCard(Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(if (hasKey) "Chat model" else "Connect a model", fontSize = 19.sp,
                    color = theme.textPrimary, fontWeight = FontWeight.Bold)
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    providerIds.chunked(2).forEach { pair ->
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            for (id in pair) GlassPillButton(names[id] ?: id, { activeProvider = id },
                                modifier = Modifier.weight(1f), selected = activeProvider == id,
                                compact = true, enabled = !busyNetwork)
                        }
                    }
                }
                if (!hasKey || replacing) {
                    Text("${names[activeProvider]} receives messages and shared images. Your key stays encrypted here.",
                        color = theme.textSecondary, fontSize = 13.sp)
                    GlassTextField(keyInput, { if (!busyNetwork) keyInput = it.trim() },
                        "${names[activeProvider]} API key", Modifier.fillMaxWidth(), password = true)
                    GlassPillButton(if (busyNetwork) "Connecting…" else "Connect ${names[activeProvider]}",
                        { saveKey(keyInput) }, Modifier.fillMaxWidth(), icon = Icons.Rounded.Key, primary = true,
                        enabled = !busyNetwork && keyInput.length >= 20 && keyInput.none { it.isWhitespace() })
                    if (replacing) TextButton({ replacing = false; keyInput = "" }) { Text("Cancel", color = theme.textPrimary) }
                } else {
                    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(theme.cardElevated)
                        .clickable(enabled = !busyNetwork) { showModels = true }.padding(14.dp)) {
                        Text(if (hubState.str("active_provider") == activeProvider) "Default model" else "Choose to make default",
                            color = theme.textSecondary, fontSize = 12.sp)
                        Text(selected.ifBlank { "Select model" }, color = theme.textPrimary, fontWeight = FontWeight.SemiBold)
                    }
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        GlassPillButton("Test model", { perform {
                            val res = NativeEngine.executeRpcAsync(engineHandle, "budget.execute_query", mapOf(
                                "provider" to activeProvider, "model" to selected, "include_latest_visual" to false,
                                "prompt" to "Reply with only the word hello."))
                            when {
                                res.bool("used_paid_api") -> "Connected. ${res.str("reply").take(100)}"
                                remaining <= 0 -> "Spending limit reached."
                                else -> "No provider reply. Check your key, model access and connection."
                            }
                        } }, enabled = !busyNetwork, primary = true)
                        GlassPillButton("Refresh", { perform {
                            val res = NativeEngine.executeRpcAsync(engineHandle, "ai.list_models",
                                mapOf("provider" to activeProvider, "live_refresh" to true))
                            "${res.arr("models")?.size ?: 0} models listed."
                        } }, enabled = !busyNetwork)
                    }
                    Text("Test sends a short greeting. Provider rates apply.", color = theme.textSecondary, fontSize = 12.sp)
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(provider.str("masked_key"), Modifier.weight(1f), color = theme.textSecondary, fontSize = 12.sp)
                        TextButton({ replacing = true }, enabled = !busyNetwork) { Text("Replace", color = theme.textPrimary) }
                        TextButton({ removeKey = true }, enabled = !busyNetwork) { Text("Remove", color = theme.textPrimary) }
                    }
                }
                if (busyNetwork || feedback.isNotEmpty()) Text(if (busyNetwork) "Contacting provider…" else feedback,
                    color = theme.textPrimary, fontSize = 13.sp)
            }
        }
        // Spending limit
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                SettingsDisclosure("Spending limit", String.format(Locale.US, "$%.2f left", remaining)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(String.format(Locale.US, "$%.2f of $%.2f", spend, hardCap), Modifier.weight(1f),
                            color = theme.textPrimary, fontSize = 15.sp)
                        Text(String.format(Locale.US, "$%.2f left", remaining), color = theme.textSecondary, fontSize = 14.sp)
                    }
                    Box(Modifier.fillMaxWidth().height(7.dp).clip(RoundedCornerShape(4.dp)).background(theme.cardElevated)) {
                        Box(Modifier.fillMaxWidth(ratio.coerceIn(0f, 1f)).height(7.dp).background(
                            if (ratio > .85f) GhostGlassPalette.AccentRose else theme.accentPrimary))
                    }
                    if (fallbacks > 0) Text("Local replies · $fallbacks", color = theme.textSecondary, fontSize = 13.sp)
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        GlassTextField(
                            value = capInput,
                            onValueChange = { capInput = it },
                            labelText = "Limit (USD)",
                            modifier = Modifier.weight(1f),
                        )
                        GlassPillButton(
                            text = "Save",
                            icon = Icons.Rounded.Savings,
                            primary = true,
                            onClick = {
                                val parsed = capInput.toDoubleOrNull()
                                if (parsed == null || !parsed.isFinite() || parsed < 0) {
                                    statusMsg = "Enter a valid amount in USD."
                                    return@GlassPillButton
                                }
                                scope.launch {
                                    val reply = NativeEngine.executeRpcEnvelopeAsync(engineHandle, "budget.set_hard_cap", mapOf("hard_cap_usd" to parsed))
                                    statusMsg = reply.obj("error")?.str("message") ?: String.format(Locale.US, "Limit saved at $%.2f", parsed)
                                    reloadAsync()
                                }
                            },
                        )
                    }

                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        GlassPillButton(
                            text = "Sync usage",
                            icon = Icons.Rounded.Refresh,
                            enabled = !busyNetwork,
                            onClick = {
                                busyNetwork = true
                                scope.launch {
                                    try {
                                        val r = NativeEngine.executeRpcAsync(engineHandle, "budget.query_provider_usage", mapOf("provider" to activeProvider))
                                        val remCredits = r["remaining_credits_usd"] as? Number
                                        statusMsg = if (remCredits != null) {
                                            String.format(Locale.US, "%s Remaining Credits: $%.4f", activeProvider, remCredits.toDouble())
                                        } else {
                                            r.str("message", "${activeProvider}: ${r.str("usage_status", "Local ledger active")}")
                                        }
                                        reloadAsync()
                                    } finally {
                                        busyNetwork = false
                                    }
                                }
                            },
                        )
                    }
                    if (statusMsg.isNotEmpty()) {
                        Text(text = statusMsg, color = GhostGlassPalette.AccentCyan, fontSize = 12.sp)
                    }
                }
            }
        }

        // Antigravity Controller & Autonomous MCP Opt-In (Custom Borderless GlassToggleSwitch)
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                SettingsDisclosure("Agent control", if (agyEnabled || autoOptIn) "On" else "Off") {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                            Text(text = "Connected tools", color = GhostGlassPalette.TextPrimary, fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold)
                            Text(text = "Let connected tools direct your shells.", color = GhostGlassPalette.TextSecondary, fontSize = 11.5.sp)
                        }
                        GlassToggleSwitch(
                            checked = agyEnabled,
                            onCheckedChange = { next ->
                                scope.launch {
                                    NativeEngine.executeRpcAsync(engineHandle, "ai.set_key", mapOf("provider" to "antigravity", "enabled" to next))
                                    reloadAsync()
                                }
                            },
                        )
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Text(text = "Allow inbound MCP control", modifier = Modifier.weight(1f), color = GhostGlassPalette.TextSecondary, fontSize = 13.sp)
                        GlassToggleSwitch(
                            checked = autoOptIn,
                            onCheckedChange = { next ->
                                scope.launch {
                                    NativeEngine.executeRpcAsync(engineHandle, "ai.set_key", mapOf("provider" to "antigravity", "autonomous_opt_in" to next))
                                    reloadAsync()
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
