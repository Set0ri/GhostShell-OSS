package com.example.ui.components

import com.example.tinyavatar.TinyAvatarAnimationPipeline
import com.example.tinyavatar.TinyAvatarBehaviorEngine
import com.example.ui.components.overlay.CompanionLighting
import org.junit.Assert.*
import org.junit.Test
import java.io.File

class Draco24FpsCompanionTest {

    private val tenNewActions = listOf(
        "protego_shield",
        "lumos_maxima",
        "wingardium_leviosa",
        "rictusempra_charm",
        "glacius_freeze",
        "incendio_dragonfire",
        "slytherin_tea_sip",
        "spellbook_study",
        "white_ferret_bounce",
        "silver_mirror_primp"
    )

    @Test
    fun shellRegistry_containsDraco24FpsAndPreservesOriginalDraco() {
        val draco24 = CompanionShellRegistry.find("draco_24fps_shimeji")
        assertNotNull(draco24)
        assertEquals("draco_24fps_shimeji", draco24.id)
        assertEquals("Draco Malfoy 24fps (Slytherin Heiress)", draco24.name)
        assertEquals("draco_24fps", draco24.assetDirectory)
        assertEquals(ShellType.SPRITE_SHEET, draco24.type)
        assertTrue(CompanionShellRegistry.getAllShells().any { it.id == "draco_24fps_shimeji" })
        assertTrue(LOCOMOTION_STRIP_SHELLS.contains("draco_24fps_shimeji"))

        // Original draco_shimeji remains intact
        val dracoOrig = CompanionShellRegistry.find("draco_shimeji")
        assertEquals("draco", dracoOrig.assetDirectory)
        assertEquals("Draco Malfoy (Slytherin Heiress)", dracoOrig.name)
    }

    @Test
    fun lightingProfile_matchesDesktopElectron1To1() {
        val light = CompanionLighting.profileFor("draco_24fps")
        assertNotNull("draco_24fps must have a signature living-light profile", light)
        assertEquals(0x34D399, light!!.auraRgb)
        assertEquals(0xE2E8F0, light.accentRgb)
        assertEquals(6, light.motes)
    }

    @Test
    fun actionRegistry_hasAll46ActionsWith24FramesEachAndLuffyParity() {
        val actions = CompanionActionRegistry.getActionsForShell("draco_24fps_shimeji")
        assertEquals("draco_24fps_shimeji must expose all 46 24fps actions", 46, actions.size)

        val actionKeys = actions.map { it.key }.toSet()
        assertEquals("All 46 action keys must be unique", 46, actionKeys.size)

        // 100% Luffy action parity
        val luffyActions = CompanionActionRegistry.getActionsForShell("luffy_shimeji")
        for (luffyAct in luffyActions) {
            assertTrue(
                "draco_24fps_shimeji must include Luffy action '${luffyAct.key}'",
                actionKeys.contains(luffyAct.key)
            )
        }

        // All 10 new spells & lifestyle actions present
        for (newAct in tenNewActions) {
            assertTrue("Missing new 24fps action '$newAct'", actionKeys.contains(newAct))
        }

        // Every single action has 24 frames (frame_0.png .. frame_23.png) at 42ms (~24fps)
        for (actDef in actions) {
            assertEquals(
                "Action '${actDef.key}' must contain 24 discrete frames",
                24,
                actDef.customActionFrames.size
            )
            assertEquals("actions/${actDef.key}/frame_0.png", actDef.customActionFrames.first())
            assertEquals("actions/${actDef.key}/frame_23.png", actDef.customActionFrames.last())
            assertEquals(42L, actDef.frameDelayMs)
        }
    }

    @Test
    fun pipelineAndBehaviorEngine_handle24FramePlaybackAndEdgeCases() {
        // Null, blank, and unknown action edge cases
        assertFalse(TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction(null))
        assertFalse(TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction(""))
        assertFalse(TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction("   "))
        assertFalse(TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction("nonexistent_spell"))
        assertFalse(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(null, "draco_24fps_shimeji"))
        assertFalse(TinyAvatarAnimationPipeline.is24FrameCustomPlayback("", "draco_24fps_shimeji"))
        assertFalse(TinyAvatarAnimationPipeline.is24FrameCustomPlayback("Walk", "draco_24fps_shimeji"))

        // All 10 new actions always play at 24fps regardless of shellId
        for (act in tenNewActions) {
            assertTrue(TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction(act))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, null))
            assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback(act, "draco_24fps_shimeji"))
        }

        // Shared solo/couple actions (e.g. pout_sneer, couple_kiss) use 24fps on draco_24fps_shimeji
        // while preserving 6-frame cadence on original draco_shimeji & harry_shimeji!
        assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback("pout_sneer", "draco_24fps_shimeji"))
        assertTrue(TinyAvatarAnimationPipeline.is24FrameCustomPlayback("couple_kiss", "draco_24fps_shimeji"))
        assertFalse(TinyAvatarAnimationPipeline.is24FrameCustomPlayback("pout_sneer", "draco_shimeji"))
        assertFalse(TinyAvatarAnimationPipeline.is24FrameCustomPlayback("couple_kiss", "harry_shimeji"))

        // Verify AvatarState mapping for spells, seated tea, broom flight, and study
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("protego_shield"))
        assertEquals(AvatarState.CHEERING, TinyAvatarBehaviorEngine.mapActionToAvatarState("lumos_maxima"))
        assertEquals(AvatarState.SITTING, TinyAvatarBehaviorEngine.mapActionToAvatarState("slytherin_tea_sip"))
        assertEquals(AvatarState.IDLE, TinyAvatarBehaviorEngine.mapActionToAvatarState("spellbook_study"))
        assertEquals(AvatarState.WALKING, TinyAvatarBehaviorEngine.mapActionToAvatarState("broom_flight"))
    }

    @Test
    fun frameMapperAndAssetsOnDisk_handleBoundaryFramesAndVerifyFilesExist() {
        // Boundary / negative / overflow frame indices never crash or produce invalid shime indices
        for (state in AvatarState.values()) {
            for (input in listOf(-99, -1, 0, 1, 24, 48, 49, 999)) {
                val mapped = DracoFrameMapper.mapFrame(input, state)
                assertTrue("Mapped frame $mapped out of 1..48 for input=$input, state=$state", mapped in 1..48)
                val fallback = DracoFrameMapper.getFallbackFrameForState(state, input, isFacingRight = input % 2 == 0)
                assertTrue("Fallback frame $fallback out of 1..48 for input=$input, state=$state", fallback in 1..48)
            }
        }

        // Verify physical Android asset directory exists and contains all 46 x 24 PNGs
        val candidates = listOf(
            File("../assets/characters/draco_24fps"),
            File("assets/characters/draco_24fps")
        )
        val assetDir = candidates.firstOrNull { it.exists() }
        org.junit.Assume.assumeTrue("Unbundled character draco_24fps not present", assetDir != null)
        for (actDef in CompanionActionRegistry.getActionsForShell("draco_24fps_shimeji")) {
            for (relPath in actDef.customActionFrames) {
                val f = File(assetDir!!, relPath)
                assertTrue("Missing frame file on disk: ${f.path}", f.exists() && f.length() > 0L)
            }
        }
    }

    @Test
    fun full24FpsStripResolver_coversAllBaseStatesDuoCoupleAndDiskStrips() {
        // Original 6/8-frame draco_shimeji must NOT be routed into full-24fps strip mode
        assertNull(resolve24FpsStripPlacement("draco_shimeji", AvatarState.IDLE))
        assertNull(resolve24FpsStripPlacement("harry_shimeji", AvatarState.IDLE))
        assertNull(
            resolve24FpsStripPlacement(
                shellId = "harry_shimeji",
                state = AvatarState.CHEERING,
                customActionName = "couple_dance",
                duoPartnerShellId = "draco_shimeji"
            )
        )

        // When Harry is primary and draco_24fps_shimeji is Duo partner, couple_* promotes to 24fps strip!
        assertEquals(
            "draco_24fps" to "couple_dance",
            resolve24FpsStripPlacement(
                shellId = "harry_shimeji",
                state = AvatarState.CHEERING,
                customActionName = "couple_dance",
                duoPartnerShellId = "draco_24fps_shimeji"
            )
        )

        // Every base AvatarState & special frame index on draco_24fps_shimeji maps to a 24-frame strip
        val expectedBaseMappings = listOf(
            Triple(AvatarState.IDLE, null, "idle"),
            Triple(AvatarState.WALKING, 2, "walk"),
            Triple(AvatarState.SITTING, 11, "sit"),
            Triple(AvatarState.CHEERING, 42, "cheer"),
            Triple(AvatarState.CLIMBING_WALL, 12, "climb"),
            Triple(AvatarState.CEILING_WALK, 23, "ceiling"),
            Triple(AvatarState.DRAGGED, 5, "dragged"),
            Triple(AvatarState.FALLING, 4, "balloon"),
            Triple(AvatarState.IDLE, 33, "sleep"),
            Triple(AvatarState.SITTING, 34, "eat"),
            Triple(AvatarState.WALKING, 20, "crawl"),
            Triple(AvatarState.FALLING, 18, "landing"),
            Triple(AvatarState.FALLING, 22, "fall"),
            Triple(AvatarState.CHEERING, 47, "blush"),
            Triple(AvatarState.CHEERING, 48, "star_eyes")
        )
        for ((st, frameIdx, expectedStrip) in expectedBaseMappings) {
            assertEquals(
                "draco_24fps" to expectedStrip,
                resolve24FpsStripPlacement("draco_24fps_shimeji", st, customFrameIndex = frameIdx)
            )
        }

        // Harry's expelliarmus counter-spell must be registered for Duo duels
        assertTrue(TinyAvatarAnimationPipeline.isCustomSoloOrCoupleAction("expelliarmus"))

        // Verify all 46 horizontal strips exist on disk with exact PNG IHDR dimensions 6144 x 256
        val assetDir = listOf(
            File("../assets/characters/draco_24fps"),
            File("assets/characters/draco_24fps")
        ).firstOrNull { it.exists() }
        if (assetDir == null) return

        for (actDef in CompanionActionRegistry.getActionsForShell("draco_24fps_shimeji")) {
            val stripFile = File(assetDir, "sheets/${actDef.key}_strip.png")
            assertTrue("Missing 24fps strip: ${stripFile.path}", stripFile.exists() && stripFile.length() > 32L)
            val header = stripFile.inputStream().use { inp ->
                val buf = ByteArray(24)
                assertEquals(24, inp.read(buf))
                buf
            }
            val width = ((header[16].toInt() and 0xFF) shl 24) or
                ((header[17].toInt() and 0xFF) shl 16) or
                ((header[18].toInt() and 0xFF) shl 8) or
                (header[19].toInt() and 0xFF)
            val height = ((header[20].toInt() and 0xFF) shl 24) or
                ((header[21].toInt() and 0xFF) shl 16) or
                ((header[22].toInt() and 0xFF) shl 8) or
                (header[23].toInt() and 0xFF)
            assertEquals("Strip ${actDef.key} width must be 6144 (24 * 256)", 6144, width)
            assertEquals("Strip ${actDef.key} height must be 256", 256, height)
        }
    }
}

