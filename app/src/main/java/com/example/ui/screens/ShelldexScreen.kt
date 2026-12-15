package com.example.ui.screens

import com.example.ui.components.CharacterAssets
import com.ghostnshell.mobile.PhoneControl
import com.ghostnshell.mobile.CircleAction
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChevronLeft
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.ui.text.style.TextAlign
import android.content.Context
import android.graphics.BitmapFactory
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import kotlinx.coroutines.launch
import com.ghostnshell.mobile.CollectionBar
import com.ghostnshell.mobile.SingleCardDeck
import com.ghostnshell.mobile.ExpandedDeck
import com.ghostnshell.mobile.PrintContent
import com.ghostnshell.mobile.rememberCardView
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.ui.components.CompanionShell
import com.example.ui.components.CompanionShellRegistry
import com.example.ui.components.icons.CompanionVectorIcon
import com.example.ui.components.overlay.CompanionTheme
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import kotlin.math.sin

data class ShelldexIslandSpec(
    val id: String,
    val name: String,
    val scapeAssetPath: String,
    val accentHex: Long,
    val defaultShellId: String,
    val starterEggId: String? = null
)

data class ShelldexStarterEggSpec(
    val id: String,
    val name: String,
    val assetPath: String,
    val hatchShellId: String,
    val accentHex: Long
)

private val SHELLDEX_ISLANDS = listOf(
    ShelldexIslandSpec(
        id = "yggdrasil_nocturne",
        name = "Yggdrasil Nocturne",
        scapeAssetPath = "shelldex/scapes/yggdrasil_clearing_pixel.webp",
        accentHex = 0xFF2DD4BF,
        defaultShellId = "ghostshell_shimeji",
        starterEggId = "jade_kintsugi"
    ),
    ShelldexIslandSpec(
        id = "spirit_lagoon",
        name = "Spirit Lagoon",
        scapeAssetPath = "shelldex/scapes/spirit_lagoon_pixel.webp",
        accentHex = 0xFF38BDF8,
        defaultShellId = "orbi_pink_shimeji"
    ),
    ShelldexIslandSpec(
        id = "sakura_falls",
        name = "Sakura Falls",
        scapeAssetPath = "shelldex/scapes/sakura_waterfall_shrine_pixel.webp",
        accentHex = 0xFFF472B6,
        defaultShellId = "starlight_witch_shimeji"
    ),
    ShelldexIslandSpec(
        id = "aurora_citadel",
        name = "Aurora Citadel",
        scapeAssetPath = "shelldex/scapes/aurora_glacier_citadel_pixel.webp",
        accentHex = 0xFF60A5FA,
        defaultShellId = "orbi_navy_shimeji"
    ),
    ShelldexIslandSpec(
        id = "astral_library",
        name = "Astral Library",
        scapeAssetPath = "shelldex/scapes/celestial_library_courtyard_pixel.webp",
        accentHex = 0xFFA855F7,
        defaultShellId = "antigravity_shimeji"
    ),
    ShelldexIslandSpec(
        id = "kintsugi_forge",
        name = "Kintsugi Forge",
        scapeAssetPath = "shelldex/scapes/volcanic_kintsugi_forge_pixel.webp",
        accentHex = 0xFFF59E0B,
        defaultShellId = "cyra_shimeji"
    )
)

private val SHELLDEX_STARTER_EGGS = listOf(
    ShelldexStarterEggSpec(
        id = "jade_kintsugi",
        name = "Luminous Jade Egg",
        assetPath = "shelldex/eggs/jade_kintsugi/gifs/idle_breathe_256.gif",
        hatchShellId = "ghostshell_shimeji",
        accentHex = 0xFF2DD4BF
    ),
    ShelldexStarterEggSpec(
        id = "obsidian_rune",
        name = "Obsidian Gold Egg",
        assetPath = "shelldex/eggs/obsidian_rune/gifs/idle_breathe_256.gif",
        hatchShellId = "orbi_pink_shimeji",
        accentHex = 0xFFF59E0B
    ),
    ShelldexStarterEggSpec(
        id = "starlight_prism",
        name = "Starlight Prism Egg",
        assetPath = "shelldex/eggs/starlight_prism/gifs/idle_breathe_256.gif",
        hatchShellId = "antigravity_shimeji",
        accentHex = 0xFFA855F7
    )
)

private data class ShelldexOccupant(
    val isEgg: Boolean,
    val eggId: String?,
    val shellId: String?
)

@Composable
internal fun rememberShelldexBitmap(assetPath: String?): ImageBitmap? {
    val context = LocalContext.current
    var bitmap by remember(assetPath) { mutableStateOf<ImageBitmap?>(null) }
    LaunchedEffect(assetPath) {
        if (assetPath.isNullOrBlank()) {
            bitmap = null
            return@LaunchedEffect
        }
        bitmap = withContext(Dispatchers.IO) {
            val candidates = if (assetPath.endsWith("/idle.gif"))
                listOf(assetPath.replace("idle.gif", "preview.png"), assetPath) else listOf(assetPath)
            candidates.firstNotNullOfOrNull { path ->
                runCatching { CharacterAssets.open(context.assets, path).use { BitmapFactory.decodeStream(it)?.asImageBitmap() } }.getOrNull()
            }
        }
    }
    return bitmap
}

internal fun resolveShellAssetPreviewPath(shell: CompanionShell): String {
    val dir = shell.assetDirectory ?: "ghostshell"
    return "characters/${CharacterAssets.directory(dir)}/idle.gif"
}

private fun loadOccupants(context: Context): Map<String, ShelldexOccupant> {
    val prefs = context.getSharedPreferences("ghostshell_shelldex_v1", Context.MODE_PRIVATE)
    val raw = prefs.getString("occupants_json", null)
    val defaults = SHELLDEX_ISLANDS.associate { isl ->
        isl.id to if (isl.starterEggId != null) {
            ShelldexOccupant(isEgg = true, eggId = isl.starterEggId, shellId = null)
        } else {
            ShelldexOccupant(isEgg = false, eggId = null, shellId = isl.defaultShellId)
        }
    }.toMutableMap()
    if (!raw.isNullOrBlank()) {
        try {
            val json = JSONObject(raw)
            for (isl in SHELLDEX_ISLANDS) {
                val obj = json.optJSONObject(isl.id) ?: continue
                defaults[isl.id] = ShelldexOccupant(
                    isEgg = obj.optBoolean("isEgg", false),
                    eggId = obj.optString("eggId").takeIf { it.isNotBlank() },
                    shellId = obj.optString("shellId").takeIf { it.isNotBlank() }
                )
            }
        } catch (_: Throwable) {}
    }
    return defaults
}

private fun saveOccupants(context: Context, occupants: Map<String, ShelldexOccupant>) {
    val root = JSONObject()
    occupants.forEach { (id, occ) ->
        root.put(id, JSONObject().apply {
            put("isEgg", occ.isEgg)
            if (occ.eggId != null) put("eggId", occ.eggId)
            if (occ.shellId != null) put("shellId", occ.shellId)
        })
    }
    context.getSharedPreferences("ghostshell_shelldex_v1", Context.MODE_PRIVATE)
        .edit()
        .putString("occupants_json", root.toString())
        .apply()
}

/**
 * GhostShell OSS Shelldex Screen — Zero borders, minimal Pokédex specimen view +
 * floating island onboarding view (single rotatable island & zero-text gallery grid).
 */
@Composable
fun ShelldexScreen(
    theme: CompanionTheme,
    allShells: List<CompanionShell>,
    selectedShellId: String,
    isDeployed: Boolean,
    onSelectAndDeployShell: (String) -> Unit,
    onOpenCharacterCard: (String) -> Unit,
    onOpenBuildStudio: () -> Unit,
    onRecall: () -> Unit = {},
    modifier: Modifier = Modifier,
    openCollection: Boolean = false,
    homeTap: Int = 0,
    pedestal: (@Composable (scrollPx: () -> Int, islands: () -> Unit) -> Unit)? = null,
) {
    val context = LocalContext.current
    val surfaceBg = if (theme == CompanionTheme.GOOGLE_LIGHT) {
        Color.White.copy(alpha = 0.72f)
    } else {
        Color(0xFF151C2C).copy(alpha = 0.76f)
    }
    val subSurfaceBg = if (theme == CompanionTheme.GOOGLE_LIGHT) {
        Color.Black.copy(alpha = 0.05f)
    } else {
        Color.White.copy(alpha = 0.08f)
    }

    var viewMode by remember { mutableStateOf("dex") } // "dex" | "island"
    var islandSubMode by remember { mutableStateOf("single") } // "single" | "gallery"
    var searchQuery by remember { mutableStateOf("") }
    var inspecting by remember { mutableStateOf(false) }
    var activeDexShellId by remember(selectedShellId) { mutableStateOf(selectedShellId) }
    var activeIslandId by remember { mutableStateOf(SHELLDEX_ISLANDS.first().id) }
    var showNewEggPicker by remember { mutableStateOf(false) }
    var hatchRevealShell by remember { mutableStateOf<CompanionShell?>(null) }
    var occupants by remember { mutableStateOf(loadOccupants(context)) }

    var cards by rememberCardView()
    var searching by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val gridState = rememberLazyGridState(initialFirstVisibleItemIndex = if (openCollection) 1 else 0)
    val searchState = rememberLazyGridState()
    val searchFocus = remember { FocusRequester() }
    var focusSearch by remember { mutableStateOf(false) }
    val heading = if (pedestal != null && !searching) 1 else 0
    val currentGrid = if (searching) searchState else gridState
    val accent = if (theme == CompanionTheme.GOOGLE_LIGHT) Color(0xFF066B61) else Color(0xFF7EE3CE)
    var seenTap by remember { mutableStateOf(homeTap) }
    LaunchedEffect(homeTap) {
        if (homeTap != seenTap) {
            seenTap = homeTap
            inspecting = false
            searching = false
            searchQuery = ""
            showNewEggPicker = false
            viewMode = "dex"
            gridState.animateScrollToItem(0)
        }
    }
    androidx.activity.compose.BackHandler(enabled = showNewEggPicker || viewMode == "island" || searching) {
        when {
            showNewEggPicker -> showNewEggPicker = false
            viewMode == "island" -> viewMode = "dex"
            else -> { searching = false; searchQuery = "" }
        }
    }

    val filteredShells = remember(allShells, searchQuery) {
        val q = searchQuery.trim().lowercase()
        if (q.isEmpty()) allShells
        else allShells.filter { it.name.lowercase().contains(q) || it.id.lowercase().contains(q) }
    }

    val inspectedShell = remember(allShells, activeDexShellId) {
        allShells.find { it.id == activeDexShellId } ?: allShells.firstOrNull() ?: CompanionShellRegistry.find(activeDexShellId)
    }
    val inspectedIndex = remember(allShells, inspectedShell) {
        allShells.indexOfFirst { it.id == inspectedShell.id }.coerceAtLeast(0)
    }
    val activeIsland = remember(activeIslandId) {
        SHELLDEX_ISLANDS.find { it.id == activeIslandId } ?: SHELLDEX_ISLANDS.first()
    }

    val deckIds = remember(filteredShells) { filteredShells.map { it.id } }
    val print: PrintContent = { index, modifier, back, pose ->
        val shell = filteredShells[index]
        val image = rememberShelldexBitmap(resolveShellAssetPreviewPath(shell))
        com.ghostnshell.mobile.ShellPrint(shell.id, shell.name.substringBefore(" ("), image,
            modifier, back, shell.description, pose)
    }
    if (inspecting && activeDexShellId in deckIds) {
        ExpandedDeck(deckIds, activeDexShellId, inspectedShell.name.substringBefore(" ("), theme.chrome,
            onSelect = { activeDexShellId = it }, onClose = { inspecting = false }, print = print) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(PhoneControl.button)
                        .background(theme.chrome.ink)
                        .clickable {
                            inspecting = false
                            if (isDeployed && selectedShellId == inspectedShell.id) onRecall()
                            else onSelectAndDeployShell(inspectedShell.id)
                        }
                        .heightIn(min = 48.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = if (isDeployed && selectedShellId == inspectedShell.id) "Recall" else "Deploy",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = theme.chrome.elevated
                    )
                }
                Box(
                    modifier = Modifier
                        .clip(PhoneControl.button)
                        .background(subSurfaceBg)
                        .clickable {
                            val isl = SHELLDEX_ISLANDS[inspectedIndex % SHELLDEX_ISLANDS.size]
                            activeIslandId = isl.id
                            inspecting = false
                            viewMode = "island"
                            islandSubMode = "single"
                        }
                        .heightIn(min = 48.dp).padding(horizontal = 16.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text("Island", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = theme.panelTextPrimary)
                }
                Box(
                    modifier = Modifier
                        .clip(PhoneControl.button)
                        .background(subSurfaceBg)
                        .clickable { inspecting = false; onOpenCharacterCard(inspectedShell.id) }
                        .heightIn(min = 48.dp).padding(horizontal = 16.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text("Card", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = theme.panelTextPrimary)
                }
            }
        }
    }

    Box(modifier = modifier.fillMaxSize()) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 12.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            if (pedestal == null || viewMode == "island") {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Text("Shelldex", Modifier.weight(1f), fontSize = 25.sp, fontWeight = FontWeight.Bold,
                        letterSpacing = (-.6).sp, color = theme.panelTextPrimary)
                    Box(Modifier.heightIn(min = 48.dp).clip(PhoneControl.button)
                        .background(theme.chrome.pill)
                        .clickable { showNewEggPicker = !showNewEggPicker }
                        .padding(horizontal = 16.dp), contentAlignment = Alignment.Center) {
                        Text(if (showNewEggPicker) "Close" else "+ New Egg", fontSize = 14.sp,
                            fontWeight = FontWeight.Bold, color = theme.panelTextPrimary)
                    }
                }
                Row(Modifier.fillMaxWidth().clip(PhoneControl.button).background(theme.chrome.pill).padding(4.dp)) {
                    listOf("dex" to "Collection", "island" to "Islands").forEach { (id, label) ->
                        val active = viewMode == id
                        Box(Modifier.weight(1f).heightIn(min = 48.dp).clip(PhoneControl.button)
                            .background(if (active) theme.chrome.selection else Color.Transparent)
                            .clickable { viewMode = id; showNewEggPicker = false },
                            contentAlignment = Alignment.Center) {
                            Text(label, fontSize = 14.sp, fontWeight = FontWeight.SemiBold,
                                color = if (active) theme.chrome.selectedText else theme.panelTextSecondary)
                        }
                    }
                }

                if (showNewEggPicker) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .shadow(10.dp, RoundedCornerShape(20.dp), ambientColor = Color.Black.copy(alpha = 0.1f))
                            .clip(RoundedCornerShape(20.dp))
                            .background(surfaceBg)
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = activeIsland.name,
                                modifier = Modifier.weight(1f),
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                color = theme.panelTextPrimary
                            )
                            Text(
                                text = "Build a shell →",
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = theme.accentColor,
                                modifier = Modifier.clickable {
                                    showNewEggPicker = false
                                    onOpenBuildStudio()
                                }
                            )
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            SHELLDEX_STARTER_EGGS.forEach { egg ->
                                val eggBmp = rememberShelldexBitmap(egg.assetPath)
                                Column(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(subSurfaceBg)
                                        .clickable {
                                            val next = occupants.toMutableMap()
                                            next[activeIsland.id] = ShelldexOccupant(isEgg = true, eggId = egg.id, shellId = null)
                                            occupants = next
                                            saveOccupants(context, next)
                                            showNewEggPicker = false
                                            viewMode = "island"
                                            islandSubMode = "single"
                                        }
                                        .padding(10.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    if (eggBmp != null) {
                                        Image(
                                            bitmap = eggBmp,
                                            contentDescription = egg.name,
                                            modifier = Modifier.size(48.dp)
                                        )
                                    }
                                    Text(
                                        text = egg.name.removeSuffix(" Egg"),
                                        textAlign = TextAlign.Center,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = theme.panelTextPrimary,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                        }
                    }
                }

            }
            if (viewMode == "dex") {
                LazyVerticalGrid(
                    state = currentGrid,
                    columns = if (cards) GridCells.Adaptive(138.dp) else GridCells.Fixed(1),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.weight(1f),
                ) {
                    if (pedestal != null && !searching) item(key = "pedestal", span = { GridItemSpan(maxLineSpan) }) {
                        pedestal({ gridState.firstVisibleItemScrollOffset }) { viewMode = "island" }
                    }
                    item(key = "collection", span = { GridItemSpan(maxLineSpan) }) {
                        CollectionBar(theme.panelTextPrimary, theme.chrome, cards, searching,
                            onJump = { scope.launch { currentGrid.animateScrollToItem(heading) } },
                            onSearch = {
                                searching = !searching
                                if (searching) {
                                    focusSearch = true
                                    scope.launch { searchState.scrollToItem(0) }
                                }
                                else searchQuery = ""
                            },
                            onLayout = { cards = it })
                    }
                    if (searching) item(key = "search", span = { GridItemSpan(maxLineSpan) }) {
                        LaunchedEffect(Unit) {
                            if (focusSearch) {
                                searchFocus.requestFocus()
                                focusSearch = false
                            }
                        }
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(999.dp))
                                .background(surfaceBg)
                                 .heightIn(min = 48.dp).padding(horizontal = 16.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            CompanionVectorIcon(name = "search", color = theme.panelTextSecondary, size = 14.dp)
                            BasicTextField(
                                value = searchQuery,
                                onValueChange = { searchQuery = it },
                                singleLine = true,
                                textStyle = TextStyle(color = theme.panelTextPrimary, fontSize = 12.5.sp),
                                cursorBrush = SolidColor(theme.accentColor),
                                modifier = Modifier.weight(1f).focusRequester(searchFocus),
                                decorationBox = { inner ->
                                    if (searchQuery.isEmpty()) {
                                        Text("Search shells", color = theme.panelTextSecondary.copy(alpha = 0.65f), fontSize = 12.5.sp)
                                    }
                                    inner()
                                }
                            )
                        }

                    }
                    if (filteredShells.isEmpty()) item(span = { GridItemSpan(maxLineSpan) }) {
                        Text("No shells found", color = theme.panelTextSecondary, modifier = Modifier.padding(16.dp))
                    }
                    if (!cards) item(key = "deck", span = { GridItemSpan(maxLineSpan) }) {
                        SingleCardDeck(deckIds, activeDexShellId, theme.panelTextPrimary,
                            onSelect = { activeDexShellId = it },
                            onOpen = { activeDexShellId = it; inspecting = true }, print = print)
                    }
                    if (cards) items(filteredShells, key = { it.id }) { shell ->
                        val bmp = rememberShelldexBitmap(resolveShellAssetPreviewPath(shell))
                        val title = shell.name.substringBefore(" (")
                        val inspect: () -> Unit = {
                            inspecting = true
                            activeDexShellId = shell.id
                        }
                        com.ghostnshell.mobile.ShellPrint(shell.id, title, bmp,
                            Modifier.fillMaxWidth().clip(RoundedCornerShape(percent = 6))
                                .clickable(onClickLabel = "Expand ${shell.name}", onClick = inspect))
                    }
                }
            } else if (islandSubMode == "gallery") {
                // Zero-Text Gallery Grid
                LazyVerticalGrid(
                    columns = GridCells.Fixed(2),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(24.dp))
                        .background(Color(0xFF060912))
                        .padding(16.dp)
                ) {
                    items(SHELLDEX_ISLANDS, key = { it.id }) { isl ->
                        val occ = occupants[isl.id]
                        val scapeBmp = rememberShelldexBitmap(isl.scapeAssetPath)
                        val vesselPath = if (occ?.isEgg == true) {
                            SHELLDEX_STARTER_EGGS.find { it.id == occ.eggId }?.assetPath ?: SHELLDEX_STARTER_EGGS.first().assetPath
                        } else {
                            val sh = allShells.find { it.id == (occ?.shellId ?: isl.defaultShellId) } ?: inspectedShell
                            resolveShellAssetPreviewPath(sh)
                        }
                        val vesselBmp = rememberShelldexBitmap(vesselPath)
                        Box(
                            modifier = Modifier
                                .aspectRatio(16f / 10f)
                                .clip(RoundedCornerShape(18.dp))
                                .clickable {
                                    activeIslandId = isl.id
                                    islandSubMode = "single"
                                }
                        ) {
                            if (scapeBmp != null) {
                                Image(
                                    bitmap = scapeBmp,
                                    contentDescription = isl.name,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier.fillMaxSize()
                                )
                            }
                            if (vesselBmp != null) {
                                Image(
                                    bitmap = vesselBmp,
                                    contentDescription = null,
                                    modifier = Modifier
                                        .size(46.dp)
                                        .align(Alignment.Center)
                                )
                            }
                        }
                    }
                }
                Box(
                    modifier = Modifier
                        .align(Alignment.CenterHorizontally)
                        .clip(RoundedCornerShape(999.dp))
                        .background(surfaceBg)
                        .clickable { islandSubMode = "single" }
                        .padding(horizontal = 16.dp, vertical = 8.dp)
                ) {
                    Text("Single Island", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = theme.panelTextPrimary)
                }
            } else {
                // Single Floating Island Diorama with pinch/drag zoom + hatch
                var zoom by remember(activeIslandId) { mutableFloatStateOf(1f) }
                var pan by remember(activeIslandId) { mutableStateOf(Offset.Zero) }
                val infinite = rememberInfiniteTransition(label = "island_float")
                val floatY by infinite.animateFloat(
                    initialValue = -4f,
                    targetValue = 4f,
                    animationSpec = infiniteRepeatable(tween(2600, easing = FastOutSlowInEasing), RepeatMode.Reverse),
                    label = "float_y"
                )
                val occ = occupants[activeIsland.id]
                val isEgg = occ?.isEgg == true
                val activeEgg = SHELLDEX_STARTER_EGGS.find { it.id == occ?.eggId } ?: SHELLDEX_STARTER_EGGS.first()
                val activeShell = allShells.find { it.id == (occ?.shellId ?: activeIsland.defaultShellId) } ?: inspectedShell
                val scapeBmp = rememberShelldexBitmap(activeIsland.scapeAssetPath)
                val vesselBmp = rememberShelldexBitmap(
                    if (isEgg) activeEgg.assetPath else resolveShellAssetPreviewPath(activeShell)
                )

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(24.dp))
                        .background(androidx.compose.ui.graphics.Brush.radialGradient(
                            listOf(Color(activeIsland.accentHex).copy(alpha = .16f), Color(0xFF080D17))
                        ))
                        .pointerInput(activeIsland.id) {
                            detectTransformGestures { _, panDelta, zoomChange, _ ->
                                val nextZoom = (zoom * zoomChange).coerceIn(0.6f, 2.4f)
                                zoom = nextZoom
                                pan += panDelta
                            }
                        }
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize().padding(bottom = 100.dp)
                            .graphicsLayer {
                                translationX = pan.x
                                translationY = pan.y + floatY
                                scaleX = zoom
                                scaleY = zoom
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        if (scapeBmp != null) {
                            Image(
                                bitmap = scapeBmp,
                                contentDescription = activeIsland.name,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .aspectRatio(1.25f).clip(RoundedCornerShape(20.dp))
                            )
                        }
                        if (vesselBmp != null) {
                            Image(
                                bitmap = vesselBmp,
                                contentDescription = if (isEgg) activeEgg.name else activeShell.name,
                                modifier = Modifier
                                    .size(86.dp)
                                    .offset(y = 18.dp)
                                    .clickable {
                                        if (isEgg) {
                                            val target = allShells.find { it.id == activeEgg.hatchShellId } ?: activeShell
                                            val next = occupants.toMutableMap()
                                            next[activeIsland.id] = ShelldexOccupant(isEgg = false, eggId = null, shellId = target.id)
                                            occupants = next
                                            saveOccupants(context, next)
                                            hatchRevealShell = target
                                        } else {
                                            activeDexShellId = activeShell.id
                                            viewMode = "dex"
                                        }
                                    }
                            )
                        }
                    }

                    Column(Modifier.align(Alignment.BottomCenter).padding(12.dp)
                        .clip(RoundedCornerShape(24.dp)).background(Color(0xE10F172A)).padding(6.dp),
                        horizontalAlignment = Alignment.CenterHorizontally) {
                        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                            val index = SHELLDEX_ISLANDS.indexOfFirst { it.id == activeIsland.id }
                            CircleAction(Icons.Rounded.ChevronLeft, "Previous island", Color.White) {
                                activeIslandId = SHELLDEX_ISLANDS[(index - 1 + SHELLDEX_ISLANDS.size) % SHELLDEX_ISLANDS.size].id
                            }
                            Text(activeIsland.name, Modifier.weight(1f), textAlign = TextAlign.Center,
                                color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                            CircleAction(Icons.Rounded.ChevronRight, "Next island", Color.White) {
                                activeIslandId = SHELLDEX_ISLANDS[(index + 1) % SHELLDEX_ISLANDS.size].id
                            }
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.weight(1f).heightIn(min = 48.dp).clickable { islandSubMode = "gallery" },
                            contentAlignment = Alignment.Center) {
                            Text("Gallery", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Medium)
                        }
                        if (isEgg) {
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(Color(0xFF2DD4BF))
                                    .clickable {
                                        val target = allShells.find { it.id == activeEgg.hatchShellId } ?: activeShell
                                        val next = occupants.toMutableMap()
                                        next[activeIsland.id] = ShelldexOccupant(isEgg = false, eggId = null, shellId = target.id)
                                        occupants = next
                                        saveOccupants(context, next)
                                        hatchRevealShell = target
                                    }
                                    .padding(horizontal = 18.dp)
                                    .heightIn(min = 48.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text("Hatch Egg", fontSize = 14.sp, fontWeight = FontWeight.ExtraBold, color = Color(0xFF0B1120))
                            }
                        }
                    }
                    }
                }
            }
        }

        // Clean Hatch Reveal Overlay (Zero Shake, Zero Borders)
        val revealed = hatchRevealShell
        if (revealed != null) {
            val revealBmp = rememberShelldexBitmap(resolveShellAssetPreviewPath(revealed))
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color(0xE6050810)),
                contentAlignment = Alignment.Center
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.padding(24.dp)
                ) {
                    if (revealBmp != null) {
                        Image(bitmap = revealBmp, contentDescription = revealed.name, modifier = Modifier.size(110.dp))
                    }
                    Text("AWAKENED", fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, color = Color(0xFF5EEAD4))
                    Text(revealed.name, fontSize = 22.sp, fontWeight = FontWeight.ExtraBold, color = Color.White)
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Box(
                            modifier = Modifier
                                .clip(PhoneControl.button)
                                .background(Color(0xFF2DD4BF))
                                .clickable {
                                    hatchRevealShell = null
                                    onSelectAndDeployShell(revealed.id)
                                }
                                .heightIn(min = 48.dp).padding(horizontal = 16.dp, vertical = 9.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("Deploy", fontSize = 12.sp, fontWeight = FontWeight.ExtraBold, color = Color(0xFF0B1120))
                        }
                        Box(
                            modifier = Modifier
                                .clip(PhoneControl.button)
                                .background(Color.White.copy(alpha = 0.14f))
                                .clickable {
                                    activeDexShellId = revealed.id
                                    hatchRevealShell = null
                                    viewMode = "dex"
                                }
                                .heightIn(min = 48.dp).padding(horizontal = 16.dp, vertical = 9.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("Inspect in Dex", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White)
                        }
                    }
                }
            }
        }
    }
}
