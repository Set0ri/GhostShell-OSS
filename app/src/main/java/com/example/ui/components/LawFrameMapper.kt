package com.example.ui.components

/**
 * Trafalgar D. Water Law (Heart Pirates Captain & Surgeon of Death) 36-Cell Sprite Sheet
 * to Logical State Translation Layer.
 *
 * Enforces canonical sitting, walking, falling, and spatial ROOM invariants:
 * 1. Sitting Invariant: SITTING state must NEVER return crawling (24..25) or climbing cells (21..23).
 *    Remaps standard look-around frames (11..14) to seated poses (13, 14, 15, 16).
 * 2. Walking Invariant: WALKING frame 4 maps to cell 1 (never falling cell 30 or balloon).
 * 3. Falling Invariant: In-air descent maps to cell 30 (airborne float);
 *    floor contact maps to cell 18 (impact cushion) and cell 19 (recovery).
 * 4. Special Action Invariant: Explicit room_shambles frames (31..35) are preserved.
 */
object LawFrameMapper {

    val SITTING_FRAMES = listOf(13, 14, 15, 16)
    val WALKING_FRAMES = listOf(2, 3)
    val SPECIAL_ACTION_FRAMES = listOf(31, 32, 33, 34, 35)
    val ROOM_SHAMBLES_FRAMES = SPECIAL_ACTION_FRAMES
    val WALL_CLIMB_FRAMES = listOf(21, 22, 23)
    val CEILING_FRAMES = listOf(21, 22, 23)
    val CHEERING_FRAMES = listOf(27, 28, 29)
    val DRAGGED_FRAMES = listOf(7, 8, 9, 10)
    val SLEEPING_FRAMES = listOf(18, 19, 20)
    val FALLING_CYCLE_FRAMES = listOf(30, 30, 18, 19)

    const val IN_AIR_FLOAT_FRAME = 30
    const val LANDING_SPLAT_FRAME = 18
    const val LANDING_RECOVERY_FRAME = 19

    /**
     * Translates a Shimeji frame index (1..48) or custom action cell into the correct
     * cell for Law's 6x6 (1..36) atlas sheet.
     */
    fun mapFrame(shimeFrame: Int, state: AvatarState): Int {
        val safeIndex = shimeFrame.coerceIn(1, 48)

        return when (state) {
            AvatarState.SITTING -> {
                if (safeIndex in SPECIAL_ACTION_FRAMES) return safeIndex
                if (safeIndex in SITTING_FRAMES) return safeIndex
                when (safeIndex) {
                    11 -> 13
                    12 -> 14
                    13 -> 15
                    14 -> 16
                    else -> SITTING_FRAMES[(safeIndex - 11).coerceAtLeast(0) % SITTING_FRAMES.size]
                }
            }
            AvatarState.WALKING -> {
                when (safeIndex) {
                    1 -> 1
                    2 -> 2
                    3 -> 3
                    4 -> 1 // Walk 4 must NEVER return airborne float cell 30
                    else -> if (safeIndex in 1..36 && safeIndex !in WALL_CLIMB_FRAMES) safeIndex else 1
                }
            }
            AvatarState.FALLING -> {
                when (safeIndex) {
                    4 -> IN_AIR_FLOAT_FRAME
                    18 -> LANDING_SPLAT_FRAME
                    19 -> LANDING_RECOVERY_FRAME
                    else -> IN_AIR_FLOAT_FRAME
                }
            }
            AvatarState.CLIMBING_WALL -> {
                if (safeIndex in WALL_CLIMB_FRAMES) return safeIndex
                WALL_CLIMB_FRAMES[(safeIndex - 1).coerceAtLeast(0) % WALL_CLIMB_FRAMES.size]
            }
            AvatarState.CEILING_WALK -> {
                if (safeIndex in CEILING_FRAMES) return safeIndex
                CEILING_FRAMES[(safeIndex - 1).coerceAtLeast(0) % CEILING_FRAMES.size]
            }
            AvatarState.CHEERING -> {
                if (safeIndex in CHEERING_FRAMES) return safeIndex
                CHEERING_FRAMES[(safeIndex - 42).coerceAtLeast(0) % CHEERING_FRAMES.size]
            }
            AvatarState.DRAGGED -> {
                if (safeIndex in DRAGGED_FRAMES) return safeIndex
                DRAGGED_FRAMES[(safeIndex - 5).coerceAtLeast(0) % DRAGGED_FRAMES.size]
            }
            AvatarState.IDLE -> {
                when (safeIndex) {
                    1 -> 1
                    11 -> 13
                    12 -> 14
                    13 -> 15
                    14 -> 16
                    else -> if (safeIndex in 1..36 && safeIndex !in WALL_CLIMB_FRAMES) safeIndex else 1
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
