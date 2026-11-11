package com.example.ui.components

/**
 * Maps Shimeji frames (standard 1..48 convention) and animation states to 
 * Hinata Hyuga's 6x6 (36-cell) sprite sheet geometry.
 *
 * Enforces canonical sitting, walking, falling, and ninja combat invariants:
 * - Sitting never falls back to climbing (cells 12-14) or ceiling crawl (cells 23-25).
 * - Wall climbing uses upright climbing frames (cells 12-14).
 * - Floor crawling uses frames 12-14 rotated -90 degrees.
 * - Ceiling traversal uses pre-rotated horizontal frames (cells 23-25).
 * - Walking never triggers mid-air floating descent (cell 4).
 * - Dragged/flailing uses suspended physics frames (cells 7-10).
 * - Falling uses cushioned landing slide & spring recovery (cells 18-19).
 * - Cheering uses joyful arms raise (cell 5) and gentle clapping smile (cell 6).
 * - Special actions (Twin Lion Fists, Byakugan, Gentle Step, Tea Sip) are preserved.
 */
object HinataFrameMapper {

    // Valid sitting cells on Hinata's 6x6 sheet
    val SITTING_FRAMES = listOf(11, 15, 26, 30)

    // Valid walking stride cells (pure alternating side strides without camera-facing frame 1)
    val WALKING_FRAMES = listOf(2, 3)

    // Valid Twin Lion Fists (Jūho Sōshiken) special action cells: gather, surge, strike, roaring leap, burst
    val TWIN_LION_FISTS_FRAMES = listOf(16, 27, 28, 17, 29)
    val SPECIAL_ACTION_FRAMES = TWIN_LION_FISTS_FRAMES

    // Valid Gentle Step (Jūken) palm strike sequence
    val GENTLE_STEP_FRAMES = listOf(22, 27, 28, 22)

    // Valid Byakugan activation frames
    val BYAKUGAN_FRAMES = listOf(1, 22, 16, 22)

    // Valid green tea ceremony sip frames
    val TEA_SIP_FRAMES = listOf(11, 15, 30, 15)

    // Valid wall climbing cells (upright facing wall) - also used for crawling when rotated -90 degrees
    val WALL_CLIMB_FRAMES = listOf(12, 13, 14)
    val CRAWLING_FRAMES = WALL_CLIMB_FRAMES

    // Valid ceiling traversal cells (pre-rotated horizontal)
    val CEILING_FRAMES = listOf(23, 24, 25)
    val CLIMBING_FRAMES = CEILING_FRAMES

    // Valid peeking cells (behind vertical screen edge)
    val PEEKING_FRAMES = listOf(34, 35, 36)

    // Valid cheering celebration cells (arms raised joy & gentle clapping)
    val CHEERING_FRAMES = listOf(5, 6)

    // Valid mid-air dangling / flailing cells
    val DRAGGED_FRAMES = listOf(7, 8, 9, 10)
    val STAR_EYES_FRAMES = DRAGGED_FRAMES

    // Mid-air falling cell: cell 4 (gentle chakra levitation / descent)
    const val IN_AIR_FLOAT_FRAME = 4
    const val BALLOON_FRAME = IN_AIR_FLOAT_FRAME

    // Floor landing / impact cushion cells: cells 18, 19 (slide impact & spring recovery)
    val LANDING_FRAMES = listOf(18, 19)
    const val LANDING_SPLAT_FRAME = 18
    const val LANDING_RECOVERY_FRAME = 19

    // Valid falling sequence (in-air float to floor landing)
    val FALLING_FRAMES = listOf(4, 18, 19)

    // Valid sleeping cells
    val SLEEPING_FRAMES = listOf(20, 21)

    // Valid shy affection / blushing cells (tapping pointer fingers & gentle smile)
    val BLUSH_FRAMES = listOf(31, 32, 33)
    val LOVE_FRAMES = BLUSH_FRAMES

    /**
     * Remaps an incoming frame index (which may be a standard 1..48 Shimeji frame or a 
     * character-specific cell index) based on the avatar's current logical state.
     */
    fun mapFrame(rawFrameIndex: Int, state: AvatarState): Int {
        val safeIndex = rawFrameIndex.coerceIn(1, 48)

        return when (state) {
            AvatarState.SITTING -> {
                // If it's already an explicit Twin Lion Fists frame, keep it
                if (safeIndex in TWIN_LION_FISTS_FRAMES) return safeIndex
                // If it's already an explicit tea sip frame, keep it
                if (safeIndex in TEA_SIP_FRAMES) return safeIndex
                // If it's already a valid Hinata sitting frame, keep it
                if (safeIndex in SITTING_FRAMES) return safeIndex
                // Otherwise map from standard Shimeji sitting frames (11, 12, 13, 14)
                when (safeIndex) {
                    11 -> 11 // center seiza sit
                    12 -> 15 // sit glance left with teacup (prevent cell 12 climb)
                    13 -> 26 // sit glance right (prevent cell 13 climb)
                    14 -> 30 // sit tea sip (prevent cell 14 climb)
                    else -> SITTING_FRAMES[(safeIndex - 11).coerceAtLeast(0) % SITTING_FRAMES.size]
                }
            }

            AvatarState.WALKING -> {
                // If caller explicitly requested crawling on all fours, preserve it
                if (safeIndex in WALL_CLIMB_FRAMES) return safeIndex
                // Standard walking frames: Shimeji uses 1, 2, 3, 4
                // In Hinata sheet, cell 4 is AERIAL FLOAT! Never allow cell 4 during walk.
                when (safeIndex) {
                    1 -> 1
                    2 -> 2
                    3 -> 3
                    4 -> 1 // map Shimeji frame 4 back to center stride 1
                    else -> WALKING_FRAMES[(safeIndex - 1).coerceAtLeast(0) % WALKING_FRAMES.size]
                }
            }

            AvatarState.DRAGGED -> {
                // Standard Shimeji dragged frames are 5..8. Map to Hinata dangling physics (7..10)
                when (safeIndex) {
                    in 5..8 -> (safeIndex - 5) % DRAGGED_FRAMES.size + 7
                    in 7..10 -> safeIndex
                    else -> DRAGGED_FRAMES[(safeIndex - 1).coerceAtLeast(0) % DRAGGED_FRAMES.size]
                }
            }

            AvatarState.FALLING -> {
                // When falling in the air, frame 4 is the aerial chakra floating descent
                // When hitting ground, frames 18 and 19 provide the slide cushion & recovery.
                when (safeIndex) {
                    4 -> IN_AIR_FLOAT_FRAME
                    18 -> LANDING_SPLAT_FRAME
                    19 -> LANDING_RECOVERY_FRAME
                    20, 21 -> LANDING_SPLAT_FRAME
                    else -> if (safeIndex < 18) IN_AIR_FLOAT_FRAME else LANDING_FRAMES[(safeIndex - 18) % LANDING_FRAMES.size]
                }
            }

            AvatarState.CLIMBING_WALL -> {
                // If caller explicitly requested wall peeking (34..36), preserve it
                if (safeIndex in PEEKING_FRAMES) return safeIndex
                // If caller requested wall climbing (12..14), preserve it
                if (safeIndex in WALL_CLIMB_FRAMES) return safeIndex
                // Standard Shimeji actions.json uses 12..14 for ClimbWall, or 26..33
                // In Hinata sheet, cell 26 is SITTING! Remap 26..33 to true climb 12..14:
                WALL_CLIMB_FRAMES[(safeIndex - 26).coerceAtLeast(0) % WALL_CLIMB_FRAMES.size]
            }

            AvatarState.CEILING_WALK -> {
                if (safeIndex in CEILING_FRAMES) return safeIndex
                CEILING_FRAMES[(safeIndex - 34).coerceAtLeast(0) % CEILING_FRAMES.size]
            }

            AvatarState.CHEERING -> {
                // If caller requested shy blush (31..33) or star eyes / chakra focus (7..10) or cheering (5..6), keep it
                if (safeIndex in BLUSH_FRAMES) return safeIndex
                if (safeIndex in STAR_EYES_FRAMES) return safeIndex
                if (safeIndex in CHEERING_FRAMES) return safeIndex
                // Standard Shimeji cheer is 42..45. Remap to Hinata cheering (5, 6)
                CHEERING_FRAMES[(safeIndex - 42).coerceAtLeast(0) % CHEERING_FRAMES.size]
            }

            AvatarState.IDLE -> {
                // If explicit aerial float (4), sleeping (20, 21), or sitting, keep it
                if (safeIndex == 4) return 4
                if (safeIndex in SLEEPING_FRAMES) return safeIndex
                if (safeIndex in SITTING_FRAMES) return safeIndex
                if (safeIndex in TWIN_LION_FISTS_FRAMES) return safeIndex
                when (safeIndex) {
                    1 -> 1
                    11 -> 11
                    12 -> 15 // Shimeji idle look left -> Hinata sit glance left (prevent climb)
                    13 -> 26 // Shimeji idle look right -> Hinata sit glance right (prevent climb)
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
                    in 0..11 -> 1 // standing calm
                    in 12..14 -> 11 // seated seiza
                    in 15..17 -> 15 // seated glance left (teacup)
                    in 18..20 -> 26 // seated glance right
                    in 21..23 -> 30 // seated tea sip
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
