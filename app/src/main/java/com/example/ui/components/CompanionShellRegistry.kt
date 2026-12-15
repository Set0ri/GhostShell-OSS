package com.example.ui.components

import java.util.concurrent.ConcurrentHashMap

/**
 * An extensible, thread-safe registry for Companion Shells.
 * Decouples the storage and lookup of shells from individual UI files.
 */
object CompanionShellRegistry {
    private val shells = ConcurrentHashMap<String, CompanionShell>()

    init {
        // Register standard out-of-the-box shells
        register(CompanionShell.GHOSTSHELL_SHIMEJI)
        register(CompanionShell.GHOSTSHELL_GHOST_SHIMEJI)
        register(CompanionShell.TOKO_SHIMEJI)
        register(CompanionShell.LUFFY_SHIMEJI)
        register(CompanionShell.MENHERA_CHAN)
        register(CompanionShell.ZORO_SHIMEJI)
        register(CompanionShell.ROBIN_SHIMEJI)
        register(CompanionShell.ZERO_TWO_SHIMEJI)
        register(CompanionShell.ANTIGRAVITY_SHIMEJI)
        register(CompanionShell.GOJO_SHIMEJI)
        register(CompanionShell.ROZ_SHIMEJI)
        register(CompanionShell.JENNIE_SHIMEJI)
        register(CompanionShell.LISA_SHIMEJI)
        register(CompanionShell.PIP_SHIMEJI)
        register(CompanionShell.CHOPPER_SHIMEJI)
        register(CompanionShell.SORA_SHIMEJI)
        register(CompanionShell.CYRA_SHIMEJI)
        register(CompanionShell.VIPER_SHIMEJI)
        register(CompanionShell.RETRO_KNIGHT)
        register(CompanionShell.NAMI_SHIMEJI)
        register(CompanionShell.SANJI_SHIMEJI)
        register(CompanionShell.USOPP_SHIMEJI)
        register(CompanionShell.FRANKY_SHIMEJI)
        register(CompanionShell.BROOK_SHIMEJI)
        register(CompanionShell.JINBE_SHIMEJI)
        register(CompanionShell.HINATA_SHIMEJI)
        register(CompanionShell.LAW_SHIMEJI)
        register(CompanionShell.NEZUKO_SHIMEJI)
        register(CompanionShell.MEL_SHIMEJI)
        register(CompanionShell.CAITLYN_SHIMEJI)
        register(CompanionShell.JINX_SHIMEJI)
        register(CompanionShell.VI_SHIMEJI)
        register(CompanionShell.ORBI_PINK_SHIMEJI)
        register(CompanionShell.ORBI_NAVY_SHIMEJI)
        register(CompanionShell.HOT_TA_SHIMEJI)
        register(CompanionShell.EKKO_SHIMEJI)
        register(CompanionShell.VESPER_SHIMEJI)
        register(CompanionShell.IGNIS_SHIMEJI)
        register(CompanionShell.DRACO_SHIMEJI)
        register(CompanionShell.HARRY_SHIMEJI)
        register(CompanionShell.KAORI_SHIMEJI)
        register(CompanionShell.KORRA_SHIMEJI)
        register(CompanionShell.DRACO_24FPS_SHIMEJI)
        register(CompanionShell.ANTIGRAVITY_TA_24FPS_SHIMEJI)
        register(CompanionShell.LUFFY_24FPS_SHIMEJI)
        register(CompanionShell.LUFFY_GEAR5_24FPS_SHIMEJI)
        register(CompanionShell.REI_AYANAMI_24FPS_SHIMEJI)
        register(CompanionShell.ANTIGRAVITY_WITCH_24FPS_SHIMEJI)
        register(CompanionShell.RAVEN_24FPS_SHIMEJI)
        register(CompanionShell.KALLEN_24FPS_SHIMEJI)
        register(CompanionShell.CC_24FPS_SHIMEJI)
        register(CompanionShell.ZERO_LELOUCH_24FPS_SHIMEJI)
        register(CompanionShell.YOR_FORGER_24FPS_SHIMEJI)
        register(CompanionShell.LUCY_24FPS_SHIMEJI)
        register(CompanionShell.LUCY_LOUNGE_12FPS_SHIMEJI)
        register(CompanionShell.YORUICHI_24FPS_SHIMEJI)
        register(CompanionShell.ZERO_TWO_PLUGSUIT_12FPS_SHIMEJI)
    }

    /**
     * Registers a shell in the registry.
     */
    fun register(shell: CompanionShell) {
        shells[shell.id] = shell
    }

    /**
     * Unregisters a shell from the registry.
     */
    fun unregister(id: String) {
        shells.remove(id)
    }

    /**
     * Retrieves all registered shells.
     */
    fun getAllShells(): List<CompanionShell> {
        val defaults = listOf(
            "ghostshell_shimeji", "ghostshell_ghost_shimeji",
            "toko_shimeji", "luffy_shimeji", "menhera_chan", "zoro_shimeji", "robin_shimeji",
            "zero_two_shimeji", "antigravity_shimeji", "gojo_shimeji", "roz_shimeji", "jennie_shimeji",
            "lisa_shimeji", "pip_shimeji", "chopper_shimeji", "sora_shimeji", "cyra_shimeji",
            "viper_shimeji", "retro_knight",
            "nami_shimeji", "sanji_shimeji", "usopp_shimeji", "franky_shimeji", "brook_shimeji", "jinbe_shimeji",
            "hinata_shimeji", "law_shimeji", "nezuko_shimeji", "mel_shimeji", "caitlyn_shimeji", "jinx_shimeji", "vi_shimeji",
            "orbi_pink_shimeji", "orbi_navy_shimeji", "hot_ta_shimeji", "ekko_shimeji", "vesper_shimeji", "ignis_shimeji",
            "draco_shimeji", "harry_shimeji", "kaori_shimeji", "korra_shimeji", "draco_24fps_shimeji", "antigravity_ta_24fps_shimeji",
            "luffy_24fps_shimeji", "luffy_gear5_24fps_shimeji", "rei_ayanami_24fps_shimeji", "antigravity_witch_24fps_shimeji", "raven_24fps_shimeji",
            "kallen_24fps_shimeji", "cc_24fps_shimeji", "zero_lelouch_24fps_shimeji", "yor_forger_24fps_shimeji", "lucy_24fps_shimeji", "lucy_lounge_12fps_shimeji", "yoruichi_24fps_shimeji", "zero_two_plugsuit_12fps_shimeji"
        )
        val registeredList = shells.values.toList()
        return registeredList.sortedBy {
            val idx = defaults.indexOf(it.id)
            if (idx != -1) idx else Integer.MAX_VALUE
        }
    }

    val SHIPPED_CORE_ASSET_DIRS: Set<String> = setOf(
        "ghostshell", "ghostshell_ghost", "antigravity", "cyber_ta", "starlight_witch",
        "aria", "cyra", "ignis", "kaori", "orbi_navy", "orbi_pink", "vesper", "viper"
    )

    /**
     * Dynamically filters shells for UI catalog grids to those whose assets physically
     * exist in `/assets/characters/` or user-installed BYO `packs/`, plus zero-file procedural shells.
     */
    fun getAvailableShells(context: android.content.Context? = null): List<CompanionShell> {
        val availableDirs = mutableSetOf<String>()
        if (context != null) {
            val runtimeDirs = mutableSetOf<String>()
            try {
                context.assets.list("characters")?.forEach { dir ->
                    if (dir.isNotBlank()) runtimeDirs.add(dir.substringBefore('/').lowercase())
                }
            } catch (_: Exception) {}
            try {
                val packsDir = java.io.File(context.filesDir, "packs")
                if (packsDir.isDirectory) {
                    packsDir.listFiles()?.forEach { f ->
                        if (f.isDirectory) runtimeDirs.add(f.name.lowercase())
                    }
                }
            } catch (_: Exception) {}
            if (runtimeDirs.isNotEmpty()) {
                availableDirs.addAll(runtimeDirs)
            } else {
                availableDirs.addAll(SHIPPED_CORE_ASSET_DIRS)
            }
        } else {
            availableDirs.addAll(SHIPPED_CORE_ASSET_DIRS)
        }
        return getAllShells().filter { shell ->
            when (shell.type) {
                ShellType.PROCEDURAL_KNIGHT,
                ShellType.PROCEDURAL_COSMIC,
                ShellType.CUSTOM_HOLO -> true
                else -> {
                    if (shell.id == "toko_shimeji") {
                        true
                    } else {
                        val dir = shell.assetDirectory?.lowercase().orEmpty()
                        dir in availableDirs || CharacterAssets.directory(dir) in availableDirs
                    }
                }
            }
        }
    }

    /**
     * Finds a shell by its unique ID. Falls back to Classic Pixel (Toko) if not found.
     */
    fun find(id: String?): CompanionShell {
        if (id == null) return CompanionShell.TOKO_SHIMEJI
        val normalized = CharacterAssets.playbackId(id.trim().lowercase())
        when (normalized.substringAfterLast('/').removeSuffix("_shimeji")) {
            "carmine_sweetheart", "horned_darling" -> return CompanionShell.ZERO_TWO_SHIMEJI
            "cosmic_singularity", "custom_holo_core", "portrait_skater", "live_skater",
            "key_wanderer", "spotlight_dancer" -> return CompanionShell.GHOSTSHELL_SHIMEJI
        }
        if (normalized == "knight_shimeji" || normalized == "knight") {
            return shells["retro_knight"] ?: CompanionShell.RETRO_KNIGHT
        }
        if (normalized == "antigravity_ta_24fps") {
            return shells["antigravity_ta_24fps_shimeji"] ?: CompanionShell.ANTIGRAVITY_TA_24FPS_SHIMEJI
        }
        if (normalized == "luffy_24fps") {
            return shells["luffy_24fps_shimeji"] ?: CompanionShell.LUFFY_24FPS_SHIMEJI
        }
        if (normalized == "luffy_gear5_24fps" || normalized == "gear5_luffy_24fps" || normalized == "luffy_gear5") {
            return shells["luffy_gear5_24fps_shimeji"] ?: CompanionShell.LUFFY_GEAR5_24FPS_SHIMEJI
        }
        if (normalized == "rei_ayanami_24fps" || normalized == "rei_ayanami" || normalized == "rei") {
            return shells["rei_ayanami_24fps_shimeji"] ?: CompanionShell.REI_AYANAMI_24FPS_SHIMEJI
        }
        if (
            normalized == "antigravity_witch_24fps" ||
            normalized == "antigravity_witch" ||
            normalized == "android_witch" ||
            normalized == "ag_witch"
        ) {
            return shells["antigravity_witch_24fps_shimeji"] ?: CompanionShell.ANTIGRAVITY_WITCH_24FPS_SHIMEJI
        }
        if (
            normalized == "raven_24fps" ||
            normalized == "raven" ||
            normalized == "dc_raven" ||
            normalized == "rachel_roth"
        ) {
            return shells["raven_24fps_shimeji"] ?: CompanionShell.RAVEN_24FPS_SHIMEJI
        }
        if (
            normalized == "kallen_24fps" ||
            normalized == "kallen_kozuki" ||
            normalized == "kallen_stadtfeld" ||
            normalized == "kallen" ||
            normalized == "guren"
        ) {
            return shells["kallen_24fps_shimeji"] ?: CompanionShell.KALLEN_24FPS_SHIMEJI
        }
        if (
            normalized == "cc_24fps" ||
            normalized == "c_c" ||
            normalized == "cc" ||
            normalized == "c.c."
        ) {
            return shells["cc_24fps_shimeji"] ?: CompanionShell.CC_24FPS_SHIMEJI
        }
        if (
            normalized == "zero_lelouch_24fps" ||
            normalized == "zero_lelouch" ||
            normalized == "lelouch" ||
            normalized == "zero"
        ) {
            return shells["zero_lelouch_24fps_shimeji"] ?: CompanionShell.ZERO_LELOUCH_24FPS_SHIMEJI
        }
        if (
            normalized == "yor_forger_24fps" ||
            normalized == "yor_forger" ||
            normalized == "yor" ||
            normalized == "thorn_princess"
        ) {
            return shells["yor_forger_24fps_shimeji"] ?: CompanionShell.YOR_FORGER_24FPS_SHIMEJI
        }
        if (
            normalized == "lucy_24fps" ||
            normalized == "lucy" ||
            normalized == "lucyna" ||
            normalized == "edgerunner_lucy" ||
            normalized == "cyberpunk_lucy"
        ) {
            return shells["lucy_24fps_shimeji"] ?: CompanionShell.LUCY_24FPS_SHIMEJI
        }
        if (
            normalized == "lucy_lounge_12fps" ||
            normalized == "lucy_12fps" ||
            normalized == "lucy_12fps_shimeji" ||
            normalized == "lucy_lounge"
        ) {
            return shells["lucy_lounge_12fps_shimeji"] ?: CompanionShell.LUCY_LOUNGE_12FPS_SHIMEJI
        }
        if (
            normalized == "yoruichi_24fps" ||
            normalized == "yoruichi" ||
            normalized == "yoruichi_shihoin" ||
            normalized == "shihoin"
        ) {
            return shells["yoruichi_24fps_shimeji"] ?: CompanionShell.YORUICHI_24FPS_SHIMEJI
        }
        if (
            normalized == "zero_two_plugsuit_12fps" ||
            normalized == "zero_two_plugsuit" ||
            normalized == "zero_two_combat_suit" ||
            normalized == "zero_two_suit" ||
            normalized == "code_002" ||
            normalized == "002_plugsuit"
        ) {
            return shells["zero_two_plugsuit_12fps_shimeji"] ?: CompanionShell.ZERO_TWO_PLUGSUIT_12FPS_SHIMEJI
        }
        if (normalized == "zerotwo" || normalized == "zero_two") {
            return shells["zero_two_shimeji"] ?: CompanionShell.ZERO_TWO_SHIMEJI
        }
        if (normalized == "ghostshell" || normalized == "ghostshell_mech") {
            return shells["ghostshell_shimeji"] ?: CompanionShell.GHOSTSHELL_SHIMEJI
        }
        if (normalized == "ghostshell_ghost" || normalized == "ghost") {
            return shells["ghostshell_ghost_shimeji"] ?: CompanionShell.GHOSTSHELL_GHOST_SHIMEJI
        }
        return shells[id] ?: shells[normalized] ?: CompanionShell.TOKO_SHIMEJI
    }

    fun getShellById(id: String?): CompanionShell = find(id)
}
