package com.example.ui.components

import org.junit.Assert.*
import org.junit.Test
import java.io.File

class HinataFrameMapperTest {

    private val crawlAndClimbFrames = listOf(12, 13, 14, 23, 24, 25)

    // ==========================================
    // 1. Sitting State Invariants
    // ==========================================
    @Test
    fun sittingState_neverReturnsCrawlingOrClimbingFrames() {
        for (shimeFrame in 1..48) {
            val mapped = HinataFrameMapper.mapFrame(shimeFrame, AvatarState.SITTING)
            assertFalse(
                "Sitting state must NEVER map to crawl or climb cell ($mapped) for input $shimeFrame",
                crawlAndClimbFrames.contains(mapped)
            )
        }

        for (tick in 0..100) {
            val fallback = HinataFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(
                "Fallback sitting must NEVER produce crawl or climb cell ($fallback) at tick $tick",
                crawlAndClimbFrames.contains(fallback)
            )
            assertTrue(
                "Fallback sitting must produce a recognized sitting frame (11, 15, 26, 30)",
                HinataFrameMapper.SITTING_FRAMES.contains(fallback)
            )
        }
    }

    @Test
    fun sittingState_mapsStandardSittingLookAroundToHinataSeatedGlances() {
        assertEquals(11, HinataFrameMapper.mapFrame(11, AvatarState.SITTING)) // seiza center
        assertEquals(15, HinataFrameMapper.mapFrame(12, AvatarState.SITTING)) // glance left with teacup
        assertEquals(26, HinataFrameMapper.mapFrame(13, AvatarState.SITTING)) // glance right
        assertEquals(30, HinataFrameMapper.mapFrame(14, AvatarState.SITTING)) // tea sip
    }

    @Test
    fun sittingState_preservesExplicitTwinLionFistsFrames() {
        for (fistFrame in HinataFrameMapper.TWIN_LION_FISTS_FRAMES) {
            assertEquals(
                "Explicit Twin Lion Fists frame $fistFrame must be preserved in SITTING state",
                fistFrame,
                HinataFrameMapper.mapFrame(fistFrame, AvatarState.SITTING)
            )
        }
    }

    @Test
    fun sittingState_preservesExplicitTeaCeremonyFrames() {
        for (teaFrame in HinataFrameMapper.TEA_SIP_FRAMES) {
            val mapped = HinataFrameMapper.mapFrame(teaFrame, AvatarState.SITTING)
            assertTrue(
                "Explicit tea ceremony frame $teaFrame must map to valid sitting/tea frame ($mapped)",
                HinataFrameMapper.SITTING_FRAMES.contains(mapped)
            )
        }
    }

    // ==========================================
    // 2. Walking & Locomotion Invariants
    // ==========================================
    @Test
    fun walkingState_neverReturnsFallingCell4() {
        // Shimeji walk frame 4 must NEVER return 4 (which is aerial chakra float on Hinata sheet)
        val mapped4 = HinataFrameMapper.mapFrame(4, AvatarState.WALKING)
        assertNotEquals("Walking frame 4 must never return air float cell 4", 4, mapped4)
        assertEquals(1, mapped4)

        for (tick in 0..100) {
            val fallback = HinataFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertNotEquals("Walking fallback must never produce air float cell 4", 4, fallback)
        }
    }

    @Test
    fun explicitActions_crawlingPreservedDuringWalkingState() {
        assertEquals(12, HinataFrameMapper.mapFrame(12, AvatarState.WALKING))
        assertEquals(13, HinataFrameMapper.mapFrame(13, AvatarState.WALKING))
        assertEquals(14, HinataFrameMapper.mapFrame(14, AvatarState.WALKING))
    }

    // ==========================================
    // 3. Wall Climbing & Ceiling Traversal
    // ==========================================
    @Test
    fun climbingState_neverReturnsSittingCell26() {
        for (shimeClimb in 26..33) {
            val mapped = HinataFrameMapper.mapFrame(shimeClimb, AvatarState.CLIMBING_WALL)
            assertTrue(
                "Climbing frame $shimeClimb must map to wall climbing cells 12..14, got $mapped",
                listOf(12, 13, 14).contains(mapped)
            )
            assertNotEquals("Climbing must never return sitting cell 26", 26, mapped)
        }
    }

    @Test
    fun ceilingWalkState_mapsToCeilingFrames() {
        for (shimeCeiling in 34..37) {
            val mapped = HinataFrameMapper.mapFrame(shimeCeiling, AvatarState.CEILING_WALK)
            assertTrue(
                "Ceiling frame $shimeCeiling must map to ceiling cells 23..25, got $mapped",
                listOf(23, 24, 25).contains(mapped)
            )
        }
    }

    // ==========================================
    // 4. Falling & Landing Physics
    // ==========================================
    @Test
    fun fallingState_mapsAirDescentAndLandingImpact() {
        assertEquals(HinataFrameMapper.IN_AIR_FLOAT_FRAME, HinataFrameMapper.mapFrame(4, AvatarState.FALLING))
        assertEquals(HinataFrameMapper.LANDING_SPLAT_FRAME, HinataFrameMapper.mapFrame(18, AvatarState.FALLING))
        assertEquals(HinataFrameMapper.LANDING_RECOVERY_FRAME, HinataFrameMapper.mapFrame(19, AvatarState.FALLING))
    }

    // ==========================================
    // 5. Cheering & Affection Invariants
    // ==========================================
    @Test
    fun cheeringState_mapsToCelebrationNeverIdle() {
        for (shimeFrame in 42..45) {
            val mapped = HinataFrameMapper.mapFrame(shimeFrame, AvatarState.CHEERING)
            assertNotEquals("Cheering frame must never map to idle 1", 1, mapped)
            assertTrue("Cheering frame must map to celebration cells 5 or 6", mapped in listOf(5, 6))
        }
    }

    @Test
    fun cheeringState_preservesBlushAndStarEyesFrames() {
        for (blush in listOf(31, 32, 33)) {
            assertEquals(blush, HinataFrameMapper.mapFrame(blush, AvatarState.CHEERING))
        }
        for (starEye in HinataFrameMapper.STAR_EYES_FRAMES) {
            assertEquals(starEye, HinataFrameMapper.mapFrame(starEye, AvatarState.CHEERING))
        }
    }

    @Test
    fun draggedState_mapsToDanglingPoses() {
        for (shimeFrame in 5..8) {
            val mapped = HinataFrameMapper.mapFrame(shimeFrame, AvatarState.DRAGGED)
            assertTrue("Dragged frame must map to dangling cells 7..10", mapped in 7..10)
        }
    }

    // ==========================================
    // 6. Registration & Action Catalog Verification
    // ==========================================
    @Test
    fun hinata_registeredInCompanionShellRegistry() {
        val shell = CompanionShellRegistry.find("hinata_shimeji")
        assertNotNull("Hinata shell must be registered", shell)
        assertEquals("hinata_shimeji", shell.id)
        assertEquals("Hinata Hyūga (The Last)", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("hinata", shell.assetDirectory)
        assertTrue(CompanionShellRegistry.getAllShells().any { it.id == "hinata_shimeji" })
    }

    @Test
    fun hinata_actionsRegisteredInCompanionActionRegistry() {
        val actions = CompanionActionRegistry.getActionsForShell("hinata_shimeji")
        assertTrue("Hinata actions must not be empty", actions.isNotEmpty())
        val keys = actions.map { it.key }

        // Must match 100% of Luffy's action schema keys
        val luffyExpectedKeys = listOf(
            "idle", "walk", "run", "dash", "sit", "balloon", "star_eyes", "fall", "landing",
            "dragged", "crawl", "climb", "ceiling", "cheer", "blush", "peek", "sleep"
        )
        for (expected in luffyExpectedKeys) {
            assertTrue("Hinata must include Luffy schema action: $expected", keys.contains(expected))
        }

        // Verify Balloon / Float action configuration
        val balloonAction = actions.find { it.key == "balloon" }
        assertNotNull("Balloon fall action must exist for Hinata", balloonAction)
        assertEquals(AvatarState.FALLING, balloonAction!!.avatarState)
        assertEquals(listOf(4), balloonAction.frameIndices)

        // Verify Star Eyes / Chakra Focus action configuration
        val starEyesAction = actions.find { it.key == "star_eyes" }
        assertNotNull("Star eyes / chakra focus action must exist for Hinata", starEyesAction)
        assertEquals(AvatarState.CHEERING, starEyesAction!!.avatarState)
        assertEquals(listOf(7, 8, 9, 10), starEyesAction.frameIndices)

        // Hinata signature actions
        assertTrue(keys.contains("twin_lion_fists"))
        assertTrue(keys.contains("byakugan"))
        assertTrue(keys.contains("gentle_step"))
        assertTrue(keys.contains("tea_sip"))
        assertTrue("Hinata must feature at least 21 actions", actions.size >= 21)
    }

    // ==========================================
    // 7. Disk Asset Verification & Frame Uniqueness
    // ==========================================
    @Test
    fun hinata_assetsExistOnDisk() {
        val baseDir = listOf(
            File("../assets/characters/hinata"),
            File("assets/characters/hinata")
        ).firstOrNull { it.exists() }

        org.junit.Assume.assumeTrue("Unbundled character hinata not installed", baseDir != null && baseDir.exists())

        // 1. Texture Atlas
        val atlas = File(baseDir, "Hinata_shell_1k.png")
        assertTrue("Texture atlas Hinata_shell_1k.png must exist", atlas.exists())
        assertTrue("Texture atlas must be non-empty", atlas.length() > 50000)

        // 2. Discrete Shimeji frames (shime1..shime36)
        val frameBytes = mutableListOf<ByteArray>()
        for (i in 1..36) {
            val frame = File(baseDir, "shime$i.png")
            assertTrue("Discrete Shimeji frame shime$i.png must exist", frame.exists())
            assertTrue("Discrete frame must be non-empty", frame.length() > 1000)
            frameBytes.add(frame.readBytes())
        }

        // Verify all 36 frames are distinct (no duplicate frames)
        for (i in 0 until 36) {
            for (j in (i + 1) until 36) {
                assertFalse(
                    "shime${i+1}.png and shime${j+1}.png must NOT be identical duplicate images",
                    frameBytes[i].contentEquals(frameBytes[j])
                )
            }
        }

        // 3. Transparent action GIFs
        val requiredGifs = listOf(
            "idle.gif", "walk.gif", "run.gif", "dash.gif", "sit.gif",
            "fall.gif", "landing.gif", "dragged.gif", "crawl.gif", "climb.gif",
            "ceiling.gif", "cheer.gif", "blush.gif", "peek.gif", "sleep.gif",
            "twin_lion_fists.gif", "byakugan.gif", "gentle_step.gif", "tea_sip.gif",
            "balloon.gif", "float.gif", "star_eyes.gif"
        )
        for (gifName in requiredGifs) {
            val gif = File(baseDir, gifName)
            assertTrue("Action GIF $gifName must exist on disk", gif.exists())
            assertTrue("Action GIF $gifName must be non-empty", gif.length() > 1000)
        }
    }
}
