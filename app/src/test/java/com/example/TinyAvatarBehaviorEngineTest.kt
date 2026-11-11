package com.example

import com.example.tinyavatar.*
import org.junit.Assert.*
import org.junit.Test

class TinyAvatarBehaviorEngineTest {

    @Test
    fun testEngineInitialization() {
        // Verify that Actions and Behaviors were successfully loaded from JSON
        assertFalse("Actions map should not be empty", TinyAvatarBehaviorEngine.actions.isEmpty())
        assertFalse("Behaviors map should not be empty", TinyAvatarBehaviorEngine.behaviors.isEmpty())

        // Verify some specific key actions exist
        assertNotNull("Stand action must exist", TinyAvatarBehaviorEngine.actions["Stand"])
        assertNotNull("Walk action must exist", TinyAvatarBehaviorEngine.actions["Walk"])
        assertNotNull("ClimbWall action must exist", TinyAvatarBehaviorEngine.actions["ClimbWall"])
        assertNotNull("Falling action must exist", TinyAvatarBehaviorEngine.actions["Falling"])
    }

    @Test
    fun testMandatoryStandActionEnforcement() {
        // Rule: "all behaviours should end with stand action."
        for ((name, behavior) in TinyAvatarBehaviorEngine.behaviors) {
            val lastAction = behavior.actionsSequence.lastOrNull()
            assertEquals(
                "Behavior '$name' must end with 'Stand' action",
                "Stand",
                lastAction
            )
        }
    }

    @Test
    fun testLocationSuitability() {
        // Mock EngineState for FLOOR
        val floorState = EngineState(
            currentX = 500,
            currentY = 1800,
            targetY = 1800,
            screenWidth = 1080,
            screenHeight = 2400,
            isDragging = false,
            isChillAutoMode = false,
            leftWallX = 50,
            rightWallX = 1030,
            ceilingY = 100,
            floorY = 1800
        )

        // Mock EngineState for WALL
        val wallState = EngineState(
            currentX = 50,
            currentY = 1000,
            targetY = 1800,
            screenWidth = 1080,
            screenHeight = 2400,
            isDragging = false,
            isChillAutoMode = false,
            leftWallX = 50,
            rightWallX = 1030,
            ceilingY = 100,
            floorY = 1800
        )

        // Mock EngineState for IN_AIR
        val airState = EngineState(
            currentX = 500,
            currentY = 1000,
            targetY = 1800,
            screenWidth = 1080,
            screenHeight = 2400,
            isDragging = false,
            isChillAutoMode = false,
            leftWallX = 50,
            rightWallX = 1030,
            ceilingY = 100,
            floorY = 1800
        )

        // Rule: "walk stand is on floor."
        assertTrue("Stand should be suitable on floor", TinyAvatarBehaviorEngine.isActionSuitableForState("Stand", floorState))
        assertTrue("Walk should be suitable on floor", TinyAvatarBehaviorEngine.isActionSuitableForState("Walk", floorState))
        assertFalse("Walk should NOT be preferred in air", TinyAvatarBehaviorEngine.isActionSuitableForState("Walk", airState))

        // Rule: "climb is on wall."
        assertTrue("ClimbWall should be suitable on wall", TinyAvatarBehaviorEngine.isActionSuitableForState("ClimbWall", wallState))
        assertFalse("ClimbWall should NOT be suitable in air", TinyAvatarBehaviorEngine.isActionSuitableForState("ClimbWall", airState))

        // Rule: "falling is in air."
        assertTrue("Falling should be suitable in air", TinyAvatarBehaviorEngine.isActionSuitableForState("Falling", airState))
        assertFalse("Falling should NOT be suitable on floor", TinyAvatarBehaviorEngine.isActionSuitableForState("Falling", floorState))
    }

    @Test
    fun testBehaviorTransitions() {
        // Verify state condition evaluation
        val floorState = EngineState(
            currentX = 500,
            currentY = 1800,
            targetY = 1800,
            screenWidth = 1080,
            screenHeight = 2400,
            isDragging = false,
            isChillAutoMode = false,
            leftWallX = 50,
            rightWallX = 1030,
            ceilingY = 100,
            floorY = 1800
        )

        // StandUp is valid on floor
        val nextFromStandUp = TinyAvatarBehaviorEngine.selectNextBehavior("StandUp", floorState)
        assertNotNull("Next behavior from StandUp on floor should not be null", nextFromStandUp)

        // Climbing wall is valid on wall
        val wallState = EngineState(
            currentX = 50,
            currentY = 1000,
            targetY = 1800,
            screenWidth = 1080,
            screenHeight = 2400,
            isDragging = false,
            isChillAutoMode = false,
            leftWallX = 50,
            rightWallX = 1030,
            ceilingY = 100,
            floorY = 1800
        )
        val nextFromClimb = TinyAvatarBehaviorEngine.selectNextBehavior("ClimbAlongWall", wallState)
        assertNotNull("Next behavior from ClimbAlongWall on wall should not be null", nextFromClimb)
    }
}
