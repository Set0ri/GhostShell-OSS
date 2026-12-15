package com.example.ui.components

import androidx.compose.ui.graphics.ImageBitmap
import com.example.tinyavatar.TinyAvatarAnimationPipeline
import com.example.tinyavatar.TinyAvatarBehaviorEngine
import com.example.ui.components.overlay.CompanionLighting
import org.junit.Assert.*
import org.junit.Test
import java.io.File
import java.lang.reflect.Proxy
import javax.imageio.ImageIO

class AntigravityTa24FpsCompanionTest {

    private val coreActions = listOf(
        "idle", "walk", "run", "dash", "sit", "meat", "meat_feast", "sleep",
        "jump", "fall", "landing", "climb", "crawl", "ceiling", "peek",
        "dragged", "balloon", "cheer", "blush", "star_eyes", "special"
    )

    private val soloActions = listOf(
        "zero_g_singularity", "overall_strap_tease", "blown_kiss_heart",
        "tsundere_hmph_pout", "chalkboard_pointer_tease", "desk_lean_beckon",
        "ponytail_tie_charm", "antigravity_leg_cross", "espresso_boba_sip",
        "secret_love_note", "halo_spin_overload", "cyber_collar_whisper",
        "a_plus_star_stamp"
    )

    @Test
    fun shellRegistry_resolvesAliasesOutfitInvariantsAndPreservesCatalogOrder() {
        val canonical = CompanionShellRegistry.find("antigravity_ta_24fps_shimeji")
        val shortAlias = CompanionShellRegistry.find("antigravity_ta_24fps")
        val caseInsensitive = CompanionShellRegistry.find("  ANTIGRAVITY_TA_24FPS  ")

        assertEquals("antigravity_ta_24fps_shimeji", canonical.id)
        assertEquals(canonical.id, shortAlias.id)
        assertEquals(canonical.id, caseInsensitive.id)
        assertEquals("antigravity_ta_24fps", canonical.assetDirectory)
        assertEquals(ShellType.SPRITE_SHEET, canonical.type)

        val descLower = canonical.description.lowercase()
        assertTrue(descLower.contains("black") && descLower.contains("overalls") && descLower.contains("sports bra"))
        assertTrue(descLower.contains("zero glasses") || descLower.contains("no skirt"))

        val allIds = CompanionShellRegistry.getAllShells().map { it.id }
        assertTrue(allIds.contains("antigravity_ta_24fps_shimeji"))
        assertFalse("Short alias must not duplicate entries in getAllShells()", allIds.contains("antigravity_ta_24fps"))
        assertEquals(allIds.indexOf("draco_24fps_shimeji") + 1, allIds.indexOf("antigravity_ta_24fps_shimeji"))

        assertTrue(LOCOMOTION_STRIP_SHELLS.contains("antigravity_ta_24fps_shimeji"))
        assertTrue(LOCOMOTION_STRIP_SHELLS.contains("antigravity_ta_24fps"))
        assertTrue(FULL_24FPS_STRIP_SHELLS.contains("antigravity_ta_24fps_shimeji"))
        assertTrue(FULL_24FPS_STRIP_SHELLS.contains("antigravity_ta_24fps"))
    }

    @Test
    fun lightingProfile_matchesElectron1To1() {
        val byDir = CompanionLighting.profileFor("antigravity_ta_24fps")
        val byShell = CompanionLighting.profileFor("antigravity_ta_24fps_shimeji")
        assertNotNull("antigravity_ta_24fps must have a signature Living-Light profile", byDir)
        assertNotNull("antigravity_ta_24fps_shimeji must have a signature Living-Light profile", byShell)
        assertEquals(0xC084FC, byDir!!.auraRgb)
        assertEquals(0xF472B6, byDir.accentRgb)
        assertEquals(6, byDir.motes)
        assertEquals(byDir, byShell)
    }

    @Test
    fun actionRegistry_exposesAll34ActionsAt24FpsWithLuffyParity() {
        val actions = CompanionActionRegistry.getActionsForShell("antigravity_ta_24fps_shimeji")
        val aliasActions = CompanionActionRegistry.getActionsForShell("antigravity_ta_24fps")
        assertEquals(34, actions.size)
        assertEquals(actions.map { it.key }, aliasActions.map { it.key })

        val keys = actions.map { it.key }.toSet()
        assertEquals(34, keys.size)
        for (core in coreActions) {
            assertTrue("Missing core action '$core'", keys.contains(core))
        }
        for (solo in soloActions) {
            assertTrue("Missing Cyberpunk TA solo action '$solo'", keys.contains(solo))
        }

        val luffyActions = CompanionActionRegistry.getActionsForShell("luffy_shimeji")
        for (luffyAct in luffyActions) {
            assertTrue("Cyber TA must include Luffy action '${luffyAct.key}'", keys.contains(luffyAct.key))
        }

        for (actDef in actions) {
            assertEquals("Action '${actDef.key}' must contain 24 discrete frames", 24, actDef.customActionFrames.size)
            assertEquals("actions/${actDef.key}/frame_0.png", actDef.customActionFrames.first())
            assertEquals("actions/${actDef.key}/frame_23.png", actDef.customActionFrames.last())
            assertEquals(42L, actDef.frameDelayMs)
        }
    }

    @Test
    fun frameMapper_enforcesSittingWalkingFallingAndBoundaryInvariants() {
        // Sitting never returns climb (12..14) or crawl (20..21)
        for (input in listOf(-5, 0, 1, 11, 12, 13, 14, 20, 21, 30, 33, 35, 39, 48, 200)) {
            val mapped = AntigravityTaFrameMapper.mapFrame(input, AvatarState.SITTING)
            assertFalse("SITTING must never map $input to climb frames", mapped in AntigravityTaFrameMapper.WALL_CLIMB_FRAMES)
            assertFalse("SITTING must never map $input to crawl frames", mapped in AntigravityTaFrameMapper.CRAWLING_FRAMES)
        }
        // Walking never triggers balloon float cell 4
        assertEquals(1, AntigravityTaFrameMapper.mapFrame(4, AvatarState.WALKING))
        assertEquals(20, AntigravityTaFrameMapper.mapFrame(20, AvatarState.WALKING))
        assertEquals(2, AntigravityTaFrameMapper.mapFrame(2, AvatarState.WALKING))
        // Falling preserves 4, 22, 18, 19
        assertEquals(4, AntigravityTaFrameMapper.mapFrame(4, AvatarState.FALLING))
        assertEquals(22, AntigravityTaFrameMapper.mapFrame(22, AvatarState.FALLING))
        assertEquals(18, AntigravityTaFrameMapper.mapFrame(18, AvatarState.FALLING))
        assertEquals(19, AntigravityTaFrameMapper.mapFrame(19, AvatarState.FALLING))
        // Negative & large fallback ticks stay valid
        for (st in AvatarState.values()) {
            val fNeg = AntigravityTaFrameMapper.getFallbackFrameForState(st, -99)
            val fBig = AntigravityTaFrameMapper.getFallbackFrameForState(st, 999)
            assertTrue(fNeg in 1..48)
            assertTrue(fBig in 1..48)
        }
    }

    @Test
    fun pipelineBehaviorAndStripResolver_handleAll34ActionsAndEdgeCases() {
        for (act in soloActions) {
            assertTrue(TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction(act))
            assertTrue(TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction("  ${act.uppercase()}  "))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, "antigravity_ta_24fps_shimeji"))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, "antigravity_ta_24fps"))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, null))
        }

        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("zero_g_singularity"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("a_plus_star_stamp"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("espresso_boba_sip"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("antigravity_leg_cross"))
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("overall_strap_tease"))
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("ponytail_tie_charm"))

        val expectedPlacements = listOf(
            Triple(AvatarState.IDLE, null, "idle"),
            Triple(AvatarState.WALKING, 2, "walk"),
            Triple(AvatarState.SITTING, 11, "sit"),
            Triple(AvatarState.CHEERING, 42, "cheer"),
            Triple(AvatarState.CLIMBING_WALL, 12, "climb"),
            Triple(AvatarState.CEILING_WALK, 23, "ceiling"),
            Triple(AvatarState.DRAGGED, 5, "dragged"),
            Triple(AvatarState.FALLING, 4, "balloon"),
            Triple(AvatarState.IDLE, 33, "sleep"),
            Triple(AvatarState.SITTING, 34, "meat"),
            Triple(AvatarState.WALKING, 20, "crawl"),
            Triple(AvatarState.FALLING, 18, "landing"),
            Triple(AvatarState.FALLING, 22, "fall"),
            Triple(AvatarState.CHEERING, 47, "blush"),
            Triple(AvatarState.CHEERING, 48, "star_eyes")
        )
        for ((state, frameIdx, expectedStrip) in expectedPlacements) {
            assertEquals(
                "antigravity_ta_24fps" to expectedStrip,
                resolve24FpsStripPlacement("antigravity_ta_24fps_shimeji", state, customFrameIndex = frameIdx)
            )
            assertEquals(
                "antigravity_ta_24fps" to expectedStrip,
                resolve24FpsStripPlacement("  ANTIGRAVITY_TA_24FPS  ", state, customFrameIndex = frameIdx)
            )
        }

        for (solo in soloActions) {
            assertEquals(
                "antigravity_ta_24fps" to solo,
                resolve24FpsStripPlacement("antigravity_ta_24fps_shimeji", AvatarState.CHEERING, customActionName = solo)
            )
        }
        assertNull(
            "Explicit .png customActionName must bypass strip resolver cleanly",
            resolve24FpsStripPlacement("antigravity_ta_24fps_shimeji", AvatarState.IDLE, customActionName = "shime1.png")
        )
    }

    @Test
    fun assetsOnDisk_decodeAll34FullStripsAnd48ShimeFrames() {
        val assetDir = listOf(
            File("../assets/characters/cyber_ta"),
            File("assets/characters/cyber_ta")
        ).firstOrNull { it.exists() }
        assertNotNull("Antigravity Cyber TA Android asset directory must exist on disk", assetDir)

        val shell1k = File(assetDir!!, "Antigravity_ta_24fps_shell_1k.png")
        assertTrue("Missing Antigravity_ta_24fps_shell_1k.png", shell1k.exists() && shell1k.length() > 1000L)
        val decoded1k = ImageIO.read(shell1k)
        assertNotNull(decoded1k)
        assertTrue(decoded1k.width >= 512 && decoded1k.height >= 512)

        for (i in 1..48) {
            val shime = File(assetDir, "shime$i.png")
            assertTrue("Missing shime$i.png", shime.exists() && shime.length() > 200L)
            assertNotNull("Cannot decode $shime", ImageIO.read(shime))
        }

        for (actDef in CompanionActionRegistry.getActionsForShell("antigravity_ta_24fps_shimeji")) {
            val fullStrip = File(assetDir, "sheets/${actDef.key}_strip.png")
            assertTrue("Missing 1x24 strip: ${fullStrip.path}", fullStrip.exists() && fullStrip.length() > 512L)
            val decodedFull = ImageIO.read(fullStrip)
            assertNotNull(decodedFull)
            assertEquals(6144, decodedFull.width)
            assertEquals(256, decodedFull.height)
            assertVisibleCells(decodedFull, actDef.key)
        }
    }

    @Test
    fun spriteAtlasCache_enforcesBoundedLruEvictionAcrossAll34Actions() {
        SpriteAtlasCache.clear()
        val dummyBitmap = Proxy.newProxyInstance(
            ImageBitmap::class.java.classLoader,
            arrayOf(ImageBitmap::class.java)
        ) { _, method, _ ->
            when (method.returnType) {
                Int::class.javaPrimitiveType -> 256
                Boolean::class.javaPrimitiveType -> true
                else -> null
            }
        } as ImageBitmap

        val all34 = coreActions + soloActions
        assertEquals(34, all34.size)

        for (act in all34) {
            val partStrip = LocomotionStrip(dummyBitmap, 256, 8)
            SpriteAtlasCache.putSegmentedStripForTest("antigravity_ta_24fps/sheets/${act}_strip_parts", listOf(partStrip, partStrip, partStrip))
            SpriteAtlasCache.putStripForTest("antigravity_ta_24fps/sheets/${act}_strip.png", LocomotionStrip(dummyBitmap, 256, 24))
        }

        assertEquals(SpriteAtlasCache.MAX_CACHED_STRIPS, SpriteAtlasCache.cachedSegmentedStripCount())
        assertEquals(SpriteAtlasCache.MAX_CACHED_STRIPS, SpriteAtlasCache.cachedStripCount())
        SpriteAtlasCache.clear()
        assertEquals(0, SpriteAtlasCache.cachedSegmentedStripCount())
        assertEquals(0, SpriteAtlasCache.cachedStripCount())
    }
}
