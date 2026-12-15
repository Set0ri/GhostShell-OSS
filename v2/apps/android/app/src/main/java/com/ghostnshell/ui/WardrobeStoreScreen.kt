package com.ghostnshell.ui

import androidx.compose.foundation.layout.heightIn
import androidx.compose.material.icons.rounded.Info
import com.ghostnshell.overlay.shellLedge
import androidx.compose.material.icons.rounded.RocketLaunch
import androidx.compose.ui.graphics.compositeOver
import com.ghostnshell.mobile.CircleAction
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.automirrored.rounded.Undo
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.unit.Dp
import com.ghostnshell.mobile.ShellMark
import com.ghostnshell.mobile.ShellPrint
import com.ghostnshell.mobile.SingleCardDeck
import com.ghostnshell.mobile.ExpandedDeck
import com.ghostnshell.mobile.PrintContent
import com.ghostnshell.mobile.CollectionBar
import com.ghostnshell.mobile.rememberCardView
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import com.ghostnshell.motion.AnimatedShellIcon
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
import androidx.compose.material.icons.rounded.SwapVert
import androidx.compose.material3.Text
import androidx.compose.runtime.saveable.rememberSaveable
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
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
fun WardrobeStoreScreen(
    engineHandle: Long, focusedId: Int?, stageCount: Int, homeTap: Int, openCollection: Boolean,
    deployed: Boolean, busy: Boolean, toggleDeployment: () -> Unit,
    onStageChange: (Int?) -> Unit,
    pedestal: @Composable (scrollPx: () -> Int, manage: () -> Unit, store: () -> Unit) -> Unit,
) {
    val context = LocalContext.current
    val theme = LocalGhostTheme.current
    val scope = rememberCoroutineScope()
    val spriteLoader = remember(context) { SpriteAssetRenderer(context.applicationContext) }

    val packagedShellIds = remember(context) { ShellCatalogData.availableShellIds(context) }
    var wardrobeMode by remember { mutableStateOf("companions") }
    var searchQuery by rememberSaveable { mutableStateOf("") }
    var sortField by rememberSaveable { mutableStateOf("DownloadCount") }
    var ascending by rememberSaveable { mutableStateOf(false) }
    var activeStoreTab by remember { mutableStateOf("0") }
    var targetShellId by remember { mutableStateOf("ghostshell") }
    var expandedDossierShellId by rememberSaveable { mutableStateOf<String?>(null) }
    var banner by remember { mutableStateOf("") }
    var bannerIsError by remember { mutableStateOf(false) }
    var spriteReloadTick by remember { mutableIntStateOf(0) }

    var newShellName by remember { mutableStateOf("Aurora Sentinel") }
    var newShellQuote by remember { mutableStateOf("Standing watch in liquid starlight!") }
    var newShellBio by remember { mutableStateOf("Custom modular companion minted in the Composable Store.") }
    var newShellHex by remember { mutableStateOf("#38BDF8") }
    var newShellRecipe by remember { mutableStateOf("eat_popcorn") }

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
            ),
        )
        @Suppress("UNCHECKED_CAST")
        shells = (res.arr("shells") as? List<Map<String, Any?>>).orEmpty()
            .filter { ShellCatalogData.isRenderable(it, packagedShellIds) }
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

    LaunchedEffect(engineHandle, searchQuery, sortField, ascending, focusedId, stageCount) {
        refreshCatalog()
    }

    LaunchedEffect(banner) {
        if (banner.isNotEmpty() && !bannerIsError) {
            kotlinx.coroutines.delay(2400)
            banner = ""
        }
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
            setStatus("Lighting ${if (nextOn) "on" else "off"} for $name")
            refreshCatalog()
        }
    }

    fun spawnCompanionById(sid: String, label: String): Boolean {
        targetShellId = sid
        val outcome = runCatching {
            NativeEngine.executeRpcMap(engineHandle, "engine.spawn_companion", mapOf("shell_id" to sid))
        }
        val res = outcome.getOrNull()
        val rpcErr = res?.obj("error")?.str("message").orEmpty()
        if (outcome.isFailure || res == null || rpcErr.isNotEmpty()) {
            setStatus("Could not add $label. ${rpcErr.ifEmpty { outcome.exceptionOrNull()?.message ?: "Try again." }}", isError = true)
            return false
        } else {
            onStageChange(res.numInt("companion_id", -1).takeIf { it >= 0 })
            setStatus("$label joined the stage.")
            refreshCatalog()
            return true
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
            onStageChange(null)
            setStatus("$label is back in Shelldex.")
            refreshCatalog()
        }
    }

    val activeShellIds = remember(activeCompanions) {
        activeCompanions.map { ShellCatalogData.normalizeShellId(it.str("shell_id")) }.toSet()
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
            "ignis" to "Ignis",
        )
    }

    var showSquad by remember { mutableStateOf(false) }
    var showFilters by remember { mutableStateOf(false) }
    var showTargets by remember { mutableStateOf(false) }
    var cards by rememberCardView()
    var searching by rememberSaveable { mutableStateOf(false) }
    val gridState = rememberLazyGridState(initialFirstVisibleItemIndex = if (openCollection) 1 else 0)
    val storeState = rememberLazyGridState()
    val searchState = rememberLazyGridState()
    val searchFocus = remember { FocusRequester() }
    var focusSearch by remember { mutableStateOf(false) }
    fun clearSearch() {
        searching = false
        showFilters = false
        searchQuery = ""
    }
    fun manageStage() {
        clearSearch()
        showSquad = true
        scope.launch { gridState.animateScrollToItem(0) }
    }
    var seenHomeTap by remember { mutableStateOf(homeTap) }
    LaunchedEffect(homeTap) {
        if (seenHomeTap != homeTap) {
            seenHomeTap = homeTap
            expandedDossierShellId = null
            wardrobeMode = "companions"
            showSquad = false
            clearSearch()
            gridState.animateScrollToItem(0)
        }
    }
    androidx.activity.compose.BackHandler(enabled = wardrobeMode == "store" || showSquad || searching) {
        when {
            wardrobeMode == "store" -> wardrobeMode = "companions"
            searching -> clearSearch()
            else -> showSquad = false
        }
    }
    val deckIds = remember(shells) { shells.map { it.str("id") } }
    var deckId by rememberSaveable { mutableStateOf("") }
    val print: PrintContent = { index, modifier, back, pose ->
        val shell = shells[index]
        val sid = shell.str("id")
        val display = MobileUiFormatters.formatShellDisplay(sid, shell.str("name"), shell.str("category"), shell.numLong("download_count"))
        val image = remember(sid, spriteReloadTick) { spriteLoader.loadPreviewBitmap(sid) }
        ShellPrint(sid, display.cleanTitle, image?.takeUnless { it.isRecycled }?.asImageBitmap(),
            modifier.shellLedge(), back, shell.str("quote").ifBlank { shell.str("bio") }, pose)
    }
    if (selectedDossierShell != null) {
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

        var more by remember(sid) { mutableStateOf(false) }
        ExpandedDeck(deckIds, sid, display.cleanTitle, theme.chrome,
            onSelect = { expandedDossierShellId = it; deckId = it },
            onClose = { expandedDossierShellId = null }, print = print) {
            if (banner.isNotEmpty()) Text(banner, color = if (bannerIsError) GhostGlassPalette.AccentRose
                else theme.accentSecondary, fontSize = 13.sp)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                val current = activeCompanions.firstOrNull { ShellCatalogData.normalizeShellId(it.str("shell_id")) == normSid }
                val recall = deployed && current != null
                GlassPillButton(if (recall) "Recall" else "Deploy", {
                    if (recall) {
                        despawnCompanionById(current!!.numInt("companion_id"), display.cleanTitle)
                    } else if (current != null || spawnCompanionById(sid, display.cleanTitle)) {
                        if (!deployed) {
                            expandedDossierShellId = null
                            toggleDeployment()
                        }
                    }
                }, Modifier.weight(1f), if (recall) Icons.AutoMirrored.Rounded.Undo else Icons.Rounded.RocketLaunch,
                    primary = !recall, enabled = !busy, compact = true)
                GlassPillButton("Customize", {
                    expandedDossierShellId = null
                    targetShellId = sid
                    wardrobeMode = "store"
                    scope.launch { storeState.scrollToItem(0) }
                }, Modifier.weight(1f), Icons.Rounded.AutoAwesome, compact = true)
                CircleAction(Icons.Rounded.Info, "About", theme.textPrimary) { more = !more }
            }
            if (more) {
                Column(Modifier.fillMaxWidth().heightIn(max = 156.dp).verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    GlassPillButton(if (shellLightOn) "Light on" else "Light off",
                        { toggleShellLighting(sid, display.cleanTitle) }, icon = Icons.Rounded.LightMode, compact = true)
                    if (quote.isNotBlank()) Text("“$quote”", color = theme.textPrimary, fontSize = 16.sp, lineHeight = 23.sp)
                    if (bio.isNotBlank()) Text(bio, color = theme.textPrimary, fontSize = 14.sp, lineHeight = 21.sp)
                    Text("${display.categoryBadge} · ${display.downloadsCompact} downloads",
                        color = theme.textSecondary, fontSize = 13.sp)
                    Text("Scuffles · $wins wins · $losses losses", color = theme.textSecondary, fontSize = 13.sp)
                    Text(if (bespoke.isEmpty()) "35 standard actions" else bespoke.joinToString(", ") { it.label },
                        color = theme.textSecondary, fontSize = 13.sp)
                }
            }
        }
    }
    LazyVerticalGrid(
        state = when {
            wardrobeMode == "store" -> storeState
            searching -> searchState
            else -> gridState
        },
        columns = if (cards) GridCells.Adaptive(134.dp) else GridCells.Fixed(1),
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        if (wardrobeMode == "companions") {
            if (!searching) item(key = "pedestal", span = { GridItemSpan(maxLineSpan) }) {
                if (showSquad) {
                    Column {
                        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                            com.ghostnshell.mobile.ShellMark(Modifier.size(25.dp))
                            Text(activeCompanions.size.toString(), Modifier.weight(1f).padding(start = 8.dp), color = theme.textPrimary,
                                fontSize = 21.sp, fontWeight = FontWeight.Bold)
                            CircleAction(Icons.Rounded.Close, "Close manager", theme.textPrimary) { showSquad = false }
                        }
                        ActiveSquadRibbon(activeCompanions, spriteLoader, spriteReloadTick,
                            { sid, title -> spawnCompanionById(sid, title) }, ::despawnCompanionById)
                    }
                } else pedestal({ gridState.firstVisibleItemScrollOffset }, ::manageStage) { wardrobeMode = "store" }
            }
            item(key = "shelldex", span = { GridItemSpan(maxLineSpan) }) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    CollectionBar(theme.textPrimary, theme.chrome, cards, searching,
                        onJump = { if (searching) clearSearch() else scope.launch { gridState.animateScrollToItem(1) } },
                        onSearch = {
                            if (searching) clearSearch() else {
                                focusSearch = true
                                searching = true
                                scope.launch { searchState.scrollToItem(0) }
                            }
                        },
                        onLayout = { cards = it })
                    if (searching) Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        GlassTextField(searchQuery, { searchQuery = it }, "Search shells",
                            Modifier.weight(1f).focusRequester(searchFocus))
                        LaunchedEffect(Unit) {
                            if (focusSearch) {
                                searchFocus.requestFocus()
                                focusSearch = false
                            }
                        }
                        CircleAction(Icons.Rounded.Tune, "Sort shells", theme.textPrimary) { showFilters = !showFilters }
                    }
                    if (showFilters) {
                        GlassSegmentedRow(listOf("DownloadCount" to "Popular", "Date" to "Newest",
                            "Name" to "Name", "Theme" to "Theme"), sortField, { sortField = it })
                        GlassPillButton(if (ascending) "Ascending" else "Descending",
                            { ascending = !ascending }, icon = Icons.Rounded.SwapVert, compact = true)
                    }
                    if (banner.isNotEmpty()) Text(banner, color = if (bannerIsError) GhostGlassPalette.AccentRose
                        else theme.accentSecondary, fontSize = 13.sp)
                    if (shells.isEmpty() && searchQuery.isNotBlank()) Text("No matching shells",
                        color = theme.textSecondary, fontSize = 14.sp)
                }
            }

            if (!cards && deckIds.isNotEmpty()) item(key = "deck", span = { GridItemSpan(maxLineSpan) }) {
                SingleCardDeck(deckIds, deckId, theme.textPrimary, onSelect = { deckId = it },
                    onOpen = { expandedDossierShellId = it }, print = print)
            }
            if (cards) items(items = shells, key = { it.str("id") }) { shell ->
                val sid = shell.str("id")
                val rawName = shell.str("name")
                val category = shell.str("category")
                val downloads = shell.numLong("download_count")
                val display = remember(sid, rawName, category, downloads) {
                    MobileUiFormatters.formatShellDisplay(sid, rawName, category, downloads)
                }
                val previewBmp = remember(sid, spriteReloadTick) { spriteLoader.loadPreviewBitmap(sid) }
                val isSpawned = ShellCatalogData.normalizeShellId(sid) in activeShellIds
                val preview = previewBmp?.takeUnless { it.isRecycled }?.asImageBitmap()
                val inspect: () -> Unit = { targetShellId = sid; expandedDossierShellId = sid }
                val action = if (isSpawned) "Manage ${display.cleanTitle} on stage" else "Add ${display.cleanTitle} to stage"
                val changeStage: () -> Unit = {
                    if (isSpawned) manageStage() else spawnCompanionById(sid, display.cleanTitle)
                }
                Box(Modifier.fillMaxWidth()) {
                    ShellPrint(sid, display.cleanTitle, preview,
                        Modifier.fillMaxWidth().shellLedge().clip(RoundedCornerShape(percent = 6))
                            .combinedClickable(role = Role.Button,
                                onClickLabel = "Inspect ${display.cleanTitle}",
                                onClick = inspect,
                                onLongClickLabel = "Toggle lighting",
                                onLongClick = { toggleShellLighting(sid, display.cleanTitle) }))
                    val add = remember { androidx.compose.foundation.interaction.MutableInteractionSource() }
                    Box(Modifier.align(Alignment.TopStart).size(48.dp).clip(CircleShape)
                        .clickable(add, null, role = Role.Button, onClick = changeStage), contentAlignment = Alignment.Center) {
                        AnimatedShellIcon(if (isSpawned) Icons.Rounded.Check else Icons.Rounded.Add,
                            action, Modifier.size(30.dp).background(
                                if (isSpawned) theme.chrome.selection.compositeOver(theme.chrome.elevated)
                                else theme.chrome.elevated.copy(alpha = .94f), CircleShape).padding(5.dp),
                            if (isSpawned) theme.chrome.selectedText else theme.chrome.secondary, add)
                    }
                }
            }
        } else {
            item(key = "store_header", span = { GridItemSpan(maxLineSpan) }) {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Text("Store", Modifier.weight(1f), color = theme.textPrimary, fontSize = 25.sp, fontWeight = FontWeight.Bold)
                    CircleAction(Icons.Rounded.Close, "Close store", theme.textPrimary) { wardrobeMode = "companions" }
                }
            }
            item(key = "wardrobe_store_panel", span = { GridItemSpan(maxLineSpan) }) {
                LiquidGlassCard(modifier = Modifier.fillMaxWidth(), contentPadding = 14.dp) {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        val targetDisplay = remember(targetShellId) {
                            MobileUiFormatters.formatShellDisplay(targetShellId, "", "Companion", 0L)
                        }
                        GlassPillButton(
                            text = "Customize ${targetDisplay.cleanTitle}",
                            icon = if (showTargets) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                            onClick = { showTargets = !showTargets },
                        )
                        if (showTargets) GlassFlowPillGroup(
                            options = shippedQuickPicks.map { (id, label) -> id to label },
                            selectedKey = targetShellId,
                            onSelect = { targetShellId = it; showTargets = false },
                            compact = true,
                        )
                        GlassSegmentedRow(
                            options = listOf("0" to "Actions", "1" to "Recipes", "2" to "Packs", "3" to "Cards", "4" to "Mint"),
                            selectedKey = activeStoreTab, onSelect = { activeStoreTab = it },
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
                                    text = "Create Shell",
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
                                    text = "Create and add to stage",
                                    icon = Icons.Rounded.AddCircle,
                                    primary = true,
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
                                                    onStageChange(res.numInt("spawned_companion_id", -1).takeIf { it >= 0 })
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
internal fun ShellAvatar(sid: String, loader: SpriteAssetRenderer, size: Dp, refresh: Int = 0) {
    val theme = LocalGhostTheme.current
    val image = remember(loader, sid, refresh) { loader.loadPreviewBitmap(sid) }
    Box(Modifier.size(size).background(theme.bgDeep, CircleShape).padding(2.dp)
        .background(theme.accentPrimary.copy(.13f), CircleShape).padding(3.dp), contentAlignment = Alignment.Center) {
        if (image != null && !image.isRecycled) Image(image.asImageBitmap(), null, Modifier.fillMaxSize())
        else ShellMark(Modifier.fillMaxSize())
    }
}

@Composable
private fun ActiveSquadRibbon(
    activeCompanions: List<Map<String, Any?>>,
    spriteLoader: SpriteAssetRenderer,
    spriteReloadTick: Int,
    onQuickSpawn: (String, String) -> Unit,
    onRecall: (Int, String) -> Unit,
) {
    val theme = LocalGhostTheme.current
    LiquidGlassCard(Modifier.fillMaxWidth(), contentPadding = 10.dp) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            if (activeCompanions.isEmpty()) {
                Text("Tap + on a card to put it on stage.", Modifier.padding(8.dp), color = theme.textSecondary, fontSize = 14.sp)
            }
            activeCompanions.forEach { companion ->
                val sid = companion.str("shell_id")
                val display = MobileUiFormatters.formatShellDisplay(sid, companion.str("name"), "Companion", 0L)
                val title = display.cleanTitle
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(48.dp).clip(CircleShape)
                        .clickable(role = Role.Button, onClickLabel = "Add another $title") { onQuickSpawn(sid, title) }) {
                        ShellAvatar(sid, spriteLoader, 46.dp, spriteReloadTick)
                        AnimatedShellIcon(Icons.Rounded.Add, "Add another $title",
                            Modifier.align(Alignment.BottomEnd).size(18.dp).background(theme.cardElevated, CircleShape),
                            theme.accentPrimary)
                    }
                    Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                        Text(title, color = theme.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                        Text(display.personaSubtitle, color = theme.textSecondary, fontSize = 12.sp)
                    }
                    GlassPillButton("Recall", { onRecall(companion.numInt("companion_id"), title) },
                        icon = Icons.AutoMirrored.Rounded.Undo, compact = true)
                }
            }
        }
    }
}
