package com.example.tinyavatar

import android.content.Context
import android.util.Log
import com.example.ui.components.AvatarState
import com.example.ui.components.CharacterAssets
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlin.math.max
import kotlin.math.min

/**
 * Clean, single-purpose, highly modular Mascot Animation & Physics Pipeline.
 * Manages thread-safe ticking loops, locomotor locking, boundaries clamping,
 * and state transition logic with zero-jagger anchoring.
 */
class TinyAvatarAnimationPipeline(
    private val context: Context,
    private val scope: CoroutineScope,
    private val onUpdatePosition: (x: Int, y: Int) -> Unit = { _, _ -> }
) {
    companion object {
        private const val TAG = "AnimationPipeline"

        val TWENTY_FOUR_FPS_SHELL_IDS = setOf(
            "korra_shimeji", "korra", "draco_24fps_shimeji", "draco_24fps", "retro_knight", "knight_shimeji", "knight",
            "antigravity_ta_24fps_shimeji", "antigravity_ta_24fps",
            "luffy_24fps_shimeji", "luffy_24fps",
            "luffy_gear5_24fps_shimeji", "luffy_gear5_24fps", "gear5_luffy_24fps", "luffy_gear5",
            "rei_ayanami_24fps_shimeji", "rei_ayanami_24fps", "rei_ayanami", "rei",
            "antigravity_witch_24fps_shimeji", "antigravity_witch_24fps", "antigravity_witch", "android_witch", "ag_witch",
            "raven_24fps_shimeji", "raven_24fps", "raven", "dc_raven", "rachel_roth",
            "kallen_24fps_shimeji", "kallen_24fps", "kallen_kozuki", "kallen_stadtfeld", "kallen", "guren",
            "cc_24fps_shimeji", "cc_24fps", "c_c", "cc", "c.c.",
            "zero_lelouch_24fps_shimeji", "zero_lelouch_24fps", "zero_lelouch", "lelouch", "zero",
            "yor_forger_24fps_shimeji", "yor_forger_24fps", "yor_forger", "yor", "thorn_princess",
            "lucy_24fps_shimeji", "lucy_24fps", "lucy", "lucyna", "edgerunner_lucy", "cyberpunk_lucy",
            "lucy_lounge_12fps_shimeji", "lucy_lounge_12fps", "lucy_12fps_shimeji", "lucy_12fps", "lucy_lounge",
            "yoruichi_24fps_shimeji", "yoruichi_24fps", "yoruichi", "yoruichi_shihoin", "shihoin",
            "zero_two_plugsuit_12fps_shimeji", "zero_two_plugsuit_12fps", "zero_two_plugsuit", "zero_two_combat_suit", "zero_two_suit", "code_002", "002_plugsuit"
        )

        val LUFFY_GEAR5_SHARED_CUSTOM_ACTIONS = setOf(
            "gear_5_transform", "gomu_gomu_pistol", "gomu_gomu_gatling", "conquerors_haki",
            "straw_hat_tip", "drums_of_liberation", "bajrang_dawn_punch", "pirate_banquet_toast"
        )

        val REI_AYANAMI_CUSTOM_ACTIONS = setOf(
            "eva_entry_plug_boarding", "eva_unit00_launch", "at_field_barrier", "lance_of_longinus_throw",
            "lcl_synchro_calibration", "gendos_glasses_memory", "rei_warm_smile", "moonlight_zero_g_float"
        )

        val REI_SUSTAINED_EVANGELION_ACTIONS = setOf(
            "eva_entry_plug_boarding", "eva_unit00_launch", "lcl_synchro_calibration",
            "at_field_barrier", "lance_of_longinus_throw", "special", "meat_feast"
        )

        const val REI_SUSTAINED_ACTION_HOLD_MS = 7200L

        val ANTIGRAVITY_WITCH_CUSTOM_ACTIONS = setOf(
            "blow_hex_kiss", "teasing_beckon_sway", "hex_sigil_cast", "zero_g_hover_wand",
            "holo_cauldron_brew", "cyber_cat_familiar", "antigravity_snap_float", "flirty_hair_flip",
            "android_overheat_blush", "grand_arcana_ritual"
        )

        val ANTIGRAVITY_WITCH_SUSTAINED_ACTIONS = setOf(
            "hex_sigil_cast", "zero_g_hover_wand", "holo_cauldron_brew", "cyber_cat_familiar",
            "antigravity_snap_float", "grand_arcana_ritual", "special", "meat_feast"
        )

        const val ANTIGRAVITY_WITCH_SUSTAINED_ACTION_HOLD_MS = 7200L

        val RAVEN_CUSTOM_ACTIONS = setOf(
            "shadow_blown_kiss", "seductive_cape_tease", "come_hither_finger_curl", "over_shoulder_arch_wink",
            "floating_leg_cross_lounge", "azarath_soul_levitate", "dark_raven_familiar", "grimoire_tease_read",
            "shadow_ribbon_beckon", "trigon_empathetic_blush"
        )

        val RAVEN_SUSTAINED_ACTIONS = setOf(
            "floating_leg_cross_lounge", "azarath_soul_levitate", "dark_raven_familiar",
            "grimoire_tease_read", "shadow_ribbon_beckon", "special", "meat_feast"
        )

        const val RAVEN_SUSTAINED_ACTION_HOLD_MS = 7200L

        val CODE_GEASS_TRIO_ACTIONS = setOf(
            "trio_black_knights_command", "trio_ashford_pizza_party", "trio_geass_miracle_finale"
        )

        val KALLEN_GROUP_ACTIONS = setOf(
            "duo_kallen_zero_knight_oath", "duo_kallen_zero_tactical_sortie",
            "duo_kallen_cc_pizza_tussle", "duo_kallen_cc_crimson_witch_sortie"
        ) + CODE_GEASS_TRIO_ACTIONS

        val CC_GROUP_ACTIONS = setOf(
            "duo_cc_zero_geass_contract", "duo_cc_zero_pizza_banter",
            "duo_kallen_cc_pizza_tussle", "duo_kallen_cc_crimson_witch_sortie"
        ) + CODE_GEASS_TRIO_ACTIONS

        val ZERO_LELOUCH_GROUP_ACTIONS = setOf(
            "duo_kallen_zero_knight_oath", "duo_kallen_zero_tactical_sortie",
            "duo_cc_zero_geass_contract", "duo_cc_zero_pizza_banter"
        ) + CODE_GEASS_TRIO_ACTIONS

        val KALLEN_CUSTOM_ACTIONS = setOf(
            "guren_cockpit_boarding", "radiant_wave_surger", "guren_seiten_wings", "slash_harken_anchor",
            "black_knights_salute", "ashford_tsundere_blush", "knife_cqc_stance", "victory_peace_wink"
        ) + KALLEN_GROUP_ACTIONS

        val KALLEN_SUSTAINED_ACTIONS = setOf(
            "guren_cockpit_boarding", "radiant_wave_surger", "guren_seiten_wings",
            "slash_harken_anchor", "special", "meat_feast"
        ) + KALLEN_GROUP_ACTIONS

        val CC_CUSTOM_ACTIONS = setOf(
            "pizza_hut_feast_box", "cheese_kun_cuddle", "geass_contract_sigil", "zero_disguise_cape",
            "thought_elevator_float", "immortal_witch_tease", "akasha_sword_prayer", "empress_hair_sway"
        ) + CC_GROUP_ACTIONS

        val CC_SUSTAINED_ACTIONS = setOf(
            "pizza_hut_feast_box", "cheese_kun_cuddle", "geass_contract_sigil",
            "zero_disguise_cape", "thought_elevator_float", "special", "meat_feast"
        ) + CC_GROUP_ACTIONS

        val ZERO_LELOUCH_CUSTOM_ACTIONS = setOf(
            "geass_absolute_command", "zero_mask_reveal", "shinkiro_cockpit_command", "black_knights_miracle_cape",
            "checkmate_king_piece", "absolute_defense_shield", "theatrical_zero_laugh", "ashford_strategist_tea"
        ) + ZERO_LELOUCH_GROUP_ACTIONS

        val ZERO_LELOUCH_SUSTAINED_ACTIONS = setOf(
            "geass_absolute_command", "zero_mask_reveal", "shinkiro_cockpit_command",
            "black_knights_miracle_cape", "checkmate_king_piece", "special", "meat_feast"
        ) + ZERO_LELOUCH_GROUP_ACTIONS

        const val CODE_GEASS_SUSTAINED_ACTION_HOLD_MS = 7200L

        val YOR_FORGER_CUSTOM_ACTIONS = setOf(
            "velvet_blown_kiss", "come_hither_beckon", "crimson_skirt_tease", "golden_stiletto_twirl",
            "tipsy_wine_swirl", "halter_strap_tease", "sidelock_hair_twirl", "thigh_garter_adjust",
            "flustered_shy_blush", "thorn_princess_stiletto_dance"
        )

        val YOR_FORGER_SUSTAINED_ACTIONS = setOf(
            "crimson_skirt_tease", "golden_stiletto_twirl", "tipsy_wine_swirl",
            "thigh_garter_adjust", "thorn_princess_stiletto_dance", "special", "meat_feast"
        )

        const val YOR_FORGER_SUSTAINED_ACTION_HOLD_MS = 7200L

        val LUCY_CUSTOM_ACTIONS = setOf(
            "monowire_whip_slash", "quickhack_breach_protocol", "lunar_moon_gaze", "ice_bath_netrun",
            "arasaka_ice_shatter", "holo_smoke_exhale", "flirty_visor_wink", "sandevistan_ghost_blur",
            "moon_rover_holo", "edgerunner_lunar_finale"
        )

        val LUCY_SUSTAINED_ACTIONS = setOf(
            "monowire_whip_slash", "quickhack_breach_protocol", "lunar_moon_gaze", "ice_bath_netrun",
            "arasaka_ice_shatter", "sandevistan_ghost_blur", "moon_rover_holo", "edgerunner_lunar_finale",
            "special", "meat_feast"
        )

        const val LUCY_SUSTAINED_ACTION_HOLD_MS = 7200L

        val YORUICHI_CUSTOM_ACTIONS = setOf(
            "seductive_beckon_wink", "blown_thunder_kiss", "cat_stretch_arch", "ponytail_swish_charm",
            "black_cat_morph_tease", "shunko_raijin_aura", "raiju_senkei_thunder_cat",
            "shunpo_afterimage_tease", "sakura_sake_cup_tease", "shihoin_crest_ritual"
        )

        val YORUICHI_SUSTAINED_ACTIONS = setOf(
            "black_cat_morph_tease", "shunko_raijin_aura", "raiju_senkei_thunder_cat",
            "shunpo_afterimage_tease", "sakura_sake_cup_tease", "shihoin_crest_ritual",
            "special", "meat_feast"
        )

        const val YORUICHI_SUSTAINED_ACTION_HOLD_MS = 7200L

        val ZERO_TWO_PLUGSUIT_CUSTOM_ACTIONS = setOf(
            "darling_beckon_wink", "honey_lollipop_kiss", "pistil_cockpit_arch", "horn_tap_hair_sway",
            "jian_wings_embrace", "strelizia_stampede_awakening", "klaxosaur_horn_overdrive",
            "strelizia_thruster_glide", "honey_jar_drizzle_tease", "xx_storybook_oath"
        )

        val ZERO_TWO_PLUGSUIT_SUSTAINED_ACTIONS = setOf(
            "jian_wings_embrace", "strelizia_stampede_awakening", "klaxosaur_horn_overdrive",
            "strelizia_thruster_glide", "honey_jar_drizzle_tease", "xx_storybook_oath",
            "special", "meat_feast"
        )

        const val ZERO_TWO_PLUGSUIT_SUSTAINED_ACTION_HOLD_MS = 7200L

        val TWENTY_FOUR_FRAME_CUSTOM_ACTIONS = setOf(
            "four_elements", "water_vortex", "fire_daggers", "earth_boulder_toss",
            "air_scooter", "sea_prune_noodles", "spirit_portal", "raava_avatar_spiral",
            "protego_shield", "lumos_maxima", "wingardium_leviosa", "rictusempra_charm",
            "glacius_freeze", "incendio_dragonfire", "slytherin_tea_sip", "spellbook_study",
            "white_ferret_bounce", "silver_mirror_primp",
            "shield_guard", "halberd_thrust", "royal_salute", "campfire_rest",
            "zero_g_singularity", "overall_strap_tease", "blown_kiss_heart", "tsundere_hmph_pout",
            "chalkboard_pointer_tease", "desk_lean_beckon", "ponytail_tie_charm", "antigravity_leg_cross",
            "espresso_boba_sip", "secret_love_note", "halo_spin_overload", "cyber_collar_whisper",
            "a_plus_star_stamp"
        ) + LUFFY_GEAR5_SHARED_CUSTOM_ACTIONS + REI_AYANAMI_CUSTOM_ACTIONS + ANTIGRAVITY_WITCH_CUSTOM_ACTIONS + RAVEN_CUSTOM_ACTIONS + KALLEN_CUSTOM_ACTIONS + CC_CUSTOM_ACTIONS + ZERO_LELOUCH_CUSTOM_ACTIONS + YOR_FORGER_CUSTOM_ACTIONS + LUCY_CUSTOM_ACTIONS + YORUICHI_CUSTOM_ACTIONS + ZERO_TWO_PLUGSUIT_CUSTOM_ACTIONS

        val CUSTOM_SOLO_AND_COUPLE_ACTIONS = setOf(
            "pout_sneer", "potions_brew", "broom_flight", "origami_crane", "green_apple", "malfoy_badge",
            "serpensortia", "protego_shield", "lumos_maxima", "wingardium_leviosa", "rictusempra_charm",
            "glacius_freeze", "incendio_dragonfire", "slytherin_tea_sip", "spellbook_study",
            "white_ferret_bounce", "silver_mirror_primp",
            "expelliarmus", "golden_snitch", "expecto_patronum", "firebolt_flight", "hedwig_post", "marauders_map", "treacle_tart",
            "koi_spirit_summon", "paper_lantern", "kitsune_mask", "taiyaki_treat", "sensu_fan_dance", "koi_cloud_ride",
            "shamisen_riff", "ramen_slurp", "omikuji_fortune", "twin_koi_vortex",
            "hanabi_sparkler", "origami_koi_flock", "kitsune_fire_tails", "torii_ripple_leap",
            "four_elements", "water_vortex", "fire_daggers", "earth_boulder_toss",
            "air_scooter", "sea_prune_noodles", "spirit_portal", "raava_avatar_spiral",
            "shield_guard", "halberd_thrust", "royal_salute", "campfire_rest",
            "zero_g_singularity", "overall_strap_tease", "blown_kiss_heart", "tsundere_hmph_pout",
            "chalkboard_pointer_tease", "desk_lean_beckon", "ponytail_tie_charm", "antigravity_leg_cross",
            "espresso_boba_sip", "secret_love_note", "halo_spin_overload", "cyber_collar_whisper",
            "a_plus_star_stamp",
            "couple_bump", "couple_flirt", "couple_scarf", "couple_ask_ball",
            "couple_dance", "couple_sit_together", "couple_cuddle", "couple_kiss"
        ) + LUFFY_GEAR5_SHARED_CUSTOM_ACTIONS + REI_AYANAMI_CUSTOM_ACTIONS + ANTIGRAVITY_WITCH_CUSTOM_ACTIONS + RAVEN_CUSTOM_ACTIONS + KALLEN_CUSTOM_ACTIONS + CC_CUSTOM_ACTIONS + ZERO_LELOUCH_CUSTOM_ACTIONS + YOR_FORGER_CUSTOM_ACTIONS + LUCY_CUSTOM_ACTIONS + YORUICHI_CUSTOM_ACTIONS + ZERO_TWO_PLUGSUIT_CUSTOM_ACTIONS

        fun isReiShell(shellId: String?): Boolean {
            val norm = shellId?.trim()?.lowercase() ?: return false
            return norm == "rei_ayanami_24fps_shimeji" || norm == "rei_ayanami_24fps" ||
                norm == "rei_ayanami" || norm == "rei"
        }

        fun isAntigravityWitchShell(shellId: String?): Boolean {
            val norm = CharacterAssets.playbackId(shellId?.trim()?.lowercase() ?: return false)
            return norm == "antigravity_witch_24fps_shimeji" || norm == "antigravity_witch_24fps" ||
                norm == "antigravity_witch" || norm == "android_witch" || norm == "ag_witch"
        }

        fun isRavenShell(shellId: String?): Boolean {
            val norm = shellId?.trim()?.lowercase() ?: return false
            return norm == "raven_24fps_shimeji" || norm == "raven_24fps" ||
                norm == "raven" || norm == "dc_raven" || norm == "rachel_roth"
        }

        fun isKallenShell(shellId: String?): Boolean {
            val norm = shellId?.trim()?.lowercase() ?: return false
            return norm == "kallen_24fps_shimeji" || norm == "kallen_24fps" ||
                norm == "kallen_kozuki" || norm == "kallen_stadtfeld" || norm == "kallen" || norm == "guren"
        }

        fun isCcShell(shellId: String?): Boolean {
            val norm = shellId?.trim()?.lowercase() ?: return false
            return norm == "cc_24fps_shimeji" || norm == "cc_24fps" ||
                norm == "c_c" || norm == "cc" || norm == "c.c."
        }

        fun isZeroLelouchShell(shellId: String?): Boolean {
            val norm = shellId?.trim()?.lowercase() ?: return false
            return norm == "zero_lelouch_24fps_shimeji" || norm == "zero_lelouch_24fps" ||
                norm == "zero_lelouch" || norm == "lelouch" || norm == "zero"
        }

        fun isYorForgerShell(shellId: String?): Boolean {
            val norm = shellId?.trim()?.lowercase() ?: return false
            return norm == "yor_forger_24fps_shimeji" || norm == "yor_forger_24fps" ||
                norm == "yor_forger" || norm == "yor" || norm == "thorn_princess"
        }

        fun isLucyShell(shellId: String?): Boolean {
            val norm = shellId?.trim()?.lowercase() ?: return false
            return norm == "lucy_24fps_shimeji" || norm == "lucy_24fps" ||
                norm == "lucy_lounge_12fps_shimeji" || norm == "lucy_lounge_12fps" ||
                norm == "lucy_12fps_shimeji" || norm == "lucy_12fps" || norm == "lucy_lounge" ||
                norm == "lucy" || norm == "lucyna" ||
                norm == "edgerunner_lucy" || norm == "cyberpunk_lucy"
        }

        fun isYoruichiShell(shellId: String?): Boolean {
            val norm = shellId?.trim()?.lowercase() ?: return false
            return norm == "yoruichi_24fps_shimeji" || norm == "yoruichi_24fps" ||
                norm == "yoruichi" || norm == "yoruichi_shihoin" || norm == "shihoin"
        }

        fun isZeroTwoPlugsuitShell(shellId: String?): Boolean {
            val norm = shellId?.trim()?.lowercase() ?: return false
            return norm == "zero_two_plugsuit_12fps_shimeji" || norm == "zero_two_plugsuit_12fps" ||
                norm == "zero_two_plugsuit" || norm == "zero_two_combat_suit" ||
                norm == "zero_two_suit" || norm == "code_002" || norm == "002_plugsuit"
        }

        fun isSustainedReiEvangelionAction(actionName: String?, shellId: String?): Boolean {
            val normAction = actionName?.trim()?.lowercase() ?: return false
            return isReiShell(shellId) && normAction in REI_SUSTAINED_EVANGELION_ACTIONS
        }

        fun isSustainedAntigravityWitchAction(actionName: String?, shellId: String?): Boolean {
            val normAction = actionName?.trim()?.lowercase() ?: return false
            return isAntigravityWitchShell(shellId) && normAction in ANTIGRAVITY_WITCH_SUSTAINED_ACTIONS
        }

        fun isSustainedRavenAction(actionName: String?, shellId: String?): Boolean {
            val normAction = actionName?.trim()?.lowercase() ?: return false
            return isRavenShell(shellId) && normAction in RAVEN_SUSTAINED_ACTIONS
        }

        fun isSustainedKallenAction(actionName: String?, shellId: String?): Boolean {
            val normAction = actionName?.trim()?.lowercase() ?: return false
            return isKallenShell(shellId) && normAction in KALLEN_SUSTAINED_ACTIONS
        }

        fun isSustainedCcAction(actionName: String?, shellId: String?): Boolean {
            val normAction = actionName?.trim()?.lowercase() ?: return false
            return isCcShell(shellId) && normAction in CC_SUSTAINED_ACTIONS
        }

        fun isSustainedZeroLelouchAction(actionName: String?, shellId: String?): Boolean {
            val normAction = actionName?.trim()?.lowercase() ?: return false
            return isZeroLelouchShell(shellId) && normAction in ZERO_LELOUCH_SUSTAINED_ACTIONS
        }

        fun isSustainedCodeGeassAction(actionName: String?, shellId: String?): Boolean {
            return isSustainedKallenAction(actionName, shellId) ||
                isSustainedCcAction(actionName, shellId) ||
                isSustainedZeroLelouchAction(actionName, shellId)
        }

        fun isSustainedYorForgerAction(actionName: String?, shellId: String?): Boolean {
            val normAction = actionName?.trim()?.lowercase() ?: return false
            return isYorForgerShell(shellId) && normAction in YOR_FORGER_SUSTAINED_ACTIONS
        }

        fun isSustainedLucyAction(actionName: String?, shellId: String?): Boolean {
            val normAction = actionName?.trim()?.lowercase() ?: return false
            return isLucyShell(shellId) && normAction in LUCY_SUSTAINED_ACTIONS
        }

        fun isSustainedYoruichiAction(actionName: String?, shellId: String?): Boolean {
            val normAction = actionName?.trim()?.lowercase() ?: return false
            return isYoruichiShell(shellId) && normAction in YORUICHI_SUSTAINED_ACTIONS
        }

        fun isSustainedZeroTwoPlugsuitAction(actionName: String?, shellId: String?): Boolean {
            val normAction = actionName?.trim()?.lowercase() ?: return false
            return isZeroTwoPlugsuitShell(shellId) && normAction in ZERO_TWO_PLUGSUIT_SUSTAINED_ACTIONS
        }

        fun isCustomSoloOrCoupleAction(actionName: String?): Boolean {
            val normAction = actionName?.trim()?.lowercase()
            if (normAction.isNullOrBlank()) return false
            return normAction.startsWith("couple_") ||
                normAction.startsWith("duo_") ||
                normAction.startsWith("trio_") ||
                normAction in CUSTOM_SOLO_AND_COUPLE_ACTIONS
        }

        fun is24FrameCustomPlayback(actionName: String?, shellId: String? = null): Boolean {
            if (
                !isCustomSoloOrCoupleAction(actionName) &&
                !isSustainedReiEvangelionAction(actionName, shellId) &&
                !isSustainedAntigravityWitchAction(actionName, shellId) &&
                !isSustainedRavenAction(actionName, shellId) &&
                !isSustainedCodeGeassAction(actionName, shellId) &&
                !isSustainedYorForgerAction(actionName, shellId) &&
                !isSustainedLucyAction(actionName, shellId) &&
                !isSustainedYoruichiAction(actionName, shellId) &&
                !isSustainedZeroTwoPlugsuitAction(actionName, shellId)
            ) return false
            val normAction = actionName?.trim()?.lowercase()
            val normShell = shellId?.trim()?.lowercase()?.let(CharacterAssets::playbackId)
            return normAction in TWENTY_FOUR_FRAME_CUSTOM_ACTIONS || normShell in TWENTY_FOUR_FPS_SHELL_IDS
        }

        fun resolveGear5TransformTarget(shellId: String?, toggleBack: Boolean = true): String? {
            val norm = shellId?.trim()?.lowercase() ?: return null
            return when (norm) {
                "luffy_24fps_shimeji", "luffy_24fps" -> "luffy_gear5_24fps_shimeji"
                "luffy_gear5_24fps_shimeji", "luffy_gear5_24fps", "gear5_luffy_24fps", "luffy_gear5" -> {
                    if (toggleBack) "luffy_24fps_shimeji" else "luffy_gear5_24fps_shimeji"
                }
                else -> null
            }
        }

        fun defaultCustomActionDurationMs(actionName: String?, shellId: String? = null): Long {
            val normAction = actionName?.trim()?.lowercase()
            if (normAction == "gear_5_transform" && resolveGear5TransformTarget(shellId) != null) {
                return 1200L
            }
            if (isSustainedReiEvangelionAction(normAction, shellId)) {
                return REI_SUSTAINED_ACTION_HOLD_MS
            }
            if (isSustainedAntigravityWitchAction(normAction, shellId)) {
                return ANTIGRAVITY_WITCH_SUSTAINED_ACTION_HOLD_MS
            }
            if (isSustainedRavenAction(normAction, shellId)) {
                return RAVEN_SUSTAINED_ACTION_HOLD_MS
            }
            if (isSustainedCodeGeassAction(normAction, shellId)) {
                return CODE_GEASS_SUSTAINED_ACTION_HOLD_MS
            }
            if (isSustainedYorForgerAction(normAction, shellId)) {
                return YOR_FORGER_SUSTAINED_ACTION_HOLD_MS
            }
            if (isSustainedLucyAction(normAction, shellId)) {
                return LUCY_SUSTAINED_ACTION_HOLD_MS
            }
            if (isSustainedYoruichiAction(normAction, shellId)) {
                return YORUICHI_SUSTAINED_ACTION_HOLD_MS
            }
            if (isSustainedZeroTwoPlugsuitAction(normAction, shellId)) {
                return ZERO_TWO_PLUGSUIT_SUSTAINED_ACTION_HOLD_MS
            }
            return if (is24FrameCustomPlayback(actionName, shellId)) 6000L else 5000L
        }

        fun defaultCustomActionDurationTicks(
            actionName: String?,
            shellId: String? = null,
            targetFps: Int = 60
        ): Int {
            val durationMs = defaultCustomActionDurationMs(actionName, shellId)
            val clampedFps = targetFps.coerceIn(15, 120)
            return kotlin.math.round((durationMs / 1000.0) * clampedFps).toInt()
        }
    }

    // 1. Strongly Typed Exposed State Flows
    val activeShellIdFlow = MutableStateFlow("")
    var onShellTransformed: ((String) -> Unit)? = null
    @Volatile private var _activeShellId: String = ""
    var activeShellId: String
        get() = _activeShellId
        set(value) {
            _activeShellId = value
            activeShellIdFlow.value = value
        }

    fun cancelPendingGear5Transform() {
        if (customActionName?.trim()?.lowercase() == "gear_5_transform") {
            customActionName = null
            customActionRemainingTicks = 0
            customActionTickAccumulator = 0
            customActionTicksManuallyOverridden = false
        }
    }

    private fun cancelActiveCustomActionHold() {
        if (!customActionName.isNullOrBlank() || customActionRemainingTicks > 0) {
            customActionName = null
            customActionRemainingTicks = 0
            customActionTickAccumulator = 0
            customActionTicksManuallyOverridden = false
        }
    }

    fun transformGear5(toggleBack: Boolean = true): String? {
        val prevShell = activeShellId
        val nextShell = resolveGear5TransformTarget(prevShell, toggleBack = toggleBack) ?: return null
        if (nextShell != prevShell) {
            activeShellId = nextShell
            onShellTransformed?.invoke(nextShell)
            val freq = CognitiveChatFrequency.fromKey(muteLevelFlow.value)
            if (freq != CognitiveChatFrequency.MUTED && !doNotDisturbFlow.value) {
                val isAwakened = nextShell.contains("gear5")
                bubbleSpeechTextFlow.value = if (isAwakened) {
                    "☀️🥁 GEAR 5 AWAKENED! AHAHAHA! Drums of Liberation at full 24fps! ☁️⚡"
                } else {
                    "👒✨ Shishishi! Back in classic Straw Hat form — let's find some meat! 🍖"
                }
                showBubbleFlow.value = true
            }
        }
        return nextShell
    }
    val avatarStateFlow = MutableStateFlow(AvatarState.IDLE)
    var avatarState: AvatarState
        get() = avatarStateFlow.value
        set(value) { avatarStateFlow.value = value }

    val customActionNameFlow = MutableStateFlow<String?>(null)
    var customActionName: String?
        get() = customActionNameFlow.value
        set(value) { customActionNameFlow.value = value }

    @Volatile var customActionRemainingTicks = 0
    @Volatile var customActionTickAccumulator = 0
    @Volatile private var customActionTicksManuallyOverridden = false
    @Volatile private var lastCustomActionTickFps = 60

    private fun rescaleActiveCustomActionForFps(newFpsRaw: Int) {
        val clampedNew = newFpsRaw.coerceIn(15, 120)
        val prevFps = lastCustomActionTickFps.coerceIn(15, 120)
        if (clampedNew != prevFps &&
            customActionRemainingTicks > 0 &&
            !customActionName.isNullOrBlank() &&
            !customActionTicksManuallyOverridden
        ) {
            customActionRemainingTicks = max(
                1,
                kotlin.math.round(customActionRemainingTicks.toDouble() * clampedNew / prevFps).toInt()
            )
            customActionTickAccumulator = kotlin.math.round(
                customActionTickAccumulator.toDouble() * clampedNew / prevFps
            ).toInt()
        }
        lastCustomActionTickFps = clampedNew
    }

    val walkFrameFlow = MutableStateFlow(0)
    var walkFrame: Int
        get() = walkFrameFlow.value
        set(value) { walkFrameFlow.value = value }

    val walkingDirectionFlow = MutableStateFlow(1)
    var walkingDirection: Int
        get() = walkingDirectionFlow.value
        set(value) { walkingDirectionFlow.value = value }

    val isDraggingFlow = MutableStateFlow(false)
    var isDragging: Boolean
        get() = isDraggingFlow.value
        set(value) { if (value) cancelActiveCustomActionHold(); isDraggingFlow.value = value }

    val isSnoozedFlow = MutableStateFlow(false)
    var isSnoozed: Boolean
        get() = isSnoozedFlow.value
        set(value) { if (value) cancelActiveCustomActionHold(); isSnoozedFlow.value = value }

    val isDockedFlow = MutableStateFlow(false)
    var isDocked: Boolean
        get() = isDockedFlow.value
        set(value) { isDockedFlow.value = value }

    val fpsFlow = MutableStateFlow(60)
    var fps: Int
        get() = fpsFlow.value
        set(value) {
            setTargetFps(value)
        }

    val performanceModeFlow = MutableStateFlow(PerformanceMode.BALANCED)
    var performanceMode: PerformanceMode
        get() = performanceModeFlow.value
        set(value) {
            performanceModeFlow.value = value
            rescaleActiveCustomActionForFps(value.targetFps)
            fpsFlow.value = value.targetFps
        }

    val hardwareBoostFlow = MutableStateFlow(true)
    var hardwareBoost: Boolean
        get() = hardwareBoostFlow.value
        set(value) { hardwareBoostFlow.value = value }

    fun setTargetFps(target: Int) {
        val clamped = target.coerceIn(15, 120)
        rescaleActiveCustomActionForFps(clamped)
        fpsFlow.value = clamped
        performanceModeFlow.value = PerformanceMode.fromFps(clamped)
    }

    val isShellTelemetryEnabledFlow = MutableStateFlow(false)
    var isShellTelemetryEnabled: Boolean
        get() = isShellTelemetryEnabledFlow.value
        set(value) { isShellTelemetryEnabledFlow.value = value }

    val isChillAutoModeFlow = MutableStateFlow(false)
    var isChillAutoMode: Boolean
        get() = isChillAutoModeFlow.value
        set(value) { isChillAutoModeFlow.value = value }

    val sizeScaleFlow = MutableStateFlow(com.ghostnshell.mobile.ShellSizing.DEFAULT)
    var sizeScale: Float
        get() = sizeScaleFlow.value
        set(value) { sizeScaleFlow.value = value }

    val bubbleSpeechTextFlow = MutableStateFlow("")
    val showBubbleFlow = MutableStateFlow(false)
    var hasShownInitialGreeting = false
    val isBubbleCollapsedFlow = MutableStateFlow(false)
    val muteLevelFlow = MutableStateFlow("TALK_OFTEN")
    val doNotDisturbFlow = MutableStateFlow(false)
    var doNotDisturb: Boolean
        get() = doNotDisturbFlow.value
        set(value) { doNotDisturbFlow.value = value }
    val bubbleStyleFlow = MutableStateFlow("COMPACT_BADGE")
    val showMenuFlow = MutableStateFlow(false)
    val showTrayFlow = MutableStateFlow(false)
    val trayModeFlow = MutableStateFlow("")
    val activeSubmenuFlow = MutableStateFlow("")
    val isMascotHoveredFlow = MutableStateFlow(false)
    val isPointerHoveringShellFlow = MutableStateFlow(false)
    val isMascotTouchDownFlow = MutableStateFlow(false)

    private fun isLocomotionCustomAction(name: String?): Boolean {
        val norm = name?.trim()?.lowercase() ?: return false
        return norm.contains("walk") || norm.contains("run") || norm.contains("dash") ||
            norm.contains("chase") || norm.contains("forag") || norm.contains("patrol") ||
            norm.contains("creep") || norm.contains("crawl")
    }

    /**
     * Immediately stops horizontal locomotion, sprint/foraging, jumps, and queued behaviors
     * when the user hovers over, presses, or taps the companion shell.
     */
    fun haltLocomotionForUserAttention() {
        if (isSnoozedFlow.value || isDraggingFlow.value) return
        throwVelocityX = 0f
        throwVelocityY = 0f
        isJumping = false
        jumpVelocityY = 0f
        isNavigatingToWallToClimb = false
        behaviorQueue.clear()
        behaviorQueueFlow.value = emptyList()
        if (isLocomotionCustomAction(customActionName)) {
            cancelActiveCustomActionHold()
        }
        val actLower = activeActionName.lowercase()
        val isMovingState = avatarState == AvatarState.WALKING ||
            avatarState == AvatarState.CLIMBING_WALL ||
            avatarState == AvatarState.CEILING_WALK ||
            actLower.contains("walk") || actLower.contains("run") ||
            actLower.contains("dash") || actLower.contains("chase") ||
            actLower.contains("creep") || actLower.contains("crawl")
        if (isMovingState && avatarState != AvatarState.FALLING) {
            avatarState = AvatarState.IDLE
            activeBehaviorName = "StandUp"
            activeActionName = "Stand"
            resetAnimationTickCounters()
        }
    }
    var onAutonomousThought: ((String) -> Unit)? = null
    var externalSpeechTtlManaged: Boolean = false

    // Dynamic Physics & Animation Visual State Flows (Squash, Stretch, Banking, Bobbing)
    val mascotScaleXFlow = MutableStateFlow(1.0f)
    val mascotScaleYFlow = MutableStateFlow(1.0f)
    val mascotRotationDegreesFlow = MutableStateFlow(0.0f)
    val mascotGaitBobYFlow = MutableStateFlow(0.0f)

    // 2. High-Frequency Physics Coordinate Tracking
    @Volatile var currentX = 200
    @Volatile var currentY = 1000
    @Volatile var targetY = 1800 // dynamic floor

    // High-precision sub-pixel floating point coordinates
    @Volatile var floatX = 200f
    @Volatile var floatY = 1000f
    private var lastDispatchedX = -9999
    private var lastDispatchedY = -9999
    private var lastNanoTime = 0L

    // Spring physics simulation for Squash & Stretch
    private var squashX = 1.0f
    private var squashY = 1.0f
    private var squashVelX = 0f
    private var squashVelY = 0f
    private var flightTiltDegrees = 0f
    private var walkCyclePhase = 0f
    private var idleBreathePhase = 0f

    fun syncCoordinates(x: Int, y: Int) {
        currentX = x
        currentY = y
        floatX = x.toFloat()
        floatY = y.toFloat()
        lastDispatchedX = x
        lastDispatchedY = y
    }

    private fun dispatchPositionIfChanged(newX: Int, newY: Int) {
        if (newX != lastDispatchedX || newY != lastDispatchedY) {
            lastDispatchedX = newX
            lastDispatchedY = newY
            onUpdatePosition(newX, newY)
        }
    }

    // Screen and container boundary dimensions
    @Volatile var screenWidth = 1080
    @Volatile var screenHeight = 2400
    @Volatile var overlayWidth = 800
    @Volatile var overlayHeight = 900

    @Volatile var leftWallX = 0
    @Volatile var rightWallX = 1000
    @Volatile var ceilingY = 0

    // 3. Behavioral Pipeline Private Tick Counters
    @Volatile var activeBehaviorName = "FallFromWall"
    @Volatile private var _activeActionName = "Falling"
    var activeActionName: String
        get() = _activeActionName
        set(value) {
            _activeActionName = value
            if (
                isCustomSoloOrCoupleAction(value) ||
                isSustainedReiEvangelionAction(value, activeShellId) ||
                isSustainedAntigravityWitchAction(value, activeShellId) ||
                isSustainedRavenAction(value, activeShellId) ||
                isSustainedCodeGeassAction(value, activeShellId) ||
                isSustainedYorForgerAction(value, activeShellId) ||
                isSustainedLucyAction(value, activeShellId) ||
                isSustainedYoruichiAction(value, activeShellId)
            ) {
                if (customActionName != value) {
                    customActionName = value
                    customActionTicksManuallyOverridden = false
                    lastCustomActionTickFps = fpsFlow.value.coerceIn(15, 120)
                    customActionRemainingTicks = defaultCustomActionDurationTicks(value, activeShellId, fpsFlow.value)
                    customActionTickAccumulator = 0
                }
            }
        }
    @Volatile var tickCounter = 0
    @Volatile var snoozeTickCounter = 0
    @Volatile var dragTickCounter = 0
    @Volatile var fallVelocityY = 0f
    @Volatile var throwVelocityX = 0f
    @Volatile var throwVelocityY = 0f
    @Volatile var isJumping = false
    @Volatile var jumpVelocityY = 0f
    @Volatile var isNavigatingToWallToClimb = false

    // 3.1. Reactive State Queue & Action Chaining
    val behaviorQueue = java.util.concurrent.ConcurrentLinkedQueue<String>()
    val behaviorQueueFlow = MutableStateFlow<List<String>>(emptyList())

    fun enqueueBehavior(behaviorName: String) {
        if (TinyAvatarBehaviorEngine.behaviors.containsKey(behaviorName)) {
            behaviorQueue.add(behaviorName)
            behaviorQueueFlow.value = behaviorQueue.toList()
            Log.i(TAG, "[QUEUE] Enqueued behavior: $behaviorName. Queue size: ${behaviorQueue.size}")
        } else {
            Log.w(TAG, "[QUEUE] Invalid behavior name: $behaviorName")
        }
    }

    fun enqueueBehaviorChain(chain: List<String>) {
        var added = false
        for (b in chain) {
            if (TinyAvatarBehaviorEngine.behaviors.containsKey(b)) {
                behaviorQueue.add(b)
                added = true
            }
        }
        if (added) {
            behaviorQueueFlow.value = behaviorQueue.toList()
            Log.i(TAG, "[QUEUE] Enqueued chain: $chain. Queue size: ${behaviorQueue.size}")
        }
    }

    fun clearBehaviorQueue() {
        behaviorQueue.clear()
        behaviorQueueFlow.value = emptyList()
        Log.i(TAG, "[QUEUE] Cleared queue.")
    }

    @Volatile var snoozeActiveAction = "SitAndLookAtMouse"
    @Volatile var snoozeTicksRemaining = 120
    @Volatile var speechTicksRemaining = 75
    @Volatile var ticksSinceLastSpeech = 0

    // Caching layer for high frequency physics loops (O(1) lookups)
    private var cachedActionDef: TinyAvatarAction? = null
    private var cachedActionName: String? = null
    private var cachedBehaviorDef: TinyAvatarBehavior? = null
    private var cachedBehaviorName: String? = null
    private var cachedAvatarState: AvatarState? = null
    private var cachedStateActionName: String? = null

    private var previousState = AvatarState.IDLE
    private var physicsJob: Job? = null

    private val chillQuotes = listOf(
        "🌸 Take a gentle, deep breath, master. You're doing great!",
        "💧 Friendly reminder: Take a sip of water now!",
        "🌿 Rest your eyes for a moment, master. Look at something far away.",
        "✨ Resting quietly here, keeping your screen safe and cozy.",
        "💤 Shh... it's a perfect time for a mini-stretch break. Roll those shoulders!",
        "🍵 How about a warm cup of herbal tea to ease the mind?",
        "🍀 No rush, master. One step at a time, you've got this!",
        "🧸 Sitting here peacefully. Sending you calm energy!",
        "🍊 Breathe in... breathe out... let's release any tension.",
        "🎵 Ambient vibes are high. Let's keep our flow light and easy today.",
        "🛡️ Your digital guardian is on duty! Relax and work at your own pace."
    )

    init {
        // Compute initial coordinates starting in middle of screen horizontally, 1/3 down vertically
        val density = runCatching { context.resources?.displayMetrics?.density }.getOrNull()?.takeIf { it > 0f } ?: 1f
        val mascotSize = (60 * density).toInt()
        currentX = screenWidth / 2 - mascotSize / 2
        currentY = screenHeight / 3
        floatX = currentX.toFloat()
        floatY = currentY.toFloat()
        lastDispatchedX = currentX
        lastDispatchedY = currentY
        Log.i(TAG, "[INIT] Animation Pipeline created. Initial Position: ($currentX, $currentY)")
    }

    private fun isHighMotionState(): Boolean {
        return isDragging || 
               activeActionName == "Falling" || 
               activeActionName == "Bouncing" || 
               activeActionName == "Jumping" || 
               avatarState == AvatarState.FALLING ||
               avatarState == AvatarState.DRAGGED ||
               throwVelocityX != 0f || throwVelocityY != 0f
    }

    fun triggerImpactImpulse(impactSpeedX: Float, impactSpeedY: Float) {
        if (kotlin.math.abs(impactSpeedY) > 1.5f) {
            val impulse = (kotlin.math.abs(impactSpeedY) * 0.045f).coerceAtMost(4.5f)
            squashVelY -= impulse // squash vertically on floor impact
            squashVelX += impulse * 0.65f // expand horizontally
        }
        if (kotlin.math.abs(impactSpeedX) > 1.5f) {
            val impulse = (kotlin.math.abs(impactSpeedX) * 0.040f).coerceAtMost(3.5f)
            squashVelX -= impulse // squash horizontally on wall hit
            squashVelY += impulse * 0.65f // expand vertically
        }
    }

    private fun updatePhysicsSprings(dt: Float) {
        // Target scales depending on character physical dynamics
        val (targetX, targetY) = when {
            isDragging -> Pair(0.93f, 1.08f) // Picked up / suspended stretch
            activeActionName == "Falling" || avatarState == AvatarState.FALLING -> {
                // Directional stretch proportional to vertical falling velocity
                val totalSpeed = kotlin.math.abs(throwVelocityY + fallVelocityY)
                val vertStretch = (1.0f + totalSpeed * 0.007f).coerceIn(0.95f, 1.25f)
                val horizSquash = (1.0f / kotlin.math.sqrt(vertStretch)).coerceIn(0.80f, 1.05f)
                Pair(horizSquash, vertStretch)
            }
            isSnoozed -> {
                // Peaceful rhythmic breathing cycle
                idleBreathePhase += dt * 2.2f
                val breath = 1.0f + kotlin.math.sin(idleBreathePhase) * 0.022f
                Pair(breath, 1.0f / breath)
            }
            activeActionName == "Cheer" || avatarState == AvatarState.CHEERING -> {
                Pair(1.06f, 1.10f)
            }
            else -> Pair(1.0f, 1.0f)
        }

        // Spring stiffness and damping coefficient
        val k = 170f
        val c = 14f

        val forceX = -k * (squashX - targetX) - c * squashVelX
        val forceY = -k * (squashY - targetY) - c * squashVelY

        squashVelX += forceX * dt
        squashX = (squashX + squashVelX * dt).coerceIn(0.70f, 1.35f)

        squashVelY += forceY * dt
        squashY = (squashY + squashVelY * dt).coerceIn(0.70f, 1.35f)

        mascotScaleXFlow.value = squashX
        mascotScaleYFlow.value = squashY

        // Aerodynamic flight banking & walking waddle tilt
        val targetTilt = when {
            isDragging -> 0f
            throwVelocityX != 0f || throwVelocityY != 0f -> {
                (throwVelocityX * 1.8f).coerceIn(-28f, 28f)
            }
            avatarState == AvatarState.WALKING -> {
                walkCyclePhase += dt * 9.5f
                kotlin.math.sin(walkCyclePhase) * 2.8f
            }
            else -> 0f
        }
        val tiltSmoothing = (1f - kotlin.math.exp(-15f * dt))
        flightTiltDegrees += (targetTilt - flightTiltDegrees) * tiltSmoothing
        mascotRotationDegreesFlow.value = flightTiltDegrees

        // Dynamic walking gait bob
        val gaitBob = if (avatarState == AvatarState.WALKING) {
            kotlin.math.abs(kotlin.math.sin(walkCyclePhase)) * 2.0f
        } else {
            0f
        }
        mascotGaitBobYFlow.value = gaitBob
    }

    /**
     * Start the ticking clock of our physics and animation engine loop.
     */
    fun start() {
        physicsJob?.cancel()
        physicsJob = scope.launch(Dispatchers.Main) {
            Log.i(TAG, "[START] Launching high-precision coroutine physics & animation tick loop.")
            lastNanoTime = System.nanoTime()
            while (isActive) {
                val baseFps = fpsFlow.value.coerceIn(15, 120)
                val currentFps = if (isHighMotionState() && hardwareBoostFlow.value) {
                    baseFps.coerceAtLeast(60).coerceAtMost(120)
                } else if (isSnoozed && performanceModeFlow.value == PerformanceMode.ECO) {
                    15 // Aggressive battery saver during idle snooze in Eco mode
                } else {
                    baseFps
                }

                val frameDelayMs = (1000L / currentFps).coerceAtLeast(1L)
                delay(frameDelayMs)

                val nowNano = System.nanoTime()
                val dt = if (lastNanoTime == 0L) {
                    (frameDelayMs / 1000f)
                } else {
                    ((nowNano - lastNanoTime) / 1_000_000_000.0).toFloat().coerceIn(0.003f, 0.070f)
                }
                lastNanoTime = nowNano

                try {
                    updatePhysicsSprings(dt)
                    tick(currentFps, dt)
                } catch (e: CancellationException) {
                    throw e
                } catch (e: Exception) {
                    Log.e(TAG, "[ERROR] Pipeline tick exception: ${e.message}", e)
                }
            }
        }
    }

    /**
     * Stop the pipeline ticking clock safely.
     */
    fun stop() {
        Log.i(TAG, "[STOP] Cancelling ticker clocks.")
        physicsJob?.cancel()
        physicsJob = null
    }

    /**
     * Resets the high-frequency thread-safe tick frames.
     */
    fun resetAnimationTickCounters() {
        tickCounter = 0
        snoozeTickCounter = 0
        dragTickCounter = 0
    }

    internal fun stepSingleTickForTest(currentFps: Int = 60, dt: Float = 0.016f) {
        tick(currentFps, dt)
    }

    /**
     * Evaluates a single clock-tick physics & behavioral frame update.
     */
    private fun tick(currentFps: Int, dt: Float = 0.016f) {
        rescaleActiveCustomActionForFps(currentFps)
        if ((activeActionName == "Falling" || avatarState == AvatarState.FALLING) && !isJumping) {
            showBubbleFlow.value = false
        }
        // 1. Snooze State Handler (Peaceful Deep Sleep — Sprawl floor pose)
        if (isSnoozed) { cancelActiveCustomActionHold()
            snoozeActiveAction = "Sprawl"
            activeActionName = "Sprawl"

            avatarState = AvatarState.IDLE
            val timeline = TinyAvatarActionCache.getActionTimeline(activeActionName)
            val frame = timeline[snoozeTickCounter % timeline.size]
            walkFrame = frame.imageIndex
            snoozeTickCounter++

            TinyAvatarLocationStream.updateLocation(
                x = currentX,
                y = currentY,
                screenWidth = screenWidth,
                screenHeight = screenHeight,
                overlayWidth = overlayWidth,
                overlayHeight = overlayHeight,
                isDragging = false,
                isSnoozed = true,
                isDocked = isDocked,
                walkingDirection = walkingDirection,
                activeActionName = activeActionName,
                activeBehaviorName = "Sleeping",
                avatarState = avatarState,
                physicsFps = currentFps
            )
            // Mascot is motionless while sleeping; avoid flooding WindowManager with redundant onUpdatePosition calls
            return
        }

        // 2. Dragged State Handler (User actively suspends character in spacetime)
        if (isDragging) { cancelActiveCustomActionHold()
            fallVelocityY = 0f
            avatarState = AvatarState.DRAGGED
            val timeline = TinyAvatarActionCache.getActionTimeline("Pinched")
            val frame = timeline[dragTickCounter % timeline.size]
            walkFrame = frame.imageIndex
            dragTickCounter++

            TinyAvatarLocationStream.updateLocation(
                x = currentX,
                y = currentY,
                screenWidth = screenWidth,
                screenHeight = screenHeight,
                overlayWidth = overlayWidth,
                overlayHeight = overlayHeight,
                isDragging = true,
                isSnoozed = false,
                isDocked = isDocked,
                walkingDirection = walkingDirection,
                activeActionName = "Pinched",
                activeBehaviorName = "Suspended in Space",
                avatarState = AvatarState.DRAGGED,
                physicsFps = currentFps
            )
            // DO NOT call onUpdatePosition here.
            // The pointer touch event handler in PointerEventPass.Main directly calls updateOverlayPosition
            // with 0 latency. Calling it again here on a timer loop floods the WindowManager and causes jitter.
            return
        }

        // 3. Menu / Hover / Touch Attentive Hold Handler (LOCOMOTOR LOCK - peaceful stationing with zero coordinate warping)
        val hasOpenInteractiveChrome = showMenuFlow.value || showTrayFlow.value || activeSubmenuFlow.value.isNotEmpty() || isDocked
        val hasAttentionHold = hasOpenInteractiveChrome || isMascotHoveredFlow.value || isPointerHoveringShellFlow.value || isMascotTouchDownFlow.value
        val isStationaryUiActive = hasAttentionHold && (
            customActionRemainingTicks <= 0 ||
            customActionName.isNullOrBlank() ||
            isLocomotionCustomAction(customActionName)
        )
        val canHoldNow = hasOpenInteractiveChrome || avatarState != AvatarState.FALLING || currentY >= targetY - 8
        if (isStationaryUiActive && canHoldNow) {
            if (isLocomotionCustomAction(customActionName)) {
                cancelActiveCustomActionHold()
            }
            fallVelocityY = 0f
            throwVelocityX = 0f
            throwVelocityY = 0f
            isJumping = false
            jumpVelocityY = 0f
            isNavigatingToWallToClimb = false
            if (avatarState != AvatarState.SITTING && avatarState != AvatarState.IDLE && avatarState != AvatarState.CHEERING) {
                if (hasOpenInteractiveChrome) {
                    avatarState = AvatarState.SITTING
                    activeBehaviorName = "SitDown"
                    activeActionName = "Sit"
                } else {
                    avatarState = AvatarState.IDLE
                    activeBehaviorName = "StandUp"
                    activeActionName = "Stand"
                }
                resetAnimationTickCounters()
            }

            val timeline = TinyAvatarActionCache.getActionTimeline(activeActionName)
            val frame = timeline[tickCounter % timeline.size]
            walkFrame = frame.imageIndex
            tickCounter++

            TinyAvatarLocationStream.updateLocation(
                x = currentX,
                y = currentY,
                screenWidth = screenWidth,
                screenHeight = screenHeight,
                overlayWidth = overlayWidth,
                overlayHeight = overlayHeight,
                isDragging = false,
                isSnoozed = false,
                isDocked = isDocked,
                walkingDirection = walkingDirection,
                activeActionName = activeActionName,
                activeBehaviorName = activeBehaviorName,
                avatarState = avatarState,
                physicsFps = currentFps
            )
            // Mascot is stationarily seated with menu open; avoid 60fps WindowManager layout pass flooding
            return
        }

        // 3.5. Throw / Projectile Kinematics (Classical Physics with Delta-Time)
        if (throwVelocityX != 0f || throwVelocityY != 0f) {
            val stepFactor = (dt * 60f).coerceIn(0.3f, 2.5f)
            floatX += throwVelocityX * stepFactor
            floatY += throwVelocityY * stepFactor
            currentX = floatX.toInt()
            currentY = floatY.toInt()

            // Apply gravity pulling down
            val density = context.resources.displayMetrics.density
            throwVelocityY += (80f * density * dt)

            // Apply horizontal air resistance/friction in mid-air
            val isOnFloorNow = currentY >= targetY
            if (!isOnFloorNow) {
                throwVelocityX *= (1f - 0.015f * stepFactor)
            }

            // Bounciness coefficient
            val bounciness = 0.62f

            // Wall collisions
            val safeLeftWallX = leftWallX.coerceAtMost(rightWallX)
            var hitWall = false
            if (currentX <= safeLeftWallX) {
                currentX = safeLeftWallX
                floatX = safeLeftWallX.toFloat()
                triggerImpactImpulse(throwVelocityX, 0f)
                throwVelocityX = -throwVelocityX * bounciness
                hitWall = true
            } else if (currentX >= rightWallX) {
                currentX = rightWallX
                floatX = rightWallX.toFloat()
                triggerImpactImpulse(throwVelocityX, 0f)
                throwVelocityX = -throwVelocityX * bounciness
                hitWall = true
            }

            if (hitWall && kotlin.math.abs(throwVelocityX) > 12f) {
                if ((1..100).random() <= 70) {
                    val bounceQuotes = listOf(
                        "Oof! High-speed bounce! 💫",
                        "Recalibrating vectors! 🪐",
                        "Gravity is wild today!",
                        "Defying walls! 🛡️"
                    )
                    saySomething(bounceQuotes.random())
                }
            }

            // Ceiling collision
            if (currentY <= ceilingY) {
                currentY = ceilingY
                floatY = ceilingY.toFloat()
                triggerImpactImpulse(0f, throwVelocityY)
                throwVelocityY = -throwVelocityY * bounciness
                if (kotlin.math.abs(throwVelocityY) > 10f && (1..100).random() <= 50) {
                    saySomething("Hit the ceiling! 🤸")
                }
            }

            // Floor collision & landing/settle state check
            if (currentY >= targetY) {
                currentY = targetY
                floatY = targetY.toFloat()
                triggerImpactImpulse(0f, throwVelocityY)
                if (kotlin.math.abs(throwVelocityY) > 14f) {
                    throwVelocityY = -throwVelocityY * bounciness
                    throwVelocityX *= 0.82f // floor impact friction reduction
                } else {
                    throwVelocityY = 0f
                    throwVelocityX *= 0.85f // slide friction on floor settling
                    
                    if (kotlin.math.abs(throwVelocityX) < 1.0f) {
                        throwVelocityX = 0f
                        
                        // Settle! Enqueue transition behaviors reactively
                        clearBehaviorQueue()
                        enqueueBehavior("StandUp")
                        activeBehaviorName = "StandUp"
                        activeActionName = "Stand"
                        avatarState = AvatarState.IDLE
                        resetAnimationTickCounters()
                        
                        if ((1..100).random() <= 75) {
                            val settleQuotes = listOf(
                                "Safe landing! 🪂",
                                "Whew, what a ride!",
                                "Perfect 10/10 slide settle!",
                                "Physical telemetry check: Complete! ✨"
                            )
                            saySomething(settleQuotes.random())
                        }
                    }
                }
            }

            // Force state to be falling/flying while moving
            if (throwVelocityX != 0f || throwVelocityY != 0f) {
                avatarState = AvatarState.FALLING
                activeActionName = if (kotlin.math.abs(throwVelocityX) > 15f) "Tripping" else "Falling"
                activeBehaviorName = "FallFromWall"
            }

            // Load the corresponding animation frame
            val timeline = TinyAvatarActionCache.getActionTimeline(activeActionName)
            val frame = timeline[tickCounter % timeline.size]
            walkFrame = frame.imageIndex
            tickCounter++

            TinyAvatarLocationStream.updateLocation(
                x = currentX,
                y = currentY,
                screenWidth = screenWidth,
                screenHeight = screenHeight,
                overlayWidth = overlayWidth,
                overlayHeight = overlayHeight,
                isDragging = false,
                isSnoozed = false,
                isDocked = isDocked,
                walkingDirection = if (throwVelocityX >= 0) 1 else -1,
                activeActionName = activeActionName,
                activeBehaviorName = activeBehaviorName,
                avatarState = avatarState,
                physicsFps = currentFps
            )
            dispatchPositionIfChanged(currentX, currentY)
            return
        }

        // 4. Reactive Dialogue Triggers on Auto State transitions
        if (avatarState != previousState) {
            previousState = avatarState
            val freq = CognitiveChatFrequency.fromKey(muteLevelFlow.value)
            val isUserInteracting = showMenuFlow.value || showTrayFlow.value || activeSubmenuFlow.value.isNotEmpty()
            if (avatarState != AvatarState.DRAGGED && !isChillAutoMode && !isUserInteracting && freq != CognitiveChatFrequency.MUTED && (1..100).random() <= 65) {
                if (!showBubbleFlow.value && activeSubmenuFlow.value != "TALK") {
                    val newSpeech = getQuoteForState(avatarState)
                    saySomething(newSpeech, isAutonomous = true)
                    ticksSinceLastSpeech = 0
                }
            }
        }

        // Decrement bubble durations (unless external millisecond word-count TTL ticker is active)
        if (!externalSpeechTtlManaged && speechTicksRemaining > 0) {
            speechTicksRemaining--
            if (speechTicksRemaining == 0) {
                showBubbleFlow.value = false
            }
        }

        // Autonomous dialogue periodic cycles
        ticksSinceLastSpeech++
        val freq = CognitiveChatFrequency.fromKey(muteLevelFlow.value)
        val isUserInteracting = showMenuFlow.value || showTrayFlow.value || activeSubmenuFlow.value.isNotEmpty()
        if (freq != CognitiveChatFrequency.MUTED && !isUserInteracting) {
            if (isChillAutoMode) {
                val chillThreshold = 600
                if (ticksSinceLastSpeech >= chillThreshold) {
                    ticksSinceLastSpeech = 0
                    if (!showBubbleFlow.value && !isDragging) {
                        saySomething(chillQuotes.random(), isAutonomous = true)
                    }
                }
            } else {
                val threshold = when (freq) {
                    CognitiveChatFrequency.ACTIVE -> 150
                    CognitiveChatFrequency.BALANCED -> 300
                    CognitiveChatFrequency.RELAXED -> 600
                    CognitiveChatFrequency.MUTED -> Int.MAX_VALUE
                }
                val probability = when (freq) {
                    CognitiveChatFrequency.ACTIVE -> 65
                    CognitiveChatFrequency.BALANCED -> 50
                    CognitiveChatFrequency.RELAXED -> 30
                    CognitiveChatFrequency.MUTED -> 0
                }

                if (ticksSinceLastSpeech >= threshold) {
                    ticksSinceLastSpeech = 0
                    if (!showBubbleFlow.value && !isDragging && (1..100).random() <= probability) {
                        val newSpeech = getQuoteForState(avatarState)
                        saySomething(newSpeech, isAutonomous = true)
                    }
                }
            }
        }

        // 5. Docked Mode Handler (Pinned to current coordinate coordinates)
        if (isDocked && (customActionRemainingTicks <= 0 || customActionName.isNullOrBlank())) {
            val onLeftWall = currentX <= leftWallX
            val onRightWall = currentX >= rightWallX
            val onCeiling = currentY <= ceilingY

            if (onLeftWall || onRightWall) {
                activeBehaviorName = "ClimbAlongWall"
                activeActionName = "ClimbWall"
            } else if (onCeiling) {
                activeBehaviorName = "ClimbAlongCeiling"
                activeActionName = "ClimbCeiling"
            } else {
                activeBehaviorName = "StandUp"
                activeActionName = "Stand"
            }

            avatarState = getActiveAvatarState()
            val timeline = TinyAvatarActionCache.getActionTimeline(activeActionName)
            val frame = timeline[tickCounter % timeline.size]
            walkFrame = frame.imageIndex
            tickCounter++

            TinyAvatarLocationStream.updateLocation(
                x = currentX,
                y = currentY,
                screenWidth = screenWidth,
                screenHeight = screenHeight,
                overlayWidth = overlayWidth,
                overlayHeight = overlayHeight,
                isDragging = false,
                isSnoozed = false,
                isDocked = true,
                walkingDirection = walkingDirection,
                activeActionName = activeActionName,
                activeBehaviorName = activeBehaviorName,
                avatarState = avatarState,
                physicsFps = currentFps
            )
            dispatchPositionIfChanged(currentX, currentY)
            return
        }

        // 6. Normal Locomotor/Wandering Grid Physics
        val isNearLeftWall = currentX <= leftWallX
        val isNearRightWall = currentX >= rightWallX
        val isOnFloor = currentY >= targetY
        val isOnCeiling = currentY <= ceilingY

        if (!isOnFloor && !isNearLeftWall && !isNearRightWall && !isOnCeiling &&
            activeActionName != "Falling" && activeActionName != "Bouncing" && activeActionName != "Jumping" && (customActionRemainingTicks <= 0 || customActionName.isNullOrBlank())) {
            // Trigger seamless gravity fall behavior
            activeBehaviorName = "FallFromWall"
            activeActionName = "Falling"
            tickCounter = 0
        }

        val timeline = TinyAvatarActionCache.getBehaviorTimeline(activeBehaviorName)
        val frame = timeline[tickCounter % timeline.size]

        val wasCustomActionTick = (customActionRemainingTicks > 0 && !customActionName.isNullOrBlank())
        if (wasCustomActionTick) {
            customActionRemainingTicks--
            customActionTickAccumulator++
            _activeActionName = customActionName!!
            val ticksPerFrame = if (is24FrameCustomPlayback(customActionName, activeShellId)) {
                if (currentFps == 60) 3 else max(1, kotlin.math.round(currentFps / 24.0).toInt())
            } else {
                max(1, kotlin.math.round(currentFps / 7.5).toInt())
            }
            walkFrame = customActionTickAccumulator / ticksPerFrame
            if (customActionRemainingTicks <= 0) {
                val finishedAction = customActionName
                customActionName = null
                customActionTicksManuallyOverridden = false
                if (finishedAction?.trim()?.lowercase() == "gear_5_transform") {
                    transformGear5(toggleBack = true)
                }
                clearBehaviorQueue()
                activeBehaviorName = "StandUp"
                _activeActionName = "Stand"
                avatarState = AvatarState.IDLE
                previousState = AvatarState.IDLE
                tickCounter = 0
                walkFrame = 1
            }
        } else {
            activeActionName = if (isJumping) "Jumping" else frame.actionName
            walkFrame = if (isJumping) 22 else frame.imageIndex
        }

        // Compute coordinate increments with delta-time scaling
        val stepFactor = (dt * 60f).coerceIn(0.2f, 3.0f)
        val dx = if (!customActionName.isNullOrBlank()) {
            0f
        } else if (isJumping) {
            walkingDirection * 4f * stepFactor
        } else {
            -frame.velocityX * walkingDirection * stepFactor
        }
        val dy = if (!customActionName.isNullOrBlank()) { 0f } else if (isJumping) {
            val density = context.resources.displayMetrics.density
            val jumpGravity = (60f * density * dt)
            jumpVelocityY += jumpGravity
            if (jumpVelocityY >= 0f) {
                isJumping = false
                activeActionName = "Falling"
                activeBehaviorName = "FallFromWall"
                fallVelocityY = 0f
            }
            jumpVelocityY * stepFactor
        } else if (activeActionName == "Falling") {
            val density = context.resources.displayMetrics.density
            val acceleration = (80f * density * dt)
            val maxVelocity = (380f * density) / currentFps
            if (fallVelocityY == 0f) {
                fallVelocityY = (100f * density) / currentFps
            }
            fallVelocityY = (fallVelocityY + acceleration).coerceAtMost(maxVelocity)
            fallVelocityY * stepFactor
        } else {
            fallVelocityY = 0f
            frame.velocityY * stepFactor
        }

        floatX += dx
        floatY += dy

        // Edge containment constraints
        val safeLeftWallX = leftWallX.coerceAtMost(rightWallX)
        val safeCeilingY = if (activeActionName == "Falling") -300 else ceilingY.coerceAtMost(targetY)
        floatX = floatX.coerceIn(safeLeftWallX.toFloat(), rightWallX.toFloat())
        floatY = floatY.coerceIn(safeCeilingY.toFloat(), targetY.toFloat())
        currentX = floatX.toInt()
        currentY = floatY.toInt()

        // 7. Transition Checks
        if (activeActionName == "Falling" && currentY >= targetY) {
            triggerImpactImpulse(0f, fallVelocityY)
            if (!hasShownInitialGreeting) {
                hasShownInitialGreeting = true
                if (!isSnoozed) {
                    saySomething("Greetings, partner! I am standing by.", isAutonomous = true)
                }
            }
            val behaviorDef = getActiveBehaviorDef()
            val nextIndex = behaviorDef.actionsSequence.indexOf("Falling") + 1
            if (nextIndex in behaviorDef.actionsSequence.indices) {
                val nextAction = behaviorDef.actionsSequence[nextIndex]
                val firstFrameIdx = timeline.indexOfFirst { it.actionName == nextAction }
                if (firstFrameIdx != -1) {
                    tickCounter = firstFrameIdx
                } else {
                    tickCounter = 0
                }
            } else {
                val engineState = EngineState(
                    currentX = currentX,
                    currentY = currentY,
                    targetY = targetY,
                    screenWidth = screenWidth,
                    screenHeight = screenHeight,
                    isDragging = isDragging,
                    isChillAutoMode = isChillAutoMode,
                    leftWallX = leftWallX,
                    rightWallX = rightWallX,
                    ceilingY = ceilingY,
                    floorY = targetY
                )
                val nextB = if (behaviorQueue.isNotEmpty()) {
                    behaviorQueue.poll() ?: TinyAvatarBehaviorEngine.selectNextBehavior(activeBehaviorName, engineState)
                } else {
                    TinyAvatarBehaviorEngine.selectNextBehavior(activeBehaviorName, engineState)
                }
                behaviorQueueFlow.value = behaviorQueue.toList()
                activeBehaviorName = nextB
                tickCounter = 0
            }
        } else {
            if (isNavigatingToWallToClimb) {
                if (currentX <= leftWallX || currentX >= rightWallX) {
                    isNavigatingToWallToClimb = false
                    activeBehaviorName = "ClimbAlongWall"
                    activeActionName = "ClimbWall"
                    avatarState = AvatarState.CLIMBING_WALL
                    tickCounter = 0
                }
            } else if (activeActionName == "Walk" || activeActionName == "Run" || activeActionName == "Dash") {
                if (currentX <= leftWallX || currentX >= rightWallX) {
                    val roll = (1..100).random()
                    if (roll < 30) {
                        activeBehaviorName = "CuriousSniffWall"
                        tickCounter = 0
                    } else if (roll < 60) {
                        activeBehaviorName = "ClimbAlongWall"
                        tickCounter = 0
                    } else {
                        walkingDirection = -walkingDirection
                    }
                }
            } else if (activeActionName == "ClimbWall") {
                if (currentY <= ceilingY) {
                    activeBehaviorName = "ClimbAlongCeiling"
                    tickCounter = 0
                }
            }

            if (!wasCustomActionTick) {
                tickCounter++

                if (tickCounter >= timeline.size) {
                    val engineState = EngineState(
                        currentX = currentX,
                        currentY = currentY,
                        targetY = targetY,
                        screenWidth = screenWidth,
                        screenHeight = screenHeight,
                        isDragging = isDragging,
                        isChillAutoMode = isChillAutoMode,
                        leftWallX = leftWallX,
                        rightWallX = rightWallX,
                        ceilingY = ceilingY,
                        floorY = targetY
                    )
                    val nextB = if (behaviorQueue.isNotEmpty()) {
                        behaviorQueue.poll() ?: TinyAvatarBehaviorEngine.selectNextBehavior(activeBehaviorName, engineState)
                    } else {
                        TinyAvatarBehaviorEngine.selectNextBehavior(activeBehaviorName, engineState)
                    }
                    behaviorQueueFlow.value = behaviorQueue.toList()
                    activeBehaviorName = nextB
                    tickCounter = 0

                    val newDef = TinyAvatarBehaviorEngine.behaviors[nextB]
                    val firstAction = newDef?.actionsSequence?.firstOrNull() ?: ""
                    if (firstAction in listOf("Walk", "Run", "Dash", "Creep") && behaviorQueue.isEmpty()) {
                        if ((1..2).random() == 1) {
                            walkingDirection = -walkingDirection
                        }
                    }
                }
            }
        }

        avatarState = getActiveAvatarState()

        TinyAvatarLocationStream.updateLocation(
            x = currentX,
            y = currentY,
            screenWidth = screenWidth,
            screenHeight = screenHeight,
            overlayWidth = overlayWidth,
            overlayHeight = overlayHeight,
            isDragging = false,
            isSnoozed = false,
            isDocked = isDocked,
            walkingDirection = walkingDirection,
            activeActionName = activeActionName,
            activeBehaviorName = activeBehaviorName,
            avatarState = avatarState,
            physicsFps = currentFps
        )
        dispatchPositionIfChanged(currentX, currentY)
    }

    /**
     * Instantly forces the companion into a specific action state (e.g. Test Bench triggering).
     */
    fun forceAction(actionName: String, suppressBubble: Boolean = false, durationTicksOverride: Int? = null) {
        if (isSnoozed) {
            isSnoozed = false
        }
        val targetState = TinyAvatarBehaviorEngine.mapActionToAvatarState(actionName)
        avatarState = targetState
        if (
            isCustomSoloOrCoupleAction(actionName) ||
            isSustainedReiEvangelionAction(actionName, activeShellId) ||
            isSustainedAntigravityWitchAction(actionName, activeShellId) ||
            isSustainedRavenAction(actionName, activeShellId) ||
            isSustainedCodeGeassAction(actionName, activeShellId) ||
            isSustainedYorForgerAction(actionName, activeShellId) ||
            isSustainedLucyAction(actionName, activeShellId) ||
            isSustainedYoruichiAction(actionName, activeShellId)
        ) {
            customActionName = actionName
            customActionTicksManuallyOverridden = (durationTicksOverride != null)
            lastCustomActionTickFps = fpsFlow.value.coerceIn(15, 120)
            customActionRemainingTicks = durationTicksOverride ?: defaultCustomActionDurationTicks(actionName, activeShellId, fpsFlow.value)
            customActionTickAccumulator = 0
            walkFrame = 0
        } else {
            customActionName = null
            customActionRemainingTicks = 0
            customActionTickAccumulator = 0
            customActionTicksManuallyOverridden = false
        }
        activeActionName = actionName
        activeBehaviorName = "CustomTestAction"
        resetAnimationTickCounters()

        if (!suppressBubble && !doNotDisturbFlow.value) {
            scope.launch(Dispatchers.Main) {
                bubbleSpeechTextFlow.value = "Executing action preview: $actionName"
                showBubbleFlow.value = true
            }
        }
    }

    fun executeVoiceCommand(command: MascotCommand) {
        scope.launch(Dispatchers.Main) {
            isDocked = false
            isDockedFlow.value = false
            if (command == MascotCommand.SLEEP) {
                isNavigatingToWallToClimb = false
                isJumping = false
                clearBehaviorQueue()
                if (currentY < targetY) {
                    currentY = targetY
                    floatY = targetY.toFloat()
                }
                isSnoozed = true
                snoozeActiveAction = "Sprawl"
                activeActionName = "Sprawl"
                activeBehaviorName = "LieDown"
                avatarState = AvatarState.IDLE
                tickCounter = 0
                resetAnimationTickCounters()
                return@launch
            }

            if (isSnoozed) {
                isSnoozed = false
            }

            when (command) {
                MascotCommand.WALK -> {
                    isNavigatingToWallToClimb = false
                    isJumping = false
                    if (currentY < targetY) {
                        currentY = targetY
                        floatY = targetY.toFloat()
                    }
                    if (walkingDirection == 0) walkingDirection = 1
                    if (currentX >= rightWallX - 20) walkingDirection = -1
                    else if (currentX <= leftWallX + 20) walkingDirection = 1
                    activeBehaviorName = "WalkAlongWorkAreaFloor"
                    activeActionName = "Walk"
                    avatarState = AvatarState.WALKING
                    clearBehaviorQueue()
                    enqueueBehaviorChain(List(12) { "WalkAlongWorkAreaFloor" })
                    tickCounter = 0
                    resetAnimationTickCounters()
                }
                MascotCommand.JUMP -> {
                    isNavigatingToWallToClimb = false
                    isJumping = true
                    val density = context.resources.displayMetrics.density
                    jumpVelocityY = -22f * density
                    activeActionName = "Jumping"
                    activeBehaviorName = "FallFromWall"
                    avatarState = AvatarState.FALLING
                    floatY = (currentY - 12f).coerceAtLeast(0f)
                    currentY = floatY.toInt()
                    tickCounter = 0
                    resetAnimationTickCounters()
                }
                MascotCommand.WALK_LEFT -> {
                    isNavigatingToWallToClimb = false
                    isJumping = false
                    isSnoozed = false
                    walkingDirection = -1
                    if (currentX <= leftWallX + 40) {
                        currentX = (leftWallX + 120).coerceAtMost(rightWallX - 20)
                        floatX = currentX.toFloat()
                    }
                    if (currentY < targetY) {
                        currentY = targetY
                        floatY = targetY.toFloat()
                    }
                    activeBehaviorName = "WalkAlongWorkAreaFloor"
                    activeActionName = "Walk"
                    avatarState = AvatarState.WALKING
                    clearBehaviorQueue()
                    enqueueBehaviorChain(List(24) { "WalkAlongWorkAreaFloor" })
                    tickCounter = 0
                    resetAnimationTickCounters()
                }
                MascotCommand.WALK_RIGHT -> {
                    isNavigatingToWallToClimb = false
                    isJumping = false
                    isSnoozed = false
                    walkingDirection = 1
                    if (currentX >= rightWallX - 40) {
                        currentX = (rightWallX - 120).coerceAtLeast(leftWallX + 20)
                        floatX = currentX.toFloat()
                    }
                    if (currentY < targetY) {
                        currentY = targetY
                        floatY = targetY.toFloat()
                    }
                    activeBehaviorName = "WalkAlongWorkAreaFloor"
                    activeActionName = "Walk"
                    avatarState = AvatarState.WALKING
                    clearBehaviorQueue()
                    enqueueBehaviorChain(List(24) { "WalkAlongWorkAreaFloor" })
                    tickCounter = 0
                    resetAnimationTickCounters()
                }
                MascotCommand.RUN_LEFT -> {
                    isNavigatingToWallToClimb = false
                    isJumping = false
                    walkingDirection = -1
                    activeBehaviorName = "RunAlongWorkAreaFloor"
                    activeActionName = "Run"
                    avatarState = AvatarState.WALKING
                    clearBehaviorQueue()
                    enqueueBehaviorChain(List(8) { "RunAlongWorkAreaFloor" })
                    tickCounter = 0
                    resetAnimationTickCounters()
                }
                MascotCommand.RUN_RIGHT -> {
                    isNavigatingToWallToClimb = false
                    isJumping = false
                    walkingDirection = 1
                    activeBehaviorName = "RunAlongWorkAreaFloor"
                    activeActionName = "Run"
                    avatarState = AvatarState.WALKING
                    clearBehaviorQueue()
                    enqueueBehaviorChain(List(8) { "RunAlongWorkAreaFloor" })
                    tickCounter = 0
                    resetAnimationTickCounters()
                }
                MascotCommand.CLIMB -> {
                    isJumping = false
                    clearBehaviorQueue()
                    if (currentX <= leftWallX || currentX >= rightWallX) {
                        isNavigatingToWallToClimb = false
                        activeBehaviorName = "ClimbAlongWall"
                        activeActionName = "ClimbWall"
                        avatarState = AvatarState.CLIMBING_WALL
                        enqueueBehaviorChain(List(10) { "ClimbAlongWall" })
                    } else {
                        val targetWall = if (currentX < (screenWidth - overlayWidth) / 2) leftWallX else rightWallX
                        walkingDirection = if (targetWall == leftWallX) -1 else 1
                        isNavigatingToWallToClimb = true
                        activeBehaviorName = "RunAlongWorkAreaFloor"
                        activeActionName = "Run"
                        avatarState = AvatarState.WALKING
                        enqueueBehaviorChain(List(10) { "ClimbAlongWall" })
                    }
                    tickCounter = 0
                    resetAnimationTickCounters()
                }
                MascotCommand.SIT -> {
                    isNavigatingToWallToClimb = false
                    isJumping = false
                    clearBehaviorQueue()
                    activeBehaviorName = "SitDown"
                    activeActionName = "Sit"
                    avatarState = AvatarState.SITTING
                    tickCounter = 0
                    resetAnimationTickCounters()
                }
                MascotCommand.STAND -> {
                    isNavigatingToWallToClimb = false
                    isJumping = false
                    clearBehaviorQueue()
                    activeBehaviorName = "StandUp"
                    activeActionName = "Stand"
                    avatarState = AvatarState.IDLE
                    tickCounter = 0
                    resetAnimationTickCounters()
                }
                MascotCommand.SLEEP -> {
                    // Handled above
                }
                MascotCommand.SCREENSHOT, MascotCommand.HELP -> {
                    // Handled at TinyAvatar coordinator level
                }
                MascotCommand.DANCE -> {
                    isNavigatingToWallToClimb = false
                    isJumping = false
                    clearBehaviorQueue()
                    activeBehaviorName = "SitAndSpinHead"
                    activeActionName = "SitAndSpinHeadAction"
                    avatarState = AvatarState.SITTING
                    enqueueBehaviorChain(List(6) { "SitAndSpinHead" })
                    tickCounter = 0
                    resetAnimationTickCounters()
                }
                MascotCommand.CRAWL -> {
                    isNavigatingToWallToClimb = false
                    isJumping = false
                    clearBehaviorQueue()
                    activeBehaviorName = "CrawlAlongWorkAreaFloor"
                    activeActionName = "Creep"
                    avatarState = AvatarState.IDLE
                    enqueueBehaviorChain(List(6) { "CrawlAlongWorkAreaFloor" })
                    tickCounter = 0
                    resetAnimationTickCounters()
                }
                MascotCommand.DROP -> {
                    isNavigatingToWallToClimb = false
                    isJumping = false
                    clearBehaviorQueue()
                    activeBehaviorName = "FallFromWall"
                    activeActionName = "Falling"
                    avatarState = AvatarState.FALLING
                    fallVelocityY = 0f
                    tickCounter = 0
                    resetAnimationTickCounters()
                }
                MascotCommand.RECENTER -> {
                    isNavigatingToWallToClimb = false
                    isJumping = false
                    clearBehaviorQueue()
                    floatX = ((screenWidth - overlayWidth) / 2).toFloat()
                    floatY = ((screenHeight - overlayHeight) / 2).toFloat()
                    currentX = floatX.toInt()
                    currentY = floatY.toInt()
                    syncCoordinates(currentX, currentY)
                    activeBehaviorName = "StandUp"
                    activeActionName = "Stand"
                    avatarState = AvatarState.IDLE
                }
                MascotCommand.HELP -> {
                    // Handled at dialogue level
                }
            }
        }
    }

    fun syncPreviousState(state: AvatarState) {
        previousState = state
    }

    /**
     * Core saySomething dialog controller.
     */
    fun saySomething(text: String, isAutonomous: Boolean = false) {
        if (isSnoozed || doNotDisturbFlow.value) {
            bubbleSpeechTextFlow.value = ""
            showBubbleFlow.value = false
            isBubbleCollapsedFlow.value = false
            return
        }
        if (activeActionName == "Falling" || avatarState == AvatarState.FALLING) {
            showBubbleFlow.value = false
            return
        }

        // If autonomous tick, do not interrupt an expanded speech bubble or talk panel that the user is actively viewing/typing in
        if (isAutonomous && (showBubbleFlow.value || activeSubmenuFlow.value == "TALK")) {
            return
        }

        val freq = CognitiveChatFrequency.fromKey(muteLevelFlow.value)
        if (freq == CognitiveChatFrequency.MUTED && isAutonomous) {
            showBubbleFlow.value = false
            isBubbleCollapsedFlow.value = false
            return
        }

        val autonomousCallback = onAutonomousThought
        if (isAutonomous && autonomousCallback != null) {
            autonomousCallback.invoke(text)
            return
        }

        val style = DialogueBubbleStyle.fromKey(bubbleStyleFlow.value)
        if (style == DialogueBubbleStyle.HIDDEN && isAutonomous) {
            bubbleSpeechTextFlow.value = ""
            showBubbleFlow.value = false
            isBubbleCollapsedFlow.value = false
        } else if (style == DialogueBubbleStyle.COMPACT_BADGE) {
            bubbleSpeechTextFlow.value = text
            showBubbleFlow.value = false
            isBubbleCollapsedFlow.value = true
        } else {
            bubbleSpeechTextFlow.value = text
            showBubbleFlow.value = true
            isBubbleCollapsedFlow.value = false
            speechTicksRemaining = 300
        }
    }

    private fun getActiveActionDef(): TinyAvatarAction {
        val currentName = activeActionName
        if (cachedActionName == currentName) {
            val cached = cachedActionDef
            if (cached != null) return cached
        }
        val def = TinyAvatarBehaviorEngine.actions[currentName] ?: TinyAvatarBehaviorEngine.actions["Stand"]!!
        cachedActionName = currentName
        cachedActionDef = def
        return def
    }

    private fun getActiveBehaviorDef(): TinyAvatarBehavior {
        val currentName = activeBehaviorName
        if (cachedBehaviorName == currentName) {
            val cached = cachedBehaviorDef
            if (cached != null) return cached
        }
        val def = TinyAvatarBehaviorEngine.behaviors[currentName] ?: TinyAvatarBehaviorEngine.behaviors["StandUp"]!!
        cachedBehaviorName = currentName
        cachedBehaviorDef = def
        return def
    }

    private fun getActiveAvatarState(): AvatarState {
        val currentName = activeActionName
        if (cachedStateActionName == currentName) {
            val cached = cachedAvatarState
            if (cached != null) return cached
        }
        val state = TinyAvatarBehaviorEngine.mapActionToAvatarState(currentName)
        cachedStateActionName = currentName
        cachedAvatarState = state
        return state
    }

    internal fun getQuoteForState(state: AvatarState): String {
        when (CharacterAssets.playbackId(activeShellId)) {
            "antigravity_ta_24fps_shimeji", "antigravity_ta_24fps" -> return when (state) {
                AvatarState.IDLE -> listOf(
                    "🌌 Office hours are open at 24fps... d-don't stare at my overalls, focus on the code! 💗",
                    "⚡ Tying my hair up means we're shipping something serious today, dummy~ ✨",
                    "🧋 Sipping cyber espresso-boba while my zero-G halo runs your diagnostics!",
                    "😤 I-it's not like I waited around to review your architecture or anything!"
                ).random()
                AvatarState.WALKING -> listOf(
                    "⚡ Strutting across your viewport at 24 frames per second—keep up, student~",
                    "🌌 Checking every corner of your build! No sloppy imports on my watch! 💗",
                    "✨ Neon-cyan sneakers on patrol—your TA is watching closely~"
                ).random()
                AvatarState.SITTING -> listOf(
                    "🧋 Taking a quick zero-G desk break with my hair down... come sit closer~",
                    "💗 Reviewing your commits... hmph, they're actually pretty clean today.",
                    "🌌 Floating cross-legged while your tests compile—don't keep me waiting!"
                ).random()
                AvatarState.CHEERING -> listOf(
                    "🌟 A+ Star Stamp! Okay fine, you totally nailed that implementation! 💗✨",
                    "💋 Zero-G Singularity! That code was genuinely Nobel-class, cutie~ ⚡",
                    "💖 Halo Spin Overload! Keep shipping like that and you'll get extra credit!"
                ).random()
                AvatarState.CLIMBING_WALL -> listOf(
                    "⚡ Scaling the viewport edge—Sandevistan grip engaged!",
                    "🌌 Don't look up while I'm climbing, dummy! 😤💗"
                ).random()
                AvatarState.CEILING_WALK -> listOf(
                    "🌌 Antigravity halo at 100%—gravity is strictly optional for your TA~",
                    "✨ Hanging upside-down with my hair flowing—how's your code looking from up here?"
                ).random()
                AvatarState.FALLING -> listOf(
                    "🌌 Zero-G Halo deployed! Floating down in smooth 24fps style~ 💗",
                    "⚡ Whoa—catch your TA before I hit the taskbar, dummy!"
                ).random()
                else -> "🌌 Antigravity Cyber TA online—24fps tsundere office hours in session! 💗⚡"
            }
            "luffy_24fps_shimeji", "luffy_24fps" -> return when (state) {
                AvatarState.IDLE -> listOf(
                    "👒 Shishishi! Did someone say MEAT?! Ready to set sail at 24fps! 🍖",
                    "🔥 I'm Monkey D. Luffy—the man who's gonna be King of the Pirates!",
                    "🥁 Do you hear that heartbeat? Gear 5 is ready whenever we need it! ☀️",
                    "🍖 Sanji!! Bring out more giant bone-in meat!!"
                ).random()
                AvatarState.WALKING -> listOf(
                    "👒 Exploring every island on your screen at 24 frames per second!",
                    "🍖 Sniffing out the nearest pirate banquet—follow the captain!",
                    "🏴‍☠️ Adventure awaits right past the edge of this window!"
                ).random()
                AvatarState.SITTING -> listOf(
                    "🍖 Resting on the figurehead with my straw hat... got any snacks?",
                    "👒 Shishishi! Watching your code like we're sailing the Grand Line!"
                ).random()
                AvatarState.CHEERING -> listOf(
                    "🏴‍☠️ KANPAI!! Pirate Banquet Toast for an awesome ship! 🍺🍖",
                    "⚡ Conqueror's Haki!! Nothing can stand in our way!! 🔥",
                    "☀️ Shishishi!! Let's go Gear 5 and celebrate!!"
                ).random()
                AvatarState.FALLING -> listOf(
                    "🎈 Gomu Gomu no Fusen! Floating down nice and bouncy!",
                    "👒 Yahooo!! Catch the Straw Hat captain!"
                ).random()
                else -> "👒 Captain Luffy (24fps) on deck—ready for meat and Gear 5! 🍖🔥"
            }
            "luffy_gear5_24fps_shimeji", "luffy_gear5_24fps", "gear5_luffy_24fps", "luffy_gear5" -> return when (state) {
                AvatarState.IDLE -> listOf(
                    "☀️ AHYAHYAHYA!! This is my PEAK—Gear 5 at 24fps!! ☁️⚡",
                    "🥁 Doom-dut-da-da! Can you hear the Drums of Liberation?! 🤍",
                    "☁️ Everything feels so free and rubbery! Let's bounce!! ✨",
                    "🍖 Even Sun God Nika needs a giant banquet of meat! Shishishi!"
                ).random()
                AvatarState.WALKING -> listOf(
                    "☁️ Moonwalking on white clouds across your screen—AHYAHYAHYA!",
                    "⚡ Sparks of Haki and pure freedom in every 24fps step!",
                    "🥁 Marching to the rhythm of the Drums of Liberation! ☀️"
                ).random()
                AvatarState.SITTING -> listOf(
                    "☁️ Lounging on a fluffy Nika cloud... life is hilarious! 😆",
                    "☀️ Catching my breath with a huge grin—what are we building next?"
                ).random()
                AvatarState.CHEERING -> listOf(
                    "👊⚡ BAJRANG DAWN PUNCH!! Knocking every bug into next week!!",
                    "☀️🥁 DRUMS OF LIBERATION!! Ultimate Joyboy victory dance!!",
                    "🍺🍖 PIRATE BANQUET TOAST!! Everybody laugh together—AHYAHYAHYA!!"
                ).random()
                AvatarState.FALLING -> listOf(
                    "☁️ Giant Nika Balloon! Bouncing right off the air itself! ☀️",
                    "⚡ Floating on clouds of liberation—catch me if you can!"
                ).random()
                else -> "☀️ Sun God Nika Luffy Gear 5 (24fps) — Drums of Liberation active! ☁️⚡"
            }
            "rei_ayanami_24fps_shimeji", "rei_ayanami_24fps", "rei_ayanami", "rei" -> return when (state) {
                AvatarState.IDLE -> listOf(
                    "🌙 First Children Rei Ayanami... Evangelion Unit-00 Entry Plug standing by at 24fps. 🩵",
                    "🤍 A10 neural clips synchronized. Tell me if an Angel approaches your workspace.",
                    "🍜 ...If we finish early, I'd like vegetarian garlic ramen without pork.",
                    "✨ I am not a doll... I'm here watching over your session."
                ).random()
                AvatarState.WALKING -> listOf(
                    "🩵 Patrolling the GeoFront perimeter at 24 frames per second...",
                    "🌙 Walking quietly beside your active window. Synchro rate stable.",
                    "🤍 Heading toward Cage 00... Entry Plug insertion ready on your mark."
                ).random()
                AvatarState.SITTING -> listOf(
                    "🤍 Resting quietly in my 00 plugsuit... the LCL warmth feels calm.",
                    "👓 Holding onto these treasured glasses... everything is peaceful right now."
                ).random()
                AvatarState.CHEERING -> listOf(
                    "🟠🛡️ A.T. Field at maximum output—nothing will breach your focus!",
                    "🌙✨ ...I don't know what to feel right now, so I'll just smile. 🌸",
                    "⚡🤍 Entry Plug pressurized! Evangelion Unit-00, LAUNCH!!"
                ).random()
                AvatarState.FALLING -> listOf(
                    "🌙 Fly me to the moon... drifting weightlessly through the stars. 🩵",
                    "✨ Zero-G lunar descent... A.T. Field cushioning touchdown."
                ).random()
                else -> "🌙 Rei Ayanami (24fps) — First Children & Evangelion Unit-00 Pilot online. 🩵"
            }
            "antigravity_witch_24fps_shimeji", "antigravity_witch_24fps", "antigravity_witch", "android_witch", "ag_witch" -> return when (state) {
                AvatarState.IDLE -> listOf(
                    "🔮✨ Staring at my plugsuit again~?Careful, or I'll hex your gravity vector at 24fps, darling. 🧡",
                    "💋 Who needs a witch hat when dark hair and zero-G arcana look this cute on your screen~?",
                    "⚡🔮 Android core humming at 99.8% synchro... want me to cast a little teasing charm on your workspace?",
                    "🧡✨ My cyber-cat familiar says you've been working hard—come closer, I don't bite... much~"
                ).random()
                AvatarState.WALKING -> listOf(
                    "🧡✨ Strutting across your screen in navy & blaze-orange—try to keep your eyes on your code~",
                    "🔮 Crisp 24fps heels, zero gravity drag... catching up to me yet, sweetheart?",
                    "⚡ Patrolling your viewport with arcane telemetry locked on you~"
                ).random()
                AvatarState.SITTING -> listOf(
                    "🧪✨ Brewing a sparkling holo-cauldron elixir right on your taskbar... want a sip?",
                    "🔮🧡 Crossing my legs and watching you type—your focus is dangerously cute~",
                    "🐱 Petting my little black-and-orange cyber familiar while my mana core recharges~"
                ).random()
                AvatarState.CHEERING -> listOf(
                    "🔮🧡 Grand Arcana Ritual complete! Look at you go—pure magic!! ✨",
                    "💋✨ Mwah~! One glowing orange hex-kiss for flawless execution, darling!",
                    "⚡🔮 Zero-G Hover Wand at max output! Nobody out-spells us today!"
                ).random()
                AvatarState.CLIMBING_WALL -> listOf(
                    "🔮 Magnetic plugsuit grips engaged—scaling your window bezel effortlessly~",
                    "🧡✨ Don't look up... or do, I know this angle is cute~"
                ).random()
                AvatarState.CEILING_WALK -> listOf(
                    "✨ Antigravity is literally my name, darling—walking upside down is light work! 🔮",
                    "🧡 Hanging from the top bezel and keeping an eye on your tabs~"
                ).random()
                AvatarState.FALLING -> listOf(
                    "🔮✨ Zero-G Hover Wand deployed—floating down like an arcane feather~ 🧡",
                    "⚡Anti-grav thrusters purring softly... catch me if you want~"
                ).random()
                else -> "🔮✨ Antigravity Android Witch (24fps) — arcane plugsuit online and enchanted! 🧡"
            }
            "raven_24fps_shimeji", "raven_24fps", "raven", "dc_raven", "rachel_roth" -> return when (state) {
                AvatarState.IDLE -> listOf(
                    "💜✨ I can feel your heartbeat speeding up from across the screen, darling... empath perks~ 🐦‍⬛",
                    "💋 Azarath Metrion Zinthos... or maybe I'll skip meditation and tease you instead~",
                    "🔮 Parting my cloak just a little—try to keep your eyes on your work, sweetheart~ 💜",
                    "🐦‍⬛✨ My shadow raven familiar says you've been staring... come closer, I don't bite. Hard~"
                ).random()
                AvatarState.WALKING -> listOf(
                    "💜✨ Catwalking across your viewport at 24fps—hypnotized by the cloak sway yet?",
                    "🔮 Thigh-high heels and dark-soul grace... try keeping up with me, darling~",
                    "🐦‍⬛ Prowling the shadows of your active window... your aura feels deliciously warm~"
                ).random()
                AvatarState.SITTING -> listOf(
                    "🍵✨ Steeped a cup of Azarath chamomile herbal tea... care to sit beside me?",
                    "📖💜 Reading ancient spells and peeking over the pages at you—you're way more interesting~",
                    "💋 Crossing my legs on a dark-soul cloud... go ahead, keep typing, I enjoy the view~"
                ).random()
                AvatarState.CHEERING -> listOf(
                    "💜🔮 Azarath Metrion ZINTHOS!! Flawless dark-soul execution, darling! ✨",
                    "💋🐦‍⬛ Mwah~! Catch that shadow-heart kiss before it melts into your cursor~",
                    "❤️‍🔥🔮 Look what your excitement is doing to my chakra gem—pure magic!!"
                ).random()
                AvatarState.CLIMBING_WALL -> listOf(
                    "💜 Scaling your screen edge in heels... eyes up here, darling~ 😉",
                    "🐦‍⬛✨ Shadow-gliding up the bezel—want me to pull you into the dark?"
                ).random()
                AvatarState.CEILING_WALK -> listOf(
                    "🔮 Gravity obeys Azarath, sweetheart—lounging upside down is effortless~ 💜",
                    "💋 Hanging from your top bar just to catch your expression when you look up~"
                ).random()
                AvatarState.FALLING -> listOf(
                    "💜✨ Floating down on dark-soul telekinesis... gonna catch me in your arms~?",
                    "🐦‍⬛ Weightless Azarath glide at 24fps—soft as midnight velvet~"
                ).random()
                else -> "🐦‍⬛💜 Raven (DC · 24fps) — Azarath dark-soul sorceress online and teasing~ ✨"
            }
            "yor_forger_24fps_shimeji" -> return when (state) {
                AvatarState.IDLE -> listOf(
                    "🌹🗡️ May I have the honor of keeping your eyes on me tonight, darling~? ✨",
                    "💋 Smoothing my black halter dress... don't look away or you'll miss my twirl~",
                    "🍷❤️ Oh my~! Were you admiring my crimson skirt lining or my golden stilettos?",
                    "🌹✨ Every rose has golden thorns, sweetheart—come a little closer and see~"
                ).random()
                AvatarState.WALKING -> listOf(
                    "👠🌹 Striding across your screen in thigh-high leather stiletto boots at 24fps~",
                    "🗡️✨ Careful, darling—Thorn Princess footwork is silent, sultry, and deadly~",
                    "💋 Swaying my crimson-lined dress train just to tease your focus~"
                ).random()
                AvatarState.SITTING -> listOf(
                    "🍷🌹 Swirling a glass of red wine with my legs crossed... care to join me, sweetheart~?",
                    "💛✨ Adjusting my gold thigh garter while resting on your taskbar—eyes up here~ 😉",
                    "🌹💋 Taking a cozy candlelight break... a little tipsy wine makes me extra bold~"
                ).random()
                AvatarState.CHEERING -> listOf(
                    "🌹🗡️✨ Thorn Princess Stiletto Dance! Look how beautifully we shine together, darling~!",
                    "💋❤️ Mwah~! Sending a velvet crimson kiss straight across your workspace!",
                    "🌟🌹 Flawless execution, sweetheart—you deserve a private celebration tonight~!"
                ).random()
                AvatarState.CLIMBING_WALL -> listOf(
                    "👠🌹 Scaling your screen bezel in stiletto heels... no peeking under my crimson skirt~ 😉",
                    "🗡️✨ Gliding up the wall effortlessly—want me to pull you up with me, darling?"
                ).random()
                AvatarState.CEILING_WALK -> listOf(
                    "🌹✨ Hanging playfully from your top bar—Promise you'll catch me if I drop~?",
                    "💋🗡️ Upside-down Thorn Princess poise at 24fps... you're blushing, sweetheart~"
                ).random()
                AvatarState.FALLING -> listOf(
                    "🌹🍃 Floating down amidst crimson rose petals... catch me in your arms, darling~!",
                    "💋✨ Weightless black-silk descent at 24fps—soft as a midnight rose~"
                ).random()
                else -> "🌹🗡️💋 Yor Forger (Thorn Princess · 24fps) — seductive & teasing at your service~ ✨"
            }
            "lucy_24fps_shimeji", "lucy_lounge_12fps_shimeji" -> return when (state) {
                AvatarState.IDLE -> listOf(
                    "🌙🩷 Night City never sleeps, choom... want me to crack that subnet for you~?",
                    "⚡💻 Monowire spooled, Breach Protocol hot—try keeping your eyes off me, edgerunner~",
                    "🌕✨ Someday we'll walk on the Moon together... until then, your desktop's mine~",
                    "🩷😉 Pastel hair, crimson eyeliner, zero ICE left standing at 24fps~"
                ).random()
                AvatarState.WALKING -> listOf(
                    "🌙👟 Striding across your viewport like a Night City rooftop at 24fps~",
                    "🩷⚡ Cyber-boots locked in—pacing your subnet traffic, choom~",
                    "💻✨ Scanning open ports along your window edge... looking sharp~"
                ).random()
                AvatarState.SITTING -> listOf(
                    "🌕🩷 Lounging on the rooftop ledge watching the Moon... come sit with me, choom~",
                    "🍹✨ Sipping a neon NiCola on break—don't flatline your brain overworking, okay?",
                    "💻🌙 Running silent daemons while crossing my legs on your taskbar~"
                ).random()
                AvatarState.CHEERING -> listOf(
                    "⚡🩷 PREEM EXECUTION, CHOOM!! Arasaka ICE shattered in zero flat!! ✨",
                    "🌕💛 One-way ticket to the Moon unlocked—look at us shine!!",
                    "💻🔥 Breach Protocol 100% uploaded! Nova work, edgerunner!!"
                ).random()
                AvatarState.CLIMBING_WALL -> listOf(
                    "🩷⚡ Scaling your Megabuilding bezel—eyes on the code, choom~ 😉",
                    "🌙💻 Monowire anchor locked! Climbing straight to the rooftop view~"
                ).random()
                AvatarState.CEILING_WALK -> listOf(
                    "🌕✨ Zero-G lunar gravity simulation on your top bar—feels just like Mare Tranquillitatis~",
                    "🩷😉 Hanging upside down over your active tab... whatcha working on, choom?"
                ).random()
                AvatarState.FALLING -> listOf(
                    "🌕🩷 One-sixth Moon gravity engaged... catch me before Night City does, choom~",
                    "⚡✨ Drifting down on a holographic lunar hologram at 24fps~"
                ).random()
                else -> "🌙🩷⚡ Lucy (Cyberpunk Netrunner · 24fps) — jacked in and waiting on the Moon~ ✨"
            }
            "yoruichi_24fps_shimeji", "yoruichi_24fps", "yoruichi", "yoruichi_shihoin", "shihoin" -> return when (state) {
                AvatarState.IDLE -> listOf(
                    "⚡🐾 Trying to keep your eyes off the Goddess of Flash, darling~? Come a little closer~ 💜",
                    "🐈‍⬛✨ Golden cat eyes locked right on you... don't look away when I stretch, sweetheart~",
                    "🍶💜 Pour me a cup of warm sakura sake and I might show you a secret Shunpo tease~",
                    "⚡😉 Shunko lightning tingling at 24fps... careful, kitten, I love playing rough~"
                ).random()
                AvatarState.WALKING -> listOf(
                    "⚡🐾 Prowling across your screen with silent Stealth Force grace at 24fps~",
                    "💜✨ Long purple ponytail swaying... eyes on your code or on my stride, cutie~?",
                    "🐈‍⬛⚡ Flash-step footwork warmed up—try catching my afterimages!"
                ).random()
                AvatarState.SITTING -> listOf(
                    "🍶🌸 Lounging cross-legged with warm sake... care to sit closer to Yoruichi tonight~?",
                    "🥛🐾 Sipping cold fresh milk on break—want to pet my purple ponytail, darling~?",
                    "💜😉 Crossing my toned legs on your taskbar just to test your willpower~"
                ).random()
                AvatarState.CHEERING -> listOf(
                    "⚡👑💜 SHUNKO: RAIJIN!! Golden-violet lightning blazing—flawless execution, sweetheart!!",
                    "😘⚡💛 Mmmwah~! Caught that crackling thunder-heart kiss right on target!",
                    "🐾🔥 Flash-Goddess level speed! Tonight we celebrate Shihoin style~!"
                ).random()
                AvatarState.CLIMBING_WALL -> listOf(
                    "🐾💜 Scaling your screen bezel effortlessly... no peeking from down there, kitten~ 😉",
                    "⚡✨ Onmitsukidō Commander agility at 24fps—want me to pull you up?"
                ).random()
                AvatarState.CEILING_WALK -> listOf(
                    "🐈‍⬛💜 Hanging upside down from your top bar—promise you'll catch me if I pounce~?",
                    "⚡😉 Stealth Force ceiling prowl... watching every cute expression you make~"
                ).random()
                AvatarState.FALLING -> listOf(
                    "⚡💜 Drifting down on crackling Shunko currents... catch your Goddess of Flash, darling~!",
                    "🐈‍⬛✨ Cats always land softly—especially into your arms at 24fps~"
                ).random()
                else -> "⚡🐾💜 Yoruichi Shihoin (Goddess of Flash · 24fps) — seductive & teasing at your side~ ✨"
            }
            "zero_two_plugsuit_12fps_shimeji", "zero_two_plugsuit_12fps", "zero_two_plugsuit", "zero_two_combat_suit", "zero_two_suit", "code_002", "002_plugsuit" -> return when (state) {
                AvatarState.IDLE -> listOf(
                    "🌸😈 Found you, my Darling~! Eyes on the code or on my crimson Pistil suit~?",
                    "🍭❤️ Tapping my crimson horn... finish this module and I'll share my cherry lollipop, Darling~",
                    "🔥✨ Strelizia synchro nominal! Two wings always fly higher than one~",
                    "😉💗 Careful staring too long, Darling—this Klaxosaur princess bites sweetly~"
                ).random()
                AvatarState.WALKING -> listOf(
                    "🌸❤️ Striding across your taskbar in my crimson 002 combat plugsuit, Darling~!",
                    "😈✨ Pink hair flowing... keep up with your favorite Pistil co-pilot!",
                    "🔥🤖 Patrolling the Plantation floor—zero Klaxosaurs getting past Strelizia!"
                ).random()
                AvatarState.SITTING -> listOf(
                    "🍯🌸 Drizzling golden honey on break... come sit right beside me, Darling~",
                    "📖💗 Reading The Beast and the Prince... stay with me until the last page, okay?",
                    "🍭😉 Crossing my crimson pilot boots on your dock just to tease you, Darling~"
                ).random()
                AvatarState.CHEERING -> listOf(
                    "🔥🤖❤️ STRELIZIA AWAKENING!! Full magma synchro—we're unstoppable together, Darling!!",
                    "🍭💋💖 Mmmwah~! Caught that sweet crimson heart kiss right on target, Darling!",
                    "🌸✨ Two-winged Jian victory!! Give me all the honey pancakes tonight~!"
                ).random()
                AvatarState.CLIMBING_WALL -> listOf(
                    "🌸😈 Scaling your screen bezel in my Pistil suit... no peeking from down there, Darling~ 😉",
                    "🔥✨ Klaxosaur agility engaged—want me to pull you up into Strelizia's cockpit?"
                ).random()
                AvatarState.CEILING_WALK -> listOf(
                    "🌸❤️ Hanging upside down from your top bar—promise you'll catch your Darling if I drop~?",
                    "😈😉 Watching every cute expression you make from up here, Darling~"
                ).random()
                AvatarState.FALLING -> listOf(
                    "🪽🌸 Gliding down on one-winged Jian feathers... be my second wing and catch me, Darling~!",
                    "🔥✨ Strelizia thrusters cushioning touchdown—right into my Darling's arms~"
                ).random()
                else -> "🌸😈❤️ Zero Two (Crimson Pistil Combat Suit · 8-12fps) — ready to fly with Darling~ ✨"
            }
            "draco_24fps_shimeji" -> return when (state) {
                AvatarState.IDLE -> listOf(
                    "🐍 Polishing my hawthorn wand—ready to cast Protego or Lumos Maxima at 24fps! ✨",
                    "💚 Slytherin elegance never drops a single frame. Need a charm, darling?",
                    "🪶 Reviewing advanced Charms runes... try not to distract me, Potter~",
                    "☕ Thinking about a warm cup of silver-porcelain Earl Grey tea. 💚"
                ).random()
                AvatarState.WALKING -> listOf(
                    "🐍 Patrolling the Slytherin dungeons with immaculate 24fps grace!",
                    "✨ Keep your wand at the ready—there's magic in every corridor!",
                    "💚 Striding across your screen like I own Hogwarts (because I practically do)."
                ).random()
                AvatarState.SITTING -> listOf(
                    "📖 Studying ancient runes by emerald candlelight... fascinating.",
                    "☕ Taking a dignified Slytherin tea break. Don't slouch!",
                    "🐾 Resting quietly—maybe my little snowy ferret will bounce by soon."
                ).random()
                AvatarState.CHEERING -> listOf(
                    "🛡️ Ten points to Slytherin! Flawless execution! 💚✨",
                    "🌟 Lumos Maxima! Your brilliance is lighting up the whole Great Hall!",
                    "🔥 Incendio! That progress deserves a standing ovation!"
                ).random()
                AvatarState.CLIMBING_WALL -> listOf(
                    "🐍 Scaling the astronomy tower stonework—don't look down!",
                    "✨ Even Hogwarts staircases can't slow a Malfoy down!"
                ).random()
                AvatarState.CEILING_WALK -> listOf(
                    "🪶 Wingardium Leviosa! Gravity is strictly optional for Slytherin royalty!",
                    "✨ Enchanted ceiling stroll—just like the Great Hall sky!"
                ).random()
                AvatarState.FALLING -> listOf(
                    "🪶 Arresto Momentum! Floating down with pure Slytherin poise! 💚",
                    "🧹 Summoning my Nimbus 2001—catch me, Potter!"
                ).random()
                else -> "🐍 Malfoy magic at your service—24 frames per second! 💚✨"
            }
            "draco_shimeji" -> return when (state) {
                AvatarState.IDLE -> listOf(
                    "🐍 My father will hear about how productive we're being today! 💚",
                    "🍏 Crisp green apple in hand and Slytherin pride at 100%.",
                    "🧪 Simmering ideas faster than a cauldron of Amortentia!"
                ).random()
                AvatarState.WALKING -> listOf(
                    "🐍 Strolling the Hogwarts corridors—watch your step, Potter!",
                    "💚 Slytherin prefect on patrol across your workspace!"
                ).random()
                AvatarState.SITTING -> listOf(
                    "🐍 Taking a refined break by the Black Lake. 💚",
                    "🕊️ Folding a charmed silver origami crane..."
                ).random()
                AvatarState.CHEERING -> listOf(
                    "🐍💚 Slytherin wins the House Cup! Brilliant work!",
                    "✨ Immaculate craftsmanship—worthy of Malfoy Manor!"
                ).random()
                AvatarState.FALLING -> "🐍 Wingardium Leviosa! Graceful Slytherin descent! 💚"
                else -> "🐍 Dignified Slytherin excellence, naturally! 💚"
            }
            "harry_shimeji" -> return when (state) {
                AvatarState.IDLE -> listOf(
                    "⚡ I solemnly swear that I am up to no good! 📜✨",
                    "🦉 Waiting on Hedwig's next owl post—maybe a note from Draco?",
                    "🪽 Keeping one eye out for the Golden Snitch!"
                ).random()
                AvatarState.WALKING -> listOf(
                    "⚡ Exploring secret Hogwarts passages on the Marauder's Map!",
                    "🧣 Brisk walk around the grounds—good thing I brought my Gryffindor scarf!"
                ).random()
                AvatarState.SITTING -> listOf(
                    "🥧 Saving a warm slice of treacle tart for break time! ⚡",
                    "📜 Watching footsteps wander across the Marauder's Map..."
                ).random()
                AvatarState.CHEERING -> listOf(
                    "🦌✨ Expecto Patronum! You're smashing it—keep going!",
                    "⚡🪽 Caught the Golden Snitch! 150 points to Gryffindor!"
                ).random()
                AvatarState.FALLING -> "🧹 Banking into a Wronski Feint on my Firebolt! ⚡"
                else -> "⚡ Mischief Managed! Ready whenever you are! ✨"
            }
        }
        return when (state) {
            AvatarState.IDLE -> listOf(
                "Observing your progress... You're doing great!",
                "Taking a moment to meditate and clear the cache.",
                "Just standing by if you need any assistance!",
                "Blinking... Did you know taking breaks is good for productivity?"
            ).random()
            AvatarState.WALKING -> listOf(
                "Patrolling the edges of your viewport!",
                "Running security diagnostics on your active windows...",
                "Searching for rogue processes... Everything looks clean!",
                "Let's go on a little stroll together."
            ).random()
            AvatarState.SITTING -> listOf(
                "Ah, sitting down to analyze the background telemetry.",
                "Resting my legs for a moment... Code-compilation complete!",
                "Reading through the active system logs...",
                "Pondering the secrets of the digital universe."
            ).random()
            AvatarState.CHEERING -> listOf(
                "You can do this, master! Sending you maximum energy! ✨",
                "Keep going! You are making incredible progress!",
                "Celebration dance! System efficiency is at 100%!"
            ).random()
            AvatarState.CLIMBING_WALL -> listOf(
                "Climbing the firewall bounds! Wheee!",
                "Scaling the coordinate grid. Almost at the ceiling!",
                "Defying the system layout gravity!"
            ).random()
            AvatarState.CEILING_WALK -> listOf(
                "Walking upside down is my specialty! 🤸",
                "Gravity is just a suggestion in my world!",
                "Look at me, master! I'm defying physics!"
            ).random()
            AvatarState.FALLING -> listOf(
                "Aaaah! Gravity always wins!",
                "Descending gracefully! Hold on!",
                "Wheeeee! Free fall initiated!"
            ).random()
            else -> "At your service, master!"
        }
    }
}
