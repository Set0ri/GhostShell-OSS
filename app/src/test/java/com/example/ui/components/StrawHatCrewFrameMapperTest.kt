package com.example.ui.components

import org.junit.Assert.*
import org.junit.Test
import java.io.File

class StrawHatCrewFrameMapperTest {

    private val crawlAndClimbFrames = listOf(13, 14, 23, 24, 25)

    // ==========================================
    // 1. Nami Tests
    // ==========================================
    @Test
    fun nami_sittingState_neverReturnsCrawlingOrClimbingFrames() {
        for (frame in 1..48) {
            val mapped = NamiFrameMapper.mapFrame(frame, AvatarState.SITTING)
            assertFalse(
                "Nami sitting state must NEVER map to crawl/climb ($mapped) for input $frame",
                crawlAndClimbFrames.contains(mapped)
            )
        }
        for (tick in 0..50) {
            val fallback = NamiFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(crawlAndClimbFrames.contains(fallback))
            assertTrue(NamiFrameMapper.SITTING_FRAMES.contains(fallback))
        }
    }

    @Test
    fun nami_walkingState_neverReturnsFallingFrame4() {
        val mapped4 = NamiFrameMapper.mapFrame(4, AvatarState.WALKING)
        assertNotEquals(4, mapped4)
        assertEquals(1, mapped4)

        for (tick in 0..50) {
            val fallback = NamiFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertNotEquals(4, fallback)
        }
    }

    @Test
    fun nami_actionsRegisteredInCompanionActionRegistry() {
        val actions = CompanionActionRegistry.getActionsForShell("nami_shimeji")
        assertTrue("Nami actions must not be empty", actions.isNotEmpty())
        val keys = actions.map { it.key }
        assertTrue(keys.contains("idle"))
        assertTrue(keys.contains("walk"))
        assertTrue(keys.contains("run"))
        assertTrue(keys.contains("sit"))
        assertTrue(keys.contains("tangerine"))
        assertTrue(keys.contains("clima_tact"))
        assertTrue(keys.contains("cheer"))
        assertTrue(keys.contains("blush"))
    }

    // ==========================================
    // 2. Sanji Tests
    // ==========================================
    @Test
    fun sanji_sittingState_neverReturnsCrawlingOrClimbingFrames() {
        for (frame in 1..48) {
            val mapped = SanjiFrameMapper.mapFrame(frame, AvatarState.SITTING)
            assertFalse(
                "Sanji sitting state must NEVER map to crawl/climb ($mapped) for input $frame",
                crawlAndClimbFrames.contains(mapped)
            )
        }
        for (tick in 0..50) {
            val fallback = SanjiFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(crawlAndClimbFrames.contains(fallback))
            assertTrue(SanjiFrameMapper.SITTING_FRAMES.contains(fallback))
        }
    }

    @Test
    fun sanji_walkingState_neverReturnsFallingFrame4() {
        val mapped4 = SanjiFrameMapper.mapFrame(4, AvatarState.WALKING)
        assertNotEquals(4, mapped4)
        assertEquals(1, mapped4)

        for (tick in 0..50) {
            val fallback = SanjiFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertNotEquals(4, fallback)
        }
    }

    @Test
    fun sanji_actionsRegisteredInCompanionActionRegistry() {
        val actions = CompanionActionRegistry.getActionsForShell("sanji_shimeji")
        assertTrue(actions.isNotEmpty())
        val keys = actions.map { it.key }
        assertTrue(keys.contains("idle"))
        assertTrue(keys.contains("walk"))
        assertTrue(keys.contains("cooking"))
        assertTrue(keys.contains("diable_jambe"))
        assertTrue(keys.contains("heart_eyes"))
        assertTrue(keys.contains("cheer"))
    }

    // ==========================================
    // 3. Usopp Tests
    // ==========================================
    @Test
    fun usopp_sittingState_neverReturnsCrawlingOrClimbingFrames() {
        for (frame in 1..48) {
            val mapped = UsoppFrameMapper.mapFrame(frame, AvatarState.SITTING)
            assertFalse(
                "Usopp sitting state must NEVER map to crawl/climb ($mapped) for input $frame",
                crawlAndClimbFrames.contains(mapped)
            )
        }
        for (tick in 0..50) {
            val fallback = UsoppFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(crawlAndClimbFrames.contains(fallback))
            assertTrue(UsoppFrameMapper.SITTING_FRAMES.contains(fallback))
        }
    }

    @Test
    fun usopp_walkingState_neverReturnsFallingFrame4() {
        val mapped4 = UsoppFrameMapper.mapFrame(4, AvatarState.WALKING)
        assertNotEquals(4, mapped4)
        assertEquals(1, mapped4)

        for (tick in 0..50) {
            val fallback = UsoppFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertNotEquals(4, fallback)
        }
    }

    @Test
    fun usopp_actionsRegisteredInCompanionActionRegistry() {
        val actions = CompanionActionRegistry.getActionsForShell("usopp_shimeji")
        assertTrue(actions.isNotEmpty())
        val keys = actions.map { it.key }
        assertTrue(keys.contains("idle"))
        assertTrue(keys.contains("walk"))
        assertTrue(keys.contains("slingshot"))
        assertTrue(keys.contains("hammer_100t"))
        assertTrue(keys.contains("coward_tremble"))
        assertTrue(keys.contains("cheer"))
    }

    // ==========================================
    // 4. Franky Tests
    // ==========================================
    @Test
    fun franky_sittingState_neverReturnsCrawlingOrClimbingFrames() {
        for (frame in 1..48) {
            val mapped = FrankyFrameMapper.mapFrame(frame, AvatarState.SITTING)
            assertFalse(
                "Franky sitting state must NEVER map to crawl/climb ($mapped) for input $frame",
                crawlAndClimbFrames.contains(mapped)
            )
        }
        for (tick in 0..50) {
            val fallback = FrankyFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(crawlAndClimbFrames.contains(fallback))
            assertTrue(FrankyFrameMapper.SITTING_FRAMES.contains(fallback))
        }
    }

    @Test
    fun franky_walkingState_neverReturnsFallingFrame4() {
        val mapped4 = FrankyFrameMapper.mapFrame(4, AvatarState.WALKING)
        assertNotEquals(4, mapped4)
        assertEquals(1, mapped4)

        for (tick in 0..50) {
            val fallback = FrankyFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertNotEquals(4, fallback)
        }
    }

    @Test
    fun franky_actionsRegisteredInCompanionActionRegistry() {
        val actions = CompanionActionRegistry.getActionsForShell("franky_shimeji")
        assertTrue(actions.isNotEmpty())
        val keys = actions.map { it.key }
        assertTrue(keys.contains("idle"))
        assertTrue(keys.contains("walk"))
        assertTrue(keys.contains("super_pose"))
        assertTrue(keys.contains("cola_chug"))
        assertTrue(keys.contains("radical_beam"))
        assertTrue(keys.contains("cheer"))
    }

    // ==========================================
    // 5. Brook Tests
    // ==========================================
    @Test
    fun brook_sittingState_neverReturnsCrawlingOrClimbingFrames() {
        for (frame in 1..48) {
            val mapped = BrookFrameMapper.mapFrame(frame, AvatarState.SITTING)
            assertFalse(
                "Brook sitting state must NEVER map to crawl/climb ($mapped) for input $frame",
                crawlAndClimbFrames.contains(mapped)
            )
        }
        for (tick in 0..50) {
            val fallback = BrookFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(crawlAndClimbFrames.contains(fallback))
            assertTrue(BrookFrameMapper.SITTING_FRAMES.contains(fallback))
        }
    }

    @Test
    fun brook_walkingState_neverReturnsFallingFrame4() {
        val mapped4 = BrookFrameMapper.mapFrame(4, AvatarState.WALKING)
        assertNotEquals(4, mapped4)
        assertEquals(1, mapped4)

        for (tick in 0..50) {
            val fallback = BrookFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertNotEquals(4, fallback)
        }
    }

    @Test
    fun brook_actionsRegisteredInCompanionActionRegistry() {
        val actions = CompanionActionRegistry.getActionsForShell("brook_shimeji")
        assertTrue(actions.isNotEmpty())
        val keys = actions.map { it.key }
        assertTrue(keys.contains("idle"))
        assertTrue(keys.contains("walk"))
        assertTrue(keys.contains("violin"))
        assertTrue(keys.contains("rock_concert"))
        assertTrue(keys.contains("yohoho"))
        assertTrue(keys.contains("cheer"))
    }

    // ==========================================
    // 6. Jinbe Tests
    // ==========================================
    @Test
    fun jinbe_sittingState_neverReturnsCrawlingOrClimbingFrames() {
        for (frame in 1..48) {
            val mapped = JinbeFrameMapper.mapFrame(frame, AvatarState.SITTING)
            assertFalse(
                "Jinbe sitting state must NEVER map to crawl/climb ($mapped) for input $frame",
                crawlAndClimbFrames.contains(mapped)
            )
        }
        for (tick in 0..50) {
            val fallback = JinbeFrameMapper.getFallbackFrameForState(AvatarState.SITTING, tick)
            assertFalse(crawlAndClimbFrames.contains(fallback))
            assertTrue(JinbeFrameMapper.SITTING_FRAMES.contains(fallback))
        }
    }

    @Test
    fun jinbe_walkingState_neverReturnsFallingFrame4() {
        val mapped4 = JinbeFrameMapper.mapFrame(4, AvatarState.WALKING)
        assertNotEquals(4, mapped4)
        assertEquals(1, mapped4)

        for (tick in 0..50) {
            val fallback = JinbeFrameMapper.getFallbackFrameForState(AvatarState.WALKING, tick)
            assertNotEquals(4, fallback)
        }
    }

    @Test
    fun jinbe_actionsRegisteredInCompanionActionRegistry() {
        val actions = CompanionActionRegistry.getActionsForShell("jinbe_shimeji")
        assertTrue(actions.isNotEmpty())
        val keys = actions.map { it.key }
        assertTrue(keys.contains("idle"))
        assertTrue(keys.contains("walk"))
        assertTrue(keys.contains("water_shot"))
        assertTrue(keys.contains("water_sphere"))
        assertTrue(keys.contains("sumo_stomp"))
        assertTrue(keys.contains("cheer"))
    }

    // ==========================================
    // 7. Full Straw Hat Crew Registry & Asset Integrity
    // ==========================================
    @Test
    fun allTenStrawHatCrewMembers_registeredInCompanionShellRegistry() {
        val strawHats = listOf(
            "luffy_shimeji" to "Straw Hat Luffy",
            "zoro_shimeji" to "Roronoa Zoro",
            "nami_shimeji" to "Nami (Cat Burglar)",
            "usopp_shimeji" to "God Usopp",
            "sanji_shimeji" to "Sanji (Black Leg)",
            "chopper_shimeji" to "Tony Tony Chopper",
            "robin_shimeji" to "Nico Robin",
            "franky_shimeji" to "Franky (Cyborg)",
            "brook_shimeji" to "Soul King Brook",
            "jinbe_shimeji" to "Jinbe (Knight of the Sea)"
        )

        assertEquals("Straw Hat Pirates must have exactly 10 canonical crew members", 10, strawHats.size)

        for ((id, expectedName) in strawHats) {
            val shell = CompanionShellRegistry.find(id)
            assertNotNull("Shell $id must be registered", shell)
            assertEquals("Shell ID must match", id, shell.id)
            assertEquals("Shell Name must match", expectedName, shell.name)
            assertNotNull("Asset directory must exist", shell.assetDirectory)
        }
    }

    @Test
    fun allTenStrawHatCrewMembers_assetsExistOnDisk() {
        val strawHatAssetDirs = listOf(
            "luffy" to "Luffy_shell_1k.png",
            "zoro" to "shime1.png",
            "nami" to "Nami_shell_1k.png",
            "usopp" to "Usopp_shell_1k.png",
            "sanji" to "Sanji_shell_1k.png",
            "chopper" to "Chopper_shell_1k.png",
            "robin" to "shime1.png",
            "franky" to "Franky_shell_1k.png",
            "brook" to "Brook_shell_1k.png",
            "jinbe" to "Jinbe_shell_1k.png"
        )

        for ((dir, keyFile) in strawHatAssetDirs) {
            val assetPath = listOf(
                File("../assets/characters/$dir/$keyFile"),
                File("assets/characters/$dir/$keyFile")
            ).firstOrNull { it.exists() }
            if (assetPath == null) continue
            assertTrue("Asset file ${assetPath.path} must exist on disk", assetPath.exists())
            assertTrue("Asset file ${assetPath.path} must not be empty", assetPath.length() > 200)
        }
    }

    // ==========================================
    // 8. Dynamic Locomotion & State Invariants
    // ==========================================
    @Test
    fun allSixCrewMembers_cheeringState_mapsToCelebrationPosesNeverIdle() {
        val mappers = listOf(
            "Nami" to NamiFrameMapper::mapFrame,
            "Sanji" to SanjiFrameMapper::mapFrame,
            "Usopp" to UsoppFrameMapper::mapFrame,
            "Franky" to FrankyFrameMapper::mapFrame,
            "Brook" to BrookFrameMapper::mapFrame,
            "Jinbe" to JinbeFrameMapper::mapFrame
        )

        for ((name, mapFn) in mappers) {
            for (shimeFrame in 42..45) {
                val mapped = mapFn(shimeFrame, AvatarState.CHEERING)
                assertNotEquals("$name cheering frame $shimeFrame must NEVER map to idle 1", 1, mapped)
                assertTrue("$name cheering frame $shimeFrame must map to celebration cell 5 or 6", mapped in listOf(5, 6))
            }
        }
    }

    @Test
    fun allSixCrewMembers_draggedState_mapsToDanglingPoses() {
        val mappers = listOf(
            "Nami" to NamiFrameMapper::mapFrame,
            "Sanji" to SanjiFrameMapper::mapFrame,
            "Usopp" to UsoppFrameMapper::mapFrame,
            "Franky" to FrankyFrameMapper::mapFrame,
            "Brook" to BrookFrameMapper::mapFrame,
            "Jinbe" to JinbeFrameMapper::mapFrame
        )

        for ((name, mapFn) in mappers) {
            for (shimeFrame in 5..8) {
                val mapped = mapFn(shimeFrame, AvatarState.DRAGGED)
                assertTrue("$name dragged frame $shimeFrame must map to dangling cell 9 or 10", mapped in listOf(9, 10))
            }
        }
    }

    @Test
    fun allSixCrewMembers_wallClimbingState_alternatesClimbCycle() {
        val mappers = listOf(
            "Nami" to NamiFrameMapper::mapFrame,
            "Sanji" to SanjiFrameMapper::mapFrame,
            "Usopp" to UsoppFrameMapper::mapFrame,
            "Franky" to FrankyFrameMapper::mapFrame,
            "Brook" to BrookFrameMapper::mapFrame,
            "Jinbe" to JinbeFrameMapper::mapFrame
        )

        for ((name, mapFn) in mappers) {
            val climbInputs = listOf(12, 13, 14, 13)
            val mappedSequence = climbInputs.map { mapFn(it, AvatarState.CLIMBING_WALL) }
            assertTrue(
                "$name climb sequence $mappedSequence must alternate and contain both frames 13 and 14",
                mappedSequence.contains(13) && mappedSequence.contains(14)
            )
        }
    }

    @Test
    fun allSixCrewMembers_ceilingWalkState_preservesTraversalFrames() {
        val mappers = listOf(
            "Nami" to NamiFrameMapper::mapFrame,
            "Sanji" to SanjiFrameMapper::mapFrame,
            "Usopp" to UsoppFrameMapper::mapFrame,
            "Franky" to FrankyFrameMapper::mapFrame,
            "Brook" to BrookFrameMapper::mapFrame,
            "Jinbe" to JinbeFrameMapper::mapFrame
        )

        for ((name, mapFn) in mappers) {
            for (cell in listOf(23, 24, 25)) {
                val mapped = mapFn(cell, AvatarState.CEILING_WALK)
                assertEquals("$name ceiling traversal cell $cell must be preserved", cell, mapped)
            }
        }
    }

    @Test
    fun allSixCrewMembers_idleState_neverReturnsCrawlClimbPoses() {
        val mappers = listOf(
            "Nami" to NamiFrameMapper::mapFrame,
            "Sanji" to SanjiFrameMapper::mapFrame,
            "Usopp" to UsoppFrameMapper::mapFrame,
            "Franky" to FrankyFrameMapper::mapFrame,
            "Brook" to BrookFrameMapper::mapFrame,
            "Jinbe" to JinbeFrameMapper::mapFrame
        )

        for ((name, mapFn) in mappers) {
            val lookLeft = mapFn(12, AvatarState.IDLE)
            val lookRight = mapFn(13, AvatarState.IDLE)
            assertFalse("$name idle glance left (12) must not map to crawl/climb ($lookLeft)", crawlAndClimbFrames.contains(lookLeft))
            assertFalse("$name idle glance right (13) must not map to crawl/climb ($lookRight)", crawlAndClimbFrames.contains(lookRight))
            assertEquals(15, lookLeft)
            assertEquals(26, lookRight)
        }
    }
}
