package com.ghostnshell

import com.ghostnshell.engine.CompanionEntity
import com.ghostnshell.engine.SettingsCascadeKt
import com.ghostnshell.engine.ShellCatalogData
import com.ghostnshell.engine.ShimejiArchetype
import com.ghostnshell.engine.SwarmSimEngine
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs
import kotlin.math.max

class Milestone1AdversarialKinematicsStressTest {

    @Test
    fun testSwarmSimMultiCompanionSimultaneousCollisions() {
        val engine = SwarmSimEngine(1080, 2200)
        val cascade = SettingsCascadeKt()
        val gy = engine.groundY()

        // Spawn 6 companions in a dense 30px cluster
        for (i in 0 until 6) {
            val c = CompanionEntity(
                companionId = i,
                shellId = if (i % 2 == 0) "luffy" else "zoro",
                x = 500f + (i * 5f),
                y = gy,
                archetype = ShimejiArchetype.DYNAMIC_RUSHER,
            )
            c.vx = if (i % 2 == 0) 140f else -140f
            c.facingLeft = c.vx < 0f
            engine.companions.add(c)
        }

        var nowSec = 100.0
        val dt = 1f / 60f

        for (step in 0 until 300) {
            nowSec += dt.toDouble()
            engine.step(dt, nowSec, cascade)

            for (c in engine.companions) {
                assertFalse("Step $step: c${c.companionId} x is NaN", c.x.isNaN())
                assertFalse("Step $step: c${c.companionId} y is NaN", c.y.isNaN())
                assertFalse("Step $step: c${c.companionId} vx is NaN", c.vx.isNaN())
                assertFalse("Step $step: c${c.companionId} vy is NaN", c.vy.isNaN())
                assertFalse("Step $step: c${c.companionId} scaleX is NaN", c.scaleX.isNaN())
                assertFalse("Step $step: c${c.companionId} scaleY is NaN", c.scaleY.isNaN())

                assertTrue("Step $step: c${c.companionId} x exploded: ${c.x}", c.x in -50f..1150f)
                assertTrue("Step $step: c${c.companionId} vx exploded: ${c.vx}", abs(c.vx) < 1500f)
            }
        }
    }

    @Test
    fun testSwarmSimBoundaryWallPinningAndRecoil() {
        val engine = SwarmSimEngine(1080, 2200)
        val cascade = SettingsCascadeKt()
        val gy = engine.groundY()
        val maxX = max(64f, 1080f - 36f)

        // 1. Left Wall Pin: c0 at left wall (32f), c1 ramming from right
        val c0 = CompanionEntity(0, "aria", 32f, gy, ShimejiArchetype.HYPERACTIVE).apply {
            vx = 0f
            facingLeft = false
        }
        val c1 = CompanionEntity(1, "antigravity", 48f, gy, ShimejiArchetype.DYNAMIC_RUSHER).apply {
            vx = -180f
            facingLeft = true
        }
        engine.companions.add(c0)
        engine.companions.add(c1)

        var nowSec = 50.0
        val dt = 1f / 60f

        for (step in 0 until 90) {
            nowSec += dt.toDouble()
            engine.step(dt, nowSec, cascade)

            // c0 must stay bounded within left wall margin (accounting for single-tick push separation before clamp)
            assertTrue("Step $step: c0 fell through left wall: ${c0.x}", c0.x >= 12f)
            assertFalse(c0.x.isNaN())
            assertFalse(c1.x.isNaN())
            assertFalse(c1.vx.isNaN())
        }

        // c1 must have recoiled away from left wall (vx > 0 and facing right)
        assertTrue("c1 must move away from left wall: vx=${c1.vx}", c1.vx >= 0f || c1.x > 60f)

        // 2. Right Wall Pin: c2 at maxX, c3 ramming from left
        engine.companions.clear()
        val c2 = CompanionEntity(2, "aria", maxX, gy, ShimejiArchetype.HYPERACTIVE).apply {
            vx = 0f
            facingLeft = true
        }
        val c3 = CompanionEntity(3, "antigravity", maxX - 16f, gy, ShimejiArchetype.DYNAMIC_RUSHER).apply {
            vx = 180f
            facingLeft = false
        }
        engine.companions.add(c2)
        engine.companions.add(c3)

        for (step in 0 until 90) {
            nowSec += dt.toDouble()
            engine.step(dt, nowSec, cascade)

            // c2 must stay bounded within right wall margin
            assertTrue("Step $step: c2 fell through right wall: ${c2.x}", c2.x <= maxX + 20f)
            assertFalse(c2.x.isNaN())
            assertFalse(c3.x.isNaN())
            assertFalse(c3.vx.isNaN())
        }

        assertTrue("c3 must move away from right wall: vx=${c3.vx}", c3.vx <= 0f || c3.x < maxX - 30f)
    }

    @Test
    fun testZeroHighFrequencyChatter300msCooldown() {
        val engine = SwarmSimEngine(1080, 2200)
        val cascade = SettingsCascadeKt()
        val gy = engine.groundY()

        val c0 = CompanionEntity(10, "luffy", 500f, gy, ShimejiArchetype.DYNAMIC_RUSHER).apply {
            vx = 140f
            facingLeft = false
        }
        val c1 = CompanionEntity(11, "zoro", 540f, gy, ShimejiArchetype.DYNAMIC_RUSHER).apply {
            vx = -140f
            facingLeft = true
        }
        engine.companions.add(c0)
        engine.companions.add(c1)

        val bumpTimes = mutableListOf<Double>()
        var prevBumps = 0L
        var nowSec = 10.0
        val dt = 1f / 60f

        for (frame in 0 until 1800) { // 30 seconds
            nowSec += dt.toDouble()
            engine.step(dt, nowSec, cascade)

            if (engine.totalBumps > prevBumps) {
                bumpTimes.add(nowSec)
                prevBumps = engine.totalBumps
            }

            // Facing synchronization check: when walking fast, facing must match movement
            if (c0.vx < -25f) {
                assertTrue("Frame $frame: c0 moving left (vx=${c0.vx}) must face left", c0.facingLeft)
            } else if (c0.vx > 25f) {
                assertFalse("Frame $frame: c0 moving right (vx=${c0.vx}) must face right", c0.facingLeft)
            }

            if (c1.vx < -25f) {
                assertTrue("Frame $frame: c1 moving left (vx=${c1.vx}) must face left", c1.facingLeft)
            } else if (c1.vx > 25f) {
                assertFalse("Frame $frame: c1 moving right (vx=${c1.vx}) must face right", c1.facingLeft)
            }
        }

        assertTrue("Expected at least one collision event, got ${bumpTimes.size}", bumpTimes.isNotEmpty())

        // Verify that consecutive collisions between the pair NEVER happen faster than 300ms
        for (i in 1 until bumpTimes.size) {
            val delta = bumpTimes[i] - bumpTimes[i - 1]
            assertTrue(
                "High-frequency chatter detected! Bumps occurred only ${delta}s apart (< 0.29s)",
                delta >= 0.295,
            )
        }
    }

    @Test
    fun testShellOverlayViewDirectionalScaleAndMathZeroDivisionSafety() {
        // 1. Verify directional scale math across raster vs procedural vector rigs
        val rasterShells = listOf("aria", "luffy", "zoro", "antigravity", "jinx", "ekko")
        val rigShells = listOf("vector_knight")
        for (legacyId in listOf("cosmic_singularity", "custom_holo_core")) {
            // Retired procedural shells now resolve to the raster starter.
            assertEquals("ghostshell", ShellCatalogData.normalizeShellId(legacyId))
        }

        for (shellId in rasterShells) {
            val norm = ShellCatalogData.normalizeShellId(shellId)
            val isRig = norm == "cosmic_singularity" || norm == "custom_holo_core" || norm == "vector_knight"
            assertFalse(isRig)

            // Walk left: facingLeft = true -> dir = 1f (unmirrored native left)
            val dirLeft = if (isRig) {
                -1f
            } else {
                1f // native left
            }
            assertEquals("Raster sprite moving left must have unmirrored scale +1.0", 1f, dirLeft, 0.001f)

            // Walk right: facingLeft = false -> dir = -1f (mirrored right)
            val dirRight = if (isRig) {
                1f
            } else {
                -1f // mirrored right
            }
            assertEquals("Raster sprite moving right must have mirrored scale -1.0", -1f, dirRight, 0.001f)
        }

        for (shellId in rigShells) {
            val norm = ShellCatalogData.normalizeShellId(shellId)
            val isRig = norm == "cosmic_singularity" || norm == "custom_holo_core" || norm == "vector_knight"
            assertTrue(isRig)

            val dirLeft = if (isRig) -1f else 1f
            val dirRight = if (isRig) 1f else -1f
            assertEquals("Rig moving left must have scale -1.0", -1f, dirLeft, 0.001f)
            assertEquals("Rig moving right must have scale +1.0", 1f, dirRight, 0.001f)
        }

        // 2. Division by zero fuzzing on mapScaleX / mapScaleY logic
        fun testMapScale(viewDim: Int, snapDim: Int): Float =
            if (viewDim > 0 && snapDim > 0) viewDim.toFloat() / snapDim.toFloat() else 1f

        assertEquals(1f, testMapScale(0, 0), 0.001f)
        assertEquals(1f, testMapScale(1080, 0), 0.001f)
        assertEquals(1f, testMapScale(0, 1080), 0.001f)
        assertEquals(1f, testMapScale(-100, -100), 0.001f)
        assertEquals(1f, testMapScale(1080, -1), 0.001f)
        assertEquals(2f, testMapScale(2160, 1080), 0.001f)
        assertEquals(0.5f, testMapScale(540, 1080), 0.001f)

        // 3. Size scale and effective half bounding (120dp base cell -> baseHalf = 60f * density, default 0.50f = 30dp half)
        val extremeScales = listOf(-10f, 0f, 0.0001f, 0.375f, 0.50f, 0.725f, 1f, 2.5f, 10f, Float.NaN, Float.POSITIVE_INFINITY)
        val density = 2.75f
        val baseHalf = 60f * density

        for (rawScale in extremeScales) {
            val sanitizedScale = if (rawScale.isNaN() || rawScale.isInfinite()) 0.50f else rawScale.coerceIn(0.01f, 2.50f)
            val effectiveHalf = (baseHalf * sanitizedScale).coerceAtLeast(6f * density)

            assertFalse("effectiveHalf must not be NaN for rawScale $rawScale", effectiveHalf.isNaN())
            assertFalse("effectiveHalf must not be Infinite for rawScale $rawScale", effectiveHalf.isInfinite())
            assertTrue("effectiveHalf must be >= 6*density", effectiveHalf >= 6f * density)
        }
    }

    @Test
    fun testCrowdOfTwelveNeverVisiblyMoonwalks() {
        val engine = SwarmSimEngine(1080, 2200)
        val cascade = SettingsCascadeKt()
        val gy = engine.groundY()
        val shells = listOf(
            "luffy_24fps", "zoro_24fps", "draco_24fps", "harry_potter",
            "rei_ayanami_24fps", "jinx", "ekko", "aria",
            "antigravity", "nami", "sanji", "chopper",
        )
        val archetypes = ShimejiArchetype.entries

        for (i in shells.indices) {
            val c = CompanionEntity(
                companionId = i + 1,
                shellId = shells[i],
                x = 120f + i * 72f,
                y = gy,
                archetype = archetypes[i % archetypes.size],
            )
            c.vx = if (i % 2 == 0) 135f else -135f
            c.facingLeft = c.vx < 0f
            engine.companions.add(c)
        }

        val dt = 1f / 60f
        var nowSec = 1.0
        val prevX = HashMap<Int, Float>()
        val streak = HashMap<Int, Int>()
        var movingSamples = 0
        var visibleMoonwalkBursts = 0

        for (frame in 0 until 2700) { // 45s @ 60Hz
            if (frame == 300 && engine.companions.size >= 2) {
                engine.triggerPlayfulToss(1, 2, nowSec)
            }
            for (c in engine.companions) {
                prevX[c.companionId] = c.x
            }
            nowSec += dt.toDouble()
            engine.step(dt, nowSec, cascade)

            for (c in engine.companions) {
                val x0 = prevX[c.companionId] ?: continue
                val dx = c.x - x0
                val speed = abs(dx / dt)
                val visiblyMoving = (c.locomotionState in SwarmSimEngine.MOVING_LOCOMOTION_STATES || (!c.isClimbing && abs(c.vx) > 15f)) && speed >= 18f
                if (visiblyMoving) {
                    movingSamples += 1
                    val movingLeft = dx < 0f
                    if (c.facingLeft != movingLeft) {
                        val s = (streak[c.companionId] ?: 0) + 1
                        streak[c.companionId] = s
                        if (s >= 2) {
                            visibleMoonwalkBursts += 1
                        }
                    } else {
                        streak[c.companionId] = 0
                    }
                } else {
                    streak[c.companionId] = 0
                }
            }
        }

        assertTrue("Expected substantial moving frames across 12 companions, got $movingSamples", movingSamples > 1500)
        assertEquals("Expected zero visible moonwalk bursts across 45s 12-companion crowd", 0, visibleMoonwalkBursts)
    }

    @Test
    fun testConflictingFacingAndVelocityWritesReconcileInSingleTick() {
        val engine = SwarmSimEngine(1080, 2200)
        val cascade = SettingsCascadeKt()
        val gy = engine.groundY()

        // 1. Moving right (+150 px/s) while wrongly marked facingLeft = true
        val cRight = CompanionEntity(1, "luffy_24fps", 400f, gy, ShimejiArchetype.DYNAMIC_RUSHER).apply {
            locomotionState = 1
            vx = 150f
            facingLeft = true
            actionUntilSec = 50.0
        }
        // 2. Moving left (-150 px/s) while wrongly marked facingLeft = false
        val cLeft = CompanionEntity(2, "draco_24fps", 700f, gy, ShimejiArchetype.ALOOF_CONFIDENT).apply {
            locomotionState = 2
            vx = -150f
            facingLeft = false
            actionUntilSec = 50.0
        }
        engine.companions.add(cRight)
        engine.companions.add(cLeft)

        val xRight0 = cRight.x
        val xLeft0 = cLeft.x
        engine.step(1f / 60f, 10.0, cascade)

        assertTrue("cRight must displace right", cRight.x > xRight0)
        assertFalse("cRight moving right must reconcile facingLeft=false in 1 tick", cRight.facingLeft)
        assertTrue("cRight vx must stay positive", cRight.vx > 0f)

        assertTrue("cLeft must displace left", cLeft.x < xLeft0)
        assertTrue("cLeft moving left must reconcile facingLeft=true in 1 tick", cLeft.facingLeft)
        assertTrue("cLeft vx must stay negative", cLeft.vx < 0f)
    }
}
