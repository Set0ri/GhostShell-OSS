package com.example.ui.components

/**
 * Luffy 24fps (`luffy_24fps_shimeji`) & Luffy Gear 5 24fps (`luffy_gear5_24fps_shimeji`)
 * 48-Frame & 8x6 Sprite Sheet to Logical State Translation Layer.
 *
 * Preserves legacy `LuffyFrameMapper` untouched for `luffy_shimeji` (`assetDir = "luffy"`),
 * while providing canonical 48-cell (`shime1.png .. shime48.png`) invariants for both new
 * 24fps Sequential Strip companions:
 * 1. Sitting Invariant: SITTING maps strictly to seated poses (11, 30, 31, 32), sleep (33),
 *    pirate meat feast (34..37), or Gear 5 / Haki special (38..41), never climbing (12..14).
 * 2. Walking Invariant: WALKING maps cleanly to alternating stride poses (2, 3) and never
 *    triggers Gomu Gomu no Fuusen balloon float (cell 4), while preserving floor crawl (20, 21).
 * 3. Falling Invariant: In-air descent maps to cell 4 (Gomu Gomu no Fuusen float) or 22 (freefall);
 *    floor contact maps to landing (18, 19).
 * 4. Transformation & Signature Parity: Both `Luffy24FpsFrameMapper` and `LuffyGear524FpsFrameMapper`
 *    expose identical frame-mapping semantics across all states and actions.
 */
open class BaseLuffy24FpsFrameMapper {

    val SITTING_FRAMES = listOf(11, 30, 31, 32)
    val SLEEPING_FRAMES = listOf(33)
    val MEAT_FRAMES = listOf(34, 35, 36, 37)
    val WALKING_FRAMES = listOf(2, 3)
    val SPECIAL_ACTION_FRAMES = listOf(38, 39, 40, 41)
    val GEAR_5_TRANSFORM_FRAMES = SPECIAL_ACTION_FRAMES
    val WALL_CLIMB_FRAMES = listOf(12, 13, 14)
    val PEEKING_FRAMES = listOf(15, 16, 17)
    val CEILING_FRAMES = listOf(23, 24, 25)
    val CHEERING_FRAMES = listOf(26, 27, 28, 29, 42, 43, 44, 45, 46)
    val DRAGGED_FRAMES = listOf(5, 6, 7, 8, 9, 10)
    val CRAWLING_FRAMES = listOf(20, 21)
    val FALLING_CYCLE_FRAMES = listOf(4, 22, 18, 19)

    val IN_AIR_FLOAT_FRAME = 4
    val IN_AIR_BALLOON_FRAME = 4
    val LANDING_SPLAT_FRAME = 18
    val LANDING_RECOVERY_FRAME = 19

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
                    4 -> 1 // Never trigger Gomu Gomu Balloon frame 4 during walk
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

object Luffy24FpsFrameMapper : BaseLuffy24FpsFrameMapper()

object LuffyGear524FpsFrameMapper : BaseLuffy24FpsFrameMapper()
