package com.ghostnshell.ui

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items as lazyRowItems
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AddCircle
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.RocketLaunch
import androidx.compose.material.icons.rounded.SwapVert
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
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
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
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

    var wardrobeMode by remember { mutableStateOf("companions") }
    var searchQuery by remember { mutableStateOf("") }
    var sortField by remember { mutableStateOf("DownloadCount") }
    var ascending by remember { mutableStateOf(false) }
    var activeStoreTab by remember { mutableStateOf("0") }
    var targetShellId by remember { mutableStateOf("ghostshell") }
    var expandedDossierShellId by remember { mutableStateOf<String?>(null) }
    var banner by remember { mutableStateOf("") }
    var bannerIsError by remember { mutableStateOf(false) }
    var spriteReloadTick by remember { mutableIntStateOf(0) }

    var newShellName by remember { mutableStateOf("Aurora Sentinel") }
    var newShellQuote by remember { mutableStateOf("Standing watch in liquid starlight!") }
    var newShellBio by remember { mutableStateOf("Custom modular companion minted in the Composable Store.") }
    var newShellHex by remember { mutableStateOf("#38BDF8") }
    var newShellRecipe by remember { mutableStateOf("eat_popcorn") }

    var totalCount by remember { mutableIntStateOf(50) }
    var shells by remember { mutableStateOf<List<Map<String, Any?>>>(emptyList()) }
    var activeCompanions by remember { mutableStateOf<List<Map<String, Any?>>>(emptyList()) }
    var storeData by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var scuffleBoard by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var lightingOverrides by remember { mutableStateOf<Map<String, Any?>>(emptyMap()) }
    var globalLighting by remember { mutableStateOf(true) }

    fun setStatus(message: String, isError: Boolean = false) {
        banner = message
        bannerIsError = isError
    }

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
        val world = NativeEngine.executeRpcMap(engineHandle, "engine.get_world_state")
        @Suppress("UNCHECKED_CAST")
        activeCompanions = (world.arr("companions") as? List<Map<String, Any?>>).orEmpty()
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
        val nextOn = !isShellLightingOn(sid)
        val res = NativeEngine.executeRpcMap(
            engineHandle,
            "settings.update_cascade",
            mapOf("shell_lighting_id" to sid, "shell_lighting_enabled" to nextOn),
        )
        val err = res.obj("error")?.str("message").orEmpty()
        if (err.isNotEmpty()) {
            setStatus("Lighting update failed: $err", isError = true)
        } else {
            setStatus("$name Living Light -> ${if (nextOn) "ON" else "OFF"}")
            refreshCatalog()
        }
    }

    fun spawnCompanionById(sid: String, label: String) {
        targetShellId = sid
        val outcome = runCatching {
            NativeEngine.executeRpcMap(engineHandle, "engine.spawn_companion", mapOf("shell_id" to sid))
        }
        val res = outcome.getOrNull()
        val rpcErr = res?.obj("error")?.str("message").orEmpty()
        if (outcome.isFailure || res == null || rpcErr.isNotEmpty()) {
            setStatus("Failed to spawn $label: ${rpcErr.ifEmpty { outcome.exceptionOrNull()?.message ?: "unknown error" }}", isError = true)
        } else {
            setStatus("Spawned $label (#${res.numInt("companion_id")})")
            refreshCatalog()
        }
    }

    fun despawnCompanionById(cid: Int, label: String) {
        val outcome = runCatching {
            NativeEngine.executeRpcMap(engineHandle, "engine.despawn_companion", mapOf("companion_id" to cid))
        }
        val res = outcome.getOrNull()
        val rpcErr = res?.obj("error")?.str("message").orEmpty()
        if (outcome.isFailure || res == null || rpcErr.isNotEmpty()) {
            setStatus("Failed to recall $label: ${rpcErr.ifEmpty { outcome.exceptionOrNull()?.message ?: "unknown error" }}", isError = true)
        } else {
            setStatus("Recalled $label (#$cid)")
            refreshCatalog()
        }
    }

    val activeShellIds = remember(activeCompanions) {
        activeCompanions.map { it.str("shell_id") }.toSet()
    }
    val selectedDossierShell = remember(expandedDossierShellId, shells) {
        shells.firstOrNull { it.str("id") == expandedDossierShellId }
    }
    val shippedQuickPicks = remember {
        listOf(
            "ghostshell" to "GhostShell",
            "vesper" to "Vesper",
            "antigravity_ta_24fps" to "Cyber TA",
            "kaori" to "Kaori",
            "orbi_navy" to "Orbi Navy",
            "pip" to "Pip",
        )
    }

    LazyVerticalGrid(
        columns = GridCells.Fixed(2),
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        item(key = "wardrobe_mode_toggle", span = { GridItemSpan(maxLineSpan) }) {
            GlassSegmentedRow(
                options = listOf(
                    "companions" to "Companions (${shells.size}/$totalCount)",
                    "store" to "Modular Store & Mint",
                ),
                selectedKey = wardrobeMode,
                onSelect = { wardrobeMode = it },
            )
        }

        item(key = "wardrobe_active_squad", span = { GridItemSpan(maxLineSpan) }) {
            ActiveSquadRibbon(
                activeCompanions = activeCompanions,
                quickPicks = shippedQuickPicks,
                spriteLoader = spriteLoader,
                spriteReloadTick = spriteReloadTick,
                onQuickSpawn = ::spawnCompanionById,
                onRecall = ::despawnCompanionById,
            )
        }

        if (wardrobeMode == "companions") {
            item(key = "wardrobe_search_sort", span = { GridItemSpan(maxLineSpan) }) {
                LiquidGlassCard(modifier = Modifier.fillMaxWidth(), contentPadding = 12.dp) {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        GlassTextField(
                            value = searchQuery,
                            onValueChange = { searchQuery = it },
                            labelText = "Search companions, themes, quotes...",
                            modifier = Modifier.fillMaxWidth(),
                        )
                        GlassFlowPillGroup(
                            options = listOf(
                                "DownloadCount" to "Popular",
                                "Date" to "Newest",
                                "Name" to "Name",
                                "Theme" to "Theme",
                            ),
                            selectedKey = sortField,
                            onSelect = { sortField = it },
                            compact = true,
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = "Tap card for dossier · Long-press for light",
                                color = theme.textSecondary,
                                fontSize = 11.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f).padding(end = 8.dp),
                            )
                            GlassPillButton(
                                text = if (ascending) "Asc" else "Desc",
                                icon = Icons.Rounded.SwapVert,
                                selected = ascending,
                                compact = true,
                                onClick = { ascending = !ascending },
                            )
                        }
                        if (banner.isNotEmpty()) {
                            Text(
                                text = banner,
                                color = if (bannerIsError) GhostGlassPalette.AccentRose else theme.accentSecondary,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                            )
                        }
                    }
                }
            }

            if (selectedDossierShell != null) {
                item(key = "wardrobe_selected_dossier", span = { GridItemSpan(maxLineSpan) }) {
                    val sid = selectedDossierShell.str("id")
                    val rawName = selectedDossierShell.str("name")
                    val category = selectedDossierShell.str("category")
                    val downloads = selectedDossierShell.numLong("download_count")
                    val quote = selectedDossierShell.str("quote")
                    val bio = selectedDossierShell.str("bio")
                    val display = MobileUiFormatters.formatShellDisplay(sid, rawName, category, downloads)
                    val shellLightOn = isShellLightingOn(sid)
                    val normSid = ShellCatalogData.normalizeShellId(sid)
                    val scuffleEntry = scuffleBoard.obj(sid)
                        ?: scuffleBoard.obj(normSid)
                        ?: scuffleBoard.obj(sid.removeSuffix("_24fps"))
                    val wins = scuffleEntry?.numInt("wins") ?: 0
                    val losses = scuffleEntry?.numInt("losses") ?: 0
                    val bespoke = ShellCatalogData.getBespokeActionsForShell(sid)

                    LiquidGlassCard(
                        modifier = Modifier.fillMaxWidth(),
                        elevated = true,
                        contentPadding = 14.dp,
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = display.cleanTitle,
                                        color = theme.textPrimary,
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.Bold,
                                    )
                                    Text(
                                        text = "${display.personaSubtitle} · ${display.categoryBadge} · ${display.downloadsCompact}",
                                        color = theme.accentSecondary,
                                        fontSize = 11.5.sp,
                                    )
                                }
                                GlassPillButton(
                                    text = "Close",
                                    compact = true,
                                    onClick = { expandedDossierShellId = null },
                                )
                            }
                            if (quote.isNotBlank()) {
                                Text(text = quote, color = theme.textSecondary, fontSize = 12.sp)
                            }
                            if (bio.isNotBlank()) {
                                Text(text = bio, color = theme.textPrimary, fontSize = 12.sp)
                            }
                            Text(
                                text = "Foraging Scuffles: ${wins}W - ${losses}L  |  Actions: ${if (bespoke.isEmpty()) "Standard 35" else bespoke.joinToString(", ") { it.label }}",
                                color = theme.textSecondary,
                                fontSize = 11.sp,
                            )
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                GlassPillButton(
                                    text = if (shellLightOn) "Light: ON" else "Light: OFF",
                                    icon = Icons.Rounded.LightMode,
                                    selected = shellLightOn,
                                    compact = true,
                                    onClick = { toggleShellLighting(sid, display.cleanTitle) },
                                )
                                GlassPillButton(
                                    text = "Customize in Store",
                                    icon = Icons.Rounded.AutoAwesome,
                                    compact = true,
                                    onClick = {
                                        targetShellId = sid
                                        wardrobeMode = "store"
                                    },
                                )
                            }
                        }
                    }
                }
            }

            items(items = shells, key = { it.str("id") }) { shell ->
                val sid = shell.str("id")
                val rawName = shell.str("name")
                val category = shell.str("category")
                val downloads = shell.numLong("download_count")
                val themeObj = shell.obj("theme")
                val themeHex = themeObj?.str("hex_color") ?: "#818CF8"
                val display = remember(sid, rawName, category, downloads) {
                    MobileUiFormatters.formatShellDisplay(sid, rawName, category, downloads)
                }
                val previewBmp = remember(sid, spriteReloadTick) { spriteLoader.loadPreviewBitmap(sid) }
                val isSpawned = activeShellIds.contains(sid) || activeShellIds.contains(ShellCatalogData.normalizeShellId(sid))
                val isSelected = expandedDossierShellId == sid || targetShellId == sid

                val pastelCardOverride = if (theme.isLight) {
                    val parsed = parseComposeHexSafe(themeHex)
                    lerp(Color.White, parsed, 0.10f)
                } else {
                    null
                }

                LiquidGlassCard(
                    modifier = Modifier
                        .fillMaxWidth()
                        .combinedClickable(
                            onClick = {
                                targetShellId = sid
                                expandedDossierShellId = if (expandedDossierShellId == sid) null else sid
                            },
                            onLongClick = { toggleShellLighting(sid, display.cleanTitle) },
                        ),
                    elevated = isSelected,
                    containerColorOverride = pastelCardOverride,
                    cornerRadius = 20.dp,
                    contentPadding = 12.dp,
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(5.dp),
                                modifier = Modifier.weight(1f),
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(8.dp)
                                        .clip(CircleShape)
                                        .background(parseComposeHexSafe(themeHex)),
                                )
                                Text(
                                    text = display.categoryBadge,
                                    color = theme.textSecondary,
                                    fontSize = 10.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp),
                            ) {
                                if (display.fpsBadge != null) {
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(999.dp))
                                            .background(theme.accentPrimary.copy(alpha = 0.2f))
                                            .padding(horizontal = 6.dp, vertical = 2.dp),
                                    ) {
                                        Text(
                                            text = display.fpsBadge,
                                            color = theme.accentPrimary,
                                            fontSize = 9.sp,
                                            fontWeight = FontWeight.Bold,
                                        )
                                    }
                                }
                                Text(
                                    text = display.downloadsCompact,
                                    color = theme.textMuted,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.SemiBold,
                                )
                            }
                        }

                        RecessedStageWellBox(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(84.dp),
                            cornerRadius = 14.dp,
                        ) {
                            Box(
                                modifier = Modifier.fillMaxSize(),
                                contentAlignment = Alignment.Center,
                            ) {
                                if (previewBmp != null && !previewBmp.isRecycled) {
                                    Image(
                                        bitmap = previewBmp.asImageBitmap(),
                                        contentDescription = display.cleanTitle,
                                        modifier = Modifier.size(68.dp),
                                    )
                                } else {
                                    Text(
                                        text = sid.take(2).uppercase(),
                                        color = theme.accentPrimary,
                                        fontSize = 16.sp,
                                        fontWeight = FontWeight.Bold,
                                    )
                                }
                            }
                        }

                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = display.cleanTitle,
                                color = theme.textPrimary,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = display.personaSubtitle,
                                color = theme.textSecondary,
                                fontSize = 11.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }

                        GlassPillButton(
                            text = if (isSpawned) "On Stage" else "Deploy",
                            icon = if (isSpawned) Icons.Rounded.AutoAwesome else Icons.Rounded.RocketLaunch,
                            selected = isSpawned || targetShellId == sid,
                            compact = true,
                            modifier = Modifier.fillMaxWidth(),
                            onClick = { spawnCompanionById(sid, display.cleanTitle) },
                        )
                    }
                }
            }
        } else {
            item(key = "wardrobe_store_panel", span = { GridItemSpan(maxLineSpan) }) {
                LiquidGlassCard(modifier = Modifier.fillMaxWidth(), contentPadding = 14.dp) {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        val targetDisplay = remember(targetShellId) {
                            MobileUiFormatters.formatShellDisplay(targetShellId, "", "Companion", 0L)
                        }
                        Text(
                            text = "Modular Store (Target: ${targetDisplay.cleanTitle})",
                            color = theme.textPrimary,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                        GlassFlowPillGroup(
                            options = shippedQuickPicks.map { (id, label) -> id to label },
                            selectedKey = targetShellId,
                            onSelect = { targetShellId = it },
                            compact = true,
                        )
                        GlassFlowPillGroup(
                            options = listOf(
                                "0" to "Actions",
                                "1" to "Recipes",
                                "2" to "Behavior Packs",
                                "3" to "Character Cards",
                                "4" to "Mint Shell",
                            ),
                            selectedKey = activeStoreTab,
                            onSelect = { activeStoreTab = it },
                            compact = true,
                        )
                        if (banner.isNotEmpty()) {
                            Text(
                                text = banner,
                                color = if (bannerIsError) GhostGlassPalette.AccentRose else theme.accentSecondary,
                                fontSize = 12.sp,
                            )
                        }
                        if (activeStoreTab == "4") {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(16.dp))
                                    .background(theme.effectiveCardColor(elevated = true))
                                    .padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Text(
                                    text = "Mint a Custom Companion Shell",
                                    color = theme.textPrimary,
                                    fontSize = 13.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                )
                                GlassTextField(
                                    value = newShellName,
                                    onValueChange = { newShellName = it },
                                    labelText = "Character Name",
                                    modifier = Modifier.fillMaxWidth(),
                                )
                                GlassTextField(
                                    value = newShellQuote,
                                    onValueChange = { newShellQuote = it },
                                    labelText = "Signature Quote",
                                    modifier = Modifier.fillMaxWidth(),
                                )
                                GlassTextField(
                                    value = newShellBio,
                                    onValueChange = { newShellBio = it },
                                    labelText = "Persona & Bio",
                                    modifier = Modifier.fillMaxWidth(),
                                )
                                GlassTextField(
                                    value = newShellHex,
                                    onValueChange = { newShellHex = it },
                                    labelText = "Aura Accent Hex (#RRGGBB)",
                                    modifier = Modifier.fillMaxWidth(),
                                )
                                GlassFlowPillGroup(
                                    options = listOf(
                                        "eat_popcorn" to "Popcorn",
                                        "slytherin_silk_aura" to "Silk Aura",
                                        "pirate_feast_glow" to "Feast Glow",
                                    ),
                                    selectedKey = newShellRecipe,
                                    onSelect = { newShellRecipe = it },
                                    compact = true,
                                )
                                GlassPillButton(
                                    text = "Mint & Spawn Companion",
                                    icon = Icons.Rounded.AddCircle,
                                    selected = true,
                                    onClick = {
                                        scope.launch {
                                            val outcome = runCatching {
                                                NativeEngine.executeRpcAsync(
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
                                            }
                                            val res = outcome.getOrNull()
                                            val rpcErr = res?.obj("error")?.str("message").orEmpty()
                                            if (outcome.isFailure || res == null || rpcErr.isNotEmpty()) {
                                                setStatus("Mint failed: ${rpcErr.ifEmpty { outcome.exceptionOrNull()?.message ?: "unknown" }}", isError = true)
                                            } else {
                                                val createdId = res.str("shell_id")
                                                val compiled = (res["compiled_sprites"] as? Map<*, *>)
                                                    ?: (res.obj("shell")?.get("compiled_sprites") as? Map<*, *>)
                                                if (createdId.isNotEmpty()) {
                                                    SpriteAssetRenderer.materializeCompiledSprites(context.applicationContext, createdId, compiled)
                                                    targetShellId = createdId
                                                    spriteReloadTick += 1
                                                    setStatus("Minted & spawned '$newShellName' ($createdId)")
                                                }
                                                refreshCatalog()
                                            }
                                        }
                                    },
                                )
                            }
                        } else {
                            val itemsKey = when (activeStoreTab) {
                                "0" -> "generic_actions"
                                "1" -> "recipes"
                                "2" -> "behavior_packs"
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
                                        .background(theme.effectiveCardColor(elevated = true))
                                        .padding(10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                ) {
                                    Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                        Text(
                                            text = ename,
                                            color = theme.textPrimary,
                                            fontSize = 13.5.sp,
                                            fontWeight = FontWeight.Medium,
                                        )
                                        Text(
                                            text = desc,
                                            color = theme.textSecondary,
                                            fontSize = 11.5.sp,
                                        )
                                    }
                                    GlassPillButton(
                                        text = "Apply",
                                        icon = Icons.Rounded.AutoAwesome,
                                        compact = true,
                                        onClick = {
                                            val (rpc, paramKey) = when (activeStoreTab) {
                                                "0" -> "catalog.apply_generic_action" to "action_id"
                                                "1" -> "catalog.apply_shell_recipe" to "recipe_id"
                                                "2" -> "catalog.apply_behavior_pack" to "pack_id"
                                                else -> "catalog.apply_character_card" to "card_id"
                                            }
                                            val r = NativeEngine.executeRpcMap(engineHandle, rpc, mapOf("shell_id" to targetShellId, paramKey to eid))
                                            val err = r.obj("error")?.str("message").orEmpty()
                                            if (err.isNotEmpty()) {
                                                setStatus("Apply failed: $err", isError = true)
                                            } else {
                                                setStatus("Applied '$ename' to ${targetDisplay.cleanTitle}")
                                                refreshCatalog()
                                            }
                                        },
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        item(key = "wardrobe_footer", span = { GridItemSpan(maxLineSpan) }) {
            Spacer(modifier = Modifier.height(6.dp))
        }
    }
}

@Composable
private fun ActiveSquadRibbon(
    activeCompanions: List<Map<String, Any?>>,
    quickPicks: List<Pair<String, String>>,
    spriteLoader: SpriteAssetRenderer,
    spriteReloadTick: Int,
    onQuickSpawn: (String, String) -> Unit,
    onRecall: (Int, String) -> Unit,
) {
    val theme = LocalGhostTheme.current
    LiquidGlassCard(modifier = Modifier.fillMaxWidth(), contentPadding = 12.dp) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "Active Squad (${activeCompanions.size} on stage)",
                    color = theme.textPrimary,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    text = "Quick Originals",
                    color = theme.textSecondary,
                    fontSize = 11.sp,
                )
            }

            if (activeCompanions.isNotEmpty()) {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    contentPadding = PaddingValues(horizontal = 2.dp),
                ) {
                    lazyRowItems(activeCompanions, key = { it.numInt("companion_id") }) { comp ->
                        val cid = comp.numInt("companion_id")
                        val sid = comp.str("shell_id", "companion")
                        val rawName = comp.str("name", sid)
                        val cleanName = MobileUiFormatters.formatShellDisplay(sid, rawName, "Squad", 0L).cleanTitle
                        Row(
                            modifier = Modifier
                                .defaultMinSize(minHeight = 36.dp)
                                .clip(RoundedCornerShape(999.dp))
                                .background(theme.accentPrimary.copy(alpha = 0.20f))
                                .clickable(role = Role.Button, onClick = { onRecall(cid, cleanName) })
                                .padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Text(
                                text = "$cleanName #$cid",
                                color = theme.textPrimary,
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                            Icon(
                                imageVector = Icons.Rounded.Close,
                                contentDescription = "Recall $cleanName",
                                tint = theme.accentSecondary,
                                modifier = Modifier.size(14.dp),
                            )
                        }
                    }
                }
            }

            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                contentPadding = PaddingValues(horizontal = 2.dp),
            ) {
                lazyRowItems(quickPicks, key = { it.first }) { (sid, fallbackLabel) ->
                    val display = remember(sid, fallbackLabel) {
                        MobileUiFormatters.formatShellDisplay(sid, fallbackLabel, "Original", 0L)
                    }
                    val bmp = remember(sid, spriteReloadTick) { spriteLoader.loadPreviewBitmap(sid) }
                    val shape = RoundedCornerShape(14.dp)
                    Surface(
                        modifier = Modifier
                            .width(72.dp)
                            .shadow(3.dp, shape, clip = false)
                            .clip(shape)
                            .clickable(role = Role.Button, onClick = { onQuickSpawn(sid, display.cleanTitle) }),
                        shape = shape,
                        color = theme.effectiveCardColor(elevated = true),
                    ) {
                        Column(
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 6.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            if (bmp != null && !bmp.isRecycled) {
                                Image(
                                    bitmap = bmp.asImageBitmap(),
                                    contentDescription = display.cleanTitle,
                                    modifier = Modifier.size(36.dp),
                                )
                            } else {
                                Box(
                                    modifier = Modifier.size(36.dp).clip(CircleShape).background(theme.stageWellSolid),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text(
                                        text = sid.take(2).uppercase(),
                                        color = theme.accentPrimary,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                    )
                                }
                            }
                            Text(
                                text = display.cleanTitle,
                                color = theme.textPrimary,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Medium,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }
        }
    }
}

private fun parseComposeHexSafe(hex: String): Color =
    runCatching { Color(android.graphics.Color.parseColor(hex)) }.getOrDefault(Color(0xFF818CF8))
