package com.example.ui.components

/**
 * Maps Shimeji frames (standard 1..48 convention) and animation states to 
 * Viper (K-Pop Assassin)'s 6x6 (36-cell) sprite sheet geometry.
 *
 * Prevents animation conflation:
 * - Sitting never falls back to crawling (cells 12-14) or ceiling crawl (cells 23-25).
 * - Walking uses pure alternating side strides (cells 2 & 3) without camera-facing frame 1 pop.
 * - Walking never triggers in-air shadow silk flutter float (cell 4).
 * - Special food action: Cherry matcha boba tea & ninja snack sequence (cells 16, 27, 28, 17, 29).
 * - In-air falling uses shadow silk flutter float with red scarf trails (cell 4).
 * - Floor landing uses silent cat-like impact splat and naginata guard recovery (cells 18, 19).
 * - Special emote: Blown crimson petal kiss & lethally cute wink (cells 31, 32, 33).
 * - Wall climb uses silent ninja stepping reach (cells 13, 14).
 * - Floor crawl uses shadow stealth crawl (cells 13, 14) or naginata blade spin (cell 12).
 * - Ceiling traversal uses silk ribbon ceiling hang and traverse (cells 23, 24, 25).
 * - Screen peeking uses border peek with alluring beauty mark smile (cells 34, 35, 36).
 */
object ViperFrameMapper {

    // Valid sitting cells on Viper's 6x6 sheet
    val SITTING_FRAMES = listOf(11, 15, 26, 30)

    // Valid walking stride cells (pure alternating side strides without camera-facing frame 1)
    val WALKING_FRAMES = listOf(2, 3)

    // Valid boba tea & snack eating cells
    val BOBA_FRAMES = listOf(16, 27, 28, 17, 29)

    // Valid wall climbing cells (silent ninja stepping reach)
    val WALL_CLIMB_FRAMES = listOf(13, 14)
    val CRAWLING_FRAMES = listOf(13, 14)
    val BLADE_SPIN_FRAME = 12

    // Valid ceiling traversal cells (silk ribbon ceiling hang)
    val CEILING_FRAMES = listOf(23, 24, 25)
    val CLIMBING_FRAMES = CEILING_FRAMES

    // Valid peeking cells
    val PEEKING_FRAMES = listOf(34, 35, 36)

    // Valid cheering victory flourish cells
    val CHEERING_FRAMES = listOf(5, 6)

    // Valid sparkle gaze / excited cells
    val SPARKLE_EYES_FRAMES = listOf(7, 8, 9, 10)

    // Mid-air falling cell: cell 4 (Shadow Silk Float)
    val IN_AIR_FLOAT_FRAME = 4

    // Floor landing / bouncing cells: cells 18, 19
    val LANDING_FRAMES = listOf(18, 19)

    // Valid falling sequence (in-air float to floor landing)
    val FALLING_FRAMES = listOf(4, 18, 19)

    // Valid sleeping cells (catnap with sheathed weapon)
    val SLEEPING_FRAMES = listOf(20, 21)

    // Valid kiss & charm emote cells
    val EMOTE_FRAMES = listOf(31, 32, 33)

    /**
     * Remaps an incoming frame index based on the avatar's current logical state.
     */
    fun mapFrame(rawFrameIndex: Int, state: AvatarState): Int {
        val safeIndex = rawFrameIndex.coerceIn(1, 48)

        return when (state) {
            AvatarState.SITTING -> {
                if (safeIndex in BOBA_FRAMES) return safeIndex
                if (safeIndex in SITTING_FRAMES) return safeIndex
                when (safeIndex) {
                    11 -> 11 // center sit
                    12 -> 15 // sit glance left (prevent cell 12 climb/crawl)
                    13 -> 26 // sit glance right (prevent cell 13 climb/crawl)
                    14 -> 30 // sit head tilt (prevent cell 14 climb/crawl)
                    else -> SITTING_FRAMES[(safeIndex - 11).coerceAtLeast(0) % SITTING_FRAMES.size]
                }
            }

            AvatarState.WALKING -> {
                if (safeIndex == BLADE_SPIN_FRAME || safeIndex in CRAWLING_FRAMES) return safeIndex
                // Pure alternating side-strides: prevent camera-facing frame 1 pop and cell 4 leap
                when (safeIndex) {
                    1 -> 2
                    2 -> 2
                    3 -> 3
                    4 -> 3
                    else -> WALKING_FRAMES[(safeIndex - 1).coerceAtLeast(0) % WALKING_FRAMES.size]
                }
            }

            AvatarState.DRAGGED -> {
                when (safeIndex) {
                    in 5..8 -> (safeIndex - 5) % SPARKLE_EYES_FRAMES.size + 7
                    in 7..10 -> safeIndex
                    else -> SPARKLE_EYES_FRAMES[(safeIndex - 1).coerceAtLeast(0) % SPARKLE_EYES_FRAMES.size]
                }
            }

            AvatarState.FALLING -> {
                when (safeIndex) {
                    4 -> IN_AIR_FLOAT_FRAME
                    18 -> 18 // Landing silent splat
                    19 -> 19 // Landing blade draw recovery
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
                if (safeIndex in EMOTE_FRAMES) return safeIndex
                if (safeIndex in SPARKLE_EYES_FRAMES) return safeIndex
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
            AvatarState.DRAGGED -> SPARKLE_EYES_FRAMES[safeTick % SPARKLE_EYES_FRAMES.size]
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
