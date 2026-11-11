package com.example.ui.components

/**
 * Specification for a previewable animation action on the companion pedestal.
 */
data class CompanionPreviewAction(
    val key: String,
    val displayName: String,
    val avatarState: AvatarState = AvatarState.IDLE,
    val frameIndices: List<Int> = emptyList(),
    val customActionFrames: List<String> = emptyList(),
    val frameDelayMs: Long = 180L,
    val description: String = "",
    val rotationDegrees: Float = 0f
)

/**
 * Central registry of all previewable animation actions per Companion Shell.
 * Provides rich, character-tailored actions with calibrated, buttery-smooth frame delays.
 */
object CompanionActionRegistry {

    const val DEFAULT_ACTION_HOLD_MS = 4500L
    const val REI_SUSTAINED_ACTION_HOLD_MS = 7200L
    const val ANTIGRAVITY_WITCH_SUSTAINED_ACTION_HOLD_MS = 7200L
    const val RAVEN_SUSTAINED_ACTION_HOLD_MS = 7200L
    const val CODE_GEASS_SUSTAINED_ACTION_HOLD_MS = 7200L
    const val YOR_FORGER_SUSTAINED_ACTION_HOLD_MS = 7200L
    const val LUCY_SUSTAINED_ACTION_HOLD_MS = 7200L
    const val YORUICHI_SUSTAINED_ACTION_HOLD_MS = 7200L
    const val ZERO_TWO_PLUGSUIT_SUSTAINED_ACTION_HOLD_MS = 7200L

    fun getActionHoldDurationMs(actionKey: String?, shellId: String? = null): Long {
        if (com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedReiEvangelionAction(actionKey, shellId)) {
            return REI_SUSTAINED_ACTION_HOLD_MS
        }
        if (com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedAntigravityWitchAction(actionKey, shellId)) {
            return ANTIGRAVITY_WITCH_SUSTAINED_ACTION_HOLD_MS
        }
        if (com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedRavenAction(actionKey, shellId)) {
            return RAVEN_SUSTAINED_ACTION_HOLD_MS
        }
        if (com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedCodeGeassAction(actionKey, shellId)) {
            return CODE_GEASS_SUSTAINED_ACTION_HOLD_MS
        }
        if (com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedYorForgerAction(actionKey, shellId)) {
            return YOR_FORGER_SUSTAINED_ACTION_HOLD_MS
        }
        if (com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedLucyAction(actionKey, shellId)) {
            return LUCY_SUSTAINED_ACTION_HOLD_MS
        }
        if (com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedYoruichiAction(actionKey, shellId)) {
            return YORUICHI_SUSTAINED_ACTION_HOLD_MS
        }
        if (com.example.tinyavatar.TinyAvatarAnimationPipeline.isSustainedZeroTwoPlugsuitAction(actionKey, shellId)) {
            return ZERO_TWO_PLUGSUIT_SUSTAINED_ACTION_HOLD_MS
        }
        return DEFAULT_ACTION_HOLD_MS
    }

    fun getActionsForShell(shellId: String): List<CompanionPreviewAction> {
        return when (shellId) {
            "menhera_chan" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Cozy black hoodie idle stance"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "walking",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Adorable brisk march"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "lounging",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 12, 13, 12),
                    frameDelayMs = 300L,
                    description = "Resting comfortably on the floor"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(5, 6, 7, 6),
                    frameDelayMs = 180L,
                    description = "Suspended mid-air flailing feet"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "celebration",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(42, 43, 44, 45),
                    frameDelayMs = 160L,
                    description = "Victory cheer and salute"
                ),
                CompanionPreviewAction(
                    key = "heart_wink",
                    displayName = "finger heart",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = listOf(
                        "actions/heart_wink/0.png",
                        "actions/heart_wink/1.png",
                        "actions/heart_wink/2.png",
                        "actions/heart_wink/3.png"
                    ),
                    frameDelayMs = 160L,
                    description = "K-pop finger heart with pink sparkles"
                ),
                CompanionPreviewAction(
                    key = "warm_cocoa",
                    displayName = "warm cocoa",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = (0..7).map { "actions/warm_cocoa/$it.png" },
                    frameDelayMs = 160L,
                    description = "Cozy bunny mug sipping"
                ),
                CompanionPreviewAction(
                    key = "magic_wand",
                    displayName = "magic wand",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = (0..5).map { "actions/magic_wand/$it.png" },
                    frameDelayMs = 160L,
                    description = "Star spellcasting magic wand"
                ),
                CompanionPreviewAction(
                    key = "sparkler",
                    displayName = "sparkler",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = (0..4).map { "actions/sparkler/$it.png" },
                    frameDelayMs = 160L,
                    description = "Summer festival blooming sparkler"
                ),
                CompanionPreviewAction(
                    key = "gaming_pad",
                    displayName = "pro gamer",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = (0..4).map { "actions/gaming_pad/$it.png" },
                    frameDelayMs = 160L,
                    description = "Gamepad victory gaming session"
                ),
                CompanionPreviewAction(
                    key = "cat_paws",
                    displayName = "neko paws",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = (0..4).map { "actions/cat_paws/$it.png" },
                    frameDelayMs = 160L,
                    description = "Cute cat ear paws dance"
                ),
                CompanionPreviewAction(
                    key = "boba_tea",
                    displayName = "boba tea",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = (0..5).map { "actions/boba_tea/$it.png" },
                    frameDelayMs = 160L,
                    description = "Sweet boba milk tea drink"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "tumbling",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 20, 19),
                    frameDelayMs = 180L,
                    description = "Playful tumble"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "wall climb",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(26, 27, 28, 29),
                    frameDelayMs = 200L,
                    description = "Climbing vertical surface"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "ceiling walk",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(34, 35, 36, 37),
                    frameDelayMs = 200L,
                    description = "Inverted ceiling march"
                )
            )

            "luffy_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Straw hat big grin"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "walking",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Pirate king stride"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "running",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "High-speed sprint"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "gear second dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Rapid dash stride"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "sitting",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Cross-legged seated rest"
                ),
                CompanionPreviewAction(
                    key = "meat",
                    displayName = "eating meat",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 200L,
                    description = "Chomping giant meat on bone"
                ),
                CompanionPreviewAction(
                    key = "balloon",
                    displayName = "balloon fall",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4),
                    frameDelayMs = 350L,
                    description = "In-air Gomu Gomu Balloon floating descent (actions.xml: Falling)"
                ),
                CompanionPreviewAction(
                    key = "star_eyes",
                    displayName = "star eyes",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 140L,
                    description = "Excited sparkle eyes bounce"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "cheering",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Shishishi laugh celebration"
                ),
                CompanionPreviewAction(
                    key = "blush",
                    displayName = "blown kiss",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 200L,
                    description = "Blushing cheeks with love hearts"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "crawling",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = -90f,
                    frameDelayMs = 180L,
                    description = "Floor crawl on all fours"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Flailing mid-air"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "fall landing",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "Gomu Gomu Balloon in-air fall into belly bounce landing"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "landing splat",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Floor impact belly bounce recovery (actions.xml: Bouncing)"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "sleeping",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Cozy floor nap"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "wall climbing",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Scaling vertical wall"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "ceiling walk",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Inverted ceiling traversal"
                ),
                CompanionPreviewAction(
                    key = "peek",
                    displayName = "wall peeking",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(34, 35, 36, 35),
                    frameDelayMs = 250L,
                    description = "Peeking from behind screen border"
                )
            )

            "zero_two_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Confident smirk with hands relaxed"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "walking",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Confident strut with pink hair sway"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "running",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "High-speed pilot sprint"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "klaxosaur dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Rapid dash stride"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "sitting",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Graceful seated pose with curious glance"
                ),
                CompanionPreviewAction(
                    key = "lollipop",
                    displayName = "honey lollipop",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 220L,
                    description = "Dipping swirl candy into honey pot and smiling"
                ),
                CompanionPreviewAction(
                    key = "fall_float",
                    displayName = "aerial glide",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4),
                    frameDelayMs = 350L,
                    description = "Aerial floating glide with pink hair blooming upwards"
                ),
                CompanionPreviewAction(
                    key = "star_eyes",
                    displayName = "darling sparkle",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 140L,
                    description = "Excited sparkle eyes bounce"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "cheering",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Mischievous laugh celebration"
                ),
                CompanionPreviewAction(
                    key = "darling_kiss",
                    displayName = "darling kiss",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 220L,
                    description = "Blushing cheeks and blowing a flying crimson heart kiss"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "klaxosaur crawl",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Forward crawl on all fours"
                ),
                CompanionPreviewAction(
                    key = "beast",
                    displayName = "oni beast",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12),
                    rotationDegrees = 0f,
                    frameDelayMs = 400L,
                    description = "Red Klaxosaur childhood beast on all fours"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling pout",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Pinched mid-air pouting with kicking boots"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "glide landing",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "Aerial floating descent into floor splat and bounce"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "landing impact",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Floor belly splat impact and bounce recovery"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "cozy nap",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Soundly sleeping with soft snooze bubble"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "wall climbing",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 90f,
                    frameDelayMs = 180L,
                    description = "Scaling vertical screen edge"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "ceiling traversal",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Inverted ceiling traversal clinging overhead"
                ),
                CompanionPreviewAction(
                    key = "peek",
                    displayName = "wall peeking",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(34, 35, 36, 35),
                    frameDelayMs = 250L,
                    description = "Peeking from behind screen border with horns and emerald eyes"
                )
            )

            "antigravity_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "quantum idle",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Confident chibi cyber stance with glowing gradient twintails"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "walking",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Gentle cyber stride with floating halo bob"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "running",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Brisk energetic run with swaying twintails"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "thruster dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Rapid thruster-assisted dash stride"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "seated rest",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Graceful seated rest with playful side glances"
                ),
                CompanionPreviewAction(
                    key = "boba",
                    displayName = "quantum boba",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 220L,
                    description = "Sipping luminous quantum boba tea with floating straw"
                ),
                CompanionPreviewAction(
                    key = "fall_float",
                    displayName = "zero-g float",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4),
                    frameDelayMs = 350L,
                    description = "Zero-gravity levitation float with thruster particles glowing below"
                ),
                CompanionPreviewAction(
                    key = "star_eyes",
                    displayName = "sparkle eyes",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 140L,
                    description = "Excited quantum star eyes with digital sparkles"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "victory cheer",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Joyful celebration cheer with raised hands"
                ),
                CompanionPreviewAction(
                    key = "hologram_heart",
                    displayName = "holographic heart",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 220L,
                    description = "Projecting floating digital neon heart with happy smile"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "cyber crawl",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Crawling on all fours with neon knee pads"
                ),
                CompanionPreviewAction(
                    key = "drone",
                    displayName = "companion drone",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12),
                    rotationDegrees = 0f,
                    frameDelayMs = 400L,
                    description = "Mini autonomous cyber drone hovering alongside"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "suspended drag",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Suspended mid-air with dangling cyber boots"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "levitation landing",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "Zero-G descent into soft dampener landing"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "landing dampener",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Impact dampening splat and spring bounce recovery"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "recharge nap",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Soundly sleeping with digital floating recharge Zs"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "wall climbing",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 90f,
                    frameDelayMs = 180L,
                    description = "Scaling vertical surface with magnetic cyber boots"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "magnetic ceiling walk",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Inverted magnetic ceiling traversal overhead"
                ),
                CompanionPreviewAction(
                    key = "peek",
                    displayName = "border peek",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(34, 35, 36, 35),
                    frameDelayMs = 250L,
                    description = "Peeking around screen edge with floating halo & glowing twintails"
                )
            )

            "gojo_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "confident idle",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Relaxed confident stance with spiky white hair & blindfold"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "confident stroll",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Carefree stride with hands in pockets"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "running",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Effortless high-speed sprint"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "teleport dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "High-speed space-warping dash"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "seated rest",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Cross-legged floor seat with cocky head tilt"
                ),
                CompanionPreviewAction(
                    key = "mochi",
                    displayName = "kikufuku feast",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 220L,
                    description = "Happily devouring sweet Sendai Kikufuku mochi with delight"
                ),
                CompanionPreviewAction(
                    key = "fall_float",
                    displayName = "infinity float",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4),
                    frameDelayMs = 350L,
                    description = "Floating effortlessly in mid-air with Infinity barrier"
                ),
                CompanionPreviewAction(
                    key = "star_eyes",
                    displayName = "six eyes glow",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 140L,
                    description = "Crystalline cyan Six Eyes glowing brightly through blindfold"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "daijobu cheer",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Cocky victory laugh: 'Daijobu, boku saikyo dakara!'"
                ),
                CompanionPreviewAction(
                    key = "six_eyes_wink",
                    displayName = "six eyes wink",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 220L,
                    description = "Tilting blindfold revealing Six Eyes with a charming finger gun spark"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "crawling",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Crawling forward smoothly on all fours"
                ),
                CompanionPreviewAction(
                    key = "floor_slide",
                    displayName = "floor slide",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12),
                    rotationDegrees = 0f,
                    frameDelayMs = 400L,
                    description = "Cool slide across the floor with hands in pockets"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "infinity suspended",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Dangling nonchalantly in mid-air with glowing blindfold"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "infinity descent",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "Graceful Infinity-cushioned descent and recovery"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "landing impact",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Floor landing impact and smooth stance reset"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "peaceful snooze",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Soundly sleeping with blindfold pulled down"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "wall climbing",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 90f,
                    frameDelayMs = 180L,
                    description = "Ascending vertical surface with ease"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "infinity ceiling walk",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Inverted ceiling traversal effortlessly anchored by Infinity"
                ),
                CompanionPreviewAction(
                    key = "peek",
                    displayName = "sly peek",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(34, 35, 36, 35),
                    frameDelayMs = 250L,
                    description = "Peeking from behind screen border with a playful smirk"
                )
            )

            "roz_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "clockwork idle",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Gentle standing pose with glowing cyan eye and pulsing Hextech core"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "walking",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Gentle clockwork stride with brass legs stepping"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "running",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Energetic robot sprint"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "thruster dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Rapid thruster-assisted forward glide"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "seated rest",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Cross-legged floor seat with moss patch on shoulder"
                ),
                CompanionPreviewAction(
                    key = "energy_core",
                    displayName = "hextech charge",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 220L,
                    description = "Absorbing glowing azure energy from Hextech crystal flask"
                ),
                CompanionPreviewAction(
                    key = "fall_float",
                    displayName = "thruster float",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4),
                    frameDelayMs = 350L,
                    description = "Mid-air Hextech thruster levitation with blue energy jets"
                ),
                CompanionPreviewAction(
                    key = "star_eyes",
                    displayName = "ocular zoom",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 140L,
                    description = "Ocular lens zooming and whirring gears with excited chime"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "robotic chime cheer",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Joyful robotic cheer with raised brass arms"
                ),
                CompanionPreviewAction(
                    key = "heart",
                    displayName = "hextech heart",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 220L,
                    description = "Chest opening to project glowing holographic cyan heart"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "clockwork crawl",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Mechanical crawling forward on hands and knees"
                ),
                CompanionPreviewAction(
                    key = "scan_mode",
                    displayName = "wild scan mode",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12),
                    rotationDegrees = 0f,
                    frameDelayMs = 400L,
                    description = "Quadruped wild scan mode with tiny yellow chick companion"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "suspended drag",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Suspended mid-air with dangling brass limbs"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "thruster landing",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "Thruster descent into metallic floor landing"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "metallic landing splat",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Heavy metallic impact splat and pneumatic shock recovery"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "power-down sleep",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Curled up power-down sleep with cozy moss blanket"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "magnetic climb",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 90f,
                    frameDelayMs = 180L,
                    description = "Scaling vertical surface with magnetic brass grip"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "magnetic ceiling walk",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Inverted ceiling traversal clinging overhead with magnetic boots"
                ),
                CompanionPreviewAction(
                    key = "peek",
                    displayName = "border peek",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(34, 35, 36, 35),
                    frameDelayMs = 250L,
                    description = "Peeking around screen border with glowing eye and antenna"
                )
            )

            "jennie_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "runway idle",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Confident runway stance with cat-eye gaze and hands on hips"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "runway walk",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Chic high-fashion runway strut with swinging ponytail"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "running",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Playful brisk run"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "savage dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "High-speed runway dash"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "seated chic",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Elegant seated cross-legged pose with hair flip"
                ),
                CompanionPreviewAction(
                    key = "strawberry_latte",
                    displayName = "strawberry latte",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 220L,
                    description = "Sipping iced strawberry boba latte and biting pink macaron"
                ),
                CompanionPreviewAction(
                    key = "fall_float",
                    displayName = "moon float",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4),
                    frameDelayMs = 350L,
                    description = "Graceful floating moon dance leap with soft pink glow"
                ),
                CompanionPreviewAction(
                    key = "star_eyes",
                    displayName = "star sparkle",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 140L,
                    description = "Excited sparkle eyes dance bounce"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "savage cheer",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Savage victory wink and peace sign"
                ),
                CompanionPreviewAction(
                    key = "heart_kiss",
                    displayName = "pink heart kiss",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 220L,
                    description = "Blowing a flying pink heart kiss with dumpling cheeks"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "stage crawl",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Chic low crawl on stage"
                ),
                CompanionPreviewAction(
                    key = "solo_spin",
                    displayName = "solo point spin",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12),
                    rotationDegrees = 0f,
                    frameDelayMs = 400L,
                    description = "Iconic 'Solo' point-dance spin with black Pomeranian Kuma"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "suspended pout",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Dangling mid-air in designer boots with cute pout"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "moon descent",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "Moon leap descent into stage impact recovery"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "stage landing",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Graceful stage floor splat and instant runway stance recovery"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "chanel beauty sleep",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Soundly sleeping with plush pink blanket and sleep mask"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "stage climb",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 90f,
                    frameDelayMs = 180L,
                    description = "Ascending vertical surface with grace"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "spotlight ceiling walk",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Inverted ceiling traversal under spotlight aura"
                ),
                CompanionPreviewAction(
                    key = "peek",
                    displayName = "cat-eye peek",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(34, 35, 36, 35),
                    frameDelayMs = 250L,
                    description = "Peeking from behind screen border tilting micro sunglasses"
                )
            )

            "lisa_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "power stance",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Confident power stance with crossed arms and charismatic smile"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "streetwear walk",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Energetic dance walk stride with ponytail bounce"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "running",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Effortless high-energy sprint"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "rockstar dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "High-speed explosive stage dash"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "swag sit",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Relaxed floor sit with arm on knee and confident head tilt"
                ),
                CompanionPreviewAction(
                    key = "thai_roti",
                    displayName = "thai roti & boba",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 220L,
                    description = "Munching crispy golden Thai roti with sweet milk and sipping bubble tea"
                ),
                CompanionPreviewAction(
                    key = "fall_float",
                    displayName = "breakdance freeze",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4),
                    frameDelayMs = 350L,
                    description = "Mid-air breakdance freeze float with sparkling golden star aura"
                ),
                CompanionPreviewAction(
                    key = "star_eyes",
                    displayName = "rockstar star eyes",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 140L,
                    description = "Sparkling golden rockstar star eyes with hip-hop bounce"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "lalisa crown cheer",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Iconic 'LALISA' crown gesture cheer with radiant laugh"
                ),
                CompanionPreviewAction(
                    key = "rockstar_wink",
                    displayName = "finger gun wink",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 220L,
                    description = "Rockstar finger gun with electric golden spark and stage wink"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "hip-hop floor crawl",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Low hip-hop floor crawl stride"
                ),
                CompanionPreviewAction(
                    key = "breakdance_slide",
                    displayName = "breakdance wave slide",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12),
                    rotationDegrees = 0f,
                    frameDelayMs = 400L,
                    description = "Breakdance floor wave slide with ginger cat Leo"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "suspended drag",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Dangling mid-air kicking chunky combat sneakers"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "star freeze descent",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "Breakdance star freeze descent into stage floor landing"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "superhero landing",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Dynamic superhero stage impact and rockstar stance recovery"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "hoodie nap",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Deep power nap curled up in oversized black streetwear hoodie"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "dynamic wall climb",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 90f,
                    frameDelayMs = 180L,
                    description = "Scaling vertical surface with athletic dance agility"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "breakdance ceiling walk",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Inverted breakdance ceiling traversal anchored overhead"
                ),
                CompanionPreviewAction(
                    key = "peek",
                    displayName = "bangs & peace peek",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(34, 35, 36, 35),
                    frameDelayMs = 250L,
                    description = "Peeking around screen border with signature bangs and peace sign"
                )
            )

            "pip_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "gentle idle",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Soft standing stance with glowing cyan digital eyes and twitching clover sprout"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "waddle walk",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Adorable waddling walk with floating magnetic mittens bobbing"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "patter run",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 110L,
                    description = "High-speed energetic little patter sprint"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "hover overdrive",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 75L,
                    description = "Hover overdrive glide with wheels retracted and happy eyes"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "seated floor rest",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Curious floor sit with head tilts and gentle breathing"
                ),
                CompanionPreviewAction(
                    key = "battery_snack",
                    displayName = "battery feast",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 220L,
                    description = "Happily nibbling a glowing golden AA battery and sipping warm oil from a teacup"
                ),
                CompanionPreviewAction(
                    key = "fall_float",
                    displayName = "umbrella float",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4),
                    frameDelayMs = 350L,
                    description = "Holding a tiny open umbrella like a dandelion puff floating gracefully in mid-air"
                ),
                CompanionPreviewAction(
                    key = "star_eyes",
                    displayName = "starlight sparkle",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 140L,
                    description = "Big sparkling star eyes with blushing digital cheeks"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "joyful cheer",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Raising both magnetic mittens in celebration with blooming clover sparkles"
                ),
                CompanionPreviewAction(
                    key = "heart_gift",
                    displayName = "origami flower heart",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 220L,
                    description = "Popping open chest hatch to offer a glowing pink origami flower heart"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "curious floor crawl",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Curious low crawling forward on hands and knees"
                ),
                CompanionPreviewAction(
                    key = "roll_mode",
                    displayName = "rolling inspect mode",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12),
                    rotationDegrees = 0f,
                    frameDelayMs = 400L,
                    description = "Low rolling inspect mode scanning the floor with clover sprout"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling mittens",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Suspended mid-air with dangling mittens and curious wide eyes"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "umbrella descent",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "Umbrella balloon descent into soft landing bounce"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "marshmallow squish",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Soft marshmallow floor impact squash and squeaky bounce reset"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "round ball snooze",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Curled into a sweet round ball sleeping with soft crescent Zs"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "magnetic climb",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 90f,
                    frameDelayMs = 180L,
                    description = "Scaling vertical surface with magnetic suction paws"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "upside-down ceiling walk",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Inverted ceiling traversal clinging overhead with magnetic treads"
                ),
                CompanionPreviewAction(
                    key = "peek",
                    displayName = "screen border peek",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(34, 35, 36, 35),
                    frameDelayMs = 250L,
                    description = "Peeking around screen border with domed head, glowing eyes, and clover sprout"
                )
            )

            "chopper_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "gentle idle",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Cute standing stance with blue nose, pink doctor hat, and antlers"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "reindeer trot",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Adorable cloven-hoof waddling stride with medical backpack"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "rapid trot",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 110L,
                    description = "High-speed energetic reindeer trot across the screen"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "rumble dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 75L,
                    description = "Full-speed burst dash with kicking little hooves"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "floor rest & look-around",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 26, 30),
                    frameDelayMs = 280L,
                    description = "Seated floor rest glancing left and right with curious 45° head tilt"
                ),
                CompanionPreviewAction(
                    key = "cotton_candy",
                    displayName = "cotton candy snack",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 180L,
                    description = "Feasting on fluffy pink cotton candy with sweet chewing bites and bliss"
                ),
                CompanionPreviewAction(
                    key = "fall_float",
                    displayName = "guard point balloon float",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 4),
                    frameDelayMs = 300L,
                    description = "Rumble Ball Guard Point puff floating down like a giant cotton-candy balloon"
                ),
                CompanionPreviewAction(
                    key = "star_eyes",
                    displayName = "star eyes sparkle",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(7, 8),
                    frameDelayMs = 140L,
                    description = "Ecstatic beaming star eyes when seeing doctors, feasts, or ninjas"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "hooves up cheer",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Joyful cloven hooves clapping and jumping victory cheer"
                ),
                CompanionPreviewAction(
                    key = "happy_dance",
                    displayName = "shy noodle dance",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(12, 5, 12, 6),
                    frameDelayMs = 160L,
                    description = "Classic closed-eye shy noodle wiggle dance: 'Calling me great doesn't make me happy, jerk! ~♫'"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "four-hoof crawl",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(13, 14),
                    frameDelayMs = 180L,
                    description = "Quadruped reindeer crawl on all four cloven hooves"
                ),
                CompanionPreviewAction(
                    key = "roll_mode",
                    displayName = "guard point roll",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(18, 19),
                    frameDelayMs = 120L,
                    description = "Curled round fluffy roll bouncing forward like a rubber ball"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling hooves",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(9, 10),
                    frameDelayMs = 160L,
                    description = "Lifted by scruff and suspended in air, kicking little cloven hooves"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "falling recovery cycle",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 4, 18, 19),
                    frameDelayMs = 250L,
                    description = "Floating cotton-candy descent into floor squish splat and springy pop-up recovery"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "cushion bounce",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19),
                    frameDelayMs = 180L,
                    description = "Floor landing impact cushion and energetic bounce recovery"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "curled floor snooze",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Curled up peacefully on the floor in blue backpack with Zzz bubble"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "vertical hoof climb",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 90f,
                    frameDelayMs = 180L,
                    description = "Scaling vertical screen edge with cloven hooves"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "inverted ceiling walk",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Inverted ceiling traversal across the top screen boundary"
                ),
                CompanionPreviewAction(
                    key = "peek",
                    displayName = "classic backwards peek",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(34, 35, 36, 35),
                    frameDelayMs = 250L,
                    description = "Iconic Chopper backwards peek: hiding behind the wall with entire body exposed, then waving"
                ),
                CompanionPreviewAction(
                    key = "heart_gift",
                    displayName = "medical bandage heart",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33),
                    frameDelayMs = 220L,
                    description = "Presenting a glowing cherry-blossom bandage heart with a blushing smile"
                )
            )

            "sora_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Athletic runner stance with ponytail sway"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "athletic stride",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Clean profile runner stride"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "sprinting",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "High-speed track sprint"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "tempo dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Explosive tempo acceleration"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "runner stretch",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Seated runner stretch and breathing cooldown"
                ),
                CompanionPreviewAction(
                    key = "snack",
                    displayName = "smoothie bento",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 200L,
                    description = "Hydration smoothie and protein bento treat"
                ),
                CompanionPreviewAction(
                    key = "float",
                    displayName = "parkour leap",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4),
                    frameDelayMs = 350L,
                    description = "Acrobatic parkour leap descending gracefully"
                ),
                CompanionPreviewAction(
                    key = "star_eyes",
                    displayName = "sparkle eyes",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 140L,
                    description = "Sparkling eyes with victory excitement"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "high kick cheer",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Dynamic high-kick athletic cheer"
                ),
                CompanionPreviewAction(
                    key = "finger_gun",
                    displayName = "runner wink",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 200L,
                    description = "Athletic finger-gun wink and blown kiss"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "low scramble",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = -90f,
                    frameDelayMs = 180L,
                    description = "Floor scramble under obstacles"
                ),
                CompanionPreviewAction(
                    key = "spin",
                    displayName = "speed spin",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12, 13, 14),
                    frameDelayMs = 130L,
                    description = "360-degree athletic spin flourish"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling mid-air",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Suspended in space kicking legs"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "parkour roll",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "In-air leap into roll impact and recovery"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "landing recovery",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Acrobatic 3-point landing recovery"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "cooldown nap",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Peaceful runner cooldown nap"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "ledge scaling",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Parkour wall climbing and ledge pull"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "bar traversal",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Acrobatic monkey-bar traversal along ceiling"
                ),
                CompanionPreviewAction(
                    key = "peek",
                    displayName = "border peek",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(34, 35, 36, 35),
                    frameDelayMs = 250L,
                    description = "Playfully peeking around the phone bezel"
                )
            )

            "cyra_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Vanguard combat ready stance with cyber arm hum"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "tactical march",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Stealth tactical profile march"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "combat sprint",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Tactical vanguard dash"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "overdrive dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Cyber overdrive burst with cyan trails"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "systems diagnostic",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Seated diagnostics checking cybernetic arm"
                ),
                CompanionPreviewAction(
                    key = "recharge",
                    displayName = "battery cell",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 200L,
                    description = "Nanite fuel injection and battery core recharge"
                ),
                CompanionPreviewAction(
                    key = "float",
                    displayName = "thruster descent",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4),
                    frameDelayMs = 350L,
                    description = "Bionic jump-jet thruster descent with cyan glow"
                ),
                CompanionPreviewAction(
                    key = "target_lock",
                    displayName = "hud lock-on",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 140L,
                    description = "Cyan ocular sensor HUD target lock-on"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "bionic salute",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Bionic fist pump and tactical smirk"
                ),
                CompanionPreviewAction(
                    key = "heart_pulse",
                    displayName = "cyber pulse",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 200L,
                    description = "Holographic cyan heart projection and finger gun"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "stealth infiltrate",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = -90f,
                    frameDelayMs = 180L,
                    description = "Tactical floor crawl beneath laser barriers"
                ),
                CompanionPreviewAction(
                    key = "spin",
                    displayName = "blade spin",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12, 13, 14),
                    frameDelayMs = 130L,
                    description = "Rapid 360-degree cyber blade rotation"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "grav-tether flail",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Caught in gravity tether struggling with bionic arm"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "superhero descent",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "Thruster fall into cyber 3-point landing"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "pneumatic landing",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Superhero floor impact and hydraulic stabilization"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "standby mode",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Standby recharge mode with pulsing spine LEDs"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "magnetic scaling",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Magnetic cyber claws ascending vertical wall"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "mag-boots traverse",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Magnetic boots ceiling infiltration"
                ),
                CompanionPreviewAction(
                    key = "peek",
                    displayName = "recon scan",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(34, 35, 36, 35),
                    frameDelayMs = 250L,
                    description = "Border peek with HUD laser scan"
                )
            )

            "viper_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Deadly chic stance with fluttering crimson silk scarf"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "ninja catwalk",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Sleek assassin profile catwalk"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "shadow sprint",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Silent velocity sprint"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "flash step",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Instant ninja flash step"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "blade inspection",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Graceful seated poise polishing twin naginata blades"
                ),
                CompanionPreviewAction(
                    key = "snack",
                    displayName = "cherry boba",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 200L,
                    description = "Sipping cherry matcha boba with a satisfied smile"
                ),
                CompanionPreviewAction(
                    key = "float",
                    displayName = "silk ribbon float",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4),
                    frameDelayMs = 350L,
                    description = "Shadow silk scarf fluttering during descent"
                ),
                CompanionPreviewAction(
                    key = "star_eyes",
                    displayName = "alluring gaze",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 140L,
                    description = "Mesmerizing crimson sparkle gaze"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "scarf swirl",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Glamorous victory pose with swirling silk scarf"
                ),
                CompanionPreviewAction(
                    key = "petal_kiss",
                    displayName = "fatal charm",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 200L,
                    description = "Blown cherry blossom petal kiss and lethal wink"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "shadow stalk",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = -90f,
                    frameDelayMs = 180L,
                    description = "Silent cat-like shadow stalk"
                ),
                CompanionPreviewAction(
                    key = "spin",
                    displayName = "naginata dance",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12, 13, 14),
                    frameDelayMs = 130L,
                    description = "Twin-blade martial arts dance spin"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling poise",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Suspended mid-air with elegant composure"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "silent drop",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "Aerial silk glide into silent cat landing"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "blade draw",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Silent impact with naginata drawn in guard"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "ninja catnap",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Light catnap wrapped in silk scarf"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "silent wall run",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Running vertically up the screen edge"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "ribbon cling",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Silk ribbon ceiling hang and graceful traversal"
                ),
                CompanionPreviewAction(
                    key = "peek",
                    displayName = "behind mask",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(34, 35, 36, 35),
                    frameDelayMs = 250L,
                    description = "Peeking around screen border with alluring beauty mark"
                )
            )

            "toko_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Calm standing idle (actions.xml: Stand)"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "walking",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Gentle stride (actions.xml: Walk, frames 1,2,1,3)"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "running",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Brisk run cycle (actions.xml: Run)"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "dashing",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "High-speed dash (actions.xml: Dash)"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "sitting",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11),
                    frameDelayMs = 300L,
                    description = "Seated rest pose (actions.xml: Sit)"
                ),
                CompanionPreviewAction(
                    key = "sit_dangle",
                    displayName = "dangling legs",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(30, 31, 32, 31, 33),
                    frameDelayMs = 220L,
                    description = "Sitting & dangling legs (actions.xml: SitWhileDanglingLegs)"
                ),
                CompanionPreviewAction(
                    key = "spin_head",
                    displayName = "spin head",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 28, 17, 29, 27, 15, 26),
                    frameDelayMs = 110L,
                    description = "360 head spin (actions.xml: SitAndSpinHeadAction)"
                ),
                CompanionPreviewAction(
                    key = "look_up",
                    displayName = "look up",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 48),
                    frameDelayMs = 400L,
                    description = "Sitting and looking up (actions.xml: SitAndLookUp)"
                ),
                CompanionPreviewAction(
                    key = "sprawl",
                    displayName = "lying down",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(21),
                    frameDelayMs = 400L,
                    description = "Flat floor sprawl (actions.xml: Sprawl)"
                ),
                CompanionPreviewAction(
                    key = "creep",
                    displayName = "floor creeping",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 200L,
                    description = "Floor creep (actions.xml: Creep)"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "crawling",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = -90f,
                    frameDelayMs = 180L,
                    description = "Floor crawl on all fours (climb frames rotated -90°)"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(5, 6, 7, 8, 9, 10, 47),
                    frameDelayMs = 130L,
                    description = "Suspended drag & resist (actions.xml: Pinched & Resisting)"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "falling",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 4, 18, 19),
                    frameDelayMs = 180L,
                    description = "Free fall & floor bounce (actions.xml: Falling & Bouncing)"
                ),
                CompanionPreviewAction(
                    key = "bouncing",
                    displayName = "tripping bounce",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 20, 19),
                    frameDelayMs = 140L,
                    description = "Impact bounce and trip recovery (actions.xml: Bouncing & Tripping)"
                ),
                CompanionPreviewAction(
                    key = "jump",
                    displayName = "jumping",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(22),
                    frameDelayMs = 250L,
                    description = "Upward leap (actions.xml: Jumping)"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "wall climbing",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(14, 12, 13, 12),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Scaling vertical surface (actions.xml: ClimbWall)"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "ceiling walk",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(25, 23, 24, 23),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Inverted ceiling traversal (actions.xml: ClimbCeiling)"
                ),
                CompanionPreviewAction(
                    key = "grab_wall",
                    displayName = "hold wall",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(13),
                    rotationDegrees = 0f,
                    frameDelayMs = 300L,
                    description = "Clinging to wall surface (actions.xml: GrabWall)"
                ),
                CompanionPreviewAction(
                    key = "grab_ceiling",
                    displayName = "hold ceiling",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23),
                    rotationDegrees = 0f,
                    frameDelayMs = 300L,
                    description = "Clinging to ceiling surface (actions.xml: GrabCeiling)"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "celebration",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(42, 43, 44, 45, 46),
                    frameDelayMs = 150L,
                    description = "Victory flourish / clone cheer (actions.xml: Divide1)"
                ),
                CompanionPreviewAction(
                    key = "pull_up",
                    displayName = "pull up companion",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(38, 39, 40, 41),
                    frameDelayMs = 160L,
                    description = "Spawning friend (actions.xml: PullUpShimeji1)"
                ),
                CompanionPreviewAction(
                    key = "ie_walk",
                    displayName = "carrying window",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(34, 35, 34, 36),
                    frameDelayMs = 180L,
                    description = "Carrying browser window (actions.xml: WalkWithIe)"
                ),
                CompanionPreviewAction(
                    key = "ie_throw",
                    displayName = "throw window",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(36, 37),
                    frameDelayMs = 250L,
                    description = "Throwing browser window (actions.xml: ThrowIe)"
                )
            )

            "nami_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Confident navigator stance with Clima-Tact"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "cat burglar walk",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Brisk cat burglar stride"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "running",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "High-speed navigation sprint"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "tactical dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Agile tactical escape dash"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "chart reading",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Cross-legged floor rest and sea chart reading"
                ),
                CompanionPreviewAction(
                    key = "tangerine",
                    displayName = "eating tangerine",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 200L,
                    description = "Snacking on sweet Bell-mère mikan tangerines"
                ),
                CompanionPreviewAction(
                    key = "clima_tact",
                    displayName = "clima-tact thunder",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(27, 28, 29),
                    frameDelayMs = 160L,
                    description = "Clima-Tact weather sorcery thunderbolt tempo"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "berry cheer",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Victory cheer with sparkling berry eyes"
                ),
                CompanionPreviewAction(
                    key = "blush",
                    displayName = "wink kiss",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 200L,
                    description = "Charming wink with floating berry coins"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "stealth crawl",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = -90f,
                    frameDelayMs = 180L,
                    description = "Stealth floor crawl"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Suspended mid-air protest"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "fall landing",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "Mid-air descent into gentle floor recovery"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "landing recovery",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Floor landing cushion and spring recovery"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "tangerine nap",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Peaceful floor nap on tangerine cushion"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "rigging climb",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 90f,
                    frameDelayMs = 180L,
                    description = "Scaling ship rigging and vertical boundary"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "ceiling traverse",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Inverted ceiling traversal"
                )
            )

            "sanji_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Gentleman chef standing poise with hands in suit pockets"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "black-leg walk",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Smooth black-leg stride"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "blue walk sprint",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Blue walk sprint"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "sky walk dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Sky walk air-dash acceleration"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "chef resting",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Seated rest enjoying culinary thoughts"
                ),
                CompanionPreviewAction(
                    key = "cooking",
                    displayName = "gourmet cooking",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 200L,
                    description = "Sautéing gourmet Baratie dish with flying food"
                ),
                CompanionPreviewAction(
                    key = "diable_jambe",
                    displayName = "diable jambe kick",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(27, 28, 29),
                    frameDelayMs = 140L,
                    description = "Diable Jambe premier hachis flaming kick"
                ),
                CompanionPreviewAction(
                    key = "heart_eyes",
                    displayName = "mellorine swoon",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 180L,
                    description = "Mellorine! Swooning heart eyes with pink floating hearts"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "chef bow",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Triumphant culinary victory bow"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "floor sweep",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = -90f,
                    frameDelayMs = 180L,
                    description = "Stealth floor sweep"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Suspended mid-air kick-flail"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "fall recovery",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "Mid-air descent into heel-drop recovery"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "hero landing",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Acrobatic three-point superhero landing"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "apron nap",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Cozy nap in Baratie cook apron"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "kick climb",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 90f,
                    frameDelayMs = 180L,
                    description = "Scaling vertical edge with leg kicks"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "sky walk ceiling",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Sky-walk ceiling walk"
                )
            )

            "usopp_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Confident sniper stance with Kuro Kabuto slung over shoulder"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "sniper march",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Sneaking sniper march"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "panic sprint",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Tactical panic sprint"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "comedic escape",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Usain-bolt comedic escape dash"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "crafting ammo",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Sitting on floor crafting Pop Green ammo"
                ),
                CompanionPreviewAction(
                    key = "slingshot",
                    displayName = "firebird star",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 200L,
                    description = "Aiming Kuro Kabuto Firebird Star"
                ),
                CompanionPreviewAction(
                    key = "hammer_100t",
                    displayName = "100-ton hammer",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(27, 28, 29),
                    frameDelayMs = 200L,
                    description = "Lifting legendary 100-Ton rubber bluff hammer"
                ),
                CompanionPreviewAction(
                    key = "coward_tremble",
                    displayName = "shaking knees",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 140L,
                    description = "I-can't-go-to-this-island trembling knees"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "captain cheer",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Captain Usopp victory cheer with raised fists"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "stealth crawl",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = -90f,
                    frameDelayMs = 180L,
                    description = "Sneaky belly crawl behind cover"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Dangling by suspenders yelling for help"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "comedic fall",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "Comedic flailing fall into floor splat"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "dizzy bounce",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Floor bounce and dizzy recovery"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "snoring snooze",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Passed out snoring with yellow goggles down"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "crow's nest climb",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 90f,
                    frameDelayMs = 180L,
                    description = "Scaling crow's nest vertical boundary"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "ceiling traverse",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Ceiling traversal"
                )
            )

            "franky_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Flamboyant cyborg stance, sunglasses gleaming"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "cyborg stomp",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Heavy cyborg stomping stride"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "centaur sprint",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Centaur high-speed sprint"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "jet boost",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Cyborg jet boost dash"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "toolbox rest",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Resting on metal toolbox"
                ),
                CompanionPreviewAction(
                    key = "super_pose",
                    displayName = "suuuu-peeeer pose",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 200L,
                    description = "Iconic SUUUUU-PEEEEER pose with matching forearm stars"
                ),
                CompanionPreviewAction(
                    key = "cola_chug",
                    displayName = "cola chug",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(27, 28, 29),
                    frameDelayMs = 220L,
                    description = "Chugging glass bottle of ice-cold refreshing cola"
                ),
                CompanionPreviewAction(
                    key = "radical_beam",
                    displayName = "radical beam",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 160L,
                    description = "Franky Radical Beam charging blast sequence"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "super cheer",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Twin fists raised in super celebration"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "franky tank",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = -90f,
                    frameDelayMs = 180L,
                    description = "Franky Tank floor crawl"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Dangling cyborg with heavy metal fist flail"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "steel fall",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "Heavy steel descent into ground shake landing"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "impact bounce",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Iron sole impact bounce and knuckle crack"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "recharge mode",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Standby recharge mode with empty cola gauge"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "hull climb",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 90f,
                    frameDelayMs = 180L,
                    description = "Ascending vertical hull with steel grip"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "ceiling traverse",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Inverted ceiling traversal"
                )
            )

            "brook_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Dapper skeleton gentleman stance with cane"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "skeleton stroll",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Elegant light-footed stroll"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "water running",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Running on water high-speed bound"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "soul dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Ghostly soul dash"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "afternoon tea",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Cross-legged seated rest sipping hot afternoon black tea"
                ),
                CompanionPreviewAction(
                    key = "violin",
                    displayName = "binks' sake violin",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 200L,
                    description = "Binks' Sake violin serenade with fluttering notes"
                ),
                CompanionPreviewAction(
                    key = "rock_concert",
                    displayName = "soul king guitar",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(27, 28, 29),
                    frameDelayMs = 150L,
                    description = "Soul King electric shark guitar rock solo with mic stand"
                ),
                CompanionPreviewAction(
                    key = "yohoho",
                    displayName = "yohoho laugh",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 180L,
                    description = "Yohohoho! Hearty skull laugh with tilting top hat"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "hat bow",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Celebration bow with top hat flourish"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "bone crawl",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = -90f,
                    frameDelayMs = 180L,
                    description = "Lightweight skeleton crawl"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Dangling skeleton bones clattering in mid-air"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "feather fall",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "Featherweight float down into bone-clatter landing"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "gentle spring",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Gentle spring landing and hat adjustment"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "playing dead",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Playing dead (I'm already dead! Yohoho!)"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "cane climb",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 90f,
                    frameDelayMs = 180L,
                    description = "Ascending vertical surface with walking cane"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "ceiling promenade",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Inverted ceiling promenade"
                )
            )

            "jinbe_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Imposing whale-shark helmsman stance in yellow sun haori"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "geta stride",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Stately geta-sandal maritime stride"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "charge rush",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Heavy charge rush"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "current surge",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Ocean current surge acceleration"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "zazen meditation",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Seated zazen meditation with hands resting on knees"
                ),
                CompanionPreviewAction(
                    key = "water_shot",
                    displayName = "uchimizu water shot",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 200L,
                    description = "Fish-Man Karate Uchimizu water droplet blast"
                ),
                CompanionPreviewAction(
                    key = "water_sphere",
                    displayName = "ocean heart current",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(27, 28, 29),
                    frameDelayMs = 180L,
                    description = "Fish-Man Jujutsu water heart manipulation current"
                ),
                CompanionPreviewAction(
                    key = "sumo_stomp",
                    displayName = "shiko stomp",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 160L,
                    description = "Shiko sumo earth stomp shaking the floor"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "warrior salute",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Resolute warrior salute with clasped palms"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "martial crawl",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = -90f,
                    frameDelayMs = 180L,
                    description = "Low martial arts crawl"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Suspended giant with stoic folded arms"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "mountain fall",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "Heavy descent into mountain-solid floor stance"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "karate landing",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Karate landing stance with water shockwave"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "ocean slumber",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Deep ocean meditation snooze"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "hull ascend",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(13, 14, 13, 14),
                    rotationDegrees = 90f,
                    frameDelayMs = 180L,
                    description = "Ascending vertical surface with powerful grip"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "ceiling traverse",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Inverted ceiling traversal"
                )
            )

            "hinata_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Gentle dignified resting stance with calm gaze"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "walking",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Graceful ninja side stride with lavender tunic sway"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "running",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "High-speed ninja sprint"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "gentle step dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Rapid forward ninja dash"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "sitting",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 11, 26, 30),
                    frameDelayMs = 350L,
                    description = "Seated seiza with graceful teacup glances"
                ),
                CompanionPreviewAction(
                    key = "twin_lion_fists",
                    displayName = "twin lion fists",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(16, 27, 28, 17, 29),
                    frameDelayMs = 180L,
                    description = "Jūho Sōshiken: Twin Lion Fists roaring chakra strike!"
                ),
                CompanionPreviewAction(
                    key = "byakugan",
                    displayName = "byakugan insight",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1, 22, 16, 22),
                    frameDelayMs = 200L,
                    description = "Byakugan all-seeing ocular perception & chakra focus"
                ),
                CompanionPreviewAction(
                    key = "gentle_step",
                    displayName = "gentle step 64 palms",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(22, 27, 28, 22),
                    frameDelayMs = 160L,
                    description = "Eight Trigrams Sixty-Four Palms strike sequence"
                ),
                CompanionPreviewAction(
                    key = "tea_sip",
                    displayName = "green tea ceremony",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 15, 30, 15),
                    frameDelayMs = 280L,
                    description = "Serene green tea ceremony sip with closed eyes"
                ),
                CompanionPreviewAction(
                    key = "balloon",
                    displayName = "air float",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4),
                    frameDelayMs = 350L,
                    description = "In-air aerial chakra floating descent (actions.xml: Falling)"
                ),
                CompanionPreviewAction(
                    key = "air_float",
                    displayName = "chakra levitation",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4),
                    frameDelayMs = 350L,
                    description = "Aerial chakra levitation float"
                ),
                CompanionPreviewAction(
                    key = "star_eyes",
                    displayName = "chakra focus",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 140L,
                    description = "Focused chakra sparkle celebration"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "cheering",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(5, 6),
                    frameDelayMs = 150L,
                    description = "Joyful arms raise and gentle clapping celebration"
                ),
                CompanionPreviewAction(
                    key = "blush",
                    displayName = "shy blush",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(31, 32, 33, 32),
                    frameDelayMs = 200L,
                    description = "Blushing cheeks with shy tapping pointer fingers"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "fall descent",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 18, 19, 18),
                    frameDelayMs = 220L,
                    description = "Aerial chakra floating descent into cushioned slide landing"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "landing cushion",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 180L,
                    description = "Soft cushioned ninja impact recovery"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Suspended in mid-air with gentle flutter"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "crawling",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = -90f,
                    frameDelayMs = 180L,
                    description = "Floor crawl on all fours"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "wall climbing",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Ascending vertical wall surface"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "ceiling walk",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Inverted ceiling traversal"
                ),
                CompanionPreviewAction(
                    key = "peek",
                    displayName = "wall peeking",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(34, 35, 36, 35),
                    frameDelayMs = 250L,
                    description = "Peeking from behind screen border"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "sleeping",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 450L,
                    description = "Peaceful floor slumber with gentle breathing"
                )
            )

            "law_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Surgeon of Death composed resting stance"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "samurai stride",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Methodical pirate captain stride"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "sprint",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 110L,
                    description = "High-speed tactical advance"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "tactical dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 70L,
                    description = "Hypersonic evasion stride"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "sitting",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(13, 14, 15, 16),
                    frameDelayMs = 320L,
                    description = "Cross-legged seated rest with nodachi"
                ),
                CompanionPreviewAction(
                    key = "room_shambles",
                    displayName = "room / shambles",
                    avatarState = AvatarState.SITTING,
                    customActionFrames = (0..9).map { "actions/room_shambles/frame_$it.png" },
                    frameIndices = listOf(31, 32, 33, 34, 35),
                    frameDelayMs = 95L,
                    description = "Kikoku spatial slice and Room sphere expansion"
                ),
                CompanionPreviewAction(
                    key = "tact",
                    displayName = "tact levitation",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(32, 30),
                    frameDelayMs = 200L,
                    description = "Tact telekinetic spatial levitation"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "slumber",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(18, 19, 20),
                    frameDelayMs = 400L,
                    description = "Subtle slumber with floating Zzz dream bubbles"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "victory smirk",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(27, 28, 29),
                    frameDelayMs = 160L,
                    description = "Subtle captain nod and triumphant sword salute"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling nodachi",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Mid-air suspension with Kikoku drawn"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "airborne fall",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(30, 30, 18, 19),
                    frameDelayMs = 180L,
                    description = "Mid-air descent with cushioned landing"
                ),
                CompanionPreviewAction(
                    key = "balloon",
                    displayName = "tact float",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(30),
                    frameDelayMs = 350L,
                    description = "Buoyant airborne levitation"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "wall ascend",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(21, 22, 23),
                    frameDelayMs = 180L,
                    description = "Ascending vertical wall surface"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "stealth crawl",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(21, 22, 23),
                    rotationDegrees = -90f,
                    frameDelayMs = 180L,
                    description = "Low-profile floor crawl"
                )
            )

            "nezuko_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Gentle kimono stance with bamboo muzzle"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "kimono stride",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Cute hurried steps in zōri sandals"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "flutter sprint",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 110L,
                    description = "Iconic arms-flailing anime sprint"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "hypersonic dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 70L,
                    description = "High-speed demonic dash"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "tatami sit",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(12, 13, 14, 15),
                    frameDelayMs = 320L,
                    description = "Seated comfortably on tatami mat"
                ),
                CompanionPreviewAction(
                    key = "exploding_blood",
                    displayName = "exploding blood",
                    avatarState = AvatarState.SITTING,
                    customActionFrames = (0..11).map { "actions/exploding_blood/frame_$it.png" },
                    frameIndices = listOf(31, 32, 33, 34, 35),
                    frameDelayMs = 85L,
                    description = "Blazing magenta Blood Demon Art pyrokinesis"
                ),
                CompanionPreviewAction(
                    key = "demon_claw",
                    displayName = "demon claw strike",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(31, 32, 34),
                    frameDelayMs = 160L,
                    description = "Demonic slash with razor-sharp claws"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "box slumber",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(16, 17),
                    frameDelayMs = 450L,
                    description = "Peaceful curled-up nap with floating Zzz bubbles"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "happy jump",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(24, 25, 26),
                    frameDelayMs = 150L,
                    description = "Excited bouncing celebration with sparkling eyes"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling cute",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(7, 8, 9, 10),
                    frameDelayMs = 160L,
                    description = "Suspended mid-air with swinging feet"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "cushioned tumble",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(30, 30, 16, 17),
                    frameDelayMs = 180L,
                    description = "Soft cushioned landing tumble"
                ),
                CompanionPreviewAction(
                    key = "balloon",
                    displayName = "gentle float",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(30),
                    frameDelayMs = 350L,
                    description = "Airborne buoyant floating descent"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "wall scramble",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(18, 19, 20),
                    frameDelayMs = 180L,
                    description = "Ascending vertical boundary wall"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "stealth scramble",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(18, 19, 20),
                    rotationDegrees = -90f,
                    frameDelayMs = 180L,
                    description = "Low-profile crawl through tight spaces"
                )
            )

            "mel_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 240L,
                    description = "Councilor regal composed posture"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "gown stride",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Elegant flowing gown stride"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "sprint",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Dynamic high-velocity sprint"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "hypersonic dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 70L,
                    description = "Golden speed trail dash"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "council deliberation",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11),
                    frameDelayMs = 280L,
                    description = "Seated council review"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "slumber",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(20),
                    frameDelayMs = 300L,
                    description = "Peaceful slumber with golden Zzz"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "triumphant cheer",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(4),
                    frameDelayMs = 95L,
                    description = "Triumphant victory celebration"
                ),
                CompanionPreviewAction(
                    key = "special",
                    displayName = "Golden Aegis",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(35),
                    frameDelayMs = 110L,
                    description = "Radiant Solari runic shield"
                )
            )

            "caitlyn_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 240L,
                    description = "Tactical readiness holding rifle"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "patrol",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Methodical patrol stride"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "tactical sprint",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "High-speed tactical advance"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "combat slide",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 70L,
                    description = "Combat slide with cyan speed trails"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "enforcer rest",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11),
                    frameDelayMs = 280L,
                    description = "Seated resting stance"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "slumber",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(20),
                    frameDelayMs = 300L,
                    description = "Restful sleep with cyan Zzz"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "rifle salute",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(4),
                    frameDelayMs = 95L,
                    description = "Victorious rifle salute"
                ),
                CompanionPreviewAction(
                    key = "special",
                    displayName = "Hextech Snipe",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(35),
                    frameDelayMs = 110L,
                    description = "Long-range precision beam blast"
                )
            )

            "jinx_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "playful smirk",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 80L,
                    description = "Rhythmic breathing, braid sway, and glowing pink eyes"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "chaotic swagger",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 70L,
                    description = "True IK stride with planted feet and out-of-phase braid swing"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "manic sprint",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 50L,
                    description = "Forward lean sprint with trailing braids and Fishbones bounce"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "rocket surf",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 40L,
                    description = "Rocket burst surf with cyan/magenta speed contrails"
                ),
                CompanionPreviewAction(
                    key = "jump",
                    displayName = "zap leap",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(4),
                    frameDelayMs = 60L,
                    description = "Upward vertical leap with airborne trailing braids"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "airborne flail",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4),
                    frameDelayMs = 70L,
                    description = "Flailing airborne descent with wind drag"
                ),
                CompanionPreviewAction(
                    key = "balloon",
                    displayName = "chaos float",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 80L,
                    description = "Sinusoidal floating descent"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "impact recovery",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 60L,
                    description = "Floor impact squash and elastic recovery"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "floor rest",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11),
                    frameDelayMs = 100L,
                    description = "Cross-legged floor seating resting beside Fishbones"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "manic snooze",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(20),
                    frameDelayMs = 100L,
                    description = "Curled slumber cuddling Fishbones with pink Zzz bubbles"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "stealth prowl",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Low floor crawl on all fours with trailing braids"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "manic scramble",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(12, 13, 14, 13),
                    frameDelayMs = 80L,
                    description = "Agile vertical wall scramble"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "rocket salute",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(42, 43, 44, 45),
                    frameDelayMs = 70L,
                    description = "Celebratory jump pumping Fishbones with manic laugh"
                ),
                CompanionPreviewAction(
                    key = "special",
                    displayName = "Super Mega Death Rocket!",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(35),
                    frameDelayMs = 70L,
                    description = "Signature ultimate rocket launch with shark mouth muzzle blast"
                )
            )

            "vi_shimeji" -> listOf(

                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 240L,
                    description = "Combat guard knuckle crack"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "heavy stride",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Heavy stride with swinging gauntlets"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "brawler run",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Heavy brawler charge"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "vault dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 70L,
                    description = "Rush forward with Atlas pistons"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "brawler rest",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11),
                    frameDelayMs = 280L,
                    description = "Resting gauntlets cross-legged"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "slumber",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(20),
                    frameDelayMs = 300L,
                    description = "Head resting on gauntlet with Zzz"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "victory fist",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(4),
                    frameDelayMs = 95L,
                    description = "Triumphant fist pump"
                ),
                CompanionPreviewAction(
                    key = "special",
                    displayName = "Atlas Shockwave",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(35),
                    frameDelayMs = 110L,
                    description = "Massive charged kinetic mega punch"
                )
            )

            "orbi_pink_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "hovering",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 240L,
                    description = "Gentle floating hover with ear muffs"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "floating glide",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Smooth lateral floating glide"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "speed glide",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Fast propelled hover glide"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "warp dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 70L,
                    description = "High-velocity momentum dash"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "snow settle",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11),
                    frameDelayMs = 280L,
                    description = "Squash settle into snowy rest"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "hibernation",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(20),
                    frameDelayMs = 300L,
                    description = "Cozy sleep resting with eyes closed"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "joyous bounce",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(4),
                    frameDelayMs = 95L,
                    description = "Joyous celebratory bouncing flurry"
                ),
                CompanionPreviewAction(
                    key = "cry",
                    displayName = "tear drops",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(7),
                    frameDelayMs = 120L,
                    description = "Tearful emotional wobble"
                ),
                CompanionPreviewAction(
                    key = "hello",
                    displayName = "greeting wave",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(2),
                    frameDelayMs = 100L,
                    description = "Friendly waving hello greeting"
                ),
                CompanionPreviewAction(
                    key = "special",
                    displayName = "Snow Day Magic",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..15).map { "actions/snow_day_custom/frame_$it.png" },
                    frameIndices = listOf(35),
                    frameDelayMs = 110L,
                    description = "Whimsical winter flurry custom animation"
                )
            )

            "orbi_navy_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "hovering",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 240L,
                    description = "Quiet hovering with cosmic sheen"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "floating glide",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Subtle floating navigation"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "speed glide",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Fast cyber propulsion glide"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "warp dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 70L,
                    description = "Rapid vector thrust dash"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "ground settle",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11),
                    frameDelayMs = 280L,
                    description = "Gentle ground rest settle"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "power save",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(20),
                    frameDelayMs = 300L,
                    description = "Deep slumber low power mode"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "victory spin",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(4),
                    frameDelayMs = 95L,
                    description = "Dynamic spinning victory flourish"
                ),
                CompanionPreviewAction(
                    key = "cry",
                    displayName = "cyber tears",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(7),
                    frameDelayMs = 120L,
                    description = "Sorrowful blue tear drops"
                ),
                CompanionPreviewAction(
                    key = "hello",
                    displayName = "beacon hello",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(2),
                    frameDelayMs = 100L,
                    description = "Welcoming beacon greeting"
                ),
                CompanionPreviewAction(
                    key = "special",
                    displayName = "Snow Day Magic",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..15).map { "actions/snow_day_custom/frame_$it.png" },
                    frameIndices = listOf(35),
                    frameDelayMs = 110L,
                    description = "Midnight winter snow flurry custom show"
                )
            )

            "hot_ta_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "attentive focus",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 80L,
                    description = "Gentle breathing idle with studio eye glints"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "academic stride",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 70L,
                    description = "Confident zero-slip stance locomotion"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "lecture dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 50L,
                    description = "Fast rhythmic run with coat flutter"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "urgent sprint",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 40L,
                    description = "High-speed academic transit"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "desk study",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11),
                    frameDelayMs = 120L,
                    description = "Settled study pose with legs tucked"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "power nap",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(20),
                    frameDelayMs = 100L,
                    description = "Quiet resting slumber with floating zzz"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "standing ovation",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(4),
                    frameDelayMs = 60L,
                    description = "Enthusiastic encouragement cheer"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "graceful touchdown",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 60L,
                    description = "Kinematic floor compression and recovery"
                ),
                CompanionPreviewAction(
                    key = "special",
                    displayName = "Code Review",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(35),
                    frameDelayMs = 70L,
                    description = "Signature holographic code audit and approval"
                )
            )

            "ekko_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "temporal focus",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 120L,
                    description = "Calm breathing and inspecting Z-Drive"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "board stride",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 100L,
                    description = "Confident walk carrying hoverboard under arm"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "firelight sprint",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "High-energy forward sprint"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "hoverboard surf",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Rapid hoverboard banking and surfing glide"
                ),
                CompanionPreviewAction(
                    key = "jump",
                    displayName = "temporal leap",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(4),
                    frameDelayMs = 100L,
                    description = "High vertical launch and apex float"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "aerial dive",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 100L,
                    description = "Airborne descent in combat ready posture"
                ),
                CompanionPreviewAction(
                    key = "balloon",
                    displayName = "hover drift",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 100L,
                    description = "Smooth sinusoidal hovering on board"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "board impact",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 100L,
                    description = "Squash impact touchdown and recover"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "cross-legged rest",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11),
                    frameDelayMs = 120L,
                    description = "Peaceful cross-legged rest with bat"
                ),
                CompanionPreviewAction(
                    key = "sit_transition",
                    displayName = "sit descent",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11),
                    frameDelayMs = 100L,
                    description = "Dedicated smooth kinematic transition from standing down to floor"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "recharge snooze",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(20),
                    frameDelayMs = 120L,
                    description = "Curled slumber with glowing emerald Zzz"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "low hover crawl",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 100L,
                    description = "Low-profile hoverboard navigation"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "ladder ascent",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 100L,
                    description = "Rhythmic vertical ladder climb"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "bat salute",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(4),
                    frameDelayMs = 100L,
                    description = "Triumphant baseball bat raise with sparks"
                ),
                CompanionPreviewAction(
                    key = "special",
                    displayName = "Chronobreak Strike",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(35),
                    frameDelayMs = 100L,
                    description = "Signature Z-Drive rewind and explosive bat strike"
                )
            )

            "vesper_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "astral poise",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 90L,
                    description = "Gentle breathing stance holding Crescent-Moon Starlight Wand"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "starlight stride",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "Balanced two-step IK walk with distinct left/right astral boots"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "celestial sprint",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 60L,
                    description = "Dynamic forward sprint with swaying lavender-cyan bob"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "comet dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 50L,
                    description = "High-velocity starlight charge with cyan and gold speed streaks"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "stargazing rest",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 30, 31, 32, 33),
                    frameDelayMs = 140L,
                    description = "Seated rest humming with floating cyan musical notes"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "astral slumber",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 31),
                    frameDelayMs = 180L,
                    description = "Peaceful slumber with floating cyan and gold Zzz dream stars"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "feather descent",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 22),
                    frameDelayMs = 90L,
                    description = "Buoyant mid-air descent with billowing constellation dress"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "starlight touchdown",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 34, 35, 36, 37),
                    frameDelayMs = 80L,
                    description = "Kinematic squash impact and elastic bounce recovery"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "wall ascent",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(12, 13, 14, 13),
                    frameDelayMs = 100L,
                    description = "Rhythmic hand-over-hand vertical wall climb"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "floor prowl",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(20, 21),
                    frameDelayMs = 100L,
                    description = "Playful low-profile floor crawl"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "canopy traverse",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    frameDelayMs = 100L,
                    description = "Overhead ceiling cling and hand-over-hand traversal"
                ),
                CompanionPreviewAction(
                    key = "peek",
                    displayName = "corner peek",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(15, 16, 17, 16),
                    frameDelayMs = 120L,
                    description = "Curious corner peek and wave from screen border"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "starlight dangle",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(5, 6, 7, 8, 9, 10),
                    frameDelayMs = 90L,
                    description = "Surprised mid-air pendulum sway while held by cursor"
                ),
                CompanionPreviewAction(
                    key = "balloon",
                    displayName = "orb float",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4),
                    frameDelayMs = 110L,
                    description = "Floating gracefully beneath a glowing astral star-orb balloon"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "starlight cheer",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(42, 43, 44, 45, 46),
                    frameDelayMs = 80L,
                    description = "Joyful celebratory hop with sparkling starlight"
                ),
                CompanionPreviewAction(
                    key = "blush",
                    displayName = "bashful heart",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(47),
                    frameDelayMs = 120L,
                    description = "Rosy-cheeked shy sway with floating magenta heart"
                ),
                CompanionPreviewAction(
                    key = "star_eyes",
                    displayName = "dazzled star eyes",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(48),
                    frameDelayMs = 100L,
                    description = "Golden 4-pointed star pupils with constellation sparkles"
                ),
                CompanionPreviewAction(
                    key = "jump",
                    displayName = "astral leap",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(26, 27, 28, 29),
                    frameDelayMs = 80L,
                    description = "Crouch anticipation, high vertical launch, and cushioned landing"
                ),
                CompanionPreviewAction(
                    key = "special",
                    displayName = "Astral Nova",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..23).map { "actions/astral_nova/frame_$it.png" },
                    frameIndices = listOf(38, 39, 40, 41),
                    frameDelayMs = 70L,
                    description = "Signature Crescent-Moon Wand spell invoking an orbiting constellation nova"
                )
            )

            "ignis_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "solar poise",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Confident standing grin with flickering flame hair and warm ember aura"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "ember stride",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 105L,
                    description = "Balanced two-step bipedal stride with alternating volcanic boots"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "flame sprint",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "High-speed forward sprint with streaming crimson-gold hair flames"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "blaze dash",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 75L,
                    description = "Rapid flame burst dash with blazing solar-ember contrails"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "hearth rest",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 30, 31, 32),
                    frameDelayMs = 300L,
                    description = "Relaxed cross-legged seated rest with gentle breathing"
                ),
                CompanionPreviewAction(
                    key = "meat",
                    displayName = "eating meat",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(34, 35, 36, 37),
                    frameDelayMs = 180L,
                    description = "Chomping a giant bone-in roast meat with fiery gusto"
                ),
                CompanionPreviewAction(
                    key = "meat_feast",
                    displayName = "meat feast",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(34, 35, 36, 37),
                    frameDelayMs = 160L,
                    description = "Full banquet meat feast with golden ember sparkles"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "ember slumber",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(33, 30),
                    frameDelayMs = 270L,
                    description = "Curled-up cozy nap with rising warm amber-gold Zzz particles"
                ),
                CompanionPreviewAction(
                    key = "jump",
                    displayName = "solar leap",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(26, 27, 28, 29),
                    frameDelayMs = 80L,
                    description = "Crouch anticipation, high vertical launch, and cushioned landing"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "ember descent",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 22, 18, 19),
                    frameDelayMs = 85L,
                    description = "Mid-air wind-buffeted freefall into elastic touchdown"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "ember touchdown",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 100L,
                    description = "Ground impact squash and elastic rebound recovery"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "wall ascent",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = 0f,
                    frameDelayMs = 110L,
                    description = "Rhythmic hand-over-hand vertical wall climb"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "floor prowl",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(20, 21),
                    rotationDegrees = 0f,
                    frameDelayMs = 115L,
                    description = "Low hands-and-knees floor crawl"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "ceiling traverse",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Overhead ceiling cling and hand-over-hand sway"
                ),
                CompanionPreviewAction(
                    key = "peek",
                    displayName = "corner peek",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(15, 16, 17, 16),
                    frameDelayMs = 180L,
                    description = "Curious corner lean-in and peek from screen border"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "ember dangle",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(5, 6, 7, 8, 9, 10),
                    frameDelayMs = 110L,
                    description = "Pendulum swing about the grab point while held by cursor"
                ),
                CompanionPreviewAction(
                    key = "balloon",
                    displayName = "balloon float",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4),
                    frameDelayMs = 150L,
                    description = "Puffed-up round belly zero-gravity floating descent"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "blazing cheer",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(42, 43, 44, 45, 46),
                    frameDelayMs = 110L,
                    description = "Joyful laughing celebration with raised fists"
                ),
                CompanionPreviewAction(
                    key = "blush",
                    displayName = "bashful glow",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(47),
                    frameDelayMs = 160L,
                    description = "Rosy-cheeked bashful fidget with warm ember glow"
                ),
                CompanionPreviewAction(
                    key = "star_eyes",
                    displayName = "dazzled star eyes",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(48),
                    frameDelayMs = 120L,
                    description = "Golden 4-pointed star pupils with solar sparkles"
                ),
                CompanionPreviewAction(
                    key = "special",
                    displayName = "Solar Flare",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..9).map { "actions/solar_flare/frame_$it.png" },
                    frameIndices = listOf(38, 39, 40, 41),
                    frameDelayMs = 90L,
                    description = "Signature fireball-punch unleashing a blazing crimson-gold solar corona"
                )
            )

            "draco_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "aristocratic poise",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = (0..7).map { "actions/idle/frame_$it.png" },
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Confident Slytherin heiress smirk with platinum-silver hair and emerald-silver aura"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "slytherin stride",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 105L,
                    description = "Poised two-step bipedal stride with swaying Hogwarts robe"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "corridor sprint",
                    avatarState = AvatarState.WALKING,
                    customActionFrames = (0..7).map { "actions/run/frame_$it.png" },
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "High-speed forward sprint with streaming platinum hair and ribbon"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "silver-emerald dash",
                    avatarState = AvatarState.WALKING,
                    customActionFrames = (0..5).map { "actions/dash/frame_$it.png" },
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 75L,
                    description = "Rapid arcane dash burst with shimmering Slytherin silver-emerald contrails"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "common room rest",
                    avatarState = AvatarState.SITTING,
                    customActionFrames = (0..5).map { "actions/sit/frame_$it.png" },
                    frameIndices = listOf(11, 30, 31, 32),
                    frameDelayMs = 300L,
                    description = "Composed cross-legged seated rest with subtle breathing"
                ),
                CompanionPreviewAction(
                    key = "meat",
                    displayName = "eating meat",
                    avatarState = AvatarState.SITTING,
                    customActionFrames = (0..5).map { "actions/meat/frame_$it.png" },
                    frameIndices = listOf(34, 35, 36, 37),
                    frameDelayMs = 180L,
                    description = "Happily chomping a Hogwarts Great Hall roast meat on bone"
                ),
                CompanionPreviewAction(
                    key = "meat_feast",
                    displayName = "meat feast",
                    avatarState = AvatarState.SITTING,
                    customActionFrames = (0..5).map { "actions/meat_feast/frame_$it.png" },
                    frameIndices = listOf(34, 35, 36, 37),
                    frameDelayMs = 160L,
                    description = "Full Great Hall banquet feast with silver-emerald sparkles"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "dungeon slumber",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = (0..5).map { "actions/sleep/frame_$it.png" },
                    frameIndices = listOf(33),
                    frameDelayMs = 270L,
                    description = "Curled-up peaceful nap with rising silver-emerald Zzz particles"
                ),
                CompanionPreviewAction(
                    key = "jump",
                    displayName = "seeker leap",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..7).map { "actions/jump/frame_$it.png" },
                    frameIndices = listOf(26, 27, 28, 29),
                    frameDelayMs = 80L,
                    description = "Crouch anticipation, high vertical launch, and cushioned landing"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "cloak descent",
                    avatarState = AvatarState.FALLING,
                    customActionFrames = (0..5).map { "actions/fall/frame_$it.png" },
                    frameIndices = listOf(4, 22, 18, 19),
                    frameDelayMs = 85L,
                    description = "Mid-air wind-buffeted freefall with billowing wizard robe"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "graceful touchdown",
                    avatarState = AvatarState.FALLING,
                    customActionFrames = (0..5).map { "actions/landing/frame_$it.png" },
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 100L,
                    description = "Ground impact squash and elastic rebound recovery"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "wall ascent",
                    avatarState = AvatarState.CLIMBING_WALL,
                    customActionFrames = (0..5).map { "actions/climb/frame_$it.png" },
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = 0f,
                    frameDelayMs = 110L,
                    description = "Rhythmic hand-over-hand vertical wall climb"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "floor prowl",
                    avatarState = AvatarState.WALKING,
                    customActionFrames = (0..5).map { "actions/crawl/frame_$it.png" },
                    frameIndices = listOf(20, 21),
                    rotationDegrees = 0f,
                    frameDelayMs = 115L,
                    description = "Low hands-and-knees floor crawl"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "ceiling traverse",
                    avatarState = AvatarState.CEILING_WALK,
                    customActionFrames = (0..5).map { "actions/ceiling/frame_$it.png" },
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Overhead ceiling cling and hand-over-hand sway"
                ),
                CompanionPreviewAction(
                    key = "peek",
                    displayName = "corner peek",
                    avatarState = AvatarState.CLIMBING_WALL,
                    customActionFrames = (0..5).map { "actions/peek/frame_$it.png" },
                    frameIndices = listOf(15, 16, 17, 16),
                    frameDelayMs = 180L,
                    description = "Curious corner lean-in and peek from screen border"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "heiress dangle",
                    avatarState = AvatarState.DRAGGED,
                    customActionFrames = (0..5).map { "actions/dragged/frame_$it.png" },
                    frameIndices = listOf(5, 6, 7, 8, 9, 10),
                    frameDelayMs = 110L,
                    description = "Pendulum swing about the grab point while held by cursor"
                ),
                CompanionPreviewAction(
                    key = "balloon",
                    displayName = "balloon float",
                    avatarState = AvatarState.FALLING,
                    customActionFrames = (0..7).map { "actions/balloon/frame_$it.png" },
                    frameIndices = listOf(4),
                    frameDelayMs = 150L,
                    description = "Puffed-up round belly zero-gravity floating descent"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "slytherin triumph",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..5).map { "actions/cheer/frame_$it.png" },
                    frameIndices = listOf(42, 43, 44, 45, 46),
                    frameDelayMs = 110L,
                    description = "Joyful laughing celebration with raised fists"
                ),
                CompanionPreviewAction(
                    key = "blush",
                    displayName = "flustered blush",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..5).map { "actions/blush/frame_$it.png" },
                    frameIndices = listOf(47),
                    frameDelayMs = 160L,
                    description = "Rosy-cheeked bashful fidget when caught off guard"
                ),
                CompanionPreviewAction(
                    key = "star_eyes",
                    displayName = "dazzled star eyes",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..5).map { "actions/star_eyes/frame_$it.png" },
                    frameIndices = listOf(48),
                    frameDelayMs = 120L,
                    description = "Sparkling excited gaze with silver-emerald stars"
                ),
                CompanionPreviewAction(
                    key = "special",
                    displayName = "Serpensortia",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..9).map { "actions/serpensortia/frame_$it.png" },
                    frameIndices = listOf(38, 39, 40, 41),
                    frameDelayMs = 90L,
                    description = "Signature hawthorn wand spell unleashing a silver-emerald & amethyst arcane burst"
                ),
                // --- Draco Character-Fitting Solo Actions (6) ---
                CompanionPreviewAction(
                    key = "pout_sneer",
                    displayName = "haughty pout",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = (0..5).map { "actions/pout_sneer/frame_$it.png" },
                    frameIndices = listOf(47),
                    frameDelayMs = 180L,
                    description = "Aristocratic haughty pout ('My Father Will Hear About This!') with crossed arms"
                ),
                CompanionPreviewAction(
                    key = "potions_brew",
                    displayName = "potions cauldron",
                    avatarState = AvatarState.SITTING,
                    customActionFrames = (0..5).map { "actions/potions_brew/frame_$it.png" },
                    frameIndices = listOf(11, 30, 31, 32),
                    frameDelayMs = 155L,
                    description = "Brewing glowing purple-magenta Amortentia in a pewter dungeon cauldron"
                ),
                CompanionPreviewAction(
                    key = "broom_flight",
                    displayName = "Nimbus 2001 flight",
                    avatarState = AvatarState.WALKING,
                    customActionFrames = (0..5).map { "actions/broom_flight/frame_$it.png" },
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 95L,
                    description = "Soaring on her sleek black-and-silver Nimbus 2001 Slytherin Seeker racing broomstick"
                ),
                CompanionPreviewAction(
                    key = "origami_crane",
                    displayName = "enchanted crane",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = (0..5).map { "actions/origami_crane/frame_$it.png" },
                    frameIndices = listOf(1),
                    frameDelayMs = 150L,
                    description = "Sending an enchanted glowing silver origami paper crane fluttering into flight"
                ),
                CompanionPreviewAction(
                    key = "green_apple",
                    displayName = "green apple toss",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = (0..5).map { "actions/green_apple/frame_$it.png" },
                    frameIndices = listOf(1),
                    frameDelayMs = 155L,
                    description = "Playfully tossing and catching her signature crisp green apple"
                ),
                CompanionPreviewAction(
                    key = "malfoy_badge",
                    displayName = "Potter badge",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..5).map { "actions/malfoy_badge/frame_$it.png" },
                    frameIndices = listOf(47, 48),
                    frameDelayMs = 165L,
                    description = "Holding her glowing Slytherin rosette badge ('Potter Stinks' / '♥ Potter ♥') while blushing"
                ),
                // --- Progressive Draco & Harry Relationship-Stage Couple Actions (8) ---
                CompanionPreviewAction(
                    key = "couple_bump",
                    displayName = "Stage 1: corridor bump",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..5).map { "actions/couple_bump/frame_$it.png" },
                    frameIndices = listOf(47),
                    frameDelayMs = 135L,
                    description = "Relationship Stage 1: Accidental Hogwarts corridor collision with blushing dizzy recoil"
                ),
                CompanionPreviewAction(
                    key = "couple_flirt",
                    displayName = "Stage 2: playful flirt",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..5).map { "actions/couple_flirt/frame_$it.png" },
                    frameIndices = listOf(47, 48),
                    frameDelayMs = 160L,
                    description = "Relationship Stage 2: Playful winking, teasing, and giggling with floating hearts"
                ),
                CompanionPreviewAction(
                    key = "couple_scarf",
                    displayName = "Stage 3: sharing scarf",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = (0..5).map { "actions/couple_scarf/frame_$it.png" },
                    frameIndices = listOf(47),
                    frameDelayMs = 170L,
                    description = "Relationship Stage 3: Harry wrapping his warm Gryffindor scarf around Draco in the snow"
                ),
                CompanionPreviewAction(
                    key = "couple_ask_ball",
                    displayName = "Stage 4: Yule Ball invite",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..5).map { "actions/couple_ask_ball/frame_$it.png" },
                    frameIndices = listOf(47, 48),
                    frameDelayMs = 190L,
                    description = "Relationship Stage 4: Harry kneeling with a crimson rose to ask Draco to the Yule Ball"
                ),
                CompanionPreviewAction(
                    key = "couple_dance",
                    displayName = "Stage 5: Yule Ball waltz",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..7).map { "actions/couple_dance/frame_$it.png" },
                    frameIndices = listOf(42, 43, 44, 45),
                    frameDelayMs = 135L,
                    description = "Relationship Stage 5: Waltzing, swirling gown, and dipping together at the Yule Ball"
                ),
                CompanionPreviewAction(
                    key = "couple_sit_together",
                    displayName = "Stage 6: sitting together",
                    avatarState = AvatarState.SITTING,
                    customActionFrames = (0..5).map { "actions/couple_sit_together/frame_$it.png" },
                    frameIndices = listOf(11, 30, 31, 32),
                    frameDelayMs = 210L,
                    description = "Relationship Stage 6: Sitting cross-legged side-by-side laughing together"
                ),
                CompanionPreviewAction(
                    key = "couple_cuddle",
                    displayName = "Stage 7: cozy cuddle",
                    avatarState = AvatarState.SITTING,
                    customActionFrames = (0..5).map { "actions/couple_cuddle/frame_$it.png" },
                    frameIndices = listOf(11, 30, 31, 32),
                    frameDelayMs = 230L,
                    description = "Relationship Stage 7: Cuddling closely on a bench with Draco resting her head on Harry's shoulder"
                ),
                CompanionPreviewAction(
                    key = "couple_kiss",
                    displayName = "Stage 8: sweet kiss",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..5).map { "actions/couple_kiss/frame_$it.png" },
                    frameIndices = listOf(47, 48),
                    frameDelayMs = 210L,
                    description = "Relationship Stage 8: Holding hands and leaning in for a sweet chibi kiss with blooming hearts"
                )
            )

            "harry_shimeji" -> listOf(
                CompanionPreviewAction(
                    key = "idle",
                    displayName = "seeker poise",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = (0..7).map { "actions/idle/frame_$it.png" },
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Warm cheerful smile with round glasses, lightning scar, and Gryffindor scarf"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "hogwarts stride",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 105L,
                    description = "Balanced two-step bipedal stride with swaying Gryffindor scarf"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "gryffindor sprint",
                    avatarState = AvatarState.WALKING,
                    customActionFrames = (0..7).map { "actions/run/frame_$it.png" },
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 80L,
                    description = "High-speed forward sprint with billowing wizard robe"
                ),
                CompanionPreviewAction(
                    key = "dash",
                    displayName = "firebolt dash",
                    avatarState = AvatarState.WALKING,
                    customActionFrames = (0..5).map { "actions/dash/frame_$it.png" },
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 75L,
                    description = "Rapid magic dash burst with blazing scarlet-gold contrails"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "common room rest",
                    avatarState = AvatarState.SITTING,
                    customActionFrames = (0..5).map { "actions/sit/frame_$it.png" },
                    frameIndices = listOf(11, 30, 31, 32),
                    frameDelayMs = 300L,
                    description = "Relaxed cross-legged seated rest by the Gryffindor hearth"
                ),
                CompanionPreviewAction(
                    key = "meat",
                    displayName = "eating meat",
                    avatarState = AvatarState.SITTING,
                    customActionFrames = (0..5).map { "actions/meat/frame_$it.png" },
                    frameIndices = listOf(34, 35, 36, 37),
                    frameDelayMs = 180L,
                    description = "Chomping a giant Great Hall bone-in roast meat with gusto"
                ),
                CompanionPreviewAction(
                    key = "meat_feast",
                    displayName = "meat feast",
                    avatarState = AvatarState.SITTING,
                    customActionFrames = (0..5).map { "actions/meat_feast/frame_$it.png" },
                    frameIndices = listOf(34, 35, 36, 37),
                    frameDelayMs = 160L,
                    description = "Full Great Hall banquet feast with Golden Snitch sparkles"
                ),
                CompanionPreviewAction(
                    key = "sleep",
                    displayName = "tower slumber",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = (0..5).map { "actions/sleep/frame_$it.png" },
                    frameIndices = listOf(33),
                    frameDelayMs = 270L,
                    description = "Curled-up cozy nap with rising scarlet-gold Zzz particles"
                ),
                CompanionPreviewAction(
                    key = "jump",
                    displayName = "quidditch leap",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..7).map { "actions/jump/frame_$it.png" },
                    frameIndices = listOf(26, 27, 28, 29),
                    frameDelayMs = 80L,
                    description = "Crouch anticipation, high vertical launch, and cushioned landing"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "robe descent",
                    avatarState = AvatarState.FALLING,
                    customActionFrames = (0..5).map { "actions/fall/frame_$it.png" },
                    frameIndices = listOf(4, 22, 18, 19),
                    frameDelayMs = 85L,
                    description = "Mid-air wind-buffeted freefall with holly wand in hand"
                ),
                CompanionPreviewAction(
                    key = "landing",
                    displayName = "seeker touchdown",
                    avatarState = AvatarState.FALLING,
                    customActionFrames = (0..5).map { "actions/landing/frame_$it.png" },
                    frameIndices = listOf(18, 19, 18),
                    frameDelayMs = 100L,
                    description = "Ground impact squash and elastic rebound recovery"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "wall ascent",
                    avatarState = AvatarState.CLIMBING_WALL,
                    customActionFrames = (0..5).map { "actions/climb/frame_$it.png" },
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = 0f,
                    frameDelayMs = 110L,
                    description = "Rhythmic hand-over-hand vertical wall climb"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "marauder prowl",
                    avatarState = AvatarState.WALKING,
                    customActionFrames = (0..5).map { "actions/crawl/frame_$it.png" },
                    frameIndices = listOf(20, 21),
                    rotationDegrees = 0f,
                    frameDelayMs = 115L,
                    description = "Low hands-and-knees floor crawl"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "ceiling traverse",
                    avatarState = AvatarState.CEILING_WALK,
                    customActionFrames = (0..5).map { "actions/ceiling/frame_$it.png" },
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 180L,
                    description = "Overhead ceiling cling and hand-over-hand sway"
                ),
                CompanionPreviewAction(
                    key = "peek",
                    displayName = "corner peek",
                    avatarState = AvatarState.CLIMBING_WALL,
                    customActionFrames = (0..5).map { "actions/peek/frame_$it.png" },
                    frameIndices = listOf(15, 16, 17, 16),
                    frameDelayMs = 180L,
                    description = "Curious corner lean-in and peek from screen border"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "wizard dangle",
                    avatarState = AvatarState.DRAGGED,
                    customActionFrames = (0..5).map { "actions/dragged/frame_$it.png" },
                    frameIndices = listOf(5, 6, 7, 8, 9, 10),
                    frameDelayMs = 110L,
                    description = "Pendulum swing about the grab point while held by cursor"
                ),
                CompanionPreviewAction(
                    key = "balloon",
                    displayName = "balloon float",
                    avatarState = AvatarState.FALLING,
                    customActionFrames = (0..7).map { "actions/balloon/frame_$it.png" },
                    frameIndices = listOf(4),
                    frameDelayMs = 150L,
                    description = "Puffed-up round belly zero-gravity floating descent"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "house cup cheer",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..5).map { "actions/cheer/frame_$it.png" },
                    frameIndices = listOf(42, 43, 44, 45, 46),
                    frameDelayMs = 110L,
                    description = "Joyful laughing celebration with raised fists"
                ),
                CompanionPreviewAction(
                    key = "blush",
                    displayName = "shy grin",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..5).map { "actions/blush/frame_$it.png" },
                    frameIndices = listOf(47),
                    frameDelayMs = 160L,
                    description = "Rosy-cheeked bashful fidget with warm smile"
                ),
                CompanionPreviewAction(
                    key = "star_eyes",
                    displayName = "dazzled star eyes",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..5).map { "actions/star_eyes/frame_$it.png" },
                    frameIndices = listOf(48),
                    frameDelayMs = 120L,
                    description = "Sparkling excited gaze with golden Gryffindor stars"
                ),
                CompanionPreviewAction(
                    key = "special",
                    displayName = "Expelliarmus",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..9).map { "actions/expelliarmus/frame_$it.png" },
                    frameIndices = listOf(38, 39, 40, 41),
                    frameDelayMs = 90L,
                    description = "Signature holly wand spell unleashing a blazing scarlet-gold Expelliarmus burst"
                ),
                // --- Harry Character-Fitting Solo Actions (6) ---
                CompanionPreviewAction(
                    key = "golden_snitch",
                    displayName = "Golden Snitch catch",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..5).map { "actions/golden_snitch/frame_$it.png" },
                    frameIndices = listOf(26, 27, 28, 29),
                    frameDelayMs = 120L,
                    description = "Leaping high and catching the fluttering winged Golden Snitch"
                ),
                CompanionPreviewAction(
                    key = "expecto_patronum",
                    displayName = "Expecto Patronum",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..5).map { "actions/expecto_patronum/frame_$it.png" },
                    frameIndices = listOf(38, 39, 40, 41),
                    frameDelayMs = 160L,
                    description = "Casting Expecto Patronum with a glowing silver-blue corporeal stag Patronus"
                ),
                CompanionPreviewAction(
                    key = "firebolt_flight",
                    displayName = "Firebolt flight",
                    avatarState = AvatarState.WALKING,
                    customActionFrames = (0..5).map { "actions/firebolt_flight/frame_$it.png" },
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 95L,
                    description = "Soaring on his sleek mahogany-and-gold Firebolt racing broomstick"
                ),
                CompanionPreviewAction(
                    key = "hedwig_post",
                    displayName = "Hedwig owl post",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = (0..5).map { "actions/hedwig_post/frame_$it.png" },
                    frameIndices = listOf(1),
                    frameDelayMs = 165L,
                    description = "Snowy white owl Hedwig perched on his arm delivering a Hogwarts letter"
                ),
                CompanionPreviewAction(
                    key = "marauders_map",
                    displayName = "Marauder's Map",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = (0..5).map { "actions/marauders_map/frame_$it.png" },
                    frameIndices = listOf(1),
                    frameDelayMs = 160L,
                    description = "Reading the parchment Marauder's Map by glowing Lumos wandlight ('Mischief Managed')"
                ),
                CompanionPreviewAction(
                    key = "treacle_tart",
                    displayName = "Butterbeer & tart",
                    avatarState = AvatarState.SITTING,
                    customActionFrames = (0..5).map { "actions/treacle_tart/frame_$it.png" },
                    frameIndices = listOf(34, 35, 36, 37),
                    frameDelayMs = 165L,
                    description = "Happily holding a frothy mug of Butterbeer and a slice of golden treacle tart"
                ),
                // --- Progressive Draco & Harry Relationship-Stage Couple Actions (8) ---
                CompanionPreviewAction(
                    key = "couple_bump",
                    displayName = "Stage 1: corridor bump",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..5).map { "actions/couple_bump/frame_$it.png" },
                    frameIndices = listOf(47),
                    frameDelayMs = 135L,
                    description = "Relationship Stage 1: Accidental Hogwarts corridor collision with blushing dizzy recoil"
                ),
                CompanionPreviewAction(
                    key = "couple_flirt",
                    displayName = "Stage 2: playful flirt",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..5).map { "actions/couple_flirt/frame_$it.png" },
                    frameIndices = listOf(47, 48),
                    frameDelayMs = 160L,
                    description = "Relationship Stage 2: Playful winking, teasing, and giggling with floating hearts"
                ),
                CompanionPreviewAction(
                    key = "couple_scarf",
                    displayName = "Stage 3: sharing scarf",
                    avatarState = AvatarState.IDLE,
                    customActionFrames = (0..5).map { "actions/couple_scarf/frame_$it.png" },
                    frameIndices = listOf(47),
                    frameDelayMs = 170L,
                    description = "Relationship Stage 3: Harry wrapping his warm Gryffindor scarf around Draco in the snow"
                ),
                CompanionPreviewAction(
                    key = "couple_ask_ball",
                    displayName = "Stage 4: Yule Ball invite",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..5).map { "actions/couple_ask_ball/frame_$it.png" },
                    frameIndices = listOf(47, 48),
                    frameDelayMs = 190L,
                    description = "Relationship Stage 4: Harry kneeling with a crimson rose to ask Draco to the Yule Ball"
                ),
                CompanionPreviewAction(
                    key = "couple_dance",
                    displayName = "Stage 5: Yule Ball waltz",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..7).map { "actions/couple_dance/frame_$it.png" },
                    frameIndices = listOf(42, 43, 44, 45),
                    frameDelayMs = 135L,
                    description = "Relationship Stage 5: Waltzing, swirling gown, and dipping together at the Yule Ball"
                ),
                CompanionPreviewAction(
                    key = "couple_sit_together",
                    displayName = "Stage 6: sitting together",
                    avatarState = AvatarState.SITTING,
                    customActionFrames = (0..5).map { "actions/couple_sit_together/frame_$it.png" },
                    frameIndices = listOf(11, 30, 31, 32),
                    frameDelayMs = 210L,
                    description = "Relationship Stage 6: Sitting cross-legged side-by-side laughing together"
                ),
                CompanionPreviewAction(
                    key = "couple_cuddle",
                    displayName = "Stage 7: cozy cuddle",
                    avatarState = AvatarState.SITTING,
                    customActionFrames = (0..5).map { "actions/couple_cuddle/frame_$it.png" },
                    frameIndices = listOf(11, 30, 31, 32),
                    frameDelayMs = 230L,
                    description = "Relationship Stage 7: Cuddling closely on a bench with Draco resting her head on Harry's shoulder"
                ),
                CompanionPreviewAction(
                    key = "couple_kiss",
                    displayName = "Stage 8: sweet kiss",
                    avatarState = AvatarState.CHEERING,
                    customActionFrames = (0..5).map { "actions/couple_kiss/frame_$it.png" },
                    frameIndices = listOf(47, 48),
                    frameDelayMs = 210L,
                    description = "Relationship Stage 8: Holding hands and leaning in for a sweet chibi kiss with blooming hearts"
                )
            )

            "kaori_shimeji" -> kaoriActions()
            "korra_shimeji" -> korraActions()
            "draco_24fps_shimeji" -> draco24FpsActions()
            "retro_knight", "knight_shimeji" -> knight24FpsActions()
            "antigravity_ta_24fps_shimeji", "antigravity_ta_24fps" -> antigravityTa24FpsActions()
            "luffy_24fps_shimeji", "luffy_24fps" -> luffy24FpsActions()
            "luffy_gear5_24fps_shimeji", "luffy_gear5_24fps", "gear5_luffy_24fps", "luffy_gear5" -> luffyGear524FpsActions()
            "rei_ayanami_24fps_shimeji", "rei_ayanami_24fps", "rei_ayanami", "rei" -> reiAyanami24FpsActions()
            "antigravity_witch_24fps_shimeji", "antigravity_witch_24fps", "antigravity_witch", "android_witch", "ag_witch" -> antigravityWitch24FpsActions()
            "raven_24fps_shimeji", "raven_24fps", "raven", "dc_raven", "rachel_roth" -> raven24FpsActions()
            "kallen_24fps_shimeji", "kallen_24fps", "kallen_kozuki", "kallen_stadtfeld", "kallen", "guren" -> kallen24FpsActions()
            "cc_24fps_shimeji", "cc_24fps", "c_c", "cc", "c.c." -> cc24FpsActions()
            "zero_lelouch_24fps_shimeji", "zero_lelouch_24fps", "zero_lelouch", "lelouch", "zero" -> zeroLelouch24FpsActions()
            "yor_forger_24fps_shimeji", "yor_forger_24fps", "yor_forger", "yor", "thorn_princess" -> yorForger24FpsActions()
            "lucy_24fps_shimeji", "lucy_24fps", "lucy", "lucyna", "edgerunner_lucy", "cyberpunk_lucy" -> lucy24FpsActions()
            "lucy_lounge_12fps_shimeji", "lucy_lounge_12fps", "lucy_12fps_shimeji", "lucy_12fps", "lucy_lounge" -> lucyLounge12FpsActions()
            "yoruichi_24fps_shimeji", "yoruichi_24fps", "yoruichi", "yoruichi_shihoin", "shihoin" -> yoruichi24FpsActions()
            "zero_two_plugsuit_12fps_shimeji", "zero_two_plugsuit_12fps", "zero_two_plugsuit", "zero_two_combat_suit", "zero_two_suit", "code_002", "002_plugsuit" -> zeroTwoPlugsuit12FpsActions()
            "ghostshell_shimeji", "ghostshell", "ghostshell_mech" -> ghostshell24FpsActions()
            "ghostshell_ghost_shimeji", "ghostshell_ghost", "ghost" -> ghostshellGhost24FpsActions()

            else -> listOf(

                CompanionPreviewAction(
                    key = "idle",
                    displayName = "resting",
                    avatarState = AvatarState.IDLE,
                    frameIndices = listOf(1),
                    frameDelayMs = 250L,
                    description = "Calm resting state"
                ),
                CompanionPreviewAction(
                    key = "walk",
                    displayName = "walking",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 180L,
                    description = "Standard walk cycle (1, 2, 1, 3)"
                ),
                CompanionPreviewAction(
                    key = "run",
                    displayName = "running",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(2, 3),
                    frameDelayMs = 120L,
                    description = "Brisk run cycle"
                ),
                CompanionPreviewAction(
                    key = "sit",
                    displayName = "sitting",
                    avatarState = AvatarState.SITTING,
                    frameIndices = listOf(11, 30, 31, 32, 33, 31),
                    frameDelayMs = 300L,
                    description = "Stationary seated pose"
                ),
                CompanionPreviewAction(
                    key = "crawl",
                    displayName = "crawling",
                    avatarState = AvatarState.WALKING,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = -90f,
                    frameDelayMs = 180L,
                    description = "Floor crawl on all fours"
                ),
                CompanionPreviewAction(
                    key = "dragged",
                    displayName = "dangling",
                    avatarState = AvatarState.DRAGGED,
                    frameIndices = listOf(5, 6, 7, 6),
                    frameDelayMs = 180L,
                    description = "Suspension physics state"
                ),
                CompanionPreviewAction(
                    key = "cheer",
                    displayName = "cheering",
                    avatarState = AvatarState.CHEERING,
                    frameIndices = listOf(42, 43, 44, 45),
                    frameDelayMs = 160L,
                    description = "Celebration flourish"
                ),
                CompanionPreviewAction(
                    key = "climb",
                    displayName = "wall climbing",
                    avatarState = AvatarState.CLIMBING_WALL,
                    frameIndices = listOf(12, 13, 14, 13),
                    rotationDegrees = 0f,
                    frameDelayMs = 200L,
                    description = "Ascending surface"
                ),
                CompanionPreviewAction(
                    key = "ceiling",
                    displayName = "ceiling walk",
                    avatarState = AvatarState.CEILING_WALK,
                    frameIndices = listOf(23, 24, 25, 24),
                    rotationDegrees = 0f,
                    frameDelayMs = 200L,
                    description = "Inverted ceiling traversal"
                ),
                CompanionPreviewAction(
                    key = "fall",
                    displayName = "falling",
                    avatarState = AvatarState.FALLING,
                    frameIndices = listOf(4, 4, 18, 19),
                    frameDelayMs = 180L,
                    description = "Free fall motion"
                )
            )
        }
    }

    private fun frames24(action: String): List<String> =
        (0..23).map { "actions/$action/frame_$it.png" }

    private fun frames12(action: String): List<String> =
        (0..11).map { "actions/$action/frame_$it.png" }

    private fun frames10(action: String): List<String> =
        (0..9).map { "actions/$action/frame_$it.png" }

    private fun frames8(action: String): List<String> =
        (0..7).map { "actions/$action/frame_$it.png" }

    private fun kaoriActions(): List<CompanionPreviewAction> = listOf(
        CompanionPreviewAction(
            key = "idle",
            displayName = "ember poise",
            avatarState = AvatarState.IDLE,
            customActionFrames = (0..7).map { "actions/idle/frame_$it.png" },
            frameIndices = listOf(1),
            frameDelayMs = 250L,
            description = "Calm confident streetwear stance with dusty-violet hair and golden-amber gaze"
        ),
        CompanionPreviewAction(
            key = "walk",
            displayName = "geta stride",
            avatarState = AvatarState.WALKING,
            frameIndices = listOf(2, 3),
            frameDelayMs = 105L,
            description = "Rhythmic wooden Geta sandal stride with Koi-embroidered joggers"
        ),
        CompanionPreviewAction(
            key = "run",
            displayName = "street sprint",
            avatarState = AvatarState.WALKING,
            customActionFrames = (0..7).map { "actions/run/frame_$it.png" },
            frameIndices = listOf(2, 3),
            frameDelayMs = 80L,
            description = "High-speed forward sprint with streaming violet-amber bob"
        ),
        CompanionPreviewAction(
            key = "dash",
            displayName = "koi flame dash",
            avatarState = AvatarState.WALKING,
            customActionFrames = (0..5).map { "actions/dash/frame_$it.png" },
            frameIndices = listOf(2, 3),
            frameDelayMs = 75L,
            description = "Rapid burst dash with blazing amber-violet Koi flame contrails"
        ),
        CompanionPreviewAction(
            key = "sit",
            displayName = "lantern rest",
            avatarState = AvatarState.SITTING,
            customActionFrames = (0..5).map { "actions/sit/frame_$it.png" },
            frameIndices = listOf(11, 30, 31, 32),
            frameDelayMs = 300L,
            description = "Relaxed cross-legged streetwear sit with calm breathing"
        ),
        CompanionPreviewAction(
            key = "meat",
            displayName = "eating meat",
            avatarState = AvatarState.SITTING,
            customActionFrames = (0..5).map { "actions/meat/frame_$it.png" },
            frameIndices = listOf(34, 35, 36, 37),
            frameDelayMs = 180L,
            description = "Happily chomping a sizzling street-market roast meat on bone"
        ),
        CompanionPreviewAction(
            key = "meat_feast",
            displayName = "meat feast",
            avatarState = AvatarState.SITTING,
            customActionFrames = (0..5).map { "actions/meat_feast/frame_$it.png" },
            frameIndices = listOf(34, 35, 36, 37),
            frameDelayMs = 160L,
            description = "Full festival night-market feast with amber-violet sparkles"
        ),
        CompanionPreviewAction(
            key = "sleep",
            displayName = "twilight nap",
            avatarState = AvatarState.IDLE,
            customActionFrames = (0..5).map { "actions/sleep/frame_$it.png" },
            frameIndices = listOf(33),
            frameDelayMs = 270L,
            description = "Curled-up peaceful nap with rising lavender-amber Zzz particles"
        ),
        CompanionPreviewAction(
            key = "jump",
            displayName = "rooftop leap",
            avatarState = AvatarState.CHEERING,
            customActionFrames = (0..7).map { "actions/jump/frame_$it.png" },
            frameIndices = listOf(26, 27, 28, 29),
            frameDelayMs = 80L,
            description = "Crouch anticipation, high vertical launch, and Geta landing"
        ),
        CompanionPreviewAction(
            key = "fall",
            displayName = "ember descent",
            avatarState = AvatarState.FALLING,
            customActionFrames = (0..5).map { "actions/fall/frame_$it.png" },
            frameIndices = listOf(4, 22, 18, 19),
            frameDelayMs = 85L,
            description = "Mid-air wind-buffeted freefall with billowing cargo joggers"
        ),
        CompanionPreviewAction(
            key = "landing",
            displayName = "geta touchdown",
            avatarState = AvatarState.FALLING,
            customActionFrames = (0..5).map { "actions/landing/frame_$it.png" },
            frameIndices = listOf(18, 19, 18),
            frameDelayMs = 100L,
            description = "Ground impact squash and elastic rebound recovery"
        ),
        CompanionPreviewAction(
            key = "climb",
            displayName = "wall ascent",
            avatarState = AvatarState.CLIMBING_WALL,
            customActionFrames = (0..5).map { "actions/climb/frame_$it.png" },
            frameIndices = listOf(12, 13, 14, 13),
            rotationDegrees = 0f,
            frameDelayMs = 110L,
            description = "Rhythmic hand-over-hand vertical wall climb"
        ),
        CompanionPreviewAction(
            key = "crawl",
            displayName = "floor prowl",
            avatarState = AvatarState.WALKING,
            customActionFrames = (0..5).map { "actions/crawl/frame_$it.png" },
            frameIndices = listOf(20, 21),
            rotationDegrees = 0f,
            frameDelayMs = 115L,
            description = "Low hands-and-knees floor crawl"
        ),
        CompanionPreviewAction(
            key = "ceiling",
            displayName = "ceiling traverse",
            avatarState = AvatarState.CEILING_WALK,
            customActionFrames = (0..5).map { "actions/ceiling/frame_$it.png" },
            frameIndices = listOf(23, 24, 25, 24),
            rotationDegrees = 0f,
            frameDelayMs = 180L,
            description = "Overhead ceiling cling and hand-over-hand sway"
        ),
        CompanionPreviewAction(
            key = "peek",
            displayName = "corner peek",
            avatarState = AvatarState.CLIMBING_WALL,
            customActionFrames = (0..5).map { "actions/peek/frame_$it.png" },
            frameIndices = listOf(15, 16, 17, 16),
            frameDelayMs = 180L,
            description = "Curious corner lean-in and peek from screen border"
        ),
        CompanionPreviewAction(
            key = "dragged",
            displayName = "ember dangle",
            avatarState = AvatarState.DRAGGED,
            customActionFrames = (0..5).map { "actions/dragged/frame_$it.png" },
            frameIndices = listOf(5, 6, 7, 8, 9, 10),
            frameDelayMs = 110L,
            description = "Pendulum swing about the grab point while held by cursor"
        ),
        CompanionPreviewAction(
            key = "balloon",
            displayName = "balloon float",
            avatarState = AvatarState.FALLING,
            customActionFrames = (0..7).map { "actions/balloon/frame_$it.png" },
            frameIndices = listOf(4),
            frameDelayMs = 150L,
            description = "Puffed-up round belly zero-gravity floating descent"
        ),
        CompanionPreviewAction(
            key = "cheer",
            displayName = "festival cheer",
            avatarState = AvatarState.CHEERING,
            customActionFrames = (0..5).map { "actions/cheer/frame_$it.png" },
            frameIndices = listOf(42, 43, 44, 45, 46),
            frameDelayMs = 110L,
            description = "Joyful laughing celebration with raised fists"
        ),
        CompanionPreviewAction(
            key = "blush",
            displayName = "amber blush",
            avatarState = AvatarState.CHEERING,
            customActionFrames = (0..5).map { "actions/blush/frame_$it.png" },
            frameIndices = listOf(47),
            frameDelayMs = 160L,
            description = "Rosy-cheeked bashful fidget with warm golden-amber eyes"
        ),
        CompanionPreviewAction(
            key = "star_eyes",
            displayName = "dazzled star eyes",
            avatarState = AvatarState.CHEERING,
            customActionFrames = (0..5).map { "actions/star_eyes/frame_$it.png" },
            frameIndices = listOf(48),
            frameDelayMs = 120L,
            description = "Sparkling excited gaze with golden-amber and violet stars"
        ),
        CompanionPreviewAction(
            key = "special",
            displayName = "Koi Blaze",
            avatarState = AvatarState.CHEERING,
            customActionFrames = (0..9).map { "actions/koi_blaze/frame_$it.png" },
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 90L,
            description = "Signature Ember Koi mystic flame eruption with swirling orange-gold and violet spirit aura"
        ),
        CompanionPreviewAction(
            key = "koi_spirit_summon",
            displayName = "Guardian Koi summon",
            avatarState = AvatarState.CHEERING,
            customActionFrames = (0..5).map { "actions/koi_spirit_summon/frame_$it.png" },
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 145L,
            description = "Summoning a glowing orange-and-white spectral guardian Koi fish swimming in an ember arc"
        ),
        CompanionPreviewAction(
            key = "paper_lantern",
            displayName = "Chōchin lantern glow",
            avatarState = AvatarState.IDLE,
            customActionFrames = (0..5).map { "actions/paper_lantern/frame_$it.png" },
            frameIndices = listOf(1),
            frameDelayMs = 165L,
            description = "Holding up a warm glowing Koi-crested Japanese festival paper lantern with floating fireflies"
        ),
        CompanionPreviewAction(
            key = "kitsune_mask",
            displayName = "Kitsune mask wink",
            avatarState = AvatarState.CHEERING,
            customActionFrames = (0..5).map { "actions/kitsune_mask/frame_$it.png" },
            frameIndices = listOf(47, 48),
            frameDelayMs = 155L,
            description = "Tipping a white-and-vermilion festival Kitsune fox mask with a playful cheeky wink"
        ),
        CompanionPreviewAction(
            key = "taiyaki_treat",
            displayName = "Crispy taiyaki & boba",
            avatarState = AvatarState.SITTING,
            customActionFrames = (0..5).map { "actions/taiyaki_treat/frame_$it.png" },
            frameIndices = listOf(34, 35, 36, 37),
            frameDelayMs = 160L,
            description = "Enjoying a steaming golden fish-shaped taiyaki pastry and brown-sugar boba milk tea"
        ),
        CompanionPreviewAction(
            key = "sensu_fan_dance",
            displayName = "Flame sensu fan dance",
            avatarState = AvatarState.CHEERING,
            customActionFrames = (0..5).map { "actions/sensu_fan_dance/frame_$it.png" },
            frameIndices = listOf(42, 43, 44, 45),
            frameDelayMs = 135L,
            description = "Unfolding a black-and-gold Koi flame folding fan in a poised street-mystic flourish"
        ),
        CompanionPreviewAction(
            key = "koi_cloud_ride",
            displayName = "Ember cloud drift",
            avatarState = AvatarState.WALKING,
            customActionFrames = (0..5).map { "actions/koi_cloud_ride/frame_$it.png" },
            frameIndices = listOf(2, 3),
            frameDelayMs = 95L,
            description = "Surfing mid-air atop a swirling dusk-violet and fiery-orange mystic flame cloud"
        ),
        CompanionPreviewAction(
            key = "shamisen_riff",
            displayName = "Ember shamisen riff",
            avatarState = AvatarState.CHEERING,
            customActionFrames = (0..11).map { "actions/shamisen_riff/frame_$it.png" },
            frameIndices = listOf(42, 43, 44, 45),
            frameDelayMs = 105L,
            description = "12-frame performance strumming a black-and-vermilion Japanese shamisen with blazing Koi-flame musical notes"
        ),
        CompanionPreviewAction(
            key = "ramen_slurp",
            displayName = "Midnight yatai ramen",
            avatarState = AvatarState.SITTING,
            customActionFrames = (0..11).map { "actions/ramen_slurp/frame_$it.png" },
            frameIndices = listOf(34, 35, 36, 37),
            frameDelayMs = 115L,
            description = "12-frame cozy night-stall feast lifting, cooling, and slurping steaming golden tonkotsu ramen"
        ),
        CompanionPreviewAction(
            key = "omikuji_fortune",
            displayName = "Daikichi shrine fortune",
            avatarState = AvatarState.CHEERING,
            customActionFrames = (0..11).map { "actions/omikuji_fortune/frame_$it.png" },
            frameIndices = listOf(42, 43, 44, 48),
            frameDelayMs = 115L,
            description = "12-frame sacred shrine sequence shaking an omikuji box and revealing a glowing Daikichi blessing scroll"
        ),
        CompanionPreviewAction(
            key = "twin_koi_vortex",
            displayName = "Yin-yang twin koi vortex",
            avatarState = AvatarState.CHEERING,
            customActionFrames = (0..11).map { "actions/twin_koi_vortex/frame_$it.png" },
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 100L,
            description = "12-frame mystic vortex summoning solar-ember and twilight-violet Guardian Koi spirits in an orbiting halo"
        ),
        CompanionPreviewAction(
            key = "hanabi_sparkler",
            displayName = "Summer senkō hanabi",
            avatarState = AvatarState.CHEERING,
            customActionFrames = (0..11).map { "actions/hanabi_sparkler/frame_$it.png" },
            frameIndices = listOf(42, 43, 44, 48),
            frameDelayMs = 105L,
            description = "12-frame festival celebration igniting and twirling crackling golden-orange and violet handheld sparklers"
        ),
        CompanionPreviewAction(
            key = "origami_koi_flock",
            displayName = "Living origami koi",
            avatarState = AvatarState.IDLE,
            customActionFrames = (0..11).map { "actions/origami_koi_flock/frame_$it.png" },
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 115L,
            description = "12-frame enchantment breathing shrine flame onto folded washi paper Koi so they flutter playfully around her"
        ),
        CompanionPreviewAction(
            key = "kitsune_fire_tails",
            displayName = "Nine-ember kitsune tails",
            avatarState = AvatarState.CHEERING,
            customActionFrames = (0..11).map { "actions/kitsune_fire_tails/frame_$it.png" },
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 95L,
            description = "12-frame shrine fox-fire manifestation unfurling five undulating ember-violet spectral Kitsune tails"
        ),
        CompanionPreviewAction(
            key = "torii_ripple_leap",
            displayName = "Koi pond spirit hop",
            avatarState = AvatarState.WALKING,
            customActionFrames = (0..11).map { "actions/torii_ripple_leap/frame_$it.png" },
            frameIndices = listOf(26, 27, 28, 29),
            frameDelayMs = 90L,
            description = "12-frame acrobatic Geta leap over glowing sacred Koi-pond ripples with golden water-ember splash rings"
        )
    )

    private fun korraActions(): List<CompanionPreviewAction> = listOf(
        CompanionPreviewAction(
            key = "idle",
            displayName = "water tribe poise",
            avatarState = AvatarState.IDLE,
            customActionFrames = frames24("idle"),
            frameIndices = listOf(1),
            frameDelayMs = 75L,
            description = "24-frame confident Southern Water Tribe breathing stance with natural blink"
        ),
        CompanionPreviewAction(
            key = "walk",
            displayName = "avatar stride",
            avatarState = AvatarState.WALKING,
            customActionFrames = frames24("walk"),
            frameIndices = listOf(2, 3),
            frameDelayMs = 42L,
            description = "24-frame smooth bipedal Water Tribe fur-boot walk cycle"
        ),
        CompanionPreviewAction(
            key = "run",
            displayName = "republic city sprint",
            avatarState = AvatarState.WALKING,
            customActionFrames = frames24("run"),
            frameIndices = listOf(2, 3),
            frameDelayMs = 34L,
            description = "24-frame dynamic forward-leaning athletic Avatar sprint"
        ),
        CompanionPreviewAction(
            key = "dash",
            displayName = "elemental jet dash",
            avatarState = AvatarState.WALKING,
            customActionFrames = frames24("dash"),
            frameIndices = listOf(2, 3),
            frameDelayMs = 36L,
            description = "24-frame high-speed pro-bending jet dash with blazing fire and surging azure water contrails"
        ),
        CompanionPreviewAction(
            key = "sit",
            displayName = "water tribe rest",
            avatarState = AvatarState.SITTING,
            customActionFrames = frames24("sit"),
            frameIndices = listOf(11, 30, 31, 32),
            frameDelayMs = 80L,
            description = "24-frame cozy cross-legged floor rest with friendly Southern Water Tribe wave"
        ),
        CompanionPreviewAction(
            key = "meat",
            displayName = "roast meat bite",
            avatarState = AvatarState.SITTING,
            customActionFrames = frames24("meat"),
            frameIndices = listOf(34, 35, 36, 37),
            frameDelayMs = 72L,
            description = "24-frame hearty roast meat chomp after pro-bending practice"
        ),
        CompanionPreviewAction(
            key = "meat_feast",
            displayName = "glacier banquet",
            avatarState = AvatarState.SITTING,
            customActionFrames = frames24("meat_feast"),
            frameIndices = listOf(34, 35, 36, 37),
            frameDelayMs = 68L,
            description = "24-frame Southern Water Tribe banquet feast with sparkling Avatar stars"
        ),
        CompanionPreviewAction(
            key = "sleep",
            displayName = "arctic snooze",
            avatarState = AvatarState.IDLE,
            customActionFrames = frames24("sleep"),
            frameIndices = listOf(33),
            frameDelayMs = 105L,
            description = "24-frame peaceful curled-up rest with rising sky-cerulean and golden Zzz particles"
        ),
        CompanionPreviewAction(
            key = "jump",
            displayName = "waterbender leap",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("jump"),
            frameIndices = listOf(26, 27, 28, 29),
            frameDelayMs = 42L,
            description = "24-frame acrobatic crouch, high airborne leap, and elastic fur-boot touchdown"
        ),
        CompanionPreviewAction(
            key = "fall",
            displayName = "sky descent",
            avatarState = AvatarState.FALLING,
            customActionFrames = frames24("fall"),
            frameIndices = listOf(4, 22, 18, 19),
            frameDelayMs = 45L,
            description = "24-frame wind-cushioned airborne descent with streaming sky-cyan currents"
        ),
        CompanionPreviewAction(
            key = "landing",
            displayName = "avatar touchdown",
            avatarState = AvatarState.FALLING,
            customActionFrames = frames24("landing"),
            frameIndices = listOf(18, 19, 18),
            frameDelayMs = 40L,
            description = "24-frame superhero floor impact with expanding water-air shockwave ring"
        ),
        CompanionPreviewAction(
            key = "climb",
            displayName = "wall ascent",
            avatarState = AvatarState.CLIMBING_WALL,
            customActionFrames = frames24("climb"),
            frameIndices = listOf(12, 13, 14, 13),
            rotationDegrees = 0f,
            frameDelayMs = 48L,
            description = "24-frame athletic hand-over-hand vertical wall climb"
        ),
        CompanionPreviewAction(
            key = "crawl",
            displayName = "floor prowl",
            avatarState = AvatarState.WALKING,
            customActionFrames = frames24("crawl"),
            frameIndices = listOf(20, 21),
            rotationDegrees = 0f,
            frameDelayMs = 52L,
            description = "24-frame playful hands-and-knees floor crawl"
        ),
        CompanionPreviewAction(
            key = "ceiling",
            displayName = "ceiling traverse",
            avatarState = AvatarState.CEILING_WALK,
            customActionFrames = frames24("ceiling"),
            frameIndices = listOf(23, 24, 25, 24),
            rotationDegrees = 0f,
            frameDelayMs = 60L,
            description = "24-frame athletic overhead ceiling grip and swing"
        ),
        CompanionPreviewAction(
            key = "peek",
            displayName = "border peek",
            avatarState = AvatarState.CLIMBING_WALL,
            customActionFrames = frames24("peek"),
            frameIndices = listOf(15, 16, 17, 16),
            frameDelayMs = 62L,
            description = "24-frame curious lean-out peek from the screen edge"
        ),
        CompanionPreviewAction(
            key = "dragged",
            displayName = "cursor dangle",
            avatarState = AvatarState.DRAGGED,
            customActionFrames = frames24("dragged"),
            frameIndices = listOf(5, 6, 7, 8, 9, 10),
            frameDelayMs = 48L,
            description = "24-frame smooth pendulum swing while held aloft by cursor"
        ),
        CompanionPreviewAction(
            key = "balloon",
            displayName = "water wave glider",
            avatarState = AvatarState.FALLING,
            customActionFrames = frames24("balloon"),
            frameIndices = listOf(4),
            frameDelayMs = 52L,
            description = "24-frame buoyant sky glide surfing a swirling azure water-and-air wave"
        ),
        CompanionPreviewAction(
            key = "cheer",
            displayName = "pro-bending victory",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("cheer"),
            frameIndices = listOf(42, 43, 44, 45, 46),
            frameDelayMs = 48L,
            description = "24-frame exuberant victory celebration with raised fists and Avatar sparkles"
        ),
        CompanionPreviewAction(
            key = "blush",
            displayName = "water tribe blush",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("blush"),
            frameIndices = listOf(47),
            frameDelayMs = 60L,
            description = "24-frame rosy-cheeked flustered blush fidget"
        ),
        CompanionPreviewAction(
            key = "star_eyes",
            displayName = "avatar star eyes",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("star_eyes"),
            frameIndices = listOf(48),
            frameDelayMs = 52L,
            description = "24-frame dazzling starry-eyed excitement"
        ),
        CompanionPreviewAction(
            key = "special",
            displayName = "Avatar State",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("avatar_state"),
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 46L,
            description = "24-frame signature Avatar State awakening with glowing cyan-white eyes and orbiting Water, Fire, Earth, and Air rings"
        ),
        CompanionPreviewAction(
            key = "four_elements",
            displayName = "Four Elements Mastery (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = (0..23).map { "actions/four_elements/frame_$it.png" },
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 48L,
            description = "24-frame 4-stage Avatar State climax channeling azure water, blazing fire, canyon terracotta rock, and swirling air"
        ),
        CompanionPreviewAction(
            key = "water_vortex",
            displayName = "Waterbending Wave (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("water_vortex"),
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 48L,
            description = "24-frame graceful Tai-Chi waterbending sweep cresting a high azure water whip overhead"
        ),
        CompanionPreviewAction(
            key = "fire_daggers",
            displayName = "Pro-Bending Fire Combo (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("fire_daggers"),
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 44L,
            description = "24-frame Republic City pro-bending boxer jab and explosive twin fire-dagger strike"
        ),
        CompanionPreviewAction(
            key = "earth_boulder_toss",
            displayName = "Terracotta Earth Launch (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("earth_boulder_toss"),
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 48L,
            description = "24-frame Hung-Gar earthbending stomp levitating and shattering warm canyon-terracotta stone discs"
        ),
        CompanionPreviewAction(
            key = "air_scooter",
            displayName = "Airbending Scooter Spin (24f)",
            avatarState = AvatarState.WALKING,
            customActionFrames = frames24("air_scooter"),
            frameIndices = listOf(4, 26, 27, 28),
            frameDelayMs = 46L,
            description = "24-frame Air Nomad sequence forming, hopping atop, and joyfully riding a spinning sky-blue Air Scooter"
        ),
        CompanionPreviewAction(
            key = "sea_prune_noodles",
            displayName = "Republic City Noodles (24f)",
            avatarState = AvatarState.SITTING,
            customActionFrames = frames24("sea_prune_noodles"),
            frameIndices = listOf(34, 35, 36, 37),
            frameDelayMs = 54L,
            description = "24-frame cozy Republic City street-food moment lifting, cooling, and slurping steaming golden noodles"
        ),
        CompanionPreviewAction(
            key = "spirit_portal",
            displayName = "Harmonic Spirit Portal (24f)",
            avatarState = AvatarState.IDLE,
            customActionFrames = frames24("spirit_portal"),
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 52L,
            description = "24-frame Southern Spirit Portal aurora borealis meditation in shimmering cyan, violet, and Raava gold"
        ),
        CompanionPreviewAction(
            key = "raava_avatar_spiral",
            displayName = "Raava Cosmic Helix (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("raava_avatar_spiral"),
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 46L,
            description = "24-frame airborne Avatar State ascension wrapped in a luminous Raava spirit and four-element cosmic helix"
        )
    )

    private fun draco24FpsActions(): List<CompanionPreviewAction> = listOf(
        CompanionPreviewAction(
            key = "idle",
            displayName = "aristocratic poise (24f)",
            avatarState = AvatarState.IDLE,
            customActionFrames = frames24("idle"),
            frameIndices = listOf(1),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps confident Slytherin heiress breathing stance with platinum-silver hair and emerald eyes"
        ),
        CompanionPreviewAction(
            key = "walk",
            displayName = "slytherin stride (24f)",
            avatarState = AvatarState.WALKING,
            customActionFrames = frames24("walk"),
            frameIndices = listOf(2, 3),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps poised bipedal walk cycle with swaying Hogwarts robe"
        ),
        CompanionPreviewAction(
            key = "run",
            displayName = "corridor sprint (24f)",
            avatarState = AvatarState.WALKING,
            customActionFrames = frames24("run"),
            frameIndices = listOf(2, 3),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps athletic forward sprint with streaming platinum hair and Slytherin ribbon"
        ),
        CompanionPreviewAction(
            key = "dash",
            displayName = "silver-emerald dash (24f)",
            avatarState = AvatarState.WALKING,
            customActionFrames = frames24("dash"),
            frameIndices = listOf(2, 3),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps rapid arcane dash burst with shimmering Slytherin silver-emerald contrails"
        ),
        CompanionPreviewAction(
            key = "sit",
            displayName = "common room rest (24f)",
            avatarState = AvatarState.SITTING,
            customActionFrames = frames24("sit"),
            frameIndices = listOf(11, 30, 31, 32),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps composed cross-legged seated rest with subtle breathing"
        ),
        CompanionPreviewAction(
            key = "meat",
            displayName = "eating meat (24f)",
            avatarState = AvatarState.SITTING,
            customActionFrames = frames24("meat"),
            frameIndices = listOf(34, 35, 36, 37),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps happily chomping a Hogwarts Great Hall roast meat on bone"
        ),
        CompanionPreviewAction(
            key = "meat_feast",
            displayName = "meat feast (24f)",
            avatarState = AvatarState.SITTING,
            customActionFrames = frames24("meat_feast"),
            frameIndices = listOf(34, 35, 36, 37),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps Great Hall banquet feast with silver-emerald sparkles"
        ),
        CompanionPreviewAction(
            key = "sleep",
            displayName = "dungeon slumber (24f)",
            avatarState = AvatarState.IDLE,
            customActionFrames = frames24("sleep"),
            frameIndices = listOf(33),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps curled-up peaceful nap with rising silver-emerald Zzz particles"
        ),
        CompanionPreviewAction(
            key = "jump",
            displayName = "seeker leap (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("jump"),
            frameIndices = listOf(26, 27, 28, 29),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps crouch anticipation, high vertical launch, and cushioned landing"
        ),
        CompanionPreviewAction(
            key = "fall",
            displayName = "cloak descent (24f)",
            avatarState = AvatarState.FALLING,
            customActionFrames = frames24("fall"),
            frameIndices = listOf(4, 22, 18, 19),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps mid-air wind-buffeted freefall with billowing wizard robe"
        ),
        CompanionPreviewAction(
            key = "landing",
            displayName = "graceful touchdown (24f)",
            avatarState = AvatarState.FALLING,
            customActionFrames = frames24("landing"),
            frameIndices = listOf(18, 19, 18),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps ground impact squash and elastic rebound recovery"
        ),
        CompanionPreviewAction(
            key = "climb",
            displayName = "wall ascent (24f)",
            avatarState = AvatarState.CLIMBING_WALL,
            customActionFrames = frames24("climb"),
            frameIndices = listOf(12, 13, 14, 13),
            rotationDegrees = 0f,
            frameDelayMs = 42L,
            description = "24-frame @ 24fps rhythmic hand-over-hand vertical wall climb"
        ),
        CompanionPreviewAction(
            key = "crawl",
            displayName = "floor prowl (24f)",
            avatarState = AvatarState.WALKING,
            customActionFrames = frames24("crawl"),
            frameIndices = listOf(20, 21),
            rotationDegrees = 0f,
            frameDelayMs = 42L,
            description = "24-frame @ 24fps low hands-and-knees floor crawl"
        ),
        CompanionPreviewAction(
            key = "ceiling",
            displayName = "ceiling traverse (24f)",
            avatarState = AvatarState.CEILING_WALK,
            customActionFrames = frames24("ceiling"),
            frameIndices = listOf(23, 24, 25, 24),
            rotationDegrees = 0f,
            frameDelayMs = 42L,
            description = "24-frame @ 24fps overhead ceiling cling and hand-over-hand sway"
        ),
        CompanionPreviewAction(
            key = "peek",
            displayName = "corner peek (24f)",
            avatarState = AvatarState.CLIMBING_WALL,
            customActionFrames = frames24("peek"),
            frameIndices = listOf(15, 16, 17, 16),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps curious corner lean-in and peek from screen border"
        ),
        CompanionPreviewAction(
            key = "dragged",
            displayName = "heiress dangle (24f)",
            avatarState = AvatarState.DRAGGED,
            customActionFrames = frames24("dragged"),
            frameIndices = listOf(5, 6, 7, 8, 9, 10),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps smooth pendulum swing about the grab point while held by cursor"
        ),
        CompanionPreviewAction(
            key = "balloon",
            displayName = "balloon float (24f)",
            avatarState = AvatarState.FALLING,
            customActionFrames = frames24("balloon"),
            frameIndices = listOf(4),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps buoyant zero-gravity floating descent"
        ),
        CompanionPreviewAction(
            key = "cheer",
            displayName = "slytherin triumph (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("cheer"),
            frameIndices = listOf(42, 43, 44, 45, 46),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps joyful laughing celebration with raised fists"
        ),
        CompanionPreviewAction(
            key = "blush",
            displayName = "flustered blush (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("blush"),
            frameIndices = listOf(47),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps rosy-cheeked bashful fidget when caught off guard"
        ),
        CompanionPreviewAction(
            key = "star_eyes",
            displayName = "dazzled star eyes (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("star_eyes"),
            frameIndices = listOf(48),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps sparkling excited gaze with silver-emerald stars"
        ),
        CompanionPreviewAction(
            key = "special",
            displayName = "Serpensortia",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("special"),
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps signature hawthorn wand spell unleashing a silver-emerald & amethyst arcane burst"
        ),
        CompanionPreviewAction(
            key = "serpensortia",
            displayName = "Serpensortia Duel (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("serpensortia"),
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps Dueling Club Serpensortia wand flourish with coiling emerald-silver magic"
        ),
        // --- 6 Original Draco Character-Fitting Solo Actions Upgraded to 24fps ---
        CompanionPreviewAction(
            key = "pout_sneer",
            displayName = "haughty pout (24f)",
            avatarState = AvatarState.IDLE,
            customActionFrames = frames24("pout_sneer"),
            frameIndices = listOf(47),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps aristocratic haughty pout ('My Father Will Hear About This!') with crossed arms"
        ),
        CompanionPreviewAction(
            key = "potions_brew",
            displayName = "potions cauldron (24f)",
            avatarState = AvatarState.SITTING,
            customActionFrames = frames24("potions_brew"),
            frameIndices = listOf(11, 30, 31, 32),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps brewing glowing purple-magenta Amortentia in a pewter dungeon cauldron"
        ),
        CompanionPreviewAction(
            key = "broom_flight",
            displayName = "Nimbus 2001 flight (24f)",
            avatarState = AvatarState.WALKING,
            customActionFrames = frames24("broom_flight"),
            frameIndices = listOf(2, 3),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps soaring on her sleek black-and-silver Nimbus 2001 Slytherin Seeker racing broomstick"
        ),
        CompanionPreviewAction(
            key = "origami_crane",
            displayName = "enchanted crane (24f)",
            avatarState = AvatarState.IDLE,
            customActionFrames = frames24("origami_crane"),
            frameIndices = listOf(1),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps sending an enchanted glowing silver origami paper crane fluttering into flight"
        ),
        CompanionPreviewAction(
            key = "green_apple",
            displayName = "green apple toss (24f)",
            avatarState = AvatarState.IDLE,
            customActionFrames = frames24("green_apple"),
            frameIndices = listOf(1),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps playfully tossing and catching her signature crisp green apple"
        ),
        CompanionPreviewAction(
            key = "malfoy_badge",
            displayName = "Potter badge (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("malfoy_badge"),
            frameIndices = listOf(47, 48),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps holding her glowing Slytherin rosette badge ('Potter Stinks' / '♥ Potter ♥') while blushing"
        ),
        // --- 10 Brand-New 24-Frame @ 24fps Spells & Magical Lifestyle Animations ---
        CompanionPreviewAction(
            key = "protego_shield",
            displayName = "Protego Shield Charm (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("protego_shield"),
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps hawthorn wand Shield Charm summoning a shimmering ice-blue & emerald hexagonal Protego barrier"
        ),
        CompanionPreviewAction(
            key = "lumos_maxima",
            displayName = "Lumos Maxima Beacon (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("lumos_maxima"),
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps overhead hawthorn wand raise igniting a blazing white-gold & emerald Lumos Maxima starlight orb"
        ),
        CompanionPreviewAction(
            key = "wingardium_leviosa",
            displayName = "Wingardium Leviosa (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("wingardium_leviosa"),
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps graceful swish-and-flick levitating a glowing snowy-white swan feather in a smooth overhead arc"
        ),
        CompanionPreviewAction(
            key = "rictusempra_charm",
            displayName = "Rictusempra Duel Jinx (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("rictusempra_charm"),
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps Dueling Club fencing lunge firing a playful magenta-silver Rictusempra tickling spiral"
        ),
        CompanionPreviewAction(
            key = "glacius_freeze",
            displayName = "Glacius Frost Spell (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("glacius_freeze"),
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps crystalline ice-blue Glacius freezing spell erupting frost crystals and drifting snowflakes"
        ),
        CompanionPreviewAction(
            key = "incendio_dragonfire",
            displayName = "Incendio Dragonfire (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("incendio_dragonfire"),
            frameIndices = listOf(38, 39, 40, 41),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps sweeping hawthorn wand arc conjuring swirling amber-gold and amethyst Incendio dragonfire"
        ),
        CompanionPreviewAction(
            key = "slytherin_tea_sip",
            displayName = "Slytherin Tea Time (24f)",
            avatarState = AvatarState.SITTING,
            customActionFrames = frames24("slytherin_tea_sip"),
            frameIndices = listOf(11, 30, 31, 32),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps aristocratic Earl Grey tea sip from silver-trimmed fine white porcelain with fragrant steam wisps"
        ),
        CompanionPreviewAction(
            key = "spellbook_study",
            displayName = "Floating Spellbook Study (24f)",
            avatarState = AvatarState.IDLE,
            customActionFrames = frames24("spellbook_study"),
            frameIndices = listOf(1),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps levitating an open leather spellbook while a snowy enchanted quill inscribes glowing emerald runes"
        ),
        CompanionPreviewAction(
            key = "white_ferret_bounce",
            displayName = "Snowy Ferret Cuddle (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("white_ferret_bounce"),
            frameIndices = listOf(47, 48),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps cuddling a fluffy snowy-white chibi ferret as it hops onto her shoulder with rosy bashful blush"
        ),
        CompanionPreviewAction(
            key = "silver_mirror_primp",
            displayName = "Silver Hand-Mirror Wink (24f)",
            avatarState = AvatarState.IDLE,
            customActionFrames = frames24("silver_mirror_primp"),
            frameIndices = listOf(47, 48),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps admiring her reflection in an ornate silver hand-mirror, smoothing platinum hair with a playful wink"
        ),
        // --- 8 Progressive Draco & Harry Relationship-Stage Couple Actions Upgraded to 24fps ---
        CompanionPreviewAction(
            key = "couple_bump",
            displayName = "Stage 1: corridor bump (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("couple_bump"),
            frameIndices = listOf(47),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps Relationship Stage 1: Accidental Hogwarts corridor collision with blushing dizzy recoil"
        ),
        CompanionPreviewAction(
            key = "couple_flirt",
            displayName = "Stage 2: playful flirt (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("couple_flirt"),
            frameIndices = listOf(47, 48),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps Relationship Stage 2: Playful winking, teasing, and giggling with floating hearts"
        ),
        CompanionPreviewAction(
            key = "couple_scarf",
            displayName = "Stage 3: sharing scarf (24f)",
            avatarState = AvatarState.IDLE,
            customActionFrames = frames24("couple_scarf"),
            frameIndices = listOf(47),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps Relationship Stage 3: Harry wrapping his warm Gryffindor scarf around Draco in the snow"
        ),
        CompanionPreviewAction(
            key = "couple_ask_ball",
            displayName = "Stage 4: Yule Ball invite (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("couple_ask_ball"),
            frameIndices = listOf(47, 48),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps Relationship Stage 4: Harry kneeling with a crimson rose to ask Draco to the Yule Ball"
        ),
        CompanionPreviewAction(
            key = "couple_dance",
            displayName = "Stage 5: Yule Ball waltz (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("couple_dance"),
            frameIndices = listOf(42, 43, 44, 45),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps Relationship Stage 5: Waltzing, swirling gown, and dipping together at the Yule Ball"
        ),
        CompanionPreviewAction(
            key = "couple_sit_together",
            displayName = "Stage 6: sitting together (24f)",
            avatarState = AvatarState.SITTING,
            customActionFrames = frames24("couple_sit_together"),
            frameIndices = listOf(11, 30, 31, 32),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps Relationship Stage 6: Sitting cross-legged side-by-side laughing together"
        ),
        CompanionPreviewAction(
            key = "couple_cuddle",
            displayName = "Stage 7: cozy cuddle (24f)",
            avatarState = AvatarState.SITTING,
            customActionFrames = frames24("couple_cuddle"),
            frameIndices = listOf(11, 30, 31, 32),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps Relationship Stage 7: Cuddling closely on a bench with Draco resting her head on Harry's shoulder"
        ),
        CompanionPreviewAction(
            key = "couple_kiss",
            displayName = "Stage 8: sweet kiss (24f)",
            avatarState = AvatarState.CHEERING,
            customActionFrames = frames24("couple_kiss"),
            frameIndices = listOf(47, 48),
            frameDelayMs = 42L,
            description = "24-frame @ 24fps Relationship Stage 8: Holding hands and leaning in for a sweet chibi kiss with blooming hearts"
        )
    )

    private fun knight24FpsActions(): List<CompanionPreviewAction> = listOf(
        CompanionPreviewAction("idle", "sentinel stance (24f)", AvatarState.IDLE, listOf(1), frames24("idle"), 42L, "24-frame @ 24fps procedural vector knight idle stance with gleaming halberd and Aegis kite shield"),
        CompanionPreviewAction("walk", "citadel patrol (24f)", AvatarState.WALKING, listOf(2, 3), frames24("walk"), 42L, "24-frame @ 24fps crisp bipedal knight patrol stride"),
        CompanionPreviewAction("run", "halberd sprint (24f)", AvatarState.WALKING, listOf(2, 3), frames24("run"), 42L, "24-frame @ 24fps couched-halberd forward knight charge"),
        CompanionPreviewAction("dash", "lance dash (24f)", AvatarState.WALKING, listOf(2, 3), frames24("dash"), 42L, "24-frame @ 24fps high-velocity azure lance dash"),
        CompanionPreviewAction("sit", "hearth rest (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("sit"), 42L, "24-frame @ 24fps seated knight rest with planted halberd"),
        CompanionPreviewAction("meat", "shield feast (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat"), 42L, "24-frame @ 24fps radiant Aegis Shield vitality pulse"),
        CompanionPreviewAction("meat_feast", "royal banquet (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat_feast"), 42L, "24-frame @ 24fps sovereign Aegis barrier celebration"),
        CompanionPreviewAction("sleep", "sentinel slumber (24f)", AvatarState.IDLE, listOf(33), frames24("sleep"), 42L, "24-frame @ 24fps peaceful knight nap with rising azure Zzzs"),
        CompanionPreviewAction("jump", "valor leap (24f)", AvatarState.CHEERING, listOf(26, 27, 28, 29), frames24("jump"), 42L, "24-frame @ 24fps upward knight leap with raised halberd"),
        CompanionPreviewAction("fall", "cape freefall (24f)", AvatarState.FALLING, listOf(4, 22, 18, 19), frames24("fall"), 42L, "24-frame @ 24fps airborne descent with billowing crimson cape"),
        CompanionPreviewAction("landing", "shield touchdown (24f)", AvatarState.FALLING, listOf(18, 19, 18), frames24("landing"), 42L, "24-frame @ 24fps braced knee-bend impact squash and recovery"),
        CompanionPreviewAction("climb", "battlement climb (24f)", AvatarState.CLIMBING_WALL, listOf(12, 13, 14, 13), frames24("climb"), 42L, "24-frame @ 24fps vertical wall climb with shield strapped on back"),
        CompanionPreviewAction("crawl", "tactical advance (24f)", AvatarState.WALKING, listOf(20, 21), frames24("crawl"), 42L, "24-frame @ 24fps low shield-forward tactical advance"),
        CompanionPreviewAction("ceiling", "ceiling traverse (24f)", AvatarState.CEILING_WALK, listOf(23, 24, 25, 24), frames24("ceiling"), 42L, "24-frame @ 24fps hand-over-hand ceiling hang and traverse"),
        CompanionPreviewAction("peek", "visor peek (24f)", AvatarState.CLIMBING_WALL, listOf(15, 16, 17, 16), frames24("peek"), 42L, "24-frame @ 24fps curious knight lean-in and golden visor wink"),
        CompanionPreviewAction("dragged", "gauntlet dangle (24f)", AvatarState.DRAGGED, listOf(5, 6, 7, 8, 9, 10), frames24("dragged"), 42L, "24-frame @ 24fps dangling from cursor grip with pedaling sabatons"),
        CompanionPreviewAction("balloon", "aegis sky-glide (24f)", AvatarState.FALLING, listOf(4), frames24("balloon"), 42L, "24-frame @ 24fps buoyant overhead Aegis Sky-Shield parachute glide"),
        CompanionPreviewAction("cheer", "victory cheer (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("cheer"), 42L, "24-frame @ 24fps joyous hop with raised halberd, shield, and sparkles"),
        CompanionPreviewAction("blush", "chivalrous blush (24f)", AvatarState.CHEERING, listOf(46), frames24("blush"), 42L, "24-frame @ 24fps bashful rosy visor blush and floating heart"),
        CompanionPreviewAction("star_eyes", "radiant valor (24f)", AvatarState.CHEERING, listOf(47, 48), frames24("star_eyes"), 42L, "24-frame @ 24fps sparkling 4-point golden star visor eyes"),
        CompanionPreviewAction("special", "aegis dome (24f)", AvatarState.CHEERING, listOf(43, 44, 45), frames24("special"), 42L, "24-frame @ 24fps signature hexagonal Azure-Gold Aegis Shield barrier"),
        CompanionPreviewAction("shield_guard", "Aegis Shield Guard (24f)", AvatarState.CHEERING, listOf(43, 44, 45), frames24("shield_guard"), 42L, "24-frame @ 24fps forward Aegis Kite Shield barrier dome and starlight runes"),
        CompanionPreviewAction("halberd_thrust", "Golden Halberd Flurry (24f)", AvatarState.CHEERING, listOf(40, 41, 42), frames24("halberd_thrust"), 42L, "24-frame @ 24fps rapid golden halberd thrust flurry with cyan-silver slash arcs"),
        CompanionPreviewAction("royal_salute", "Sovereign Knight Salute (24f)", AvatarState.IDLE, listOf(1, 47), frames24("royal_salute"), 42L, "24-frame @ 24fps upright planted halberd and golden gauntlet salute over chest gem"),
        CompanionPreviewAction("campfire_rest", "Hearth Campfire Rest (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("campfire_rest"), 42L, "24-frame @ 24fps cozy seated hearth bonfire rest with rising golden embers")
    )

    private fun antigravityTa24FpsActions(): List<CompanionPreviewAction> = listOf(
        // --- 21 Canonical Shimeji Locomotion, Physics & Emote Actions @ 24fps ---
        CompanionPreviewAction("idle", "cyber office poise (24f)", AvatarState.IDLE, listOf(1), frames24("idle"), 42L, "24-frame @ 24fps breathing stance in Cyberpunk 77 cargo overalls & sports bra with floating zero-G halo"),
        CompanionPreviewAction("walk", "cyber campus strut (24f)", AvatarState.WALKING, listOf(2, 3), frames24("walk"), 42L, "24-frame @ 24fps confident sneaker strut with swaying jet-black ponytail"),
        CompanionPreviewAction("run", "sandevistan sprint (24f)", AvatarState.WALKING, listOf(2, 3), frames24("run"), 42L, "24-frame @ 24fps forward sprint with Sandevistan smear trails"),
        CompanionPreviewAction("dash", "zero-g jet dash (24f)", AvatarState.WALKING, listOf(2, 3), frames24("dash"), 42L, "24-frame @ 24fps high-velocity zero-G burst dash with anime smear frames"),
        CompanionPreviewAction("sit", "desk edge sit (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("sit"), 42L, "24-frame @ 24fps relaxed seated rest with loose flowing jet-black hair"),
        CompanionPreviewAction("meat", "late-night snack (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat"), 42L, "24-frame @ 24fps happy late-night grading snack bite"),
        CompanionPreviewAction("meat_feast", "midnight ramen feast (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat_feast"), 42L, "24-frame @ 24fps blissful midnight feast celebration with sparkles"),
        CompanionPreviewAction("sleep", "zero-g nap (24f)", AvatarState.IDLE, listOf(33), frames24("sleep"), 42L, "24-frame @ 24fps cozy nap with loose black hair and drifting neon Zzzs"),
        CompanionPreviewAction("jump", "antigravity hop (24f)", AvatarState.CHEERING, listOf(26, 27, 28, 29), frames24("jump"), 42L, "24-frame @ 24fps buoyant zero-G leap with upward motion smear"),
        CompanionPreviewAction("fall", "zero-g freefall (24f)", AvatarState.FALLING, listOf(4, 22, 18, 19), frames24("fall"), 42L, "24-frame @ 24fps airborne descent with fluttering ponytail"),
        CompanionPreviewAction("landing", "sneaker touchdown (24f)", AvatarState.FALLING, listOf(18, 19, 18), frames24("landing"), 42L, "24-frame @ 24fps cushioned Cyberpunk sneaker landing squash and recovery"),
        CompanionPreviewAction("climb", "neon wall climb (24f)", AvatarState.CLIMBING_WALL, listOf(12, 13, 14, 13), frames24("climb"), 42L, "24-frame @ 24fps vertical viewport edge climb"),
        CompanionPreviewAction("crawl", "stealth crawl (24f)", AvatarState.WALKING, listOf(20, 21), frames24("crawl"), 42L, "24-frame @ 24fps playful low floor crawl"),
        CompanionPreviewAction("ceiling", "zero-g ceiling walk (24f)", AvatarState.CEILING_WALK, listOf(23, 24, 25, 24), frames24("ceiling"), 42L, "24-frame @ 24fps anti-gravity ceiling traverse with loose black hair"),
        CompanionPreviewAction("peek", "teasing wall peek (24f)", AvatarState.CLIMBING_WALL, listOf(15, 16, 17, 16), frames24("peek"), 42L, "24-frame @ 24fps playful lean-out peek and wink from screen edge"),
        CompanionPreviewAction("dragged", "tsundere dangle (24f)", AvatarState.DRAGGED, listOf(5, 6, 7, 8, 9, 10), frames24("dragged"), 42L, "24-frame @ 24fps flustered cursor dangle kicking chunky neon sneakers"),
        CompanionPreviewAction("balloon", "zero-g halo float (24f)", AvatarState.FALLING, listOf(4), frames24("balloon"), 42L, "24-frame @ 24fps buoyant zero-G Antigravity halo ring sky-glide"),
        CompanionPreviewAction("cheer", "A+ celebration (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("cheer"), 42L, "24-frame @ 24fps radiant cheer hop with hot-magenta & cyan sparkles"),
        CompanionPreviewAction("blush", "tsundere blush (24f)", AvatarState.CHEERING, listOf(47), frames24("blush"), 42L, "24-frame @ 24fps rosy flustered tsundere blush with floating heart"),
        CompanionPreviewAction("star_eyes", "starry-eyed praise (24f)", AvatarState.CHEERING, listOf(48), frames24("star_eyes"), 42L, "24-frame @ 24fps dazzling neon star-eyes admiration"),
        CompanionPreviewAction("special", "Zero-G Singularity", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("special"), 42L, "24-frame @ 24fps signature Antigravity zero-G orbital singularity burst"),
        // --- 13 Signature Teasing, Flirty, Tsundere Cyberpunk TA Solo Actions @ 24fps ---
        CompanionPreviewAction("zero_g_singularity", "Zero-G Singularity (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("zero_g_singularity"), 42L, "24-frame @ 24fps levitating zero-G singularity field with orbital cyan-magenta rings"),
        CompanionPreviewAction("overall_strap_tease", "Overall Strap Snap (24f)", AvatarState.IDLE, listOf(1, 47), frames24("overall_strap_tease"), 42L, "24-frame @ 24fps hooking thumb under Cyberpunk cargo overall strap with a playful snap and wink"),
        CompanionPreviewAction("blown_kiss_heart", "Zero-G Blown Kiss (24f)", AvatarState.CHEERING, listOf(47, 48), frames24("blown_kiss_heart"), 42L, "24-frame @ 24fps winking blown kiss launching a floating neon-magenta hologram heart"),
        CompanionPreviewAction("tsundere_hmph_pout", "Tsundere Hmph Pout (24f)", AvatarState.IDLE, listOf(1, 47), frames24("tsundere_hmph_pout"), 42L, "24-frame @ 24fps crossed-arms head-turn pout with rosy cheeks and anime steam puff"),
        CompanionPreviewAction("chalkboard_pointer_tease", "Laser Pointer Sweep (24f)", AvatarState.CHEERING, listOf(42, 43), frames24("chalkboard_pointer_tease"), 42L, "24-frame @ 24fps crisp neon-cyan hologram pointer arc with cel-shaded smear trail"),
        CompanionPreviewAction("desk_lean_beckon", "Come-Hither Beckon (24f)", AvatarState.CHEERING, listOf(47, 48), frames24("desk_lean_beckon"), 42L, "24-frame @ 24fps teasing forward lean with a come-closer finger curl"),
        CompanionPreviewAction("ponytail_tie_charm", "Ponytail Tie-Up Charm (24f)", AvatarState.IDLE, listOf(1, 47), frames24("ponytail_tie_charm"), 42L, "24-frame @ 24fps gathering loose glossy jet-black hair up into a high ponytail"),
        CompanionPreviewAction("antigravity_leg_cross", "Zero-G Leg Cross (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("antigravity_leg_cross"), 42L, "24-frame @ 24fps floating mid-air zero-G leg cross with loose black hair"),
        CompanionPreviewAction("espresso_boba_sip", "Cyber Boba Sip (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("espresso_boba_sip"), 42L, "24-frame @ 24fps sipping neon espresso-boba with hair tied in a cute messy bun"),
        CompanionPreviewAction("secret_love_note", "Secret Holo-Note (24f)", AvatarState.CHEERING, listOf(47, 48), frames24("secret_love_note"), 42L, "24-frame @ 24fps shyly holding out a glowing pink hologram envelope behind her back"),
        CompanionPreviewAction("halo_spin_overload", "Halo Spin Overload (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("halo_spin_overload"), 42L, "24-frame @ 24fps rapid zero-G Antigravity halo spin burst with smear arcs"),
        CompanionPreviewAction("cyber_collar_whisper", "Cyber Whisper (24f)", AvatarState.CHEERING, listOf(47, 48), frames24("cyber_collar_whisper"), 42L, "24-frame @ 24fps leaning close with loose black hair for a secret extra-credit tip"),
        CompanionPreviewAction("a_plus_star_stamp", "A+ Holo-Stamp (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("a_plus_star_stamp"), 42L, "24-frame @ 24fps energetic leap stamping a glowing neon A+ star crest")
    )

    private fun luffy24FpsActions(): List<CompanionPreviewAction> = listOf(
        // --- 21 Canonical Shimeji Locomotion, Physics & Emote Actions @ 24fps ---
        CompanionPreviewAction("idle", "captain grin stance (24f)", AvatarState.IDLE, listOf(1), frames24("idle"), 42L, "24-frame @ 24fps Straw Hat Captain breathing stance in crimson cardigan and golden straw hat"),
        CompanionPreviewAction("walk", "pirate king stride (24f)", AvatarState.WALKING, listOf(2, 3), frames24("walk"), 42L, "24-frame @ 24fps opposing-leg chibi pirate stride facing left"),
        CompanionPreviewAction("run", "grand line sprint (24f)", AvatarState.WALKING, listOf(2, 3), frames24("run"), 42L, "24-frame @ 24fps high-energy forward pirate sprint holding straw hat brim"),
        CompanionPreviewAction("dash", "jet rubber dash (24f)", AvatarState.WALKING, listOf(2, 3), frames24("dash"), 42L, "24-frame @ 24fps explosive rubber burst dash with cel motion smears"),
        CompanionPreviewAction("sit", "deck grin sit (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("sit"), 42L, "24-frame @ 24fps cross-legged joyful captain grin rest"),
        CompanionPreviewAction("meat", "pirate meat chomp (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat"), 42L, "24-frame @ 24fps chomping giant bone-in pirate meat"),
        CompanionPreviewAction("meat_feast", "captain meat banquet (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat_feast"), 42L, "24-frame @ 24fps ecstatic starry-eyed pirate meat feast with golden sparkles"),
        CompanionPreviewAction("sleep", "snot-bubble nap (24f)", AvatarState.IDLE, listOf(33), frames24("sleep"), 42L, "24-frame @ 24fps curled peaceful pirate nap with sleep bubble and rising Zzzs"),
        CompanionPreviewAction("jump", "rubber victory leap (24f)", AvatarState.CHEERING, listOf(26, 27, 28, 29), frames24("jump"), 42L, "24-frame @ 24fps buoyant mid-air victory leap with raised fists"),
        CompanionPreviewAction("fall", "sky island freefall (24f)", AvatarState.FALLING, listOf(4, 22, 18, 19), frames24("fall"), 42L, "24-frame @ 24fps carefree airborne tumble with wind speed streaks"),
        CompanionPreviewAction("landing", "rubber bounce landing (24f)", AvatarState.FALLING, listOf(18, 19, 18), frames24("landing"), 42L, "24-frame @ 24fps elastic rubber touchdown squash and shockwave ring"),
        CompanionPreviewAction("climb", "mast wall climb (24f)", AvatarState.CLIMBING_WALL, listOf(12, 13, 14, 13), frames24("climb"), 42L, "24-frame @ 24fps vertical screen-edge wall climb"),
        CompanionPreviewAction("crawl", "galley sneak crawl (24f)", AvatarState.WALKING, listOf(20, 21), frames24("crawl"), 42L, "24-frame @ 24fps sneaky low floor scurry toward the kitchen"),
        CompanionPreviewAction("ceiling", "rubber ceiling swing (24f)", AvatarState.CEILING_WALK, listOf(23, 24, 25, 24), frames24("ceiling"), 42L, "24-frame @ 24fps overhead ceiling grip and rubber swing traverse"),
        CompanionPreviewAction("peek", "straw hat peek (24f)", AvatarState.CLIMBING_WALL, listOf(15, 16, 17, 16), frames24("peek"), 42L, "24-frame @ 24fps curious screen-edge lean and grin"),
        CompanionPreviewAction("dragged", "rubber cursor dangle (24f)", AvatarState.DRAGGED, listOf(5, 6, 7, 8, 9, 10), frames24("dragged"), 42L, "24-frame @ 24fps surprised pendulum dangle from cursor grip"),
        CompanionPreviewAction("balloon", "gomu gomu no fuusen (24f)", AvatarState.FALLING, listOf(4), frames24("balloon"), 42L, "24-frame @ 24fps iconic Gomu Gomu no Fuusen inflated round belly float"),
        CompanionPreviewAction("cheer", "shishishi cheer (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("cheer"), 42L, "24-frame @ 24fps joyous raised-fists pirate celebration"),
        CompanionPreviewAction("blush", "cheeky captain grin (24f)", AvatarState.CHEERING, listOf(47), frames24("blush"), 42L, "24-frame @ 24fps bashful pirate grin with warm sparkles"),
        CompanionPreviewAction("star_eyes", "treasure star eyes (24f)", AvatarState.CHEERING, listOf(48), frames24("star_eyes"), 42L, "24-frame @ 24fps sparkling golden 4-point star eyes"),
        CompanionPreviewAction("special", "Sun God Awakening Preview", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("special"), 42L, "24-frame @ 24fps signature Conqueror's Haki & Drums of Liberation surge"),
        // --- 8 Shared Signature & Gear 5 Transformation Actions @ 24fps ---
        CompanionPreviewAction("gear_5_transform", "Gear 5 Awakening Transform (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("gear_5_transform"), 42L, "24-frame @ 24fps sequential transformation from Base Straw Hat Luffy into cloud-white Sun God Nika Gear 5"),
        CompanionPreviewAction("gomu_gomu_pistol", "Gomu Gomu no Pistol (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("gomu_gomu_pistol"), 42L, "24-frame @ 24fps wind-up and elastic forward Gomu Gomu no Pistol punch"),
        CompanionPreviewAction("gomu_gomu_gatling", "Gomu Gomu no Gatling (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("gomu_gomu_gatling"), 42L, "24-frame @ 24fps rapid multi-fist rubber Gatling barrage with speed streaks"),
        CompanionPreviewAction("conquerors_haki", "Supreme King Haki Burst (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("conquerors_haki"), 42L, "24-frame @ 24fps Conqueror's Haki stance with crimson-black lightning arcs"),
        CompanionPreviewAction("straw_hat_tip", "Straw Hat Captain Vow (24f)", AvatarState.IDLE, listOf(1, 47), frames24("straw_hat_tip"), 42L, "24-frame @ 24fps iconic hand gripping straw hat brim with fearless grin"),
        CompanionPreviewAction("drums_of_liberation", "Drums of Liberation (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("drums_of_liberation"), 42L, "24-frame @ 24fps rhythmic heartbeat laugh pulse with liberating soundwaves"),
        CompanionPreviewAction("bajrang_dawn_punch", "Colossal Haki Bajrang Fist (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("bajrang_dawn_punch"), 42L, "24-frame @ 24fps overhead Armament Haki giant fist wind-up and ground shockwave"),
        CompanionPreviewAction("pirate_banquet_toast", "Pirate Banquet Kanpai (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("pirate_banquet_toast"), 42L, "24-frame @ 24fps raising overflowing wooden pirate mug in celebratory toast")
    )

    private fun luffyGear524FpsActions(): List<CompanionPreviewAction> = listOf(
        // --- 21 Canonical Shimeji Locomotion, Physics & Emote Actions @ 24fps (100% Key Parity with Base Luffy 24fps) ---
        CompanionPreviewAction("idle", "sun god nika bounce (24f)", AvatarState.IDLE, listOf(1), frames24("idle"), 42L, "24-frame @ 24fps awakened Gear 5 cloud-white flame hair & hagoromo steam-cloud idle poise"),
        CompanionPreviewAction("walk", "nika rubber strut (24f)", AvatarState.WALKING, listOf(2, 3), frames24("walk"), 42L, "24-frame @ 24fps bouncy Sun God Nika opposing-leg stride facing left"),
        CompanionPreviewAction("run", "toon-force sky sprint (24f)", AvatarState.WALKING, listOf(2, 3), frames24("run"), 42L, "24-frame @ 24fps joyful Gear 5 sprint with trailing white steam-cloud scarf"),
        CompanionPreviewAction("dash", "lightning nika dash (24f)", AvatarState.WALKING, listOf(2, 3), frames24("dash"), 42L, "24-frame @ 24fps high-speed Sun God burst dash with cel motion smears"),
        CompanionPreviewAction("sit", "cloud laugh sit (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("sit"), 42L, "24-frame @ 24fps cross-legged joyful Sun God Nika laugh rest"),
        CompanionPreviewAction("meat", "nika meat chomp (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat"), 42L, "24-frame @ 24fps Gear 5 chomping giant bone-in pirate meat"),
        CompanionPreviewAction("meat_feast", "sun god banquet feast (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat_feast"), 42L, "24-frame @ 24fps ecstatic Gear 5 meat feast with violet-gold Nika sparkles"),
        CompanionPreviewAction("sleep", "cloud-pillow nap (24f)", AvatarState.IDLE, listOf(33), frames24("sleep"), 42L, "24-frame @ 24fps curled nap atop a fluffy white Nika cloud pillow with rising Zzzs"),
        CompanionPreviewAction("jump", "sun god moon leap (24f)", AvatarState.CHEERING, listOf(26, 27, 28, 29), frames24("jump"), 42L, "24-frame @ 24fps iconic Sun God Nika mid-air silhouette laugh leap"),
        CompanionPreviewAction("fall", "cloud-scarf freefall (24f)", AvatarState.FALLING, listOf(4, 22, 18, 19), frames24("fall"), 42L, "24-frame @ 24fps buoyant Gear 5 descent with streaming hagoromo clouds"),
        CompanionPreviewAction("landing", "rubber ground bounce (24f)", AvatarState.FALLING, listOf(18, 19, 18), frames24("landing"), 42L, "24-frame @ 24fps elastic rubberized floor bounce and violet Nika shockwave"),
        CompanionPreviewAction("climb", "cloud wall climb (24f)", AvatarState.CLIMBING_WALL, listOf(12, 13, 14, 13), frames24("climb"), 42L, "24-frame @ 24fps vertical screen-edge wall climb in Gear 5"),
        CompanionPreviewAction("crawl", "nika rubber scurry (24f)", AvatarState.WALKING, listOf(20, 21), frames24("crawl"), 42L, "24-frame @ 24fps playful low rubber scurry across the floor"),
        CompanionPreviewAction("ceiling", "sky-walk ceiling hang (24f)", AvatarState.CEILING_WALK, listOf(23, 24, 25, 24), frames24("ceiling"), 42L, "24-frame @ 24fps overhead ceiling grip and Nika swing traverse"),
        CompanionPreviewAction("peek", "nika grin peek (24f)", AvatarState.CLIMBING_WALL, listOf(15, 16, 17, 16), frames24("peek"), 42L, "24-frame @ 24fps playful Sun God lean-out peek from screen edge"),
        CompanionPreviewAction("dragged", "toon dangle swing (24f)", AvatarState.DRAGGED, listOf(5, 6, 7, 8, 9, 10), frames24("dragged"), 42L, "24-frame @ 24fps carefree rubberized pendulum dangle from cursor grip"),
        CompanionPreviewAction("balloon", "gear 5 giant fuusen (24f)", AvatarState.FALLING, listOf(4), frames24("balloon"), 42L, "24-frame @ 24fps inflated cloud-white Gear 5 Gomu Gomu no Fuusen belly float"),
        CompanionPreviewAction("cheer", "ahahahaha joy leap (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("cheer"), 42L, "24-frame @ 24fps unstoppable Sun God Nika laughter and celebration"),
        CompanionPreviewAction("blush", "radiant nika grin (24f)", AvatarState.CHEERING, listOf(47), frames24("blush"), 42L, "24-frame @ 24fps glowing joyful Nika smile with violet-gold sparkles"),
        CompanionPreviewAction("star_eyes", "cosmic toon star eyes (24f)", AvatarState.CHEERING, listOf(48), frames24("star_eyes"), 42L, "24-frame @ 24fps dazzling star-eyed Sun God amazement"),
        CompanionPreviewAction("special", "Peak Sun God Nika", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("special"), 42L, "24-frame @ 24fps peak Drums of Liberation & Conqueror's Haki awakening showcase"),
        // --- 8 Shared Signature & Gear 5 Transformation Actions @ 24fps ---
        CompanionPreviewAction("gear_5_transform", "Sun God Awakening Toggle (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("gear_5_transform"), 42L, "24-frame @ 24fps full Sun God Nika Gear 5 awakening surge and reversible Base Luffy toggle"),
        CompanionPreviewAction("gomu_gomu_pistol", "Gomu Gomu no Dawn Pistol (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("gomu_gomu_pistol"), 42L, "24-frame @ 24fps cloud-swirled forward Gomu Gomu no Dawn Pistol punch"),
        CompanionPreviewAction("gomu_gomu_gatling", "Gomu Gomu no Dawn Gatling (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("gomu_gomu_gatling"), 42L, "24-frame @ 24fps ultra-rapid Gear 5 Dawn Gatling fist storm"),
        CompanionPreviewAction("conquerors_haki", "Awakened Haki Lightning (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("conquerors_haki"), 42L, "24-frame @ 24fps Gear 5 Supreme King Haki violet-crimson lightning burst"),
        CompanionPreviewAction("straw_hat_tip", "Sun God Captain Salute (24f)", AvatarState.IDLE, listOf(1, 47), frames24("straw_hat_tip"), 42L, "24-frame @ 24fps Gear 5 triumphant chest-beat and captain grin"),
        CompanionPreviewAction("drums_of_liberation", "Drums of Liberation Peak (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("drums_of_liberation"), 42L, "24-frame @ 24fps peak heartbeat rhythm of the Warrior of Liberation"),
        CompanionPreviewAction("bajrang_dawn_punch", "Gomu Gomu no Bajrang Gun (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("bajrang_dawn_punch"), 42L, "24-frame @ 24fps colossal island-sized Haki Bajrang Gun overhead smash"),
        CompanionPreviewAction("pirate_banquet_toast", "Nika Liberation Toast (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("pirate_banquet_toast"), 42L, "24-frame @ 24fps overflowing pirate mug Kanpai toast under cloud-white aura")
    )

    private fun reiAyanami24FpsActions(): List<CompanionPreviewAction> = listOf(
        // --- 21 Canonical Shimeji Locomotion, Physics & Emote Actions @ 24fps ---
        CompanionPreviewAction("idle", "nerv plugsuit poise (24f)", AvatarState.IDLE, listOf(1), frames24("idle"), 42L, "24-frame @ 24fps serene breathing stance in sleek mostly-black NERV 00 plugsuit with warm orange and crisp white accents"),
        CompanionPreviewAction("walk", "geofront stride (24f)", AvatarState.WALKING, listOf(2, 3), frames24("walk"), 42L, "24-frame @ 24fps alternating LEFT-then-RIGHT lead-foot NERV pilot walk cycle"),
        CompanionPreviewAction("run", "sortie alert sprint (24f)", AvatarState.WALKING, listOf(2, 3), frames24("run"), 42L, "24-frame @ 24fps alternating lead-foot First Children sortie sprint with airborne flight phases"),
        CompanionPreviewAction("dash", "a.t. impulse dash (24f)", AvatarState.WALKING, listOf(2, 3), frames24("dash"), 42L, "24-frame @ 24fps rapid NERV launch dash with cel motion smears"),
        CompanionPreviewAction("sit", "quiet plugsuit rest (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("sit"), 42L, "24-frame @ 24fps quietly seated hugging knees in mostly-black NERV 00 plugsuit with orange and white accents"),
        CompanionPreviewAction("meat", "garlic ramen (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat"), 42L, "24-frame @ 24fps savoring steaming vegetarian garlic ramen without pork"),
        CompanionPreviewAction("meat_feast", "garlic ramen feast (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat_feast"), 42L, "24-frame @ 24fps warm rosy-cheeked garlic ramen feast with golden sparkles"),
        CompanionPreviewAction("sleep", "lcl slumber (24f)", AvatarState.IDLE, listOf(33), frames24("sleep"), 42L, "24-frame @ 24fps peaceful curled plugsuit sleep with drifting ice-blue Zzzs"),
        CompanionPreviewAction("jump", "zero-g lunar leap (24f)", AvatarState.CHEERING, listOf(26, 27, 28, 29), frames24("jump"), 42L, "24-frame @ 24fps weightless lunar leap in black-orange-white NERV 00 plugsuit"),
        CompanionPreviewAction("fall", "moonlight descent (24f)", AvatarState.FALLING, listOf(4, 22, 18, 19), frames24("fall"), 42L, "24-frame @ 24fps serene airborne descent with ice-blue and amber LCL streamlines"),
        CompanionPreviewAction("landing", "a.t. cushioned landing (24f)", AvatarState.FALLING, listOf(18, 19, 18), frames24("landing"), 42L, "24-frame @ 24fps soft knee-bend touchdown and ice-blue ripple ring"),
        CompanionPreviewAction("climb", "cage gantry climb (24f)", AvatarState.CLIMBING_WALL, listOf(12, 13, 14, 13), frames24("climb"), 42L, "24-frame @ 24fps vertical screen-edge Eva cage gantry climb"),
        CompanionPreviewAction("crawl", "plugsuit crawl (24f)", AvatarState.WALKING, listOf(20, 21), frames24("crawl"), 42L, "24-frame @ 24fps low tactical plugsuit crawl across the floor"),
        CompanionPreviewAction("ceiling", "geofront ceiling hang (24f)", AvatarState.CEILING_WALK, listOf(23, 24, 25, 24), frames24("ceiling"), 42L, "24-frame @ 24fps overhead ceiling grip and graceful sway"),
        CompanionPreviewAction("peek", "stoic corner peek (24f)", AvatarState.CLIMBING_WALL, listOf(15, 16, 17, 16), frames24("peek"), 42L, "24-frame @ 24fps quiet crimson-eyed lean-in peek touching A10 headset"),
        CompanionPreviewAction("dragged", "deadpan dangle (24f)", AvatarState.DRAGGED, listOf(5, 6, 7, 8, 9, 10), frames24("dragged"), 42L, "24-frame @ 24fps adorable deadpan pendulum dangle from cursor grip"),
        CompanionPreviewAction("balloon", "fly me to the moon float (24f)", AvatarState.FALLING, listOf(4), frames24("balloon"), 42L, "24-frame @ 24fps weightless zero-G moonlight levitation descent"),
        CompanionPreviewAction("cheer", "gentle smile cheer (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("cheer"), 42L, "24-frame @ 24fps rare warm smile celebration with LCL starlight"),
        CompanionPreviewAction("blush", "warm rosy blush (24f)", AvatarState.CHEERING, listOf(47), frames24("blush"), 42L, "24-frame @ 24fps soft rosy blush and gentle smile"),
        CompanionPreviewAction("star_eyes", "synchro starlight (24f)", AvatarState.CHEERING, listOf(48), frames24("star_eyes"), 42L, "24-frame @ 24fps luminous crimson-and-ice-blue synchro awe"),
        CompanionPreviewAction("special", "Entry Plug Boarding", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("special"), 42L, "24-frame @ 24fps sustained Evangelion Entry Plug pilot chair boarding & Unit-00 synchronization"),
        // --- 8 Signature Evangelion Unit-00 & First Children Solo Actions @ 24fps ---
        CompanionPreviewAction("eva_entry_plug_boarding", "Evangelion Entry Plug Boarding (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("eva_entry_plug_boarding"), 42L, "24-frame @ 24fps sustained NERV Entry Plug pilot chair boarding, canopy seal, and golden LCL synchronization"),
        CompanionPreviewAction("eva_unit00_launch", "Evangelion Unit-00 Launch (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("eva_unit00_launch"), 42L, "24-frame @ 24fps sustained Entry Plug pilot chair cockpit surge with towering Prototype Evangelion Unit-00 launch"),
        CompanionPreviewAction("at_field_barrier", "Octagonal A.T. Field Barrier (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("at_field_barrier"), 42L, "24-frame @ 24fps projecting concentric glowing amber-gold octagonal A.T. Field barrier waves"),
        CompanionPreviewAction("lance_of_longinus_throw", "Lance of Longinus Throw (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("lance_of_longinus_throw"), 42L, "24-frame @ 24fps wielding and hurling the crimson double-helical Lance of Longinus"),
        CompanionPreviewAction("lcl_synchro_calibration", "LCL A10 Synchro Calibration (24f)", AvatarState.IDLE, listOf(1, 38, 39), frames24("lcl_synchro_calibration"), 42L, "24-frame @ 24fps sustained Entry Plug pilot chair LCL immersion and A10 neural harmonics calibration"),
        CompanionPreviewAction("gendos_glasses_memory", "Treasured Glasses Memory (24f)", AvatarState.IDLE, listOf(1, 47), frames24("gendos_glasses_memory"), 42L, "24-frame @ 24fps tenderly holding orange-tinted glasses to chest with a soft memory smile"),
        CompanionPreviewAction("rei_warm_smile", "Rare Warm Smile (24f)", AvatarState.CHEERING, listOf(47, 48), frames24("rei_warm_smile"), 42L, "24-frame @ 24fps iconic heartfelt warm smile with rosy cheeks and starlight motes"),
        CompanionPreviewAction("moonlight_zero_g_float", "Fly Me to the Moon Float (24f)", AvatarState.CHEERING, listOf(4, 42, 43), frames24("moonlight_zero_g_float"), 42L, "24-frame @ 24fps serene zero-G lunar levitation surrounded by pale ice-blue starlight")
    )

    private fun antigravityWitch24FpsActions(): List<CompanionPreviewAction> = listOf(
        // --- 21 Canonical Shimeji Locomotion, Physics & Emote Actions @ 24fps ---
        CompanionPreviewAction("idle", "zero-g witch poise (24f)", AvatarState.IDLE, listOf(1), frames24("idle"), 42L, "24-frame @ 24fps teasing contrapposto sway in hatless dark waves and sleek black/navy bodysuit with orange & white accents"),
        CompanionPreviewAction("walk", "confident bodysuit strut (24f)", AvatarState.WALKING, listOf(2, 3), frames24("walk"), 42L, "24-frame @ 24fps alternating LEFT-then-RIGHT lead-foot runway walk cycle"),
        CompanionPreviewAction("run", "cyber witch sprint (24f)", AvatarState.WALKING, listOf(2, 3), frames24("run"), 42L, "24-frame @ 24fps alternating lead-foot high-speed sprint with genuine airborne flight frames"),
        CompanionPreviewAction("dash", "zero-g hex impulse dash (24f)", AvatarState.WALKING, listOf(2, 3), frames24("dash"), 42L, "24-frame @ 24fps rapid cyber-witch burst dash with cel motion smears"),
        CompanionPreviewAction("sit", "flirty crossed-leg lounge (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("sit"), 42L, "24-frame @ 24fps cute teasing crossed-leg lounge in sleek black-navy-orange bodysuit"),
        CompanionPreviewAction("meat", "starlight boba sip (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat"), 42L, "24-frame @ 24fps sipping glowing amber starlight boba elixir with a playful wink"),
        CompanionPreviewAction("meat_feast", "starlight elixir feast (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat_feast"), 42L, "24-frame @ 24fps sustained enchanted boba elixir feast with warm golden-rose sparkles"),
        CompanionPreviewAction("sleep", "curled zero-g nap (24f)", AvatarState.IDLE, listOf(33), frames24("sleep"), 42L, "24-frame @ 24fps cozy curled sleep amidst dark waves with golden Zzzs"),
        CompanionPreviewAction("jump", "witchy starlight leap (24f)", AvatarState.CHEERING, listOf(26, 27, 28, 29), frames24("jump"), 42L, "24-frame @ 24fps buoyant zero-G leap in form-fitting cyber-witch bodysuit"),
        CompanionPreviewAction("fall", "weightless hex glide (24f)", AvatarState.FALLING, listOf(4, 22, 18, 19), frames24("fall"), 42L, "24-frame @ 24fps graceful airborne descent with flowing dark hair and amber streamlines"),
        CompanionPreviewAction("landing", "hex-circle touchdown (24f)", AvatarState.FALLING, listOf(18, 19, 18), frames24("landing"), 42L, "24-frame @ 24fps cushioned knee-bend touchdown with glowing orange rune ripple"),
        CompanionPreviewAction("climb", "cyber wall scale (24f)", AvatarState.CLIMBING_WALL, listOf(12, 13, 14, 13), frames24("climb"), 42L, "24-frame @ 24fps playful screen-edge wall climb looking back over shoulder"),
        CompanionPreviewAction("crawl", "feline floor prowl (24f)", AvatarState.WALKING, listOf(20, 21), frames24("crawl"), 42L, "24-frame @ 24fps teasing feline floor crawl in sleek black/navy bodysuit"),
        CompanionPreviewAction("ceiling", "zero-g ceiling swing (24f)", AvatarState.CEILING_WALK, listOf(23, 24, 25, 24), frames24("ceiling"), 42L, "24-frame @ 24fps weightless ceiling hang and playful sway"),
        CompanionPreviewAction("peek", "flirty screen-edge peek (24f)", AvatarState.CLIMBING_WALL, listOf(15, 16, 17, 16), frames24("peek"), 42L, "24-frame @ 24fps teasing lean-out peek with amber wink"),
        CompanionPreviewAction("dragged", "playful cursor dangle (24f)", AvatarState.DRAGGED, listOf(5, 6, 7, 8, 9, 10), frames24("dragged"), 42L, "24-frame @ 24fps cute pouting pendulum dangle from cursor grip"),
        CompanionPreviewAction("balloon", "zero-g starlight float (24f)", AvatarState.FALLING, listOf(4), frames24("balloon"), 42L, "24-frame @ 24fps weightless antigravity descent with sparkling amber motes"),
        CompanionPreviewAction("cheer", "spellbound victory cheer (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("cheer"), 42L, "24-frame @ 24fps joyful raised-arms celebration with glowing hex stars"),
        CompanionPreviewAction("blush", "shy witch blush (24f)", AvatarState.CHEERING, listOf(47), frames24("blush"), 42L, "24-frame @ 24fps flustered rosy-cheeked smile touching face"),
        CompanionPreviewAction("star_eyes", "arcane starlight eyes (24f)", AvatarState.CHEERING, listOf(48), frames24("star_eyes"), 42L, "24-frame @ 24fps dazzling golden 4-point star eyes"),
        CompanionPreviewAction("special", "Zero-G Hover Wand", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("special"), 42L, "24-frame @ 24fps sustained side-saddle flight atop her glowing black-and-orange zero-G hover wand"),
        // --- 10 Signature Teasing, Flirty & Android-Witch Solo Actions @ 24fps ---
        CompanionPreviewAction("blow_hex_kiss", "Blow Enchanted Hex Kiss (24f)", AvatarState.CHEERING, listOf(47, 48), frames24("blow_hex_kiss"), 42L, "24-frame @ 24fps blowing a warm rose-coral & gold enchanted heart kiss with a flirty wink"),
        CompanionPreviewAction("teasing_beckon_sway", "Teasing Come-Hither Sway (24f)", AvatarState.CHEERING, listOf(42, 43, 47), frames24("teasing_beckon_sway"), 42L, "24-frame @ 24fps confident hip sway and playful come-hither finger beckon"),
        CompanionPreviewAction("hex_sigil_cast", "Amber Hex-Sigil Cast (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("hex_sigil_cast"), 42L, "24-frame @ 24fps sustained geometric amber-orange rune mandala spellcasting"),
        CompanionPreviewAction("zero_g_hover_wand", "Zero-G Hover Wand Flight (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("zero_g_hover_wand"), 42L, "24-frame @ 24fps sustained side-saddle levitation on her cyber-broom hover wand"),
        CompanionPreviewAction("holo_cauldron_brew", "Holo-Cauldron & Grimoire Brew (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("holo_cauldron_brew"), 42L, "24-frame @ 24fps sustained liquid-starlight cyber-cauldron stirring beside a floating open grimoire"),
        CompanionPreviewAction("cyber_cat_familiar", "Cyber-Cat Familiar Cuddle (24f)", AvatarState.CHEERING, listOf(42, 43, 47), frames24("cyber_cat_familiar"), 42L, "24-frame @ 24fps sustained cuddle with her sleek black-and-orange android black-cat familiar"),
        CompanionPreviewAction("antigravity_snap_float", "Antigravity Finger-Snap Float (24f)", AvatarState.CHEERING, listOf(4, 38, 39), frames24("antigravity_snap_float"), 42L, "24-frame @ 24fps sustained weightless orbital ring levitation after a playful finger snap"),
        CompanionPreviewAction("flirty_hair_flip", "Dark Waves Hair Flip (24f)", AvatarState.CHEERING, listOf(42, 47, 48), frames24("flirty_hair_flip"), 42L, "24-frame @ 24fps tossing hatless dark midnight waves over her shoulder with a charming smile"),
        CompanionPreviewAction("android_overheat_blush", "Android Core Overheat Blush (24f)", AvatarState.CHEERING, listOf(47, 48), frames24("android_overheat_blush"), 42L, "24-frame @ 24fps flustered cyber-core thermal blush when teased back"),
        CompanionPreviewAction("grand_arcana_ritual", "Grand Arcana Astrolabe Ritual (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("grand_arcana_ritual"), 42L, "24-frame @ 24fps sustained full-power golden astrolabe & arcane celestial ring invocation")
    )

    private fun ghostshell24FpsActions(): List<CompanionPreviewAction> = listOf(
        CompanionPreviewAction("idle", "mech pilot stance (24f)", AvatarState.IDLE, listOf(1), frames24("idle"), 42L, "24-frame @ 24fps sleek mech pilot stance with teal neural sync core pulse"),
        CompanionPreviewAction("walk", "tactical mech stride (24f)", AvatarState.WALKING, listOf(2, 3), frames24("walk"), 42L, "24-frame @ 24fps smooth forward bipedal mech stride"),
        CompanionPreviewAction("run", "cyber sprint (24f)", AvatarState.WALKING, listOf(2, 3), frames24("run"), 42L, "24-frame @ 24fps high-speed thruster-boosted sprint"),
        CompanionPreviewAction("dash", "thruster dash (24f)", AvatarState.WALKING, listOf(2, 3), frames24("dash"), 42L, "24-frame @ 24fps rapid forward impulse boost"),
        CompanionPreviewAction("sit", "standby recharge (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("sit"), 42L, "24-frame @ 24fps grounded standby recharge pose"),
        CompanionPreviewAction("meat", "energy cell absorb (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat"), 42L, "24-frame @ 24fps tactical power recharge snack"),
        CompanionPreviewAction("meat_feast", "core overload banquet (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat_feast"), 42L, "24-frame @ 24fps sustained neural-link power boost banquet"),
        CompanionPreviewAction("sleep", "deep sleep standby (24f)", AvatarState.IDLE, listOf(33), frames24("sleep"), 42L, "24-frame @ 24fps low-power sleep mode with gentle teal LED glow"),
        CompanionPreviewAction("jump", "hydraulic leap (24f)", AvatarState.CHEERING, listOf(26, 27, 28, 29), frames24("jump"), 42L, "24-frame @ 24fps high-altitude hydraulic jump"),
        CompanionPreviewAction("fall", "orbital descent (24f)", AvatarState.FALLING, listOf(4, 22, 18, 19), frames24("fall"), 42L, "24-frame @ 24fps aerodynamic descent with particle trails"),
        CompanionPreviewAction("landing", "impact absorption (24f)", AvatarState.FALLING, listOf(18, 19, 18), frames24("landing"), 42L, "24-frame @ 24fps 3-point cushioned superhero landing"),
        CompanionPreviewAction("climb", "surface scale (24f)", AvatarState.CLIMBING_WALL, listOf(12, 13, 14, 13), frames24("climb"), 42L, "24-frame @ 24fps magnetic clamp wall ascent"),
        CompanionPreviewAction("crawl", "stealth crawl (24f)", AvatarState.WALKING, listOf(20, 21), frames24("crawl"), 42L, "24-frame @ 24fps low-profile stealth patrol crawl"),
        CompanionPreviewAction("ceiling", "inverted ceiling clamp (24f)", AvatarState.CEILING_WALK, listOf(23, 24, 25, 24), frames24("ceiling"), 42L, "24-frame @ 24fps magnetic ceiling traversal"),
        CompanionPreviewAction("peek", "reconnaissance peek (24f)", AvatarState.CLIMBING_WALL, listOf(15, 16, 17, 16), frames24("peek"), 42L, "24-frame @ 24fps edge sensor scan and peek"),
        CompanionPreviewAction("dragged", "inertial suspension (24f)", AvatarState.DRAGGED, listOf(5, 6, 7, 8, 9, 10), frames24("dragged"), 42L, "24-frame @ 24fps cursor suspension physics"),
        CompanionPreviewAction("balloon", "anti-grav float (24f)", AvatarState.FALLING, listOf(4), frames24("balloon"), 42L, "24-frame @ 24fps zero-g hover drift"),
        CompanionPreviewAction("cheer", "mission success cheer (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("cheer"), 42L, "24-frame @ 24fps celebratory victory emote"),
        CompanionPreviewAction("blush", "system heat blush (24f)", AvatarState.CHEERING, listOf(47), frames24("blush"), 42L, "24-frame @ 24fps glowing core blush emote"),
        CompanionPreviewAction("star_eyes", "neural sync sparkle (24f)", AvatarState.CHEERING, listOf(48), frames24("star_eyes"), 42L, "24-frame @ 24fps visor optical sparkle"),
        CompanionPreviewAction("special", "Cockpit Deploy Sync (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("deploy"), 42L, "24-frame @ 24fps Ghost cockpit dive and neural sync sequence"),
        CompanionPreviewAction("deploy", "Ghost Cockpit Deploy (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("deploy"), 42L, "24-frame @ 24fps Ghost deploying into mech chassis"),
        CompanionPreviewAction("wave", "GhostShell Wave (24f)", AvatarState.CHEERING, listOf(42, 43), frames24("wave"), 42L, "24-frame @ 24fps friendly greeting wave")
    )

    private fun ghostshellGhost24FpsActions(): List<CompanionPreviewAction> = listOf(
        CompanionPreviewAction("idle", "spirit drift (24f)", AvatarState.IDLE, listOf(1), frames24("idle"), 42L, "24-frame @ 24fps buoyant ethereal spirit hover"),
        CompanionPreviewAction("walk", "floating glide (24f)", AvatarState.WALKING, listOf(2, 3), frames24("walk"), 42L, "24-frame @ 24fps weightless spectral glide"),
        CompanionPreviewAction("run", "ethereal dash (24f)", AvatarState.WALKING, listOf(2, 3), frames24("run"), 42L, "24-frame @ 24fps swift spectral rush with trailing spirit mist"),
        CompanionPreviewAction("dash", "phantom burst (24f)", AvatarState.WALKING, listOf(2, 3), frames24("dash"), 42L, "24-frame @ 24fps instantaneous spirit phase dash"),
        CompanionPreviewAction("sit", "spirit bob (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("sit"), 42L, "24-frame @ 24fps gentle hovering seated meditation"),
        CompanionPreviewAction("meat", "ectoplasm sip (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat"), 42L, "24-frame @ 24fps absorbing spectral energy motes"),
        CompanionPreviewAction("meat_feast", "spectral banquet (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat_feast"), 42L, "24-frame @ 24fps swirling aura spirit feast"),
        CompanionPreviewAction("sleep", "dormant mist sleep (24f)", AvatarState.IDLE, listOf(33), frames24("sleep"), 42L, "24-frame @ 24fps curled-up translucent mist nap"),
        CompanionPreviewAction("jump", "ethereal levitation leap (24f)", AvatarState.CHEERING, listOf(26, 27, 28, 29), frames24("jump"), 42L, "24-frame @ 24fps bouncy spectral levitation burst"),
        CompanionPreviewAction("fall", "floating descent (24f)", AvatarState.FALLING, listOf(4, 22, 18, 19), frames24("fall"), 42L, "24-frame @ 24fps feather-light mist descent"),
        CompanionPreviewAction("landing", "mist cushion (24f)", AvatarState.FALLING, listOf(18, 19, 18), frames24("landing"), 42L, "24-frame @ 24fps gentle ripple touchdown"),
        CompanionPreviewAction("climb", "wall phase climb (24f)", AvatarState.CLIMBING_WALL, listOf(12, 13, 14, 13), frames24("climb"), 42L, "24-frame @ 24fps drifting vertically along walls"),
        CompanionPreviewAction("crawl", "floor glide (24f)", AvatarState.WALKING, listOf(20, 21), frames24("crawl"), 42L, "24-frame @ 24fps low skimming spirit crawl"),
        CompanionPreviewAction("ceiling", "ceiling drift (24f)", AvatarState.CEILING_WALK, listOf(23, 24, 25, 24), frames24("ceiling"), 42L, "24-frame @ 24fps skimming upside down against the ceiling"),
        CompanionPreviewAction("peek", "curious spook peek (24f)", AvatarState.CLIMBING_WALL, listOf(15, 16, 17, 16), frames24("peek"), 42L, "24-frame @ 24fps peeking out from screen edge with cute ghostly boo"),
        CompanionPreviewAction("dragged", "spectral pull (24f)", AvatarState.DRAGGED, listOf(5, 6, 7, 8, 9, 10), frames24("dragged"), 42L, "24-frame @ 24fps wispy mist deformation under cursor drag"),
        CompanionPreviewAction("balloon", "buoyant spirit float (24f)", AvatarState.FALLING, listOf(4), frames24("balloon"), 42L, "24-frame @ 24fps drifting serenely in the breeze"),
        CompanionPreviewAction("cheer", "spook cheer (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("cheer"), 42L, "24-frame @ 24fps joyful double-hand spirit dance"),
        CompanionPreviewAction("blush", "rosy mist blush (24f)", AvatarState.CHEERING, listOf(47), frames24("blush"), 42L, "24-frame @ 24fps bashful pink glow inside white spirit"),
        CompanionPreviewAction("star_eyes", "spectral sparkle eyes (24f)", AvatarState.CHEERING, listOf(48), frames24("star_eyes"), 42L, "24-frame @ 24fps sparkling starry teal eyes"),
        CompanionPreviewAction("special", "Suit Up Into Shell (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("deploy"), 42L, "24-frame @ 24fps diving into GhostShell mech armor"),
        CompanionPreviewAction("deploy", "Suit Up Into Shell (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("deploy"), 42L, "24-frame @ 24fps diving into GhostShell mech armor"),
        CompanionPreviewAction("wave", "Ghost Wave (24f)", AvatarState.CHEERING, listOf(42, 43), frames24("wave"), 42L, "24-frame @ 24fps cheerful ghostly wave")
    )

    private fun raven24FpsActions(): List<CompanionPreviewAction> = listOf(
        // --- 21 Canonical Shimeji Locomotion, Physics & Emote Actions @ 24fps ---
        CompanionPreviewAction("idle", "seductive azarath poise (24f)", AvatarState.IDLE, listOf(1), frames24("idle"), 42L, "24-frame @ 24fps seductive contrapposto sway in obsidian high-cut leotard, royal-indigo cloak, and crimson forehead chakra"),
        CompanionPreviewAction("walk", "sultry catwalk stride (24f)", AvatarState.WALKING, listOf(2, 3), frames24("walk"), 42L, "24-frame @ 24fps alternating LEFT-then-RIGHT thigh-high heeled catwalk stride"),
        CompanionPreviewAction("run", "shadow-burst sprint (24f)", AvatarState.WALKING, listOf(2, 3), frames24("run"), 42L, "24-frame @ 24fps alternating lead-foot sprint with airborne telekinetic flight phases"),
        CompanionPreviewAction("dash", "azarath shadow dash (24f)", AvatarState.WALKING, listOf(2, 3), frames24("dash"), 42L, "24-frame @ 24fps high-speed dark-soul burst dash with cel motion smears"),
        CompanionPreviewAction("sit", "seductive crossed-leg sit (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("sit"), 42L, "24-frame @ 24fps sultry crossed-leg lounge with fingertip resting teasingly on glossy plum lip"),
        CompanionPreviewAction("meat", "azarath herbal tea sip (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat"), 42L, "24-frame @ 24fps sipping steaming enchanted Azarath chamomile herbal tea"),
        CompanionPreviewAction("meat_feast", "enchanted tea ritual (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat_feast"), 42L, "24-frame @ 24fps sustained enchanted herbal tea ritual with amethyst & crimson heart motes"),
        CompanionPreviewAction("sleep", "velvet cloak slumber (24f)", AvatarState.IDLE, listOf(33), frames24("sleep"), 42L, "24-frame @ 24fps curled sleep on her royal-indigo cloak with amethyst rune Zzzs"),
        CompanionPreviewAction("jump", "telekinetic soul leap (24f)", AvatarState.CHEERING, listOf(26, 27, 28, 29), frames24("jump"), 42L, "24-frame @ 24fps weightless dark-soul levitation leap"),
        CompanionPreviewAction("fall", "shadow-glide descent (24f)", AvatarState.FALLING, listOf(4, 22, 18, 19), frames24("fall"), 42L, "24-frame @ 24fps graceful telekinetic descent with amethyst & crimson streamlines"),
        CompanionPreviewAction("landing", "rune-ring touchdown (24f)", AvatarState.FALLING, listOf(18, 19, 18), frames24("landing"), 42L, "24-frame @ 24fps cushioned heeled touchdown with glowing amethyst shadow ripple"),
        CompanionPreviewAction("climb", "sultry wall scale (24f)", AvatarState.CLIMBING_WALL, listOf(12, 13, 14, 13), frames24("climb"), 42L, "24-frame @ 24fps vertical screen-edge wall climb glancing teasingly over her shoulder"),
        CompanionPreviewAction("crawl", "feline shadow prowl (24f)", AvatarState.WALKING, listOf(20, 21), frames24("crawl"), 42L, "24-frame @ 24fps sultry feline floor prowl in high-cut leotard and indigo cloak"),
        CompanionPreviewAction("ceiling", "inverted cloak hang (24f)", AvatarState.CEILING_WALK, listOf(23, 24, 25, 24), frames24("ceiling"), 42L, "24-frame @ 24fps playful zero-G ceiling hang with ankles crossed"),
        CompanionPreviewAction("peek", "teasing shadow-wink peek (24f)", AvatarState.CLIMBING_WALL, listOf(15, 16, 17, 16), frames24("peek"), 42L, "24-frame @ 24fps screen-edge lean-in peek with a blown shadow-heart wink"),
        CompanionPreviewAction("dragged", "unimpressed goth dangle (24f)", AvatarState.DRAGGED, listOf(5, 6, 7, 8, 9, 10), frames24("dragged"), 42L, "24-frame @ 24fps half-lidded unimpressed goth pout dangling from cursor grip"),
        CompanionPreviewAction("balloon", "azarath zero-g float (24f)", AvatarState.FALLING, listOf(4), frames24("balloon"), 42L, "24-frame @ 24fps weightless dark-soul telekinetic levitation descent"),
        CompanionPreviewAction("cheer", "dark-soul victory hop (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("cheer"), 42L, "24-frame @ 24fps confident celebratory levitation hop with amethyst & gold stars"),
        CompanionPreviewAction("blush", "empathetic goth blush (24f)", AvatarState.CHEERING, listOf(47), frames24("blush"), 42L, "24-frame @ 24fps flustered-teasing rosy blush touching cheek"),
        CompanionPreviewAction("star_eyes", "amethyst starlight gaze (24f)", AvatarState.CHEERING, listOf(48), frames24("star_eyes"), 42L, "24-frame @ 24fps sparkling 4-point amethyst & ruby-gold fascination"),
        CompanionPreviewAction("special", "Azarath Soul Levitate", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("special"), 42L, "24-frame @ 24fps sustained Azarath Metrion Zinthos levitation inside concentric arcane rune rings"),
        // --- 10 Signature Seductive, Teasing & DC Raven Azarath Solo Actions @ 24fps ---
        CompanionPreviewAction("shadow_blown_kiss", "Shadow-Heart Blown Kiss (24f)", AvatarState.CHEERING, listOf(47, 48), frames24("shadow_blown_kiss"), 42L, "24-frame @ 24fps leaning forward with hand on curvy hip, winking & blowing a glowing magenta-violet shadow heart"),
        CompanionPreviewAction("seductive_cape_tease", "Seductive Cloak Part Tease (24f)", AvatarState.IDLE, listOf(1, 47), frames24("seductive_cape_tease"), 42L, "24-frame @ 24fps parting her royal-indigo cloak in an hourglass S-curve with a half-lidded smirk"),
        CompanionPreviewAction("come_hither_finger_curl", "Come-Hither Finger Curl (24f)", AvatarState.CHEERING, listOf(42, 43, 47), frames24("come_hither_finger_curl"), 42L, "24-frame @ 24fps sultry crooked-finger beckon with glowing amethyst fingertip magic"),
        CompanionPreviewAction("over_shoulder_arch_wink", "Over-Shoulder Arch & Wink (24f)", AvatarState.IDLE, listOf(1, 47, 48), frames24("over_shoulder_arch_wink"), 42L, "24-frame @ 24fps 3/4 rear over-the-shoulder arched back glance and playful wink"),
        CompanionPreviewAction("floating_leg_cross_lounge", "Floating Shadow-Cloud Lounge (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("floating_leg_cross_lounge"), 42L, "24-frame @ 24fps sustained mid-air recline on a dark-violet shadow cloud crossing long legs"),
        CompanionPreviewAction("azarath_soul_levitate", "Azarath Metrion Zinthos (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("azarath_soul_levitate"), 42L, "24-frame @ 24fps sustained lotus-hover meditation inside rotating obsidian, amethyst & gold rune rings"),
        CompanionPreviewAction("dark_raven_familiar", "Four-Eyed Raven Familiar (24f)", AvatarState.CHEERING, listOf(42, 43, 47), frames24("dark_raven_familiar"), 42L, "24-frame @ 24fps sustained summoning of her four-eyed crimson-gaze spectral shadow raven familiar"),
        CompanionPreviewAction("grimoire_tease_read", "Levitating Azarath Grimoire (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("grimoire_tease_read"), 42L, "24-frame @ 24fps sustained telekinetic spellbook reading while peeking teasingly over fluttering pages"),
        CompanionPreviewAction("shadow_ribbon_beckon", "Sinuous Shadow-Ribbon Beckon (24f)", AvatarState.CHEERING, listOf(38, 39, 47), frames24("shadow_ribbon_beckon"), 42L, "24-frame @ 24fps sustained weaving of dark-obsidian & amethyst shadow ribbons around her silhouette"),
        CompanionPreviewAction("trigon_empathetic_blush", "Trigon Chakra Empathetic Blush (24f)", AvatarState.CHEERING, listOf(47, 48), frames24("trigon_empathetic_blush"), 42L, "24-frame @ 24fps flustered-teasing rosy blush as her crimson forehead chakra gem pulses warmly")
    )

    private fun kallen24FpsActions(): List<CompanionPreviewAction> = listOf(
        // --- 21 Canonical Shimeji Locomotion, Physics & Emote Actions @ 24fps ---
        CompanionPreviewAction("idle", "black knights ace poise (24f)", AvatarState.IDLE, listOf(1), frames24("idle"), 42L, "24-frame @ 24fps fierce confident breathing stance in Black Knights crimson-and-obsidian pilot plugsuit"),
        CompanionPreviewAction("walk", "q-1 sortie stride (24f)", AvatarState.WALKING, listOf(2, 3), frames24("walk"), 42L, "24-frame @ 24fps alternating LEFT-then-RIGHT lead-foot Black Knights ace pilot stride"),
        CompanionPreviewAction("run", "crimson ace sprint (24f)", AvatarState.WALKING, listOf(2, 3), frames24("run"), 42L, "24-frame @ 24fps alternating lead-foot high-speed sortie sprint with airborne flight phases"),
        CompanionPreviewAction("dash", "landspinner jet dash (24f)", AvatarState.WALKING, listOf(2, 3), frames24("dash"), 42L, "24-frame @ 24fps explosive crimson-gold thruster burst dash with cel motion smears"),
        CompanionPreviewAction("sit", "plugsuit hangar rest (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("sit"), 42L, "24-frame @ 24fps relaxed hangar edge sit in Black Knights pilot plugsuit"),
        CompanionPreviewAction("meat", "ashford yakisoba bun (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat"), 42L, "24-frame @ 24fps happily biting into a warm Ashford Academy yakisoba bread roll"),
        CompanionPreviewAction("meat_feast", "victory bento feast (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat_feast"), 42L, "24-frame @ 24fps sustained post-sortie yakisoba & hot dog feast with golden sparkles"),
        CompanionPreviewAction("sleep", "hangar off-duty nap (24f)", AvatarState.IDLE, listOf(33), frames24("sleep"), 42L, "24-frame @ 24fps peaceful curled plugsuit sleep with rising crimson-gold Zzzs"),
        CompanionPreviewAction("jump", "seiten booster leap (24f)", AvatarState.CHEERING, listOf(26, 27, 28, 29), frames24("jump"), 42L, "24-frame @ 24fps high-altitude pilot leap with crimson booster flare"),
        CompanionPreviewAction("fall", "sky sortie descent (24f)", AvatarState.FALLING, listOf(4, 22, 18, 19), frames24("fall"), 42L, "24-frame @ 24fps dynamic airborne descent with crimson & gold streamlines"),
        CompanionPreviewAction("landing", "three-point ace landing (24f)", AvatarState.FALLING, listOf(18, 19, 18), frames24("landing"), 42L, "24-frame @ 24fps cushioned knee-bend touchdown with crimson radiant shockwave"),
        CompanionPreviewAction("climb", "knightmare gantry climb (24f)", AvatarState.CLIMBING_WALL, listOf(12, 13, 14, 13), frames24("climb"), 42L, "24-frame @ 24fps vertical screen-edge hangar gantry climb"),
        CompanionPreviewAction("crawl", "resistance infiltrator crawl (24f)", AvatarState.WALKING, listOf(20, 21), frames24("crawl"), 42L, "24-frame @ 24fps agile low-profile resistance infiltration crawl"),
        CompanionPreviewAction("ceiling", "icari ceiling traverse (24f)", AvatarState.CEILING_WALK, listOf(23, 24, 25, 24), frames24("ceiling"), 42L, "24-frame @ 24fps athletic ceiling hang and hand-over-hand traverse"),
        CompanionPreviewAction("peek", "fierce recon peek (24f)", AvatarState.CLIMBING_WALL, listOf(15, 16, 17, 16), frames24("peek"), 42L, "24-frame @ 24fps sharp sapphire-eyed screen-edge recon peek and smirk"),
        CompanionPreviewAction("dragged", "flustered ace dangle (24f)", AvatarState.DRAGGED, listOf(5, 6, 7, 8, 9, 10), frames24("dragged"), 42L, "24-frame @ 24fps feisty tsundere pendulum dangle kicking pilot boots"),
        CompanionPreviewAction("balloon", "seiten energy-wing glide (24f)", AvatarState.FALLING, listOf(4), frames24("balloon"), 42L, "24-frame @ 24fps buoyant crimson-pink SEITEN Energy Wing hover descent"),
        CompanionPreviewAction("cheer", "black knights triumph (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("cheer"), 42L, "24-frame @ 24fps raised-fist Black Knights victory hop with crimson-gold sparks"),
        CompanionPreviewAction("blush", "stadtfeld tsundere blush (24f)", AvatarState.CHEERING, listOf(47), frames24("blush"), 42L, "24-frame @ 24fps flustered crimson-cheeked tsundere blush"),
        CompanionPreviewAction("star_eyes", "zero devotion sparkle (24f)", AvatarState.CHEERING, listOf(48), frames24("star_eyes"), 42L, "24-frame @ 24fps dazzling sapphire-and-gold starry-eyed inspiration"),
        CompanionPreviewAction("special", "Guren Cockpit Launch", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("special"), 42L, "24-frame @ 24fps sustained Guren Type-02 / SEITEN motorcycle-style cockpit boarding & launch"),
        // --- 8 Signature Kallen Kozuki & Guren SEITEN Solo Actions @ 24fps ---
        CompanionPreviewAction("guren_cockpit_boarding", "Guren SEITEN Cockpit Boarding (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("guren_cockpit_boarding"), 42L, "24-frame @ 24fps sustained forward-leaning Guren cockpit seat boarding and HUD synchronization"),
        CompanionPreviewAction("radiant_wave_surger", "Radiant Wave Surger Burst (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("radiant_wave_surger"), 42L, "24-frame @ 24fps sustained crimson-gold right-arm Guren Radiant Wave Surger claw energy eruption"),
        CompanionPreviewAction("guren_seiten_wings", "Guren SEITEN 8 Energy Wings (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("guren_seiten_wings"), 42L, "24-frame @ 24fps sustained mid-air levitation unfurling eight luminous crimson-rose SEITEN energy wings"),
        CompanionPreviewAction("slash_harken_anchor", "Slash Harken Wire Strike (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("slash_harken_anchor"), 42L, "24-frame @ 24fps sustained Guren chest/claw Slash Harken grapple cable launch and recoil"),
        CompanionPreviewAction("black_knights_salute", "Q-1 Black Knights Salute (24f)", AvatarState.IDLE, listOf(1, 47), frames24("black_knights_salute"), 42L, "24-frame @ 24fps crisp fist-over-heart Black Knights Ace Guard salute"),
        CompanionPreviewAction("ashford_tsundere_blush", "Ashford Dual-Persona Blush (24f)", AvatarState.CHEERING, listOf(47, 48), frames24("ashford_tsundere_blush"), 42L, "24-frame @ 24fps flustered tsundere glance-away blush when caught between Stadtfeld & Kozuki"),
        CompanionPreviewAction("knife_cqc_stance", "Ace Pilot CQC Knife Slash (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("knife_cqc_stance"), 42L, "24-frame @ 24fps lightning-fast tactical combat knife spin and crimson slash arc"),
        CompanionPreviewAction("victory_peace_wink", "Sortie Clear Peace Wink (24f)", AvatarState.CHEERING, listOf(42, 47, 48), frames24("victory_peace_wink"), 42L, "24-frame @ 24fps rare bright sapphire wink and V-sign after clearing the battlefield"),
        // --- 4 Pairwise Duo & 3 All-3 Trio Code Geass Group Actions @ 24fps ---
        CompanionPreviewAction("duo_kallen_zero_knight_oath", "Duo: Kallen × Zero Knight Oath (24f)", AvatarState.CHEERING, listOf(38, 39, 42, 47), frames24("duo_kallen_zero_knight_oath"), 42L, "24-frame @ 24fps pairwise Zero miracle cape & Kallen Q-1 Black Knights loyalty salute"),
        CompanionPreviewAction("duo_kallen_zero_tactical_sortie", "Duo: Kallen × Zero Tactical Sortie (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("duo_kallen_zero_tactical_sortie"), 42L, "24-frame @ 24fps pairwise Lelouch Shinkiro prism command & Kallen Radiant Wave Surger"),
        CompanionPreviewAction("duo_kallen_cc_pizza_tussle", "Duo: Kallen × C.C. Pizza Tussle (24f)", AvatarState.CHEERING, listOf(42, 47, 48), frames24("duo_kallen_cc_pizza_tussle"), 42L, "24-frame @ 24fps pairwise C.C. hugging Cheese-kun teasing flustered tsundere Kallen"),
        CompanionPreviewAction("duo_kallen_cc_crimson_witch_sortie", "Duo: Kallen × C.C. Crimson & Witch Sky (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("duo_kallen_cc_crimson_witch_sortie"), 42L, "24-frame @ 24fps pairwise airborne Kallen SEITEN Energy Wings & C.C. Geass levitation"),
        CompanionPreviewAction("trio_black_knights_command", "Trio: Black Knights Command Stage (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("trio_black_knights_command"), 42L, "24-frame @ 24fps all-3 Kallen, Zero & C.C. Black Knights V-formation command stage"),
        CompanionPreviewAction("trio_ashford_pizza_party", "Trio: Ashford Pizza & Tea Hangout (24f)", AvatarState.SITTING, listOf(11, 34, 35, 36), frames24("trio_ashford_pizza_party"), 42L, "24-frame @ 24fps all-3 Lelouch Earl Grey tea, C.C. Pizza Hut box & Kallen yakisoba bun hangout"),
        CompanionPreviewAction("trio_geass_miracle_finale", "Trio: Geass Miracle Airborne Finale (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("trio_geass_miracle_finale"), 42L, "24-frame @ 24fps all-3 Kallen SEITEN wings, Zero apex float & C.C. Geass miracle finale")
    )

    private fun cc24FpsActions(): List<CompanionPreviewAction> = listOf(
        // --- 21 Canonical Shimeji Locomotion, Physics & Emote Actions @ 24fps ---
        CompanionPreviewAction("idle", "immortal witch poise (24f)", AvatarState.IDLE, listOf(1), frames24("idle"), 42L, "24-frame @ 24fps enigmatic teasing sway with flowing lime-green hair and crimson Geass sigil"),
        CompanionPreviewAction("walk", "empress promenade (24f)", AvatarState.WALKING, listOf(2, 3), frames24("walk"), 42L, "24-frame @ 24fps alternating LEFT-then-RIGHT lead-foot graceful immortal witch walk"),
        CompanionPreviewAction("run", "phantom accomplice sprint (24f)", AvatarState.WALKING, listOf(2, 3), frames24("run"), 42L, "24-frame @ 24fps alternating lead-foot swift dash with streaming waist-length lime hair"),
        CompanionPreviewAction("dash", "geass rift dash (24f)", AvatarState.WALKING, listOf(2, 3), frames24("dash"), 42L, "24-frame @ 24fps crimson-gold Geass sigil impulse dash with cel motion smears"),
        CompanionPreviewAction("sit", "regal crossed-leg lounge (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("sit"), 42L, "24-frame @ 24fps serene crossed-leg empress lounge with golden-amber gaze"),
        CompanionPreviewAction("meat", "melty pizza slice (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat"), 42L, "24-frame @ 24fps happily savoring a hot melty extra-cheese pizza slice"),
        CompanionPreviewAction("meat_feast", "pizza hut supreme feast (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat_feast"), 42L, "24-frame @ 24fps sustained open pizza box banquet with blissful golden sparkles"),
        CompanionPreviewAction("sleep", "cheese-kun slumber (24f)", AvatarState.IDLE, listOf(33), frames24("sleep"), 42L, "24-frame @ 24fps curled peaceful sleep hugging plush Cheese-kun atop lime hair waves"),
        CompanionPreviewAction("jump", "c's world float leap (24f)", AvatarState.CHEERING, listOf(26, 27, 28, 29), frames24("jump"), 42L, "24-frame @ 24fps weightless ethereal leap with crimson Geass motes"),
        CompanionPreviewAction("fall", "twilight feather descent (24f)", AvatarState.FALLING, listOf(4, 22, 18, 19), frames24("fall"), 42L, "24-frame @ 24fps serene airborne drift with billowing lime-green hair"),
        CompanionPreviewAction("landing", "geass sigil touchdown (24f)", AvatarState.FALLING, listOf(18, 19, 18), frames24("landing"), 42L, "24-frame @ 24fps feather-light touchdown over a glowing crimson Geass floor crest"),
        CompanionPreviewAction("climb", "graceful wall ascent (24f)", AvatarState.CLIMBING_WALL, listOf(12, 13, 14, 13), frames24("climb"), 42L, "24-frame @ 24fps effortless screen-edge climb glancing back with a teasing smile"),
        CompanionPreviewAction("crawl", "feline witch prowl (24f)", AvatarState.WALKING, listOf(20, 21), frames24("crawl"), 42L, "24-frame @ 24fps playful feline floor prowl toward a fresh pizza box"),
        CompanionPreviewAction("ceiling", "zero-g witch hang (24f)", AvatarState.CEILING_WALK, listOf(23, 24, 25, 24), frames24("ceiling"), 42L, "24-frame @ 24fps weightless C's World ceiling drift"),
        CompanionPreviewAction("peek", "accomplice corner peek (24f)", AvatarState.CLIMBING_WALL, listOf(15, 16, 17, 16), frames24("peek"), 42L, "24-frame @ 24fps mysterious golden-eyed screen-edge peek and smirk"),
        CompanionPreviewAction("dragged", "unbothered witch dangle (24f)", AvatarState.DRAGGED, listOf(5, 6, 7, 8, 9, 10), frames24("dragged"), 42L, "24-frame @ 24fps amused half-lidded pendulum dangle from cursor grip"),
        CompanionPreviewAction("balloon", "thought elevator float (24f)", AvatarState.FALLING, listOf(4), frames24("balloon"), 42L, "24-frame @ 24fps weightless golden-crimson Thought Elevator levitation glide"),
        CompanionPreviewAction("cheer", "contract sparkle smile (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("cheer"), 42L, "24-frame @ 24fps warm rare witch celebration with golden-emerald starlight"),
        CompanionPreviewAction("blush", "true-name warm blush (24f)", AvatarState.CHEERING, listOf(47), frames24("blush"), 42L, "24-frame @ 24fps tender rosy-cheeked smile when her true wish is remembered"),
        CompanionPreviewAction("star_eyes", "unlimited pizza awe (24f)", AvatarState.CHEERING, listOf(48), frames24("star_eyes"), 42L, "24-frame @ 24fps sparkling 4-point golden-amber star eyes"),
        CompanionPreviewAction("special", "Cheese-kun & Geass Pact", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("special"), 42L, "24-frame @ 24fps sustained Cheese-kun plushie cuddle inside a glowing crimson Geass halo"),
        // --- 8 Signature C.C. Immortal Witch & Cheese-kun Solo Actions @ 24fps ---
        CompanionPreviewAction("pizza_hut_feast_box", "Hot Extra-Cheese Pizza Box (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("pizza_hut_feast_box"), 42L, "24-frame @ 24fps sustained open delivery pizza box feast with melty cheese stretch"),
        CompanionPreviewAction("cheese_kun_cuddle", "Cheese-kun Plushie Cuddle (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("cheese_kun_cuddle"), 42L, "24-frame @ 24fps sustained cozy cuddle hugging golden-yellow mascot plushie Cheese-kun"),
        CompanionPreviewAction("geass_contract_sigil", "King's Power Geass Contract (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("geass_contract_sigil"), 42L, "24-frame @ 24fps sustained projection of the blazing crimson Geass bird sigil"),
        CompanionPreviewAction("zero_disguise_cape", "Decoy Zero Cloak Swirl (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("zero_disguise_cape"), 42L, "24-frame @ 24fps sustained swirl in Zero's decoy cape revealing a teasing C.C. wink"),
        CompanionPreviewAction("thought_elevator_float", "C's World Thought Elevator (24f)", AvatarState.CHEERING, listOf(4, 38, 39), frames24("thought_elevator_float"), 42L, "24-frame @ 24fps sustained zero-G levitation amidst golden Jupiter rings of C's World"),
        CompanionPreviewAction("immortal_witch_tease", "Accomplice Finger Tease (24f)", AvatarState.CHEERING, listOf(42, 47, 48), frames24("immortal_witch_tease"), 42L, "24-frame @ 24fps leaning forward touching fingertip to lip with a knowing accomplice smirk"),
        CompanionPreviewAction("akasha_sword_prayer", "Sword of Akasha Wish (24f)", AvatarState.IDLE, listOf(1, 47), frames24("akasha_sword_prayer"), 42L, "24-frame @ 24fps serene clasped-hands prayer surrounded by drifting golden light motes"),
        CompanionPreviewAction("empress_hair_sway", "Lime-Silk Hair Cascade (24f)", AvatarState.IDLE, listOf(1, 47, 48), frames24("empress_hair_sway"), 42L, "24-frame @ 24fps graceful over-shoulder turn letting waist-length lime-green waves shimmer"),
        // --- 4 Pairwise Duo & 3 All-3 Trio Code Geass Group Actions @ 24fps ---
        CompanionPreviewAction("duo_cc_zero_geass_contract", "Duo: C.C. × Zero Geass Contract (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("duo_cc_zero_geass_contract"), 42L, "24-frame @ 24fps pairwise Lelouch & C.C. forging the glowing crimson-gold Geass bird sigil"),
        CompanionPreviewAction("duo_cc_zero_pizza_banter", "Duo: C.C. × Lelouch Pizza & Tea (24f)", AvatarState.SITTING, listOf(11, 34, 35, 36), frames24("duo_cc_zero_pizza_banter"), 42L, "24-frame @ 24fps pairwise Lelouch sipping Earl Grey tea beside C.C. with Pizza Hut & Cheese-kun"),
        CompanionPreviewAction("duo_kallen_cc_pizza_tussle", "Duo: Kallen × C.C. Pizza Tussle (24f)", AvatarState.CHEERING, listOf(42, 47, 48), frames24("duo_kallen_cc_pizza_tussle"), 42L, "24-frame @ 24fps pairwise C.C. hugging Cheese-kun teasing flustered tsundere Kallen"),
        CompanionPreviewAction("duo_kallen_cc_crimson_witch_sortie", "Duo: Kallen × C.C. Crimson & Witch Sky (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("duo_kallen_cc_crimson_witch_sortie"), 42L, "24-frame @ 24fps pairwise airborne Kallen SEITEN Energy Wings & C.C. Geass levitation"),
        CompanionPreviewAction("trio_black_knights_command", "Trio: Black Knights Command Stage (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("trio_black_knights_command"), 42L, "24-frame @ 24fps all-3 Kallen, Zero & C.C. Black Knights V-formation command stage"),
        CompanionPreviewAction("trio_ashford_pizza_party", "Trio: Ashford Pizza & Tea Hangout (24f)", AvatarState.SITTING, listOf(11, 34, 35, 36), frames24("trio_ashford_pizza_party"), 42L, "24-frame @ 24fps all-3 Lelouch Earl Grey tea, C.C. Pizza Hut box & Kallen yakisoba bun hangout"),
        CompanionPreviewAction("trio_geass_miracle_finale", "Trio: Geass Miracle Airborne Finale (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("trio_geass_miracle_finale"), 42L, "24-frame @ 24fps all-3 Kallen SEITEN wings, Zero apex float & C.C. Geass miracle finale")
    )

    private fun zeroLelouch24FpsActions(): List<CompanionPreviewAction> = listOf(
        // --- 21 Canonical Shimeji Locomotion, Physics & Emote Actions @ 24fps ---
        CompanionPreviewAction("idle", "masked zero command poise (24f)", AvatarState.IDLE, listOf(1), frames24("idle"), 42L, "24-frame @ 24fps dramatic Masked Zero commander stance in winged visor helmet and crimson-lined cape"),
        CompanionPreviewAction("walk", "imperial strategist stride (24f)", AvatarState.WALKING, listOf(2, 3), frames24("walk"), 42L, "24-frame @ 24fps alternating LEFT-then-RIGHT lead-foot Black Knights commander walk"),
        CompanionPreviewAction("run", "rebellion tactical sprint (24f)", AvatarState.WALKING, listOf(2, 3), frames24("run"), 42L, "24-frame @ 24fps alternating lead-foot swift tactical sprint with billowing crimson-lined cape"),
        CompanionPreviewAction("dash", "shinkiro impulse dash (24f)", AvatarState.WALKING, listOf(2, 3), frames24("dash"), 42L, "24-frame @ 24fps royal-purple & crimson phase dash with cel motion smears"),
        CompanionPreviewAction("sit", "unmasked lelouch strategist sit (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("sit"), 42L, "24-frame @ 24fps unmasked Lelouch seated thoughtfully planning the next move"),
        CompanionPreviewAction("meat", "earl grey afternoon tea (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat"), 42L, "24-frame @ 24fps unmasked Lelouch elegantly sipping royal Earl Grey tea from porcelain"),
        CompanionPreviewAction("meat_feast", "student council tea banquet (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat_feast"), 42L, "24-frame @ 24fps sustained royal afternoon tea & pastry feast with violet-gold sparkles"),
        CompanionPreviewAction("sleep", "exhausted tactician nap (24f)", AvatarState.IDLE, listOf(33), frames24("sleep"), 42L, "24-frame @ 24fps unmasked Lelouch resting peacefully wrapped in Zero's cape"),
        CompanionPreviewAction("jump", "stage spotlight leap (24f)", AvatarState.CHEERING, listOf(26, 27, 28, 29), frames24("jump"), 42L, "24-frame @ 24fps theatrical Zero cape-flare leap"),
        CompanionPreviewAction("fall", "crimson-cape descent (24f)", AvatarState.FALLING, listOf(4, 22, 18, 19), frames24("fall"), 42L, "24-frame @ 24fps dramatic airborne descent with sweeping black-and-crimson cape"),
        CompanionPreviewAction("landing", "zero stage touchdown (24f)", AvatarState.FALLING, listOf(18, 19, 18), frames24("landing"), 42L, "24-frame @ 24fps poised commander touchdown with royal-purple & crimson ripple"),
        CompanionPreviewAction("climb", "babel tower ascent (24f)", AvatarState.CLIMBING_WALL, listOf(12, 13, 14, 13), frames24("climb"), 42L, "24-frame @ 24fps calculated vertical viewport edge climb"),
        CompanionPreviewAction("crawl", "covert gambit advance (24f)", AvatarState.WALKING, listOf(20, 21), frames24("crawl"), 42L, "24-frame @ 24fps low tactical stealth advance"),
        CompanionPreviewAction("ceiling", "elevated vantage hang (24f)", AvatarState.CEILING_WALK, listOf(23, 24, 25, 24), frames24("ceiling"), 42L, "24-frame @ 24fps composed overhead vantage traverse"),
        CompanionPreviewAction("peek", "geass corner calculation (24f)", AvatarState.CLIMBING_WALL, listOf(15, 16, 17, 16), frames24("peek"), 42L, "24-frame @ 24fps unmasked Lelouch peeking from screen edge with flashing crimson Geass eye"),
        CompanionPreviewAction("dragged", "indignant prince dangle (24f)", AvatarState.DRAGGED, listOf(5, 6, 7, 8, 9, 10), frames24("dragged"), 42L, "24-frame @ 24fps outraged comedic stamina-failing Lelouch pendulum dangle"),
        CompanionPreviewAction("balloon", "shinkiro prism glide (24f)", AvatarState.FALLING, listOf(4), frames24("balloon"), 42L, "24-frame @ 24fps buoyant hexagonal Absolute Defense prism levitation descent"),
        CompanionPreviewAction("cheer", "all hail zero flourish (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("cheer"), 42L, "24-frame @ 24fps sweeping theatrical arm flourish with crimson & violet starlight"),
        CompanionPreviewAction("blush", "nunnally gentle smile (24f)", AvatarState.CHEERING, listOf(47), frames24("blush"), 42L, "24-frame @ 24fps unmasked Lelouch's rare warm brotherly smile and subtle blush"),
        CompanionPreviewAction("star_eyes", "checkmate brilliance (24f)", AvatarState.CHEERING, listOf(48), frames24("star_eyes"), 42L, "24-frame @ 24fps blazing violet-and-crimson Geass tactical epiphany"),
        CompanionPreviewAction("special", "Geass Absolute Command", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("special"), 42L, "24-frame @ 24fps sustained unmasked Lelouch Geass left-eye activation & imperial command gesture"),
        // --- 8 Signature Zero / Lelouch vi Britannia Solo Actions @ 24fps ---
        CompanionPreviewAction("geass_absolute_command", "Lelouch vi Britannia Commands You! (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("geass_absolute_command"), 42L, "24-frame @ 24fps sustained unmasked Lelouch hand-over-eye reveal and crimson Geass bird-sigil command beam"),
        CompanionPreviewAction("zero_mask_reveal", "Zero Helmet Unmasking Reveal (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("zero_mask_reveal"), 42L, "24-frame @ 24fps sustained lifting of Zero's winged visor helmet to reveal Lelouch's glowing Geass eye"),
        CompanionPreviewAction("shinkiro_cockpit_command", "Shinkiro Keyboard Cockpit Command (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("shinkiro_cockpit_command"), 42L, "24-frame @ 24fps sustained Gawain/Shinkiro holographic keyboard-organ tactical strike"),
        CompanionPreviewAction("black_knights_miracle_cape", "Black Knights Miracle Cape Sweep (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("black_knights_miracle_cape"), 42L, "24-frame @ 24fps sustained grand theatrical Zero cape billow with crimson-violet spotlight flare"),
        CompanionPreviewAction("checkmate_king_piece", "Black King Checkmate Move (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("checkmate_king_piece"), 42L, "24-frame @ 24fps sustained unmasked Lelouch holding & snapping the black-and-gold King chess piece"),
        CompanionPreviewAction("absolute_defense_shield", "Absolute Defense Hex-Prism Shield (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("absolute_defense_shield"), 42L, "24-frame @ 24fps projecting Shinkiro's iridescent magenta-violet hexagonal prism barrier"),
        CompanionPreviewAction("theatrical_zero_laugh", "Grandiose Mastermind Laugh (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("theatrical_zero_laugh"), 42L, "24-frame @ 24fps dramatic head-back mastermind laugh with hand raised to face"),
        CompanionPreviewAction("ashford_strategist_tea", "Ashford Porcelain Tea Pause (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("ashford_strategist_tea"), 42L, "24-frame @ 24fps unmasked Lelouch calmly swirling a teacup while plotting three steps ahead"),
        // --- 4 Pairwise Duo & 3 All-3 Trio Code Geass Group Actions @ 24fps ---
        CompanionPreviewAction("duo_kallen_zero_knight_oath", "Duo: Kallen × Zero Knight Oath (24f)", AvatarState.CHEERING, listOf(38, 39, 42, 47), frames24("duo_kallen_zero_knight_oath"), 42L, "24-frame @ 24fps pairwise Zero miracle cape & Kallen Q-1 Black Knights loyalty salute"),
        CompanionPreviewAction("duo_kallen_zero_tactical_sortie", "Duo: Kallen × Zero Tactical Sortie (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("duo_kallen_zero_tactical_sortie"), 42L, "24-frame @ 24fps pairwise Lelouch Shinkiro prism command & Kallen Radiant Wave Surger"),
        CompanionPreviewAction("duo_cc_zero_geass_contract", "Duo: C.C. × Zero Geass Contract (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("duo_cc_zero_geass_contract"), 42L, "24-frame @ 24fps pairwise Lelouch & C.C. forging the glowing crimson-gold Geass bird sigil"),
        CompanionPreviewAction("duo_cc_zero_pizza_banter", "Duo: C.C. × Lelouch Pizza & Tea (24f)", AvatarState.SITTING, listOf(11, 34, 35, 36), frames24("duo_cc_zero_pizza_banter"), 42L, "24-frame @ 24fps pairwise Lelouch sipping Earl Grey tea beside C.C. with Pizza Hut & Cheese-kun"),
        CompanionPreviewAction("trio_black_knights_command", "Trio: Black Knights Command Stage (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("trio_black_knights_command"), 42L, "24-frame @ 24fps all-3 Kallen, Zero & C.C. Black Knights V-formation command stage"),
        CompanionPreviewAction("trio_ashford_pizza_party", "Trio: Ashford Pizza & Tea Hangout (24f)", AvatarState.SITTING, listOf(11, 34, 35, 36), frames24("trio_ashford_pizza_party"), 42L, "24-frame @ 24fps all-3 Lelouch Earl Grey tea, C.C. Pizza Hut box & Kallen yakisoba bun hangout"),
        CompanionPreviewAction("trio_geass_miracle_finale", "Trio: Geass Miracle Airborne Finale (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("trio_geass_miracle_finale"), 42L, "24-frame @ 24fps all-3 Kallen SEITEN wings, Zero apex float & C.C. Geass miracle finale")
    )

    private fun yorForger24FpsActions(): List<CompanionPreviewAction> = listOf(
        // --- 21 Canonical Shimeji Locomotion, Physics & Emote Actions @ 24fps ---
        CompanionPreviewAction("idle", "seductive thorn poise (24f)", AvatarState.IDLE, listOf(1), frames24("idle"), 42L, "24-frame @ 24fps seductive contrapposto sway in off-shoulder black halter dress, crisscrossing chest straps, crimson-rose skirt lining, and gold rose headband"),
        CompanionPreviewAction("walk", "sultry stiletto catwalk (24f)", AvatarState.WALKING, listOf(2, 3), frames24("walk"), 42L, "24-frame @ 24fps alternating LEFT-then-RIGHT thigh-high leather stiletto boot catwalk stride"),
        CompanionPreviewAction("run", "thorn-princess dash sprint (24f)", AvatarState.WALKING, listOf(2, 3), frames24("run"), 42L, "24-frame @ 24fps alternating lead-foot assassin sprint with airborne flight phases and crimson-gold skirt trail"),
        CompanionPreviewAction("dash", "golden stiletto burst (24f)", AvatarState.WALKING, listOf(2, 3), frames24("dash"), 42L, "24-frame @ 24fps instantaneous Thorn Princess blitz dash with crimson rose-petal smears"),
        CompanionPreviewAction("sit", "seductive crossed-leg lounge (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("sit"), 42L, "24-frame @ 24fps sultry crossed-leg lounge displaying thigh-high black leather boots and gold thigh garter"),
        CompanionPreviewAction("meat", "vintage red wine sip (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat"), 42L, "24-frame @ 24fps savoring a crystal glass of rich crimson Ostania red wine with rosy cheeks"),
        CompanionPreviewAction("meat_feast", "candlelight wine & berry feast (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat_feast"), 42L, "24-frame @ 24fps sustained tipsy red wine & chocolate-dipped strawberry feast with floating crimson hearts"),
        CompanionPreviewAction("sleep", "velvet rose slumber (24f)", AvatarState.IDLE, listOf(33), frames24("sleep"), 42L, "24-frame @ 24fps curled sleep on her crimson-lined black dress train with golden rose Zzzs"),
        CompanionPreviewAction("jump", "thorn-vault high leap (24f)", AvatarState.CHEERING, listOf(26, 27, 28, 29), frames24("jump"), 42L, "24-frame @ 24fps graceful acrobatic assassin vault with billowing crimson-lined dress train"),
        CompanionPreviewAction("fall", "crimson petal descent (24f)", AvatarState.FALLING, listOf(4, 22, 18, 19), frames24("fall"), 42L, "24-frame @ 24fps poised stiletto descent trailed by fluttering crimson rose petals"),
        CompanionPreviewAction("landing", "stiletto rose touchdown (24f)", AvatarState.FALLING, listOf(18, 19, 18), frames24("landing"), 42L, "24-frame @ 24fps cushioned stiletto heel touchdown with crimson & gold rose-ring ripple"),
        CompanionPreviewAction("climb", "sultry wall scale (24f)", AvatarState.CLIMBING_WALL, listOf(12, 13, 14, 13), frames24("climb"), 42L, "24-frame @ 24fps vertical screen-edge wall scale glancing teasingly over her bare shoulder"),
        CompanionPreviewAction("crawl", "feline assassin prowl (24f)", AvatarState.WALKING, listOf(20, 21), frames24("crawl"), 42L, "24-frame @ 24fps sultry feline floor prowl in black halter dress and thigh-high boots"),
        CompanionPreviewAction("ceiling", "inverted stiletto hang (24f)", AvatarState.CEILING_WALK, listOf(23, 24, 25, 24), frames24("ceiling"), 42L, "24-frame @ 24fps playful upside-down ceiling traverse with ankles crossed"),
        CompanionPreviewAction("peek", "flirty rose-wink peek (24f)", AvatarState.CLIMBING_WALL, listOf(15, 16, 17, 16), frames24("peek"), 42L, "24-frame @ 24fps screen-edge lean-in peek with a ruby wink and floating crimson heart"),
        CompanionPreviewAction("dragged", "flustered-teasing dangle (24f)", AvatarState.DRAGGED, listOf(5, 6, 7, 8, 9, 10), frames24("dragged"), 42L, "24-frame @ 24fps playful rosy-cheeked sway dangling from cursor grip"),
        CompanionPreviewAction("balloon", "rose-petal breeze float (24f)", AvatarState.FALLING, listOf(4), frames24("balloon"), 42L, "24-frame @ 24fps weightless drift amidst swirling crimson rose petals"),
        CompanionPreviewAction("cheer", "thorn-princess victory hop (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("cheer"), 42L, "24-frame @ 24fps radiant celebratory hop with gold rose sparkles and crimson hearts"),
        CompanionPreviewAction("blush", "sweet assassin blush (24f)", AvatarState.CHEERING, listOf(47), frames24("blush"), 42L, "24-frame @ 24fps shy-seductive rosy blush cupping warm cheeks with gloved fingers"),
        CompanionPreviewAction("star_eyes", "ruby starlight gaze (24f)", AvatarState.CHEERING, listOf(48), frames24("star_eyes"), 42L, "24-frame @ 24fps sparkling 4-point gold & ruby fascination gaze"),
        CompanionPreviewAction("special", "Thorn Princess Stiletto Dance", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("special"), 42L, "24-frame @ 24fps sustained seductive twin-stiletto rose-petal dance"),
        // --- 10 Signature Seductive, Teasing & Flirty Thorn Princess Solo Actions @ 24fps ---
        CompanionPreviewAction("velvet_blown_kiss", "Velvet Crimson Blown Kiss (24f)", AvatarState.CHEERING, listOf(47, 48), frames24("velvet_blown_kiss"), 42L, "24-frame @ 24fps leaning forward in her black halter dress, winking one ruby eye & blowing a floating crimson rose-heart kiss"),
        CompanionPreviewAction("come_hither_beckon", "Come-Hither Gloved Beckon (24f)", AvatarState.CHEERING, listOf(42, 43, 47), frames24("come_hither_beckon"), 42L, "24-frame @ 24fps sultry crooked-finger beckon with black fingerless glove and half-lidded ruby smirk"),
        CompanionPreviewAction("crimson_skirt_tease", "Crimson-Lined Skirt Tease (24f)", AvatarState.IDLE, listOf(1, 47), frames24("crimson_skirt_tease"), 42L, "24-frame @ 24fps sustained graceful lift of her asymmetric black dress train revealing vibrant crimson-red lining and gold thigh garter"),
        CompanionPreviewAction("golden_stiletto_twirl", "Golden Stiletto Finger Twirl (24f)", AvatarState.CHEERING, listOf(38, 39, 47), frames24("golden_stiletto_twirl"), 42L, "24-frame @ 24fps sustained playful spin of a gleaming golden Thorn Princess stiletto blade on one gloved finger"),
        CompanionPreviewAction("tipsy_wine_swirl", "Tipsy Red Wine Swirl (24f)", AvatarState.SITTING, listOf(11, 34, 35, 47), frames24("tipsy_wine_swirl"), 42L, "24-frame @ 24fps sustained tipsy red wine glass swirl with warm rosy cheeks and dreamy half-lidded ruby gaze"),
        CompanionPreviewAction("halter_strap_tease", "Black Halter Strap Tease (24f)", AvatarState.IDLE, listOf(1, 47, 48), frames24("halter_strap_tease"), 42L, "24-frame @ 24fps playful gloved fingertip trace along her off-shoulder black halter strap and collarbone"),
        CompanionPreviewAction("sidelock_hair_twirl", "Silky Sidelock Hair Twirl (24f)", AvatarState.IDLE, listOf(1, 47), frames24("sidelock_hair_twirl"), 42L, "24-frame @ 24fps flirty head-tilt twirling one long silky black chest-framing sidelock around her finger"),
        CompanionPreviewAction("thigh_garter_adjust", "Gold Thigh-Garter Adjust (24f)", AvatarState.IDLE, listOf(1, 47), frames24("thigh_garter_adjust"), 42L, "24-frame @ 24fps sustained sultry adjustment of her golden thigh garter strap above her thigh-high black leather boot"),
        CompanionPreviewAction("flustered_shy_blush", "Flustered Sweet-Deadly Blush (24f)", AvatarState.CHEERING, listOf(47, 48), frames24("flustered_shy_blush"), 42L, "24-frame @ 24fps Yor's signature shy-seductive contrast blush peeking between gloved hands with fluttering hearts"),
        CompanionPreviewAction("thorn_princess_stiletto_dance", "Thorn Princess Stiletto Dance (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("thorn_princess_stiletto_dance"), 42L, "24-frame @ 24fps sustained dual-stiletto pirouette surrounded by golden blade arcs and swirling crimson rose petals")
    )

    private fun lucy24FpsActions(): List<CompanionPreviewAction> = listOf(
        // --- 21 Canonical Shimeji Locomotion, Physics & Emote Actions @ 24fps ---
        CompanionPreviewAction("idle", "rooftop netrunner poise (24f)", AvatarState.IDLE, listOf(1), frames24("idle"), 42L, "24-frame @ 24fps Night City rooftop sway in glossy black halter leotard, off-shoulder cropped white jacket, high-cut hip shorts, and pastel silver-pink-lavender bob"),
        CompanionPreviewAction("walk", "night-city netrunner stride (24f)", AvatarState.WALKING, listOf(2, 3), frames24("walk"), 42L, "24-frame @ 24fps alternating LEFT-then-RIGHT cyber-boot catwalk stride with subtle jacket & pastel-bob sway"),
        CompanionPreviewAction("run", "edgerunner rooftop sprint (24f)", AvatarState.WALKING, listOf(2, 3), frames24("run"), 42L, "24-frame @ 24fps alternating lead-foot sprint with airborne flight phases and neon magenta-gold motion trails"),
        CompanionPreviewAction("dash", "sandevistan netrun burst (24f)", AvatarState.WALKING, listOf(2, 3), frames24("dash"), 42L, "24-frame @ 24fps high-velocity Edgerunner phase dash with chromatic cyan-magenta ghost afterimages"),
        CompanionPreviewAction("sit", "lunar rooftop lounge (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("sit"), 42L, "24-frame @ 24fps relaxed crossed-leg rooftop lounge displaying high-cut white hip shorts and thigh-high cyber-stockings"),
        CompanionPreviewAction("meat", "neon nicola sip (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat"), 42L, "24-frame @ 24fps sipping a chilled neon-pink NiCola Sakura can on a Night City rooftop break"),
        CompanionPreviewAction("meat_feast", "afterlife neon synth-feast (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat_feast"), 42L, "24-frame @ 24fps sustained Afterlife lounge NiCola & synth-ramen feast with floating neon-pink holo sparkles"),
        CompanionPreviewAction("sleep", "lunar dream nap (24f)", AvatarState.IDLE, listOf(33), frames24("sleep"), 42L, "24-frame @ 24fps peaceful curled rooftop slumber beneath shimmering crescent-moon Zzzs"),
        CompanionPreviewAction("jump", "megabuilding vault leap (24f)", AvatarState.CHEERING, listOf(26, 27, 28, 29), frames24("jump"), 42L, "24-frame @ 24fps weightless acrobatic rooftop vault with flaring cropped white jacket"),
        CompanionPreviewAction("fall", "low-gravity lunar descent (24f)", AvatarState.FALLING, listOf(4, 22, 18, 19), frames24("fall"), 42L, "24-frame @ 24fps poised 1/6-G descent trailed by pastel-pink & cyan data motes"),
        CompanionPreviewAction("landing", "cyber-boot neon touchdown (24f)", AvatarState.FALLING, listOf(18, 19, 18), frames24("landing"), 42L, "24-frame @ 24fps cushioned knee-high cyber-boot landing with magenta-cyan shockwave ring"),
        CompanionPreviewAction("climb", "megabuilding monowire scale (24f)", AvatarState.CLIMBING_WALL, listOf(12, 13, 14, 13), frames24("climb"), 42L, "24-frame @ 24fps smooth alternating vertical viewport-edge climb"),
        CompanionPreviewAction("crawl", "subnet stealth prowl (24f)", AvatarState.WALKING, listOf(20, 21), frames24("crawl"), 42L, "24-frame @ 24fps low tactical netrunner floor prowl"),
        CompanionPreviewAction("ceiling", "zero-g lunar ceiling walk (24f)", AvatarState.CEILING_WALK, listOf(23, 24, 25, 24), frames24("ceiling"), 42L, "24-frame @ 24fps playful zero-gravity inverted top-bar traverse"),
        CompanionPreviewAction("peek", "crimson-eyeliner corner peek (24f)", AvatarState.CLIMBING_WALL, listOf(15, 16, 17, 16), frames24("peek"), 42L, "24-frame @ 24fps teasing screen-edge peek with glowing quickhack iris glint"),
        CompanionPreviewAction("dragged", "teasing netrunner dangle (24f)", AvatarState.DRAGGED, listOf(5, 6, 7, 8, 9, 10), frames24("dragged"), 42L, "24-frame @ 24fps unbothered teasing pendulum sway from cursor grip"),
        CompanionPreviewAction("balloon", "lunar holo-sphere float (24f)", AvatarState.FALLING, listOf(4), frames24("balloon"), 42L, "24-frame @ 24fps buoyant 1/6-G descent cradled by a glowing holographic Full Moon"),
        CompanionPreviewAction("cheer", "edgerunner preem victory (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("cheer"), 42L, "24-frame @ 24fps celebratory Edgerunner hop with neon magenta & gold starlight"),
        CompanionPreviewAction("blush", "moonlight warm blush (24f)", AvatarState.CHEERING, listOf(47), frames24("blush"), 42L, "24-frame @ 24fps rare tender rosy-cheeked smile looking away shyly under the moonlight"),
        CompanionPreviewAction("star_eyes", "mare tranquillitatis awe (24f)", AvatarState.CHEERING, listOf(48), frames24("star_eyes"), 42L, "24-frame @ 24fps sparkling 4-point lunar-gold & pastel-pink star eyes"),
        CompanionPreviewAction("special", "Lunar Moon Gaze", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("special"), 42L, "24-frame @ 24fps sustained rooftop gaze toward a luminous holographic Full Moon"),
        // --- 10 Signature Cyberpunk 2077 / Edgerunners Netrunner Solo Actions @ 24fps ---
        CompanionPreviewAction("monowire_whip_slash", "Thermal Monowire Whip Arc (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("monowire_whip_slash"), 42L, "24-frame @ 24fps sustained sweeping neon-yellow/lime wrist Monowire filament whip arcs slicing Night City air"),
        CompanionPreviewAction("quickhack_breach_protocol", "Quickhack Breach Protocol (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("quickhack_breach_protocol"), 42L, "24-frame @ 24fps sustained crimson-magenta & cyan Breach Protocol hex-matrix quickhack upload with glowing netrunner eyes"),
        CompanionPreviewAction("lunar_moon_gaze", "Full Moon Rooftop Dream (24f)", AvatarState.SITTING, listOf(11, 38, 39, 47), frames24("lunar_moon_gaze"), 42L, "24-frame @ 24fps sustained wistful rooftop reach toward a radiant Full Moon hologram"),
        CompanionPreviewAction("ice_bath_netrun", "Deep-Dive Ice-Bath Netrun (24f)", AvatarState.SITTING, listOf(11, 33, 38, 39), frames24("ice_bath_netrun"), 42L, "24-frame @ 24fps sustained zero-G cyberspace deep-dive surrounded by shimmering cyan neural data streams"),
        CompanionPreviewAction("arasaka_ice_shatter", "Arasaka Black-ICE Shatter (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("arasaka_ice_shatter"), 42L, "24-frame @ 24fps sustained shattering of crimson Arasaka firewall polygons into glowing digital shards"),
        CompanionPreviewAction("holo_smoke_exhale", "Neon Holo-Smoke Exhale (24f)", AvatarState.IDLE, listOf(1, 47), frames24("holo_smoke_exhale"), 42L, "24-frame @ 24fps cool tilted-head exhale of iridescent pastel-pink & cyan holographic vapor rings"),
        CompanionPreviewAction("flirty_visor_wink", "Flirty Crimson-Liner Wink (24f)", AvatarState.CHEERING, listOf(42, 47, 48), frames24("flirty_visor_wink"), 42L, "24-frame @ 24fps teasing over-shoulder wink with crimson winged eyeliner and floating neon-pink holo heart"),
        CompanionPreviewAction("sandevistan_ghost_blur", "Sandevistan Chromatic Trail (24f)", AvatarState.WALKING, listOf(2, 3, 38, 39), frames24("sandevistan_ghost_blur"), 42L, "24-frame @ 24fps sustained hyper-speed chromatic cyan-magenta-lime Edgerunner afterimage cascade"),
        CompanionPreviewAction("moon_rover_holo", "Lunar Rover BD Projection (24f)", AvatarState.SITTING, listOf(11, 38, 39, 48), frames24("moon_rover_holo"), 42L, "24-frame @ 24fps sustained golden-cyan Braindance projection of a tiny Moon rover bouncing across lunar craters"),
        CompanionPreviewAction("edgerunner_lunar_finale", "I Really Want to Stay at Your House (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("edgerunner_lunar_finale"), 42L, "24-frame @ 24fps sustained warm golden-sunlight & pastel-moonlight embrace in 1/6-G lunar weightlessness")
    )

    private fun lucyLounge12FpsActions(): List<CompanionPreviewAction> = listOf(
        // --- 21 Canonical Shimeji Locomotion, Physics & Emote Actions @ 12.00 FPS ---
        CompanionPreviewAction("idle", "night-city lounge poise (12f)", AvatarState.IDLE, listOf(1), frames12("idle"), 83L, "12-frame @ 12fps Studio Trigger contrapposto lounge sway in black strappy halter crop-top, white bolero shrug, bare midriff, and crimson thigh garters"),
        CompanionPreviewAction("walk", "lounge catwalk stride (12f)", AvatarState.WALKING, listOf(2, 3), frames12("walk"), 83L, "12-frame @ 12fps alternating Right crimson-garter then Left bare-leg stride with supple torso twist & facial blink"),
        CompanionPreviewAction("run", "edgerunner sprint (12f)", AvatarState.WALKING, listOf(2, 3), frames12("run"), 83L, "12-frame @ 12fps alternating lead-foot sprint with airborne scissor flight phases and supple torso deformation"),
        CompanionPreviewAction("dash", "sandevistan lounge burst (12f)", AvatarState.WALKING, listOf(2, 3), frames12("dash"), 83L, "12-frame @ 12fps high-velocity Edgerunner burst with neon rose speed trails"),
        CompanionPreviewAction("sit", "apartment lounge sit (12f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames12("sit"), 83L, "12-frame @ 12fps relaxed crossed-leg apartment lounge displaying crimson thigh garters and soft smile"),
        CompanionPreviewAction("meat", "chilled nicola sip (12f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames12("meat"), 83L, "12-frame @ 12fps sipping a chilled neon-pink NiCola Sakura can in Night City lounge wear"),
        CompanionPreviewAction("meat_feast", "afterlife lounge feast (12f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames12("meat_feast"), 83L, "12-frame @ 12fps sustained NiCola Sakura & golden starlight lounge refreshment"),
        CompanionPreviewAction("sleep", "lunar lounge nap (12f)", AvatarState.IDLE, listOf(33), frames12("sleep"), 83L, "12-frame @ 12fps peaceful curled slumber with gentle breathing and crescent-moon Zzzs"),
        CompanionPreviewAction("jump", "rooftop lounge leap (12f)", AvatarState.CHEERING, listOf(26, 27, 28, 29), frames12("jump"), 83L, "12-frame @ 12fps weightless acrobatic leap with flaring white bolero shrug"),
        CompanionPreviewAction("fall", "low-gravity lunar descent (12f)", AvatarState.FALLING, listOf(4, 22, 18, 19), frames12("fall"), 83L, "12-frame @ 12fps poised 1/6-G descent"),
        CompanionPreviewAction("landing", "cyber-boot touchdown (12f)", AvatarState.FALLING, listOf(18, 19, 18), frames12("landing"), 83L, "12-frame @ 12fps cushioned cyber-boot landing with neon rose shockwave arc"),
        CompanionPreviewAction("climb", "megabuilding wall scale (12f)", AvatarState.CLIMBING_WALL, listOf(12, 13, 14, 13), frames12("climb"), 83L, "12-frame @ 12fps smooth alternating vertical viewport-edge climb"),
        CompanionPreviewAction("crawl", "subnet stealth prowl (12f)", AvatarState.WALKING, listOf(20, 21), frames12("crawl"), 83L, "12-frame @ 12fps low tactical floor prowl"),
        CompanionPreviewAction("ceiling", "zero-g lunar ceiling walk (12f)", AvatarState.CEILING_WALK, listOf(23, 24, 25, 24), frames12("ceiling"), 83L, "12-frame @ 12fps playful zero-gravity top-bar traverse"),
        CompanionPreviewAction("peek", "crimson-eyeshadow corner peek (12f)", AvatarState.CLIMBING_WALL, listOf(15, 16, 17, 16), frames12("peek"), 83L, "12-frame @ 12fps teasing screen-edge peek with crimson winged wink"),
        CompanionPreviewAction("dragged", "teasing lounge dangle (12f)", AvatarState.DRAGGED, listOf(5, 6, 7, 8, 9, 10), frames12("dragged"), 83L, "12-frame @ 12fps unbothered pendulum sway from cursor grip"),
        CompanionPreviewAction("balloon", "lunar holo-sphere float (12f)", AvatarState.FALLING, listOf(4), frames12("balloon"), 83L, "12-frame @ 12fps buoyant 1/6-G descent beneath a glowing Full Moon"),
        CompanionPreviewAction("cheer", "edgerunner preem victory (12f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames12("cheer"), 83L, "12-frame @ 12fps celebratory hop with golden starlight"),
        CompanionPreviewAction("blush", "moonlight warm blush (12f)", AvatarState.CHEERING, listOf(47), frames12("blush"), 83L, "12-frame @ 12fps rosy-cheeked smile looking over shyly"),
        CompanionPreviewAction("star_eyes", "mare tranquillitatis awe (12f)", AvatarState.CHEERING, listOf(48), frames12("star_eyes"), 83L, "12-frame @ 12fps sparkling 4-point golden star eyes"),
        CompanionPreviewAction("special", "Lunar Moon Lounge", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames12("special"), 83L, "12-frame @ 12fps sustained wistful gaze toward a glowing Full Moon"),
        // --- 10 Signature Cyberpunk: Edgerunners Actions @ 12.00 FPS ---
        CompanionPreviewAction("monowire_whip_slash", "Thermal Monowire Whip Arc (12f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames12("monowire_whip_slash"), 83L, "12-frame @ 12fps sweeping amber-rose thermal Monowire filament whip arcs"),
        CompanionPreviewAction("quickhack_breach_protocol", "Quickhack Breach Protocol (12f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames12("quickhack_breach_protocol"), 83L, "12-frame @ 12fps crimson-magenta Breach Protocol HUD upload with glowing netrunner eyes"),
        CompanionPreviewAction("lunar_moon_gaze", "Full Moon Lounge Dream (12f)", AvatarState.SITTING, listOf(11, 38, 39, 47), frames12("lunar_moon_gaze"), 83L, "12-frame @ 12fps wistful reach toward a radiant Full Moon hologram"),
        CompanionPreviewAction("ice_bath_netrun", "Deep-Dive Ice-Bath Netrun (12f)", AvatarState.SITTING, listOf(11, 33, 38, 39), frames12("ice_bath_netrun"), 83L, "12-frame @ 12fps zero-G ice-bath cyberspace deep-dive"),
        CompanionPreviewAction("arasaka_ice_shatter", "Arasaka Black-ICE Shatter (12f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames12("arasaka_ice_shatter"), 83L, "12-frame @ 12fps shattering crimson Arasaka firewall polygons into glowing shards"),
        CompanionPreviewAction("holo_smoke_exhale", "Neon Holo-Smoke Exhale (12f)", AvatarState.IDLE, listOf(1, 47), frames12("holo_smoke_exhale"), 83L, "12-frame @ 12fps cool tilted-head exhale of iridescent pastel vapor rings"),
        CompanionPreviewAction("flirty_visor_wink", "Flirty Crimson-Liner Wink (12f)", AvatarState.CHEERING, listOf(42, 47, 48), frames12("flirty_visor_wink"), 83L, "12-frame @ 12fps teasing wink with crimson winged eyeshadow and floating holo heart"),
        CompanionPreviewAction("sandevistan_ghost_blur", "Sandevistan Chromatic Trail (12f)", AvatarState.WALKING, listOf(2, 3, 38, 39), frames12("sandevistan_ghost_blur"), 83L, "12-frame @ 12fps hyper-speed chromatic cyan-magenta Edgerunner afterimage cascade"),
        CompanionPreviewAction("moon_rover_holo", "Lunar Rover BD Projection (12f)", AvatarState.SITTING, listOf(11, 38, 39, 48), frames12("moon_rover_holo"), 83L, "12-frame @ 12fps golden Braindance projection of a tiny Moon rover"),
        CompanionPreviewAction("edgerunner_lunar_finale", "I Really Want to Stay at Your House (12f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames12("edgerunner_lunar_finale"), 83L, "12-frame @ 12fps warm golden-sunlight & pastel-moonlight embrace in 1/6-G lunar weightlessness")
    )

    private fun yoruichi24FpsActions(): List<CompanionPreviewAction> = listOf(
        // --- 21 Canonical Shimeji Locomotion, Physics & Emote Actions @ 24fps ---
        CompanionPreviewAction("idle", "goddess of flash poise (24f)", AvatarState.IDLE, listOf(1), frames24("idle"), 42L, "24-frame @ 24fps seductive contrapposto sway in black Stealth Force bodysuit, orange waist sash, white wraps, and flowing royal-purple high ponytail"),
        CompanionPreviewAction("walk", "feline shunpo catwalk (24f)", AvatarState.WALKING, listOf(2, 3), frames24("walk"), 42L, "24-frame @ 24fps alternating LEFT-then-RIGHT agile Stealth Force stride with purple ponytail sway"),
        CompanionPreviewAction("run", "flash-step sprint (24f)", AvatarState.WALKING, listOf(2, 3), frames24("run"), 42L, "24-frame @ 24fps alternating lead-foot high-speed Shunpo sprint with airborne phases and violet-gold lightning trail"),
        CompanionPreviewAction("dash", "shunpo sonic burst (24f)", AvatarState.WALKING, listOf(2, 3), frames24("dash"), 42L, "24-frame @ 24fps instantaneous Goddess of Flash Shunpo burst with violet afterimage smears"),
        CompanionPreviewAction("sit", "seductive feline lounge (24f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames24("sit"), 42L, "24-frame @ 24fps sultry crossed-leg lounge displaying toned dark-brown legs, white thigh wraps, and golden cat-eye smirk"),
        CompanionPreviewAction("meat", "chilled glass milk sip (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat"), 42L, "24-frame @ 24fps happily sipping cold fresh milk from a glass bottle with a playful feline smile"),
        CompanionPreviewAction("meat_feast", "milk & taiyaki midnight feast (24f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames24("meat_feast"), 42L, "24-frame @ 24fps sustained cold milk & warm fish-shaped taiyaki feast with floating golden-violet hearts"),
        CompanionPreviewAction("sleep", "curled black-cat nap (24f)", AvatarState.IDLE, listOf(33), frames24("sleep"), 42L, "24-frame @ 24fps peaceful feline curl nap with gentle breathing and golden-violet Zzz motes"),
        CompanionPreviewAction("jump", "stealth-force rooftop vault (24f)", AvatarState.CHEERING, listOf(26, 27, 28, 29), frames24("jump"), 42L, "24-frame @ 24fps weightless acrobatic Soul Society rooftop vault with streaming purple ponytail"),
        CompanionPreviewAction("fall", "lightning breeze descent (24f)", AvatarState.FALLING, listOf(4, 22, 18, 19), frames24("fall"), 42L, "24-frame @ 24fps poised agile mid-air descent trailed by crackling golden-violet sparks"),
        CompanionPreviewAction("landing", "cat-like silent touchdown (24f)", AvatarState.FALLING, listOf(18, 19, 18), frames24("landing"), 42L, "24-frame @ 24fps silent feline crouch touchdown with golden-violet Shunpo ring ripple"),
        CompanionPreviewAction("climb", "seireitei wall scale (24f)", AvatarState.CLIMBING_WALL, listOf(12, 13, 14, 13), frames24("climb"), 42L, "24-frame @ 24fps agile vertical screen-edge climb glancing back with a teasing golden-eyed wink"),
        CompanionPreviewAction("crawl", "seductive cat prowl (24f)", AvatarState.WALKING, listOf(20, 21), frames24("crawl"), 42L, "24-frame @ 24fps sultry low feline floor prowl with golden cat eyes locked on you"),
        CompanionPreviewAction("ceiling", "inverted stealth hang (24f)", AvatarState.CEILING_WALK, listOf(23, 24, 25, 24), frames24("ceiling"), 42L, "24-frame @ 24fps effortless Onmitsukidō Commander upside-down ceiling traverse"),
        CompanionPreviewAction("peek", "teasing golden-eye peek (24f)", AvatarState.CLIMBING_WALL, listOf(15, 16, 17, 16), frames24("peek"), 42L, "24-frame @ 24fps playful screen-edge lean-in peek with a golden wink and floating violet heart"),
        CompanionPreviewAction("dragged", "amused feline dangle (24f)", AvatarState.DRAGGED, listOf(5, 6, 7, 8, 9, 10), frames24("dragged"), 42L, "24-frame @ 24fps unbothered teasing cat-like sway dangling from cursor grip"),
        CompanionPreviewAction("balloon", "shunko lightning float (24f)", AvatarState.FALLING, listOf(4), frames24("balloon"), 42L, "24-frame @ 24fps buoyant zero-G descent cushioned by crackling golden-violet Shunko currents"),
        CompanionPreviewAction("cheer", "flash-goddess victory wink (24f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames24("cheer"), 42L, "24-frame @ 24fps radiant celebratory hop with golden lightning stars and violet hearts"),
        CompanionPreviewAction("blush", "rare flustered tease blush (24f)", AvatarState.CHEERING, listOf(47), frames24("blush"), 42L, "24-frame @ 24fps warm rosy blush on rich dark-brown cheeks with a coy golden-eyed smirk"),
        CompanionPreviewAction("star_eyes", "golden cat-star gaze (24f)", AvatarState.CHEERING, listOf(48), frames24("star_eyes"), 42L, "24-frame @ 24fps sparkling 4-point golden-amber & royal-violet fascination gaze"),
        CompanionPreviewAction("special", "Shunko Raijin Aura", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("special"), 42L, "24-frame @ 24fps sustained blazing golden-violet Shunko Kidō lightning rings"),
        // --- 10 Signature Seductive, Teasing, Flirty & Bleach Actions @ 24fps ---
        CompanionPreviewAction("seductive_beckon_wink", "Come-Closer Beckon & Wink (24f)", AvatarState.CHEERING, listOf(42, 47, 48), frames24("seductive_beckon_wink"), 42L, "24-frame @ 24fps sultry crooked-finger come-hither beckon with half-lidded golden wink and floating hearts"),
        CompanionPreviewAction("blown_thunder_kiss", "Thunder Heart Blown Kiss (24f)", AvatarState.CHEERING, listOf(47, 48), frames24("blown_thunder_kiss"), 42L, "24-frame @ 24fps leaning forward to blow a crackling violet-gold lightning heart kiss"),
        CompanionPreviewAction("cat_stretch_arch", "Feline Arch Stretch (24f)", AvatarState.SITTING, listOf(11, 20, 21, 47), frames24("cat_stretch_arch"), 42L, "24-frame @ 24fps slow seductive feline back-arch stretch with a teasing over-shoulder smirk"),
        CompanionPreviewAction("ponytail_swish_charm", "Purple Ponytail Charm (24f)", AvatarState.IDLE, listOf(1, 47, 48), frames24("ponytail_swish_charm"), 42L, "24-frame @ 24fps playful over-shoulder toss of her long royal-purple ponytail with a flirty golden wink"),
        CompanionPreviewAction("black_cat_morph_tease", "Black Cat Mirage Morph (24f)", AvatarState.SITTING, listOf(11, 30, 38, 47), frames24("black_cat_morph_tease"), 42L, "24-frame @ 24fps sustained playful crouch beside her golden-eyed black cat form amidst violet smoke & hearts"),
        CompanionPreviewAction("shunko_raijin_aura", "Shunko Raijin Thunder Aura (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("shunko_raijin_aura"), 42L, "24-frame @ 24fps sustained Shunko: Raijin twin golden-violet Kidō lightning chakras surging behind her shoulders"),
        CompanionPreviewAction("raiju_senkei_thunder_cat", "Raiju Senkei Thunder Cat Claws (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("raiju_senkei_thunder_cat"), 42L, "24-frame @ 24fps sustained Shunko: Raijū Senkei golden lightning cat ears and electrified feline claw arcs"),
        CompanionPreviewAction("shunpo_afterimage_tease", "Utsusemi Shunpo Flash Tease (24f)", AvatarState.WALKING, listOf(2, 3, 38, 39), frames24("shunpo_afterimage_tease"), 42L, "24-frame @ 24fps sustained Fourth Step Utsusemi speed-clone mirage leaving teasing violet afterimages"),
        CompanionPreviewAction("sakura_sake_cup_tease", "Twilight Sakura Sake Tease (24f)", AvatarState.SITTING, listOf(11, 34, 35, 47), frames24("sakura_sake_cup_tease"), 42L, "24-frame @ 24fps sustained cross-legged twilight lounge swirling a red sakura sake saucer with warm blush"),
        CompanionPreviewAction("shihoin_crest_ritual", "Shihoin Noble Clan Crest (24f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames24("shihoin_crest_ritual"), 42L, "24-frame @ 24fps sustained projection of the radiant golden 22nd Head of the Shihoin Clan crest")
    )

    private fun zeroTwoPlugsuit12FpsActions(): List<CompanionPreviewAction> = listOf(
        // --- 21 Canonical Shimeji Locomotion, Physics & Emote Actions @ 8 / 10 / 12 FPS ---
        CompanionPreviewAction("idle", "crimson pistil poise (8f)", AvatarState.IDLE, listOf(1), frames8("idle"), 125L, "8-frame @ 8fps Studio Trigger contrapposto sway in scarlet-crimson Pistil combat plugsuit, white high collar, gold XX emblem, and twin crimson Klaxosaur horns"),
        CompanionPreviewAction("walk", "strelizia pistil stride (12f)", AvatarState.WALKING, listOf(2, 3), frames12("walk"), 83L, "12-frame @ 12fps alternating Right 002-band then Left deep-crimson stride with supple torso twist & sakura hair flow"),
        CompanionPreviewAction("run", "franxx sortie sprint (12f)", AvatarState.WALKING, listOf(2, 3), frames12("run"), 83L, "12-frame @ 12fps alternating lead-foot sprint with airborne flight phases and streaming sakura-pink hair"),
        CompanionPreviewAction("dash", "strelizia thruster burst (12f)", AvatarState.WALKING, listOf(2, 3), frames12("dash"), 83L, "12-frame @ 12fps explosive magma-gold & crimson Strelizia booster dash"),
        CompanionPreviewAction("sit", "cockpit lounge sit (8f)", AvatarState.SITTING, listOf(11, 30, 31, 32), frames8("sit"), 125L, "8-frame @ 8fps playful crossed-leg Pistil lounge displaying crimson pilot boots, 002 thigh bands, and fanged smirk"),
        CompanionPreviewAction("meat", "sweet cherry lollipop (10f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames10("meat"), 100L, "10-frame @ 10fps happily twirling and savoring her iconic sweet red cherry lollipop"),
        CompanionPreviewAction("meat_feast", "honey pancake & meat tower (12f)", AvatarState.SITTING, listOf(34, 35, 36, 37), frames12("meat_feast"), 83L, "12-frame @ 12fps sustained golden honey-drenched feast with floating crimson hearts & sparkles"),
        CompanionPreviewAction("sleep", "storybook curl nap (8f)", AvatarState.IDLE, listOf(33), frames8("sleep"), 125L, "8-frame @ 8fps peaceful curled nap beside The Beast and the Prince picture book with cyan Zzzs"),
        CompanionPreviewAction("jump", "pistil booster vault (10f)", AvatarState.CHEERING, listOf(26, 27, 28, 29), frames10("jump"), 100L, "10-frame @ 10fps weightless acrobatic leap in crimson Pistil combat plugsuit"),
        CompanionPreviewAction("fall", "sakura breeze descent (8f)", AvatarState.FALLING, listOf(4, 22, 18, 19), frames8("fall"), 125L, "8-frame @ 8fps poised mid-air descent with billowing waist-length sakura-pink hair"),
        CompanionPreviewAction("landing", "pilot-boot touchdown (8f)", AvatarState.FALLING, listOf(18, 19, 18), frames8("landing"), 125L, "8-frame @ 8fps agile knee-bend pilot-boot touchdown with crimson magma ring ripple"),
        CompanionPreviewAction("climb", "plantation gantry scale (10f)", AvatarState.CLIMBING_WALL, listOf(12, 13, 14, 13), frames10("climb"), 100L, "10-frame @ 10fps vertical screen-edge wall climb glancing back at Darling with a wink"),
        CompanionPreviewAction("crawl", "playful klaxosaur prowl (8f)", AvatarState.WALKING, listOf(20, 21), frames8("crawl"), 125L, "8-frame @ 8fps teasing feline/oni floor prowl in glossy crimson combat plugsuit"),
        CompanionPreviewAction("ceiling", "inverted cockpit hang (8f)", AvatarState.CEILING_WALK, listOf(23, 24, 25, 24), frames8("ceiling"), 125L, "8-frame @ 8fps playful upside-down ceiling traverse with swaying pink hair"),
        CompanionPreviewAction("peek", "crimson-horn corner peek (8f)", AvatarState.CLIMBING_WALL, listOf(15, 16, 17, 16), frames8("peek"), 125L, "8-frame @ 8fps playful screen-edge lean-in peek tapping her crimson horn with a wink"),
        CompanionPreviewAction("dragged", "pouting darling dangle (8f)", AvatarState.DRAGGED, listOf(5, 6, 7, 8, 9, 10), frames8("dragged"), 125L, "8-frame @ 8fps mischievous pouting pendulum sway kicking crimson pilot boots"),
        CompanionPreviewAction("balloon", "one-winged jian glide (8f)", AvatarState.FALLING, listOf(4), frames8("balloon"), 125L, "8-frame @ 8fps buoyant airborne glide beneath luminous crimson-and-white Jian bird wings"),
        CompanionPreviewAction("cheer", "found my darling hop (10f)", AvatarState.CHEERING, listOf(42, 43, 44, 45), frames10("cheer"), 100L, "10-frame @ 10fps radiant fanged-smile celebration hop with crimson hearts & magma gold stars"),
        CompanionPreviewAction("blush", "darling rosy blush (8f)", AvatarState.CHEERING, listOf(47), frames8("blush"), 125L, "8-frame @ 8fps tender rosy blush when called her true Darling"),
        CompanionPreviewAction("star_eyes", "cyan-crimson star gaze (8f)", AvatarState.CHEERING, listOf(48), frames8("star_eyes"), 125L, "8-frame @ 8fps sparkling 4-point cyan-blue & crimson star-eyed excitement"),
        CompanionPreviewAction("special", "Strelizia Magma Awakening", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames12("special"), 83L, "12-frame @ 12fps sustained Strelizia golden-crimson magma synchro rings"),
        // --- 10 Signature Seductive, Teasing, Flirty & DARLING in the FRANXX Canon Actions @ 10 / 12 FPS ---
        CompanionPreviewAction("darling_beckon_wink", "Come Here, Darling~ Beckon (10f)", AvatarState.CHEERING, listOf(42, 47, 48), frames10("darling_beckon_wink"), 100L, "10-frame @ 10fps teasing crooked-finger beckon with cyan wink, fang grin, and floating crimson hearts"),
        CompanionPreviewAction("honey_lollipop_kiss", "Sweet Lollipop & Blown Kiss (10f)", AvatarState.CHEERING, listOf(47, 48), frames10("honey_lollipop_kiss"), 100L, "10-frame @ 10fps popping her cherry lollipop from glossy lips to blow a sparkling crimson heart kiss"),
        CompanionPreviewAction("pistil_cockpit_arch", "Pistil Cockpit Arch Stretch (10f)", AvatarState.SITTING, listOf(11, 20, 21, 47), frames10("pistil_cockpit_arch"), 100L, "10-frame @ 10fps iconic forward-leaning Pistil control-grip back-arch with glowing magma cockpit HUD"),
        CompanionPreviewAction("horn_tap_hair_sway", "Crimson Horn Tap & Hair Whip (10f)", AvatarState.IDLE, listOf(1, 47, 48), frames10("horn_tap_hair_sway"), 100L, "10-frame @ 10fps playfully tapping her crimson Klaxosaur horn while whipping sakura-pink hair"),
        CompanionPreviewAction("jian_wings_embrace", "One-Winged Jian Bird Mirage (12f)", AvatarState.CHEERING, listOf(38, 39, 47), frames12("jian_wings_embrace"), 83L, "12-frame @ 12fps sustained unfurling of luminous crimson-and-white paired Jian wings"),
        CompanionPreviewAction("strelizia_stampede_awakening", "Strelizia Magma Awakening (12f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames12("strelizia_stampede_awakening"), 83L, "12-frame @ 12fps sustained Strelizia golden-orange & scarlet magma energy rings surging behind her"),
        CompanionPreviewAction("klaxosaur_horn_overdrive", "Klaxosaur Horn Overdrive (12f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames12("klaxosaur_horn_overdrive"), 83L, "12-frame @ 12fps sustained elongated glowing crimson Klaxosaur horns with electric cyan-blue bio-arcs"),
        CompanionPreviewAction("strelizia_thruster_glide", "Strelizia Jet Afterimage Tease (12f)", AvatarState.WALKING, listOf(2, 3, 38, 39), frames12("strelizia_thruster_glide"), 83L, "12-frame @ 12fps sustained high-speed thruster dash leaving crimson-cyan Strelizia afterimages"),
        CompanionPreviewAction("honey_jar_drizzle_tease", "Golden Honey Drizzle Lounge (12f)", AvatarState.SITTING, listOf(11, 34, 35, 47), frames12("honey_jar_drizzle_tease"), 83L, "12-frame @ 12fps sustained cross-legged lounge drizzling golden honey with warm rosy blush"),
        CompanionPreviewAction("xx_storybook_oath", "Beast & Prince Picture Book Oath (12f)", AvatarState.CHEERING, listOf(38, 39, 40, 41), frames12("xx_storybook_oath"), 83L, "12-frame @ 12fps sustained open Beast and the Prince picture book projecting the crimson-blue XX crest")
    )
}
