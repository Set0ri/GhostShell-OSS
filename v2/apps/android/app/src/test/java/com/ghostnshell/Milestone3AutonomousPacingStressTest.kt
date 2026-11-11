package com.ghostnshell

import com.ghostnshell.engine.CompanionEntity
import com.ghostnshell.engine.SettingsCascadeKt
import com.ghostnshell.engine.ShimejiArchetype
import com.ghostnshell.engine.SwarmSimEngine
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

class Milestone3AutonomousPacingStressTest {

    @Test
    fun testEliminationOfSubsecondTwitchyFidgetingAndSustainedWalk() {
        val engine = SwarmSimEngine(1080, 2200)
        val cascade = SettingsCascadeKt()
        val gy = engine.groundY()

        val c = CompanionEntity(
            companionId = 1,
            shellId = "luffy_24fps",
            x = 400f,
            y = gy,
            archetype = ShimejiArchetype.DYNAMIC_RUSHER,
        ).apply {
            vx = 0f
            isGrounded = true
            locomotionState = 0 // Stand
            currentActionName = "Stand"
            actionUntilSec = 0.0 // Ready to transition
            facingLeft = false
        }
        engine.companions.add(c)

        var nowSec = 100.0
        val dt = 1f / 60f

        // Step 1: Trigger autonomous transition into Walk
        nowSec += dt.toDouble()
        engine.step(dt, nowSec, cascade)

        assertEquals("Companion should transition to Walk", 1, c.locomotionState)
        assertEquals("Action name should be Walk", "Walk", c.currentActionName)
        val walkDuration = c.actionUntilSec - nowSec
        println("[EMPIRICAL] Walk duration scheduled: ${walkDuration}s")
        assertTrue("Walk duration must be between 4.0 and 9.0s, got $walkDuration", walkDuration in 3.99..9.01)

        val initialWalkSpeed = abs(c.vx)
        println("[EMPIRICAL] Initial walk speed: $initialWalkSpeed px/s")
        assertTrue("Initial walk speed must be >= 60 px/s, got $initialWalkSpeed", initialWalkSpeed >= 60f)

        // Step through 0.5s (30 frames): verify NO velocity decay into stutter walk (< 12 px/s)
        for (f in 1..30) {
            nowSec += dt.toDouble()
            engine.step(dt, nowSec, cascade)

            assertEquals("Must sustain Walk state at frame $f (t=${f * dt}s)", 1, c.locomotionState)
            val currentSpeed = abs(c.vx)
            assertTrue(
                "Velocity decayed into stutter walk at frame $f (t=${f * dt}s): speed = $currentSpeed px/s",
                currentSpeed >= initialWalkSpeed * 0.95f
            )
        }

        // Step through to 3.5s (210 frames total): walking must remain sustained
        for (f in 31..210) {
            nowSec += dt.toDouble()
            engine.step(dt, nowSec, cascade)

            assertEquals("Must remain in Walk state without early fidget at t=${f * dt}s", 1, c.locomotionState)
            val currentSpeed = abs(c.vx)
            assertTrue(
                "Walking speed decayed prematurely at t=${f * dt}s: speed = $currentSpeed px/s",
                currentSpeed >= initialWalkSpeed * 0.90f
            )
        }
    }

    @Test
    fun testLandingSquashRecoveryHolds1Point5SecondsWithoutFloorRicochet() {
        val engine = SwarmSimEngine(1080, 2200)
        val cascade = SettingsCascadeKt()
        val gy = engine.groundY()

        // Companion airborne falling towards ground
        val c = CompanionEntity(
            companionId = 2,
            shellId = "zoro_24fps",
            x = 500f,
            y = gy - 15f,
            archetype = ShimejiArchetype.STOIC_WANDERER,
        ).apply {
            vy = 280f
            vx = 0f
            isGrounded = false
            locomotionState = 4 // Fall
            currentActionName = "Fall"
        }
        engine.companions.add(c)

        var nowSec = 200.0
        val dt = 1f / 60f

        // Advance frames until touchdown occurs
        var safetySteps = 0
        while (!c.isGrounded && safetySteps < 20) {
            nowSec += dt.toDouble()
            engine.step(dt, nowSec, cascade)
            safetySteps++
        }

        assertEquals("Companion must enter Land state on touchdown", 5, c.locomotionState)
        assertEquals("Landing", c.currentActionName)
        assertTrue("Must be grounded", c.isGrounded)
        val holdDuration = c.actionUntilSec - nowSec
        println("[EMPIRICAL] Landing recovery hold duration: ${holdDuration}s")
        assertTrue("Landing recovery must hold for ~1.50s, got $holdDuration", holdDuration in 1.45..1.55)

        // Step through 0.5s, 1.0s, and 1.40s: MUST remain in Land state
        val totalCheckFrames = (1.40f / dt).toInt()
        for (f in 1..totalCheckFrames) {
            nowSec += dt.toDouble()
            engine.step(dt, nowSec, cascade)

            assertEquals(
                "Companion prematurely ricocheted out of Land at step $f (t=${f * dt}s)",
                5,
                c.locomotionState
            )
            assertEquals("Landing", c.currentActionName)
            assertEquals("Floor y must be preserved", gy, c.y, 0.01f)
        }

        // Advance past 1.50s: companion must recover from Land into calm Stand (Idle)
        for (f in 1..15) {
            nowSec += dt.toDouble()
            engine.step(dt, nowSec, cascade)
        }

        assertEquals("Companion should have transitioned to Stand (Idle)", 0, c.locomotionState)
        assertEquals("Stand", c.currentActionName)
        val idleDwell = c.actionUntilSec - nowSec
        println("[EMPIRICAL] Post-landing idle dwell scheduled: ${idleDwell}s")
        assertTrue("Post-landing idle dwell must be in 4.0-15.0s, got $idleDwell", idleDwell in 3.99..15.01)
    }

    @Test
    fun testActiveBumpRecoilImpulsePreservation() {
        val engine = SwarmSimEngine(1080, 2200)
        val cascade = SettingsCascadeKt()
        val gy = engine.groundY()

        // Two companions on collision course
        val a = CompanionEntity(10, "luffy", 500f, gy, ShimejiArchetype.DYNAMIC_RUSHER).apply {
            vx = 140f
            facingLeft = false
            isGrounded = true
            locomotionState = 1
        }
        val b = CompanionEntity(11, "zoro", 520f, gy, ShimejiArchetype.STOIC_WANDERER).apply {
            vx = -140f
            facingLeft = true
            isGrounded = true
            locomotionState = 1
        }
        engine.companions.add(a)
        engine.companions.add(b)

        var nowSec = 300.0
        val dt = 1f / 60f

        // Step 1: Bump collision occurs
        nowSec += dt.toDouble()
        engine.step(dt, nowSec, cascade)

        println("[EMPIRICAL] Post-bump velocities: a.vx=${a.vx}, b.vx=${b.vx}")
        assertTrue("Companion A must recoil left (vx < 0), got ${a.vx}", a.vx < -100f)
        assertTrue("Companion B must recoil right (vx > 0), got ${b.vx}", b.vx > 100f)
        assertTrue("A must face left", a.facingLeft)
        assertFalse("B must face right", b.facingLeft)

        val recoilSpeedA = abs(a.vx)
        val recoilSpeedB = abs(b.vx)

        // Step across 6 frames (0.1s): recoil velocities must smoothly persist, NOT abruptly set to 0
        for (f in 1..6) {
            nowSec += dt.toDouble()
            engine.step(dt, nowSec, cascade)

            assertTrue(
                "Companion A recoil velocity unexpectedly zeroed at frame $f: ${a.vx}",
                abs(a.vx) > recoilSpeedA * 0.40f
            )
            assertTrue(
                "Companion B recoil velocity unexpectedly zeroed at frame $f: ${b.vx}",
                abs(b.vx) > recoilSpeedB * 0.40f
            )
        }
    }
}
