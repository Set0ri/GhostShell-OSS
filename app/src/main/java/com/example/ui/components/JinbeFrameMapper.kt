package com.example.ui.components

/**
 * Jinbe (Knight of the Sea) 36-Cell Sprite Sheet to Logical State Translation Layer.
 *
 * Enforces canonical sitting, walking, and falling invariants:
 * 1. Sitting Invariant: SITTING state must NEVER return crawling (12..14) or climbing cells.
 *    Remaps standard look-around frames (11..14) to seated glances (11, 15, 26, 30).
 * 2. Walking Invariant: WALKING frame 4 maps to cell 1 (never falling cell 4).
 * 3. Falling Invariant: In-air descent maps to cell 4;
 *    floor contact maps to cell 18 (squish) and cell 19 (bounce).
 * 4. Special Action Invariant: Explicit fishman_karate frames are preserved.
 */
object JinbeFrameMapper {

    val SITTING_FRAMES = listOf(11, 15, 26, 30)
    val WALKING_FRAMES = listOf(2, 3) // Pure side strides (alternating without front-facing frame 1)
    val SPECIAL_ACTION_FRAMES = listOf(16, 27, 28, 17, 29)
    val WALL_CLIMB_FRAMES = listOf(13, 14)
    val CEILING_FRAMES = listOf(23, 24, 25)
    val CHEERING_FRAMES = listOf(5, 6)
    val DRAGGED_FRAMES = listOf(9, 10)
    val FALLING_CYCLE_FRAMES = listOf(4, 4, 18, 19)

    const val IN_AIR_FLOAT_FRAME = 4
    const val LANDING_SPLAT_FRAME = 18
    const val LANDING_RECOVERY_FRAME = 19

    /**
     * Translates a Shimeji frame index (1..48) or custom action cell into the correct
     * cell for Jinbe (Knight of the Sea)'s 6x6 (1..36) atlas sheet.
     */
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
