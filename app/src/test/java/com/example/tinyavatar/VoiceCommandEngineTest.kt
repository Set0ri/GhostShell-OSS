package com.example.tinyavatar

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class VoiceCommandEngineTest {

    @Test
    fun testExactMatches() {
        val jump = VoiceCommandEngine.parse("jump")
        assertTrue(jump is VoiceCommandResult.Success)
        assertEquals(MascotCommand.JUMP, (jump as VoiceCommandResult.Success).command)

        val walkLeft = VoiceCommandEngine.parse("walk left")
        assertTrue(walkLeft is VoiceCommandResult.Success)
        assertEquals(MascotCommand.WALK_LEFT, (walkLeft as VoiceCommandResult.Success).command)

        val walkRight = VoiceCommandEngine.parse("walk right")
        assertTrue(walkRight is VoiceCommandResult.Success)
        assertEquals(MascotCommand.WALK_RIGHT, (walkRight as VoiceCommandResult.Success).command)

        val climb = VoiceCommandEngine.parse("climb")
        assertTrue(climb is VoiceCommandResult.Success)
        assertEquals(MascotCommand.CLIMB, (climb as VoiceCommandResult.Success).command)

        val sit = VoiceCommandEngine.parse("sit")
        assertTrue(sit is VoiceCommandResult.Success)
        assertEquals(MascotCommand.SIT, (sit as VoiceCommandResult.Success).command)

        val stand = VoiceCommandEngine.parse("stand")
        assertTrue(stand is VoiceCommandResult.Success)
        assertEquals(MascotCommand.STAND, (stand as VoiceCommandResult.Success).command)
    }

    @Test
    fun testSynonymsAndPhrases() {
        val hop = VoiceCommandEngine.parse("hop up please")
        assertTrue(hop is VoiceCommandResult.Success)
        assertEquals(MascotCommand.JUMP, (hop as VoiceCommandResult.Success).command)

        val stop = VoiceCommandEngine.parse("freeze!")
        assertTrue(stop is VoiceCommandResult.Success)
        assertEquals(MascotCommand.STAND, (stop as VoiceCommandResult.Success).command)

        val scale = VoiceCommandEngine.parse("scale the wall")
        assertTrue(scale is VoiceCommandResult.Success)
        assertEquals(MascotCommand.CLIMB, (scale as VoiceCommandResult.Success).command)

        val dance = VoiceCommandEngine.parse("party time dance")
        assertTrue(dance is VoiceCommandResult.Success)
        assertEquals(MascotCommand.DANCE, (dance as VoiceCommandResult.Success).command)

        val sleep = VoiceCommandEngine.parse("goodnight")
        assertTrue(sleep is VoiceCommandResult.Success)
        assertEquals(MascotCommand.SLEEP, (sleep as VoiceCommandResult.Success).command)

        val directSleep = VoiceCommandEngine.parse("sleep")
        assertTrue(directSleep is VoiceCommandResult.Success)
        assertEquals(MascotCommand.SLEEP, (directSleep as VoiceCommandResult.Success).command)

        val goToSleep = VoiceCommandEngine.parse("go to sleep now")
        assertTrue(goToSleep is VoiceCommandResult.Success)
        assertEquals(MascotCommand.SLEEP, (goToSleep as VoiceCommandResult.Success).command)

        val directWalk = VoiceCommandEngine.parse("walk")
        assertTrue(directWalk is VoiceCommandResult.Success)
        assertEquals(MascotCommand.WALK, (directWalk as VoiceCommandResult.Success).command)

        val startWalking = VoiceCommandEngine.parse("start walking forward")
        assertTrue(startWalking is VoiceCommandResult.Success)
        assertEquals(MascotCommand.WALK, (startWalking as VoiceCommandResult.Success).command)

        val screenshot = VoiceCommandEngine.parse("take a screenshot")
        assertTrue(screenshot is VoiceCommandResult.Success)
        assertEquals(MascotCommand.SCREENSHOT, (screenshot as VoiceCommandResult.Success).command)
    }

    @Test
    fun testPunctuationAndCasing() {
        val mixedJump = VoiceCommandEngine.parse("  JUMP!  ")
        assertTrue(mixedJump is VoiceCommandResult.Success)
        assertEquals(MascotCommand.JUMP, (mixedJump as VoiceCommandResult.Success).command)

        val punctWalk = VoiceCommandEngine.parse("Can you walk left, please?")
        assertTrue(punctWalk is VoiceCommandResult.Success)
        assertEquals(MascotCommand.WALK_LEFT, (punctWalk as VoiceCommandResult.Success).command)

        val punctWalkDirect = VoiceCommandEngine.parse("Walk, please!")
        assertTrue(punctWalkDirect is VoiceCommandResult.Success)
        assertEquals(MascotCommand.WALK, (punctWalkDirect as VoiceCommandResult.Success).command)
    }

    @Test
    fun testRunAndSprintVariants() {
        val runLeft = VoiceCommandEngine.parse("dash left")
        assertTrue(runLeft is VoiceCommandResult.Success)
        assertEquals(MascotCommand.RUN_LEFT, (runLeft as VoiceCommandResult.Success).command)

        val runRight = VoiceCommandEngine.parse("run right quickly")
        assertTrue(runRight is VoiceCommandResult.Success)
        assertEquals(MascotCommand.RUN_RIGHT, (runRight as VoiceCommandResult.Success).command)
    }

    @Test
    fun testHardenedVoiceCommands() {
        // Walk Left variations
        listOf("walk left", "go left", "head left", "turn left", "walk to the left").forEach { phrase ->
            val res = VoiceCommandEngine.parse(phrase)
            assertTrue("Expected success for '$phrase'", res is VoiceCommandResult.Success)
            assertEquals("Expected WALK_LEFT for '$phrase'", MascotCommand.WALK_LEFT, (res as VoiceCommandResult.Success).command)
        }

        // Walk Right variations
        listOf("walk right", "go right", "head right", "turn right", "walk to the right").forEach { phrase ->
            val res = VoiceCommandEngine.parse(phrase)
            assertTrue("Expected success for '$phrase'", res is VoiceCommandResult.Success)
            assertEquals("Expected WALK_RIGHT for '$phrase'", MascotCommand.WALK_RIGHT, (res as VoiceCommandResult.Success).command)
        }

        // Sleep variations
        listOf("sleep", "go to sleep", "fall asleep", "sleep now", "time to sleep", "cozy nap", "goodnight", "snooze", "take a nap").forEach { phrase ->
            val res = VoiceCommandEngine.parse(phrase)
            assertTrue("Expected success for '$phrase'", res is VoiceCommandResult.Success)
            assertEquals("Expected SLEEP for '$phrase'", MascotCommand.SLEEP, (res as VoiceCommandResult.Success).command)
        }

        // Wake Up variations
        listOf("wake up", "wake", "get up", "stand").forEach { phrase ->
            val res = VoiceCommandEngine.parse(phrase)
            assertTrue("Expected success for '$phrase'", res is VoiceCommandResult.Success)
            assertEquals("Expected STAND for '$phrase'", MascotCommand.STAND, (res as VoiceCommandResult.Success).command)
        }
    }

    @Test
    fun testUnrecognizedFallback() {
        val unknown = VoiceCommandEngine.parse("what is the airspeed velocity of an unladen swallow")
        assertTrue(unknown is VoiceCommandResult.Unrecognized)
        val unrecognized = unknown as VoiceCommandResult.Unrecognized
        assertTrue(unrecognized.suggestionText.contains("jump"))
    }

    @Test
    fun testEmptyOrBlankInput() {
        val empty = VoiceCommandEngine.parse("")
        assertTrue(empty is VoiceCommandResult.Unrecognized)

        val nullInput = VoiceCommandEngine.parse(null)
        assertTrue(nullInput is VoiceCommandResult.Unrecognized)
    }

    @Test
    fun test24FpsCompanionNameStripping() {
        val reiSit = VoiceCommandEngine.parse("Rei sit")
        assertTrue(reiSit is VoiceCommandResult.Success)
        assertEquals(MascotCommand.SIT, (reiSit as VoiceCommandResult.Success).command)

        val ayanamiJump = VoiceCommandEngine.parse("Hey Ayanami, jump!")
        assertTrue(ayanamiJump is VoiceCommandResult.Success)
        assertEquals(MascotCommand.JUMP, (ayanamiJump as VoiceCommandResult.Success).command)

        val nikaDance = VoiceCommandEngine.parse("Nika dance")
        assertTrue(nikaDance is VoiceCommandResult.Success)
        assertEquals(MascotCommand.DANCE, (nikaDance as VoiceCommandResult.Success).command)

        val cyberSleep = VoiceCommandEngine.parse("Cyber sleep")
        assertTrue(cyberSleep is VoiceCommandResult.Success)
        assertEquals(MascotCommand.SLEEP, (cyberSleep as VoiceCommandResult.Success).command)
    }
}
