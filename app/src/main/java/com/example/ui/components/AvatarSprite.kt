package com.example.ui.components

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.sin

enum class AvatarState {
    IDLE, WALKING, DRAGGED, SITTING, CHEERING, CLIMBING_WALL, CEILING_WALK, FALLING
}

/** Shells whose WALKING state plays `sheets/walk_strip.png` from tools/build_strip_locomotion.py. */
internal val LOCOMOTION_STRIP_SHELLS = setOf(
    "ag_witch", "android_witch", "antigravity_shimeji", "antigravity_ta_24fps", "antigravity_ta_24fps_shimeji",
    "antigravity_witch", "antigravity_witch_24fps", "antigravity_witch_24fps_shimeji", "brook_shimeji", "c.c.", "c_c", "caitlyn_shimeji", "cc", "cc_24fps", "cc_24fps_shimeji", "chopper_shimeji",
    "cyra_shimeji", "draco_shimeji", "draco_24fps", "draco_24fps_shimeji", "ekko_shimeji", "franky_shimeji", "gojo_shimeji", "guren",
    "harry_shimeji", "hinata_shimeji", "ignis_shimeji", "jennie_shimeji", "jinbe_shimeji", "jinx_shimeji",
    "kallen", "kallen_24fps", "kallen_24fps_shimeji", "kallen_kozuki", "kallen_stadtfeld", "kaori_shimeji", "knight", "knight_shimeji", "korra_shimeji",
    "law_shimeji", "lelouch", "lisa_shimeji", "lucy", "lucy_24fps", "lucy_24fps_shimeji", "lucyna", "cyberpunk_lucy", "edgerunner_lucy",
    "lucy_lounge_12fps", "lucy_lounge_12fps_shimeji", "lucy_12fps", "lucy_12fps_shimeji", "lucy_lounge",
    "luffy_24fps", "luffy_24fps_shimeji", "luffy_gear5", "luffy_gear5_24fps", "luffy_gear5_24fps_shimeji", "gear5_luffy_24fps",
    "mel_shimeji", "menhera_shimeji",
    "nami_shimeji", "nezuko_shimeji", "pip_shimeji", "rachel_roth", "raven", "raven_24fps", "raven_24fps_shimeji", "dc_raven",
    "rei", "rei_ayanami", "rei_ayanami_24fps", "rei_ayanami_24fps_shimeji", "retro_knight", "robin_shimeji",
    "roz_shimeji", "sanji_shimeji", "sora_shimeji",
    "usopp_shimeji", "vesper_shimeji", "vi_shimeji", "viper_shimeji",
    "yor", "yor_forger", "yor_forger_24fps", "yor_forger_24fps_shimeji", "thorn_princess",
    "yoruichi", "yoruichi_24fps", "yoruichi_24fps_shimeji", "yoruichi_shihoin", "shihoin",
    "zero", "zero_lelouch", "zero_lelouch_24fps", "zero_lelouch_24fps_shimeji", "zero_two_shimeji",
    "zero_two_plugsuit_12fps", "zero_two_plugsuit_12fps_shimeji", "zero_two_plugsuit", "zero_two_combat_suit", "zero_two_suit", "code_002", "002_plugsuit",
    "zoro_shimeji"
)

/** Shells whose ALL base, custom, and couple states play 24-frame `sheets/<action>_strip.png` (or 3x8 segmented `_strip_part1..3.png`) at 24fps. */
internal val FULL_24FPS_STRIP_SHELLS = setOf(
    "draco_24fps_shimeji",
    "draco_24fps",
    "retro_knight",
    "knight_shimeji",
    "knight",
    "antigravity_ta_24fps_shimeji",
    "antigravity_ta_24fps",
    "luffy_24fps_shimeji",
    "luffy_24fps",
    "luffy_gear5_24fps_shimeji",
    "luffy_gear5_24fps",
    "gear5_luffy_24fps",
    "luffy_gear5",
    "rei_ayanami_24fps_shimeji",
    "rei_ayanami_24fps",
    "rei_ayanami",
    "rei",
    "antigravity_witch_24fps_shimeji",
    "antigravity_witch_24fps",
    "antigravity_witch",
    "android_witch",
    "ag_witch",
    "raven_24fps_shimeji",
    "raven_24fps",
    "raven",
    "dc_raven",
    "rachel_roth",
    "kallen_24fps_shimeji",
    "kallen_24fps",
    "kallen_kozuki",
    "kallen_stadtfeld",
    "kallen",
    "guren",
    "cc_24fps_shimeji",
    "cc_24fps",
    "c_c",
    "cc",
    "c.c.",
    "zero_lelouch_24fps_shimeji",
    "zero_lelouch_24fps",
    "zero_lelouch",
    "lelouch",
    "zero",
    "yor_forger_24fps_shimeji",
    "yor_forger_24fps",
    "yor_forger",
    "yor",
    "thorn_princess",
    "lucy_24fps_shimeji",
    "lucy_24fps",
    "lucy",
    "lucyna",
    "edgerunner_lucy",
    "cyberpunk_lucy",
    "lucy_lounge_12fps_shimeji",
    "lucy_lounge_12fps",
    "lucy_12fps_shimeji",
    "lucy_12fps",
    "lucy_lounge",
    "yoruichi_24fps_shimeji",
    "yoruichi_24fps",
    "yoruichi",
    "yoruichi_shihoin",
    "shihoin",
    "zero_two_plugsuit_12fps_shimeji",
    "zero_two_plugsuit_12fps",
    "zero_two_plugsuit",
    "zero_two_combat_suit",
    "zero_two_suit",
    "code_002",
    "002_plugsuit"
)

/** Shells whose full-sequence sprite strips play at exact 12.00 FPS (12 frames over 1000ms). */
internal val FULL_12FPS_STRIP_SHELLS = setOf(
    "lucy_lounge_12fps_shimeji",
    "lucy_lounge_12fps",
    "lucy_12fps_shimeji",
    "lucy_12fps",
    "lucy_lounge"
)

/** Shells whose full-sequence sprite strips play at variable 8, 10, or 12 FPS (1000ms per action loop). */
internal val ZERO_TWO_VARIABLE_STRIP_SHELLS = setOf(
    "zero_two_plugsuit_12fps_shimeji",
    "zero_two_plugsuit_12fps",
    "zero_two_plugsuit",
    "zero_two_combat_suit",
    "zero_two_suit",
    "code_002",
    "002_plugsuit"
)

/** Matches the 110ms frame delay of the generated walk.gif used by Electron. */
internal const val WALK_STRIP_FRAME_MS = 110L

/** Exact ~24fps (41.67ms) frame step for 24-frame horizontal sprite strips. */
internal const val FULL_24FPS_FRAME_MS = 42L

/** Exact ~12fps (83.33ms) frame step for 12-frame horizontal sprite strips. */
internal const val FULL_12FPS_FRAME_MS = 83L

/** Exact 10fps (100.0ms) frame step for 10-frame horizontal sprite strips. */
internal const val FULL_10FPS_FRAME_MS = 100L

/** Exact 8fps (125.0ms) frame step for 8-frame horizontal sprite strips. */
internal const val FULL_8FPS_FRAME_MS = 125L

/**
 * Resolves `(assetDirectory, stripActionKey)` for full-24fps shells (and Duo couple vignettes
 * where one partner is a full-24fps shell), returning `null` for standard 6/8-frame shells.
 */
internal fun resolve24FpsStripPlacement(
    shellId: String,
    state: AvatarState,
    customFrameIndex: Int? = null,
    customActionName: String? = null,
    duoPartnerShellId: String? = null
): Pair<String, String>? {
    val normShellId = CharacterAssets.playbackId(shellId.trim().lowercase())
    val normPartnerId = duoPartnerShellId?.trim()?.lowercase()?.let(CharacterAssets::playbackId)
    val normAction = customActionName?.trim()

    if (normPartnerId != null && normPartnerId in FULL_24FPS_STRIP_SHELLS &&
        !normAction.isNullOrBlank() &&
        (normAction.startsWith("couple_") || normAction.startsWith("duo_") || normAction.startsWith("trio_")) &&
        !normAction.endsWith(".png")
    ) {
        val partnerAssetDir = CompanionShell.find(normPartnerId).assetDirectory ?: "draco_24fps"
        return partnerAssetDir to normAction
    }

    if (normShellId !in FULL_24FPS_STRIP_SHELLS) return null
    val assetDir = CompanionShell.find(normShellId).assetDirectory ?: "draco_24fps"

    if (!normAction.isNullOrBlank()) {
        if (normAction.endsWith(".png")) return null
        return assetDir to normAction
    }

    val stripKey = when (customFrameIndex) {
        15, 16, 17 -> "peek"
        18, 19 -> "landing"
        20, 21 -> "crawl"
        22 -> "fall"
        26, 27, 28, 29 -> "jump"
        33 -> "sleep"
        34, 35, 36, 37 -> if (assetDir in setOf("knight", "antigravity_ta_24fps", "luffy_24fps", "luffy_gear5_24fps", "rei_ayanami_24fps", "antigravity_witch_24fps", "raven_24fps", "kallen_24fps", "cc_24fps", "zero_lelouch_24fps", "yor_forger_24fps", "lucy_24fps", "lucy_lounge_12fps", "yoruichi_24fps", "zero_two_plugsuit_12fps")) "meat" else "eat"
        38, 39, 40, 41 -> "special"
        47 -> "blush"
        48 -> "star_eyes"
        else -> when (state) {
            AvatarState.IDLE -> "idle"
            AvatarState.WALKING -> "walk"
            AvatarState.SITTING -> "sit"
            AvatarState.CHEERING -> "cheer"
            AvatarState.CLIMBING_WALL -> "climb"
            AvatarState.CEILING_WALK -> "ceiling"
            AvatarState.DRAGGED -> "dragged"
            AvatarState.FALLING -> "balloon"
        }
    }
    return assetDir to stripKey
}

@Composable
fun AvatarSprite(
    state: AvatarState,
    modifier: Modifier = Modifier,
    characterName: String = "Luffy",
    shellId: String = "luffy_shimeji",
    animationFrame: Int = 0,
    isFacingRight: Boolean = false,
    rotationDegrees: Float = 0f,
    sizeScale: Float = 1.0f,
    squashStretchX: Float = 1.0f,
    squashStretchY: Float = 1.0f,
    customFrameIndex: Int? = null,
    customActionName: String? = null,
    duoPartnerShellId: String? = null
) {
    val context = LocalContext.current
    val shell = remember(shellId) { CompanionShell.find(shellId) }
    val resolvedShellId = shell.id

    val assetName = remember(state, animationFrame, isFacingRight, customFrameIndex, customActionName, resolvedShellId) {
        if (!customActionName.isNullOrBlank()) {
            if (customActionName.endsWith(".png")) {
                customActionName
            } else {
                val lookupKey = when {
                    resolvedShellId == "harry_shimeji" && customActionName == "expelliarmus" -> "special"
                    resolvedShellId == "draco_shimeji" && customActionName == "serpensortia" -> "special"
                    else -> customActionName
                }
                val customFrames = CompanionActionRegistry.getActionsForShell(resolvedShellId)
                    .firstOrNull { it.key == lookupKey }
                    ?.customActionFrames
                if (!customFrames.isNullOrEmpty()) {
                    customFrames[animationFrame.coerceAtLeast(0) % customFrames.size]
                } else {
                    "$customActionName.png"
                }
            }
        } else if (customFrameIndex != null && customFrameIndex > 0) {
            val resolvedIndex = when (resolvedShellId) {
                "luffy_shimeji" -> LuffyFrameMapper.mapFrame(customFrameIndex, state)
                "zero_two_shimeji" -> ZeroTwoFrameMapper.mapFrame(customFrameIndex, state)
                "antigravity_shimeji" -> AntigravityFrameMapper.mapFrame(customFrameIndex, state)
                "gojo_shimeji" -> GojoFrameMapper.mapFrame(customFrameIndex, state)
                "roz_shimeji" -> RozFrameMapper.mapFrame(customFrameIndex, state)
                "jennie_shimeji" -> JennieFrameMapper.mapFrame(customFrameIndex, state)
                "lisa_shimeji" -> LisaFrameMapper.mapFrame(customFrameIndex, state)
                "pip_shimeji" -> PipFrameMapper.mapFrame(customFrameIndex, state)
                "chopper_shimeji" -> ChopperFrameMapper.mapFrame(customFrameIndex, state)
                "nami_shimeji" -> NamiFrameMapper.mapFrame(customFrameIndex, state)
                "sanji_shimeji" -> SanjiFrameMapper.mapFrame(customFrameIndex, state)
                "usopp_shimeji" -> UsoppFrameMapper.mapFrame(customFrameIndex, state)
                "franky_shimeji" -> FrankyFrameMapper.mapFrame(customFrameIndex, state)
                "brook_shimeji" -> BrookFrameMapper.mapFrame(customFrameIndex, state)
                "jinbe_shimeji" -> JinbeFrameMapper.mapFrame(customFrameIndex, state)
                "robin_shimeji" -> RobinFrameMapper.mapFrame(customFrameIndex, state)
                "sora_shimeji" -> SoraFrameMapper.mapFrame(customFrameIndex, state)
                "cyra_shimeji" -> CyraFrameMapper.mapFrame(customFrameIndex, state)
                "viper_shimeji" -> ViperFrameMapper.mapFrame(customFrameIndex, state)
                "hinata_shimeji" -> HinataFrameMapper.mapFrame(customFrameIndex, state)
                "vesper_shimeji" -> VesperFrameMapper.mapFrame(customFrameIndex, state)
                "ignis_shimeji" -> IgnisFrameMapper.mapFrame(customFrameIndex, state)
                "draco_shimeji", "draco_24fps_shimeji" -> DracoFrameMapper.mapFrame(customFrameIndex, state)
                "antigravity_ta_24fps_shimeji", "antigravity_ta_24fps" -> AntigravityTaFrameMapper.mapFrame(customFrameIndex, state)
                "luffy_24fps_shimeji", "luffy_24fps" -> Luffy24FpsFrameMapper.mapFrame(customFrameIndex, state)
                "luffy_gear5_24fps_shimeji", "luffy_gear5_24fps", "gear5_luffy_24fps", "luffy_gear5" -> LuffyGear524FpsFrameMapper.mapFrame(customFrameIndex, state)
                "rei_ayanami_24fps_shimeji", "rei_ayanami_24fps", "rei_ayanami", "rei" -> ReiAyanami24FpsFrameMapper.mapFrame(customFrameIndex, state)
                "antigravity_witch_24fps_shimeji", "antigravity_witch_24fps", "antigravity_witch", "android_witch", "ag_witch" -> AntigravityWitch24FpsFrameMapper.mapFrame(customFrameIndex, state)
                "raven_24fps_shimeji", "raven_24fps", "raven", "dc_raven", "rachel_roth" -> Raven24FpsFrameMapper.mapFrame(customFrameIndex, state)
                "kallen_24fps_shimeji", "kallen_24fps", "kallen_kozuki", "kallen_stadtfeld", "kallen", "guren" -> Kallen24FpsFrameMapper.mapFrame(customFrameIndex, state)
                "cc_24fps_shimeji", "cc_24fps", "c_c", "cc", "c.c." -> Cc24FpsFrameMapper.mapFrame(customFrameIndex, state)
                "zero_lelouch_24fps_shimeji", "zero_lelouch_24fps", "zero_lelouch", "lelouch", "zero" -> ZeroLelouch24FpsFrameMapper.mapFrame(customFrameIndex, state)
                "yor_forger_24fps_shimeji", "yor_forger_24fps", "yor_forger", "yor", "thorn_princess" -> YorForger24FpsFrameMapper.mapFrame(customFrameIndex, state)
                "lucy_24fps_shimeji", "lucy_24fps", "lucy", "lucyna", "edgerunner_lucy", "cyberpunk_lucy" -> Lucy24FpsFrameMapper.mapFrame(customFrameIndex, state)
                "lucy_lounge_12fps_shimeji", "lucy_lounge_12fps", "lucy_12fps_shimeji", "lucy_12fps", "lucy_lounge" -> LucyLounge12FpsFrameMapper.mapFrame(customFrameIndex, state)
                "yoruichi_24fps_shimeji", "yoruichi_24fps", "yoruichi", "yoruichi_shihoin", "shihoin" -> Yoruichi24FpsFrameMapper.mapFrame(customFrameIndex, state)
                "zero_two_plugsuit_12fps_shimeji", "zero_two_plugsuit_12fps", "zero_two_plugsuit", "zero_two_combat_suit", "zero_two_suit", "code_002", "002_plugsuit" -> ZeroTwoPlugsuit12FpsFrameMapper.mapFrame(customFrameIndex, state)
                "harry_shimeji" -> HarryFrameMapper.mapFrame(customFrameIndex, state)
                "kaori_shimeji" -> KaoriFrameMapper.mapFrame(customFrameIndex, state)
                "korra_shimeji" -> KorraFrameMapper.mapFrame(customFrameIndex, state)
                else -> customFrameIndex
            }
            "shime$resolvedIndex.png"
        } else {
            when (resolvedShellId) {
                "luffy_shimeji" -> {
                    val luffyFrame = LuffyFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$luffyFrame.png"
                }
                "zero_two_shimeji" -> {
                    val ztFrame = ZeroTwoFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$ztFrame.png"
                }
                "antigravity_shimeji" -> {
                    val agFrame = AntigravityFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$agFrame.png"
                }
                "gojo_shimeji" -> {
                    val gojoFrame = GojoFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$gojoFrame.png"
                }
                "roz_shimeji" -> {
                    val rozFrame = RozFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$rozFrame.png"
                }
                "jennie_shimeji" -> {
                    val jennieFrame = JennieFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$jennieFrame.png"
                }
                "lisa_shimeji" -> {
                    val lisaFrame = LisaFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$lisaFrame.png"
                }
                "pip_shimeji" -> {
                    val pipFrame = PipFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$pipFrame.png"
                }
                "chopper_shimeji" -> {
                    val chopperFrame = ChopperFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$chopperFrame.png"
                }
                "nami_shimeji" -> {
                    val namiFrame = NamiFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$namiFrame.png"
                }
                "sanji_shimeji" -> {
                    val sanjiFrame = SanjiFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$sanjiFrame.png"
                }
                "usopp_shimeji" -> {
                    val usoppFrame = UsoppFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$usoppFrame.png"
                }
                "franky_shimeji" -> {
                    val frankyFrame = FrankyFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$frankyFrame.png"
                }
                "brook_shimeji" -> {
                    val brookFrame = BrookFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$brookFrame.png"
                }
                "jinbe_shimeji" -> {
                    val jinbeFrame = JinbeFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$jinbeFrame.png"
                }
                "robin_shimeji" -> {
                    val robinFrame = RobinFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$robinFrame.png"
                }
                "sora_shimeji" -> {
                    val soraFrame = SoraFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$soraFrame.png"
                }
                "cyra_shimeji" -> {
                    val cyraFrame = CyraFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$cyraFrame.png"
                }
                "viper_shimeji" -> {
                    val viperFrame = ViperFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$viperFrame.png"
                }
                "hinata_shimeji" -> {
                    val hinataFrame = HinataFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$hinataFrame.png"
                }
                "law_shimeji" -> {
                    val lawFrame = LawFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$lawFrame.png"
                }
                "nezuko_shimeji" -> {
                    val nezukoFrame = NezukoFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$nezukoFrame.png"
                }
                "vesper_shimeji" -> {
                    val vesperFrame = VesperFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$vesperFrame.png"
                }
                "ignis_shimeji" -> {
                    val ignisFrame = IgnisFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$ignisFrame.png"
                }
                "draco_shimeji", "draco_24fps_shimeji" -> {
                    val dracoFrame = DracoFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$dracoFrame.png"
                }
                "antigravity_ta_24fps_shimeji", "antigravity_ta_24fps" -> {
                    val taFrame = AntigravityTaFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$taFrame.png"
                }
                "luffy_24fps_shimeji", "luffy_24fps" -> {
                    val luffy24Frame = Luffy24FpsFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$luffy24Frame.png"
                }
                "luffy_gear5_24fps_shimeji", "luffy_gear5_24fps", "gear5_luffy_24fps", "luffy_gear5" -> {
                    val g5Frame = LuffyGear524FpsFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$g5Frame.png"
                }
                "rei_ayanami_24fps_shimeji", "rei_ayanami_24fps", "rei_ayanami", "rei" -> {
                    val reiFrame = ReiAyanami24FpsFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$reiFrame.png"
                }
                "antigravity_witch_24fps_shimeji", "antigravity_witch_24fps", "antigravity_witch", "android_witch", "ag_witch" -> {
                    val witchFrame = AntigravityWitch24FpsFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$witchFrame.png"
                }
                "raven_24fps_shimeji", "raven_24fps", "raven", "dc_raven", "rachel_roth" -> {
                    val ravenFrame = Raven24FpsFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$ravenFrame.png"
                }
                "kallen_24fps_shimeji", "kallen_24fps", "kallen_kozuki", "kallen_stadtfeld", "kallen", "guren" -> {
                    val kallenFrame = Kallen24FpsFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$kallenFrame.png"
                }
                "cc_24fps_shimeji", "cc_24fps", "c_c", "cc", "c.c." -> {
                    val ccFrame = Cc24FpsFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$ccFrame.png"
                }
                "zero_lelouch_24fps_shimeji", "zero_lelouch_24fps", "zero_lelouch", "lelouch", "zero" -> {
                    val zeroFrame = ZeroLelouch24FpsFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$zeroFrame.png"
                }
                "yor_forger_24fps_shimeji", "yor_forger_24fps", "yor_forger", "yor", "thorn_princess" -> {
                    val yorFrame = YorForger24FpsFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$yorFrame.png"
                }
                "lucy_24fps_shimeji", "lucy_24fps", "lucy", "lucyna", "edgerunner_lucy", "cyberpunk_lucy" -> {
                    val lucyFrame = Lucy24FpsFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$lucyFrame.png"
                }
                "lucy_lounge_12fps_shimeji", "lucy_lounge_12fps", "lucy_12fps_shimeji", "lucy_12fps", "lucy_lounge" -> {
                    val lucy12Frame = LucyLounge12FpsFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$lucy12Frame.png"
                }
                "yoruichi_24fps_shimeji", "yoruichi_24fps", "yoruichi", "yoruichi_shihoin", "shihoin" -> {
                    val yoruichiFrame = Yoruichi24FpsFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$yoruichiFrame.png"
                }
                "zero_two_plugsuit_12fps_shimeji", "zero_two_plugsuit_12fps", "zero_two_plugsuit", "zero_two_combat_suit", "zero_two_suit", "code_002", "002_plugsuit" -> {
                    val ztSuitFrame = ZeroTwoPlugsuit12FpsFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$ztSuitFrame.png"
                }
                "harry_shimeji" -> {
                    val harryFrame = HarryFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$harryFrame.png"
                }
                "kaori_shimeji" -> {
                    val kaoriFrame = KaoriFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$kaoriFrame.png"
                }
                "korra_shimeji" -> {
                    val korraFrame = KorraFrameMapper.getFallbackFrameForState(state, animationFrame, isFacingRight)
                    "shime$korraFrame.png"
                }
                else -> {
                when (state) {
                    AvatarState.WALKING -> {
                        // Pure side-stride sequence: 2, 3 (alternating strides without camera-facing frame 1)
                        val walkCycle = listOf(2, 3)
                        val frameNumber = walkCycle[animationFrame.coerceAtLeast(0) % walkCycle.size]
                        "shime$frameNumber.png"
                    }
                    AvatarState.CLIMBING_WALL -> {
                        // Standard Shimeji wall climbing: shime12 to shime14 (12, 13, 14, 13)
                        val climbCycle = listOf(12, 13, 14, 13)
                        val frameNumber = climbCycle[animationFrame.coerceAtLeast(0) % climbCycle.size]
                        "shime$frameNumber.png"
                    }
                    AvatarState.CEILING_WALK -> {
                        // Standard Shimeji ceiling walking: shime23 to shime25 (23, 24, 25, 24)
                        val ceilingCycle = listOf(23, 24, 25, 24)
                        val frameNumber = ceilingCycle[animationFrame.coerceAtLeast(0) % ceilingCycle.size]
                        "shime$frameNumber.png"
                    }
                    AvatarState.DRAGGED -> {
                        // Wiggling legs while held in space: shime5 to shime7
                        val frameNumber = (animationFrame % 3) + 5
                        "shime$frameNumber.png"
                    }
                    AvatarState.FALLING -> {
                        // Canonical Shimeji falling pose (actions.xml line 235: shime4.png, bounce impact: 18, 19)
                        val fallCycle = listOf(4, 4, 18, 19)
                        val frameNumber = fallCycle[animationFrame.coerceAtLeast(0) % fallCycle.size]
                        "shime$frameNumber.png"
                    }
                    AvatarState.SITTING -> {
                        // Seated rest pose: shime11, shime30, shime31, shime32, shime33 (never climb frames 12..14)
                        val sitCycle = listOf(11, 30, 31, 32, 33, 31)
                        val frameNumber = sitCycle[animationFrame.coerceAtLeast(0) % sitCycle.size]
                        "shime$frameNumber.png"
                    }
                    AvatarState.CHEERING -> {
                        // Cheering celebration: shime42 to shime45
                        val frameNumber = (animationFrame % 4) + 42
                        "shime$frameNumber.png"
                    }
                    AvatarState.IDLE -> {
                        // Standing idle: shime1
                        "shime1.png"
                    }
                }
            }
        }
    }
}

    val scaleModifier = remember(state, isFacingRight, rotationDegrees, squashStretchX, squashStretchY, customActionName) {
        val isCoupleVignette = customActionName?.let {
            it.startsWith("couple_") || it.startsWith("duo_") || it.startsWith("trio_")
        } == true
        val baseScaleX = when {
            isCoupleVignette -> 1f // Combined multi-character couple/duo/trio vignettes should not be horizontally mirrored
            state == AvatarState.CLIMBING_WALL -> 1f // Native pre-oriented assets facing the wall
            state == AvatarState.CEILING_WALK -> if (isFacingRight) -1f else 1f
            else -> if (isFacingRight) -1f else 1f
        }
        val rotZ = if (rotationDegrees != 0f) rotationDegrees else {
            when (state) {
                AvatarState.CLIMBING_WALL, AvatarState.CEILING_WALK -> 0f // Pre-oriented inside assets
                else -> 0f
            }
        }
        Modifier.graphicsLayer(
            scaleX = baseScaleX * squashStretchX,
            scaleY = squashStretchY,
            rotationZ = rotZ
        )
    }

    // Full-state 24fps strip playback (prefers GPU-safe 3x8 2048x256 third-strips when present, falling back to 1x24 strip) + standard walk strip cycle.
    val normShellId = remember(shellId) { CharacterAssets.playbackId(shellId.trim().lowercase()) }
    val targetStripFps = remember(normShellId, shell) {
        if (normShellId in FULL_12FPS_STRIP_SHELLS || shell.assetDirectory == "lucy_lounge_12fps") 12L else 24L
    }
    val full24Placement = remember(normShellId, state, customFrameIndex, customActionName, duoPartnerShellId) {
        resolve24FpsStripPlacement(normShellId, state, customFrameIndex, customActionName, duoPartnerShellId)
    }
    val activeSegmentedStrips = remember(full24Placement) {
        if (full24Placement != null) {
            SpriteAtlasCache.getSegmented24FpsStrips(context, full24Placement.first, full24Placement.second)
        } else {
            null
        }
    }
    val isStaticRestThumbnail = state == AvatarState.IDLE &&
        customFrameIndex == 1 &&
        animationFrame == 0 &&
        customActionName.isNullOrBlank()
    if (!activeSegmentedStrips.isNullOrEmpty()) {
        val totalFrames = activeSegmentedStrips.sumOf { it.frameCount }.coerceAtLeast(1)
        val effectiveStripFps = if (normShellId in ZERO_TWO_VARIABLE_STRIP_SHELLS || shell.assetDirectory == "zero_two_plugsuit_12fps") {
            totalFrames.toLong()
        } else {
            targetStripFps
        }
        val frameStepMs = when {
            effectiveStripFps <= 8L -> FULL_8FPS_FRAME_MS
            effectiveStripFps <= 10L -> FULL_10FPS_FRAME_MS
            effectiveStripFps <= 12L -> FULL_12FPS_FRAME_MS
            else -> FULL_24FPS_FRAME_MS
        }
        val stripFrame by produceState(initialValue = 0, activeSegmentedStrips, effectiveStripFps, isStaticRestThumbnail) {
            if (isStaticRestThumbnail) {
                value = 0
                return@produceState
            }
            val startMs = android.os.SystemClock.uptimeMillis()
            while (true) {
                kotlinx.coroutines.delay(frameStepMs)
                val elapsedMs = (android.os.SystemClock.uptimeMillis() - startMs).coerceAtLeast(0L)
                val nextIdx = ((elapsedMs * effectiveStripFps) / 1000L).toInt() % totalFrames
                if (value != nextIdx) {
                    value = nextIdx
                }
            }
        }
        Canvas(modifier = modifier.then(scaleModifier).size((120 * sizeScale).dp)) {
            var remaining = stripFrame
            var chosenPart = activeSegmentedStrips.first()
            for (part in activeSegmentedStrips) {
                if (remaining < part.frameCount) {
                    chosenPart = part
                    break
                }
                remaining -= part.frameCount
            }
            val cell = chosenPart.cellSize
            val localIdx = remaining.coerceIn(0, (chosenPart.frameCount - 1).coerceAtLeast(0))
            val side = minOf(size.width, size.height).toInt()
            drawImage(
                image = chosenPart.image,
                srcOffset = androidx.compose.ui.unit.IntOffset(localIdx * cell, 0),
                srcSize = androidx.compose.ui.unit.IntSize(cell, cell),
                dstOffset = androidx.compose.ui.unit.IntOffset(((size.width - side) / 2f).toInt(), (size.height - side).toInt()),
                dstSize = androidx.compose.ui.unit.IntSize(side, side),
                filterQuality = FilterQuality.High
            )
        }
        return
    }
    val activeStrip = remember(shell, state, customFrameIndex, customActionName, full24Placement, normShellId) {
        if (full24Placement != null) {
            SpriteAtlasCache.getLocomotionStrip(context, full24Placement.first, full24Placement.second)
        } else if (state == AvatarState.WALKING &&
            normShellId in LOCOMOTION_STRIP_SHELLS &&
            customActionName.isNullOrBlank() &&
            (customFrameIndex == null || customFrameIndex in listOf(1, 2, 3))
        ) {
            SpriteAtlasCache.getLocomotionStrip(context, shell.assetDirectory ?: "", "walk")
        } else {
            null
        }
    }
    if (activeStrip != null) {
        val isExact24Fps = full24Placement != null
        val effectiveStripFps = if (normShellId in ZERO_TWO_VARIABLE_STRIP_SHELLS || shell.assetDirectory == "zero_two_plugsuit_12fps") {
            activeStrip.frameCount.coerceAtLeast(1).toLong()
        } else {
            targetStripFps
        }
        val stripFrameDelayMs = if (isExact24Fps) {
            when {
                effectiveStripFps <= 8L -> FULL_8FPS_FRAME_MS
                effectiveStripFps <= 10L -> FULL_10FPS_FRAME_MS
                effectiveStripFps <= 12L -> FULL_12FPS_FRAME_MS
                else -> FULL_24FPS_FRAME_MS
            }
        } else {
            (WALK_STRIP_FRAME_MS * 8L / activeStrip.frameCount.coerceAtLeast(1)).coerceIn(36L, WALK_STRIP_FRAME_MS)
        }
        val stripFrame by produceState(initialValue = 0, activeStrip, stripFrameDelayMs, isExact24Fps, effectiveStripFps, isStaticRestThumbnail) {
            val frameTotal = activeStrip.frameCount.coerceAtLeast(1)
            if (isStaticRestThumbnail) {
                value = 0
                return@produceState
            }
            if (isExact24Fps) {
                val startMs = android.os.SystemClock.uptimeMillis()
                while (true) {
                    kotlinx.coroutines.delay(stripFrameDelayMs)
                    val elapsedMs = (android.os.SystemClock.uptimeMillis() - startMs).coerceAtLeast(0L)
                    val nextIdx = ((elapsedMs * effectiveStripFps) / 1000L).toInt() % frameTotal
                    if (value != nextIdx) {
                        value = nextIdx
                    }
                }
            } else {
                while (true) {
                    kotlinx.coroutines.delay(stripFrameDelayMs)
                    value = (value + 1) % frameTotal
                }
            }
        }
        Canvas(modifier = modifier.then(scaleModifier).size((120 * sizeScale).dp)) {
            val cell = activeStrip.cellSize
            val side = minOf(size.width, size.height).toInt()
            drawImage(
                image = activeStrip.image,
                srcOffset = androidx.compose.ui.unit.IntOffset(stripFrame * cell, 0),
                srcSize = androidx.compose.ui.unit.IntSize(cell, cell),
                dstOffset = androidx.compose.ui.unit.IntOffset(((size.width - side) / 2f).toInt(), (size.height - side).toInt()),
                dstSize = androidx.compose.ui.unit.IntSize(side, side),
                filterQuality = FilterQuality.High
            )
        }
        return
    }

    val spriteSheetBitmap = remember(shell) {
        if (shell.type == ShellType.SPRITE_SHEET) {
            loadSpriteSheet(context, shell.assetDirectory ?: "luffy")
        } else {
            null
        }
    }

    val frameIndex = remember(assetName) {
        assetName.replace("shime", "").replace(".png", "").toIntOrNull() ?: 1
    }

    val assetBitmap = remember(assetName, shell, customActionName) {
        if (shell.type == ShellType.SPRITE_PNG ||
            (shell.type == ShellType.PROCEDURAL_KNIGHT && !shell.assetDirectory.isNullOrBlank()) ||
            !customActionName.isNullOrBlank()
        ) {
            loadAssetBitmap(context, shell.assetDirectory ?: "aria", assetName)
        } else {
            null
        }
    }

    if (!customActionName.isNullOrBlank() && assetBitmap != null) {
        val imageBitmap = remember(assetBitmap) { assetBitmap.asImageBitmap() }
        Image(
            bitmap = imageBitmap,
            contentDescription = "$characterName AI Companion",
            modifier = modifier.then(scaleModifier).size((120 * sizeScale).dp)
        )
    } else if (shell.type == ShellType.SPRITE_SHEET) {
        if (spriteSheetBitmap != null) {
            val imageBitmap = remember(spriteSheetBitmap) { spriteSheetBitmap.asImageBitmap() }
            Canvas(
                modifier = modifier
                    .then(scaleModifier)
                    .size((120 * sizeScale).dp)
            ) {
                val is6x6 = shell.id in listOf(
                    "luffy_shimeji", "zero_two_shimeji", "antigravity_shimeji", "gojo_shimeji",
                    "roz_shimeji", "jennie_shimeji", "lisa_shimeji", "pip_shimeji", "chopper_shimeji",
                    "nami_shimeji", "sanji_shimeji", "usopp_shimeji", "franky_shimeji",
                    "brook_shimeji", "jinbe_shimeji",
                    "sora_shimeji", "cyra_shimeji", "viper_shimeji", "hinata_shimeji"
                )
                val cols = if (is6x6) 6 else 8
                val rows = if (is6x6) 6 else 8
                val maxFrames = cols * rows
                
                val frameWidthFloat = spriteSheetBitmap.width.toFloat() / cols
                val frameHeightFloat = spriteSheetBitmap.height.toFloat() / rows
                val frameWidth = frameWidthFloat.toInt()
                val frameHeight = frameHeightFloat.toInt()
                
                val index = ((frameIndex - 1) % maxFrames + maxFrames) % maxFrames
                
                val col = index % cols
                val row = index / cols
                val x = (col * frameWidthFloat).toInt()
                val y = (row * frameHeightFloat).toInt()
                
                val finalX = x.coerceIn(0, spriteSheetBitmap.width - frameWidth)
                val finalY = y.coerceIn(0, spriteSheetBitmap.height - frameHeight)

                // Dynamically detect frame bounding box to crop tightly and center Luffy perfectly in his frame container
                val cacheKey = "${shell.id}_${index}"
                val bounds = getCachedSpriteBounds(spriteSheetBitmap, finalX, finalY, frameWidth, frameHeight, cacheKey)

                val scale = minOf(size.width / frameWidth.toFloat(), size.height / frameHeight.toFloat())
                val w_scaled = bounds.width * scale
                val h_scaled = bounds.height * scale
                
                val x_pos = (size.width - w_scaled) / 2f
                val y_pos = (bounds.y * scale).coerceIn(0f, (size.height - h_scaled).coerceAtLeast(0f))

                drawImage(
                    image = imageBitmap,
                    srcOffset = androidx.compose.ui.unit.IntOffset(finalX + bounds.x, finalY + bounds.y),
                    srcSize = androidx.compose.ui.unit.IntSize(bounds.width, bounds.height),
                    dstOffset = androidx.compose.ui.unit.IntOffset(x_pos.toInt(), y_pos.toInt()),
                    dstSize = androidx.compose.ui.unit.IntSize(w_scaled.toInt(), h_scaled.toInt())
                )
            }
        } else {
            // Elegant, layout-stable empty box of the exact same size to avoid structural jerking
            Box(modifier = modifier.size((120 * sizeScale).dp))
        }
    } else if (shell.type == ShellType.SPRITE_PNG || (shell.type == ShellType.PROCEDURAL_KNIGHT && assetBitmap != null)) {
        if (assetBitmap != null) {
            val imageBitmap = remember(assetBitmap) { assetBitmap.asImageBitmap() }
            Image(
                bitmap = imageBitmap,
                contentDescription = "$characterName AI Companion",
                modifier = modifier.then(scaleModifier).size((120 * sizeScale).dp)
            )
        } else {
            // Elegant, layout-stable empty box of the exact same size to avoid structural jerking
            Box(modifier = modifier.size((120 * sizeScale).dp))
        }
    } else {
        // Procedural vector-based shells
        val infiniteTransition = rememberInfiniteTransition(label = "AvatarAnim")
        val idlescale by infiniteTransition.animateFloat(
            initialValue = 0f,
            targetValue = 2f,
            animationSpec = infiniteRepeatable(
                animation = tween(1200, easing = LinearEasing),
                repeatMode = RepeatMode.Reverse
            ),
            label = "Bobbing"
        )

        val hairSway by infiniteTransition.animateFloat(
            initialValue = -3f,
            targetValue = 3f,
            animationSpec = infiniteRepeatable(
                animation = tween(1800, easing = EaseInOutQuad),
                repeatMode = RepeatMode.Reverse
            ),
            label = "HairSway"
        )

        Canvas(modifier = modifier.then(scaleModifier).size((120 * sizeScale).dp)) {
            val width = size.width
            val height = size.height

            val cx = width / 2f
            val cy = height / 2f + 5f

            scale(scaleX = sizeScale, scaleY = sizeScale, pivot = Offset(cx, cy)) {
                // Adjust vertical bobbing based on state
                val bobOffsetY = when (state) {
                    AvatarState.IDLE -> idlescale
                    AvatarState.CHEERING -> -idlescale
                    AvatarState.SITTING -> 4f
                    else -> 0f
                }

                with(shell) {
                    render(
                        state = state,
                        animationFrame = animationFrame,
                        idlescale = idlescale,
                        hairSway = hairSway,
                        cx = cx,
                        cy = cy,
                        bobOffsetY = bobOffsetY,
                        height = height
                    )
                }
            }
        }
    }
}

private fun getCachedSpriteBounds(
    bitmap: Bitmap,
    cellX: Int,
    cellY: Int,
    cellW: Int,
    cellH: Int,
    key: String
): SpriteBounds {
    return SpriteAtlasCache.getSpriteBounds(bitmap, cellX, cellY, cellW, cellH, key)
}

private fun loadAssetBitmap(context: Context, characterName: String, assetName: String): Bitmap? {
    return SpriteAtlasCache.getAssetBitmap(context, characterName, assetName)?.first
}

private fun loadSpriteSheet(context: Context, characterName: String): Bitmap? {
    return SpriteAtlasCache.getSpriteSheet(context, characterName)?.first
}
