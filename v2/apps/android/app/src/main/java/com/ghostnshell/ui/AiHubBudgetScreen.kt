package com.ghostnshell.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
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
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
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
    var keyInput by remember { mutableStateOf("") }
    var statusMsg by remember { mutableStateOf("") }
    var busyNetwork by remember { mutableStateOf(false) }

    suspend fun reloadAsync() {
        val st = NativeEngine.executeRpcAsync(engineHandle, "ai.get_hub_state")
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

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // Atomic Hard USD Spend Cap & Comfort Ring
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    Canvas(modifier = Modifier.size(84.dp)) {
                        drawArc(
                            color = theme.cardElevated,
                            startAngle = -90f,
                            sweepAngle = 360f,
                            useCenter = false,
                            style = Stroke(width = 10.dp.toPx(), cap = StrokeCap.Round),
                        )
                        drawArc(
                            color = if (ratio > 0.85f) GhostGlassPalette.AccentRose else theme.accentSecondary,
                            startAngle = -90f,
                            sweepAngle = 360f * ratio,
                            useCenter = false,
                            style = Stroke(width = 10.dp.toPx(), cap = StrokeCap.Round),
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Atomic Hard USD Spend Cap",
                            color = GhostGlassPalette.TextPrimary,
                            fontSize = 17.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                        Text(
                            text = String.format(Locale.US, "Spent: $%.4f / Cap: $%.2f (Rem: $%.4f)", spend, hardCap, remaining),
                            color = theme.accentSecondary,
                            fontSize = 12.5.sp,
                        )
                        Text(
                            text = "Zero-overshoot S + R + C_max <= B  |  Local Fallbacks: $fallbacks",
                            color = GhostGlassPalette.TextMuted,
                            fontSize = 11.5.sp,
                        )
                    }
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    GlassTextField(
                        value = capInput,
                        onValueChange = { capInput = it },
                        labelText = "Hard Cap USD ($)",
                        modifier = Modifier.weight(1f),
                    )
                    GlassPillButton(
                        text = "Save Cap",
                        icon = Icons.Rounded.Savings,
                        selected = true,
                        onClick = {
                            val parsed = capInput.toDoubleOrNull() ?: 10.0
                            scope.launch {
                                NativeEngine.executeRpcAsync(engineHandle, "budget.set_hard_cap", mapOf("hard_cap_usd" to parsed))
                                statusMsg = String.format(Locale.US, "Hard cap locked at $%.2f", parsed)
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
                        text = if (busyNetwork) "Querying..." else "Test Budgeted Query",
                        icon = Icons.Rounded.Bolt,
                        enabled = !busyNetwork,
                        onClick = {
                            busyNetwork = true
                            scope.launch {
                                try {
                                    val res = NativeEngine.executeRpcAsync(
                                        engineHandle,
                                        "budget.execute_query",
                                        mapOf("provider" to activeProvider, "prompt" to "Ping GhostNShell companion"),
                                    )
                                    statusMsg = "Paid=${res.bool("used_paid_api")} | ${res.str("reply")}"
                                    reloadAsync()
                                } finally {
                                    busyNetwork = false
                                }
                            }
                        },
                    )
                    GlassPillButton(
                        text = "Sync ${activeProvider.replaceFirstChar { it.uppercase() }} Usage",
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

        // Antigravity Controller & Autonomous MCP Opt-In (Custom Borderless GlassToggleSwitch)
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                        Text(text = "Antigravity Agent Lease Controller", color = GhostGlassPalette.TextPrimary, fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold)
                        Text(text = agy.str("lease_hierarchy", "Autonomous < Scheduled < Antigravity(TTL) < UserGrab"), color = GhostGlassPalette.TextSecondary, fontSize = 11.5.sp)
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
                    Text(text = "Autonomous Inbound MCP Control Opt-In", color = GhostGlassPalette.TextSecondary, fontSize = 13.sp)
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

        // Cloud Provider Key & Dynamic `/models` Discovery Cards
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(text = "Cloud Providers & Live /models Discovery", color = GhostGlassPalette.TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    for (p in providerIds) {
                        GlassPillButton(
                            text = p.replaceFirstChar { it.uppercase() },
                            selected = activeProvider == p,
                            onClick = { activeProvider = p },
                        )
                    }
                }
                val curProv = providers.firstOrNull { it.str("provider") == activeProvider }.orEmpty()
                val masked = curProv.str("masked_key", "No key saved (curated models shown)")
                val selectedModel = curProv.str("selected_model")
                val models: List<Pair<String, String>> = curProv.arr("models").orEmpty().mapNotNull { item ->
                    when (item) {
                        is Map<*, *> -> {
                            val id = item["id"]?.toString()?.trim()?.takeIf { it.isNotEmpty() } ?: return@mapNotNull null
                            val disp = item["display_name"]?.toString()?.trim()?.takeIf { it.isNotEmpty() }
                                ?: item["name"]?.toString()?.trim()?.takeIf { it.isNotEmpty() }
                                ?: id
                            id to disp
                        }
                        is String -> item.takeIf { it.isNotBlank() }?.let { it to it }
                        else -> null
                    }
                }

                Text(text = "Key Status: $masked  |  Catalog: ${models.size} models", color = GhostGlassPalette.TextSecondary, fontSize = 12.sp)
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    GlassTextField(
                        value = keyInput,
                        onValueChange = { keyInput = it },
                        labelText = "API Key for $activeProvider",
                        modifier = Modifier.weight(1f),
                    )
                    GlassPillButton(
                        text = "Save & Discover",
                        icon = Icons.Rounded.Key,
                        selected = true,
                        enabled = !busyNetwork,
                        onClick = {
                            val capturedKey = keyInput
                            busyNetwork = true
                            scope.launch {
                                try {
                                    NativeEngine.executeRpcAsync(engineHandle, "ai.set_key", mapOf("provider" to activeProvider, "key" to capturedKey))
                                    keyInput = ""
                                    statusMsg = "Updated $activeProvider key & queried /models."
                                    reloadAsync()
                                } finally {
                                    busyNetwork = false
                                }
                            }
                        },
                    )
                    GlassPillButton(
                        text = "Refresh",
                        icon = Icons.Rounded.Refresh,
                        enabled = !busyNetwork,
                        onClick = {
                            busyNetwork = true
                            scope.launch {
                                try {
                                    val r = NativeEngine.executeRpcAsync(
                                        engineHandle,
                                        "ai.list_models",
                                        mapOf("provider" to activeProvider, "live_refresh" to true),
                                    )
                                    val count = r.arr("models")?.size ?: 0
                                    val src = r.str("source", "catalog")
                                    statusMsg = "Refreshed $count models for $activeProvider ($src)."
                                    reloadAsync()
                                } finally {
                                    busyNetwork = false
                                }
                            }
                        },
                    )
                }

                Text(text = "Select Active Model ($selectedModel):", color = GhostGlassPalette.TextPrimary, fontSize = 12.5.sp)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(theme.cardElevated)
                        .padding(8.dp)
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    for ((modelId, modelLabel) in models) {
                        GlassPillButton(
                            text = modelLabel,
                            selected = modelId == selectedModel,
                            onClick = {
                                scope.launch {
                                    NativeEngine.executeRpcAsync(engineHandle, "ai.select_model", mapOf("provider" to activeProvider, "model" to modelId))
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
