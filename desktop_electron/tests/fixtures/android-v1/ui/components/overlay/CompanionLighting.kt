package com.example.ui.components.overlay

import com.example.ui.components.AvatarState
import com.example.ui.components.CharacterAssets

/**
 * Companion Living-Light model (Android).
 *
 * Mirrors `desktop_electron/renderer/js/lighting/companion_lighting.js` 1:1 — same tunables, same
 * falloff curve, same per-state aura levels — so a companion is lit identically on both platforms.
 * Pure Kotlin (no Compose / Android deps) so it is unit-testable on the JVM.
 *
 * Platform note: the Android overlay is its own system window, so (a) blend modes can't mix with
 * the app underneath (the pool/aura use plain low-alpha colour instead of `screen`), and (b) the
 * contact shadow is drawn at the feet and fades/shrinks with height rather than being projected
 * onto the floor below the window.
 */
object CompanionLighting {
    /** Feet sit at FLOOR_Y=236 of the 256px sprite canvas. */
    const val FOOT_LINE_RATIO = 236f / 256f
    /** Height (in sprite sizes) controlling the inverse falloff k = 1 / (1 + h / H0). */
    const val SHADOW_FALLOFF_SPRITES = 1.1f
    const val SHADOW_BASE_OPACITY = 0.4f
    const val SHADOW_MIN_OPACITY = 0.02f
    const val SHADOW_ASPECT = 0.2f
    const val POOL_WIDTH_MUL = 1.7f
    const val POOL_HEIGHT_MUL = 1.8f
    const val POOL_BASE_OPACITY = 0.5f

    /** Shadow ellipse width as a fraction of the sprite size, per footprint. */
    enum class Footprint(val ratio: Float) { DEFAULT(0.46f), SIT(0.54f), SLEEP(0.68f), CRAWL(0.6f) }

    /** Signature light: [auraRgb]/[accentRgb] are 0xRRGGBB; [motes] = ambient sparkle count. */
    data class LightProfile(val auraRgb: Int, val accentRgb: Int, val motes: Int)

    private val PROFILES: Map<String, LightProfile> = mapOf(
        "vesper" to LightProfile(auraRgb = 0xA78BFA, accentRgb = 0xFDE047, motes = 5),
        "ignis" to LightProfile(auraRgb = 0xF97316, accentRgb = 0xFDE047, motes = 5),
        "draco" to LightProfile(auraRgb = 0x34D399, accentRgb = 0xE2E8F0, motes = 5),
        "draco_24fps" to LightProfile(auraRgb = 0x34D399, accentRgb = 0xE2E8F0, motes = 6),
        "harry" to LightProfile(auraRgb = 0xEF4444, accentRgb = 0xFBBF24, motes = 5),
        "kaori" to LightProfile(auraRgb = 0xA78BFA, accentRgb = 0xFB923C, motes = 5),
        "korra" to LightProfile(auraRgb = 0x38BDF8, accentRgb = 0xFB923C, motes = 6),
        "knight" to LightProfile(auraRgb = 0x38BDF8, accentRgb = 0xFBBF24, motes = 5),
        "retro_knight" to LightProfile(auraRgb = 0x38BDF8, accentRgb = 0xFBBF24, motes = 5),
        "antigravity_ta_24fps" to LightProfile(auraRgb = 0xC084FC, accentRgb = 0xF472B6, motes = 6),
        "antigravity_ta_24fps_shimeji" to LightProfile(auraRgb = 0xC084FC, accentRgb = 0xF472B6, motes = 6),
        "luffy_24fps" to LightProfile(auraRgb = 0xEF4444, accentRgb = 0xFBBF24, motes = 6),
        "luffy_24fps_shimeji" to LightProfile(auraRgb = 0xEF4444, accentRgb = 0xFBBF24, motes = 6),
        "luffy_gear5_24fps" to LightProfile(auraRgb = 0xF8FAFC, accentRgb = 0xC084FC, motes = 7),
        "luffy_gear5_24fps_shimeji" to LightProfile(auraRgb = 0xF8FAFC, accentRgb = 0xC084FC, motes = 7),
        "rei_ayanami_24fps" to LightProfile(auraRgb = 0x7DD3FC, accentRgb = 0xF43F5E, motes = 6),
        "rei_ayanami_24fps_shimeji" to LightProfile(auraRgb = 0x7DD3FC, accentRgb = 0xF43F5E, motes = 6),
        "antigravity_witch_24fps" to LightProfile(auraRgb = 0xF97316, accentRgb = 0x818CF8, motes = 6),
        "antigravity_witch_24fps_shimeji" to LightProfile(auraRgb = 0xF97316, accentRgb = 0x818CF8, motes = 6),
        "raven_24fps" to LightProfile(auraRgb = 0xA855F7, accentRgb = 0xF43F5E, motes = 6),
        "raven_24fps_shimeji" to LightProfile(auraRgb = 0xA855F7, accentRgb = 0xF43F5E, motes = 6),
        "raven" to LightProfile(auraRgb = 0xA855F7, accentRgb = 0xF43F5E, motes = 6),
        "dc_raven" to LightProfile(auraRgb = 0xA855F7, accentRgb = 0xF43F5E, motes = 6),
        "rachel_roth" to LightProfile(auraRgb = 0xA855F7, accentRgb = 0xF43F5E, motes = 6),
        "kallen_24fps" to LightProfile(auraRgb = 0xEF4444, accentRgb = 0xFBBF24, motes = 6),
        "kallen_24fps_shimeji" to LightProfile(auraRgb = 0xEF4444, accentRgb = 0xFBBF24, motes = 6),
        "cc_24fps" to LightProfile(auraRgb = 0xA3E635, accentRgb = 0xF43F5E, motes = 6),
        "cc_24fps_shimeji" to LightProfile(auraRgb = 0xA3E635, accentRgb = 0xF43F5E, motes = 6),
        "zero_lelouch_24fps" to LightProfile(auraRgb = 0x9333EA, accentRgb = 0xE11D48, motes = 6),
        "zero_lelouch_24fps_shimeji" to LightProfile(auraRgb = 0x9333EA, accentRgb = 0xE11D48, motes = 6),
        "yor_forger_24fps" to LightProfile(auraRgb = 0xE11D48, accentRgb = 0xFBBF24, motes = 6),
        "yor_forger_24fps_shimeji" to LightProfile(auraRgb = 0xE11D48, accentRgb = 0xFBBF24, motes = 6),
        "yor_forger" to LightProfile(auraRgb = 0xE11D48, accentRgb = 0xFBBF24, motes = 6),
        "yor" to LightProfile(auraRgb = 0xE11D48, accentRgb = 0xFBBF24, motes = 6),
        "thorn_princess" to LightProfile(auraRgb = 0xE11D48, accentRgb = 0xFBBF24, motes = 6),
        "lucy_24fps" to LightProfile(auraRgb = 0xEC4899, accentRgb = 0xFACC15, motes = 6),
        "lucy_24fps_shimeji" to LightProfile(auraRgb = 0xEC4899, accentRgb = 0xFACC15, motes = 6),
        "lucy_lounge_12fps" to LightProfile(auraRgb = 0xF43F5E, accentRgb = 0xFACC15, motes = 6),
        "lucy_lounge_12fps_shimeji" to LightProfile(auraRgb = 0xF43F5E, accentRgb = 0xFACC15, motes = 6),
        "yoruichi_24fps" to LightProfile(auraRgb = 0x8B5CF6, accentRgb = 0xFBBF24, motes = 6),
        "yoruichi_24fps_shimeji" to LightProfile(auraRgb = 0x8B5CF6, accentRgb = 0xFBBF24, motes = 6),
        "yoruichi" to LightProfile(auraRgb = 0x8B5CF6, accentRgb = 0xFBBF24, motes = 6),
        "yoruichi_shihoin" to LightProfile(auraRgb = 0x8B5CF6, accentRgb = 0xFBBF24, motes = 6),
        "shihoin" to LightProfile(auraRgb = 0x8B5CF6, accentRgb = 0xFBBF24, motes = 6),
        "zero_two_plugsuit_12fps" to LightProfile(auraRgb = 0xE11D48, accentRgb = 0x38BDF8, motes = 6),
        "zero_two_plugsuit_12fps_shimeji" to LightProfile(auraRgb = 0xE11D48, accentRgb = 0x38BDF8, motes = 6),
        "zero_two_plugsuit" to LightProfile(auraRgb = 0xE11D48, accentRgb = 0x38BDF8, motes = 6),
        "zero_two_combat_suit" to LightProfile(auraRgb = 0xE11D48, accentRgb = 0x38BDF8, motes = 6),
        "zero_two_suit" to LightProfile(auraRgb = 0xE11D48, accentRgb = 0x38BDF8, motes = 6),
        "code_002" to LightProfile(auraRgb = 0xE11D48, accentRgb = 0x38BDF8, motes = 6),
        "002_plugsuit" to LightProfile(auraRgb = 0xE11D48, accentRgb = 0x38BDF8, motes = 6)
    )

    fun profileFor(assetDirectory: String?): LightProfile? =
        assetDirectory?.trim()?.lowercase()?.let { PROFILES[CharacterAssets.playbackId(it)] }

    data class ContactShadow(
        val visible: Boolean,
        val width: Float,
        val height: Float,
        val opacity: Float,
        val k: Float
    )

    fun footprintFor(state: AvatarState, isSnoozed: Boolean): Footprint = when {
        isSnoozed -> Footprint.SLEEP
        state == AvatarState.SITTING -> Footprint.SIT
        state == AvatarState.CEILING_WALK -> Footprint.CRAWL
        else -> Footprint.DEFAULT
    }

    /** Contact shadow geometry for a sprite [heightAboveFloorPx] above its floor rest position. */
    fun contactShadow(heightAboveFloorPx: Float, spriteSizePx: Float, footprint: Footprint): ContactShadow {
        val size = spriteSizePx.coerceAtLeast(1f)
        val h = heightAboveFloorPx.coerceAtLeast(0f)
        val k = 1f / (1f + h / (size * SHADOW_FALLOFF_SPRITES))
        val width = size * footprint.ratio * (0.6f + 0.4f * k)
        val opacity = SHADOW_BASE_OPACITY * k * k
        return ContactShadow(
            visible = opacity > SHADOW_MIN_OPACITY,
            width = width,
            height = (width * SHADOW_ASPECT).coerceAtLeast(2f),
            opacity = opacity,
            k = k
        )
    }

    /** Aura intensity multiplier by state (1 = resting glow). Matches desktop auraLevelForState. */
    fun auraLevel(state: AvatarState, isDragging: Boolean, isSnoozed: Boolean): Float = when {
        isDragging || state == AvatarState.DRAGGED -> 1.3f
        isSnoozed -> 0.45f
        state == AvatarState.SITTING -> 0.8f
        state == AvatarState.CHEERING -> 1.75f
        state == AvatarState.FALLING -> 1.25f
        else -> 1.0f
    }

    /** Light-pool opacity for profiled characters (shares the shadow's height falloff). */
    fun poolOpacity(shadow: ContactShadow, auraLevel: Float): Float =
        (POOL_BASE_OPACITY * shadow.k * shadow.k * auraLevel).coerceIn(0f, 0.85f)

    /** Breathing period (ms) of the aura: calm when asleep, quick when excited. */
    fun breathPeriodMs(state: AvatarState, isSnoozed: Boolean): Int = when {
        isSnoozed -> 7000
        state == AvatarState.CHEERING -> 1600
        else -> 4200
    }

    const val PREF_KEY_GLOBAL_LIGHTING = "companion_lighting_enabled"
    const val PREF_KEY_SHELL_OVERRIDES = "companion_shell_lighting_overrides"

    /** Parses persisted "shellId:true,otherId:false" per-shell overrides into a strongly typed map. */
    fun parseOverrides(raw: String?): Map<String, Boolean> {
        if (raw.isNullOrBlank()) return emptyMap()
        val out = LinkedHashMap<String, Boolean>()
        raw.split(',').forEach { entry ->
            val idx = entry.indexOf(':')
            if (idx > 0 && idx < entry.length - 1) {
                val key = entry.substring(0, idx).trim()
                val v = entry.substring(idx + 1).trim().lowercase()
                if (key.isNotEmpty() && (v == "true" || v == "false")) {
                    out[key] = (v == "true")
                }
            }
        }
        return out
    }

    /** Serializes per-shell lighting overrides cleanly for SharedPreferences storage. */
    fun serializeOverrides(overrides: Map<String, Boolean>): String =
        overrides.entries.joinToString(",") { "${it.key}:${it.value}" }

    /** Resolves effective lighting for a specific shell (per-shell override -> global default). */
    fun resolveShellLighting(
        shellId: String?,
        globalEnabled: Boolean,
        overrides: Map<String, Boolean>
    ): Boolean = if (!shellId.isNullOrBlank() && overrides.containsKey(shellId)) {
        overrides[shellId] == true
    } else {
        globalEnabled
    }

    /** Returns an updated copy of [overrides] setting [shellId] to [enabled]. */
    fun withShellOverride(
        overrides: Map<String, Boolean>,
        shellId: String,
        enabled: Boolean
    ): Map<String, Boolean> = LinkedHashMap(overrides).apply {
        if (shellId.isNotBlank()) put(shellId, enabled)
    }
}
