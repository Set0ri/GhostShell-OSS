package com.example.ui.components

/**
 * Maps Shimeji frames (standard 1..48 convention) and animation states to 
 * Arcane Wild Robot Roz's 6x6 (36-cell) sprite sheet geometry.
 *
 * Prevents animation conflation:
 * - Sitting never falls back to crawling (cells 12-14) or ceiling crawl (cells 23-25).
 * - Walking never triggers in-air Hextech thruster float (cell 4).
 * - Special food/charge action: Hextech crystal charging sequence (cells 16, 27, 28, 17, 29).
 * - In-air falling uses Hextech thruster float with cyan energy jets (cell 4).
 * - Floor landing uses metallic impact splat and pneumatic bounce recovery (cells 18, 19).
 * - Special emote: Holographic neon cyan heart projection (cells 31, 32, 33).
 * - Wall climb uses magnetic brass stepping reach (cells 13, 14).
 * - Floor crawl uses clockwork crawl (cells 13, 14) or wild scan mode with chick (cell 12).
 * - Ceiling traversal uses inverted magnetic ceiling cling (cells 23, 24, 25).
 * - Screen peeking uses border peek with glowing ocular sensor & antenna (cells 34, 35, 36).
 */
object RozFrameMapper {

    // Valid sitting cells on Roz's 6x6 sheet
    val SITTING_FRAMES = listOf(11, 15, 26, 30)

    // Valid walking stride cells (pure alternating side strides without camera-facing frame 1)
    val WALKING_FRAMES = listOf(2, 3)

    // Valid Hextech crystal energy charging cells
    val ENERGY_FRAMES = listOf(16, 27, 28, 17, 29)

    // Valid wall climbing cells (stepping reach)
    val WALL_CLIMB_FRAMES = listOf(13, 14)
    val CRAWLING_FRAMES = listOf(13, 14)
    val SCAN_MODE_FRAME = 12

    // Valid ceiling traversal cells (magnetic boots ceiling cling)
    val CEILING_FRAMES = listOf(23, 24, 25)
    val CLIMBING_FRAMES = CEILING_FRAMES

    // Valid peeking cells
    val PEEKING_FRAMES = listOf(34, 35, 36)

    // Valid cheering robotic chime cells
    val CHEERING_FRAMES = listOf(5, 6)

    // Valid ocular sensor zooming / excited cells
    val OCULAR_SPARKLE_FRAMES = listOf(7, 8, 9, 10)

    // Mid-air falling cell: cell 4 (Hextech Thruster Float)
    val IN_AIR_FLOAT_FRAME = 4

    // Floor landing / bouncing cells: cells 18, 19
    val LANDING_FRAMES = listOf(18, 19)

    // Valid falling sequence (in-air float to floor landing)
    val FALLING_FRAMES = listOf(4, 18, 19)

    // Valid sleeping cells
    val SLEEPING_FRAMES = listOf(20, 21)

    // Valid holographic heart emote cells
    val HEART_FRAMES = listOf(31, 32, 33)

    /**
     * Remaps an incoming frame index based on the avatar's current logical state.
     */
    fun mapFrame(rawFrameIndex: Int, state: AvatarState): Int {
        val safeIndex = rawFrameIndex.coerceIn(1, 48)

        return when (state) {
            AvatarState.SITTING -> {
                // If it's already an explicit energy charging frame, keep it
                if (safeIndex in ENERGY_FRAMES) return safeIndex
                // If it's already a valid Roz sitting frame, keep it
                if (safeIndex in SITTING_FRAMES) return safeIndex
                // Otherwise map from standard Shimeji sitting frames (11, 12, 13, 14)
                when (safeIndex) {
                    11 -> 11 // center sit
                    12 -> 15 // sit glance left (prevent cell 12 climb/crawl)
                    13 -> 26 // sit glance right (prevent cell 13 climb/crawl)
                    14 -> 30 // sit head tilt (prevent cell 14 climb/crawl)
                    else -> SITTING_FRAMES[(safeIndex - 11).coerceAtLeast(0) % SITTING_FRAMES.size]
                }
            }

            AvatarState.WALKING -> {
                // If caller explicitly requested scan mode or crawling, preserve it
                if (safeIndex == SCAN_MODE_FRAME || safeIndex in CRAWLING_FRAMES) return safeIndex
                // In Roz sheet, cell 4 is HEXTECH THRUSTER FLOAT! Never allow cell 4 during walk.
                when (safeIndex) {
                    1 -> 1
                    2 -> 2
                    3 -> 3
                    4 -> 1 // map Shimeji frame 4 back to center stride 1
                    else -> WALKING_FRAMES[(safeIndex - 1).coerceAtLeast(0) % WALKING_FRAMES.size]
                }
            }

            AvatarState.DRAGGED -> {
                when (safeIndex) {
                    in 5..8 -> (safeIndex - 5) % OCULAR_SPARKLE_FRAMES.size + 7
                    in 7..10 -> safeIndex
                    else -> OCULAR_SPARKLE_FRAMES[(safeIndex - 1).coerceAtLeast(0) % OCULAR_SPARKLE_FRAMES.size]
                }
            }

            AvatarState.FALLING -> {
                when (safeIndex) {
                    4 -> IN_AIR_FLOAT_FRAME
                    18 -> 18 // Landing splat
                    19 -> 19 // Landing bounce recovery
                    20, 21 -> 18
                    else -> if (safeIndex < 18) IN_AIR_FLOAT_FRAME else LANDING_FRAMES[(safeIndex - 18) % LANDING_FRAMES.size]
                }
            }

            AvatarState.CLIMBING_WALL -> {
                if (safeIndex in PEEKING_FRAMES) return safeIndex
                if (safeIndex in WALL_CLIMB_FRAMES) return safeIndex
                WALL_CLIMB_FRAMES[(safeIndex - 26).coerceAtLeast(0) % WALL_CLIMB_FRAMES.size]
            }

            AvatarState.CEILING_WALK -> {
                if (safeIndex in CEILING_FRAMES) return safeIndex
                CEILING_FRAMES[(safeIndex - 34).coerceAtLeast(0) % CEILING_FRAMES.size]
            }

            AvatarState.CHEERING -> {
                if (safeIndex in HEART_FRAMES) return safeIndex
                if (safeIndex in OCULAR_SPARKLE_FRAMES) return safeIndex
                if (safeIndex in CHEERING_FRAMES) return safeIndex
                CHEERING_FRAMES[(safeIndex - 42).coerceAtLeast(0) % CHEERING_FRAMES.size]
            }

            AvatarState.IDLE -> {
                if (safeIndex == 4) return 4
                if (safeIndex in SLEEPING_FRAMES) return safeIndex
                if (safeIndex in SITTING_FRAMES) return safeIndex
                when (safeIndex) {
                    1 -> 1
                    11 -> 11
                    12 -> 15 // idle look left -> sit glance left
                    13 -> 26 // idle look right -> sit glance right
                    else -> 1
                }
            }
        }
    }

    /**
     * Generates a calibrated frame sequence when no explicit frame index is passed.
     */
    fun getFallbackFrameForState(state: AvatarState, animationFrame: Int = 0, isFacingRight: Boolean = true): Int {
        val safeTick = animationFrame.coerceAtLeast(0)
        return when (state) {
            AvatarState.IDLE -> 1
            AvatarState.WALKING -> WALKING_FRAMES[safeTick % WALKING_FRAMES.size]
            AvatarState.CLIMBING_WALL -> WALL_CLIMB_FRAMES[safeTick % WALL_CLIMB_FRAMES.size]
            AvatarState.CEILING_WALK -> CEILING_FRAMES[safeTick % CEILING_FRAMES.size]
            AvatarState.DRAGGED -> OCULAR_SPARKLE_FRAMES[safeTick % OCULAR_SPARKLE_FRAMES.size]
            AvatarState.FALLING -> {
                val cycle = listOf(4, 4, 18, 19)
                cycle[safeTick % cycle.size]
            }
            AvatarState.SITTING -> {
                val cycle = listOf(11, 15, 11, 26, 30)
                cycle[safeTick % cycle.size]
            }
            AvatarState.CHEERING -> {
                val cycle = listOf(5, 6, 31, 32, 33)
                cycle[safeTick % cycle.size]
            }
        }
    }
}
