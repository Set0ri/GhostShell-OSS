package com.ghostnshell.ui

import com.ghostnshell.mobile.StyleCard
import com.ghostnshell.mobile.SingleShellViewer
import androidx.compose.ui.graphics.asImageBitmap
import com.ghostnshell.mobile.styleMatches
import com.ghostnshell.mobile.rememberStyleShelf

import com.ghostnshell.motion.AnimatedShellIcon
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Checkroom
import androidx.compose.material.icons.rounded.Clear
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.SwapVert
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.ShellCatalogData
import com.ghostnshell.engine.ShellRecord
import com.ghostnshell.engine.SpriteCache
import com.ghostnshell.overlay.SpriteAssetRenderer

/**
 * GhostNShell 2.0 — Milestone M4 68-Shell Catalog & Wardrobe Selector (`ShellSelectorScreen.kt`)
 *
 * Exposes:
 * 1. 68-shell catalog grid with search bar and 4-way sort (DownloadCount, Date, Name, Theme).
 * 2. Tier-A CC-BY-4.0 defaults: Toko, GhostShell, Cyber TA, Vesper, Ignis.
 * 3. Detail sheet with 24fps preview and instant "Spawn to Stage" / "Recall" actions.
 * 4. Bounded 32MB SpriteCache for instant cel rendering.
 *
 * Strictly enforces ZERO borders (`border: none !important;` parity).
 */
@Composable
fun ShellSelectorScreen(
    engineHandle: Long = 0L,
    initialTargetShellId: String = "aria",
    onShellSpawned: (String) -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val theme = LocalGhostTheme.current
    val spriteRenderer = remember(context) { SpriteAssetRenderer(context) }

    var searchQuery by remember { mutableStateOf("") }
    var sortField by remember { mutableStateOf("DownloadCount") }
    var ascending by remember { mutableStateOf(false) }
    var selectedCategory by remember { mutableStateOf("All") }
    var targetShellId by remember(initialTargetShellId) { mutableStateOf(initialTargetShellId) }
    var inspecting by remember { mutableStateOf<ShellRecord?>(null) }
    inspecting?.let { shell ->
        val image = remember(shell.id) { spriteRenderer.loadPreviewBitmap(shell.id)?.asImageBitmap() }
        SingleShellViewer(shell.id, shell.name, shell.quote, image, theme.chrome, { inspecting = null }, "Select") {
            targetShellId = shell.id
        }
    }
    var bannerMessage by remember { mutableStateOf("") }
    var catalogVersion by remember { mutableIntStateOf(0) }

    // Fetch shells from catalog data
    val allShells = remember(catalogVersion) {
        val cat = ShellCatalogData.createAvailableShells(context)
        if (cat.isNotEmpty()) cat else {
            listOf(
                ShellRecord(
                    id = "aria",
                    name = "Toko",
                    date = "2026-11-01",
                    downloadCount = 14200L,
                    themeName = "Aurora",
                    themeHex = "#0F2C34",
                    accentHex = "#2DD4BF",
                    textHex = "#F0FDFA",
                    behaviorArchetype = "Celestial Guide",
                    category = "Original",
                    specialActionName = "starlight_twirl",
                    quote = "Guiding paths through midnight skies.",
                    bio = "Original first-party CC-BY-4.0 companion with shimmering aurora hair and gentle guidance.",
                    personalityPrompt = "Gentle celestial companion.",
                ),
                ShellRecord(
                    id = "ghostshell",
                    name = "GhostShell Prototype",
                    date = "2026-10-15",
                    downloadCount = 18900L,
                    themeName = "Obsidian",
                    themeHex = "#1A2236",
                    accentHex = "#818CF8",
                    textHex = "#F1F5F9",
                    behaviorArchetype = "Autonomous Scout",
                    category = "Original",
                    specialActionName = "thermoptic_cloak",
                    quote = "Invisible until the moment of discovery.",
                    bio = "Flagship titanium acoustic twill operative with thermoptic camouflage.",
                    personalityPrompt = "Focused cybersecurity scout.",
                ),
                ShellRecord(
                    id = "cyber_ta",
                    name = "Cyber TA 24fps",
                    date = "2026-10-20",
                    downloadCount = 12500L,
                    themeName = "Cyber",
                    themeHex = "#091A2C",
                    accentHex = "#22D3EE",
                    textHex = "#CFFAFE",
                    behaviorArchetype = "Tsundere Sensei",
                    category = "Original",
                    specialActionName = "quantum_compile",
                    quote = "B-Baka! Don't let your frame budget drop below 120Hz!",
                    bio = "Full 24fps high-cadence tsundere teaching assistant with subpixel alignment.",
                    personalityPrompt = "Sharp-witted, caring coding tutor.",
                ),
                ShellRecord(
                    id = "vesper",
                    name = "Vesper Void",
                    date = "2026-10-25",
                    downloadCount = 9800L,
                    themeName = "DarkGlass",
                    themeHex = "#0E192C",
                    accentHex = "#38BDF8",
                    textHex = "#F0F9FF",
                    behaviorArchetype = "Shadow Sentinel",
                    category = "Original",
                    specialActionName = "shadow_rift",
                    quote = "Through shadows we maintain equilibrium.",
                    bio = "Stealth companion guarding the transient settings cascade.",
                    personalityPrompt = "Calm observer of the digital ether.",
                ),
                ShellRecord(
                    id = "ignis",
                    name = "Ignis Sol",
                    date = "2026-10-28",
                    downloadCount = 8700L,
                    themeName = "Solaris",
                    themeHex = "#23170B",
                    accentHex = "#FBBF24",
                    textHex = "#FEF3C7",
                    behaviorArchetype = "Solar Dynamo",
                    category = "Original",
                    specialActionName = "flare_burst",
                    quote = "Radiant warmth in every interaction!",
                    bio = "Solar companion powered by living light and kinetic energy.",
                    personalityPrompt = "Enthusiastic and energetic companion.",
                ),
            )
        }
    }

    // Filter & Sort
    val filteredShells = remember(allShells, searchQuery, sortField, ascending, selectedCategory) {
        allShells.filter { rec ->
            val matchesQuery = styleMatches(rec.id, rec.name, searchQuery) ||
                rec.name.contains(searchQuery, ignoreCase = true) ||
                rec.id.contains(searchQuery, ignoreCase = true) ||
                rec.behaviorArchetype.contains(searchQuery, ignoreCase = true)
            val matchesCat = selectedCategory == "All" || rec.category.equals(selectedCategory, ignoreCase = true)
            matchesQuery && matchesCat
        }.sortedWith { a, b ->
            val cmp = when (sortField) {
                "Name" -> a.name.compareTo(b.name, ignoreCase = true)
                "Date" -> a.date.compareTo(b.date)
                "Theme" -> a.themeName.compareTo(b.themeName)
                else -> a.downloadCount.compareTo(b.downloadCount)
            }
            if (ascending) cmp else -cmp
        }
    }

    val shelf = rememberStyleShelf(filteredShells.map { it.id }, targetShellId)
    val selectedRecord = remember(targetShellId, allShells) {
        allShells.find { it.id == targetShellId } ?: allShells.firstOrNull()
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // Top Brand & Search Bar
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
                        imageVector = Icons.Rounded.Checkroom,
                        contentDescription = "Wardrobe",
                        tint = theme.accentPrimary,
                        modifier = Modifier.size(20.dp),
                    )
                }
                Column {
                    Text(
                        text = "Shell Wardrobe & Catalog",
                        color = theme.textPrimary,
                        fontSize = 17.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = "${shelf.slots.size} CC-BY-4.0 Companions Available",
                        color = theme.textSecondary,
                        fontSize = 11.5.sp,
                    )
                }
            }

            // 4-Way Sort Switcher
            GlassPillButton(
                text = "$sortField ${if (ascending) "↑" else "↓"}",
                icon = Icons.Rounded.SwapVert,
                onClick = {
                    when (sortField) {
                        "DownloadCount" -> sortField = "Name"
                        "Name" -> sortField = "Date"
                        "Date" -> sortField = "Theme"
                        else -> {
                            sortField = "DownloadCount"
                            ascending = !ascending
                        }
                    }
                },
            )
        }

        // Search & Filter Row
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            GlassTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                labelText = "Search companions, archetypes, tags...",
                modifier = Modifier.weight(1f),
            )
            if (searchQuery.isNotEmpty()) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(CircleShape)
                        .background(theme.cardElevated)
                        .clickable(role = Role.Button, onClick = { searchQuery = "" }),
                    contentAlignment = Alignment.Center,
                ) {
                    AnimatedShellIcon(
                        imageVector = Icons.Rounded.Clear,
                        contentDescription = "Clear",
                        tint = theme.textSecondary,
                        modifier = Modifier.size(16.dp),
                    )
                }
            }
        }

        // Category Filter Pills
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            listOf("All", "Original", "Procedural", "Community").forEach { cat ->
                GlassPillButton(
                    text = cat,
                    selected = selectedCategory == cat,
                    onClick = { selectedCategory = cat },
                )
            }
        }

        if (bannerMessage.isNotBlank()) {
            LiquidGlassCard(
                modifier = Modifier.fillMaxWidth(),
                containerColorOverride = theme.accentSecondary.copy(alpha = 0.15f),
            ) {
                Text(text = bannerMessage, color = theme.accentSecondary, fontSize = 12.sp)
            }
        }

        // 68-Shell Catalog Grid (2 columns)
        LazyVerticalGrid(
            columns = GridCells.Fixed(2),
            modifier = Modifier.weight(1f),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            items(shelf.slots, key = { it.key }) { slot ->
                val rec = filteredShells.first { it.id == slot.id }
                StyleCard(slot, shelf.choose, chrome = theme.chrome) {
                    ShellCard(
                        record = rec,
                        isSelected = rec.id == targetShellId,
                        onClick = { inspecting = rec },
                    )
                }
            }
        }

        // Bottom Selected Shell Dossier Card
        if (selectedRecord != null) {
            LiquidGlassCard(
                modifier = Modifier.fillMaxWidth(),
                containerColorOverride = theme.cardTranslucent,
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column {
                            Text(
                                text = selectedRecord.name,
                                color = theme.textPrimary,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                            Text(
                                text = "${selectedRecord.behaviorArchetype} · ${selectedRecord.themeName}",
                                color = theme.accentSecondary,
                                fontSize = 11.sp,
                            )
                        }

                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            GlassPillButton(
                                text = "Spawn to Stage",
                                icon = Icons.Rounded.PlayArrow,
                                primary = true,
                                onClick = {
                                    NativeEngine.executeRpcMap(
                                        engineHandle,
                                        "engine.spawn_companion",
                                        mapOf("shell_id" to selectedRecord.id, "x" to 320.0, "y" to 540.0),
                                    )
                                    bannerMessage = "Spawned ${selectedRecord.name} onto desktop stage!"
                                    onShellSpawned(selectedRecord.id)
                                },
                            )
                            com.ghostnshell.mobile.DeployAction(
                                chrome = theme.chrome,
                                recall = true,
                                compact = true,
                                onClick = {
                                    NativeEngine.executeRpcMap(
                                        engineHandle,
                                        "engine.despawn_companion",
                                        mapOf("shell_id" to selectedRecord.id),
                                    )
                                    bannerMessage = "Recalled ${selectedRecord.name} from stage."
                                },
                            )
                        }
                    }

                    Text(
                        text = selectedRecord.bio.ifBlank { selectedRecord.quote },
                        color = theme.textSecondary,
                        fontSize = 11.5.sp,
                        lineHeight = 15.sp,
                    )
                }
            }
        }
    }
}

@Composable
private fun ShellCard(
    record: ShellRecord,
    isSelected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val theme = LocalGhostTheme.current
    val shape = RoundedCornerShape(16.dp)
    val cardColor = if (isSelected) theme.accentPrimary.copy(alpha = 0.18f) else theme.cardTranslucent

    Surface(
        modifier = modifier
            .fillMaxWidth()
            .shadow(if (isSelected) 10.dp else 3.dp, shape, clip = false)
            .clip(shape)
            .clickable(role = Role.Button, onClick = onClick),
        shape = shape,
        color = cardColor,
        tonalElevation = if (isSelected) 6.dp else 2.dp,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .liquidGlassBlur(24.dp)
                .padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            // Top Row: Avatar / Swatch dot and Downloads badge
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                // Swatch dot
                Box(
                    modifier = Modifier
                        .size(16.dp)
                        .clip(CircleShape)
                        .background(
                            try {
                                Color(android.graphics.Color.parseColor(record.accentHex))
                            } catch (_: Exception) {
                                theme.accentPrimary
                            }
                        ),
                )
                Text(
                    text = "↓ ${record.downloadCount}",
                    color = theme.textSecondary,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Medium,
                )
            }

            // Name & Archetype
            Column {
                Text(
                    text = record.name,
                    color = theme.textPrimary,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                )
                Text(
                    text = record.behaviorArchetype,
                    color = theme.textSecondary,
                    fontSize = 10.5.sp,
                    maxLines = 1,
                )
            }

            // Badge Row
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .background(theme.cardElevated)
                    .padding(horizontal = 8.dp, vertical = 3.dp),
            ) {
                Text(
                    text = record.themeName,
                    color = theme.accentPrimary,
                    fontSize = 9.5.sp,
                    fontWeight = FontWeight.SemiBold,
                )
            }
        }
    }
}
