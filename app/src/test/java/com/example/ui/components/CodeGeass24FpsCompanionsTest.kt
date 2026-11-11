package com.example.ui.components

import com.example.tinyavatar.TinyAvatarAnimationPipeline
import com.example.tinyavatar.TinyAvatarBehaviorEngine
import com.example.ui.components.overlay.CompanionLighting
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.File
import javax.imageio.ImageIO

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class CodeGeass24FpsCompanionsTest {

    private val coreActions = listOf(
        "idle", "walk", "run", "dash", "sit", "meat", "meat_feast", "sleep",
        "jump", "fall", "landing", "climb", "crawl", "ceiling", "peek",
        "dragged", "balloon", "cheer", "blush", "star_eyes", "special"
    )

    private val kallenSignatureActions = listOf(
        "guren_cockpit_boarding", "radiant_wave_surger", "guren_seiten_wings",
        "slash_harken_anchor", "black_knights_salute", "ashford_tsundere_blush",
        "knife_cqc_stance", "victory_peace_wink",
        "duo_kallen_zero_knight_oath", "duo_kallen_zero_tactical_sortie",
        "duo_kallen_cc_pizza_tussle", "duo_kallen_cc_crimson_witch_sortie",
        "trio_black_knights_command", "trio_ashford_pizza_party", "trio_geass_miracle_finale"
    )

    private val ccSignatureActions = listOf(
        "pizza_hut_feast_box", "cheese_kun_cuddle", "geass_contract_sigil",
        "zero_disguise_cape", "thought_elevator_float", "immortal_witch_tease",
        "akasha_sword_prayer", "empress_hair_sway",
        "duo_cc_zero_geass_contract", "duo_cc_zero_pizza_banter",
        "duo_kallen_cc_pizza_tussle", "duo_kallen_cc_crimson_witch_sortie",
        "trio_black_knights_command", "trio_ashford_pizza_party", "trio_geass_miracle_finale"
    )

    private val zeroLelouchSignatureActions = listOf(
        "geass_absolute_command", "zero_mask_reveal", "shinkiro_cockpit_command",
        "black_knights_miracle_cape", "checkmate_king_piece", "absolute_defense_shield",
        "theatrical_zero_laugh", "ashford_strategist_tea",
        "duo_kallen_zero_knight_oath", "duo_kallen_zero_tactical_sortie",
        "duo_cc_zero_geass_contract", "duo_cc_zero_pizza_banter",
        "trio_black_knights_command", "trio_ashford_pizza_party", "trio_geass_miracle_finale"
    )

    @Test
    fun shellRegistry_resolvesAllThreeCodeGeassCompanionsAndAliases() {
        val kallen = CompanionShellRegistry.find("kallen_24fps_shimeji")
        assertEquals("kallen_24fps_shimeji", kallen.id)
        assertEquals("kallen_24fps", kallen.assetDirectory)
        assertEquals(ShellType.SPRITE_SHEET, kallen.type)
        for (alias in listOf("kallen_24fps", "kallen_kozuki", "kallen_stadtfeld", "kallen", "guren", "  GUREN  ")) {
            assertEquals(kallen.id, CompanionShellRegistry.find(alias).id)
        }

        val cc = CompanionShellRegistry.find("cc_24fps_shimeji")
        assertEquals("cc_24fps_shimeji", cc.id)
        assertEquals("cc_24fps", cc.assetDirectory)
        assertEquals(ShellType.SPRITE_SHEET, cc.type)
        for (alias in listOf("cc_24fps", "c_c", "cc", "c.c.", "  C.C.  ")) {
            assertEquals(cc.id, CompanionShellRegistry.find(alias).id)
        }

        val zero = CompanionShellRegistry.find("zero_lelouch_24fps_shimeji")
        assertEquals("zero_lelouch_24fps_shimeji", zero.id)
        assertEquals("zero_lelouch_24fps", zero.assetDirectory)
        assertEquals(ShellType.SPRITE_SHEET, zero.type)
        for (alias in listOf("zero_lelouch_24fps", "zero_lelouch", "lelouch", "zero", "  ZERO  ")) {
            assertEquals(zero.id, CompanionShellRegistry.find(alias).id)
        }

        val allIds = CompanionShellRegistry.getAllShells().map { it.id }
        assertTrue(allIds.contains("kallen_24fps_shimeji"))
        assertTrue(allIds.contains("cc_24fps_shimeji"))
        assertTrue(allIds.contains("zero_lelouch_24fps_shimeji"))
        assertFalse(allIds.contains("kallen"))
        assertFalse(allIds.contains("cc"))
        assertFalse(allIds.contains("lelouch"))

        val stripIds = listOf(
            "kallen_24fps_shimeji", "kallen_24fps", "kallen_kozuki", "kallen_stadtfeld", "kallen", "guren",
            "cc_24fps_shimeji", "cc_24fps", "c_c", "cc", "c.c.",
            "zero_lelouch_24fps_shimeji", "zero_lelouch_24fps", "zero_lelouch", "lelouch", "zero"
        )
        for (id in stripIds) {
            assertTrue("Missing $id in LOCOMOTION_STRIP_SHELLS", LOCOMOTION_STRIP_SHELLS.contains(id))
            assertTrue("Missing $id in FULL_24FPS_STRIP_SHELLS", FULL_24FPS_STRIP_SHELLS.contains(id))
        }
    }

    @Test
    fun actionRegistry_exposesAll36ActionsAt24FpsForKallenCcAndZeroLelouch() {
        val specs = listOf(
            Triple("kallen_24fps_shimeji", "guren", kallenSignatureActions),
            Triple("cc_24fps_shimeji", "c.c.", ccSignatureActions),
            Triple("zero_lelouch_24fps_shimeji", "lelouch", zeroLelouchSignatureActions)
        )
        for ((shellId, alias, sigActions) in specs) {
            val actions = CompanionActionRegistry.getActionsForShell(shellId)
            val aliasActions = CompanionActionRegistry.getActionsForShell(alias)
            assertEquals(36, actions.size)
            assertEquals(actions.map { it.key }, aliasActions.map { it.key })
            assertEquals((coreActions + sigActions).toSet(), actions.map { it.key }.toSet())
            for (actDef in actions) {
                assertEquals(24, actDef.customActionFrames.size)
                assertEquals("actions/${actDef.key}/frame_0.png", actDef.customActionFrames.first())
                assertEquals("actions/${actDef.key}/frame_23.png", actDef.customActionFrames.last())
                assertEquals(42L, actDef.frameDelayMs)
            }
        }
    }

    @Test
    fun lightingProfiles_matchElectronRgbAndMotes1To1() {
        val kLight = CompanionLighting.profileFor("kallen_24fps")
        assertNotNull(kLight)
        assertEquals(0xEF4444, kLight!!.auraRgb)
        assertEquals(0xFBBF24, kLight.accentRgb)
        assertEquals(6, kLight.motes)
        assertEquals(kLight, CompanionLighting.profileFor("kallen_24fps_shimeji"))

        val cLight = CompanionLighting.profileFor("cc_24fps")
        assertNotNull(cLight)
        assertEquals(0xA3E635, cLight!!.auraRgb)
        assertEquals(0xF43F5E, cLight.accentRgb)
        assertEquals(6, cLight.motes)
        assertEquals(cLight, CompanionLighting.profileFor("cc_24fps_shimeji"))

        val zLight = CompanionLighting.profileFor("zero_lelouch_24fps")
        assertNotNull(zLight)
        assertEquals(0x9333EA, zLight!!.auraRgb)
        assertEquals(0xE11D48, zLight.accentRgb)
        assertEquals(6, zLight.motes)
        assertEquals(zLight, CompanionLighting.profileFor("zero_lelouch_24fps_shimeji"))
    }

    @Test
    fun frameMappersStripResolversAndSustainedHolds_enforceInvariants() {
        val mappers = listOf<Pair<(Int, AvatarState) -> Int, (AvatarState, Int) -> Int>>(
            ({ idx: Int, st: AvatarState -> Kallen24FpsFrameMapper.mapFrame(idx, st) }) to ({ st: AvatarState, tick: Int -> Kallen24FpsFrameMapper.getFallbackFrameForState(st, tick) }),
            ({ idx: Int, st: AvatarState -> Cc24FpsFrameMapper.mapFrame(idx, st) }) to ({ st: AvatarState, tick: Int -> Cc24FpsFrameMapper.getFallbackFrameForState(st, tick) }),
            ({ idx: Int, st: AvatarState -> ZeroLelouch24FpsFrameMapper.mapFrame(idx, st) }) to ({ st: AvatarState, tick: Int -> ZeroLelouch24FpsFrameMapper.getFallbackFrameForState(st, tick) })
        )
        for ((mapFn, fallbackFn) in mappers) {
            assertEquals(1, mapFn(4, AvatarState.WALKING))
            assertEquals(2, mapFn(2, AvatarState.WALKING))
            assertEquals(20, mapFn(20, AvatarState.WALKING))
            assertEquals(4, mapFn(4, AvatarState.FALLING))
            for (st in AvatarState.values()) {
                assertTrue(fallbackFn(st, -42) in 1..48)
                assertTrue(fallbackFn(st, 999) in 1..48)
            }
        }

        val stripChecks = listOf(
            Triple("kallen_24fps_shimeji", "guren", "kallen_24fps" to kallenSignatureActions),
            Triple("cc_24fps_shimeji", "c.c.", "cc_24fps" to ccSignatureActions),
            Triple("zero_lelouch_24fps_shimeji", "zero", "zero_lelouch_24fps" to zeroLelouchSignatureActions)
        )
        for ((shellId, alias, dirAndActions) in stripChecks) {
            val (expectedDir, sigActions) = dirAndActions
            for (act in sigActions) {
                assertTrue("Missing $act in isCustomSoloOrCoupleAction", TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction(act))
                assertTrue("Missing $act in is24FrameCustomPlayback", TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, shellId))
                assertEquals(expectedDir to act, resolve24FpsStripPlacement(shellId, AvatarState.CHEERING, customActionName = act))
                assertEquals(expectedDir to act, resolve24FpsStripPlacement(alias, AvatarState.CHEERING, customActionName = act))
            }
            assertEquals(expectedDir to "meat", resolve24FpsStripPlacement(shellId, AvatarState.SITTING, customFrameIndex = 34))
            assertEquals(expectedDir to "peek", resolve24FpsStripPlacement(shellId, AvatarState.IDLE, customFrameIndex = 15))
            assertEquals(expectedDir to "jump", resolve24FpsStripPlacement(shellId, AvatarState.IDLE, customFrameIndex = 26))
            assertEquals(expectedDir to "special", resolve24FpsStripPlacement(shellId, AvatarState.IDLE, customFrameIndex = 38))
        }

        val sustainedChecks = listOf(
            "kallen_24fps_shimeji" to listOf(
                "guren_cockpit_boarding", "radiant_wave_surger", "guren_seiten_wings", "slash_harken_anchor",
                "duo_kallen_zero_knight_oath", "duo_kallen_zero_tactical_sortie",
                "duo_kallen_cc_pizza_tussle", "duo_kallen_cc_crimson_witch_sortie",
                "trio_black_knights_command", "trio_ashford_pizza_party", "trio_geass_miracle_finale",
                "special", "meat_feast"
            ),
            "cc_24fps_shimeji" to listOf(
                "pizza_hut_feast_box", "cheese_kun_cuddle", "geass_contract_sigil", "zero_disguise_cape", "thought_elevator_float",
                "duo_cc_zero_geass_contract", "duo_cc_zero_pizza_banter",
                "duo_kallen_cc_pizza_tussle", "duo_kallen_cc_crimson_witch_sortie",
                "trio_black_knights_command", "trio_ashford_pizza_party", "trio_geass_miracle_finale",
                "special", "meat_feast"
            ),
            "zero_lelouch_24fps_shimeji" to listOf(
                "geass_absolute_command", "zero_mask_reveal", "shinkiro_cockpit_command", "black_knights_miracle_cape", "checkmate_king_piece",
                "duo_kallen_zero_knight_oath", "duo_kallen_zero_tactical_sortie",
                "duo_cc_zero_geass_contract", "duo_cc_zero_pizza_banter",
                "trio_black_knights_command", "trio_ashford_pizza_party", "trio_geass_miracle_finale",
                "special", "meat_feast"
            )
        )
        for ((shellId, acts) in sustainedChecks) {
            for (sAct in acts) {
                assertEquals(7200L, CompanionActionRegistry.getActionHoldDurationMs(sAct, shellId))
                assertEquals(7200L, TinyAvatarAnimationPipeline.defaultCustomActionDurationMs(sAct, shellId))
                assertEquals(432, TinyAvatarAnimationPipeline.defaultCustomActionDurationTicks(sAct, shellId, 60))
            }
        }
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("akasha_sword_prayer"))
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("black_knights_salute"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("ashford_strategist_tea"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("duo_cc_zero_pizza_banter"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("trio_ashford_pizza_party"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("guren_cockpit_boarding"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("geass_absolute_command"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("duo_kallen_zero_knight_oath"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("trio_black_knights_command"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("trio_geass_miracle_finale"))
    }

    @Test
    fun assetsOnDisk_containAllStripsThirdStripsAndFramesForAllThreeCodeGeassCompanions() {
        val specs = listOf(
            Triple("kallen_24fps", "Kallen_24fps_shell_1k.png", "kallen_24fps_shimeji"),
            Triple("cc_24fps", "Cc_24fps_shell_1k.png", "cc_24fps_shimeji"),
            Triple("zero_lelouch_24fps", "Zero_lelouch_24fps_shell_1k.png", "zero_lelouch_24fps_shimeji")
        )
        for ((dirName, shell1kName, shellId) in specs) {
            val assetDir = listOf(
                File("../assets/characters/$dirName"),
                File("assets/characters/$dirName")
            ).firstOrNull { it.exists() }
            if (assetDir == null) continue

            val shell1k = File(assetDir!!, shell1kName)
            assertTrue("Missing $shell1kName", shell1k.exists() && shell1k.length() > 1000L)

            for (i in 1..48) {
                val shime = File(assetDir, "shime$i.png")
                assertTrue("Missing $dirName/shime$i.png", shime.exists() && shime.length() > 200L)
            }

            for (actDef in CompanionActionRegistry.getActionsForShell(shellId)) {
                for (relPath in actDef.customActionFrames) {
                    val frameFile = File(assetDir, relPath)
                    assertTrue("Missing frame ${frameFile.path}", frameFile.exists() && frameFile.length() > 200L)
                }
                val fullStrip = File(assetDir, "sheets/${actDef.key}_strip.png")
                val decodedFull = ImageIO.read(fullStrip)
                assertNotNull(decodedFull)
                assertEquals(6144, decodedFull.width)
                assertEquals(256, decodedFull.height)

                for (partIdx in 1..3) {
                    val partFile = File(assetDir, "sheets/${actDef.key}_strip_part$partIdx.png")
                    val decodedPart = ImageIO.read(partFile)
                    assertNotNull(decodedPart)
                    assertEquals(2048, decodedPart.width)
                    assertEquals(256, decodedPart.height)
                    assertEquals(0, (decodedPart.getRGB(0, 0) ushr 24) and 0xFF)
                }
            }
        }
    }
}
