package com.example.ui.screens

import android.content.Context
import android.graphics.BitmapFactory
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.CompanionProfile
import com.example.data.CompanionRepository
import com.example.ui.components.AvatarSprite
import com.example.ui.components.AvatarState
import com.example.ui.components.CompanionShell
import com.example.ui.components.CompanionShellRegistry
import com.example.ui.components.icons.CompanionVectorIcon
import com.example.ui.components.icons.GhostShellFilledIcon
import com.example.ui.components.overlay.CompanionTheme
import com.example.ui.theme.EnergyGreen
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin

/**
 * Strongly typed per-shell Character Card record (1:1 parity with Desktop `CharacterCardStore`).
 */
data class CharacterCardRecord(
    val shellId: String,
    val displayName: String,
    val archetype: String,
    val relationship: String,
    val personality: String,
    val backgroundLore: String,
    val greetingLine: String,
    val isCustom: Boolean = false
)

/**
 * Sort states for the single-icon directional shell sort button (`#btnShellSort` parity).
 */
enum class ShellSortState(val id: String, val label: String, val isAscending: Boolean) {
    POPULAR_DESC("popular_desc", "Most Downloaded ↓", false),
    POPULAR_ASC("popular_asc", "Least Downloaded ↑", true),
    NEWEST_DESC("newest_desc", "Newest Added ↓", false),
    NEWEST_ASC("newest_asc", "Oldest Added ↑", true),
    AZ_ASC("az_asc", "Name A → Z", true),
    AZ_DESC("az_desc", "Name Z → A", false);

    fun next(): ShellSortState {
        val all = entries
        return all[(ordinal + 1) % all.size]
    }
}

/**
 * Five Distinct Shell Store Casing, Container, and Pedestal Variants:
 * 1. SANCTUARY_ALCOVE: Machined architectural alcove (#1 Twill, diorama micro-dots, runway horizon)
 * 2. LIQUID_PEARL_BUBBLE: Refractive 3D blown-glass sphere (-28° specular crescent, bounce caustic)
 * 3. ANTIGRAV_DAIS: Machined titanium plinth (#4 Damascus, dual hex resonators, laser runway, floating shadow)
 * 4. HEX_STASIS_CHAMBER: Cryogenic vacuum stasis capsule (magnetic pylons, rising ion motes, specular crescent)
 * 5. CRYSTAL_PRISM (HOLO_MATRIX_CRADLE): Volcanic obsidian block with upward holographic projection cone & laser circuit traces
 * 6. THEME_ADAPTIVE: Default mode dispatching to SANCTUARY_ALCOVE on Light themes and LIQUID_PEARL_BUBBLE on Dark themes.
 */
enum class ShellCasingVariant(
    val id: String,
    val displayName: String,
    val desktopId: String,
    val description: String = ""
) {
    SANCTUARY_ALCOVE(
        id = "sanctuary_alcove",
        displayName = "Alcove",
        desktopId = "alcove",
        description = "Machined sanctuary alcove lined with #1 Thermoptic Acoustic Twill and diorama micro-dots."
    ),
    LIQUID_PEARL_BUBBLE(
        id = "liquid_pearl_bubble",
        displayName = "Bubble",
        desktopId = "bubble",
        description = "True 3D optical blown-glass biosphere with signature aura bounce caustics."
    ),
    ANTIGRAV_DAIS(
        id = "antigrav_dais",
        displayName = "Anti-Grav",
        desktopId = "monolith",
        description = "Suspended plinth crafted from #4 Satin Damascus Titanium with dual acoustic resonators."
    ),
    HEX_STASIS_CHAMBER(
        id = "hex_stasis_chamber",
        displayName = "Stasis",
        desktopId = "holo",
        description = "Cryogenic magnetic containment pod with vertical flux pylons and ascending ion motes."
    ),
    CRYSTAL_PRISM(
        id = "crystal_prism",
        displayName = "Prism",
        desktopId = "crystal",
        description = "Pitch-black obsidian altar casting an upward holographic volumetric projection cone."
    ),
    HOLO_MATRIX_CRADLE(
        id = "holo_matrix_cradle",
        displayName = "Holo",
        desktopId = "crystal",
        description = "Synonym alias for CRYSTAL_PRISM holographic matrix projection cradle."
    ),
    THEME_ADAPTIVE(
        id = "theme_adaptive",
        displayName = "Adaptive",
        desktopId = "adaptive",
        description = "Intelligently switches between Sanctuary Alcove (Light) and Liquid-Pearl Bubble (Dark)."
    );

    /**
     * Resolves the concrete variant given the current UI theme.
     */
    fun resolve(theme: CompanionTheme): ShellCasingVariant = when (this) {
        THEME_ADAPTIVE -> if (theme == CompanionTheme.GOOGLE_LIGHT) SANCTUARY_ALCOVE else LIQUID_PEARL_BUBBLE
        HOLO_MATRIX_CRADLE -> CRYSTAL_PRISM
        else -> this
    }

    companion object {
        const val PREFS_KEY_ACTIVE_CASING = "active_casing_variant"

        fun fromId(raw: String?): ShellCasingVariant {
            if (raw.isNullOrBlank()) return THEME_ADAPTIVE
            return entries.firstOrNull {
                it.id.equals(raw, ignoreCase = true) ||
                it.name.equals(raw, ignoreCase = true) ||
                it.desktopId.equals(raw, ignoreCase = true)
            } ?: THEME_ADAPTIVE
        }

        fun fromString(value: String?): ShellCasingVariant = fromId(value)
    }
}

/**
 * Deterministic feed stats & category helper matching Desktop `getShellFeedMeta`.
 */
object ShellFeedStatHelper {
    val RELATIONSHIP_PRESETS = listOf(
        "Co-Pilot",
        "Best Friend",
        "Crewmate",
        "Mentor / TA",
        "Playful Rival"
    )

    val ARCHETYPE_PRESETS = listOf(
        "energetic" to "Energetic",
        "aura_stoic" to "Aura / Stoic",
        "curious" to "Curious",
        "zen" to "Zen",
        "mischievous" to "Mischievous",
        "chaotic" to "Chaotic"
    )

    val CATEGORY_FILTERS = listOf(
        "All" to "All",
        "Straw Hat Pirates" to "Pirates",
        "Anime Legends" to "Anime",
        "Mascots & Cyber" to "Cyber",
        "Chibi & Idol" to "Chibi",
        "Procedural Vector" to "Vector"
    )

    fun categoryForShell(shellId: String): String {
        val id = shellId.lowercase()
        return when {
            id.contains("luffy") || id.contains("zoro") || id.contains("nami") ||
                id.contains("usopp") || id.contains("sanji") || id.contains("chopper") ||
                id.contains("robin") || id.contains("franky") || id.contains("brook") ||
                id.contains("jinbe") -> "Straw Hat Pirates"
            id.contains("retro_knight") || id.contains("cosmic_singularity") ||
                id.contains("custom_holo") -> "Procedural Vector"
            id.contains("ghostshell") || id.contains("antigravity") || id.contains("orbi") ||
                id.contains("cyra") || id.contains("viper") || id.contains("sora") ||
                id.contains("pip") || id.contains("roz") -> "Mascots & Cyber"
            id.contains("toko") || id.contains("menhera") || id.contains("jennie") ||
                id.contains("lisa") || id.contains("hot_ta") ||
                id.contains("vesper") || id.contains("ignis") || id.contains("kaori") -> "Chibi & Idol"
            else -> "Anime Legends"
        }
    }

    fun downloadsCount(shell: CompanionShell): Int {
        val raw = shell.deployCount.trim().lowercase()
        val parsed = when {
            raw.endsWith("m") -> ((raw.removeSuffix("m").toFloatOrNull() ?: 1.0f) * 1_000_000f).toInt()
            raw.endsWith("k") -> ((raw.removeSuffix("k").toFloatOrNull() ?: 12.0f) * 1_000f).toInt()
            else -> raw.toIntOrNull() ?: (14_000 + abs(shell.id.hashCode() % 480_000))
        }
        return parsed.coerceAtLeast(950)
    }

    fun compactDownloads(shell: CompanionShell): String {
        val count = downloadsCount(shell)
        return when {
            count >= 1_000_000 -> String.format("%.1fM", count / 1_000_000f).replace(".0M", "M")
            count >= 100_000 -> "${count / 1_000}K"
            count >= 1_000 -> String.format("%.1fK", count / 1_000f).replace(".0K", "K")
            else -> count.toString()
        }
    }

    /**
     * Deterministic age in days for YouTube-feed style relative date (`"1w ago"`, `"3mo ago"`, `"2025"`).
     */
    fun ageDays(shellId: String): Int {
        val id = shellId.lowercase()
        return when {
            id.contains("24fps") || id.contains("12fps") -> 7 + abs(id.hashCode() % 24)
            id.contains("ghostshell") -> 5
            id.contains("draco") || id.contains("harry") || id.contains("korra") || id.contains("kaori") -> 35 + abs(id.hashCode() % 55)
            id.contains("toko") || id.contains("retro_knight") || id.contains("cosmic") -> 410 + abs(id.hashCode() % 160)
            else -> 65 + abs(id.hashCode() % 240)
        }
    }

    fun relativeReleaseDate(shellId: String): String {
        val days = ageDays(shellId)
        return when {
            days < 7 -> "${days.coerceAtLeast(1)}d ago"
            days < 30 -> "${days / 7}w ago"
            days < 365 -> "${(days / 30).coerceAtLeast(1)}mo ago"
            else -> "2025"
        }
    }
}

/**
 * Persistent CRUD store for global Profile relationship, sampling settings, and per-shell Character Cards.
 */
object CharacterCardPrefsStore {
    private const val PREFS_NAME = "companion_settings"
    private const val KEY_CARDS_JSON = "ghostshell_character_cards_v2"
    private const val KEY_USER_REL = "ghostshell_user_relationship"
    const val KEY_RAIL_COLLAPSED = "rail_collapsed"
    const val KEY_SORT_INDEX = "ghostshell_sort_index"
    const val KEY_AI_TEMPERATURE = "ghostshell_ai_temperature"
    const val KEY_BUBBLE_REPLY_LENGTH = "ghostshell_bubble_reply_length"
    const val KEY_EPISODIC_DEPTH = "ghostshell_episodic_depth"
    const val KEY_HEARTBEAT_COOLDOWN = "ghostshell_heartbeat_cooldown_sec"
    const val KEY_HOURLY_API_CAP = "ghostshell_hourly_api_cap"
    const val KEY_AUTO_QUIET_TYPING = "ghostshell_auto_quiet_typing"
    const val KEY_CASING_VARIANT = "active_casing_variant"
    private const val KEY_CASING_VARIANT_ALT = "ghostshell_casing_variant"

    private fun prefs(context: Context) =
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun isRailCollapsed(context: Context): Boolean =
        prefs(context).getBoolean(KEY_RAIL_COLLAPSED, true) // Closed by default per user requirement

    fun setRailCollapsed(context: Context, collapsed: Boolean) {
        prefs(context).edit().putBoolean(KEY_RAIL_COLLAPSED, collapsed).apply()
    }

    fun getUserRelationship(context: Context): String =
        prefs(context).getString(KEY_USER_REL, "Co-Pilot") ?: "Co-Pilot"

    fun setUserRelationship(context: Context, relationship: String) {
        prefs(context).edit().putString(KEY_USER_REL, relationship).apply()
    }

    fun getSortState(context: Context): ShellSortState {
        val idx = prefs(context).getInt(KEY_SORT_INDEX, 0)
        val entries = ShellSortState.entries
        return entries[idx.mod(entries.size)]
    }

    fun setSortState(context: Context, state: ShellSortState) {
        prefs(context).edit().putInt(KEY_SORT_INDEX, state.ordinal).apply()
    }

    fun getAiTemperature(context: Context): Float =
        prefs(context).getFloat(KEY_AI_TEMPERATURE, 0.75f).coerceIn(0.1f, 1.4f)

    fun setAiTemperature(context: Context, value: Float) {
        prefs(context).edit().putFloat(KEY_AI_TEMPERATURE, value.coerceIn(0.1f, 1.4f)).apply()
    }

    fun getBubbleReplyLength(context: Context): String =
        prefs(context).getString(KEY_BUBBLE_REPLY_LENGTH, "Concise") ?: "Concise"

    fun setBubbleReplyLength(context: Context, value: String) {
        prefs(context).edit().putString(KEY_BUBBLE_REPLY_LENGTH, value).apply()
    }

    fun getEpisodicDepth(context: Context): Int =
        prefs(context).getInt(KEY_EPISODIC_DEPTH, 12).coerceIn(4, 30)

    fun setEpisodicDepth(context: Context, value: Int) {
        prefs(context).edit().putInt(KEY_EPISODIC_DEPTH, value.coerceIn(4, 30)).apply()
    }

    fun getHeartbeatCooldownSec(context: Context): Int =
        prefs(context).getInt(KEY_HEARTBEAT_COOLDOWN, 90).coerceIn(15, 300)

    fun setHeartbeatCooldownSec(context: Context, value: Int) {
        prefs(context).edit().putInt(KEY_HEARTBEAT_COOLDOWN, value.coerceIn(15, 300)).apply()
    }

    fun getHourlyApiCap(context: Context): Int =
        prefs(context).getInt(KEY_HOURLY_API_CAP, 40).coerceIn(5, 120)

    fun setHourlyApiCap(context: Context, value: Int) {
        prefs(context).edit().putInt(KEY_HOURLY_API_CAP, value.coerceIn(5, 120)).apply()
    }

    fun isAutoQuietTyping(context: Context): Boolean =
        prefs(context).getBoolean(KEY_AUTO_QUIET_TYPING, true)

    fun setAutoQuietTyping(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_AUTO_QUIET_TYPING, enabled).apply()
    }

    fun getCasingVariant(context: Context): ShellCasingVariant {
        val p = prefs(context)
        val raw = p.getString(KEY_CASING_VARIANT, null)
            ?: p.getString(KEY_CASING_VARIANT_ALT, ShellCasingVariant.THEME_ADAPTIVE.id)
        return ShellCasingVariant.fromId(raw)
    }

    fun setCasingVariant(context: Context, variant: ShellCasingVariant) {
        prefs(context).edit()
            .putString(KEY_CASING_VARIANT, variant.id)
            .putString(KEY_CASING_VARIANT_ALT, variant.id)
            .apply()
    }

    fun canonDefaultFor(context: Context, shell: CompanionShell): CharacterCardRecord {
        val globalRel = getUserRelationship(context)
        val id = shell.id.lowercase()
        val archetype = when {
            id.contains("luffy") || id.contains("korra") || id.contains("jinx") -> "energetic"
            id.contains("zoro") || id.contains("rei") || id.contains("lelouch") || id.contains("law") -> "aura_stoic"
            id.contains("robin") || id.contains("cosmic") || id.contains("jinbe") -> "zen"
            id.contains("witch") || id.contains("ta") || id.contains("lucy") || id.contains("yoruichi") || id.contains("zero_two_plugsuit") -> "mischievous"
            else -> "curious"
        }
        return CharacterCardRecord(
            shellId = shell.id,
            displayName = shell.name,
            archetype = archetype,
            relationship = globalRel,
            personality = shell.description.ifBlank {
                "Expressive embodied companion shell tuned for responsive spatial presence and punchy natural banter."
            },
            backgroundLore = "Canon ${ShellFeedStatHelper.categoryForShell(shell.id)} vessel synchronized with the GhostShell neural harness.",
            greetingLine = "Neural link clear — ready whenever you are!",
            isCustom = false
        )
    }

    fun getCard(context: Context, shell: CompanionShell): CharacterCardRecord {
        val canon = canonDefaultFor(context, shell)
        val raw = prefs(context).getString(KEY_CARDS_JSON, null) ?: return canon
        return try {
            val root = JSONObject(raw)
            val obj = root.optJSONObject(shell.id) ?: return canon
            CharacterCardRecord(
                shellId = shell.id,
                displayName = obj.optString("displayName", canon.displayName).ifBlank { canon.displayName },
                archetype = obj.optString("archetype", canon.archetype).ifBlank { canon.archetype },
                relationship = obj.optString("relationship", canon.relationship).ifBlank { canon.relationship },
                personality = obj.optString("personality", canon.personality),
                backgroundLore = obj.optString("backgroundLore", canon.backgroundLore),
                greetingLine = obj.optString("greetingLine", canon.greetingLine),
                isCustom = true
            )
        } catch (_: Exception) {
            canon
        }
    }

    fun saveCard(context: Context, record: CharacterCardRecord) {
        val raw = prefs(context).getString(KEY_CARDS_JSON, null)
        val root = try {
            if (raw != null) JSONObject(raw) else JSONObject()
        } catch (_: Exception) {
            JSONObject()
        }
        val item = JSONObject().apply {
            put("displayName", record.displayName.trim())
            put("archetype", record.archetype)
            put("relationship", record.relationship)
            put("personality", record.personality.trim())
            put("backgroundLore", record.backgroundLore.trim())
            put("greetingLine", record.greetingLine.trim())
        }
        root.put(record.shellId, item)
        prefs(context).edit().putString(KEY_CARDS_JSON, root.toString()).apply()
    }

    fun resetCard(context: Context, shellId: String) {
        val raw = prefs(context).getString(KEY_CARDS_JSON, null) ?: return
        try {
            val root = JSONObject(raw)
            root.remove(shellId)
            prefs(context).edit().putString(KEY_CARDS_JSON, root.toString()).apply()
        } catch (_: Exception) {
        }
    }
}

/**
 * Crisp filled `layout-sidebar-left-expand-filled` / `layout-sidebar-left-collapse-filled` icon (never `⇄`).
 */
@Composable
fun PanelRailToggleVectorIcon(
    isCollapsed: Boolean,
    tint: Color,
    modifier: Modifier = Modifier
) {
    GhostShellFilledIcon(
        name = if (isCollapsed) "sidebar_expand" else "sidebar_collapse",
        tint = tint,
        modifier = modifier,
        size = 18.dp
    )
}

/**
 * Crisp filled single-icon directional sort glyph switching states & directions (`SORT_STATES` 1:1 parity).
 */
@Composable
fun DirectionalSortVectorIcon(
    sortState: ShellSortState,
    tint: Color,
    modifier: Modifier = Modifier
) {
    val iconKey = when (sortState) {
        ShellSortState.POPULAR_DESC -> "sort_pop_desc"
        ShellSortState.POPULAR_ASC -> "sort_pop_asc"
        ShellSortState.NEWEST_DESC -> "sort_new_desc"
        ShellSortState.NEWEST_ASC -> "sort_new_asc"
        ShellSortState.AZ_ASC -> "sort_az_asc"
        ShellSortState.AZ_DESC -> "sort_az_desc"
    }
    GhostShellFilledIcon(
        name = iconKey,
        tint = tint,
        modifier = modifier,
        size = 16.dp
    )
}

/**
 * GhostShell 2.0 Collapsible Left Navigation Rail (`56.dp` closed by default ↔ `176.dp` expanded).
 * Zero borders, 5 1-word items (`Deploy`, `Chat`, `Profile`, `Settings`, `Labs`), and bottom Presence Capsule
 * (`Your Name`, zero user icon, miniature idle shell + emerald/slate status dot).
 */
@Composable
fun GhostShellLeftRail(
    activePanel: String,
    isCollapsed: Boolean,
    onToggleCollapsed: () -> Unit,
    onSelectPanel: (String) -> Unit,
    profile: CompanionProfile,
    isDeployed: Boolean,
    pedestalTicks: Int,
    theme: CompanionTheme,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val railWidth by animateDpAsState(
        targetValue = if (isCollapsed) 56.dp else 172.dp,
        animationSpec = spring(dampingRatio = 0.84f, stiffness = Spring.StiffnessMediumLow),
        label = "left_rail_width"
    )
    // Universal Contrast Rule: Left Nav is visibly slightly darker than Right Workspace Panel in ALL modes
    val railBg = when (theme) {
        CompanionTheme.GOOGLE_LIGHT -> Color(0xFFDCE4F2).copy(alpha = 0.98f)
        CompanionTheme.GOOGLE_DARK -> Color(0xFF0A0E19).copy(alpha = 0.99f)
        CompanionTheme.NEON_COSMOS -> Color(0xFF070A14).copy(alpha = 0.99f)
    }
    val damascusBitmap = rememberAssetTextureImageBitmap("textures/satin_damascus.jpg")

    val navItems = remember {
        listOf(
            Triple("HOME", "Deploy", "deploy"),
            Triple("SHELLDEX", "Shelldex", "sparkles"),
            Triple("CHAT", "Chat", "chat"),
            Triple("PROFILE", "Profile", "user"),
            Triple("SETTINGS", "Settings", "sliders"),
            Triple("LABS", "Labs", "labs")
        )
    }

    val relationship = remember(profile, activePanel) {
        CharacterCardPrefsStore.getUserRelationship(context)
    }

    Box(
        modifier = modifier
            .width(railWidth)
            .fillMaxHeight()
            .background(railBg)
    ) {
        if (damascusBitmap != null) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                drawImage(
                    image = damascusBitmap,
                    dstSize = IntSize(size.width.toInt().coerceAtLeast(1), size.height.toInt().coerceAtLeast(1)),
                    alpha = if (theme == CompanionTheme.GOOGLE_LIGHT) 0.065f else 0.028f
                )
            }
        }
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(vertical = 12.dp, horizontal = if (isCollapsed) 6.dp else 8.dp),
            horizontalAlignment = if (isCollapsed) Alignment.CenterHorizontally else Alignment.Start,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
        Column(
            verticalArrangement = Arrangement.spacedBy(6.dp),
            horizontalAlignment = if (isCollapsed) Alignment.CenterHorizontally else Alignment.Start,
            modifier = Modifier.fillMaxWidth()
        ) {
            // Top Brand Row: Official GhostShell 2.0 Mark (no "2.0" badge!) + Collapse/Expand Icon
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = if (isCollapsed) 0.dp else 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = if (isCollapsed) Arrangement.Center else Arrangement.SpaceBetween
            ) {
                if (!isCollapsed) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier
                            .weight(1f)
                            .clickable { onSelectPanel("HOME") }
                            .padding(vertical = 2.dp)
                    ) {
                        CompanionVectorIcon(
                            name = "logo_mark",
                            color = Color.Unspecified,
                            size = 24.dp
                        )
                        Text(
                            text = "GhostShell",
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Black,
                            color = theme.panelTextPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }

                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(RoundedCornerShape(11.dp))
                        .clickable { onToggleCollapsed() },
                    contentAlignment = Alignment.Center
                ) {
                    PanelRailToggleVectorIcon(
                        isCollapsed = isCollapsed,
                        tint = theme.panelTextSecondary
                    )
                }
            }

            if (isCollapsed) {
                Box(
                    modifier = Modifier
                        .size(32.dp)
                        .clickable { onSelectPanel("HOME") },
                    contentAlignment = Alignment.Center
                ) {
                    CompanionVectorIcon(
                        name = "logo_mark",
                        color = Color.Unspecified,
                        size = 23.dp
                    )
                }
            }

            Spacer(modifier = Modifier.height(2.dp))

            navItems.forEach { (panelKey, wordLabel, iconName) ->
                val isSelected = activePanel == panelKey || (panelKey == "PROFILE" && activePanel == "CHARCARD")
                val contentTint = if (isSelected) theme.accentColor else theme.panelTextSecondary

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(13.dp))
                        .background(Color.Transparent)
                        .clickable { onSelectPanel(panelKey) }
                        .padding(horizontal = if (isCollapsed) 0.dp else 10.dp, vertical = 9.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = if (isCollapsed) Arrangement.Center else Arrangement.spacedBy(10.dp)
                ) {
                    CompanionVectorIcon(
                        name = iconName,
                        color = contentTint,
                        size = 17.dp
                    )
                    if (!isCollapsed) {
                        Text(
                            text = wordLabel,
                            fontSize = 12.5.sp,
                            fontWeight = if (isSelected) FontWeight.ExtraBold else FontWeight.SemiBold,
                            color = if (isSelected) theme.accentColor else theme.panelTextPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        if (isSelected) {
                            Box(
                                modifier = Modifier
                                    .size(5.dp)
                                    .clip(CircleShape)
                                    .background(theme.accentColor)
                            )
                        }
                    }
                }
            }
        }

        // Bottom Presence Capsule: Zero resting pill fill; Your Name + tiny idle shell + status dot
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(15.dp))
                .background(Color.Transparent)
                .clickable { onSelectPanel("PROFILE") }
                .padding(horizontal = if (isCollapsed) 4.dp else 10.dp, vertical = 7.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = if (isCollapsed) Arrangement.Center else Arrangement.SpaceBetween
        ) {
            if (!isCollapsed) {
                Column(
                    modifier = Modifier.weight(1f).padding(end = 6.dp),
                    verticalArrangement = Arrangement.spacedBy(1.dp)
                ) {
                    Text(
                        text = profile.userName.ifBlank { "You" },
                        fontSize = 12.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = theme.panelTextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = relationship,
                        fontSize = 9.5.sp,
                        fontWeight = FontWeight.Medium,
                        color = theme.panelTextSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            Box(
                modifier = Modifier.size(30.dp),
                contentAlignment = Alignment.Center
            ) {
                AvatarSprite(
                    state = AvatarState.IDLE,
                    shellId = profile.selectedShellId,
                    animationFrame = pedestalTicks,
                    sizeScale = 0.30f
                )
                Box(
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .size(8.dp)
                        .clip(CircleShape)
                        .background(if (isDeployed) EnergyGreen else Color(0xFF94A3B8))
                )
            }
        }
        }
    }
}

/**
 * Unified Single Top-Right Tray (`[ ● Deployed  ◐ ]`) with integrated Deploy/Recall pill
 * and zero-scroll Appearance Popover (strictly zero borders, zero top bar).
 */
@Composable
fun GhostShellTopRightAppearanceTray(
    theme: CompanionTheme,
    profile: CompanionProfile,
    isDeployed: Boolean = false,
    isSwarmMode: Boolean = false,
    swarmCount: Int = 2,
    onDeployToggle: () -> Unit = {},
    isLightingEnabled: Boolean,
    onLightingToggle: (Boolean) -> Unit,
    onThemeSelected: (Int, CompanionTheme) -> Unit,
    onOpenIntro: () -> Unit,
    modifier: Modifier = Modifier
) {
    var expanded by remember { mutableStateOf(false) }
    val pillBg = if (theme == CompanionTheme.GOOGLE_LIGHT) {
        Color.White.copy(alpha = 0.90f)
    } else {
        theme.panelBg.copy(alpha = 0.92f)
    }
    val deployLabel = when {
        isSwarmMode && isDeployed -> "${swarmCount} Deployed"
        isSwarmMode -> "Deploy Crew"
        isDeployed -> "Deployed"
        else -> "Deploy"
    }
    val deployPillBg = if (isDeployed) {
        EnergyGreen.copy(alpha = 0.16f)
    } else {
        theme.accentColor
    }
    val deployTextColor = if (isDeployed) EnergyGreen else Color.White

    Box(modifier = modifier) {
        Row(
            modifier = Modifier
                .background(Color.Transparent)
                .padding(vertical = 2.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            // Integrated Deploy / Deployed CTA inside the single top-right tray
            Row(
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .background(deployPillBg)
                    .clickable { onDeployToggle() }
                    .padding(horizontal = 12.dp, vertical = 5.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(5.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(6.dp)
                        .clip(CircleShape)
                        .background(if (isDeployed) EnergyGreen else Color.White.copy(alpha = 0.92f))
                )
                Text(
                    text = deployLabel,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = deployTextColor,
                    maxLines = 1
                )
            }

            // Appearance & Ambient Light trigger button (filled contrast icon)
            Box(
                modifier = Modifier
                    .size(28.dp)
                    .clip(CircleShape)
                    .clickable { expanded = !expanded },
                contentAlignment = Alignment.Center
            ) {
                GhostShellFilledIcon(
                    name = "contrast",
                    tint = theme.accentColor,
                    size = 15.dp
                )
            }
        }

        DropdownMenu(
            expanded = expanded,
            onDismissRequest = { expanded = false },
            modifier = Modifier
                .width(236.dp)
                .background(
                    if (theme == CompanionTheme.GOOGLE_LIGHT) Color.White.copy(alpha = 0.97f)
                    else Color(0xFF181A24).copy(alpha = 0.97f)
                )
                .padding(horizontal = 12.dp, vertical = 8.dp)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = "Ambient Light",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = theme.panelTextPrimary
                        )
                        Text(
                            text = "Aura glow & contact shadows",
                            fontSize = 9.5.sp,
                            color = theme.panelTextSecondary
                        )
                    }
                    Switch(
                        checked = isLightingEnabled,
                        onCheckedChange = { onLightingToggle(it) }
                    )
                }

                Text(
                    text = "Theme",
                    fontSize = 10.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = theme.panelTextSecondary
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    val options = listOf(
                        Triple(0, CompanionTheme.GOOGLE_LIGHT, "Frost"),
                        Triple(1, CompanionTheme.GOOGLE_DARK, "Obsidian"),
                        Triple(2, CompanionTheme.NEON_COSMOS, "Cosmos")
                    )
                    options.forEach { (idx, opt, label) ->
                        val isSel = profile.themeSelection == idx
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(10.dp))
                                .background(
                                    if (isSel) theme.accentColor.copy(alpha = 0.18f)
                                    else theme.panelTextPrimary.copy(alpha = 0.05f)
                                )
                                .clickable {
                                    onThemeSelected(idx, opt)
                                }
                                .padding(vertical = 7.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = label,
                                fontSize = 10.5.sp,
                                fontWeight = if (isSel) FontWeight.ExtraBold else FontWeight.SemiBold,
                                color = if (isSel) theme.accentColor else theme.panelTextPrimary
                            )
                        }
                    }
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(theme.accentColor.copy(alpha = 0.10f))
                        .clickable {
                            expanded = false
                            onOpenIntro()
                        }
                        .padding(vertical = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(5.dp, Alignment.CenterHorizontally),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    GhostShellFilledIcon(
                        name = "play",
                        tint = theme.accentColor,
                        size = 11.dp
                    )
                    Text(
                        text = "GhostShell Intro",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = theme.accentColor
                    )
                }
            }
        }
    }
}

/**
 * Live Multi-Shell Swarm Stage Sandbox for `Deploy` workspace when `Swarm` mode is toggled ON.
 */
@Composable
fun SwarmStageSandboxCard(
    primaryShellId: String,
    secondaryShellId: String,
    isDeployed: Boolean,
    pedestalTicks: Int,
    theme: CompanionTheme,
    onDeployAllToggle: () -> Unit,
    onOpenCharacterCard: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val shellIds = remember(primaryShellId, secondaryShellId) {
        listOf(primaryShellId, secondaryShellId).distinct()
    }
    var xOffsets by remember(shellIds) {
        mutableStateOf(shellIds.mapIndexed { idx, _ -> if (idx == 0) 0.26f else 0.72f })
    }
    var velocities by remember(shellIds) {
        mutableStateOf(shellIds.mapIndexed { idx, _ -> if (idx == 0) 0.008f else -0.009f })
    }

    LaunchedEffect(shellIds) {
        while (true) {
            delay(50L)
            val nextX = xOffsets.toMutableList()
            val nextV = velocities.toMutableList()
            for (i in nextX.indices) {
                var nx = nextX[i] + nextV[i]
                if (nx < 0.14f) {
                    nx = 0.14f
                    nextV[i] = abs(nextV[i])
                } else if (nx > 0.86f) {
                    nx = 0.86f
                    nextV[i] = -abs(nextV[i])
                }
                nextX[i] = nx
            }
            if (nextX.size >= 2 && abs(nextX[0] - nextX[1]) < 0.16f) {
                val tmp = nextV[0]
                nextV[0] = nextV[1]
                nextV[1] = tmp
            }
            xOffsets = nextX
            velocities = nextV
        }
    }

    val cardSheetBg = remember(theme) {
        when (theme) {
            CompanionTheme.GOOGLE_LIGHT -> Color(0xFFFFFFFF)
            CompanionTheme.GOOGLE_DARK -> Color(0xFF141C2E)
            CompanionTheme.NEON_COSMOS -> Color(0xFF121628)
        }
    }

    val swarmWellColor = remember(theme) {
        when (theme) {
            CompanionTheme.GOOGLE_LIGHT -> Color(0xFFE2E8F4)
            CompanionTheme.GOOGLE_DARK -> Color(0xFF080B14)
            CompanionTheme.NEON_COSMOS -> Color(0xFF060812)
        }
    }

    val swarmInsetShadowColor = remember(theme) {
        when (theme) {
            CompanionTheme.GOOGLE_LIGHT -> Color(0xFF0F172A).copy(alpha = 0.12f)
            CompanionTheme.GOOGLE_DARK -> Color.Black.copy(alpha = 0.68f)
            CompanionTheme.NEON_COSMOS -> Color.Black.copy(alpha = 0.74f)
        }
    }

    val actorContactShadowColor = remember(theme) {
        when (theme) {
            CompanionTheme.GOOGLE_LIGHT -> Color(0xFF0F172A).copy(alpha = 0.22f)
            else -> Color.Black.copy(alpha = 0.56f)
        }
    }

    val swarmDarkBrush = remember(theme) { SolidColor(swarmWellColor) }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .shadow(
                elevation = 10.dp,
                shape = RoundedCornerShape(24.dp),
                ambientColor = Color.Black.copy(alpha = if (theme == CompanionTheme.GOOGLE_LIGHT) 0.10f else 0.36f),
                spotColor = Color.Black.copy(alpha = if (theme == CompanionTheme.GOOGLE_LIGHT) 0.14f else 0.44f)
            )
            .clip(RoundedCornerShape(24.dp))
            .background(cardSheetBg)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        // Header on Material Paper Stage Sheet
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.Start,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(7.dp),
                modifier = Modifier.padding(horizontal = 4.dp, vertical = 2.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(8.dp)
                        .clip(CircleShape)
                        .background(Color(0xFF37B396))
                )
                Text(
                    text = "Live Swarm Stage · ${shellIds.size} Active",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = theme.panelTextPrimary
                )
            }
        }

        // Pure Solid Theme-Adaptive Recessed Stage Well + Soft Inner Shadow Vignette (Zero Borders)
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(186.dp)
                .clip(RoundedCornerShape(18.dp))
                .background(swarmDarkBrush)
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val topBand = 22.dp.toPx()
                val bottomBand = 14.dp.toPx()
                val sideBand = 12.dp.toPx()
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(swarmInsetShadowColor, Color.Transparent),
                        startY = 0f,
                        endY = topBand
                    ),
                    size = Size(size.width, topBand)
                )
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(Color.Transparent, swarmInsetShadowColor.copy(alpha = swarmInsetShadowColor.alpha * 0.55f)),
                        startY = size.height - bottomBand,
                        endY = size.height
                    ),
                    topLeft = Offset(0f, size.height - bottomBand),
                    size = Size(size.width, bottomBand)
                )
                drawRect(
                    brush = Brush.horizontalGradient(
                        colors = listOf(swarmInsetShadowColor.copy(alpha = swarmInsetShadowColor.alpha * 0.5f), Color.Transparent),
                        startX = 0f,
                        endX = sideBand
                    ),
                    size = Size(sideBand, size.height)
                )
                drawRect(
                    brush = Brush.horizontalGradient(
                        colors = listOf(Color.Transparent, swarmInsetShadowColor.copy(alpha = swarmInsetShadowColor.alpha * 0.5f)),
                        startX = size.width - sideBand,
                        endX = size.width
                    ),
                    topLeft = Offset(size.width - sideBand, 0f),
                    size = Size(sideBand, size.height)
                )

                // Diorama Stage Gallery Field: Overhead Cyclorama Wash + Radially Masked Micro-Dots + Horizon Runway
                val isLightStage = theme == CompanionTheme.GOOGLE_LIGHT
                val coneTint = if (isLightStage) Color(0xFF4F46E5).copy(alpha = 0.08f) else Color(0xFF34D399).copy(alpha = 0.12f)
                drawRect(
                    brush = Brush.radialGradient(
                        colors = listOf(coneTint, Color.Transparent),
                        center = Offset(size.width * 0.5f, 0f),
                        radius = size.width * 0.56f
                    ),
                    size = size
                )
                val dotStep = 16.dp.toPx()
                val dotRadius = 1.dp.toPx()
                val baseDotAlpha = if (isLightStage) 0.15f else 0.24f
                val baseDotColor = if (isLightStage) Color(0xFF0F172A) else Color(0xFF94A3B8)
                val cx = size.width * 0.5f
                val cy = size.height * 0.56f
                val rx = (size.width * 0.42f).coerceAtLeast(1f)
                val ry = (size.height * 0.44f).coerceAtLeast(1f)
                var y = dotStep * 0.75f
                while (y < size.height - dotStep * 0.5f) {
                    var x = dotStep * 0.75f
                    while (x < size.width - dotStep * 0.5f) {
                        val nx = (x - cx) / rx
                        val ny = (y - cy) / ry
                        val distSq = nx * nx + ny * ny
                        if (distSq < 1f) {
                            val fade = (1f - distSq).coerceIn(0f, 1f)
                            drawCircle(
                                color = baseDotColor.copy(alpha = baseDotAlpha * fade),
                                radius = dotRadius,
                                center = Offset(x, y)
                            )
                        }
                        x += dotStep
                    }
                    y += dotStep
                }
                val horizonY = size.height - 14.dp.toPx()
                val horizonColor = if (isLightStage) Color(0xFF4F46E5).copy(alpha = 0.26f) else Color(0xFF34D399).copy(alpha = 0.40f)
                drawLine(
                    brush = Brush.horizontalGradient(
                        colors = listOf(Color.Transparent, horizonColor, Color.Transparent),
                        startX = size.width * 0.09f,
                        endX = size.width * 0.91f
                    ),
                    start = Offset(size.width * 0.09f, horizonY),
                    end = Offset(size.width * 0.91f, horizonY),
                    strokeWidth = 1.5.dp.toPx(),
                    cap = StrokeCap.Round
                )
            }

            // Roaming Swarm Actors
            BoxWithConstraints(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 12.dp, vertical = 10.dp)
            ) {
                val arenaW = maxWidth
                shellIds.forEachIndexed { idx, sId ->
                    val shell = CompanionShellRegistry.find(sId)
                    val xFrac = xOffsets.getOrElse(idx) { 0.5f }
                    val vel = velocities.getOrElse(idx) { 0f }
                    val xDp = (arenaW - 76.dp) * xFrac
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier
                            .offset(x = xDp, y = 40.dp)
                            .clickable { onOpenCharacterCard(shell.id) }
                    ) {
                        AvatarSprite(
                            state = AvatarState.WALKING,
                            shellId = shell.id,
                            animationFrame = pedestalTicks + idx * 5,
                            isFacingRight = vel > 0f,
                            sizeScale = 0.66f
                        )
                        Box(
                            modifier = Modifier
                                .size(width = 44.dp, height = 8.dp)
                                .clip(CircleShape)
                                .background(actorContactShadowColor)
                        )
                    }
                }
            }
        }
    }
}

/**
 * Pure Single-Column `Profile` Workspace (`InlineProfilePanel`).
 * Strictly zero 2-column rows, zero borders, and zero nested `<textarea>` scrollbars.
 */
@Composable
fun InlineProfilePanel(
    profile: CompanionProfile,
    repository: CompanionRepository,
    theme: CompanionTheme,
    pedestalTicks: Int,
    onEditCharacterCard: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()
    var userName by remember(profile.userName) { mutableStateOf(profile.userName) }
    var userPriorities by remember(profile.userPriorities) { mutableStateOf(profile.userPriorities) }
    var relationship by remember { mutableStateOf(CharacterCardPrefsStore.getUserRelationship(context)) }
    var shellFilter by remember { mutableStateOf("") }

    val cardBg = if (theme == CompanionTheme.GOOGLE_LIGHT) {
        Color.White.copy(alpha = 0.90f)
    } else {
        theme.panelBg.copy(alpha = 0.92f)
    }
    val fieldBg = if (theme == CompanionTheme.GOOGLE_LIGHT) {
        Color.Black.copy(alpha = 0.04f)
    } else {
        Color.White.copy(alpha = 0.06f)
    }

    val allShells = remember(context) { CompanionShellRegistry.getAvailableShells(context) }
    val filteredShells = remember(allShells, shellFilter) {
        val q = shellFilter.trim().lowercase()
        if (q.isEmpty()) allShells.take(24)
        else allShells.filter { it.name.lowercase().contains(q) || it.id.lowercase().contains(q) }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text(
                text = "Profile",
                fontSize = 22.sp,
                fontWeight = FontWeight.Black,
                color = theme.panelTextPrimary
            )
            Text(
                text = "Your identity, default interpersonal bond, and per-shell Character Cards.",
                fontSize = 12.sp,
                color = theme.panelTextSecondary
            )
        }

        // Card 1: Your Name or Callsign (Single Column)
        ProfileGlassCard(cardBg = cardBg) {
            Text(
                text = "Your Name or Callsign",
                fontSize = 13.5.sp,
                fontWeight = FontWeight.ExtraBold,
                color = theme.panelTextPrimary
            )
            Text(
                text = "How your shells address you in chat and speech bubbles.",
                fontSize = 11.sp,
                color = theme.panelTextSecondary
            )
            BasicTextField(
                value = userName,
                onValueChange = { next ->
                    userName = next
                    coroutineScope.launch {
                        repository.updateProfile(profile.copy(userName = next))
                    }
                },
                singleLine = true,
                textStyle = TextStyle(
                    color = theme.panelTextPrimary,
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.SemiBold
                ),
                cursorBrush = SolidColor(theme.accentColor),
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(fieldBg)
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                decorationBox = { inner ->
                    if (userName.isEmpty()) {
                        Text("Enter your name...", color = theme.panelTextSecondary, fontSize = 13.sp)
                    }
                    inner()
                }
            )
        }

        // Card 2: Default Relationship to You (Single Column)
        ProfileGlassCard(cardBg = cardBg) {
            Text(
                text = "Default Relationship to You",
                fontSize = 13.5.sp,
                fontWeight = FontWeight.ExtraBold,
                color = theme.panelTextPrimary
            )
            Text(
                text = "Sets the default interpersonal tone across every deployed shell unless overridden in its Character Card.",
                fontSize = 11.sp,
                color = theme.panelTextSecondary
            )
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ShellFeedStatHelper.RELATIONSHIP_PRESETS.forEach { rel ->
                    val isSel = relationship == rel
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(if (isSel) theme.accentColor else fieldBg)
                            .clickable {
                                relationship = rel
                                CharacterCardPrefsStore.setUserRelationship(context, rel)
                            }
                            .padding(horizontal = 14.dp, vertical = 8.dp)
                    ) {
                        Text(
                            text = rel,
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (isSel) Color.White else theme.panelTextPrimary
                        )
                    }
                }
            }
        }

        // Card 3: Current Projects & Priorities (Auto-growing, zero nested scrollbar!)
        ProfileGlassCard(cardBg = cardBg) {
            Text(
                text = "Current Projects & Priorities",
                fontSize = 13.5.sp,
                fontWeight = FontWeight.ExtraBold,
                color = theme.panelTextPrimary
            )
            Text(
                text = "Optional context your shells keep in mind while assisting you. Expands automatically as you type.",
                fontSize = 11.sp,
                color = theme.panelTextSecondary
            )
            BasicTextField(
                value = userPriorities,
                onValueChange = { next ->
                    userPriorities = next
                    coroutineScope.launch {
                        repository.updateProfile(profile.copy(userPriorities = next))
                    }
                },
                textStyle = TextStyle(
                    color = theme.panelTextPrimary,
                    fontSize = 13.sp,
                    lineHeight = 19.sp
                ),
                cursorBrush = SolidColor(theme.accentColor),
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 64.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(fieldBg)
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                decorationBox = { inner ->
                    if (userPriorities.isEmpty()) {
                        Text(
                            "What are you building or focusing on right now?",
                            color = theme.panelTextSecondary,
                            fontSize = 12.5.sp
                        )
                    }
                    inner()
                }
            )
        }

        // Card 4: Per-Shell Character Cards Directory (Single Column)
        ProfileGlassCard(cardBg = cardBg) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Shell Character Cards",
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = theme.panelTextPrimary
                    )
                    Text(
                        text = "Customize personality, background lore, archetype, and greeting per shell.",
                        fontSize = 11.sp,
                        color = theme.panelTextSecondary
                    )
                }
            }

            BasicTextField(
                value = shellFilter,
                onValueChange = { shellFilter = it },
                singleLine = true,
                textStyle = TextStyle(color = theme.panelTextPrimary, fontSize = 12.5.sp),
                cursorBrush = SolidColor(theme.accentColor),
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(999.dp))
                    .background(fieldBg)
                    .padding(horizontal = 14.dp, vertical = 9.dp),
                decorationBox = { inner ->
                    if (shellFilter.isEmpty()) {
                        Text("Filter shells...", color = theme.panelTextSecondary, fontSize = 12.sp)
                    }
                    inner()
                }
            )

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                filteredShells.forEach { sh ->
                    val card = CharacterCardPrefsStore.getCard(context, sh)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(fieldBg)
                            .clickable { onEditCharacterCard(sh.id) }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(38.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(sh.accentColor.copy(alpha = 0.14f)),
                                contentAlignment = Alignment.Center
                            ) {
                                AvatarSprite(
                                    state = AvatarState.IDLE,
                                    shellId = sh.id,
                                    animationFrame = 0,
                                    sizeScale = 0.34f,
                                    customFrameIndex = 1
                                )
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = card.displayName,
                                    fontSize = 12.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = theme.panelTextPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "${ShellFeedStatHelper.categoryForShell(sh.id)} · ${card.relationship} · ${card.archetype}",
                                    fontSize = 10.sp,
                                    color = theme.panelTextSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }

                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(
                                    if (theme == CompanionTheme.GOOGLE_LIGHT) Color.White
                                    else Color.White.copy(alpha = 0.10f)
                                )
                                .padding(horizontal = 11.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Text(
                                text = "Edit Card",
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = theme.accentColor
                            )
                            GhostShellFilledIcon(
                                name = "chevron_right",
                                tint = theme.accentColor,
                                size = 11.dp
                            )
                        }
                    }
                }
            }
        }
    }
}

/**
 * Inline Full-Page Single-Column `Character Card` Workspace (`InlineCharacterCardPanel`).
 * Replaces popup modal with a spacious single-column zero-nested-scrollbar page.
 */
@Composable
fun InlineCharacterCardPanel(
    shellId: String,
    isDeployed: Boolean,
    pedestalTicks: Int,
    theme: CompanionTheme,
    onSelectShellId: (String) -> Unit,
    onDeployToggle: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val shell = remember(shellId) { CompanionShellRegistry.find(shellId) }
    var record by remember(shellId) { mutableStateOf(CharacterCardPrefsStore.getCard(context, shell)) }
    var savedBanner by remember { mutableStateOf(false) }

    val cardBg = if (theme == CompanionTheme.GOOGLE_LIGHT) {
        Color.White.copy(alpha = 0.90f)
    } else {
        theme.panelBg.copy(alpha = 0.92f)
    }
    val fieldBg = if (theme == CompanionTheme.GOOGLE_LIGHT) {
        Color.Black.copy(alpha = 0.04f)
    } else {
        Color.White.copy(alpha = 0.06f)
    }

    val quickShells = remember(context) { CompanionShellRegistry.getAvailableShells(context).take(16) }

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Top Action Bar: ← Back | Reset | Deploy/Deployed | Save
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .background(cardBg)
                    .clickable { onBack() }
                    .padding(horizontal = 14.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                GhostShellFilledIcon(
                    name = "arrow_left",
                    tint = theme.panelTextPrimary,
                    size = 13.dp
                )
                Text(
                    text = "Back",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    color = theme.panelTextPrimary
                )
            }

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(cardBg)
                        .clickable {
                            CharacterCardPrefsStore.resetCard(context, shell.id)
                            record = CharacterCardPrefsStore.getCard(context, shell)
                            savedBanner = false
                        }
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    GhostShellFilledIcon(
                        name = "refresh",
                        tint = theme.panelTextSecondary,
                        size = 12.dp
                    )
                    Text(
                        text = "Reset",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = theme.panelTextSecondary
                    )
                }

                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(theme.accentColor)
                        .clickable {
                            CharacterCardPrefsStore.saveCard(context, record.copy(isCustom = true))
                            record = record.copy(isCustom = true)
                            savedBanner = true
                        }
                        .padding(horizontal = 16.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    Text(
                        text = if (savedBanner) "Saved" else "Save",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color.White
                    )
                    if (savedBanner) {
                        GhostShellFilledIcon(
                            name = "check",
                            tint = Color.White,
                            size = 12.dp
                        )
                    }
                }
            }
        }

        // Quick Shell Switcher Strip
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            quickShells.forEach { candidate ->
                val isCurrent = candidate.id == shell.id
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(if (isCurrent) theme.accentColor.copy(alpha = 0.16f) else fieldBg)
                        .clickable {
                            savedBanner = false
                            onSelectShellId(candidate.id)
                        }
                        .padding(horizontal = 11.dp, vertical = 6.dp)
                ) {
                    Text(
                        text = candidate.name.substringBefore(" ("),
                        fontSize = 11.sp,
                        fontWeight = if (isCurrent) FontWeight.ExtraBold else FontWeight.SemiBold,
                        color = if (isCurrent) theme.accentColor else theme.panelTextPrimary
                    )
                }
            }
        }

        // Hero Banner Card
        ProfileGlassCard(cardBg = cardBg) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(64.dp)
                        .clip(RoundedCornerShape(18.dp))
                        .background(shell.accentColor.copy(alpha = 0.14f)),
                    contentAlignment = Alignment.Center
                ) {
                    AvatarSprite(
                        state = AvatarState.IDLE,
                        shellId = shell.id,
                        animationFrame = pedestalTicks,
                        sizeScale = 0.56f
                    )
                }
                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(theme.accentColor.copy(alpha = 0.12f))
                            .padding(horizontal = 8.dp, vertical = 2.dp)
                    ) {
                        Text(
                            text = ShellFeedStatHelper.categoryForShell(shell.id),
                            fontSize = 9.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = theme.accentColor
                        )
                    }
                    Text(
                        text = record.displayName,
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Black,
                        color = theme.panelTextPrimary
                    )
                    Text(
                        text = "Bond: ${record.relationship} · Archetype: ${record.archetype} · ${if (record.isCustom) "Custom Card" else "Canon Default"}",
                        fontSize = 11.sp,
                        color = theme.panelTextSecondary
                    )
                }
            }
        }

        // Single-Column Field 1: Display Name
        ProfileGlassCard(cardBg = cardBg) {
            Text("Display Name", fontSize = 13.5.sp, fontWeight = FontWeight.ExtraBold, color = theme.panelTextPrimary)
            Text("Shown on the Deploy pedestal, Chat header, and speech bubbles.", fontSize = 11.sp, color = theme.panelTextSecondary)
            BasicTextField(
                value = record.displayName,
                onValueChange = {
                    savedBanner = false
                    record = record.copy(displayName = it)
                },
                singleLine = true,
                textStyle = TextStyle(color = theme.panelTextPrimary, fontSize = 13.5.sp, fontWeight = FontWeight.SemiBold),
                cursorBrush = SolidColor(theme.accentColor),
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(fieldBg)
                    .padding(horizontal = 14.dp, vertical = 12.dp)
            )
        }

        // Single-Column Field 2: Movement Archetype
        ProfileGlassCard(cardBg = cardBg) {
            Text("Movement Archetype", fontSize = 13.5.sp, fontWeight = FontWeight.ExtraBold, color = theme.panelTextPrimary)
            Text("Governs how this shell patrols, lounges, climbs walls, and reacts autonomously.", fontSize = 11.sp, color = theme.panelTextSecondary)
            Row(
                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ShellFeedStatHelper.ARCHETYPE_PRESETS.forEach { (id, label) ->
                    val isSel = record.archetype == id
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(if (isSel) theme.accentColor else fieldBg)
                            .clickable {
                                savedBanner = false
                                record = record.copy(archetype = id)
                            }
                            .padding(horizontal = 14.dp, vertical = 8.dp)
                    ) {
                        Text(
                            text = label,
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (isSel) Color.White else theme.panelTextPrimary
                        )
                    }
                }
            }
        }

        // Single-Column Field 3: Relationship to You
        ProfileGlassCard(cardBg = cardBg) {
            Text("Relationship to You", fontSize = 13.5.sp, fontWeight = FontWeight.ExtraBold, color = theme.panelTextPrimary)
            Text("Inherit your global Profile bond or define a shell-specific dynamic.", fontSize = 11.sp, color = theme.panelTextSecondary)
            Row(
                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ShellFeedStatHelper.RELATIONSHIP_PRESETS.forEach { rel ->
                    val isSel = record.relationship == rel
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(if (isSel) theme.accentColor else fieldBg)
                            .clickable {
                                savedBanner = false
                                record = record.copy(relationship = rel)
                            }
                            .padding(horizontal = 14.dp, vertical = 8.dp)
                    ) {
                        Text(
                            text = rel,
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (isSel) Color.White else theme.panelTextPrimary
                        )
                    }
                }
            }
        }

        // Single-Column Field 4: Personality & Speaking Tone (Auto-expanding, zero nested scrollbar!)
        ProfileGlassCard(cardBg = cardBg) {
            Text("Personality & Speaking Tone", fontSize = 13.5.sp, fontWeight = FontWeight.ExtraBold, color = theme.panelTextPrimary)
            Text("Expands cleanly as you write — zero embedded scrollbars.", fontSize = 11.sp, color = theme.panelTextSecondary)
            BasicTextField(
                value = record.personality,
                onValueChange = {
                    savedBanner = false
                    record = record.copy(personality = it)
                },
                textStyle = TextStyle(color = theme.panelTextPrimary, fontSize = 13.sp, lineHeight = 19.sp),
                cursorBrush = SolidColor(theme.accentColor),
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 68.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(fieldBg)
                    .padding(horizontal = 14.dp, vertical = 12.dp)
            )
        }

        // Single-Column Field 5: Background & Lore (Auto-expanding, zero nested scrollbar!)
        ProfileGlassCard(cardBg = cardBg) {
            Text("Background & Lore", fontSize = 13.5.sp, fontWeight = FontWeight.ExtraBold, color = theme.panelTextPrimary)
            Text("Backstory, memories, and canon world context.", fontSize = 11.sp, color = theme.panelTextSecondary)
            BasicTextField(
                value = record.backgroundLore,
                onValueChange = {
                    savedBanner = false
                    record = record.copy(backgroundLore = it)
                },
                textStyle = TextStyle(color = theme.panelTextPrimary, fontSize = 13.sp, lineHeight = 19.sp),
                cursorBrush = SolidColor(theme.accentColor),
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 68.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(fieldBg)
                    .padding(horizontal = 14.dp, vertical = 12.dp)
            )
        }

        // Single-Column Field 6: Greeting & Sample Voice Line
        ProfileGlassCard(cardBg = cardBg) {
            Text("Greeting & Sample Voice Line", fontSize = 13.5.sp, fontWeight = FontWeight.ExtraBold, color = theme.panelTextPrimary)
            Text("Spoken when deployed onto your screen.", fontSize = 11.sp, color = theme.panelTextSecondary)
            BasicTextField(
                value = record.greetingLine,
                onValueChange = {
                    savedBanner = false
                    record = record.copy(greetingLine = it)
                },
                textStyle = TextStyle(color = theme.panelTextPrimary, fontSize = 13.sp, lineHeight = 19.sp),
                cursorBrush = SolidColor(theme.accentColor),
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 56.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(fieldBg)
                    .padding(horizontal = 14.dp, vertical = 12.dp)
            )
        }
    }
}

@Composable
private fun ProfileGlassCard(
    cardBg: Color,
    content: @Composable ColumnScope.() -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .shadow(
                elevation = 7.dp,
                shape = RoundedCornerShape(20.dp),
                ambientColor = Color.Black.copy(alpha = 0.14f),
                spotColor = Color.Black.copy(alpha = 0.20f)
            )
            .clip(RoundedCornerShape(20.dp))
            .background(cardBg)
            .padding(horizontal = 18.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        content = content
    )
}

/**
 * Loads bespoke material relief textures (`textures/thermoptic_weave.jpg` #1 & `textures/satin_damascus.jpg` #4)
 * safely from Android assets with in-memory caching and graceful null fallback for unit tests / previews.
 */
private object GhostShellMaterialTextureCache {
    private val map = mutableMapOf<String, ImageBitmap?>()

    fun load(context: Context, assetPath: String): ImageBitmap? {
        if (map.containsKey(assetPath)) return map[assetPath]
        val loaded = runCatching {
            context.assets.open(assetPath).use { stream ->
                BitmapFactory.decodeStream(stream)?.asImageBitmap()
            }
        }.getOrNull()
        map[assetPath] = loaded
        return loaded
    }
}

@Composable
fun rememberAssetTextureImageBitmap(assetPath: String): ImageBitmap? {
    val context = LocalContext.current
    return remember(assetPath) { GhostShellMaterialTextureCache.load(context, assetPath) }
}

/**
 * 1:1 Signature Aura mapping matching Desktop `resolveShellSignatureAura(shell, isLit)`.
 */
@Composable
fun rememberShellSignatureAuraColor(shellId: String, isLit: Boolean = true): Color {
    return remember(shellId, isLit) {
        if (!isLit) return@remember Color(0xFF64748B)
        when {
            shellId.contains("ghostshell") -> Color(0xFF2DD4BF)
            shellId.contains("yoruichi") || shellId.contains("toko") || shellId.contains("robin") || shellId.contains("raven") || shellId.contains("lelouch") -> Color(0xFFA855F7)
            shellId.contains("cc_") -> Color(0xFF84CC16)
            shellId.contains("zero_two") || shellId.contains("yor_") || shellId.contains("lucy") || shellId.contains("vi_") -> Color(0xFFF43F5E)
            shellId.contains("nezuko") || shellId.contains("jinx") || shellId.contains("chopper") || shellId.contains("jennie") -> Color(0xFFEC4899)
            shellId.contains("zoro") || shellId.contains("draco") || shellId.contains("ekko") || shellId.contains("pip") || shellId.contains("roz") -> Color(0xFF10B981)
            shellId.contains("luffy_gear5") || shellId.contains("gojo") -> Color(0xFF818CF8)
            shellId.contains("luffy") || shellId.contains("nami") || shellId.contains("sanji") || shellId.contains("witch") -> Color(0xFFF59E0B)
            shellId.contains("law") || shellId.contains("rei_") || shellId.contains("franky") || shellId.contains("cyra") || shellId.contains("caitlyn") -> Color(0xFF38BDF8)
            else -> Color(0xFF818CF8)
        }
    }
}

/**
 * Zone 1 Right-Hand Sanctuary Workspace Backdrop (`#1 Thermoptic Acoustic Twill` + guaranteed lighter tone than `GhostShellLeftRail`).
 */
@Composable
fun WorkspaceThermopticWeaveBackdrop(
    theme: CompanionTheme,
    modifier: Modifier = Modifier,
    content: @Composable BoxScope.() -> Unit
) {
    val rightPanelBase = when (theme) {
        CompanionTheme.GOOGLE_LIGHT -> Color(0xFFEFF3FA).copy(alpha = 0.88f)
        CompanionTheme.GOOGLE_DARK -> Color(0xFF151D31).copy(alpha = 0.90f)
        CompanionTheme.NEON_COSMOS -> Color(0xFF13182D).copy(alpha = 0.90f)
    }
    val weaveBitmap = rememberAssetTextureImageBitmap("textures/thermoptic_weave.jpg")

    Box(modifier = modifier.background(rightPanelBase)) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            if (weaveBitmap != null) {
                val tilePx = 118.dp.toPx().toInt().coerceAtLeast(48)
                val weaveAlpha = if (theme == CompanionTheme.GOOGLE_LIGHT) 0.055f else 0.048f
                var ty = 0
                while (ty < size.height.toInt()) {
                    var tx = 0
                    while (tx < size.width.toInt()) {
                        drawImage(
                            image = weaveBitmap,
                            dstOffset = IntOffset(tx, ty),
                            dstSize = IntSize(tilePx, tilePx),
                            alpha = weaveAlpha
                        )
                        tx += tilePx
                    }
                    ty += tilePx
                }
            }
        }
        content()
    }
}

/**
 * Zone 2 Seamless `#4 Satin Damascus Titanium` + Overhead Specular Rim Catchlight for Elevated Cards (Zero Borders).
 */
@Composable
fun SatinDamascusSurfaceOverlay(
    theme: CompanionTheme,
    modifier: Modifier = Modifier
) {
    val damascusBitmap = rememberAssetTextureImageBitmap("textures/satin_damascus.jpg")
    val isLight = theme == CompanionTheme.GOOGLE_LIGHT
    Canvas(modifier = modifier.fillMaxSize()) {
        if (damascusBitmap != null) {
            drawImage(
                image = damascusBitmap,
                dstSize = IntSize(size.width.toInt().coerceAtLeast(1), size.height.toInt().coerceAtLeast(1)),
                alpha = if (isLight) 0.075f else 0.055f
            )
        }
        // Top-edge optical specular catchlight (strictly drawn via Canvas gradient, zero borders)
        val topCatchlight = if (isLight) Color.White.copy(alpha = 0.88f) else Color.White.copy(alpha = 0.14f)
        drawLine(
            brush = Brush.horizontalGradient(
                colors = listOf(Color.Transparent, topCatchlight, Color.Transparent)
            ),
            start = Offset(size.width * 0.08f, 1.dp.toPx()),
            end = Offset(size.width * 0.92f, 1.dp.toPx()),
            strokeWidth = 1.2.dp.toPx(),
            cap = StrokeCap.Round
        )
    }
}

/**
 * Five Distinct Shell Store Casing & Pedestal DrawScope Canvas Renderers (Zero Borders Policy):
 * Specular rim catchlights, multi-tier ambient shadows, radial/linear gradients, and bespoke textures.
 */

fun DrawScope.drawSanctuaryAlcove(
    weaveBitmap: ImageBitmap?,
    auraColor: Color,
    isHighlighted: Boolean,
    cardStagePadColor: Color
) {
    // 1. Soft architectural alcove base
    drawRect(color = Color(0xFFE0E8F5).copy(alpha = 0.92f))

    // 2. Signature aura top wash
    drawRect(
        brush = Brush.radialGradient(
            colors = listOf(
                auraColor.copy(alpha = if (isHighlighted) 0.28f else 0.20f),
                Color.White.copy(alpha = 0.45f),
                Color.Transparent
            ),
            center = Offset(size.width * 0.5f, 0f),
            radius = size.width * 0.72f
        )
    )

    // 3. Zone 1 #1 Thermoptic Acoustic Twill Texture
    if (weaveBitmap != null) {
        val tilePx = 92.dp.toPx().toInt().coerceAtLeast(40)
        var tx = 0
        while (tx < size.width.toInt()) {
            drawImage(
                image = weaveBitmap,
                dstOffset = IntOffset(tx, 0),
                dstSize = IntSize(tilePx, size.height.toInt().coerceAtLeast(1)),
                alpha = 0.08f
            )
            tx += tilePx
        }
    }

    // 4. Radially masked 14.dp Diorama micro-dot gallery wall
    val step = 13.dp.toPx()
    val rDot = 0.9.dp.toPx()
    val cx = size.width * 0.5f
    val cy = size.height * 0.52f
    val rx = (size.width * 0.44f).coerceAtLeast(1f)
    val ry = (size.height * 0.44f).coerceAtLeast(1f)
    var dy = step * 0.7f
    while (dy < size.height - step * 0.5f) {
        var dx = step * 0.7f
        while (dx < size.width - step * 0.5f) {
            val nx = (dx - cx) / rx
            val ny = (dy - cy) / ry
            val d2 = nx * nx + ny * ny
            if (d2 < 1f) {
                drawCircle(
                    color = Color(0xFF0F172A).copy(alpha = 0.13f * (1f - d2)),
                    radius = rDot,
                    center = Offset(dx, dy)
                )
            }
            dx += step
        }
        dy += step
    }

    // 5. Recessed top inner shadow & bottom lip catchlight
    val topShadowH = 10.dp.toPx()
    drawRect(
        brush = Brush.verticalGradient(
            colors = listOf(Color(0xFF0F172A).copy(alpha = 0.09f), Color.Transparent),
            startY = 0f,
            endY = topShadowH
        ),
        size = Size(size.width, topShadowH)
    )
    drawLine(
        color = Color.White.copy(alpha = 0.92f),
        start = Offset(4.dp.toPx(), size.height - 1.dp.toPx()),
        end = Offset(size.width - 4.dp.toPx(), size.height - 1.dp.toPx()),
        strokeWidth = 1.5.dp.toPx()
    )

    // 6. Luminous gallery runway horizon bar
    val runwayY = size.height - 10.dp.toPx()
    drawLine(
        brush = Brush.horizontalGradient(
            colors = listOf(Color.Transparent, auraColor.copy(alpha = 0.58f), Color.Transparent),
            startX = size.width * 0.16f,
            endX = size.width * 0.84f
        ),
        start = Offset(size.width * 0.16f, runwayY),
        end = Offset(size.width * 0.84f, runwayY),
        strokeWidth = 1.5.dp.toPx(),
        cap = StrokeCap.Round
    )

    // 7. Grounded elliptical contact shadow
    val shadowW = 40.dp.toPx()
    val shadowH = 7.dp.toPx()
    drawOval(
        color = Color(0xFF0F172A).copy(alpha = 0.16f),
        topLeft = Offset((size.width - shadowW) * 0.5f, size.height - 13.dp.toPx()),
        size = Size(shadowW, shadowH)
    )
}

fun DrawScope.drawLiquidPearlBubbleBackground(
    auraColor: Color,
    isHighlighted: Boolean
) {
    val r = size.minDimension * 0.5f
    val center = Offset(size.width * 0.5f, size.height * 0.5f)

    // 1. Deep spherical blown-glass core + outer Fresnel refraction
    drawCircle(
        brush = Brush.radialGradient(
            0.0f to Color(0xFF0C1222).copy(alpha = 0.36f),
            0.76f to Color(0xFF141E38).copy(alpha = 0.76f),
            1.0f to Color(0xFFA5B4FC).copy(alpha = if (isHighlighted) 0.32f else 0.22f),
            center = center,
            radius = r
        ),
        radius = r,
        center = center
    )

    // 2. Signature character aura lower-right bounce caustic (70% 76%)
    drawCircle(
        brush = Brush.radialGradient(
            colors = listOf(
                auraColor.copy(alpha = if (isHighlighted) 0.46f else 0.36f),
                Color.Transparent
            ),
            center = Offset(size.width * 0.70f, size.height * 0.76f),
            radius = r * 0.95f
        ),
        radius = r,
        center = center
    )

    // 3. Upper-left optical crown glow (32% 24%)
    drawCircle(
        brush = Brush.radialGradient(
            colors = listOf(
                Color.White.copy(alpha = 0.28f),
                Color.White.copy(alpha = 0.05f),
                Color.Transparent
            ),
            center = Offset(size.width * 0.32f, size.height * 0.24f),
            radius = r * 0.72f
        ),
        radius = r,
        center = center
    )

    // 4. Grounded elliptical contact shadow inside sphere
    val shadowW = 34.dp.toPx()
    val shadowH = 7.dp.toPx()
    drawOval(
        color = Color.Black.copy(alpha = 0.44f),
        topLeft = Offset((size.width - shadowW) * 0.5f, size.height - 17.dp.toPx()),
        size = Size(shadowW, shadowH)
    )
}

fun DrawScope.drawLiquidPearlBubbleForeground(
    auraColor: Color
) {
    // 1. Tilted -28deg Optical Window Specular Crescent
    val crescentPivot = Offset(size.width * 0.30f, size.height * 0.19f)
    withTransform({
        rotate(degrees = -28f, pivot = crescentPivot)
    }) {
        val cw = 26.dp.toPx()
        val ch = 11.dp.toPx()
        drawOval(
            brush = Brush.verticalGradient(
                colors = listOf(Color.White.copy(alpha = 0.52f), Color.Transparent),
                startY = crescentPivot.y - ch * 0.5f,
                endY = crescentPivot.y + ch * 0.5f
            ),
            topLeft = Offset(crescentPivot.x - cw * 0.5f, crescentPivot.y - ch * 0.5f),
            size = Size(cw, ch)
        )
    }

    // 2. Lower-right Tilted -28deg Iridescent Rim Caustic
    val causticPivot = Offset(size.width * 0.72f, size.height * 0.82f)
    withTransform({
        rotate(degrees = -28f, pivot = causticPivot)
    }) {
        val rw = 20.dp.toPx()
        val rh = 7.dp.toPx()
        drawOval(
            brush = Brush.radialGradient(
                colors = listOf(auraColor.copy(alpha = 0.65f), Color.Transparent),
                center = causticPivot,
                radius = rw * 0.6f
            ),
            topLeft = Offset(causticPivot.x - rw * 0.5f, causticPivot.y - rh * 0.5f),
            size = Size(rw, rh)
        )
    }
}

fun DrawScope.drawAntigravDais(
    damascusBitmap: ImageBitmap?,
    auraColor: Color,
    pedestalTicks: Int,
    isHighlighted: Boolean
) {
    val cornerRadius = CornerRadius(16.dp.toPx(), 16.dp.toPx())

    // 1. Heavy Plinth Deck Gradient
    drawRoundRect(
        brush = Brush.verticalGradient(
            colors = listOf(
                Color(0xFF243048).copy(alpha = 0.88f),
                Color(0xFF101626).copy(alpha = 0.98f)
            )
        ),
        cornerRadius = cornerRadius
    )

    // 2. Zone 2 #4 Satin Damascus Titanium Texture Overlay
    if (damascusBitmap != null) {
        drawImage(
            image = damascusBitmap,
            dstSize = IntSize(size.width.toInt().coerceAtLeast(1), size.height.toInt().coerceAtLeast(1)),
            alpha = 0.08f
        )
    }

    // 3. Top Specular Razor Catchlight
    drawLine(
        brush = Brush.horizontalGradient(
            listOf(Color.Transparent, Color.White.copy(alpha = 0.48f), Color.Transparent)
        ),
        start = Offset(size.width * 0.08f, 1.dp.toPx()),
        end = Offset(size.width * 0.92f, 1.dp.toPx()),
        strokeWidth = 1.2.dp.toPx(),
        cap = StrokeCap.Round
    )

    // 4. Dual Flanking Hexagonal Acoustic Resonator Nodes
    val pulse = (sin(pedestalTicks * 0.08f) + 1f) * 0.5f
    val nodeRadius = 5.dp.toPx() * (0.88f + pulse * 0.24f)
    val resonatorCenters = listOf(
        Offset(size.width * 0.15f, size.height - 16.dp.toPx()),
        Offset(size.width * 0.85f, size.height - 16.dp.toPx())
    )

    for (center in resonatorCenters) {
        val hexPath = Path().apply {
            for (i in 0..5) {
                val angle = (i * 60f) * Math.PI.toFloat() / 180f
                val px = center.x + nodeRadius * cos(angle)
                val py = center.y + nodeRadius * sin(angle)
                if (i == 0) moveTo(px, py) else lineTo(px, py)
            }
            close()
        }
        drawPath(
            path = hexPath,
            color = auraColor.copy(alpha = 0.50f + pulse * 0.35f)
        )
    }

    // 5. Laser Chevron Runway Line
    drawLine(
        brush = Brush.horizontalGradient(
            listOf(Color.Transparent, auraColor.copy(alpha = if (isHighlighted) 0.85f else 0.65f), Color.Transparent)
        ),
        start = Offset(size.width * 0.20f, size.height - 16.dp.toPx()),
        end = Offset(size.width * 0.80f, size.height - 16.dp.toPx()),
        strokeWidth = 1.6.dp.toPx(),
        cap = StrokeCap.Round
    )

    // 6. Suspended Levitation Shadow Dish (Modulated with Bobbing Pulse)
    val shadowW = (38.dp.toPx() * (1f - pulse * 0.08f)).coerceAtLeast(10f)
    drawOval(
        color = Color.Black.copy(alpha = 0.38f + pulse * 0.08f),
        topLeft = Offset((size.width - shadowW) * 0.5f, size.height - 12.dp.toPx()),
        size = Size(shadowW, 5.5.dp.toPx())
    )
}

fun DrawScope.drawHexStasisChamber(
    auraColor: Color,
    pedestalTicks: Int,
    isHighlighted: Boolean
) {
    val cornerRadius = CornerRadius(20.dp.toPx(), 20.dp.toPx())

    // 1. Deep Cryogenic Vacuum Core
    drawRoundRect(
        brush = Brush.radialGradient(
            colors = listOf(
                Color(0xFF0F172A).copy(alpha = 0.50f),
                Color(0xFF050814).copy(alpha = 0.94f)
            ),
            center = Offset(size.width * 0.5f, size.height * 0.38f),
            radius = size.height * 0.70f
        ),
        cornerRadius = cornerRadius
    )

    // 2. Dual Magnetic Containment Pylons (Vertical Fluorescent Struts)
    val pylonBrush = Brush.verticalGradient(
        colors = listOf(Color.Transparent, auraColor.copy(alpha = 0.72f), Color.Transparent)
    )
    val pylonInset = 8.dp.toPx()
    drawLine(
        brush = pylonBrush,
        start = Offset(pylonInset, size.height * 0.16f),
        end = Offset(pylonInset, size.height * 0.84f),
        strokeWidth = 1.8.dp.toPx(),
        cap = StrokeCap.Round
    )
    drawLine(
        brush = pylonBrush,
        start = Offset(size.width - pylonInset, size.height * 0.16f),
        end = Offset(size.width - pylonInset, size.height * 0.84f),
        strokeWidth = 1.8.dp.toPx(),
        cap = StrokeCap.Round
    )

    // 3. Central Ion Stream Particle Motes (3 Ascending Quantum Sparkles)
    val tickPhase = (pedestalTicks % 60) / 60f
    for (i in 0..2) {
        val moteFraction = ((tickPhase + i * 0.33f) % 1f)
        val moteY = size.height * (0.80f - moteFraction * 0.55f)
        val moteAlpha = sin(moteFraction * Math.PI.toFloat())
        drawCircle(
            color = auraColor.copy(alpha = (moteAlpha * 0.85f).coerceIn(0f, 1f)),
            radius = 1.6.dp.toPx(),
            center = Offset(size.width * 0.5f, moteY)
        )
    }

    // 4. Grounded Magnetic Contact Shadow
    val shadowW = 36.dp.toPx()
    drawOval(
        color = Color.Black.copy(alpha = 0.46f),
        topLeft = Offset((size.width - shadowW) * 0.5f, size.height - 14.dp.toPx()),
        size = Size(shadowW, 6.dp.toPx())
    )

    // 5. Specular Crescent Rim Reflection
    drawOval(
        brush = Brush.verticalGradient(
            listOf(Color.White.copy(alpha = 0.56f), Color.Transparent)
        ),
        topLeft = Offset(12.dp.toPx(), 7.dp.toPx()),
        size = Size(26.dp.toPx(), 11.dp.toPx())
    )
}

fun DrawScope.drawCrystalPrism(
    auraColor: Color,
    pedestalTicks: Int,
    isHighlighted: Boolean
) {
    val cornerRadius = CornerRadius(16.dp.toPx(), 16.dp.toPx())

    // 1. Obsidian Volcanic Base
    drawRoundRect(
        brush = Brush.verticalGradient(
            colors = listOf(Color(0xFF10141E), Color(0xFF06080D))
        ),
        cornerRadius = cornerRadius
    )

    // 2. Upward Hologram Projection Cone
    val flicker = (sin(pedestalTicks * 0.12f) * 0.15f) + 0.65f
    val holoPath = Path().apply {
        moveTo(size.width * 0.32f, 0f)
        lineTo(size.width * 0.68f, 0f)
        lineTo(size.width * 0.84f, size.height - 15.dp.toPx())
        lineTo(size.width * 0.16f, size.height - 15.dp.toPx())
        close()
    }
    drawPath(
        path = holoPath,
        brush = Brush.verticalGradient(
            colors = listOf(
                Color.Transparent,
                auraColor.copy(alpha = 0.30f * flicker)
            )
        )
    )

    // 3. Etched Neon Circuit Channels Along Floor
    val circuitY = size.height - 15.dp.toPx()
    drawLine(
        brush = Brush.horizontalGradient(
            listOf(Color.Transparent, auraColor.copy(alpha = 0.82f), Color.Transparent)
        ),
        start = Offset(size.width * 0.16f, circuitY),
        end = Offset(size.width * 0.84f, circuitY),
        strokeWidth = 1.8.dp.toPx(),
        cap = StrokeCap.Round
    )

    // 4. Prismatic Specular Corner Facet Accents
    drawLine(
        brush = Brush.linearGradient(
            listOf(Color.White.copy(alpha = 0.40f), Color.Transparent),
            start = Offset(4.dp.toPx(), 4.dp.toPx()),
            end = Offset(24.dp.toPx(), 16.dp.toPx())
        ),
        start = Offset(4.dp.toPx(), 4.dp.toPx()),
        end = Offset(24.dp.toPx(), 16.dp.toPx()),
        strokeWidth = 1.2.dp.toPx()
    )

    // 5. Dense Grounded Obsidian Shadow Pad
    val shadowW = 42.dp.toPx()
    drawOval(
        color = Color.Black.copy(alpha = 0.52f),
        topLeft = Offset((size.width - shadowW) * 0.5f, size.height - 12.dp.toPx()),
        size = Size(shadowW, 6.dp.toPx())
    )
}

/**
 * Theme-Adaptive Shell Store Companion Casing (1:1 Parity with Desktop):
 * Supports 5 distinct casing variants + Theme-Adaptive mode.
 * Strictly adheres to the Zero Borders Policy (zero border modifier calls).
 */
@Composable
fun GhostShellAdaptiveShellCasing(
    shellId: String,
    theme: CompanionTheme,
    cardStagePadColor: Color,
    isHighlighted: Boolean,
    isLit: Boolean,
    pedestalTicks: Int,
    modifier: Modifier = Modifier,
    casingVariant: ShellCasingVariant = ShellCasingVariant.THEME_ADAPTIVE
) {
    val auraColor = rememberShellSignatureAuraColor(shellId = shellId, isLit = isLit)
    val weaveBitmap = rememberAssetTextureImageBitmap("textures/thermoptic_weave.jpg")
    val damascusBitmap = rememberAssetTextureImageBitmap("textures/satin_damascus.jpg")

    val concreteVariant = casingVariant.resolve(theme)

    when (concreteVariant) {
        ShellCasingVariant.SANCTUARY_ALCOVE -> {
            Box(
                modifier = modifier
                    .fillMaxWidth()
                    .height(88.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(cardStagePadColor),
                contentAlignment = Alignment.Center
            ) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    drawSanctuaryAlcove(
                        weaveBitmap = weaveBitmap,
                        auraColor = auraColor,
                        isHighlighted = isHighlighted,
                        cardStagePadColor = cardStagePadColor
                    )
                }
                AvatarSprite(
                    state = AvatarState.IDLE,
                    shellId = shellId,
                    animationFrame = if (isHighlighted) pedestalTicks else 0,
                    sizeScale = 0.49f,
                    customFrameIndex = if (isHighlighted) null else 1
                )
            }
        }

        ShellCasingVariant.LIQUID_PEARL_BUBBLE -> {
            Box(
                modifier = modifier
                    .size(86.dp)
                    .clip(CircleShape)
                    .background(cardStagePadColor),
                contentAlignment = Alignment.Center
            ) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    drawLiquidPearlBubbleBackground(
                        auraColor = auraColor,
                        isHighlighted = isHighlighted
                    )
                }
                AvatarSprite(
                    state = AvatarState.IDLE,
                    shellId = shellId,
                    animationFrame = if (isHighlighted) pedestalTicks else 0,
                    sizeScale = 0.48f,
                    customFrameIndex = if (isHighlighted) null else 1
                )
                Canvas(modifier = Modifier.fillMaxSize()) {
                    drawLiquidPearlBubbleForeground(auraColor = auraColor)
                }
            }
        }

        ShellCasingVariant.ANTIGRAV_DAIS -> {
            Box(
                modifier = modifier
                    .fillMaxWidth()
                    .height(88.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(cardStagePadColor),
                contentAlignment = Alignment.Center
            ) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    drawAntigravDais(
                        damascusBitmap = damascusBitmap,
                        auraColor = auraColor,
                        pedestalTicks = pedestalTicks,
                        isHighlighted = isHighlighted
                    )
                }
                AvatarSprite(
                    state = AvatarState.IDLE,
                    shellId = shellId,
                    animationFrame = if (isHighlighted) pedestalTicks else 0,
                    sizeScale = 0.49f,
                    customFrameIndex = if (isHighlighted) null else 1
                )
            }
        }

        ShellCasingVariant.HEX_STASIS_CHAMBER -> {
            Box(
                modifier = modifier
                    .fillMaxWidth()
                    .height(88.dp)
                    .clip(RoundedCornerShape(20.dp))
                    .background(cardStagePadColor),
                contentAlignment = Alignment.Center
            ) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    drawHexStasisChamber(
                        auraColor = auraColor,
                        pedestalTicks = pedestalTicks,
                        isHighlighted = isHighlighted
                    )
                }
                AvatarSprite(
                    state = AvatarState.IDLE,
                    shellId = shellId,
                    animationFrame = if (isHighlighted) pedestalTicks else 0,
                    sizeScale = 0.49f,
                    customFrameIndex = if (isHighlighted) null else 1
                )
            }
        }

        ShellCasingVariant.CRYSTAL_PRISM, ShellCasingVariant.HOLO_MATRIX_CRADLE -> {
            Box(
                modifier = modifier
                    .fillMaxWidth()
                    .height(88.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(cardStagePadColor),
                contentAlignment = Alignment.Center
            ) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    drawCrystalPrism(
                        auraColor = auraColor,
                        pedestalTicks = pedestalTicks,
                        isHighlighted = isHighlighted
                    )
                }
                AvatarSprite(
                    state = AvatarState.IDLE,
                    shellId = shellId,
                    animationFrame = if (isHighlighted) pedestalTicks else 0,
                    sizeScale = 0.49f,
                    customFrameIndex = if (isHighlighted) null else 1
                )
            }
        }

        ShellCasingVariant.THEME_ADAPTIVE -> {
            // Handled via concreteVariant resolution above
        }
    }
}

/**
 * Interface contract overload: GhostShellAdaptiveShellCasing(variant, auraColor, theme)
 * Directly satisfies PROJECT.md line 70.
 */
@Composable
fun GhostShellAdaptiveShellCasing(
    variant: ShellCasingVariant,
    auraColor: Color,
    theme: CompanionTheme,
    modifier: Modifier = Modifier,
    pedestalTicks: Int = 0,
    isHighlighted: Boolean = false,
    content: @Composable () -> Unit = {}
) {
    val concrete = variant.resolve(theme)
    val weaveBitmap = rememberAssetTextureImageBitmap("textures/thermoptic_weave.jpg")
    val damascusBitmap = rememberAssetTextureImageBitmap("textures/satin_damascus.jpg")
    val stagePadColor = if (theme == CompanionTheme.GOOGLE_LIGHT) Color(0xFFF1F5F9) else Color(0xFF0F172A)

    val shape = when (concrete) {
        ShellCasingVariant.LIQUID_PEARL_BUBBLE -> CircleShape
        ShellCasingVariant.HEX_STASIS_CHAMBER -> RoundedCornerShape(20.dp)
        else -> RoundedCornerShape(16.dp)
    }

    Box(
        modifier = modifier
            .clip(shape)
            .background(stagePadColor),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            when (concrete) {
                ShellCasingVariant.SANCTUARY_ALCOVE -> drawSanctuaryAlcove(weaveBitmap, auraColor, isHighlighted, stagePadColor)
                ShellCasingVariant.LIQUID_PEARL_BUBBLE -> drawLiquidPearlBubbleBackground(auraColor, isHighlighted)
                ShellCasingVariant.ANTIGRAV_DAIS -> drawAntigravDais(damascusBitmap, auraColor, pedestalTicks, isHighlighted)
                ShellCasingVariant.HEX_STASIS_CHAMBER -> drawHexStasisChamber(auraColor, pedestalTicks, isHighlighted)
                ShellCasingVariant.CRYSTAL_PRISM, ShellCasingVariant.HOLO_MATRIX_CRADLE -> drawCrystalPrism(auraColor, pedestalTicks, isHighlighted)
                ShellCasingVariant.THEME_ADAPTIVE -> {}
            }
        }
        content()
        if (concrete == ShellCasingVariant.LIQUID_PEARL_BUBBLE) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                drawLiquidPearlBubbleForeground(auraColor)
            }
        }
    }
}

fun getActiveCasingVariant(context: Context): ShellCasingVariant =
    CharacterCardPrefsStore.getCasingVariant(context)

fun setActiveCasingVariant(context: Context, variant: ShellCasingVariant) =
    CharacterCardPrefsStore.setCasingVariant(context, variant)

