package com.ghostnshell.ui

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AddCircle
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.SwapVert
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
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
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.ShellCatalogData
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.numLong
import com.ghostnshell.engine.obj
import com.ghostnshell.engine.str
import com.ghostnshell.overlay.SpriteAssetRenderer
import kotlinx.coroutines.launch

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun WardrobeStoreScreen(engineHandle: Long) {
    val context = LocalContext.current
    val theme = LocalGhostTheme.current
    val scope = rememberCoroutineScope()
    val spriteLoader = remember(context) { SpriteAssetRenderer(context.applicationContext) }

    var searchQuery by remember { mutableStateOf("") }
    var sortField by remember { mutableStateOf("DownloadCount") }
    var ascending by remember { mutableStateOf(false) }
    var activeStoreTab by remember { mutableIntStateOf(0) }
    var targetShellId by remember { mutableStateOf("draco_24fps") }
    var expandedDossierShellId by remember { mutableStateOf<String?>(null) }
    var banner by remember { mutableStateOf("") }
    var spriteReloadTick by remember { mutableIntStateOf(0) }

    var newShellName by remember { mutableStateOf("Aurora Sentinel") }
    var newShellQuote by remember { mutableStateOf("Standing watch in liquid starlight!") }
    var newShellBio by remember { mutableStateOf("Custom modular companion minted in the Composable Store.") }
    var newShellHex by remember { mutableStateOf("#38BDF8") }
    var newShellRecipe by remember { mutableStateOf("eat_popcorn") }

    var totalCount by remember { mutableIntStateOf(50) }
    var shells by remember { mutableStateOf<List<Map<String, Any?>>>(emptyList()) }
    var storeData by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var scuffleBoard by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var lightingOverrides by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var globalLighting by remember { mutableStateOf(true) }

    fun refreshCatalog() {
        val res = NativeEngine.executeRpcMap(
            engineHandle,
            "catalog.list_shells",
            mapOf(
                "query" to searchQuery,
                "sort_field" to sortField,
                "sort_order" to if (ascending) "Ascending" else "Descending",
                "only_available" to true,
            ),
        )
        totalCount = res.numInt("total_catalog_count", 50)
        @Suppress("UNCHECKED_CAST")
        shells = (res.arr("shells") as? List<Map<String, Any?>>).orEmpty()
        storeData = NativeEngine.executeRpcMap(engineHandle, "catalog.get_store")
        val sw = NativeEngine.executeRpcMap(engineHandle, "swarm.get_state")
        scuffleBoard = sw.obj("scuffle_leaderboard").orEmpty()
        val casc = NativeEngine.executeRpcMap(engineHandle, "settings.get_cascade")
        lightingOverrides = casc.obj("cascade")?.obj("per_shell_lighting_overrides").orEmpty()
        globalLighting = casc.obj("performance_mode")?.bool("lighting_enabled", true) ?: true
    }

    LaunchedEffect(engineHandle, searchQuery, sortField, ascending) {
        refreshCatalog()
    }

    fun isShellLightingOn(sid: String): Boolean {
        val normSid = ShellCatalogData.normalizeShellId(sid)
        return (lightingOverrides[sid] as? Boolean)
            ?: (lightingOverrides[normSid] as? Boolean)
            ?: globalLighting
    }

    fun toggleShellLighting(sid: String, name: String) {
        val curOn = isShellLightingOn(sid)
        val nextOn = !curOn
        NativeEngine.executeRpcMap(
            engineHandle,
            "settings.update_cascade",
            mapOf("shell_lighting_id" to sid, "shell_lighting_enabled" to nextOn),
        )
        banner = "$name Living Light -> ${if (nextOn) "ON" else "OFF"}"
        refreshCatalog()
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item(key = "wardrobe_search_header") {
            LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "Companions & Add-ons (${shells.size} / $totalCount)",
                        color = GhostGlassPalette.TextPrimary,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = "Tap any card for profile & stats · Long-press to toggle Living Light",
                        color = GhostGlassPalette.TextSecondary,
                        fontSize = 11.5.sp,
                    )
                    GlassTextField(
                        value = searchQuery,
                        onValueChange = { searchQuery = it },
                        labelText = "Search companions, themes, quotes...",
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        val sortOptions = listOf(
                            "DownloadCount" to "Popular",
                            "Date" to "Newest",
                            "Name" to "Name",
                            "Theme" to "Theme",
                        )
                        for ((field, displayLabel) in sortOptions) {
                            GlassPillButton(
                                text = displayLabel,
                                selected = sortField == field,
                                onClick = { sortField = field },
                            )
                        }
                        GlassPillButton(
                            text = if (ascending) "Asc" else "Desc",
                            icon = Icons.Rounded.SwapVert,
                            selected = ascending,
                            onClick = { ascending = !ascending },
                        )
                    }
                    if (banner.isNotEmpty()) {
                        Text(text = banner, color = theme.accentSecondary, fontSize = 12.sp)
                    }
                }
            }
        }

        item(key = "wardrobe_modular_store") {
            LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "Composable Modular Store (Target: $targetShellId)",
                        color = GhostGlassPalette.TextPrimary,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    val tabs = listOf("Actions", "Recipes", "Behavior Packs", "Character Cards", "Create New Shell")
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        tabs.forEachIndexed { idx, label ->
                            GlassPillButton(
                                text = label,
                                selected = activeStoreTab == idx,
                                onClick = { activeStoreTab = idx },
                            )
                        }
                    }
                    if (activeStoreTab == 4) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(theme.cardElevated)
                                .padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Text(
                                text = "Mint a Brand-New Custom Shell",
                                color = GhostGlassPalette.TextPrimary,
                                fontSize = 13.5.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                            GlassTextField(value = newShellName, onValueChange = { newShellName = it }, labelText = "Character Name", modifier = Modifier.fillMaxWidth())
                            GlassTextField(value = newShellQuote, onValueChange = { newShellQuote = it }, labelText = "Signature Quote", modifier = Modifier.fillMaxWidth())
                            GlassTextField(value = newShellBio, onValueChange = { newShellBio = it }, labelText = "Persona & Bio", modifier = Modifier.fillMaxWidth())
                            GlassTextField(value = newShellHex, onValueChange = { newShellHex = it }, labelText = "Aura Accent Hex (#RRGGBB)", modifier = Modifier.fillMaxWidth())
                            Row(
                                modifier = Modifier.horizontalScroll(rememberScrollState()),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                for (rec in listOf("eat_popcorn", "slytherin_silk_aura", "pirate_feast_glow")) {
                                    GlassPillButton(
                                        text = "Recipe: $rec",
                                        selected = newShellRecipe == rec,
                                        onClick = { newShellRecipe = rec },
                                    )
                                }
                            }
                            GlassPillButton(
                                text = "Create & Spawn Custom Shell",
                                icon = Icons.Rounded.AddCircle,
                                selected = true,
                                onClick = {
                                    scope.launch {
                                        val res = NativeEngine.executeRpcAsync(
                                            engineHandle,
                                            "catalog.create_shell",
                                            mapOf(
                                                "name" to newShellName,
                                                "quote" to newShellQuote,
                                                "bio" to newShellBio,
                                                "hex_color" to newShellHex,
                                                "recipe_ids" to listOf(newShellRecipe),
                                                "spawn" to true,
                                            ),
                                        )
                                        val createdId = res.str("shell_id")
                                        val compiled = (res["compiled_sprites"] as? Map<*, *>)
                                            ?: (res.obj("shell")?.get("compiled_sprites") as? Map<*, *>)
                                        if (createdId.isNotEmpty()) {
                                            SpriteAssetRenderer.materializeCompiledSprites(context.applicationContext, createdId, compiled)
                                            targetShellId = createdId
                                            spriteReloadTick += 1
                                            banner = "Minted & spawned '$newShellName' ($createdId)"
                                        }
                                        refreshCatalog()
                                    }
                                },
                            )
                        }
                    } else {
                        val itemsKey = when (activeStoreTab) {
                            0 -> "generic_actions"
                            1 -> "recipes"
                            2 -> "behavior_packs"
                            else -> "character_cards"
                        }
                        @Suppress("UNCHECKED_CAST")
                        val entries = (storeData.arr(itemsKey) as? List<Map<String, Any?>>).orEmpty()
                        for (entry in entries) {
                            val eid = entry.str("id")
                            val ename = entry.str("name")
                            val desc = entry.str("description", entry.str("canonical_quote"))
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(theme.cardElevated)
                                    .padding(10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                    Text(text = ename, color = GhostGlassPalette.TextPrimary, fontSize = 13.5.sp, fontWeight = FontWeight.Medium)
                                    Text(text = desc, color = GhostGlassPalette.TextSecondary, fontSize = 11.5.sp)
                                }
                                GlassPillButton(
                                    text = "Apply",
                                    icon = Icons.Rounded.AutoAwesome,
                                    onClick = {
                                        val (rpc, paramKey) = when (activeStoreTab) {
                                            0 -> "catalog.apply_generic_action" to "action_id"
                                            1 -> "catalog.apply_shell_recipe" to "recipe_id"
                                            2 -> "catalog.apply_behavior_pack" to "pack_id"
                                            else -> "catalog.apply_character_card" to "card_id"
                                        }
                                        NativeEngine.executeRpcMap(engineHandle, rpc, mapOf("shell_id" to targetShellId, paramKey to eid))
                                        banner = "Applied '$ename' to $targetShellId"
                                        refreshCatalog()
                                    },
                                )
                            }
                        }
                    }
                }
            }
        }

        items(items = shells, key = { it.str("id") }) { shell ->
            val sid = shell.str("id")
            val name = shell.str("name")
            val category = shell.str("category")
            val downloads = shell.numLong("download_count")
            val themeObj = shell.obj("theme")
            val themeName = themeObj?.str("name") ?: ""
            val themeHex = themeObj?.str("hex_color") ?: "#818CF8"
            val quote = shell.str("quote")
            val bio = shell.str("bio")
            val previewBmp = remember(sid, spriteReloadTick) { spriteLoader.loadPreviewBitmap(sid) }
            val shellLightOn = isShellLightingOn(sid)
            val isExpanded = expandedDossierShellId == sid

            val pastelCardOverride = if (theme.isLight) {
                val parsed = parseComposeHexSafe(themeHex)
                lerp(Color.White, parsed, 0.11f)
            } else {
                null
            }

            LiquidGlassCard(
                modifier = Modifier
                    .fillMaxWidth()
                    .combinedClickable(
                        onClick = {
                            targetShellId = sid
                            expandedDossierShellId = if (isExpanded) null else sid
                        },
                        onLongClick = { toggleShellLighting(sid, name) },
                    ),
                containerColorOverride = pastelCardOverride,
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(
                            modifier = Modifier
                                .size(56.dp)
                                .clip(RoundedCornerShape(16.dp))
                                .background(theme.cardElevated),
                            contentAlignment = Alignment.Center,
                        ) {
                            if (previewBmp != null) {
                                Image(
                                    bitmap = previewBmp.asImageBitmap(),
                                    contentDescription = name,
                                    modifier = Modifier.size(46.dp),
                                )
                            } else {
                                Text(text = sid.take(2).uppercase(), color = theme.accentPrimary, fontWeight = FontWeight.Bold)
                            }
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(text = name, color = GhostGlassPalette.TextPrimary, fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold)
                            Text(
                                text = "$category  |  $themeName  |  $downloads DL  |  Light: ${if (shellLightOn) "ON" else "OFF"}",
                                color = GhostGlassPalette.TextSecondary,
                                fontSize = 11.sp,
                            )
                            Text(text = quote, color = GhostGlassPalette.TextMuted, fontSize = 11.5.sp, maxLines = 2)
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp), horizontalAlignment = Alignment.End) {
                            GlassPillButton(
                                text = "Spawn",
                                icon = Icons.Rounded.AddCircle,
                                selected = targetShellId == sid,
                                onClick = {
                                    targetShellId = sid
                                    val r = NativeEngine.executeRpcMap(engineHandle, "engine.spawn_companion", mapOf("shell_id" to sid))
                                    banner = "Spawned $name (#${r.numInt("companion_id")})"
                                },
                            )
                        }
                    }

                    if (isExpanded) {
                        val normSid = ShellCatalogData.normalizeShellId(sid)
                        val scuffleEntry = scuffleBoard.obj(sid) ?: scuffleBoard.obj(normSid) ?: scuffleBoard.obj(sid.removeSuffix("_24fps"))
                        val wins = scuffleEntry?.numInt("wins") ?: 0
                        val losses = scuffleEntry?.numInt("losses") ?: 0
                        val bespoke = ShellCatalogData.getBespokeActionsForShell(sid)
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(theme.cardElevated)
                                .padding(10.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            if (bio.isNotBlank()) {
                                Text(text = bio, color = GhostGlassPalette.TextPrimary, fontSize = 12.sp)
                            }
                            Text(
                                text = "Foraging Scuffles: ${wins}W - ${losses}L  |  Bespoke Actions: ${if (bespoke.isEmpty()) "Standard 35" else bespoke.joinToString(", ") { it.label }}",
                                color = theme.accentSecondary,
                                fontSize = 11.5.sp,
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                GlassPillButton(
                                    text = if (shellLightOn) "Disable Living Light" else "Enable Living Light",
                                    icon = Icons.Rounded.LightMode,
                                    selected = shellLightOn,
                                    onClick = { toggleShellLighting(sid, name) },
                                )
                            }
                        }
                    }
                }
            }
        }
        item(key = "wardrobe_footer") {
            Spacer(modifier = Modifier.height(12.dp))
        }
    }
}

private fun parseComposeHexSafe(hex: String): Color =
    runCatching { Color(android.graphics.Color.parseColor(hex)) }.getOrDefault(Color(0xFF818CF8))
