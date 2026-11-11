package com.ghostnshell.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoFixHigh
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Save
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.ShellCatalogData
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.obj
import com.ghostnshell.engine.str

@Composable
fun SwarmBehaviorScreen(engineHandle: Long) {
    val theme = LocalGhostTheme.current
    var swarmState by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var dracoVariant by remember { mutableStateOf("draco_24fps") }
    var statusBanner by remember { mutableStateOf("") }

    var aiIdInput by remember { mutableStateOf("draco_24fps") }
    var userIdInput by remember { mutableStateOf("default_user") }
    var nicknameInput by remember { mutableStateOf("Lady Draco") }
    var personalityInput by remember { mutableStateOf("Poised Slytherin Heiress with emerald ribbons and quick hawthorn wand.") }

    var macroTpl by remember { mutableStateOf("Greetings {{user}}, {{char}} waves to {{target}}!") }
    var macroOut by remember { mutableStateOf("") }

    var ruleScope by remember { mutableStateOf("all") }
    var subsetIdsInput by remember { mutableStateOf("harry, draco_24fps") }
    var ruleTier by remember { mutableStateOf("Near") }
    var ruleAction by remember { mutableStateOf("Cheer") }
    var ruleSpeak by remember { mutableStateOf("{{char}} greets {{target}}!") }

    fun reload() {
        swarmState = NativeEngine.executeRpcMap(engineHandle, "swarm.get_state")
    }

    LaunchedEffect(engineHandle) {
        reload()
    }

    LaunchedEffect(engineHandle, aiIdInput, userIdInput) {
        if (aiIdInput.isNotBlank() && userIdInput.isNotBlank()) {
            val info = NativeEngine.executeRpcMap(
                engineHandle,
                "swarm.get_character_name",
                mapOf("ai_id" to aiIdInput.trim(), "human_user_id" to userIdInput.trim()),
            )
            info.str("nickname").takeIf { it.isNotBlank() }?.let { nicknameInput = it }
            info.str("personality_prompt").takeIf { it.isNotBlank() }?.let { personalityInput = it }
        }
    }

    val coupleIdx = swarmState.numInt("couple_stage_index", -1)
    val coupleLabel = ShellCatalogData.COUPLE_STAGES.getOrNull(coupleIdx) ?: "Not Started"
    val scuffleBoard = swarmState.obj("scuffle_leaderboard").orEmpty()
    @Suppress("UNCHECKED_CAST")
    val customRules = (swarmState.arr("custom_rules") as? List<Map<String, Any?>>).orEmpty()

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // Harry & Female Draco Slytherin Heiress Duels + 8 Couple Stages
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Harry & Female Draco (Slytherin Heiress) Duels & 8 Couple Stages",
                    color = GhostGlassPalette.TextPrimary,
                    fontSize = 15.5.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    GlassPillButton(
                        text = "Draco 24fps Heiress",
                        selected = dracoVariant == "draco_24fps",
                        onClick = { dracoVariant = "draco_24fps" },
                    )
                    GlassPillButton(
                        text = "Classic Draco Heiress",
                        selected = dracoVariant == "draco",
                        onClick = { dracoVariant = "draco" },
                    )
                }
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    for (spell in listOf("expelliarmus", "serpensortia", "protego", "lumos_maxima", "stupefy")) {
                        GlassPillButton(
                            text = spell,
                            icon = Icons.Rounded.AutoFixHigh,
                            onClick = {
                                val r = NativeEngine.executeRpcMap(engineHandle, "swarm.trigger_duel", mapOf("action" to spell, "draco_variant" to dracoVariant))
                                statusBanner = "Duel: ${r.obj("duel")?.str("partner_dialogue")}"
                                reload()
                            },
                        )
                    }
                }
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text = "Couple Stage (${coupleIdx + 1}/8): $coupleLabel",
                        color = GhostGlassPalette.AccentRose,
                        fontSize = 12.5.sp,
                    )
                    GlassPillButton(
                        text = "Advance Stage",
                        icon = Icons.Rounded.Favorite,
                        selected = true,
                        onClick = {
                            val r = NativeEngine.executeRpcMap(engineHandle, "swarm.advance_couple_stage", mapOf("draco_variant" to dracoVariant, "wrap" to true))
                            statusBanner = "Stage -> ${r.str("stage_name")}"
                            reload()
                        },
                    )
                }
                if (statusBanner.isNotEmpty()) {
                    Text(text = statusBanner, color = theme.accentSecondary, fontSize = 12.sp)
                }
            }
        }

        // Straw Hat Crew Formations, Luffy Pairs, Bump Recoil & Item Scuffle W/L
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(text = "10 Straw Hat Formations, Luffy Pairs & Scuffles", color = GhostGlassPalette.TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    for (fmt in listOf("Line", "Circle", "ApexVee")) {
                        GlassPillButton(
                            text = "10 Crew: $fmt",
                            icon = Icons.Rounded.Groups,
                            onClick = {
                                val r = NativeEngine.executeRpcMap(engineHandle, "swarm.spawn_straw_hats", mapOf("layout" to fmt))
                                statusBanner = "Assembled ${r.numInt("count")} Straw Hats in $fmt formation"
                                reload()
                            },
                        )
                    }
                    GlassPillButton(
                        text = "Bump Recoil",
                        onClick = {
                            val r = NativeEngine.executeRpcMap(engineHandle, "swarm.trigger_bump")
                            statusBanner = "Elastic bump recoil=${r.bool("bumped")}"
                            reload()
                        },
                    )
                    GlassPillButton(
                        text = "Drop Meat",
                        onClick = {
                            NativeEngine.executeRpcMap(engineHandle, "engine.spawn_item", mapOf("item_type" to "meat", "x" to 440.0, "y" to 180.0))
                            statusBanner = "Dropped pirate meat for foraging scuffle!"
                            reload()
                        },
                    )
                }
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    for (partner in listOf("zoro", "nami", "chopper", "law", "sanji")) {
                        GlassPillButton(
                            text = "Luffy + ${partner.replaceFirstChar { it.uppercase() }}",
                            onClick = {
                                val r = NativeEngine.executeRpcMap(engineHandle, "swarm.spawn_luffy_pair", mapOf("partner_id" to partner))
                                statusBanner = r.str("partner_dialogue")
                                reload()
                            },
                        )
                    }
                }
                if (scuffleBoard.isNotEmpty()) {
                    Text(
                        text = "Scuffle W/L: " + scuffleBoard.entries.joinToString("  |  ") { (k, v) ->
                            val m = v as? Map<*, *>
                            "$k ${m?.get("wins") ?: 0}W-${m?.get("losses") ?: 0}L"
                        },
                        color = GhostGlassPalette.AccentAmber,
                        fontSize = 12.sp,
                    )
                }
            }
        }

        // Scoped (ai_id, human_user_id) Nicknames, Personality & Linear O(N) Macro Engine
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(text = "Scoped Nickname (ai_id, human_user_id) & Linear Macro Engine", color = GhostGlassPalette.TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    GlassTextField(value = aiIdInput, onValueChange = { aiIdInput = it }, labelText = "AI Shell ID", modifier = Modifier.weight(1f))
                    GlassTextField(value = userIdInput, onValueChange = { userIdInput = it }, labelText = "Human User ID", modifier = Modifier.weight(1f))
                }
                GlassTextField(value = nicknameInput, onValueChange = { nicknameInput = it }, labelText = "Scoped Nickname", modifier = Modifier.fillMaxWidth())
                GlassTextField(value = personalityInput, onValueChange = { personalityInput = it }, labelText = "Personality Prompt", modifier = Modifier.fillMaxWidth(), singleLine = false)
                GlassPillButton(
                    text = "Save Scoped Identity",
                    icon = Icons.Rounded.Save,
                    selected = true,
                    onClick = {
                        NativeEngine.executeRpcMap(engineHandle, "swarm.set_character_name", mapOf("ai_id" to aiIdInput, "human_user_id" to userIdInput, "nickname" to nicknameInput))
                        NativeEngine.executeRpcMap(engineHandle, "swarm.set_personality", mapOf("shell_id" to aiIdInput, "personality_prompt" to personalityInput))
                        statusBanner = "Saved '$nicknameInput' for ($aiIdInput, $userIdInput)"
                        reload()
                    },
                )
                GlassTextField(value = macroTpl, onValueChange = { macroTpl = it }, labelText = "Macro Template ({{char}}, {{user}}, {{target}})", modifier = Modifier.fillMaxWidth())
                GlassPillButton(
                    text = "Evaluate O(N) Macro",
                    onClick = {
                        val r = NativeEngine.executeRpcMap(engineHandle, "swarm.substitute_macro", mapOf("template" to macroTpl, "char" to nicknameInput, "user" to userIdInput, "target" to "Harry"))
                        macroOut = r.str("rendered")
                    },
                )
                if (macroOut.isNotEmpty()) {
                    Text(text = macroOut, color = theme.accentSecondary, fontSize = 12.5.sp)
                }
            }
        }

        // Custom Behavior Creator (`single`, `subset`, `all` + `48/160/320/640` Foveated Tiers)
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(text = "Custom Behavior Creator (${customRules.size} Active Rules)", color = GhostGlassPalette.TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    for (sc in listOf("single", "subset", "pattern", "all")) {
                        GlassPillButton(text = "Scope: $sc", selected = ruleScope == sc, onClick = { ruleScope = sc })
                    }
                }
                if (ruleScope == "subset" || ruleScope == "pattern") {
                    GlassTextField(
                        value = subsetIdsInput,
                        onValueChange = { subsetIdsInput = it },
                        labelText = if (ruleScope == "pattern") "SafeLinearRegex Pattern (e.g. ^(draco|harry).*$)" else "Subset Shell IDs (comma-separated, e.g. harry, draco_24fps)",
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    for ((tier, px) in listOf("Contact" to "48", "Near" to "160", "Social" to "320", "Peripheral" to "640")) {
                        GlassPillButton(text = "$tier (${px}dp)", selected = ruleTier == tier, onClick = { ruleTier = tier })
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    GlassTextField(value = ruleAction, onValueChange = { ruleAction = it }, labelText = "Action ID", modifier = Modifier.weight(1f))
                    GlassTextField(value = ruleSpeak, onValueChange = { ruleSpeak = it }, labelText = "Speak Macro", modifier = Modifier.weight(1.4f))
                }
                GlassPillButton(
                    text = "Add Custom Swarm Rule",
                    selected = true,
                    onClick = {
                        val rawSpec = subsetIdsInput.trim()
                        val parsedSubset = rawSpec.split(",").map { it.trim() }.filter { it.isNotEmpty() }
                        val patVal = if (ruleScope == "pattern") rawSpec.ifEmpty { "^(draco|harry).*$" } else ""
                        NativeEngine.executeRpcMap(
                            engineHandle,
                            "swarm.add_custom_behavior",
                            mapOf("scope" to ruleScope, "target_id" to aiIdInput, "pattern" to patVal, "subset_ids" to parsedSubset, "trigger_tier" to ruleTier, "play_action" to ruleAction, "speak_text" to ruleSpeak),
                        )
                        reload()
                    },
                )
                for (rule in customRules) {
                    val labelLeft = rule["scope"]?.toString()?.takeIf { it.isNotBlank() }
                        ?.let { "$it @ ${rule.str("trigger_tier")} -> ${rule.str("play_action")}" }
                        ?: "${rule.str("name", "Rule")} (${rule["target"]})"
                    Row(
                        modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(theme.cardElevated).padding(8.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Text(text = labelLeft, color = GhostGlassPalette.TextPrimary, fontSize = 12.sp)
                        Text(text = rule.str("speak_text"), color = GhostGlassPalette.TextSecondary, fontSize = 11.5.sp)
                    }
                }
            }
        }
        Spacer(modifier = Modifier.height(12.dp))
    }
}
