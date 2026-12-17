package com.ghostnshell.ui

import com.ghostnshell.motion.AnimatedShellIcon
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
import androidx.compose.material.icons.rounded.AutoFixHigh
import androidx.compose.material.icons.rounded.Fastfood
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Save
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
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.obj
import com.ghostnshell.engine.str
import kotlinx.coroutines.launch

/**
 * GhostNShell 2.0 — Milestone M4 Swarm Dynamics & Foveated Tiers Screen (`SwarmScreen.kt`)
 *
 * Exposes:
 * 1. 4 Foveated Perception Tiers: Contact (48px), Near (160px), Social (320px), Ambient (640px).
 * 2. ReDoS-safe linear regex macro engine template testing (O(N) Thompson NFA).
 * 3. Treat foraging with clean Tier-A slugs (meat, coin, cake).
 * 4. Social pairing dynamics (Toko & Cyber TA, Vesper & Ignis).
 *
 * Strictly enforces ZERO borders (`border: none !important;` parity).
 */
@Composable
fun SwarmScreen(
    engineHandle: Long = 0L,
    modifier: Modifier = Modifier,
) {
    val theme = LocalGhostTheme.current
    val scope = rememberCoroutineScope()
    var swarmState by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var statusBanner by remember { mutableStateOf("") }

    // Personality & identity configuration with Tier-A clean slugs
    var aiIdInput by remember { mutableStateOf("toko") }
    var userIdInput by remember { mutableStateOf("default_user") }
    var nicknameInput by remember { mutableStateOf("Toko") }
    var personalityInput by remember { mutableStateOf("Gentle starlight companion who loves gazing at aurora skies and guiding travelers.") }

    // Macro template editor
    var macroTpl by remember { mutableStateOf("Greetings {{user}}, {{char}} waves to {{target}} with starlight warmth!") }
    var macroOut by remember { mutableStateOf("") }

    // Foveated rule creator
    var ruleScope by remember { mutableStateOf("all") }
    var subsetIdsInput by remember { mutableStateOf("toko, cyber_ta") }
    var ruleTier by remember { mutableStateOf("Near") }
    var ruleAction by remember { mutableStateOf("Cheer") }
    var ruleSpeak by remember { mutableStateOf("{{char}} spots {{target}}!") }

    fun reload() {
        swarmState = NativeEngine.executeRpcMap(engineHandle, "swarm.get_state")
    }

    LaunchedEffect(engineHandle) {
        reload()
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        // Brand Header
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(CircleShape)
                        .background(theme.accentPrimary.copy(alpha = 0.22f)),
                    contentAlignment = Alignment.Center,
                ) {
                    AnimatedShellIcon(
                        imageVector = Icons.Rounded.Groups,
                        contentDescription = "Swarm",
                        tint = theme.accentPrimary,
                        modifier = Modifier.size(20.dp),
                    )
                }
                Column {
                    Text(
                        text = "Swarm Behaviors & Social Dynamics",
                        color = theme.textPrimary,
                        fontSize = 17.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = "4 Foveated Tiers & ReDoS-Safe Macros",
                        color = theme.textSecondary,
                        fontSize = 11.5.sp,
                    )
                }
            }
        }

        if (statusBanner.isNotBlank()) {
            LiquidGlassCard(
                modifier = Modifier.fillMaxWidth(),
                containerColorOverride = theme.accentSecondary.copy(alpha = 0.15f),
            ) {
                Text(text = statusBanner, color = theme.accentSecondary, fontSize = 12.sp)
            }
        }

        // Section 1: 4 Foveated Spatial Tiers Readout
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Foveated Perception Hierarchy",
                    color = theme.textPrimary,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    text = "Companions evaluate spatial perception at 4 concentric radii to bound O(N^2) evaluation:",
                    color = theme.textSecondary,
                    fontSize = 11.5.sp,
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    TierBadge(name = "Contact", radius = "48px", desc = "Haptic bumps, treat collision, duels")
                    TierBadge(name = "Near", radius = "160px", desc = "Turn-to-face, eye contact, wave emotes")
                    TierBadge(name = "Social", radius = "320px", desc = "Flocking, follow leader, group parade")
                    TierBadge(name = "Ambient", radius = "640px", desc = "Coarse curiosity drift & wander field")
                }
            }
        }

        // Section 2: Treat Foraging & Spawning
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    AnimatedShellIcon(
                        imageVector = Icons.Rounded.Fastfood,
                        contentDescription = "Treats",
                        tint = theme.accentPrimary,
                        modifier = Modifier.size(18.dp),
                    )
                    Text(
                        text = "Treat Foraging & Dropped Props",
                        color = theme.textPrimary,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
                Text(
                    text = "Drop collectible items onto the physics stage for hungry shells to forage:",
                    color = theme.textSecondary,
                    fontSize = 11.5.sp,
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    GlassPillButton(
                        text = "Drop Meat",
                        onClick = {
                            NativeEngine.executeRpcMap(
                                engineHandle,
                                "swarm.drop_item",
                                mapOf("item_type" to "meat", "x" to 320.0, "y" to 540.0),
                            )
                            statusBanner = "Dropped savory meat at stage center!"
                            reload()
                        },
                        modifier = Modifier.weight(1f),
                    )
                    GlassPillButton(
                        text = "Drop Coin",
                        onClick = {
                            NativeEngine.executeRpcMap(
                                engineHandle,
                                "swarm.drop_item",
                                mapOf("item_type" to "coin", "x" to 440.0, "y" to 540.0),
                            )
                            statusBanner = "Dropped shiny starlight coin!"
                            reload()
                        },
                        modifier = Modifier.weight(1f),
                    )
                    GlassPillButton(
                        text = "Drop Cake",
                        onClick = {
                            NativeEngine.executeRpcMap(
                                engineHandle,
                                "swarm.drop_item",
                                mapOf("item_type" to "cake", "x" to 560.0, "y" to 540.0),
                            )
                            statusBanner = "Dropped frosted honey cake!"
                            reload()
                        },
                        modifier = Modifier.weight(1f),
                    )
                }
            }
        }

        // Section 3: ReDoS-Safe Macro Template Editor
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    AnimatedShellIcon(
                        imageVector = Icons.Rounded.AutoFixHigh,
                        contentDescription = "Macros",
                        tint = theme.accentPrimary,
                        modifier = Modifier.size(18.dp),
                    )
                    Text(
                        text = "ReDoS-Safe Macro Engine",
                        color = theme.textPrimary,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
                Text(
                    text = "Linear-time regex substitution engine with strict 512-byte cap preventing catastrophic backtracking.",
                    color = theme.textSecondary,
                    fontSize = 11.5.sp,
                )
                GlassTextField(
                    value = macroTpl,
                    onValueChange = { macroTpl = it },
                    labelText = "Macro Template ({{user}}, {{char}}, {{target}})",
                    modifier = Modifier.fillMaxWidth(),
                )
                GlassPillButton(
                    text = "Evaluate Macro",
                    icon = Icons.Rounded.PlayArrow,
                    onClick = {
                        val res = NativeEngine.executeRpcMap(
                            engineHandle,
                            "swarm.substitute_macro",
                            mapOf(
                                "template" to macroTpl,
                                "char" to "Toko",
                                "target" to "Cyber TA",
                                "user" to "Alex",
                            ),
                        )
                        macroOut = res.str("rendered").ifBlank { res.str("result") }
                        if (macroOut.isBlank()) {
                            macroOut = macroTpl.replace("{{user}}", "Alex")
                                .replace("{{char}}", "Toko")
                                .replace("{{target}}", "Cyber TA")
                        }
                    },
                )
                if (macroOut.isNotBlank()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(theme.cardElevated)
                            .padding(12.dp),
                    ) {
                        Text(text = macroOut, color = theme.accentSecondary, fontSize = 12.sp)
                    }
                }
            }
        }

        // Section 4: Character Personality & Swarm Rules
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Companion Identity & Dynamic Persona",
                    color = theme.textPrimary,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    GlassTextField(
                        value = aiIdInput,
                        onValueChange = { aiIdInput = it },
                        labelText = "Shell Slug (e.g. toko, cyber_ta)",
                        modifier = Modifier.weight(1f),
                    )
                    GlassTextField(
                        value = nicknameInput,
                        onValueChange = { nicknameInput = it },
                        labelText = "Custom Nickname",
                        modifier = Modifier.weight(1f),
                    )
                }
                GlassTextField(
                    value = personalityInput,
                    onValueChange = { personalityInput = it },
                    labelText = "Personality Prompt Directive",
                    singleLine = false,
                    modifier = Modifier.fillMaxWidth(),
                )
                GlassPillButton(
                    text = "Save Persona",
                    icon = Icons.Rounded.Save,
                    onClick = {
                        NativeEngine.executeRpcMap(
                            engineHandle,
                            "swarm.set_personality",
                            mapOf(
                                "ai_id" to aiIdInput.trim(),
                                "human_user_id" to userIdInput.trim(),
                                "name" to nicknameInput.trim(),
                                "personality" to personalityInput.trim(),
                            ),
                        )
                        statusBanner = "Saved persona for ${MobileUiFormatters.editableShellId(aiIdInput.trim())}!"
                    },
                )
            }
        }
    }
}

@Composable
private fun TierBadge(name: String, radius: String, desc: String, modifier: Modifier = Modifier) {
    val theme = LocalGhostTheme.current
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .background(theme.cardElevated)
            .padding(horizontal = 12.dp, vertical = 8.dp),
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(text = name, color = theme.textPrimary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                Text(text = radius, color = theme.accentPrimary, fontSize = 10.5.sp, fontWeight = FontWeight.Bold)
            }
            Text(text = desc, color = theme.textSecondary, fontSize = 10.sp)
        }
    }
}
