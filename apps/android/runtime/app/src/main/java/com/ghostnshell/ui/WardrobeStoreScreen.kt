package com.ghostnshell.ui

import com.ghostnshell.mobile.DeployAction
import androidx.compose.foundation.layout.heightIn
import androidx.compose.material.icons.rounded.Info
import com.ghostnshell.overlay.shellLedge
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.platform.LocalConfiguration
import com.ghostnshell.mobile.CircleAction
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Check
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.unit.Dp
import com.ghostnshell.mobile.ShellMark
import com.ghostnshell.mobile.ShellPrint
import com.ghostnshell.mobile.ShellPrints
import com.ghostnshell.mobile.SingleCardDeck
import com.ghostnshell.mobile.StyleCard
import com.ghostnshell.mobile.styleMatches
import com.ghostnshell.mobile.rememberStyleShelf
import com.ghostnshell.mobile.ShellLanding
import com.ghostnshell.mobile.rememberShellCarousel
import com.ghostnshell.mobile.ExpandedDeck
import com.ghostnshell.mobile.DeckAction
import com.ghostnshell.mobile.PrintContent
import com.ghostnshell.mobile.CollectionBar
import com.ghostnshell.mobile.rememberCardView
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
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
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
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
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.edit
import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.MobileLineup
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.tween
import androidx.compose.material.icons.rounded.Remove
import com.ghostnshell.engine.ShellCatalogData
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.numLong
import com.ghostnshell.engine.obj
import com.ghostnshell.engine.str
import com.ghostnshell.overlay.SpriteAssetRenderer
import kotlinx.coroutines.launch

@OptIn(ExperimentalFoundationApi::class, androidx.compose.material3.ExperimentalMaterial3Api::class,
    androidx.compose.foundation.layout.ExperimentalLayoutApi::class)
@Composable
fun WardrobeStoreScreen(
    engineHandle: Long, focusedId: Int?, stageCount: Int, homeTap: Int,
    deployed: Boolean, busy: Boolean, toggleDeployment: () -> Unit,
    onStageChange: (Int?) -> Unit,
    focusedShellId: String,
    onControls: () -> Unit,
) {
    val context = LocalContext.current
    val theme = LocalGhostTheme.current
    val narrow = LocalConfiguration.current.screenWidthDp < 380
    val scope = rememberCoroutineScope()
    val spriteLoader = remember(context) { SpriteAssetRenderer(context.applicationContext) }

    val packagedShellIds = remember(context) { ShellCatalogData.availableShellIds(context) }
    var wardrobeMode by remember { mutableStateOf("companions") }
    var searchQuery by rememberSaveable { mutableStateOf("") }
    val uriHandler = LocalUriHandler.current
    val registry = remember(context) { ShellDexCatalog.load(context) }
    val community = remember(searchQuery, registry) { registry.search(searchQuery).filterNot { it.slug in com.ghostnshell.mobile.evolvingIds } }
    var browsing by remember { mutableStateOf<ShellDexCatalog.Pack?>(null) }
    browsing?.let { pack ->
        val sprite = com.ghostnshell.mobile.rememberCatalogPortrait(pack.slug)
        com.ghostnshell.mobile.SingleShellViewer(
            pack.slug, pack.name, pack.category, sprite, theme.chrome,
            { browsing = null }, "Open in ShellDex"
        ) { uriHandler.openUri(ShellDexCatalog.REPOSITORY + "#shell-" + pack.slug) }
    }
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
    var catalogIds by remember { mutableStateOf<List<String>>(emptyList()) }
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
                "query" to "", // Match family names and styles locally as well as native titles.
                "sort_field" to sortField,
                "sort_order" to if (ascending) "Ascending" else "Descending",
            ),
        )
        @Suppress("UNCHECKED_CAST")
        shells = (res.arr("shells") as? List<Map<String, Any?>>).orEmpty()
            .filter { ShellCatalogData.isRenderable(it, packagedShellIds) }
        catalogIds = shells.map { it.str("id") }
        shells = shells.filter { styleMatches(it.str("id"), it.str("name") + " " + it.str("category"), searchQuery) }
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

    val prefs = remember(context) { context.getSharedPreferences("shelldex", android.content.Context.MODE_PRIVATE) }
    var swarm by remember { mutableStateOf(prefs.getBoolean("swarm", false)) }
    var savedCrew by remember { mutableStateOf(prefs.getString("crew", null)?.split(',').orEmpty()) }
    var editingCrew by rememberSaveable { mutableStateOf<List<String>?>(null) }
    fun saveCrew(ids: List<String>) {
        savedCrew = ids
        prefs.edit { putString("crew", ids.joinToString(",")) }
    }

    fun deploy(ids: List<String>): Boolean {
        if (busy || ids.isEmpty()) return false
        if (deployed && MobileLineup.matches(activeCompanions, ids)) {
            toggleDeployment()
            return true
        }
        val first = runCatching { MobileLineup.deploy(engineHandle, ids) }.getOrNull()
        refreshCatalog()
        if (first == null) {
            setStatus("Couldn’t deploy this lineup. Try another shell.", isError = true)
            return false
        }
        banner = ""
        onStageChange(first)
        if (!deployed) toggleDeployment()
        return true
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

    var showFilters by remember { mutableStateOf(false) }
    var showTargets by remember { mutableStateOf(false) }
    var cards by rememberCardView()
    var searching by rememberSaveable { mutableStateOf(false) }
    val gridState = rememberLazyGridState()
    val storeState = rememberLazyGridState()
    val searchState = rememberLazyGridState()
    val searchFocus = remember { FocusRequester() }
    var focusSearch by remember { mutableStateOf(false) }
    fun clearSearch() {
        searching = false
        showFilters = false
        searchQuery = ""
    }
    var seenHomeTap by remember { mutableStateOf(homeTap) }
    LaunchedEffect(homeTap) {
        if (seenHomeTap != homeTap) {
            seenHomeTap = homeTap
            expandedDossierShellId = null
            wardrobeMode = "companions"
            editingCrew = null
            clearSearch()
            gridState.animateScrollToItem(0)
        }
    }
    androidx.activity.compose.BackHandler(enabled = wardrobeMode == "store" || searching) {
        when {
            wardrobeMode == "store" -> wardrobeMode = "companions"
            searching -> clearSearch()
        }
    }
    // Browsing the deck is a preview. Never replace a deployed companion while paging.
    var previewId by rememberSaveable { mutableStateOf<String?>(null) }
    val selectedId = previewId ?: focusedShellId
    val shelf = rememberStyleShelf(shells.map { it.str("id") }, selectedId) { id ->
        previewId = id
        if (expandedDossierShellId != null) expandedDossierShellId = id
    }
    val deckIds = shelf.ids
    val byId = remember(shells) { shells.associateBy { it.str("id") } }
    val selected = remember(deckIds, selectedId) {
        deckIds.firstOrNull { it == selectedId }
            ?: deckIds.firstOrNull { ShellCatalogData.normalizeShellId(it) == ShellCatalogData.normalizeShellId(selectedId) }
            ?: selectedId
    }
    val carousel = rememberShellCarousel(deckIds, selected) { previewId = it }
    val crew = remember(catalogIds, savedCrew, activeCompanions, selected) {
        MobileLineup.preview(catalogIds, savedCrew, activeCompanions.map { it.str("shell_id") }, selected)
    }
    fun toggleMember(sid: String) {
        if (sid in crew && crew.size <= 2) {
            editingCrew = crew - sid
        } else {
            saveCrew(if (sid in crew) crew - sid else crew + sid)
        }
    }
    editingCrew?.let { initial ->
        CrewPicker(catalogIds, initial, spriteLoader, onDismiss = { editingCrew = null }) {
            saveCrew(it)
            editingCrew = null
        }
    }
    val print: PrintContent = { index, modifier, face, pose, expanded ->
        val shell = byId.getValue(deckIds[index])
        val sid = shell.str("id")
        val display = MobileUiFormatters.formatShellDisplay(sid, shell.str("name"), shell.str("category"), shell.numLong("download_count"))
        val image = remember(sid, spriteReloadTick) { spriteLoader.loadPreviewBitmap(sid) }
        StyleCard(shelf.slots[index], shelf.choose, modifier.shellLedge(), inPager = true, expanded = expanded, chrome = theme.chrome) {
            ShellPrint(sid, display.cleanTitle, image?.takeUnless { it.isRecycled }?.asImageBitmap(),
                Modifier.fillMaxWidth(), face, shell.str("quote").ifBlank { shell.str("bio") }, pose, catalogIds, expanded)
        }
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
        val launch: () -> Unit = {
            previewId = sid
            if (deploy(listOf(sid))) expandedDossierShellId = null
        }
        ExpandedDeck(shelf, sid, display.cleanTitle, theme.chrome,
            onSelect = { expandedDossierShellId = it; previewId = it },
            onClose = { expandedDossierShellId = null }, print = print,
            hatchDeploy = if (swarm || deployed || busy) null else launch) {
            if (banner.isNotEmpty()) Text(banner, color = if (bannerIsError) GhostGlassPalette.AccentRose
                else theme.accentSecondary, fontSize = 13.sp)
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                if (swarm) {
                    val member = sid in crew
                    DeckAction(if (member) "Remove" else if (narrow) "Add" else "Add to swarm",
                        if (member) Icons.Rounded.Remove else Icons.Rounded.Add,
                        theme.chrome, Modifier.weight(1f), primary = true) { toggleMember(sid) }
                } else {
                    val recall = deployed && MobileLineup.matches(activeCompanions, listOf(sid))
                    DeployAction(theme.chrome, recall, Modifier.weight(1f), accent = theme.accentPrimary,
                        busy = busy, compact = narrow, onClick = launch)
                }
                DeckAction("Customize", Icons.Rounded.Tune, theme.chrome, Modifier.weight(1f)) {
                    expandedDossierShellId = null
                    targetShellId = sid
                    wardrobeMode = "store"
                    scope.launch { storeState.scrollToItem(0) }
                }
                CircleAction(Icons.Rounded.Info, "About", theme.chrome.secondary, theme.chrome.pill) { more = true }
            }
            if (more) androidx.compose.material3.ModalBottomSheet(onDismissRequest = { more = false },
                containerColor = theme.chrome.elevated, contentColor = theme.chrome.ink,
                sheetState = androidx.compose.material3.rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
                Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(start = 22.dp, end = 22.dp, bottom = 24.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(display.cleanTitle, color = theme.chrome.ink, fontSize = 23.sp, fontWeight = FontWeight.Bold)
                    androidx.compose.foundation.layout.FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        GlassPillButton(if (shellLightOn) "Light on" else "Light off",
                            { toggleShellLighting(sid, display.cleanTitle) }, icon = Icons.Rounded.LightMode, compact = true)
                        GlassPillButton("Stage controls", {
                            expandedDossierShellId = null
                            onControls()
                        }, icon = Icons.Rounded.Tune, compact = true)
                    }
                    val edition = ShellPrints.edition(LocalContext.current.assets, sid)
                    val story = edition?.optString("story").orEmpty()
                    val traits = listOf("affinity", "nature", "peak").mapNotNull { edition?.optString(it)?.ifBlank { null } }
                    edition?.optString("title")?.takeIf { it.isNotBlank() }?.let {
                        Text(it, color = theme.textPrimary, fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
                    }
                    if (story.isNotBlank()) Text(story, color = theme.textPrimary, fontSize = 15.sp, lineHeight = 21.sp)
                    if (traits.isNotEmpty()) Text(traits.joinToString(" · "), color = theme.textSecondary, fontSize = 13.sp)
                    if (quote.isNotBlank() && quote != story) Text("“$quote”", color = theme.textPrimary, fontSize = 16.sp, lineHeight = 23.sp)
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
                val sid = carousel.current ?: focusedShellId
                val entry = byId[sid]
                val display = MobileUiFormatters.formatShellDisplay(sid, entry?.str("name").orEmpty(), "Companion", 0L)
                Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    Crossfade(swarm, animationSpec = tween(240), label = "Solo or Swarm") { group ->
                        val lineup = if (group) crew else listOf(sid)
                        val live = deployed && MobileLineup.matches(activeCompanions, lineup)
                        val other = if (deployed && !live) toggleDeployment else null
                        if (group) {
                            SwarmStage(crew, spriteLoader, live, busy, onEdit = { editingCrew = crew },
                                onToggle = { deploy(lineup) }, recallOther = other)
                        } else {
                            ShellLanding(
                                sid, display.cleanTitle, display.personaSubtitle, live,
                                theme.bgDeep, theme.textPrimary, theme.accentPrimary, theme.chrome,
                                carousel = carousel, busy = busy, onToggle = { deploy(lineup) }, recallOther = other,
                                onBrowse = { previewId = it }, onInspect = { expandedDossierShellId = it },
                                scrollPx = { gridState.firstVisibleItemScrollOffset },
                            ) { id, modifier ->
                                val image = com.ghostnshell.mobile.growthPortrait(id) ?: remember(id, spriteReloadTick) { spriteLoader.loadPreviewBitmap(id)?.asImageBitmap() }
                                if (image != null) Image(image, null, modifier)
                                else AnimatedShellIcon(Icons.Rounded.AutoAwesome, null, modifier, theme.accentSecondary, enabled = false)
                            }
                        }
                    }
                    StageModeSwitch(swarm, theme.chrome) { group ->
                        if (group && savedCrew.isEmpty()) saveCrew(crew)
                        swarm = group
                        prefs.edit { putBoolean("swarm", group) }
                    }
                }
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
                    if (shells.isEmpty() && community.isEmpty() && searchQuery.isNotBlank()) Text("No matching shells",
                        color = theme.textSecondary, fontSize = 14.sp)
                }
            }

            if (!cards && deckIds.isNotEmpty()) item(key = "deck", span = { GridItemSpan(maxLineSpan) }) {
                SingleCardDeck(carousel, theme.textPrimary,
                    onOpen = { expandedDossierShellId = it }, print = print)
            }
            if (cards) items(items = shelf.slots, key = { it.key }) { slot ->
                val shell = byId.getValue(slot.id)
                val sid = shell.str("id")
                val rawName = shell.str("name")
                val category = shell.str("category")
                val downloads = shell.numLong("download_count")
                val display = remember(sid, rawName, category, downloads) {
                    MobileUiFormatters.formatShellDisplay(sid, rawName, category, downloads)
                }
                val previewBmp = remember(sid, spriteReloadTick) { spriteLoader.loadPreviewBitmap(sid) }
                val member = sid in crew
                val preview = previewBmp?.takeUnless { it.isRecycled }?.asImageBitmap()
                val inspect: () -> Unit = { targetShellId = sid; expandedDossierShellId = sid }
                StyleCard(slot, shelf.choose, Modifier.fillMaxWidth(), numbered = true, chrome = theme.chrome) {
                    Box(Modifier.fillMaxWidth()) {
                        ShellPrint(sid, display.cleanTitle, preview,
                            Modifier.fillMaxWidth().shellLedge().clip(RoundedCornerShape(percent = 6))
                                .combinedClickable(role = Role.Button,
                                    onClickLabel = "Inspect ${display.cleanTitle}",
                                    onClick = inspect,
                                    onLongClickLabel = "Toggle lighting",
                                    onLongClick = { toggleShellLighting(sid, display.cleanTitle) }), catalog = catalogIds)
                        if (swarm) {
                            val add = remember { androidx.compose.foundation.interaction.MutableInteractionSource() }
                            Box(Modifier.align(Alignment.TopStart).size(48.dp).clip(CircleShape)
                                .clickable(add, null, role = Role.Button) { toggleMember(sid) }, contentAlignment = Alignment.Center) {
                                AnimatedShellIcon(if (member) Icons.Rounded.Check else Icons.Rounded.Add,
                                    if (member) "Remove ${display.cleanTitle} from swarm" else "Add ${display.cleanTitle} to swarm",
                                    Modifier.size(30.dp).background(
                                        if (member) theme.chrome.selection.compositeOver(theme.chrome.elevated)
                                        else theme.chrome.elevated.copy(alpha = .94f), CircleShape).padding(5.dp),
                                    if (member) theme.chrome.selectedText else theme.chrome.secondary, add)
                            }
                        }
                }
                }
            }
            if (searching) {
                item(key = "community", span = { GridItemSpan(maxLineSpan) }) {
                    Text("Browse ShellDex on GitHub ↗", color = theme.accentPrimary,
                        modifier = Modifier.fillMaxWidth().clickable(role = Role.Button) {
                            uriHandler.openUri(ShellDexCatalog.REPOSITORY)
                        }.padding(vertical = 14.dp))
                }
                items(items = community, key = { "pack/" + it.slug }, span = { GridItemSpan(maxLineSpan) }) { pack ->
                    Column(Modifier.fillMaxWidth().clickable(role = Role.Button) {
                        browsing = pack
                    }.padding(vertical = 8.dp)) {
                        Text(pack.name, color = theme.textPrimary, fontWeight = FontWeight.SemiBold)
                        Text("Community pack · " + pack.category, color = theme.textSecondary, fontSize = 13.sp)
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
                                    text = "Create shell",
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
                                                        "spawn" to false,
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
                                                    previewId = createdId
                                                    targetShellId = createdId
                                                    spriteReloadTick += 1
                                                    setStatus("Added $newShellName to Shelldex")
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
