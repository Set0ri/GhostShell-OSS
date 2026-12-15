package com.example.ui.components

// Public shell objects keep their names and action aliases. Each mapper owns its
// lists so a mutable legacy caller cannot change the poses of another shell.
private const val IN_AIR_FLOAT_FRAME = 4
private const val LANDING_SPLAT_FRAME = 18
private const val LANDING_RECOVERY_FRAME = 19

abstract class Atlas48FrameMapper protected constructor() {
    val SITTING_FRAMES = listOf(11, 30, 31, 32)
    val SLEEPING_FRAMES = listOf(33)
    val MEAT_FRAMES = listOf(34, 35, 36, 37)
    val WALKING_FRAMES = listOf(2, 3)
    val SPECIAL_ACTION_FRAMES = listOf(38, 39, 40, 41)
    val WALL_CLIMB_FRAMES = listOf(12, 13, 14)
    val PEEKING_FRAMES = listOf(15, 16, 17)
    val CEILING_FRAMES = listOf(23, 24, 25)
    val CHEERING_FRAMES = listOf(26, 27, 28, 29, 42, 43, 44, 45, 46)
    val DRAGGED_FRAMES = listOf(5, 6, 7, 8, 9, 10)
    val CRAWLING_FRAMES = listOf(20, 21)
    val FALLING_CYCLE_FRAMES = listOf(4, 22, 18, 19)

    fun mapFrame(shimeFrame: Int, state: AvatarState): Int {
        val safeIndex = shimeFrame.coerceIn(1, 48)

        return when (state) {
            AvatarState.SITTING -> {
                if (safeIndex in MEAT_FRAMES) return safeIndex
                if (safeIndex in SPECIAL_ACTION_FRAMES) return safeIndex
                if (safeIndex in SLEEPING_FRAMES) return safeIndex
                if (safeIndex in SITTING_FRAMES) return safeIndex
                when (safeIndex) {
                    11 -> 11
                    12 -> 30
                    13 -> 31
                    14 -> 32
                    else -> SITTING_FRAMES[(safeIndex - 11).coerceAtLeast(0) % SITTING_FRAMES.size]
                }
            }
            AvatarState.WALKING -> {
                if (safeIndex in CRAWLING_FRAMES) return safeIndex
                when (safeIndex) {
                    1 -> 1
                    2 -> 2
                    3 -> 3
                    4 -> 1 // Never trigger balloon frame 4 during walk
                    else -> if (safeIndex in 1..48 && safeIndex !in WALL_CLIMB_FRAMES) safeIndex else 1
                }
            }
            AvatarState.FALLING -> {
                when (safeIndex) {
                    4, 22 -> safeIndex
                    18 -> LANDING_SPLAT_FRAME
                    19 -> LANDING_RECOVERY_FRAME
                    else -> IN_AIR_FLOAT_FRAME
                }
            }
            AvatarState.CLIMBING_WALL -> {
                if (safeIndex in PEEKING_FRAMES) return safeIndex
                if (safeIndex in WALL_CLIMB_FRAMES) return safeIndex
                WALL_CLIMB_FRAMES[(safeIndex - 1).coerceAtLeast(0) % WALL_CLIMB_FRAMES.size]
            }
            AvatarState.CEILING_WALK -> {
                if (safeIndex in CEILING_FRAMES) return safeIndex
                CEILING_FRAMES[(safeIndex - 1).coerceAtLeast(0) % CEILING_FRAMES.size]
            }
            AvatarState.CHEERING -> {
                if (safeIndex in CHEERING_FRAMES || safeIndex in SPECIAL_ACTION_FRAMES || safeIndex in MEAT_FRAMES || safeIndex in 47..48) {
                    return safeIndex
                }
                CHEERING_FRAMES[(safeIndex - 42).coerceAtLeast(0) % CHEERING_FRAMES.size]
            }
            AvatarState.DRAGGED -> {
                if (safeIndex in DRAGGED_FRAMES) return safeIndex
                DRAGGED_FRAMES[(safeIndex - 5).coerceAtLeast(0) % DRAGGED_FRAMES.size]
            }
            AvatarState.IDLE -> {
                when (safeIndex) {
                    1 -> 1
                    4 -> 4
                    11 -> 11
                    12 -> 30
                    13 -> 31
                    14 -> 32
                    else -> if (safeIndex in 1..48 && safeIndex !in WALL_CLIMB_FRAMES) safeIndex else 1
                }
            }
        }
    }

    /**
     * Fallback frame generator based on state and animation tick.
     */
    fun getFallbackFrameForState(state: AvatarState, animationFrame: Int, isFacingRight: Boolean = true): Int {
        val frame = animationFrame.coerceAtLeast(0)
        return when (state) {
            AvatarState.IDLE -> 1
            AvatarState.WALKING -> WALKING_FRAMES[frame % WALKING_FRAMES.size]
            AvatarState.SITTING -> SITTING_FRAMES[frame % SITTING_FRAMES.size]
            AvatarState.DRAGGED -> DRAGGED_FRAMES[frame % DRAGGED_FRAMES.size]
            AvatarState.FALLING -> FALLING_CYCLE_FRAMES[frame % FALLING_CYCLE_FRAMES.size]
            AvatarState.CHEERING -> CHEERING_FRAMES[frame % CHEERING_FRAMES.size]
            AvatarState.CLIMBING_WALL -> WALL_CLIMB_FRAMES[frame % WALL_CLIMB_FRAMES.size]
            AvatarState.CEILING_WALK -> CEILING_FRAMES[frame % CEILING_FRAMES.size]
        }
    }
}

abstract class Strip48FrameMapper protected constructor() {
    val SITTING_FRAMES = listOf(11, 30, 31, 32)
    val SLEEPING_FRAMES = listOf(33)
    val MEAT_FRAMES = listOf(34, 35, 36, 37)
    val WALKING_FRAMES = listOf(2, 3)
    val SPECIAL_ACTION_FRAMES = listOf(38, 39, 40, 41)
    val WALL_CLIMB_FRAMES = listOf(12, 13, 14)
    val PEEKING_FRAMES = listOf(15, 16, 17)
    val CEILING_FRAMES = listOf(23, 24, 25)
    val CHEERING_FRAMES = listOf(26, 27, 28, 29, 42, 43, 44, 45, 46)
    val DRAGGED_FRAMES = listOf(5, 6, 7, 8, 9, 10)
    val CRAWLING_FRAMES = listOf(20, 21)
    val FALLING_CYCLE_FRAMES = listOf(4, 22, 18, 19)

    fun mapFrame(shimeFrame: Int, state: AvatarState): Int {
        val safeIndex = shimeFrame.coerceIn(1, 48)

        return when (state) {
            AvatarState.SITTING -> {
                if (safeIndex in MEAT_FRAMES) return safeIndex
                if (safeIndex in SPECIAL_ACTION_FRAMES) return safeIndex
                if (safeIndex in SLEEPING_FRAMES) return safeIndex
                if (safeIndex in SITTING_FRAMES) return safeIndex
                when (safeIndex) {
                    11 -> 11
                    12 -> 30
                    13 -> 31
                    14 -> 32
                    else -> SITTING_FRAMES[(safeIndex - 11).coerceAtLeast(0) % SITTING_FRAMES.size]
                }
            }
            AvatarState.WALKING -> {
                if (safeIndex in CRAWLING_FRAMES) return safeIndex
                when (safeIndex) {
                    1 -> 1
                    2 -> 2
                    3 -> 3
                    4 -> 1
                    else -> if (safeIndex in 1..48 && safeIndex !in WALL_CLIMB_FRAMES) safeIndex else 1
                }
            }
            AvatarState.FALLING -> {
                when (safeIndex) {
                    4, 22 -> safeIndex
                    18 -> LANDING_SPLAT_FRAME
                    19 -> LANDING_RECOVERY_FRAME
                    else -> IN_AIR_FLOAT_FRAME
                }
            }
            AvatarState.CLIMBING_WALL -> {
                if (safeIndex in PEEKING_FRAMES) return safeIndex
                if (safeIndex in WALL_CLIMB_FRAMES) return safeIndex
                WALL_CLIMB_FRAMES[(safeIndex - 1).coerceAtLeast(0) % WALL_CLIMB_FRAMES.size]
            }
            AvatarState.CEILING_WALK -> {
                if (safeIndex in CEILING_FRAMES) return safeIndex
                CEILING_FRAMES[(safeIndex - 1).coerceAtLeast(0) % CEILING_FRAMES.size]
            }
            AvatarState.CHEERING -> {
                if (
                    safeIndex in CHEERING_FRAMES ||
                    safeIndex in SPECIAL_ACTION_FRAMES ||
                    safeIndex in MEAT_FRAMES ||
                    safeIndex in 47..48
                ) {
                    return safeIndex
                }
                CHEERING_FRAMES[(safeIndex - 42).coerceAtLeast(0) % CHEERING_FRAMES.size]
            }
            AvatarState.DRAGGED -> {
                if (safeIndex in DRAGGED_FRAMES) return safeIndex
                DRAGGED_FRAMES[(safeIndex - 5).coerceAtLeast(0) % DRAGGED_FRAMES.size]
            }
            AvatarState.IDLE -> {
                when (safeIndex) {
                    1 -> 1
                    4 -> 4
                    11 -> 11
                    12 -> 30
                    13 -> 31
                    14 -> 32
                    else -> if (safeIndex in 1..48 && safeIndex !in WALL_CLIMB_FRAMES) safeIndex else 1
                }
            }
        }
    }

    fun getFallbackFrameForState(state: AvatarState, animationFrame: Int, isFacingRight: Boolean = true): Int {
        val _facing = isFacingRight
        val frame = animationFrame.coerceAtLeast(0)
        return when (state) {
            AvatarState.IDLE -> 1
            AvatarState.WALKING -> WALKING_FRAMES[frame % WALKING_FRAMES.size]
            AvatarState.SITTING -> SITTING_FRAMES[frame % SITTING_FRAMES.size]
            AvatarState.DRAGGED -> DRAGGED_FRAMES[frame % DRAGGED_FRAMES.size]
            AvatarState.FALLING -> FALLING_CYCLE_FRAMES[frame % FALLING_CYCLE_FRAMES.size]
            AvatarState.CHEERING -> CHEERING_FRAMES[frame % CHEERING_FRAMES.size]
            AvatarState.CLIMBING_WALL -> WALL_CLIMB_FRAMES[frame % WALL_CLIMB_FRAMES.size]
            AvatarState.CEILING_WALK -> CEILING_FRAMES[frame % CEILING_FRAMES.size]
        }
    }
}

abstract class Atlas36FrameMapper protected constructor(
    val SPECIAL_ACTION_FRAMES: List<Int> = listOf(16, 27, 28, 17, 29)
) {
    val SITTING_FRAMES = listOf(11, 15, 26, 30)
    val WALKING_FRAMES = listOf(2, 3)
    val WALL_CLIMB_FRAMES = listOf(13, 14)
    val CEILING_FRAMES = listOf(23, 24, 25)
    val CHEERING_FRAMES = listOf(5, 6)
    val DRAGGED_FRAMES = listOf(9, 10)
    val FALLING_CYCLE_FRAMES = listOf(4, 4, 18, 19)

    fun mapFrame(shimeFrame: Int, state: AvatarState): Int {
        return when (state) {
            AvatarState.SITTING -> {
                if (SPECIAL_ACTION_FRAMES.contains(shimeFrame)) {
                    shimeFrame
                } else {
                    when (shimeFrame) {
                        11 -> 11 // Seated center
                        12 -> 15 // Look left (NOT crawl 12)
                        13 -> 26 // Look right (NOT crawl 13)
                        14 -> 30 // Head tilt (NOT crawl 14)
                        else -> if (SITTING_FRAMES.contains(shimeFrame)) shimeFrame else 11
                    }
                }
            }
            AvatarState.WALKING -> {
                when (shimeFrame) {
                    1 -> 1
                    2 -> 2
                    3 -> 3
                    4 -> 1 // Walk 4 must NEVER return falling cell 4
                    else -> if (shimeFrame in 1..36) shimeFrame else 1
                }
            }
            AvatarState.FALLING -> {
                when (shimeFrame) {
                    4 -> IN_AIR_FLOAT_FRAME
                    18 -> LANDING_SPLAT_FRAME
                    19 -> LANDING_RECOVERY_FRAME
                    else -> IN_AIR_FLOAT_FRAME
                }
            }
            AvatarState.CLIMBING_WALL -> {
                if (shimeFrame in WALL_CLIMB_FRAMES) return shimeFrame
                when (shimeFrame) {
                    12, in 26..29 -> 13
                    14, in 30..33 -> 14
                    else -> 13
                }
            }
            AvatarState.CEILING_WALK -> {
                if (shimeFrame in CEILING_FRAMES) return shimeFrame
                when (shimeFrame) {
                    in 34..35 -> 23
                    in 36..37 -> 24
                    in 38..41 -> 25
                    else -> CEILING_FRAMES[(shimeFrame - 1).coerceAtLeast(0) % CEILING_FRAMES.size]
                }
            }
            AvatarState.CHEERING -> {
                if (shimeFrame in CHEERING_FRAMES) return shimeFrame
                // Canonical Shimeji cheer frames are 42..45. Remap to celebration poses 5, 6
                CHEERING_FRAMES[(shimeFrame - 42).coerceAtLeast(0) % CHEERING_FRAMES.size]
            }
            AvatarState.DRAGGED -> {
                if (shimeFrame in DRAGGED_FRAMES) return shimeFrame
                // Canonical Shimeji drag frames are 5..8. Remap to dangling physics poses
                DRAGGED_FRAMES[(shimeFrame - 5).coerceAtLeast(0) % DRAGGED_FRAMES.size]
            }
            AvatarState.IDLE -> {
                when (shimeFrame) {
                    1 -> 1
                    11 -> 11
                    12 -> 15 // Shimeji idle glance left -> seated glance (never crawl 12)
                    13 -> 26 // Shimeji idle glance right -> seated glance (never crawl 13)
                    else -> if (shimeFrame in 1..36 && shimeFrame !in WALL_CLIMB_FRAMES) shimeFrame else 1
                }
            }
        }
    }

    /**
     * Fallback frame generator when ticking purely from state without an active action definition.
     */
    fun getFallbackFrameForState(state: AvatarState, tick: Int = 0, isFacingRight: Boolean = true): Int {
        return when (state) {
            AvatarState.IDLE -> 1
            AvatarState.WALKING -> WALKING_FRAMES[tick % WALKING_FRAMES.size]
            AvatarState.SITTING -> SITTING_FRAMES[tick % SITTING_FRAMES.size]
            AvatarState.FALLING -> FALLING_CYCLE_FRAMES[tick % FALLING_CYCLE_FRAMES.size]
            AvatarState.CLIMBING_WALL -> WALL_CLIMB_FRAMES[tick % WALL_CLIMB_FRAMES.size]
            AvatarState.CEILING_WALK -> CEILING_FRAMES[tick % CEILING_FRAMES.size]
            AvatarState.CHEERING -> CHEERING_FRAMES[tick % CHEERING_FRAMES.size]
            AvatarState.DRAGGED -> DRAGGED_FRAMES[tick % DRAGGED_FRAMES.size]
        }
    }
}
