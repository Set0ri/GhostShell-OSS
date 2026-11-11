package com.example.ui.components

/**
 * Tony Tony Chopper 36-Cell Sprite Sheet to Logical State Translation Layer.
 *
 * Enforces canonical sitting, walking, and falling invariants:
 * 1. Sitting Invariant: SITTING state must NEVER return crawling (12..14) or climbing cells.
 *    Remaps standard look-around frames (11..14) to seated glances (11, 15, 26, 30).
 * 2. Walking Invariant: WALKING frame 4 maps to cell 1 (never balloon float cell 4).
 * 3. Falling Invariant: In-air float maps to cell 4 (cotton-candy balloon / Guard Point puff);
 *    floor contact maps to cell 18 (landing squish) and cell 19 (springy bounce).
 * 4. Cotton Candy Invariant: Explicit sweet snack frames (16, 27, 28, 17, 29) are preserved.
 */
object ChopperFrameMapper {

    val SITTING_FRAMES = listOf(11, 15, 26, 30)
    val WALKING_FRAMES = listOf(2, 3) // Pure side strides (alternating without front-facing frame 1)
    val COTTON_CANDY_FRAMES = listOf(16, 27, 28, 17, 29)
    val WALL_CLIMB_FRAMES = listOf(13, 14)
    val CEILING_FRAMES = listOf(23, 24, 25)
    val FALLING_CYCLE_FRAMES = listOf(4, 4, 18, 19)

    const val IN_AIR_FLOAT_FRAME = 4
    const val LANDING_SPLAT_FRAME = 18
    const val LANDING_RECOVERY_FRAME = 19

    /**
     * Translates a Shimeji frame index (1..48) or custom action cell into the correct
     * cell for Tony Tony Chopper's 6x6 (1..36) atlas sheet.
     */
    fun mapFrame(shimeFrame: Int, state: AvatarState): Int {
        return when (state) {
            AvatarState.SITTING -> {
                // If it's an explicit cotton candy snacking frame, preserve it
                if (COTTON_CANDY_FRAMES.contains(shimeFrame)) {
                    shimeFrame
                } else {
                    when (shimeFrame) {
                        11 -> 11 // Seated center
                        12 -> 15 // Look left (NOT crawl 12)
                        13 -> 26 // Look right (NOT crawl 13)
                        14 -> 30 // Head tilt (NOT crawl 14)
                        else -> {
                            if (SITTING_FRAMES.contains(shimeFrame)) shimeFrame else 11
                        }
                    }
                }
            }
            AvatarState.WALKING -> {
                when (shimeFrame) {
                    1 -> 1
                    2 -> 2
                    3 -> 3
                    4 -> 1 // Walk 4 must NEVER return balloon float cell 4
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
                when (shimeFrame) {
                    in 26..29 -> 13
                    in 30..33 -> 14
                    else -> 13
                }
            }
            AvatarState.CEILING_WALK -> {
                when (shimeFrame) {
                    in 34..35 -> 23
                    in 36..37 -> 24
                    in 38..41 -> 25
                    else -> 23
                }
            }
            else -> {
                // Keep cell in bounds [1..36]
                if (shimeFrame in 1..36) shimeFrame else 1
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
            AvatarState.CHEERING -> if (tick % 2 == 0) 5 else 6
            AvatarState.DRAGGED -> if (tick % 2 == 0) 9 else 10
        }
    }
}
