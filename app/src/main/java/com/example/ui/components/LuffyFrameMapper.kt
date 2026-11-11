package com.example.ui.components

/**
 * Maps Shimeji frames (standard 1..48 convention) and animation states to 
 * Luffy's 6x6 (36-cell) sprite sheet geometry.
 *
 * Prevents animation conflation:
 * - Sitting never falls back to climbing (cells 12-14) or ceiling crawl (cells 23-25).
 * - Wall climbing uses upright climbing frames (cells 12-14).
 * - Floor crawling uses frames 12-14 rotated -90 degrees.
 * - Ceiling traversal uses pre-rotated horizontal frames (cells 23-25).
 * - Walking never triggers Gomu Gomu Balloon (cell 4).
 * - Dragged/flailing uses star-eyes / kicking frames (cells 7-10).
 * - Falling uses floor splat / belly slide (cells 18-19).
 * - Cheering uses joyful laughing (cells 5-6) or star-eyes (cells 7-10).
 */
object LuffyFrameMapper {

    // Valid sitting cells on Luffy's 6x6 sheet
    val SITTING_FRAMES = listOf(11, 15, 26, 30)

    // Valid walking stride cells (pure alternating side strides without camera-facing frame 1)
    val WALKING_FRAMES = listOf(2, 3)

    // Valid eating meat cells
    val MEAT_FRAMES = listOf(16, 27, 28, 17, 29)

    // Valid wall climbing cells (upright facing wall) - also used for crawling when rotated -90 degrees
    val WALL_CLIMB_FRAMES = listOf(12, 13, 14)
    val CRAWLING_FRAMES = WALL_CLIMB_FRAMES

    // Valid ceiling traversal cells (pre-rotated horizontal)
    val CEILING_FRAMES = listOf(23, 24, 25)
    val CLIMBING_FRAMES = CEILING_FRAMES

    // Valid peeking cells
    val PEEKING_FRAMES = listOf(34, 35, 36)

    // Valid cheering laugh cells
    val CHEERING_FRAMES = listOf(5, 6)

    // Valid star eyes excited cells
    val STAR_EYES_FRAMES = listOf(7, 8, 9, 10)

    // Mid-air falling cell: cell 4 (Gomu Gomu Balloon!)
    val IN_AIR_BALLOON_FRAME = 4

    // Floor landing / bouncing cells: cells 18, 19 (belly splat bounce)
    val LANDING_FRAMES = listOf(18, 19)

    // Valid falling sequence (in-air balloon to floor landing)
    val FALLING_FRAMES = listOf(4, 18, 19)

    // Valid sleeping cells
    val SLEEPING_FRAMES = listOf(20, 21)

    // Valid love / blown kiss cells
    val LOVE_FRAMES = listOf(31, 32, 33)

    /**
     * Remaps an incoming frame index (which may be a standard 1..48 Shimeji frame or a 
     * character-specific cell index) based on the avatar's current logical state.
     */
    fun mapFrame(rawFrameIndex: Int, state: AvatarState): Int {
        val safeIndex = rawFrameIndex.coerceIn(1, 48)

        return when (state) {
            AvatarState.SITTING -> {
                // If it's already an explicit meat-eating frame, keep it
                if (safeIndex in MEAT_FRAMES) return safeIndex
                // If it's already a valid Luffy sitting frame, keep it
                if (safeIndex in SITTING_FRAMES) return safeIndex
                // Otherwise map from standard Shimeji sitting frames (11, 12, 13, 14)
                when (safeIndex) {
                    11 -> 11 // center sit
                    12 -> 15 // sit glance left (prevent cell 12 climb)
                    13 -> 26 // sit glance right (prevent cell 13 climb)
                    14 -> 30 // sit head tilt (prevent cell 14 climb)
                    else -> SITTING_FRAMES[(safeIndex - 11).coerceAtLeast(0) % SITTING_FRAMES.size]
                }
            }

            AvatarState.WALKING -> {
                // If caller explicitly requested crawling on all fours, preserve it
                if (safeIndex in WALL_CLIMB_FRAMES) return safeIndex
                // Standard walking frames: Shimeji uses 1, 2, 3, 4
                // In Luffy sheet, cell 4 is BALLOON! Never allow cell 4 during walk.
                when (safeIndex) {
                    1 -> 1
                    2 -> 2
                    3 -> 3
                    4 -> 1 // map Shimeji frame 4 back to center stride 1
                    else -> WALKING_FRAMES[(safeIndex - 1).coerceAtLeast(0) % WALKING_FRAMES.size]
                }
            }

            AvatarState.DRAGGED -> {
                // Standard Shimeji dragged frames are 5..8. Map to Luffy flailing/dangling (7..10)
                when (safeIndex) {
                    in 5..8 -> (safeIndex - 5) % STAR_EYES_FRAMES.size + 7
                    in 7..10 -> safeIndex
                    else -> STAR_EYES_FRAMES[(safeIndex - 1).coerceAtLeast(0) % STAR_EYES_FRAMES.size]
                }
            }

            AvatarState.FALLING -> {
                // When falling in the air, frame 4 is the canonical Gomu Gomu Balloon (shime4.png)!
                // When hitting ground / bouncing, frames 18 and 19 provide the belly bounce/splat.
                when (safeIndex) {
                    4 -> IN_AIR_BALLOON_FRAME // 4: Gomu Gomu Balloon floating in air
                    18 -> 18 // Landing bounce 1
                    19 -> 19 // Landing bounce 2
                    20, 21 -> 18 // Secondary bounce recovery
                    else -> if (safeIndex < 18) IN_AIR_BALLOON_FRAME else LANDING_FRAMES[(safeIndex - 18) % LANDING_FRAMES.size]
                }
            }

            AvatarState.CLIMBING_WALL -> {
                // If caller explicitly requested wall peeking (34..36), preserve it
                if (safeIndex in PEEKING_FRAMES) return safeIndex
                // If caller requested wall climbing (12..14), preserve it
                if (safeIndex in WALL_CLIMB_FRAMES) return safeIndex
                // Standard Shimeji actions.json uses 12..14 for ClimbWall, or 26..33
                // In Luffy sheet, cell 26 is SITTING! Remap 26..33 to true climb 12..14:
                WALL_CLIMB_FRAMES[(safeIndex - 26).coerceAtLeast(0) % WALL_CLIMB_FRAMES.size]
            }

            AvatarState.CEILING_WALK -> {
                if (safeIndex in CEILING_FRAMES) return safeIndex
                CEILING_FRAMES[(safeIndex - 34).coerceAtLeast(0) % CEILING_FRAMES.size]
            }

            AvatarState.CHEERING -> {
                // If caller requested love/kiss (31..33) or star eyes (7..10) or cheering (5..6), keep it
                if (safeIndex in LOVE_FRAMES) return safeIndex
                if (safeIndex in STAR_EYES_FRAMES) return safeIndex
                if (safeIndex in CHEERING_FRAMES) return safeIndex
                // Standard Shimeji cheer is 42..45. Remap to Luffy cheering laugh (5, 6)
                CHEERING_FRAMES[(safeIndex - 42).coerceAtLeast(0) % CHEERING_FRAMES.size]
            }

            AvatarState.IDLE -> {
                // If explicit balloon pose (4) or sleeping (20, 21), keep it
                if (safeIndex == 4) return 4
                if (safeIndex in SLEEPING_FRAMES) return safeIndex
                if (safeIndex in SITTING_FRAMES) return safeIndex
                when (safeIndex) {
                    1 -> 1
                    11 -> 11
                    12 -> 15 // Shimeji idle look left -> Luffy sit glance left (prevent climb)
                    13 -> 26 // Shimeji idle look right -> Luffy sit glance right (prevent climb)
                    else -> 1
                }
            }
        }
    }

    /**
     * Generates a calibrated frame sequence when no explicit frame index is passed 
     * (e.g. from headless state animations or static previews).
     */
    fun getFallbackFrameForState(state: AvatarState, animationFrame: Int, isFacingRight: Boolean = false): Int {
        val safeFrame = animationFrame.coerceAtLeast(0)
        return when (state) {
            AvatarState.SITTING -> {
                val cycle = listOf(11, 15, 11, 26, 30)
                cycle[safeFrame % cycle.size]
            }
            AvatarState.WALKING -> {
                val cycle = listOf(1, 2, 1, 3)
                cycle[safeFrame % cycle.size]
            }
            AvatarState.IDLE -> {
                when (safeFrame % 24) {
                    in 0..11 -> 1 // standing grin
                    in 12..14 -> 11 // seated grin
                    in 15..17 -> 15 // seated glance left
                    in 18..20 -> 26 // seated glance right
                    in 21..23 -> 30 // seated head tilt
                    else -> 1
                }
            }
            AvatarState.DRAGGED -> {
                (safeFrame % 4) + 7 // 7, 8, 9, 10
            }
            AvatarState.FALLING -> {
                val cycle = listOf(4, 4, 18, 19)
                cycle[safeFrame % cycle.size]
            }
            AvatarState.CLIMBING_WALL -> {
                val cycle = listOf(12, 13, 14, 13) // Upright wall climbing
                cycle[safeFrame % cycle.size]
            }
            AvatarState.CEILING_WALK -> {
                val cycle = listOf(23, 24, 25, 24) // Horizontal ceiling traversal
                cycle[safeFrame % cycle.size]
            }
            AvatarState.CHEERING -> {
                (safeFrame % 2) + 5 // 5, 6
            }
        }
    }
}
