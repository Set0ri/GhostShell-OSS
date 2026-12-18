package com.example.tinyavatar

import android.content.Context
import androidx.compose.ui.geometry.Offset
import com.example.ui.components.AvatarState
import com.squareup.moshi.JsonClass
import com.squareup.moshi.Moshi
import com.squareup.moshi.Types
import com.squareup.moshi.kotlin.reflect.KotlinJsonAdapterFactory

enum class ActionLocation {
    FLOOR,
    LEFT_WALL,
    RIGHT_WALL,
    CEILING,
    IN_AIR
}

enum class ConditionType {
    ON_FLOOR,
    ON_WALL,
    ON_CEILING,
    ALWAYS
}

@JsonClass(generateAdapter = true)
data class ActionFrame(
    val imageIndex: Int,
    val velocityX: Int, // Native pixel displacement per tick (usually 80ms)
    val velocityY: Int,
    val duration: Int   // Number of ticks to hold this frame
)

@JsonClass(generateAdapter = true)
data class TinyAvatarAction(
    val name: String,
    val type: String, // Stay, Move, Animate, Embedded
    val borderType: String, // Floor, Ceiling, Wall, None
    val preferredLocations: List<ActionLocation> = emptyList(),
    val frames: List<ActionFrame>
)

@JsonClass(generateAdapter = true)
data class NextBehaviorWeight(
    val behaviorName: String,
    val weight: Int
)

@JsonClass(generateAdapter = true)
data class TinyAvatarBehavior(
    val name: String,
    val conditionType: ConditionType = ConditionType.ALWAYS,
    val actionsSequence: List<String>,
    val nextBehaviors: List<NextBehaviorWeight>
)

/**
 * The runtime state tracked inside our modular TinyAvatar simulation engine.
 */
data class EngineState(
    val currentX: Int,
    val currentY: Int,
    val targetY: Int,
    val screenWidth: Int,
    val screenHeight: Int,
    val isDragging: Boolean,
    val isChillAutoMode: Boolean,
    val leftWallX: Int,
    val rightWallX: Int,
    val ceilingY: Int,
    val floorY: Int
)

/**
 * Centrally manages the collection of all behaviors and actions.
 * Parsed dynamically from JSON configurations to make it extremely extensible, modular, and easy to test.
 */
object TinyAvatarBehaviorEngine {

    private val moshi = Moshi.Builder()
        .addLast(KotlinJsonAdapterFactory())
        .build()

    // Fallback static strings in case asset reading is unavailable (e.g. during standalone unit tests)
    private val ACTIONS_JSON_FALLBACK = """
    [
      {
        "name": "Stand",
        "type": "Stay",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [{"imageIndex": 1, "velocityX": 0, "velocityY": 0, "duration": 250}]
      },
      {
        "name": "Walk",
        "type": "Move",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [
          {"imageIndex": 2, "velocityX": -2, "velocityY": 0, "duration": 6},
          {"imageIndex": 3, "velocityX": -2, "velocityY": 0, "duration": 6}
        ]
      },
      {
        "name": "Run",
        "type": "Move",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [
          {"imageIndex": 2, "velocityX": -4, "velocityY": 0, "duration": 3},
          {"imageIndex": 3, "velocityX": -4, "velocityY": 0, "duration": 3}
        ]
      },
      {
        "name": "Dash",
        "type": "Move",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [
          {"imageIndex": 2, "velocityX": -8, "velocityY": 0, "duration": 2},
          {"imageIndex": 3, "velocityX": -8, "velocityY": 0, "duration": 2}
        ]
      },
      {
        "name": "Sit",
        "type": "Stay",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [{"imageIndex": 11, "velocityX": 0, "velocityY": 0, "duration": 250}]
      },
      {
        "name": "SitAndLookUp",
        "type": "Stay",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [{"imageIndex": 48, "velocityX": 0, "velocityY": 0, "duration": 250}]
      },
      {
        "name": "SitAndLookAtMouse",
        "type": "Stay",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [
          {"imageIndex": 48, "velocityX": 0, "velocityY": 0, "duration": 125},
          {"imageIndex": 11, "velocityX": 0, "velocityY": 0, "duration": 125}
        ]
      },
      {
        "name": "SitAndSpinHeadAction",
        "type": "Animate",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [
          {"imageIndex": 16, "velocityX": 0, "velocityY": 0, "duration": 5}, {"imageIndex": 28, "velocityX": 0, "velocityY": 0, "duration": 5}, {"imageIndex": 17, "velocityX": 0, "velocityY": 0, "duration": 5}, {"imageIndex": 29, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 29, "velocityX": 0, "velocityY": 0, "duration": 5}, {"imageIndex": 17, "velocityX": 0, "velocityY": 0, "duration": 5}, {"imageIndex": 28, "velocityX": 0, "velocityY": 0, "duration": 5}, {"imageIndex": 16, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 27, "velocityX": 0, "velocityY": 0, "duration": 5}, {"imageIndex": 15, "velocityX": 0, "velocityY": 0, "duration": 5}, {"imageIndex": 26, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 26, "velocityX": 0, "velocityY": 0, "duration": 5}, {"imageIndex": 15, "velocityX": 0, "velocityY": 0, "duration": 5}, {"imageIndex": 27, "velocityX": 0, "velocityY": 0, "duration": 5}, {"imageIndex": 16, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 28, "velocityX": 0, "velocityY": 0, "duration": 5}, {"imageIndex": 17, "velocityX": 0, "velocityY": 0, "duration": 5}, {"imageIndex": 29, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 29, "velocityX": 0, "velocityY": 0, "duration": 5}, {"imageIndex": 17, "velocityX": 0, "velocityY": 0, "duration": 5}, {"imageIndex": 28, "velocityX": 0, "velocityY": 0, "duration": 5}, {"imageIndex": 16, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 27, "velocityX": 0, "velocityY": 0, "duration": 5}, {"imageIndex": 15, "velocityX": 0, "velocityY": 0, "duration": 5}
        ]
      },
      {
        "name": "SitWithLegsUp",
        "type": "Stay",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [{"imageIndex": 30, "velocityX": 0, "velocityY": 16, "duration": 250}]
      },
      {
        "name": "SitWithLegsDown",
        "type": "Stay",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [{"imageIndex": 31, "velocityX": 0, "velocityY": 16, "duration": 250}]
      },
      {
        "name": "SitAndDangleLegs",
        "type": "Stay",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [
          {"imageIndex": 31, "velocityX": 0, "velocityY": 16, "duration": 5},
          {"imageIndex": 32, "velocityX": 0, "velocityY": 16, "duration": 15},
          {"imageIndex": 31, "velocityX": 0, "velocityY": 16, "duration": 5},
          {"imageIndex": 33, "velocityX": 0, "velocityY": 16, "duration": 15}
        ]
      },
      {
        "name": "Sprawl",
        "type": "Stay",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [{"imageIndex": 21, "velocityX": 0, "velocityY": 0, "duration": 250}]
      },
      {
        "name": "Creep",
        "type": "Move",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [
          {"imageIndex": 20, "velocityX": 0, "velocityY": 0, "duration": 28},
          {"imageIndex": 20, "velocityX": -2, "velocityY": 0, "duration": 4},
          {"imageIndex": 21, "velocityX": -2, "velocityY": 0, "duration": 4},
          {"imageIndex": 21, "velocityX": -1, "velocityY": 0, "duration": 4},
          {"imageIndex": 21, "velocityX": 0, "velocityY": 0, "duration": 24}
        ]
      },
      {
        "name": "GrabCeiling",
        "type": "Stay",
        "borderType": "Ceiling",
        "preferredLocations": ["CEILING"],
        "frames": [{"imageIndex": 23, "velocityX": 0, "velocityY": -80, "duration": 250}]
      },
      {
        "name": "ClimbCeiling",
        "type": "Move",
        "borderType": "Ceiling",
        "preferredLocations": ["CEILING"],
        "frames": [
          {"imageIndex": 25, "velocityX": 0, "velocityY": -80, "duration": 16},
          {"imageIndex": 25, "velocityX": -1, "velocityY": 0, "duration": 4},
          {"imageIndex": 23, "velocityX": -1, "velocityY": 0, "duration": 4},
          {"imageIndex": 24, "velocityX": -1, "velocityY": 0, "duration": 4},
          {"imageIndex": 24, "velocityX": 0, "velocityY": -80, "duration": 16},
          {"imageIndex": 24, "velocityX": -2, "velocityY": 0, "duration": 4},
          {"imageIndex": 23, "velocityX": -2, "velocityY": 0, "duration": 4},
          {"imageIndex": 25, "velocityX": -2, "velocityY": 0, "duration": 4}
        ]
      },
      {
        "name": "GrabWall",
        "type": "Stay",
        "borderType": "Wall",
        "preferredLocations": ["LEFT_WALL", "RIGHT_WALL"],
        "frames": [{"imageIndex": 13, "velocityX": 0, "velocityY": 0, "duration": 250}]
      },
      {
        "name": "ClimbWall",
        "type": "Move",
        "borderType": "Wall",
        "preferredLocations": ["LEFT_WALL", "RIGHT_WALL"],
        "frames": [
          {"imageIndex": 14, "velocityX": 0, "velocityY": 0, "duration": 16},
          {"imageIndex": 14, "velocityX": 0, "velocityY": -1, "duration": 4},
          {"imageIndex": 12, "velocityX": 0, "velocityY": -1, "duration": 4},
          {"imageIndex": 13, "velocityX": 0, "velocityY": -1, "duration": 4},
          {"imageIndex": 13, "velocityX": 0, "velocityY": 0, "duration": 16},
          {"imageIndex": 13, "velocityX": 0, "velocityY": -2, "duration": 4},
          {"imageIndex": 12, "velocityX": 0, "velocityY": -2, "duration": 4},
          {"imageIndex": 14, "velocityX": 0, "velocityY": -2, "duration": 4}
        ]
      },
      {
        "name": "FallWithIe",
        "type": "Embedded",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [{"imageIndex": 36, "velocityX": 0, "velocityY": 0, "duration": 250}]
      },
      {
        "name": "WalkWithIe",
        "type": "Embedded",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [
          {"imageIndex": 34, "velocityX": -2, "velocityY": 0, "duration": 6},
          {"imageIndex": 35, "velocityX": -2, "velocityY": 0, "duration": 6},
          {"imageIndex": 34, "velocityX": -2, "velocityY": 0, "duration": 6},
          {"imageIndex": 36, "velocityX": -2, "velocityY": 0, "duration": 6}
        ]
      },
      {
        "name": "RunWithIe",
        "type": "Embedded",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [
          {"imageIndex": 34, "velocityX": -8, "velocityY": 0, "duration": 2},
          {"imageIndex": 35, "velocityX": -8, "velocityY": 0, "duration": 2},
          {"imageIndex": 34, "velocityX": -8, "velocityY": 0, "duration": 2},
          {"imageIndex": 36, "velocityX": -8, "velocityY": 0, "duration": 2}
        ]
      },
      {
        "name": "ThrowIe",
        "type": "Embedded",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [{"imageIndex": 37, "velocityX": 0, "velocityY": 0, "duration": 40}]
      },
      {
        "name": "Jumping",
        "type": "Embedded",
        "borderType": "None",
        "preferredLocations": ["FLOOR", "IN_AIR"],
        "frames": [{"imageIndex": 22, "velocityX": 0, "velocityY": 0, "duration": 250}]
      },
      {
        "name": "Falling",
        "type": "Embedded",
        "borderType": "None",
        "preferredLocations": ["IN_AIR"],
        "frames": [{"imageIndex": 4, "velocityX": 0, "velocityY": 0, "duration": 250}]
      },
      {
        "name": "Bouncing",
        "type": "Animate",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [
          {"imageIndex": 18, "velocityX": 0, "velocityY": 0, "duration": 4},
          {"imageIndex": 19, "velocityX": 0, "velocityY": 0, "duration": 4}
        ]
      },
      {
        "name": "Tripping",
        "type": "Animate",
        "borderType": "Floor",
        "preferredLocations": ["FLOOR"],
        "frames": [
          {"imageIndex": 19, "velocityX": -8, "velocityY": 0, "duration": 8},
          {"imageIndex": 18, "velocityX": -4, "velocityY": 0, "duration": 4},
          {"imageIndex": 20, "velocityX": -2, "velocityY": 0, "duration": 4},
          {"imageIndex": 20, "velocityX": 0, "velocityY": 0, "duration": 10},
          {"imageIndex": 19, "velocityX": -4, "velocityY": -24, "duration": 4}
        ]
      },
      {
        "name": "Pinched",
        "type": "Embedded",
        "borderType": "None",
        "preferredLocations": ["IN_AIR"],
        "frames": [
          {"imageIndex": 9, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 7, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 5, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 47, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 6, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 8, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 10, "velocityX": 0, "velocityY": 0, "duration": 5}
        ]
      },
      {
        "name": "Resisting",
        "type": "Embedded",
        "borderType": "None",
        "preferredLocations": ["IN_AIR"],
        "frames": [
          {"imageIndex": 5, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 6, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 5, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 6, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 1, "velocityX": 0, "velocityY": 0, "duration": 50},
          {"imageIndex": 5, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 6, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 5, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 6, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 5, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 6, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 5, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 6, "velocityX": 0, "velocityY": 0, "duration": 5},
          {"imageIndex": 1, "velocityX": 0, "velocityY": 0, "duration": 100}
        ]
      }
    ]
    """.trimIndent()

    private val BEHAVIORS_JSON_FALLBACK = """
    [
      {
        "name": "StandUp",
        "conditionType": "ON_FLOOR",
        "actionsSequence": ["Stand"],
        "nextBehaviors": [
          {"behaviorName": "SitDown", "weight": 100},
          {"behaviorName": "WalkAlongWorkAreaFloor", "weight": 100}
        ]
      },
      {
        "name": "SitDown",
        "conditionType": "ON_FLOOR",
        "actionsSequence": ["Sit"],
        "nextBehaviors": [
          {"behaviorName": "SitWhileDanglingLegs", "weight": 100},
          {"behaviorName": "LieDown", "weight": 100},
          {"behaviorName": "StandUp", "weight": 100}
        ]
      },
      {
        "name": "SitWhileDanglingLegs",
        "conditionType": "ON_FLOOR",
        "actionsSequence": ["SitWithLegsUp", "SitWithLegsDown", "SitAndDangleLegs"],
        "nextBehaviors": [
          {"behaviorName": "StandUp", "weight": 100},
          {"behaviorName": "SitDown", "weight": 100}
        ]
      },
      {
        "name": "LieDown",
        "conditionType": "ON_FLOOR",
        "actionsSequence": ["Sprawl"],
        "nextBehaviors": [
          {"behaviorName": "SitDown", "weight": 100},
          {"behaviorName": "CrawlAlongWorkAreaFloor", "weight": 100}
        ]
      },
      {
        "name": "WalkAlongWorkAreaFloor",
        "conditionType": "ON_FLOOR",
        "actionsSequence": ["Walk"],
        "nextBehaviors": [
          {"behaviorName": "StandUp", "weight": 100},
          {"behaviorName": "SitDown", "weight": 50},
          {"behaviorName": "WalkAndGrabBottomLeftWall", "weight": 20},
          {"behaviorName": "WalkAndGrabBottomRightWall", "weight": 20}
        ]
      },
      {
        "name": "RunAlongWorkAreaFloor",
        "conditionType": "ON_FLOOR",
        "actionsSequence": ["Run"],
        "nextBehaviors": [
          {"behaviorName": "StandUp", "weight": 100},
          {"behaviorName": "SitDown", "weight": 50}
        ]
      },
      {
        "name": "CrawlAlongWorkAreaFloor",
        "conditionType": "ON_FLOOR",
        "actionsSequence": ["Creep"],
        "nextBehaviors": [
          {"behaviorName": "LieDown", "weight": 100}
        ]
      },
      {
        "name": "ClimbAlongWall",
        "conditionType": "ON_WALL",
        "actionsSequence": ["ClimbWall"],
        "nextBehaviors": [
          {"behaviorName": "ClimbAlongCeiling", "weight": 100},
          {"behaviorName": "FallFromWall", "weight": 30}
        ]
      },
      {
        "name": "ClimbAlongCeiling",
        "conditionType": "ON_CEILING",
        "actionsSequence": ["ClimbCeiling"],
        "nextBehaviors": [
          {"behaviorName": "FallFromCeiling", "weight": 100}
        ]
      },
      {
        "name": "HoldOntoWall",
        "conditionType": "ON_WALL",
        "actionsSequence": ["GrabWall"],
        "nextBehaviors": [
          {"behaviorName": "ClimbAlongWall", "weight": 100},
          {"behaviorName": "FallFromWall", "weight": 100}
        ]
      },
      {
        "name": "FallFromWall",
        "conditionType": "ALWAYS",
        "actionsSequence": ["Falling", "Bouncing"],
        "nextBehaviors": [
          {"behaviorName": "StandUp", "weight": 100}
        ]
      },
      {
        "name": "HoldOntoCeiling",
        "conditionType": "ON_CEILING",
        "actionsSequence": ["GrabCeiling"],
        "nextBehaviors": [
          {"behaviorName": "ClimbAlongCeiling", "weight": 100},
          {"behaviorName": "FallFromCeiling", "weight": 100}
        ]
      },
      {
        "name": "FallFromCeiling",
        "conditionType": "ALWAYS",
        "actionsSequence": ["Falling", "Bouncing"],
        "nextBehaviors": [
          {"behaviorName": "StandUp", "weight": 100}
        ]
      },
      {
        "name": "WalkAndGrabBottomLeftWall",
        "conditionType": "ON_FLOOR",
        "actionsSequence": ["Walk"],
        "nextBehaviors": [
          {"behaviorName": "HoldOntoWall", "weight": 100}
        ]
      },
      {
        "name": "WalkAndGrabBottomRightWall",
        "conditionType": "ON_FLOOR",
        "actionsSequence": ["Walk"],
        "nextBehaviors": [
          {"behaviorName": "HoldOntoWall", "weight": 100}
        ]
      },
      {
        "name": "SitAndSpinHead",
        "conditionType": "ON_FLOOR",
        "actionsSequence": ["SitAndSpinHeadAction"],
        "nextBehaviors": [
          {"behaviorName": "StandUp", "weight": 100},
          {"behaviorName": "SitDown", "weight": 100}
        ]
      }
    ]
    """.trimIndent()

    private fun getPrecompiledActions(): Map<String, TinyAvatarAction> {
        return listOf(
            TinyAvatarAction("Stand", "Stay", "Floor", listOf(ActionLocation.FLOOR), listOf(ActionFrame(1, 0, 0, 250))),
            TinyAvatarAction("Walk", "Move", "Floor", listOf(ActionLocation.FLOOR), listOf(
                ActionFrame(1, -2, 0, 6),
                ActionFrame(2, -2, 0, 6),
                ActionFrame(1, -2, 0, 6),
                ActionFrame(3, -2, 0, 6)
            )),
            TinyAvatarAction("Run", "Move", "Floor", listOf(ActionLocation.FLOOR), listOf(
                ActionFrame(1, -4, 0, 2),
                ActionFrame(2, -4, 0, 2),
                ActionFrame(1, -4, 0, 2),
                ActionFrame(3, -4, 0, 2)
            )),
            TinyAvatarAction("Dash", "Move", "Floor", listOf(ActionLocation.FLOOR), listOf(
                ActionFrame(1, -8, 0, 2),
                ActionFrame(2, -8, 0, 2),
                ActionFrame(1, -8, 0, 2),
                ActionFrame(3, -8, 0, 2)
            )),
            TinyAvatarAction("Sit", "Stay", "Floor", listOf(ActionLocation.FLOOR), listOf(ActionFrame(11, 0, 0, 250))),
            TinyAvatarAction("SitAndLookUp", "Stay", "Floor", listOf(ActionLocation.FLOOR), listOf(ActionFrame(48, 0, 0, 250))),
            TinyAvatarAction("SitAndLookAtMouse", "Stay", "Floor", listOf(ActionLocation.FLOOR), listOf(
                ActionFrame(48, 0, 0, 125),
                ActionFrame(11, 0, 0, 125)
            )),
            TinyAvatarAction("SitAndSpinHeadAction", "Animate", "Floor", listOf(ActionLocation.FLOOR), listOf(
                ActionFrame(16, 0, 0, 5), ActionFrame(28, 0, 0, 5), ActionFrame(17, 0, 0, 5), ActionFrame(29, 0, 0, 5),
                ActionFrame(29, 0, 0, 5), ActionFrame(17, 0, 0, 5), ActionFrame(28, 0, 0, 5), ActionFrame(16, 0, 0, 5),
                ActionFrame(27, 0, 0, 5), ActionFrame(15, 0, 0, 5), ActionFrame(26, 0, 0, 5),
                ActionFrame(26, 0, 0, 5), ActionFrame(15, 0, 0, 5), ActionFrame(27, 0, 0, 5), ActionFrame(16, 0, 0, 5),
                ActionFrame(28, 0, 0, 5), ActionFrame(17, 0, 0, 5), ActionFrame(29, 0, 0, 5),
                ActionFrame(29, 0, 0, 5), ActionFrame(17, 0, 0, 5), ActionFrame(28, 0, 0, 5), ActionFrame(16, 0, 0, 5),
                ActionFrame(27, 0, 0, 5), ActionFrame(15, 0, 0, 5)
            )),
            TinyAvatarAction("SitWithLegsUp", "Stay", "Floor", listOf(ActionLocation.FLOOR), listOf(ActionFrame(30, 0, 16, 250))),
            TinyAvatarAction("SitWithLegsDown", "Stay", "Floor", listOf(ActionLocation.FLOOR), listOf(ActionFrame(31, 0, 16, 250))),
            TinyAvatarAction("SitAndDangleLegs", "Stay", "Floor", listOf(ActionLocation.FLOOR), listOf(
                ActionFrame(31, 0, 16, 5),
                ActionFrame(32, 0, 16, 15),
                ActionFrame(31, 0, 16, 5),
                ActionFrame(33, 0, 16, 15)
            )),
            TinyAvatarAction("Sprawl", "Stay", "Floor", listOf(ActionLocation.FLOOR), listOf(ActionFrame(21, 0, 0, 250))),
            TinyAvatarAction("Creep", "Move", "Floor", listOf(ActionLocation.FLOOR), listOf(
                ActionFrame(20, 0, 0, 28),
                ActionFrame(20, -2, 0, 4),
                ActionFrame(21, -2, 0, 4),
                ActionFrame(21, -1, 0, 4),
                ActionFrame(21, 0, 0, 24)
            )),
            TinyAvatarAction("GrabCeiling", "Stay", "Ceiling", listOf(ActionLocation.CEILING), listOf(ActionFrame(23, 0, -80, 250))),
            TinyAvatarAction("ClimbCeiling", "Move", "Ceiling", listOf(ActionLocation.CEILING), listOf(
                ActionFrame(25, 0, -80, 16),
                ActionFrame(25, -1, 0, 4),
                ActionFrame(23, -1, 0, 4),
                ActionFrame(24, -1, 0, 4),
                ActionFrame(24, 0, -80, 16),
                ActionFrame(24, -2, 0, 4),
                ActionFrame(23, -2, 0, 4),
                ActionFrame(25, -2, 0, 4)
            )),
            TinyAvatarAction("GrabWall", "Stay", "Wall", listOf(ActionLocation.LEFT_WALL, ActionLocation.RIGHT_WALL), listOf(ActionFrame(13, 0, 0, 250))),
            TinyAvatarAction("ClimbWall", "Move", "Wall", listOf(ActionLocation.LEFT_WALL, ActionLocation.RIGHT_WALL), listOf(
                ActionFrame(14, 0, 0, 16),
                ActionFrame(14, 0, -1, 4),
                ActionFrame(12, 0, -1, 4),
                ActionFrame(13, 0, -1, 4),
                ActionFrame(13, 0, 0, 16),
                ActionFrame(13, 0, -2, 4),
                ActionFrame(12, 0, -2, 4),
                ActionFrame(14, 0, -2, 4)
            )),
            TinyAvatarAction("FallWithIe", "Embedded", "Floor", listOf(ActionLocation.FLOOR), listOf(ActionFrame(36, 0, 0, 250))),
            TinyAvatarAction("WalkWithIe", "Embedded", "Floor", listOf(ActionLocation.FLOOR), listOf(
                ActionFrame(34, -2, 0, 6),
                ActionFrame(35, -2, 0, 6),
                ActionFrame(34, -2, 0, 6),
                ActionFrame(36, -2, 0, 6)
            )),
            TinyAvatarAction("RunWithIe", "Embedded", "Floor", listOf(ActionLocation.FLOOR), listOf(
                ActionFrame(34, -8, 0, 2),
                ActionFrame(35, -8, 0, 2),
                ActionFrame(34, -8, 0, 2),
                ActionFrame(36, -8, 0, 2)
            )),
            TinyAvatarAction("ThrowIe", "Embedded", "Floor", listOf(ActionLocation.FLOOR), listOf(ActionFrame(37, 0, 0, 40))),
            TinyAvatarAction("Jumping", "Embedded", "None", listOf(ActionLocation.FLOOR, ActionLocation.IN_AIR), listOf(ActionFrame(22, 0, 0, 250))),
            TinyAvatarAction("Falling", "Embedded", "None", listOf(ActionLocation.IN_AIR), listOf(ActionFrame(4, 0, 0, 250))),
            TinyAvatarAction("Bouncing", "Animate", "Floor", listOf(ActionLocation.FLOOR), listOf(
                ActionFrame(18, 0, 0, 4),
                ActionFrame(19, 0, 0, 4)
            )),
            TinyAvatarAction("Tripping", "Animate", "Floor", listOf(ActionLocation.FLOOR), listOf(
                ActionFrame(19, -8, 0, 8),
                ActionFrame(18, -4, 0, 4),
                ActionFrame(20, -2, 0, 4),
                ActionFrame(20, 0, 0, 10),
                ActionFrame(19, -4, -24, 4)
            )),
            TinyAvatarAction("Pinched", "Embedded", "None", listOf(ActionLocation.IN_AIR), listOf(
                ActionFrame(9, 0, 0, 5),
                ActionFrame(7, 0, 0, 5),
                ActionFrame(5, 0, 0, 5),
                ActionFrame(47, 0, 0, 5),
                ActionFrame(6, 0, 0, 5),
                ActionFrame(8, 0, 0, 5),
                ActionFrame(10, 0, 0, 5)
            )),
            TinyAvatarAction("Resisting", "Embedded", "None", listOf(ActionLocation.IN_AIR), listOf(
                ActionFrame(5, 0, 0, 5),
                ActionFrame(6, 0, 0, 5),
                ActionFrame(5, 0, 0, 5),
                ActionFrame(6, 0, 0, 5),
                ActionFrame(1, 0, 0, 50),
                ActionFrame(5, 0, 0, 5),
                ActionFrame(6, 0, 0, 5),
                ActionFrame(5, 0, 0, 5),
                ActionFrame(6, 0, 0, 5),
                ActionFrame(5, 0, 0, 5),
                ActionFrame(6, 0, 0, 5),
                ActionFrame(5, 0, 0, 5),
                ActionFrame(6, 0, 0, 5),
                ActionFrame(1, 0, 0, 100)
            )),
            TinyAvatarAction("Cheer", "Animate", "Floor", listOf(ActionLocation.FLOOR), listOf(
                ActionFrame(42, 0, 0, 8),
                ActionFrame(43, 0, -4, 8),
                ActionFrame(44, 0, -8, 8),
                ActionFrame(45, 0, 0, 8),
                ActionFrame(42, 0, 0, 8),
                ActionFrame(43, 0, -4, 8),
                ActionFrame(44, 0, -8, 8),
                ActionFrame(45, 0, 0, 8)
            )),
            TinyAvatarAction("CuriousSniff", "Stay", "Floor", listOf(ActionLocation.FLOOR, ActionLocation.LEFT_WALL, ActionLocation.RIGHT_WALL), listOf(
                ActionFrame(11, 0, 0, 30),
                ActionFrame(12, 0, 0, 30),
                ActionFrame(13, 0, 0, 30)
            ))
        ).associateBy { it.name }
    }

    private fun getPrecompiledBehaviors(): Map<String, TinyAvatarBehavior> {
        return listOf(
            TinyAvatarBehavior("StandUp", ConditionType.ON_FLOOR, listOf("Stand"), listOf(
                NextBehaviorWeight("SitDown", 100),
                NextBehaviorWeight("WalkAlongWorkAreaFloor", 100)
            )),
            TinyAvatarBehavior("SitDown", ConditionType.ON_FLOOR, listOf("Sit"), listOf(
                NextBehaviorWeight("SitWhileDanglingLegs", 100),
                NextBehaviorWeight("LieDown", 100),
                NextBehaviorWeight("StandUp", 100)
            )),
            TinyAvatarBehavior("SitWhileDanglingLegs", ConditionType.ON_FLOOR, listOf("SitWithLegsUp", "SitWithLegsDown", "SitAndDangleLegs"), listOf(
                NextBehaviorWeight("StandUp", 100),
                NextBehaviorWeight("SitDown", 100)
            )),
            TinyAvatarBehavior("LieDown", ConditionType.ON_FLOOR, listOf("Sprawl"), listOf(
                NextBehaviorWeight("SitDown", 100),
                NextBehaviorWeight("CrawlAlongWorkAreaFloor", 100)
            )),
            TinyAvatarBehavior("WalkAlongWorkAreaFloor", ConditionType.ON_FLOOR, listOf("Walk"), listOf(
                NextBehaviorWeight("StandUp", 100),
                NextBehaviorWeight("SitDown", 50),
                NextBehaviorWeight("WalkAndGrabBottomLeftWall", 20),
                NextBehaviorWeight("WalkAndGrabBottomRightWall", 20)
            )),
            TinyAvatarBehavior("RunAlongWorkAreaFloor", ConditionType.ON_FLOOR, listOf("Run"), listOf(
                NextBehaviorWeight("StandUp", 100),
                NextBehaviorWeight("SitDown", 50)
            )),
            TinyAvatarBehavior("CrawlAlongWorkAreaFloor", ConditionType.ON_FLOOR, listOf("Creep"), listOf(
                NextBehaviorWeight("LieDown", 100)
            )),
            TinyAvatarBehavior("ClimbAlongWall", ConditionType.ON_WALL, listOf("ClimbWall"), listOf(
                NextBehaviorWeight("ClimbAlongCeiling", 100),
                NextBehaviorWeight("FallFromWall", 30)
            )),
            TinyAvatarBehavior("ClimbAlongCeiling", ConditionType.ON_CEILING, listOf("ClimbCeiling"), listOf(
                NextBehaviorWeight("FallFromCeiling", 100)
            )),
            TinyAvatarBehavior("HoldOntoWall", ConditionType.ON_WALL, listOf("GrabWall"), listOf(
                NextBehaviorWeight("ClimbAlongWall", 100),
                NextBehaviorWeight("FallFromWall", 100)
            )),
            TinyAvatarBehavior("FallFromWall", ConditionType.ALWAYS, listOf("Falling", "Bouncing"), listOf(
                NextBehaviorWeight("StandUp", 100)
            )),
            TinyAvatarBehavior("HoldOntoCeiling", ConditionType.ON_CEILING, listOf("GrabCeiling"), listOf(
                NextBehaviorWeight("ClimbAlongCeiling", 100),
                NextBehaviorWeight("FallFromCeiling", 100)
            )),
            TinyAvatarBehavior("FallFromCeiling", ConditionType.ALWAYS, listOf("Falling", "Bouncing"), listOf(
                NextBehaviorWeight("StandUp", 100)
            )),
            TinyAvatarBehavior("WalkAndGrabBottomLeftWall", ConditionType.ON_FLOOR, listOf("Walk"), listOf(
                NextBehaviorWeight("HoldOntoWall", 100)
            )),
            TinyAvatarBehavior("WalkAndGrabBottomRightWall", ConditionType.ON_FLOOR, listOf("Walk"), listOf(
                NextBehaviorWeight("HoldOntoWall", 100)
            )),
            TinyAvatarBehavior("SitAndSpinHead", ConditionType.ON_FLOOR, listOf("SitAndSpinHeadAction"), listOf(
                NextBehaviorWeight("StandUp", 100),
                NextBehaviorWeight("SitDown", 100)
            )),
            TinyAvatarBehavior("CheeringCelebration", ConditionType.ON_FLOOR, listOf("Cheer"), listOf(
                NextBehaviorWeight("StandUp", 100),
                NextBehaviorWeight("WalkAlongWorkAreaFloor", 50)
            )),
            TinyAvatarBehavior("CuriousSniffWall", ConditionType.ON_WALL, listOf("CuriousSniff"), listOf(
                NextBehaviorWeight("ClimbAlongWall", 100),
                NextBehaviorWeight("StandUp", 50)
            ))
        ).map { b ->
            val updatedSeq = if (b.actionsSequence.lastOrNull() == "Stand") {
                b.actionsSequence
            } else {
                b.actionsSequence + "Stand"
            }
            b.copy(actionsSequence = updatedSeq)
        }.associateBy { it.name }
    }

    var actions: Map<String, TinyAvatarAction> = emptyMap()
    var behaviors: Map<String, TinyAvatarBehavior> = emptyMap()

    @Volatile
    private var isLoadedFromAssets = false

    init {
        // High-speed precompiled initialization fallback: instant load with zero parsing/reflection overhead
        actions = getPrecompiledActions()
        behaviors = getPrecompiledBehaviors()
    }

    /**
     * Loads configurations from assets directory to support full decoupling and modular JSON.
     */
    fun loadConfigurations(context: Context) {
        if (isLoadedFromAssets) return // Prevent redundant loading/disk IO entirely
        try {
            val actionsStr = context.assets.open("tiny_avatar_actions.json").bufferedReader().use { it.readText() }
            val behaviorsStr = context.assets.open("tiny_avatar_behaviors.json").bufferedReader().use { it.readText() }
            loadFromStrings(actionsStr, behaviorsStr)
            isLoadedFromAssets = true
        } catch (e: Exception) {
            // Pre-compiled high-speed actions and behaviors remain loaded safely
        }
    }

    private fun loadFromStrings(actionsJson: String, behaviorsJson: String) {
        val actionListType = Types.newParameterizedType(List::class.java, TinyAvatarAction::class.java)
        val actionAdapter = moshi.adapter<List<TinyAvatarAction>>(actionListType)
        val parsedActions = actionAdapter.fromJson(actionsJson) ?: emptyList()
        actions = parsedActions.associateBy { it.name }

        val behaviorListType = Types.newParameterizedType(List::class.java, TinyAvatarBehavior::class.java)
        val behaviorAdapter = moshi.adapter<List<TinyAvatarBehavior>>(behaviorListType)
        val parsedBehaviors = behaviorAdapter.fromJson(behaviorsJson) ?: emptyList()

        // MANDATORY ENFORCEMENT: All behaviors should end with stand action.
        behaviors = parsedBehaviors.map { b ->
            val updatedSeq = if (b.actionsSequence.lastOrNull() == "Stand") {
                b.actionsSequence
            } else {
                b.actionsSequence + "Stand"
            }
            b.copy(actionsSequence = updatedSeq)
        }.associateBy { it.name }
    }

    /**
     * Determines whether an action is suitable for the current physical location.
     */
    fun isActionSuitableForState(actionName: String, state: EngineState): Boolean {
        val action = actions[actionName] ?: return false
        if (action.preferredLocations.isEmpty()) return true

        val currentLocs = getCurrentLocations(state)
        return action.preferredLocations.any { it in currentLocs }
    }

    private fun getCurrentLocations(state: EngineState): List<ActionLocation> {
        val locs = mutableListOf<ActionLocation>()
        val isOnFloor = state.currentY >= state.floorY
        val isOnCeiling = state.currentY <= state.ceilingY
        val isLeftWall = state.currentX <= state.leftWallX
        val isRightWall = state.currentX >= state.rightWallX

        if (isOnFloor) locs.add(ActionLocation.FLOOR)
        if (isOnCeiling) locs.add(ActionLocation.CEILING)
        if (isLeftWall) locs.add(ActionLocation.LEFT_WALL)
        if (isRightWall) locs.add(ActionLocation.RIGHT_WALL)
        if (!isOnFloor && !isOnCeiling && !isLeftWall && !isRightWall) {
            locs.add(ActionLocation.IN_AIR)
        }
        return locs
    }

    fun evaluateCondition(conditionType: ConditionType, state: EngineState): Boolean {
        return when (conditionType) {
            ConditionType.ON_FLOOR -> state.currentY >= state.floorY
            ConditionType.ON_WALL -> state.currentX <= state.leftWallX || state.currentX >= state.rightWallX
            ConditionType.ON_CEILING -> state.currentY <= state.ceilingY
            ConditionType.ALWAYS -> true
        }
    }

    /**
     * Chooses the next random behavior based on the nextBehaviors weights of the current behavior.
     */
    fun selectNextBehavior(currentBehaviorName: String, state: EngineState): String {
        val behaviorDef = behaviors[currentBehaviorName] ?: return "StandUp"

        val validNext = behaviorDef.nextBehaviors.filter { weight ->
            val b = behaviors[weight.behaviorName] ?: return@filter false
            if (!evaluateCondition(b.conditionType, state)) return@filter false
            val firstAction = b.actionsSequence.firstOrNull() ?: "Stand"
            isActionSuitableForState(firstAction, state)
        }

        if (validNext.isEmpty()) {
            val isOnFloor = state.currentY >= state.floorY
            val isOnCeiling = state.currentY <= state.ceilingY
            val isWall = state.currentX <= state.leftWallX || state.currentX >= state.rightWallX
            return when {
                isOnFloor -> "StandUp"
                isOnCeiling -> "ClimbAlongCeiling"
                isWall -> "HoldOntoWall"
                else -> "FallFromWall"
            }
        }

        val totalWeight = validNext.sumOf { it.weight }
        if (totalWeight <= 0) return validNext.first().behaviorName

        var roll = (0 until totalWeight).random()
        for (weight in validNext) {
            roll -= weight.weight
            if (roll < 0) {
                return weight.behaviorName
            }
        }
        return validNext.first().behaviorName
    }

    /**
     * Maps the ongoing modular Action to standard AvatarState enums for legacy UI rendering/telemetry.
     */
    fun mapActionToAvatarState(actionName: String): AvatarState {
        return when (actionName) {
            "Stand" -> AvatarState.IDLE
            "Walk" -> AvatarState.WALKING
            "Run" -> AvatarState.WALKING
            "Dash" -> AvatarState.WALKING
            "Sit", "SitAndLookUp", "SitAndLookAtMouse", "SitAndSpinHeadAction" -> AvatarState.SITTING
            "SitWithLegsUp", "SitWithLegsDown", "SitAndDangleLegs" -> AvatarState.SITTING
            "Sprawl", "Creep" -> AvatarState.IDLE
            "GrabWall" -> AvatarState.CLIMBING_WALL
            "ClimbWall" -> AvatarState.CLIMBING_WALL
            "GrabCeiling" -> AvatarState.CEILING_WALK
            "ClimbCeiling" -> AvatarState.CEILING_WALK
            "Falling" -> AvatarState.FALLING
            "Bouncing", "Tripping" -> AvatarState.FALLING
            "Pinched", "Resisting" -> AvatarState.DRAGGED
            "Cheer", "serpensortia", "protego_shield", "lumos_maxima", "wingardium_leviosa",
            "rictusempra_charm", "glacius_freeze", "incendio_dragonfire", "white_ferret_bounce",
            "malfoy_badge", "shield_guard", "halberd_thrust",
            "zero_g_singularity", "blown_kiss_heart", "chalkboard_pointer_tease", "desk_lean_beckon",
            "secret_love_note", "halo_spin_overload", "cyber_collar_whisper", "a_plus_star_stamp",
            "gear_5_transform", "gomu_gomu_pistol", "gomu_gomu_gatling", "conquerors_haki",
            "drums_of_liberation", "bajrang_dawn_punch", "pirate_banquet_toast",
            "eva_entry_plug_boarding", "eva_unit00_launch", "at_field_barrier", "lance_of_longinus_throw",
            "rei_warm_smile", "moonlight_zero_g_float",
            "blow_hex_kiss", "teasing_beckon_sway", "hex_sigil_cast", "zero_g_hover_wand",
            "cyber_cat_familiar", "antigravity_snap_float", "android_overheat_blush", "grand_arcana_ritual",
            "shadow_blown_kiss", "come_hither_finger_curl", "azarath_soul_levitate", "dark_raven_familiar",
            "shadow_ribbon_beckon", "trigon_empathetic_blush",
            "guren_cockpit_boarding", "radiant_wave_surger", "guren_seiten_wings", "slash_harken_anchor",
            "ashford_tsundere_blush", "knife_cqc_stance", "victory_peace_wink",
            "geass_contract_sigil", "zero_disguise_cape", "thought_elevator_float", "immortal_witch_tease",
            "geass_absolute_command", "zero_mask_reveal", "shinkiro_cockpit_command", "black_knights_miracle_cape",
            "checkmate_king_piece", "absolute_defense_shield", "theatrical_zero_laugh",
            "duo_kallen_zero_knight_oath", "duo_kallen_zero_tactical_sortie",
            "duo_cc_zero_geass_contract",
            "duo_kallen_cc_pizza_tussle", "duo_kallen_cc_crimson_witch_sortie",
            "trio_black_knights_command", "trio_geass_miracle_finale",
            "velvet_blown_kiss", "come_hither_beckon", "golden_stiletto_twirl",
            "flustered_shy_blush", "thorn_princess_stiletto_dance",
            "monowire_whip_slash", "quickhack_breach_protocol", "arasaka_ice_shatter",
            "flirty_visor_wink", "edgerunner_lunar_finale",
            "seductive_beckon_wink", "blown_thunder_kiss", "shunko_raijin_aura",
            "raiju_senkei_thunder_cat", "shihoin_crest_ritual",
            "darling_beckon_wink", "honey_lollipop_kiss", "jian_wings_embrace",
            "strelizia_stampede_awakening", "klaxosaur_horn_overdrive", "xx_storybook_oath",
            "couple_bump", "couple_flirt", "couple_ask_ball", "couple_dance", "couple_kiss" -> AvatarState.CHEERING
            "slytherin_tea_sip", "potions_brew", "campfire_rest", "antigravity_leg_cross", "espresso_boba_sip",
            "holo_cauldron_brew", "floating_leg_cross_lounge", "grimoire_tease_read",
            "pizza_hut_feast_box", "cheese_kun_cuddle", "ashford_strategist_tea",
            "duo_cc_zero_pizza_banter", "trio_ashford_pizza_party",
            "tipsy_wine_swirl",
            "lunar_moon_gaze", "ice_bath_netrun", "moon_rover_holo",
            "cat_stretch_arch", "black_cat_morph_tease", "sakura_sake_cup_tease",
            "pistil_cockpit_arch", "honey_jar_drizzle_tease",
            "couple_sit_together", "couple_cuddle" -> AvatarState.SITTING
            "broom_flight", "firebolt_flight", "sandevistan_ghost_blur",
            "shunpo_afterimage_tease", "strelizia_thruster_glide" -> AvatarState.WALKING
            "CuriousSniff", "spellbook_study", "silver_mirror_primp", "pout_sneer", "origami_crane",
            "green_apple", "royal_salute", "overall_strap_tease", "tsundere_hmph_pout", "ponytail_tie_charm",
            "straw_hat_tip", "lcl_synchro_calibration", "gendos_glasses_memory", "flirty_hair_flip",
            "seductive_cape_tease", "over_shoulder_arch_wink",
            "black_knights_salute", "akasha_sword_prayer", "empress_hair_sway",
            "crimson_skirt_tease", "halter_strap_tease", "sidelock_hair_twirl", "thigh_garter_adjust",
            "holo_smoke_exhale", "ponytail_swish_charm", "horn_tap_hair_sway",
            "couple_scarf" -> AvatarState.IDLE
            else -> AvatarState.IDLE
        }
    }
}
