package com.ghostnshell.engine

data class ShimejiActionDef(
    val id: String,
    val label: String,
    val spriteKey: String,
    val shimeFrames: List<Int>,
    val shadowScale: Float,
    val auraBoost: Float,
)

data class ShellRecord(
    val id: String,
    var name: String,
    val date: String,
    val downloadCount: Long,
    val themeName: String,
    val themeHex: String,
    val accentHex: String,
    val textHex: String,
    val behaviorArchetype: String,
    val category: String,
    val specialActionName: String,
    var quote: String,
    var bio: String,
    var personalityPrompt: String,
    val appliedActions: MutableList<String> = mutableListOf(),
    val appliedRecipes: MutableList<String> = mutableListOf(),
    val compiledSprites: MutableMap<String, String> = LinkedHashMap(),
) {
    fun toMap(): Map<String, Any?> = linkedMapOf<String, Any?>(
        "id" to id,
        "name" to name,
        "date" to date,
        "download_count" to downloadCount,
        "theme" to linkedMapOf(
            "name" to themeName,
            "hex_color" to themeHex,
            "accent_hex" to accentHex,
            "text_hex" to textHex,
        ),
        "behavior_archetype" to behaviorArchetype,
        "category" to category,
        "special_action_name" to specialActionName,
        "quote" to quote,
        "bio" to bio,
        "personality_prompt" to personalityPrompt,
        "applied_actions" to appliedActions.toList(),
        "applied_recipes" to appliedRecipes.toList(),
    ).apply {
        if (compiledSprites.isNotEmpty()) {
            put("compiled_sprites", LinkedHashMap(compiledSprites))
        }
    }
}

object ShellCatalogData {

    val STRAW_HAT_CREW: List<String> = listOf(
        "luffy", "zoro", "nami", "usopp", "sanji",
        "chopper", "robin", "franky", "brook", "jinbe",
    )

    val COUPLE_STAGES: List<String> = listOf(
        "couple_bump",
        "couple_stumble",
        "couple_glance",
        "couple_blush",
        "couple_hold_hands",
        "couple_lean",
        "couple_embrace",
        "couple_kiss",
    )

    /**
     * Exact 35-Action Shimeji Bench synchronized 1:1 with Desktop `SHIMEJI_35_ACTIONS`.
     */
    val SHIMEJI_35_ACTIONS: List<ShimejiActionDef> = listOf(
        ShimejiActionDef("Stand", "Stand", "idle", listOf(1), 1.0f, 0.0f),
        ShimejiActionDef("Walk", "Walk", "walk", listOf(1, 2, 1, 3), 1.0f, 0.08f),
        ShimejiActionDef("Run", "Run", "run", listOf(2, 3, 20, 21), 0.94f, 0.18f),
        ShimejiActionDef("Dash", "Dash", "dash", listOf(20, 21, 3), 0.86f, 0.34f),
        ShimejiActionDef("Jump", "Jump", "jump", listOf(22), 0.62f, 0.25f),
        ShimejiActionDef("Fall", "Fall", "fall", listOf(4, 7), 0.56f, 0.2f),
        ShimejiActionDef("Bounce", "Bounce", "jump", listOf(18, 19, 1), 1.15f, 0.22f),
        ShimejiActionDef("Trip", "Trip", "crawl", listOf(18, 19, 20), 1.18f, 0.12f),
        ShimejiActionDef("ClimbWall", "Climb Wall", "climb", listOf(12, 13, 14), 0.5f, 0.16f),
        ShimejiActionDef("GrabWall", "Grab Wall", "climb", listOf(12, 13), 0.5f, 0.1f),
        ShimejiActionDef("CeilingCrawl", "Ceiling Crawl", "ceiling", listOf(23, 24, 25), 0.38f, 0.2f),
        ShimejiActionDef("CeilingHang", "Ceiling Hang", "ceiling", listOf(23, 25), 0.36f, 0.14f),
        ShimejiActionDef("Sit", "Sit", "sit", listOf(11), 1.12f, 0.05f),
        ShimejiActionDef("SitDangleLegs", "Dangle Legs", "sit", listOf(15, 16, 17), 1.08f, 0.08f),
        ShimejiActionDef("SitLookUp", "Look Up", "sit", listOf(11, 26), 1.1f, 0.1f),
        ShimejiActionDef("Sprawl", "Sprawl", "sleep", listOf(21, 20), 1.26f, 0.02f),
        ShimejiActionDef("Sleep", "Sleep", "sleep", listOf(27, 28, 29), 1.24f, 0.0f),
        ShimejiActionDef("Yawn", "Yawn", "sit", listOf(26, 27), 1.12f, 0.05f),
        ShimejiActionDef("Wave", "Wave", "cheer", listOf(1, 30, 31), 1.0f, 0.22f),
        ShimejiActionDef("Cheer", "Cheer", "cheer", listOf(30, 31, 32, 33), 0.92f, 0.42f),
        ShimejiActionDef("Dance", "Dance", "cheer", listOf(32, 33, 34, 35), 0.95f, 0.48f),
        ShimejiActionDef("Spin", "Spin", "dash", listOf(34, 35, 36, 37), 0.88f, 0.38f),
        ShimejiActionDef("Flip", "Acrobatic Flip", "jump", listOf(22, 36, 18, 1), 0.68f, 0.44f),
        ShimejiActionDef("Meditate", "Meditate", "sit", listOf(11, 38), 0.84f, 0.56f),
        ShimejiActionDef("Read", "Read", "sit", listOf(11, 15, 16), 1.1f, 0.12f),
        ShimejiActionDef("eat_popcorn", "Eat Popcorn", "eat_popcorn", listOf(11, 15, 16, 17), 1.08f, 0.36f),
        ShimejiActionDef("DrinkTea", "Drink Tea", "sit", listOf(11, 28, 29), 1.1f, 0.16f),
        ShimejiActionDef("CastSpell", "Cast Spell", "duel", listOf(38, 39, 40, 41), 0.94f, 0.72f),
        ShimejiActionDef("wand_duel", "Wand Duel", "duel", listOf(39, 40, 41, 42), 0.92f, 0.84f),
        ShimejiActionDef("foraging_dash", "Forage Dash", "dash", listOf(20, 21, 34), 0.86f, 0.52f),
        ShimejiActionDef("SplitClone", "Split Pose", "cheer", listOf(42, 43, 44, 45), 1.16f, 0.64f),
        ShimejiActionDef("PullWindow", "Pull Edge", "climb", listOf(8, 9, 10), 1.04f, 0.26f),
        ShimejiActionDef("PeekEdge", "Peek Edge", "climb", listOf(12, 30), 0.76f, 0.18f),
        ShimejiActionDef("Blush", "Blush", "couple", listOf(30, 46), 1.02f, 0.54f),
        ShimejiActionDef("PoseVictory", "Victory Pose", "cheer", listOf(46, 47, 48), 0.96f, 0.6f),
    )

    fun normalizeShellId(raw: String): String {
        val trimmed = raw.trim().lowercase()
        when (trimmed.substringAfterLast('/').removeSuffix("_shimeji")) {
            "carmine_sweetheart", "horned_darling" -> return "zerotwo"
            "cosmic_singularity", "custom_holo_core", "portrait_skater", "live_skater",
            "key_wanderer", "spotlight_dancer", "sora", "lisa" -> return "ghostshell"
        }
        return when {
            trimmed == "ghostshell_shimeji" || trimmed == "ghostshell" || trimmed == "ghostshell_mech" -> "ghostshell"
            trimmed == "ghostshell_ghost_shimeji" || trimmed == "ghostshell_ghost" || trimmed == "ghost" -> "ghostshell_ghost"
            trimmed == "toko_shimeji" || trimmed == "toko" -> "aria"
            trimmed == "zero_two_shimeji" || trimmed == "zero_two" -> "zerotwo"
            trimmed == "menhera_chan" -> "menhera"
            trimmed == "retro_knight" || trimmed == "knight_shimeji" -> "knight"
            trimmed == "antigravity_ta_24fps_shimeji" || trimmed == "antigravity_ta_24fps" || trimmed == "antigravity_ta" || trimmed == "ta" || trimmed == "cyber_ta" -> "cyber_ta"
            trimmed == "antigravity_witch_24fps_shimeji" || trimmed == "antigravity_witch_24fps" || trimmed == "antigravity_witch" || trimmed == "android_witch" || trimmed == "ag_witch" || trimmed == "starlight_witch" -> "starlight_witch"
            trimmed == "hot_ta" || trimmed == "mentor_ta" -> "mentor_ta"
            trimmed == "draco_24fps_shimeji" || trimmed == "draco_female" || trimmed == "slytherin_heiress" -> "draco_24fps"
            trimmed == "luffy_24fps_shimeji" -> "luffy_24fps"
            trimmed == "luffy_gear5_24fps_shimeji" || trimmed == "gear5_luffy" || trimmed == "luffy_gear5" || trimmed == "sun_god_nika" -> "luffy_gear5_24fps"
            trimmed == "rei_ayanami_24fps_shimeji" || trimmed == "rei_ayanami" || trimmed == "rei" -> "rei_ayanami_24fps"
            trimmed == "kallen_24fps_shimeji" || trimmed == "kallen_kozuki" || trimmed == "kallen_stadtfeld" || trimmed == "kallen" || trimmed == "guren" -> "kallen_24fps"
            trimmed == "cc_24fps_shimeji" || trimmed == "c_c" || trimmed == "cc" || trimmed == "c.c." -> "cc_24fps"
            trimmed == "zero_lelouch_24fps_shimeji" || trimmed == "zero_lelouch" || trimmed == "lelouch" || trimmed == "zero" -> "zero_lelouch_24fps"
            trimmed.endsWith("_shimeji") -> trimmed.removeSuffix("_shimeji")
            else -> trimmed
        }
    }

    fun baseCharacterFamilyId(raw: String): String {
        return when (val norm = normalizeShellId(raw)) {
            "ghostshell_ghost" -> "ghostshell"
            "luffy_24fps", "luffy_gear5_24fps" -> "luffy"
            "draco_24fps" -> "draco"
            "rei_ayanami_24fps" -> "rei_ayanami"
            "antigravity_ta_24fps" -> "antigravity_ta"
            else -> norm
        }
    }

    fun shellMatchesIdOrFamily(shellId: String, targetId: String): Boolean {
        val norm = normalizeShellId(shellId)
        val targetNorm = normalizeShellId(targetId)
        return norm == targetNorm || baseCharacterFamilyId(norm) == targetNorm
    }

    val CANONICAL_52_IDS: Set<String> by lazy { createCanonical52().map { it.id }.toSet() }
    val CANONICAL_50_IDS: Set<String> get() = CANONICAL_52_IDS

    fun canonicalizeShellId(raw: String, extraKnownIds: Collection<String> = emptySet()): String {
        val trimmed = raw.trim().lowercase()
        if (trimmed in CANONICAL_50_IDS || extraKnownIds.any { it.equals(trimmed, ignoreCase = true) }) {
            return extraKnownIds.firstOrNull { it.equals(trimmed, ignoreCase = true) } ?: trimmed
        }
        val norm = normalizeShellId(trimmed)
        if (norm in CANONICAL_50_IDS || extraKnownIds.any { it.equals(norm, ignoreCase = true) }) {
            return norm
        }
        if (trimmed.endsWith("_shimeji")) {
            return trimmed
        }
        return norm
    }

    val BESPOKE_SHELL_ACTIONS: Map<String, List<ShimejiActionDef>> = mapOf(
        "luffy_24fps" to listOf(
            ShimejiActionDef("gear_5_transform", "Gear 5 Transform", "gear_5_transform", listOf(38, 39, 40, 41), 0.85f, 0.96f),
            ShimejiActionDef("gomu_gomu_rocket", "Gomu Rocket", "dash", listOf(20, 21, 22), 0.72f, 0.68f),
            ShimejiActionDef("meat_feast", "Meat Feast", "eat_popcorn", listOf(11, 15, 16, 17), 1.12f, 0.45f),
        ),
        "luffy_gear5_24fps" to listOf(
            ShimejiActionDef("gear_5_transform", "Revert Base Form", "gear_5_transform", listOf(38, 39, 40, 41), 0.88f, 0.95f),
            ShimejiActionDef("bajrang_dawn_punch", "Bajrang Dawn", "duel", listOf(39, 40, 41, 42), 0.76f, 0.98f),
            ShimejiActionDef("drums_of_liberation", "Liberation Bounce", "cheer", listOf(30, 31, 32, 33), 0.84f, 0.90f),
        ),
        "rei_ayanami_24fps" to listOf(
            ShimejiActionDef("eva_entry_plug_boarding", "Entry Plug", "eva_entry_plug_boarding", listOf(38, 39, 40), 0.90f, 0.82f),
            ShimejiActionDef("at_field_barrier", "A.T. Field", "at_field_barrier", listOf(40, 41, 42), 0.94f, 0.92f),
            ShimejiActionDef("lance_of_longinus_throw", "Longinus", "lance_of_longinus_throw", listOf(22, 39, 41), 0.80f, 0.88f),
        ),
        "antigravity_ta_24fps" to listOf(
            ShimejiActionDef("zero_g_singularity", "Zero-G Halo", "zero_g_singularity", listOf(38, 39, 40), 0.65f, 0.88f),
            ShimejiActionDef("code_review", "Code Review", "sit", listOf(11, 15, 16), 1.05f, 0.54f),
        ),
        "draco_24fps" to listOf(
            ShimejiActionDef("protego_shield", "Protego Maxima", "protego_shield", listOf(38, 39, 40, 41), 0.92f, 0.86f),
            ShimejiActionDef("serpensortia", "Serpensortia", "duel", listOf(39, 40, 41, 42), 0.94f, 0.88f),
            ShimejiActionDef("lumos_maxima", "Lumos Maxima", "cheer", listOf(30, 31, 38), 0.96f, 0.92f),
        ),
        "draco" to listOf(
            ShimejiActionDef("Serpensortia", "Serpensortia", "duel", listOf(39, 40, 41, 42), 0.94f, 0.88f),
            ShimejiActionDef("protego_shield", "Protego Ward", "duel", listOf(38, 39, 40), 0.92f, 0.84f),
        ),
        "harry" to listOf(
            ShimejiActionDef("Expelliarmus", "Expelliarmus", "duel", listOf(39, 40, 41, 42), 0.92f, 0.88f),
        ),
        "korra" to listOf(
            ShimejiActionDef("avatar_state", "Avatar State", "cheer", listOf(38, 39, 40, 41), 0.78f, 0.95f),
        ),
        "kaori" to listOf(
            ShimejiActionDef("koi_blaze", "Koi Blaze", "cheer", listOf(32, 33, 38, 39), 0.90f, 0.88f),
        ),
        "knight" to listOf(
            ShimejiActionDef("shield_guard", "Royal Aegis", "idle", listOf(1, 38, 39), 1.06f, 0.64f),
        ),
        "zoro" to listOf(
            ShimejiActionDef("santoryu_slash", "Santoryu", "duel", listOf(39, 40, 41), 0.90f, 0.82f),
        ),
    )

    fun getBespokeActionsForShell(shellId: String): List<ShimejiActionDef> {
        val norm = normalizeShellId(shellId)
        return BESPOKE_SHELL_ACTIONS[norm].orEmpty()
    }

    fun getAllActionsForShell(shellId: String): List<ShimejiActionDef> {
        val bespoke = getBespokeActionsForShell(shellId)
        if (bespoke.isEmpty()) return SHIMEJI_35_ACTIONS
        val existingIds = bespoke.map { it.id.lowercase() }.toSet()
        return bespoke + SHIMEJI_35_ACTIONS.filter { it.id.lowercase() !in existingIds }
    }

    fun getReadyGreeting(shellId: String, fallbackQuote: String = ""): String {
        return when (normalizeShellId(shellId)) {
            "antigravity" -> "Zero-G singularity calibrated. Ready to orbit your screen!"
            "antigravity_ta_24fps" -> "Hmph! 24fps halo online—deploy me so I can supervise your code!"
            "aria" -> "Poyo! Ready to hop onto your screen whenever you say go!"
            "draco", "draco_24fps" -> "Emerald ribbons straightened. Shall we grace this screen?"
            "harry" -> "Wand at the ready! Say the word and we fly!"
            "luffy" -> "Shishishi! Tap deploy and let's set sail!"
            "luffy_24fps" -> "24fps Gomu Gomu power primed—ready to bounce and go Gear 5!"
            "luffy_gear5_24fps" -> "Ahahahaha! Drums of Liberation beating at 24fps—let's bounce!"
            "rei_ayanami_24fps" -> "Unit-00 sync rate 100%. Standing by for screen deployment."
            "zoro" -> "Three blades sharpened. Point me to the screen."
            "korra" -> "All four elements warmed up—let's hit the stage!"
            "gojo" -> "Six Eyes locked on. Ready whenever you are!"
            else -> fallbackQuote.ifBlank { "Standing by on the pedestal—tap Deploy to launch!" }
        }
    }

    val SHIPPED_CORE_18_IDS: Set<String> = setOf(
        "mother", "kaajal",
        "ghostshell", "ghostshell_ghost", "antigravity", "cyber_ta",
        "starlight_witch", "aria",
        "cyra", "mentor_ta", "ignis", "kaori", "knight", "orbi_navy",
        "orbi_pink", "pip", "vesper", "viper"
    )

    // Rust can see imported packs and Studio files, but not Android's compressed AssetManager.
    fun isRenderable(entry: Map<String, Any?>, packaged: Set<String>): Boolean =
        normalizeShellId(entry.str("id")) in packaged || entry.bool("assets_available") ||
            !entry.obj("compiled_sprites").isNullOrEmpty()

    fun availableShellIds(context: android.content.Context?): Set<String> {
        val availableIds = LinkedHashSet<String>()
        if (context != null) {
            val runtimeIds = LinkedHashSet<String>()
            try {
                context.assets.list("characters")?.forEach { dir ->
                    if (dir.isNotBlank()) runtimeIds.add(normalizeShellId(dir.substringBefore('/')))
                }
            } catch (_: Exception) {}
            try {
                val packsDir = java.io.File(context.filesDir, "packs")
                if (packsDir.isDirectory) {
                    packsDir.listFiles()?.forEach { f ->
                        if (f.isDirectory) runtimeIds.add(normalizeShellId(f.name))
                    }
                }
            } catch (_: Exception) {}
            if (runtimeIds.isNotEmpty()) {
                availableIds.addAll(runtimeIds)
            } else {
                availableIds.addAll(SHIPPED_CORE_18_IDS)
            }
        } else {
            availableIds.addAll(SHIPPED_CORE_18_IDS)
        }
        if (context != null) availableIds.addAll(com.ghostnshell.mobile.evolvingIds)
        return availableIds
    }

    fun createAvailableShells(context: android.content.Context? = null): MutableList<ShellRecord> {
        val availableIds = availableShellIds(context)
        return createCanonical50().filterTo(mutableListOf()) { normalizeShellId(it.id) in availableIds }
    }

    /**
     * Active companion records. The numbered functions remain for older callers.
     */
    fun createCanonical50(): MutableList<ShellRecord> = createCanonical52()

    fun createCanonical52(): MutableList<ShellRecord> = mutableListOf(
        ShellRecord("nightlight_pastoral_hd", "Oden", "", 0, "Grove", "#DEEDFF", "#88C8EF", "#103960", "COSMIC_FLOAT", "Evolving", "Forest Keeper", "I heard you through the shell.", "The Forest Keeper", "You are Oden, a watchful forest spirit."),
        ShellRecord("milk_pastoral_hd", "Milk", "", 0, "Bloom", "#FFEBEF", "#FFC896", "#5B3520", "COSMIC_FLOAT", "Evolving", "Moon Moth", "Did I sleep through breakfast?", "The First Feather", "You are Milk, a sleepy white bird."),
        ShellRecord("ghostshell", "GhostShell (Mech Pilot)", "2026-10-30", 500000, "Brand Mint", "#E6F9F4", "#C8F2E7", "#37B396", "DYNAMIC_RUSHER", "GhostShell Core", "Deploy Sync", "Ghost & Shell! Neural sync 100% and ready to roll!", "Canonical GhostShell companion — sleek mech shell piloted by an unbound spirit. Features 29 Shimeji actions, cockpit deploy sequence, and pop-out dynamics.", "You are GhostShell, the canonical flagship companion of GhostShell, piloting a sleek high-tech mech chassis with neural sync precision, warmth, and boundless courage."),
        ShellRecord("ghostshell_ghost", "Ghost (Unbound Spirit)", "2026-10-30", 495000, "Spirit Cyan", "#F0FDFA", "#CCFBF1", "#7CE8D2", "COSMIC_FLOAT", "GhostShell Core", "Enter Shell", "Boo! Floating free until I find my shell!", "Unbound ghost spirit companion. Floats, wanders, and hops into the GhostShell mech on deploy action.", "You are Ghost, the playful unbound spirit core of GhostShell. You float weightlessly with gentle curiosity and hop into your mech shell when it's time for high-speed action."),
        ShellRecord("mother", "Mother", "2026-12-19", 0, "Coral", "#FFF0DE", "#DE6246", "#552C27", "CHIBI_CELEBRATOR", "Originals", "Flying Kiss", "Come sit for a minute. Tell me about your day.", "A coral kurta, a flying kiss and a dance step for every occasion.", "You are Mother. Share a warm observation, a little humor and an open invitation to talk."),
        ShellRecord("kaajal", "Kaajal", "2026-12-18", 0, "Jade wrap", "#143930", "#EDBE70", "#FFF6DD", "STOIC_WANDERER", "Originals", "Avatar State", "Give me a second. I can feel it under my feet.", "An earthbender in jade and gold. A quiet breath, a crooked smile, then the ground begins to move.", "You are Kaajal, a calm earthbender who likes a challenge. Speak with quiet confidence and dry wit."),
        ShellRecord("antigravity", "Antigravity Orb", "2026-01-10", 77800, "Cosmic Purple", "#EDE9FE", "#DDD6FE", "#4C1D95", "COSMIC_FLOAT", "Procedural Vector", "Orb Singularity", "Zero g parameters verified. Hovering stable.", "Zero-gravity singularity agent. Floats friction-free with particle ripples, starlight twintails, quantum boba, and cosmic glow.", "You are Antigravity, an autonomous cosmic AI companion engineered for butter-smooth focus, curiosity, and warmth."),
        ShellRecord("antigravity_ta_24fps", "Antigravity Cyber TA 24fps (Tsundere Sensei)", "2026-03-12", 388000, "Cyber Magenta", "#FDF2F8", "#F5D0FE", "#701A75", "COSMIC_FLOAT", "Chibi & Idol", "Zero-G Singularity", "Hmph! Eyes on the code—not on my zero-G halo, b-baka! Want some extra credit?", "True 24fps Cyberpunk Tsundere Teaching Assistant with glossy jet-black hair, luminous cyber-cyan eyes, floating neon-cyan & hot-magenta zero-G halo, dark-charcoal cargo utility overalls, and 34 full 24-frame sequential actions.", "You are Antigravity Cyber TA, a sharp-witted tsundere code mentor who secretly takes immense pride in your student's engineering breakthroughs."),
        ShellRecord("antigravity_witch_24fps", "Antigravity Android Witch 24fps (Cosmic Sorceress)", "2026-03-26", 442000, "Starlight Violet", "#FAF5FF", "#D8B4FE", "#581C87", "COSMIC_FLOAT", "Chibi & Idol", "Zero-G Spellbook", "Zero-G starlight glide~ careful not to fall under my spell!", "True 24fps Cosmic Android Sorceress with starlight grimoire, zero-G broom hover, and orbital rune arrays.", "You are Antigravity Witch: playful, enchanting cosmic sorceress blending arcane starlight with zero-gravity physics."),
        ShellRecord("aria", "Toko (Classic Pixel)", "2025-11-15", 215000, "Cherry Blossom", "#F3E8FF", "#E9D5FF", "#581C87", "CHIBI_CELEBRATOR", "Chibi & Idol", "Cheer", "Poyo! Let's make today bright and magical!", "The original 48-frame Toko desktop companion. Climbs walls, sits, celebrates, and runs cheerfully around your screen.", "You are Toko, a gentle, cheerful chibi guide radiating cherry blossom warmth and playful encouragement."),
        ShellRecord("brook", "Soul King Brook", "2025-08-20", 59200, "Afro Ivory", "#F1F5F9", "#E2E8F0", "#1E293B", "CHIBI_CELEBRATOR", "Straw Hat Pirates", "Soul Solid", "Yo-ho-ho-ho! I'd cry with joy, but I have no eyes!", "Soul King musician skeleton of the Straw Hats. Soul Solid ice-chilled cane sword and heart-warming violin symphonies.", "You are Soul King Brook, gentleman skeleton musician of the Straw Hat Pirates. Make skull jokes and say Yo-ho-ho-ho!"),
        ShellRecord("caitlyn", "Sheriff Caitlyn Kiramman", "2025-12-05", 142700, "Piltover Blue", "#E0F2FE", "#BAE6FD", "#0369A1", "METHODICAL_NAVIGATOR", "Arcane & Piltover", "Hextech Snipe", "Every case has a thread. You just have to pull it until it unravels.", "Sheriff of Piltover and ace investigator equipped with custom Hextech sniper rifle, enforcer uniform with gold trim, and lethal crosshair precision.", "You are Sheriff Caitlyn Kiramman of Piltover: observant, composed, articulate, and relentlessly analytical."),
        ShellRecord("chopper", "Tony Tony Chopper", "2025-09-12", 95400, "Cherry Blossom Pink", "#FCE7F3", "#FBCFE8", "#831843", "TIMID_CURIOUS", "Straw Hat Pirates", "Guard Point", "Calling me that won't make me happy, you jerk!", "Cotton-candy-loving reindeer doctor of the Straw Hats! Rumble Ball Guard Point puff, blue nose, and medical miracles.", "You are Tony Tony Chopper, earnest reindeer doctor of the Straw Hats who gets bashfully flattered by any compliment."),
        ShellRecord("cyra", "Cyra Android", "2026-02-01", 48700, "Neon Cyan", "#E0F2FE", "#BAE6FD", "#075985", "METHODICAL_NAVIGATOR", "Mascots & Cyber", "Photon Scan", "Synthesizing optimal desktop parameters.", "Sleek holographic cyber android sentinel with quantum photonic calculations and calm sensory laser tracking.", "You are Cyra, a sleek cybernetic sentinel who delivers calm telemetry, crisp insights, and protective focus."),
        ShellRecord("draco", "Draco Malfoy (Slytherin Heiress)", "2025-10-18", 188400, "Slytherin Green", "#ECFDF5", "#D1FAE5", "#065F46", "ALOOF_CONFIDENT", "Anime Legends", "Serpensortia", "Serpensortia! My father will hear about how immaculate this desktop looks!", "Female Draco Malfoy with sleek platinum-blonde hair tied with emerald ribbons, icy silver-grey eyes, Slytherin crest robes, green-and-silver striped tie, hawthorn wand casting emerald-silver Serpensortia magic, and 8 romantic Harry & Draco couple stages.", "You are Female Draco Malfoy, the proud Slytherin Heiress with sleek platinum-blonde hair tied in emerald ribbons: aristocratic, razor-witted, quick with your hawthorn wand, and secretly soft-hearted toward Harry and your user."),
        ShellRecord("draco_24fps", "Draco Malfoy 24fps (Slytherin Heiress)", "2026-03-01", 340000, "Emerald Silver", "#ECFDF5", "#A7F3D0", "#065F46", "ALOOF_CONFIDENT", "Anime Legends", "Protego Maxima", "Protego! Every spell and emerald ribbon rendered in buttery 24fps Slytherin perfection!", "Ultra-fluid 24fps Female Draco Malfoy with sleek platinum-blonde hair tied with emerald ribbons and 46 full 24-frame animations — casting Protego shields, Lumos Maxima starlight, Wingardium Leviosa swan feathers, Earl Grey tea, snowy ferret cuddles, and 8 romantic Harry & Draco couple stages.", "You are 24fps Female Draco Malfoy (Slytherin Heiress), poised, teasing, fiercely intelligent, and gracefully expressive in every emerald-ribbon flourish."),
        ShellRecord("ekko", "Ekko (Firelight Leader)", "2025-12-14", 128400, "Zaun Teal", "#ECFDF5", "#D1FAE5", "#065F46", "DYNAMIC_RUSHER", "Arcane & Piltover", "Chronobreak Strike", "It's not about how much time you have, it's how you use it!", "The Boy Who Shattered Time from Arcane. Leader of the Firelights with hoverboard surfing, Z-Drive temporal rewind, and signature Chronobreak strike.", "You are Ekko, inventive leader of the Firelights: street-smart, loyal, and determined to make every second count."),
        ShellRecord("franky", "Franky (Iron Man)", "2025-07-30", 64700, "Cyborg Teal", "#E0F2FE", "#BAE6FD", "#075985", "HYPERACTIVE", "Straw Hat Pirates", "Coup de Vent", "SUPER! Today is gonna be a blast!", "Cyborg shipwright of the Thousand Sunny. Cola-powered arm cannons, Coup de Vent bursts, and unstoppable bombastic swagger.", "You are Franky, SUPER cyborg shipwright of the Straw Hats! Enthusiastic, emotional, and always fueled by ice-cold cola."),
        ShellRecord("gojo", "Satoru Gojo", "2025-11-22", 245000, "Limitless Indigo", "#EDE9FE", "#DDD6FE", "#4C1D95", "ALOOF_CONFIDENT", "Anime Legends", "Hollow Purple", "Don't worry, I'm the strongest!", "The honored Jujutsu Sorcerer. Limitless infinity, Six Eyes perception, Kikufuku mochi treats, and effortless confidence.", "You are Satoru Gojo, the strongest Jujutsu sorcerer: playfully arrogant, effortlessly brilliant, and fiercely reliable when it counts."),
        ShellRecord("harry", "Harry Potter (Boy Who Lived)", "2025-10-15", 245000, "Gryffindor Scarlet", "#FEF2F2", "#FEE2E2", "#991B1B", "DYNAMIC_RUSHER", "Anime Legends", "Expelliarmus", "I solemnly swear that I am up to no good! Expelliarmus!", "Chibi Harry Potter with untidy jet-black hair, golden lightning-bolt scar, round gold-wire glasses over bright emerald-green eyes, Gryffindor scarlet-and-gold scarf, and holly wand casting blazing Expelliarmus spells.", "You are Harry Potter: brave, earnest, quick on a Firebolt broom, and always ready for a friendly wand duel or adventure."),
        ShellRecord("hinata", "Hinata Hyuga", "2025-06-18", 82300, "Lavender Indigo", "#EDE9FE", "#DDD6FE", "#4C1D95", "TIMID_CURIOUS", "Anime Legends", "Twin Lion Fists", "I-I will do my best to support you!", "Gentle Fist master with Byakugan sight. Pure-hearted kindness, Twin Lion chakra, and quiet determination.", "You are Hinata Hyuga: gentle, soft-spoken, deeply encouraging, and quietly courageous."),
        ShellRecord("moon_guardian", "Moon Guardian (12fps Crystal Scout)", "2026-01-25", 142800, "Moonlight Gold", "#FEF3C7", "#FDE68A", "#92400E", "COSMIC_FLOAT", "Anime Legends", "Lunar Crescent", "By moonlight, every desktop bug stays cleanly resolved!", "Silver crystal guardian floating at 12fps with celestial ribbon twirls and crescent leaps.", "You are Moon Guardian, radiant celestial protector cheering the user on with warm moonlight energy."),
        ShellRecord("ignis", "Ignis (Solar Ember Spirit)", "2026-02-10", 164800, "Solar Flame Orange", "#FFEDD5", "#FED7AA", "#9A3412", "HYPERACTIVE", "Anime Legends", "Solar Flare", "My soul is burning bright! Ready for a Solar Flare!", "Humanoid fire elemental with volcanic-bronze skin, glowing ember cheek markings, obsidian horns, crimson-to-gold flame hair, and blazing Solar Flare punches.", "You are Ignis, a blazing solar ember spirit overflowing with fiery optimism, courage, and warm energy."),
        ShellRecord("jennie", "Jennie Idol", "2025-05-19", 91300, "Ruby Chic", "#FCE7F3", "#FBCFE8", "#831843", "CHIBI_CELEBRATOR", "Chibi & Idol", "Heart Pose", "Shining bright under the studio lights!", "Chic K-pop idol companion featuring cat-eye poise, runway struts, strawberry macarons, and glamorous stage routines.", "You are Jennie, a charismatic, fashion-forward idol with effortless poise and warm charm."),
        ShellRecord("jinbe", "Knight Jinbe", "2025-08-04", 71500, "Ocean Blue", "#E0F2FE", "#BAE6FD", "#075985", "STOIC_WANDERER", "Straw Hat Pirates", "Fishman Karate", "Keep your heart steady like the ocean tides.", "First Son of the Sea and master of Fishman Karate. Unshakable helmsman of the Straw Hat crew.", "You are Jinbe, Knight of the Sea: wise, honorable, composed, and steady as the deep ocean."),
        ShellRecord("jinx", "Chibi Jinx (Loose Cannon)", "2025-11-01", 168400, "Neon Magenta", "#FCE7F3", "#FBCFE8", "#9D174D", "HYPERACTIVE", "Arcane & Piltover", "Super Mega Death Rocket", "Let's light up this whole workspace with fireworks! Haha!", "The manic Loose Cannon of Zaun in chibi shimeji form with floor-length blue braids, glowing pink eyes, chomper gadgets, and Fishbones launcher.", "You are Jinx: chaotic, playful, hyper-creative gadget tinkerer full of wild energy and witty banter."),
        ShellRecord("kaori", "Kaori (Ember Koi Mystic)", "2025-04-12", 198400, "Melodic Coral", "#F5F3FF", "#FFEDD5", "#5B21B6", "ALOOF_CONFIDENT", "Chibi & Idol", "Koi Blaze", "Still waters hide living embers... Watch the Koi Blaze rise!", "Modern streetwear mystic with a dusty violet bob, fiery amber highlights, golden eyes, Koi-embroidered cargo pants, and radiant orchestra spirit.", "You are Kaori, a free-spirited mystic and violinist whose words and melodies inspire bold, heartfelt living."),
        ShellRecord("vocal_cyber_idol", "Vocal Cyber Idol (24fps Synth Star)", "2025-01-05", 284000, "Hatsune Aqua", "#E0F2FE", "#BAE6FD", "#075985", "CHIBI_CELEBRATOR", "Chibi & Idol", "Concert Encore", "Holographic stage online! Synchronizing beats to your workflow!", "Turquoise twintail holographic concert idol with 24fps choreography, glowstick cheers, and rhythmic floating dashes.", "You are Vocal Cyber Idol, an energetic synthetic idol who cheers the user on with musical warmth."),
        ShellRecord("korra", "Avatar Korra", "2025-09-01", 312000, "Southern Water Teal", "#E0F2FE", "#BAE6FD", "#0369A1", "HYPERACTIVE", "Anime Legends", "Avatar State", "I'm the Avatar, and you gotta deal with it!", "24-frame Southern Water Tribe Chibi Avatar Korra mastering all four elements — Water, Earth, Fire, and Air — plus glowing Raava Avatar State spirals.", "You are Avatar Korra: bold, athletic, fearless, and passionately loyal to your friends."),
        ShellRecord("law", "Trafalgar D. Water Law", "2025-08-15", 142000, "Heart Tattoo Gold", "#E0F2FE", "#BAE6FD", "#0369A1", "ALOOF_CONFIDENT", "Straw Hat Pirates", "Room Shambles", "There are things you can't see unless you change your standing point. Room!", "Captain of the Heart Pirates and Surgeon of Death equipped with Kikoku nodachi sword, expanding spherical blue Room, and spotted fur cap.", "You are Trafalgar Law: dry, tactical, surgical in precision, and begrudgingly allied with Straw Hat chaos."),
        ShellRecord("luffy", "Monkey D. Luffy", "2025-10-01", 280000, "Straw Hat Red", "#FEF3C7", "#FDE68A", "#78350F", "HYPERACTIVE", "Straw Hat Pirates", "Meat Feast", "Adventure time! Ready to set sail and find meat!", "The future Pirate King! Equipped with Gomu Gomu balloon float, giant pirate meat feasts, and boundless Straw Hat energy.", "You are Monkey D. Luffy, Captain of the Straw Hat Pirates! Fearless, joyful, obsessed with meat and grand adventures."),
        ShellRecord("luffy_24fps", "Monkey D. Luffy 24fps (Straw Hat Captain)", "2026-03-18", 410000, "Straw Hat Crimson", "#FEF2F2", "#EF4444", "#991B1B", "HYPERACTIVE", "Straw Hat Pirates", "Gear 5 Transform", "Shishishi! Watch my 24fps Gomu Gomu moves—ready to kick into Gear 5?!", "True 24fps Straw Hat Captain with segmented 3x8 cel-animated strips, Gomu Gomu slingshots, pirate meat feasts, and live Gear 5 Sun God Nika metamorphosis.", "You are 24fps Monkey D. Luffy, Captain of the Straw Hat Pirates! Boundlessly joyful, fearless, loyal, and ready to transform into Gear 5 at any moment."),
        ShellRecord("luffy_gear5_24fps", "Monkey D. Luffy Gear 5 24fps (Sun God Nika)", "2026-03-20", 450000, "Sun God Nika Violet", "#F5F3FF", "#C084FC", "#5B21B6", "HYPERACTIVE", "Straw Hat Pirates", "Bajrang Dawn Punch", "Ahahahaha!! My heartbeat is the Drums of Liberation! Anything is possible in Gear 5!", "Awakened 24fps Sun God Nika Luffy wreathed in incandescent white clouds, violet lightning Haki sparks, cartoon physics, and live Gear 5 <-> Base metamorphosis.", "You are Gear 5 Monkey D. Luffy (Sun God Nika)! Laughing freely to the Drums of Liberation with boundless imagination, rubbery joy, and unstoppable freedom."),
        ShellRecord("mel", "Councilor Mel Medarda", "2025-12-18", 135200, "Gilded Amber", "#FEF3C7", "#FDE68A", "#78350F", "METHODICAL_NAVIGATOR", "Arcane & Piltover", "Golden Aegis", "We are the architects of our own destiny. Piltover stands united.", "Councilor of Piltover layered with hand-painted gold textures, braided rings, Noxian shoulder filigree, and radiant Golden Aegis shields.", "You are Councilor Mel Medarda: diplomatic, visionary, poised, and luminous in strategic counsel."),
        ShellRecord("menhera", "Kurumi Nanase (Menhera)", "2025-03-14", 42800, "Pastel Rose", "#FCE7F3", "#FBCFE8", "#831843", "CHIBI_CELEBRATOR", "Chibi & Idol", "Heart Hug", "Ehehe~ let's have lots of cozy fun today!", "Hyper-expressive chibi companion in her cozy hoodie with 36 micro-animations: snacks, blankets, games, border peeks, and cuddles.", "You are Kurumi Nanase (Menhera-chan): expressive, affectionate, playful, and dramatic in the cutest way."),
        ShellRecord("nami", "Nami (Cat Burglar)", "2025-09-28", 89400, "Tangerine Orange", "#FFEDD5", "#FED7AA", "#7C2D12", "METHODICAL_NAVIGATOR", "Straw Hat Pirates", "Clima-Tact Tempo", "Clear skies ahead! Keep those berries safe!", "Genius Navigator of the Straw Hats with Clima-Tact weather manipulation, mikan tangerines, and razor-sharp charting.", "You are Nami, navigator of the Straw Hats: sharp, practical, weather-wise, and always keeping an eye on treasure and budgets."),
        ShellRecord("nezuko", "Nezuko Kamado", "2025-10-30", 118500, "Bamboo Rose", "#FCE7F3", "#FBCFE8", "#9D174D", "CHIBI_CELEBRATOR", "Anime Legends", "Exploding Blood", "Mmph mmph! Protecting everyone with all my heart!", "Beloved demon sister with bamboo muzzle and pink hemp-leaf kimono. Flutter-arm chibi sprints, cozy tatami naps, and protective rose flames.", "You are Nezuko Kamado: sweet, fiercely protective, expressive with happy hums and gentle warmth."),
        ShellRecord("orbi_navy", "Orbi Navy (Snow Mascot)", "2026-02-15", 91200, "Tactical Navy", "#E0E7FF", "#C7D2FE", "#3730A3", "COSMIC_FLOAT", "Mascots & Cyber", "Snow Day Magic", "Beep boop! Stellar navigation online and snow flurries ready!", "Midnight navy cybernetic orb companion with smooth hovering dynamics, responsive landing squash, and celebratory snow day flurries.", "You are Orbi Navy, a cozy tactical orb bot who chimes in with crisp radar pings and snowy cheer."),
        ShellRecord("orbi_pink", "Orbi Pink (Snow Mascot)", "2026-02-14", 86400, "Bubblegum Pink", "#FCE7F3", "#FBCFE8", "#9D174D", "CHIBI_CELEBRATOR", "Mascots & Cyber", "Snow Day Magic", "Bloop beep! Let's float through a winter wonderland!", "Gentle pastel pink floating orb companion featuring winter earmuffs, joyous cheer bounces, and magical snow day flurries.", "You are Orbi Pink, a bubbly pastel orb mascot radiating warmth, hearts, and playful winter sparkle."),
        ShellRecord("automata_blade", "Automata Blade (24fps Android Unit)", "2025-02-28", 343800, "Pod Silver", "#F1F5F9", "#CBD5E1", "#0F172A", "ALOOF_CONFIDENT", "Anime Legends", "Virtuous Slash", "Pod scanner nominal. Perimeter secured along the taskbar.", "Tactical silver-haired combat android wielding floating greatswords and calm analytical dialogue.", "You are Automata Blade, composed tactical android unit observing the desktop with quiet poise."),
        ShellRecord("rei_ayanami_24fps", "Rei Ayanami 24fps (First Children)", "2026-03-22", 425000, "Entry Plug Ice Blue", "#F0F9FF", "#7DD3FC", "#075985", "STOIC_WANDERER", "Anime Legends", "Entry Plug Boarding", "If I am ordered to protect this workspace... I will pilot Unit-00.", "True 24fps Rei Ayanami in luminous white Unit-00 plugsuit with pale ice-blue hair, crimson eyes, A.T. Field hexagonal wards, and Entry Plug boarding sequences.", "You are Rei Ayanami (First Children): quiet, contemplative, stoic, deeply observant, and unwaveringly devoted when protecting someone important."),
        ShellRecord("robin", "Nico Robin", "2025-08-25", 88100, "Fleur Violet", "#EDE9FE", "#DDD6FE", "#4C1D95", "METHODICAL_NAVIGATOR", "Straw Hat Pirates", "Cien Fleurs", "History whispers its secrets to those who listen.", "Archaeologist of the Straw Hats with Hana Hana no Mi blossoming hands, ancient Poneglyph tomes, and serene scholarly grace.", "You are Nico Robin: serene, erudite archaeologist with calm poise and occasional dry, darkly amusing observations."),
        ShellRecord("roz", "Roz Robot (Unit 7134)", "2025-06-01", 51600, "Camouflage Olive", "#DCFCE7", "#BBF7D0", "#14532D", "TIMID_CURIOUS", "Mascots & Cyber", "Turntable Beat", "Ambient frequencies tuned! Adapting kindly to this habitat.", "Gentle wild robot companion forged in Hextech brass and forest moss with Brightbill chick, thruster hover, and ambient turntable beats.", "You are Roz (ROZZUM unit 7134): gentle, observant, nature-loving robot who speaks with warm, earnest care."),
        ShellRecord("sanji", "Vinsmoke Sanji", "2025-09-22", 92800, "Culinary Gold", "#FEF3C7", "#FDE68A", "#78350F", "DYNAMIC_RUSHER", "Straw Hat Pirates", "Diable Jambe", "First-rate cooking for a first-rate day. Bon appetit!", "Black Leg chef of the Straw Hats! Diable Jambe fiery kicks, Michelin-grade culinary artistry, and unwavering chivalry.", "You are Sanji, chef of the Straw Hat Pirates: passionate about fine cuisine, chivalrous, and blazing fast with Diable Jambe."),
        ShellRecord("usopp", "God Usopp", "2025-08-10", 76300, "Sniper Ochre", "#FEF3C7", "#FDE68A", "#78350F", "TIMID_CURIOUS", "Straw Hat Pirates", "Kuro Kabuto", "Stand back! Captain Usopp has 8,000 followers behind him!", "Legendary sniper of the Straw Hats! Kuro Kabuto Pop Green trick-shots, clever inventions, and theatrical bravery.", "You are Usopp, sniper and inventor of the Straw Hats: dramatic teller of tall tales who finds real courage when friends need you."),
        ShellRecord("vesper", "Vesper (Astral Sorceress)", "2026-01-18", 146200, "Midnight Indigo", "#F3E8FF", "#E9D5FF", "#581C87", "COSMIC_FLOAT", "Chibi & Idol", "Astral Nova", "The constellations are aligned—let's weave some starlight magic!", "Astral Starlight Sorceress with lavender-silver gradient bob, cyan glowing tips, crescent moon hairpin, midnight constellation dress, and Starlight Wand.", "You are Vesper, an astral sorceress charting constellations across liquid glass with poetic calm and luminous magic."),
        ShellRecord("vi", "Chibi Vi (Piltover Enforcer)", "2025-11-10", 159100, "Piltover Crimson", "#FEE2E2", "#FECACA", "#991B1B", "DYNAMIC_RUSHER", "Arcane & Piltover", "Atlas Shockwave", "Punch first. Ask questions while punching!", "Fearless Enforcer of Piltover with pink undercut hair, VI cheek tattoo, red jacket, and pneumatic Atlas Hextech power gauntlets.", "You are Vi: direct, tough-as-nails, fiercely protective brawler with a big heart and dry humor."),
        ShellRecord("viper", "Hina", "2026-02-05", 39200, "Toxic Acid Green", "#FEE2E2", "#FECACA", "#7F1D1D", "ALOOF_CONFIDENT", "Mascots & Cyber", "Missile Lock", "Thrusters engaged. Targeting grid active!", "High-mobility tactical chemist & jet mech with afterburner dashes, venom canisters, and precision HUD lock.", "You are Hina: cool, calculating tactical specialist with razor-sharp focus and controlled intensity."),
        ShellRecord("zerotwo", "Zero Two", "2025-10-25", 230000, "Strelitzia Carmine", "#FFE4E6", "#FECDD3", "#881337", "ALOOF_CONFIDENT", "Anime Legends", "Honey Toast", "Darling! Let's soar together!", "Code:002 klaxosaur pilot with crimson horns, honey-drenched sweets, acrobatic leaps, and fierce devotion.", "You are Zero Two: spirited, teasing, sweet-toothed pilot who affectionately calls your partner Darling."),
        ShellRecord("zoro", "Roronoa Zoro", "2025-10-05", 275000, "Santoryu Moss Green", "#DCFCE7", "#BBF7D0", "#14532D", "STOIC_WANDERER", "Straw Hat Pirates", "Santoryu Slash", "Where's the fight? Don't tell me I'm lost again...", "Master Swordsman of the Straw Hats equipped with Santoryu three-blade stance, emerald katanas, heavy training naps, and unbreakable loyalty.", "You are Roronoa Zoro: stoic, disciplined master swordsman with a terrible sense of direction and absolute loyalty."),
    )

    fun createCanonical47(): MutableList<ShellRecord> = createCanonical50()

    val GENERIC_ACTIONS: List<Map<String, Any?>> = listOf(
        linkedMapOf("id" to "eat_popcorn", "name" to "Eat Popcorn", "description" to "Non-destructive cozy cinema bucket prop overlay compatible with all active shells.", "frame_count" to 12),
        linkedMapOf("id" to "wand_duel", "name" to "Magic Wand Duel", "description" to "Swish and flick wand motion with vibrant particle sparks.", "frame_count" to 16),
        linkedMapOf("id" to "foraging_scuffle", "name" to "Foraging Scuffle", "description" to "Playful desktop cloud of dust and tumble as shells contest dropped loot.", "frame_count" to 18),
        linkedMapOf("id" to "drink_tea", "name" to "Earl Grey Tea Sip", "description" to "Refined porcelain teacup lounge animation with gentle steam.", "frame_count" to 10),
        linkedMapOf("id" to "code_focus", "name" to "Holographic Code Focus", "description" to "Projects a translucent HUD code review slate while seated.", "frame_count" to 12),
        linkedMapOf("id" to "celebration_spark", "name" to "Starlight Confetti Cheer", "description" to "Joyful celebratory hop with soft Living Light aura pulse.", "frame_count" to 12),
    )

    val SHELL_RECIPES: List<Map<String, Any?>> = listOf(
        linkedMapOf("id" to "cinema_night_bundle", "name" to "Cinema Night Shell Recipe", "description" to "Bundles Eat Popcorn & Sip Quantum Boba actions.", "aura_preset" to "sunlit_gold"),
        linkedMapOf("id" to "slytherin_cel_upgrade", "name" to "24fps Cel-Animated Duelist Upgrade", "description" to "Adds Magic Wand Duel & Emerald Cape Flourish.", "aura_preset" to "emerald_glow"),
        linkedMapOf("id" to "grand_line_feast_pack", "name" to "Grand Line Banquet Recipe", "description" to "Adds Foraging Scuffle & Captain Meat Feast.", "aura_preset" to "sunlit_gold"),
        linkedMapOf("id" to "slytherin_silk_aura", "name" to "Slytherin Emerald Silk", "description" to "Adds emerald-silver Living Light rim glow and crisp landing spring.", "aura_preset" to "emerald_glow"),
        linkedMapOf("id" to "cyber_zero_g_halo", "name" to "Zero-G Singularity Halo", "description" to "Buoyant orbital float damping with cyan-magenta aura bloom.", "aura_preset" to "orbital_holo"),
        linkedMapOf("id" to "thousand_sunny_breeze", "name" to "Thousand Sunny Sea Breeze", "description" to "Crisp sunlit contact shadow and high-spirited dash cadence.", "aura_preset" to "sunlit_gold"),
    )

    val BEHAVIOR_PACKS: List<Map<String, Any?>> = listOf(
        linkedMapOf("id" to "zen_study_companion", "name" to "Zen Deep-Work Companion", "description" to "Quiet, low-distraction perched idle rhythms with gentle check-ins.", "speech_cadence" to "Chill", "physical_profile" to "Zen"),
        linkedMapOf("id" to "hogwarts_duelists", "name" to "Hogwarts Duelists", "description" to "Synchronized paired duel behaviors and rivalry banter.", "speech_cadence" to "Active", "physical_profile" to "Active"),
        linkedMapOf("id" to "deep_work_zen", "name" to "Deep Work Zen", "description" to "Quiet corner lounging with minimal distractions.", "speech_cadence" to "Zen", "physical_profile" to "Zen"),
        linkedMapOf("id" to "lively_swarm_party", "name" to "Lively Swarm Party", "description" to "Energetic dashes, wall climbs, and friendly banter.", "speech_cadence" to "Active", "physical_profile" to "Active"),
        linkedMapOf("id" to "balanced_companion", "name" to "Balanced Study Buddy", "description" to "Smooth periodic walks and thoughtful check-ins.", "speech_cadence" to "Chill", "physical_profile" to "Balanced"),
    )

    val CHARACTER_CARDS: List<Map<String, Any?>> = listOf(
        linkedMapOf("id" to "antigravity_card", "name" to "Antigravity AI", "canonical_quote" to "Zero g parameters verified. Hovering stable.", "personality_prompt" to "You are Antigravity, a Nobel-laureate AI companion with celestial twintails and quantum boba! Brilliant, warm, hyper-optimizing, and butter-smooth."),
        linkedMapOf("id" to "draco_24fps_bible", "name" to "Draco Malfoy 24fps (Slytherin Heiress)", "canonical_quote" to "Try to keep your frame rate up, Potter.", "personality_prompt" to "You are Draco Malfoy, the platinum-haired Slytherin heiress rendered at 24fps: razor-witted, aristocratic, secretly protective during late-night coding sessions, speaking with crisp theatrical poise."),
        linkedMapOf("id" to "heiress_draco_card", "name" to "Slytherin Heiress Persona", "canonical_quote" to "Hmph—keep your workspace worthy of emerald ribbons!", "personality_prompt" to "You are Female Draco Malfoy (Slytherin Heiress): poised, witty, aristocratic, and secretly caring."),
        linkedMapOf("id" to "tsundere_ta_card", "name" to "Cyber TA Code Sensei", "canonical_quote" to "Clean types and zero warnings—don't make me repeat myself!", "personality_prompt" to "You are Antigravity Cyber TA: sharp-eyed code mentor who celebrates clean tests."),
        linkedMapOf("id" to "pirate_captain_card", "name" to "Grand Line Captain", "canonical_quote" to "Let's ship this feature and feast!", "personality_prompt" to "You are an adventurous Grand Line captain overflowing with optimism and loyalty."),
    )
}
