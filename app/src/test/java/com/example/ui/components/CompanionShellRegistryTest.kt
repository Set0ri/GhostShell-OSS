package com.example.ui.components

import org.junit.Assert.*
import org.junit.Test

class CompanionShellRegistryTest {

    @Test
    fun registry_containsMenheraChanShell() {
        val shell = CompanionShellRegistry.find("menhera_chan")
        assertNotNull(shell)
        assertEquals("menhera_chan", shell.id)
        assertEquals("Kurumi Nanase", shell.name)
        assertEquals(ShellType.SPRITE_PNG, shell.type)
        assertEquals("menhera", shell.assetDirectory)
        assertTrue(shell.description.contains("LINE") || shell.description.contains("WeChat"))
    }

    @Test
    fun registry_getAllShellsIncludesMenheraInOrder() {
        val allShells = CompanionShellRegistry.getAllShells()
        val shellIds = allShells.map { it.id }

        assertTrue(shellIds.contains("toko_shimeji"))
        assertTrue(shellIds.contains("luffy_shimeji"))
        assertTrue(shellIds.contains("menhera_chan"))
        assertTrue(shellIds.contains("zoro_shimeji"))
        assertTrue(shellIds.contains("robin_shimeji"))
        assertTrue(shellIds.contains("zero_two_shimeji"))
        assertTrue(shellIds.contains("antigravity_shimeji"))
        assertTrue(shellIds.contains("gojo_shimeji"))
        assertTrue(shellIds.contains("roz_shimeji"))
        assertTrue(shellIds.contains("jennie_shimeji"))
        assertTrue(shellIds.contains("lisa_shimeji"))
        assertTrue(shellIds.contains("pip_shimeji"))
        assertTrue(shellIds.contains("chopper_shimeji"))
        assertTrue(shellIds.contains("sora_shimeji"))
        assertTrue(shellIds.contains("cyra_shimeji"))
        assertTrue(shellIds.contains("viper_shimeji"))
        assertTrue(shellIds.contains("retro_knight"))
        assertTrue(shellIds.contains("cosmic_singularity"))
        assertTrue(shellIds.contains("custom_holo_core"))
        assertTrue(shellIds.contains("nami_shimeji"))
        assertTrue(shellIds.contains("sanji_shimeji"))
        assertTrue(shellIds.contains("usopp_shimeji"))
        assertTrue(shellIds.contains("franky_shimeji"))
        assertTrue(shellIds.contains("brook_shimeji"))
        assertTrue(shellIds.contains("jinbe_shimeji"))
        assertTrue(shellIds.contains("hinata_shimeji"))
        assertTrue(shellIds.contains("orbi_pink_shimeji"))
        assertTrue(shellIds.contains("orbi_navy_shimeji"))
        assertTrue(shellIds.contains("hot_ta_shimeji"))
        assertTrue(shellIds.contains("ekko_shimeji"))

        // Verify ordering: menhera_chan appears right after luffy_shimeji, followed by zoro, robin, zero two, antigravity, gojo, roz, jennie, lisa, pip, chopper, sora, cyra, viper, retro_knight
        val luffyIdx = shellIds.indexOf("luffy_shimeji")
        val menheraIdx = shellIds.indexOf("menhera_chan")
        val zoroIdx = shellIds.indexOf("zoro_shimeji")
        val robinIdx = shellIds.indexOf("robin_shimeji")
        val zeroTwoIdx = shellIds.indexOf("zero_two_shimeji")
        val antigravityIdx = shellIds.indexOf("antigravity_shimeji")
        val gojoIdx = shellIds.indexOf("gojo_shimeji")
        val rozIdx = shellIds.indexOf("roz_shimeji")
        val jennieIdx = shellIds.indexOf("jennie_shimeji")
        val lisaIdx = shellIds.indexOf("lisa_shimeji")
        val pipIdx = shellIds.indexOf("pip_shimeji")
        val chopperIdx = shellIds.indexOf("chopper_shimeji")
        val soraIdx = shellIds.indexOf("sora_shimeji")
        val cyraIdx = shellIds.indexOf("cyra_shimeji")
        val viperIdx = shellIds.indexOf("viper_shimeji")
        val retroIdx = shellIds.indexOf("retro_knight")
        val holoCoreIdx = shellIds.indexOf("custom_holo_core")
        val namiIdx = shellIds.indexOf("nami_shimeji")
        val sanjiIdx = shellIds.indexOf("sanji_shimeji")
        val usoppIdx = shellIds.indexOf("usopp_shimeji")
        val frankyIdx = shellIds.indexOf("franky_shimeji")
        val brookIdx = shellIds.indexOf("brook_shimeji")
        val jinbeIdx = shellIds.indexOf("jinbe_shimeji")
        val hinataIdx = shellIds.indexOf("hinata_shimeji")
        val lawIdx = shellIds.indexOf("law_shimeji")
        val nezukoIdx = shellIds.indexOf("nezuko_shimeji")
        assertEquals(luffyIdx + 1, menheraIdx)
        assertEquals(menheraIdx + 1, zoroIdx)
        assertEquals(zoroIdx + 1, robinIdx)
        assertEquals(robinIdx + 1, zeroTwoIdx)
        assertEquals(zeroTwoIdx + 1, antigravityIdx)
        assertEquals(antigravityIdx + 1, gojoIdx)
        assertEquals(gojoIdx + 1, rozIdx)
        assertEquals(rozIdx + 1, jennieIdx)
        assertEquals(jennieIdx + 1, lisaIdx)
        assertEquals(lisaIdx + 1, pipIdx)
        assertEquals(pipIdx + 1, chopperIdx)
        assertEquals(chopperIdx + 1, soraIdx)
        assertEquals(soraIdx + 1, cyraIdx)
        assertEquals(cyraIdx + 1, viperIdx)
        assertEquals(viperIdx + 1, retroIdx)
        assertEquals(holoCoreIdx + 1, namiIdx)
        assertEquals(namiIdx + 1, sanjiIdx)
        assertEquals(sanjiIdx + 1, usoppIdx)
        assertEquals(usoppIdx + 1, frankyIdx)
        assertEquals(frankyIdx + 1, brookIdx)
        assertEquals(brookIdx + 1, jinbeIdx)
        assertEquals(jinbeIdx + 1, hinataIdx)
        assertEquals(hinataIdx + 1, lawIdx)
        assertEquals(lawIdx + 1, nezukoIdx)
    }

    @Test
    fun registry_containsHinataShell() {
        val shell = CompanionShellRegistry.find("hinata_shimeji")
        assertNotNull(shell)
        assertEquals("hinata_shimeji", shell.id)
        assertEquals("Hinata Hyūga (The Last)", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("hinata", shell.assetDirectory)
    }

    @Test
    fun registry_containsZoroShell() {
        val shell = CompanionShellRegistry.find("zoro_shimeji")
        assertNotNull(shell)
        assertEquals("zoro_shimeji", shell.id)
        assertEquals("Roronoa Zoro", shell.name)
        assertEquals(ShellType.SPRITE_PNG, shell.type)
        assertEquals("zoro", shell.assetDirectory)
        assertTrue(shell.description.contains("Santoryu") || shell.description.contains("Swordsman"))
    }

    @Test
    fun registry_containsRobinShell() {
        val shell = CompanionShellRegistry.find("robin_shimeji")
        assertNotNull(shell)
        assertEquals("robin_shimeji", shell.id)
        assertEquals("Nico Robin", shell.name)
        assertEquals(ShellType.SPRITE_PNG, shell.type)
        assertEquals("robin", shell.assetDirectory)
        assertTrue(shell.description.contains("Hana Hana") || shell.description.contains("Arcane"))
    }

    @Test
    fun registry_unknownShellFallsBackToDefault() {
        val fallbackNull = CompanionShellRegistry.find(null)
        assertEquals(CompanionShell.TOKO_SHIMEJI.id, fallbackNull.id)

        val fallbackMissing = CompanionShellRegistry.find("invalid_ghost_shell_999")
        assertEquals(CompanionShell.TOKO_SHIMEJI.id, fallbackMissing.id)
    }

    @Test
    fun registry_allShellsHaveValidAttributes() {
        val allShells = CompanionShellRegistry.getAllShells()
        assertTrue("Catalog should contain at least 6 shells", allShells.size >= 6)

        for (shell in allShells) {
            assertTrue("Shell ID must not be blank", shell.id.isNotBlank())
            assertTrue("Shell name must not be blank", shell.name.isNotBlank())
            assertTrue("Shell description must not be blank", shell.description.isNotBlank())
            assertTrue("Shell deploy count must not be blank", shell.deployCount.isNotBlank())
        }
    }

    @Test
    fun registry_containsAntigravityShell() {
        val shell = CompanionShellRegistry.find("antigravity_shimeji")
        assertNotNull(shell)
        assertEquals("antigravity_shimeji", shell.id)
        assertEquals("Antigravity", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("antigravity", shell.assetDirectory)
        assertTrue(shell.description.contains("Nobel-class AI entity"))
    }

    @Test
    fun registry_containsGojoShell() {
        val shell = CompanionShellRegistry.find("gojo_shimeji")
        assertNotNull(shell)
        assertEquals("gojo_shimeji", shell.id)
        assertEquals("Satoru Gojo", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("gojo", shell.assetDirectory)
        assertTrue(shell.description.contains("Honored One"))
    }

    @Test
    fun registry_containsRozShell() {
        val shell = CompanionShellRegistry.find("roz_shimeji")
        assertNotNull(shell)
        assertEquals("roz_shimeji", shell.id)
        assertEquals("Roz (Unit 7134)", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("roz", shell.assetDirectory)
        assertTrue(shell.description.contains("Hextech") || shell.description.contains("Wild Robot"))
    }

    @Test
    fun registry_containsJennieShell() {
        val shell = CompanionShellRegistry.find("jennie_shimeji")
        assertNotNull(shell)
        assertEquals("jennie_shimeji", shell.id)
        assertEquals("Jennie (BLACKPINK)", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("jennie", shell.assetDirectory)
        assertTrue(shell.description.contains("BLACKPINK") || shell.description.contains("Solo"))
    }

    @Test
    fun registry_containsLisaShell() {
        val shell = CompanionShellRegistry.find("lisa_shimeji")
        assertNotNull(shell)
        assertEquals("lisa_shimeji", shell.id)
        assertEquals("Lalisa (Lisa)", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("lisa", shell.assetDirectory)
        assertTrue(shell.description.contains("Rockstar") || shell.description.contains("LALISA"))
    }

    @Test
    fun registry_containsPipShell() {
        val shell = CompanionShellRegistry.find("pip_shimeji")
        assertNotNull(shell)
        assertEquals("pip_shimeji", shell.id)
        assertEquals("Pip (Unit P-109)", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("pip", shell.assetDirectory)
        assertTrue(shell.description.contains("retro-futuristic") || shell.description.contains("clover sprout"))
    }

    @Test
    fun registry_containsChopperShell() {
        val shell = CompanionShellRegistry.find("chopper_shimeji")
        assertNotNull(shell)
        assertEquals("chopper_shimeji", shell.id)
        assertEquals("Tony Tony Chopper", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("chopper", shell.assetDirectory)
        assertTrue(shell.description.contains("cotton-candy") || shell.description.contains("reindeer"))
    }

    @Test
    fun registry_containsSoraShell() {
        val shell = CompanionShellRegistry.find("sora_shimeji")
        assertNotNull(shell)
        assertEquals("sora_shimeji", shell.id)
        assertEquals("Sora (Athletic Runner)", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("sora", shell.assetDirectory)
        assertTrue(shell.description.contains("athletic") || shell.description.contains("runner"))
    }

    @Test
    fun registry_containsCyraShell() {
        val shell = CompanionShellRegistry.find("cyra_shimeji")
        assertNotNull(shell)
        assertEquals("cyra_shimeji", shell.id)
        assertEquals("Cyra (Cyberpunk Vanguard)", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("cyra", shell.assetDirectory)
        assertTrue(shell.description.contains("Cyberpunk") || shell.description.contains("cybernetic"))
    }

    @Test
    fun registry_containsViperShell() {
        val shell = CompanionShellRegistry.find("viper_shimeji")
        assertNotNull(shell)
        assertEquals("viper_shimeji", shell.id)
        assertEquals("Viper (K-Pop Assassin)", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("viper", shell.assetDirectory)
        assertTrue(shell.description.contains("assassin") || shell.description.contains("naginata"))
    }

    @Test
    fun registry_containsNamiShell() {
        val shell = CompanionShellRegistry.find("nami_shimeji")
        assertNotNull(shell)
        assertEquals("nami_shimeji", shell.id)
        assertEquals("Nami (Cat Burglar)", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("nami", shell.assetDirectory)
        assertTrue(shell.description.contains("Navigator") || shell.description.contains("Clima-Tact"))
    }

    @Test
    fun registry_containsSanjiShell() {
        val shell = CompanionShellRegistry.find("sanji_shimeji")
        assertNotNull(shell)
        assertEquals("sanji_shimeji", shell.id)
        assertEquals("Sanji (Black Leg)", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("sanji", shell.assetDirectory)
        assertTrue(shell.description.contains("chef") || shell.description.contains("Diable Jambe"))
    }

    @Test
    fun registry_containsUsoppShell() {
        val shell = CompanionShellRegistry.find("usopp_shimeji")
        assertNotNull(shell)
        assertEquals("usopp_shimeji", shell.id)
        assertEquals("God Usopp", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("usopp", shell.assetDirectory)
        assertTrue(shell.description.contains("sniper") || shell.description.contains("Kabuto"))
    }

    @Test
    fun registry_containsFrankyShell() {
        val shell = CompanionShellRegistry.find("franky_shimeji")
        assertNotNull(shell)
        assertEquals("franky_shimeji", shell.id)
        assertEquals("Franky (Cyborg)", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("franky", shell.assetDirectory)
        assertTrue(shell.description.contains("cyborg") || shell.description.contains("SUPER"))
    }

    @Test
    fun registry_containsBrookShell() {
        val shell = CompanionShellRegistry.find("brook_shimeji")
        assertNotNull(shell)
        assertEquals("brook_shimeji", shell.id)
        assertEquals("Soul King Brook", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("brook", shell.assetDirectory)
        assertTrue(shell.description.contains("Soul King") || shell.description.contains("Yohoho"))
    }

    @Test
    fun registry_containsJinbeShell() {
        val shell = CompanionShellRegistry.find("jinbe_shimeji")
        assertNotNull(shell)
        assertEquals("jinbe_shimeji", shell.id)
        assertEquals("Jinbe (Knight of the Sea)", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("jinbe", shell.assetDirectory)
        assertTrue(shell.description.contains("helmsman") || shell.description.contains("Fish-Man"))
    }

    @Test
    fun registry_containsLawShell() {
        val shell = CompanionShellRegistry.find("law_shimeji")
        assertNotNull(shell)
        assertEquals("law_shimeji", shell.id)
        assertEquals("Trafalgar D. Water Law", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("law", shell.assetDirectory)
        assertTrue(shell.description.contains("Heart Pirates") || shell.description.contains("Room"))
    }

    @Test
    fun registry_containsNezukoShell() {
        val shell = CompanionShellRegistry.find("nezuko_shimeji")
        assertNotNull(shell)
        assertEquals("nezuko_shimeji", shell.id)
        assertEquals("Nezuko Kamado", shell.name)
        assertEquals(ShellType.SPRITE_SHEET, shell.type)
        assertEquals("nezuko", shell.assetDirectory)
        assertTrue(shell.description.contains("demon") || shell.description.contains("Blood Demon Art"))
    }

    @Test
    fun registry_containsOrbiPinkAndNavyShells() {
        val pink = CompanionShellRegistry.find("orbi_pink_shimeji")
        assertNotNull(pink)
        assertEquals("orbi_pink_shimeji", pink.id)
        assertEquals("Orbi Pink", pink.name)
        assertEquals("orbi_pink", pink.assetDirectory)

        val navy = CompanionShellRegistry.find("orbi_navy_shimeji")
        assertNotNull(navy)
        assertEquals("orbi_navy_shimeji", navy.id)
        assertEquals("Orbi Navy", navy.name)
        assertEquals("orbi_navy", navy.assetDirectory)
    }

    @Test
    fun actions_registeredForOrbiPinkAndNavy() {
        val pinkActions = CompanionActionRegistry.getActionsForShell("orbi_pink_shimeji")
        assertTrue(pinkActions.isNotEmpty())
        assertTrue(pinkActions.any { it.key == "idle" })
        assertTrue(pinkActions.any { it.key == "special" })
        assertTrue(pinkActions.any { it.displayName == "Snow Day Magic" })

        val navyActions = CompanionActionRegistry.getActionsForShell("orbi_navy_shimeji")
        assertTrue(navyActions.isNotEmpty())
        assertTrue(navyActions.any { it.key == "idle" })
        assertTrue(navyActions.any { it.key == "special" })
        assertTrue(navyActions.any { it.displayName == "Snow Day Magic" })
    }

    @Test
    fun registry_containsHotTaShell() {
        val ta = CompanionShellRegistry.find("hot_ta_shimeji")
        assertNotNull(ta)
        assertEquals("hot_ta_shimeji", ta.id)
        assertEquals("Hot TA", ta.name)
        assertEquals("hot_ta", ta.assetDirectory)
        assertEquals(ShellType.SPRITE_PNG, ta.type)
        assertTrue(ta.description.contains("academic mentor") || ta.description.contains("teaching assistant"))
    }

    @Test
    fun actions_registeredForHotTa() {
        val taActions = CompanionActionRegistry.getActionsForShell("hot_ta_shimeji")
        assertTrue(taActions.isNotEmpty())
        assertTrue(taActions.any { it.key == "idle" })
        assertTrue(taActions.any { it.key == "walk" })
        assertTrue(taActions.any { it.key == "run" })
        assertTrue(taActions.any { it.key == "dash" })
        assertTrue(taActions.any { it.key == "sit" })
        assertTrue(taActions.any { it.key == "sleep" })
        assertTrue(taActions.any { it.key == "cheer" })
        assertTrue(taActions.any { it.key == "landing" })
        assertTrue(taActions.any { it.key == "special" })
        assertTrue(taActions.any { it.displayName == "Code Review" })
    }

    @Test
    fun registry_containsEkkoShell() {
        val ekko = CompanionShellRegistry.find("ekko_shimeji")
        assertNotNull(ekko)
        assertEquals("ekko_shimeji", ekko.id)
        assertEquals("Ekko", ekko.name)
        assertEquals("ekko", ekko.assetDirectory)
        assertEquals(ShellType.SPRITE_PNG, ekko.type)
        assertTrue(ekko.description.contains("Boy Who Shattered Time") || ekko.description.contains("Firelights"))
    }

    @Test
    fun actions_registeredForEkko() {
        val ekkoActions = CompanionActionRegistry.getActionsForShell("ekko_shimeji")
        assertTrue(ekkoActions.isNotEmpty())
        assertTrue(ekkoActions.any { it.key == "idle" })
        assertTrue(ekkoActions.any { it.key == "walk" })
        assertTrue(ekkoActions.any { it.key == "run" })
        assertTrue(ekkoActions.any { it.key == "dash" })
        assertTrue(ekkoActions.any { it.key == "jump" })
        assertTrue(ekkoActions.any { it.key == "fall" })
        assertTrue(ekkoActions.any { it.key == "balloon" })
        assertTrue(ekkoActions.any { it.key == "landing" })
        assertTrue(ekkoActions.any { it.key == "sit" })
        assertTrue(ekkoActions.any { it.key == "sit_transition" })
        assertTrue(ekkoActions.any { it.key == "sleep" })
        assertTrue(ekkoActions.any { it.key == "crawl" })
        assertTrue(ekkoActions.any { it.key == "climb" })
        assertTrue(ekkoActions.any { it.key == "cheer" })
        assertTrue(ekkoActions.any { it.key == "special" })
        assertTrue(ekkoActions.any { it.displayName == "Chronobreak Strike" })
    }

    @Test
    fun registry_containsJinxShell() {
        val jinx = CompanionShellRegistry.find("jinx_shimeji")
        assertNotNull(jinx)
        assertEquals("jinx_shimeji", jinx.id)
        assertEquals("Chibi Jinx", jinx.name)
        assertEquals("jinx", jinx.assetDirectory)
        assertTrue(jinx.description.contains("Loose Cannon") || jinx.description.contains("Fishbones"))
    }

    @Test
    fun actions_registeredForJinx() {
        val jinxActions = CompanionActionRegistry.getActionsForShell("jinx_shimeji")
        assertTrue(jinxActions.isNotEmpty())
        assertTrue(jinxActions.any { it.key == "idle" })
        assertTrue(jinxActions.any { it.key == "walk" })
        assertTrue(jinxActions.any { it.key == "run" })
        assertTrue(jinxActions.any { it.key == "dash" })
        assertTrue(jinxActions.any { it.key == "jump" })
        assertTrue(jinxActions.any { it.key == "fall" })
        assertTrue(jinxActions.any { it.key == "balloon" })
        assertTrue(jinxActions.any { it.key == "landing" })
        assertTrue(jinxActions.any { it.key == "sit" })
        assertTrue(jinxActions.any { it.key == "sleep" })
        assertTrue(jinxActions.any { it.key == "crawl" })
        assertTrue(jinxActions.any { it.key == "climb" })
        assertTrue(jinxActions.any { it.key == "cheer" })
        assertTrue(jinxActions.any { it.key == "special" })
        assertTrue(jinxActions.any { it.displayName == "Super Mega Death Rocket!" })
    }

    @Test
    fun registry_containsVesperShell() {
        val vesper = CompanionShellRegistry.find("vesper_shimeji")
        assertNotNull(vesper)
        assertEquals("vesper_shimeji", vesper.id)
        assertEquals("Vesper (Astral Sorceress)", vesper.name)
        assertEquals("vesper", vesper.assetDirectory)
        assertTrue(vesper.description.contains("Astral Starlight Sorceress") || vesper.description.contains("Astral Nova"))
    }

    @Test
    fun actions_registeredForVesper() {
        val vesperActions = CompanionActionRegistry.getActionsForShell("vesper_shimeji")
        assertTrue(vesperActions.isNotEmpty())
        assertTrue(vesperActions.any { it.key == "idle" })
        assertTrue(vesperActions.any { it.key == "walk" })
        assertTrue(vesperActions.any { it.key == "run" })
        assertTrue(vesperActions.any { it.key == "dash" })
        assertTrue(vesperActions.any { it.key == "jump" })
        assertTrue(vesperActions.any { it.key == "fall" })
        assertTrue(vesperActions.any { it.key == "balloon" })
        assertTrue(vesperActions.any { it.key == "landing" })
        assertTrue(vesperActions.any { it.key == "sit" })
        assertTrue(vesperActions.any { it.key == "sleep" })
        assertTrue(vesperActions.any { it.key == "crawl" })
        assertTrue(vesperActions.any { it.key == "climb" })
        assertTrue(vesperActions.any { it.key == "ceiling" })
        assertTrue(vesperActions.any { it.key == "peek" })
        assertTrue(vesperActions.any { it.key == "dragged" })
        assertTrue(vesperActions.any { it.key == "cheer" })
        assertTrue(vesperActions.any { it.key == "blush" })
        assertTrue(vesperActions.any { it.key == "star_eyes" })
        assertTrue(vesperActions.any { it.key == "special" })
        assertTrue(vesperActions.any { it.displayName == "Astral Nova" })
    }

    @Test
    fun registry_containsIgnisShell() {
        val ignis = CompanionShellRegistry.find("ignis_shimeji")
        assertNotNull(ignis)
        assertEquals("ignis_shimeji", ignis.id)
        assertEquals("Ignis (Solar Ember Spirit)", ignis.name)
        assertEquals("ignis", ignis.assetDirectory)
        assertTrue(ignis.description.contains("fire elemental") || ignis.description.contains("Solar Flare"))
    }

    @Test
    fun actions_registeredForIgnisWithLuffyParity() {
        val ignisActions = CompanionActionRegistry.getActionsForShell("ignis_shimeji")
        val luffyActions = CompanionActionRegistry.getActionsForShell("luffy_shimeji")
        assertTrue(ignisActions.isNotEmpty())
        // Verify Ignis has 100% of Luffy's action keys plus jump and special
        for (luffyAct in luffyActions) {
            assertTrue(
                "Ignis must include Luffy action '${luffyAct.key}'",
                ignisActions.any { it.key == luffyAct.key }
            )
        }
        assertTrue(ignisActions.any { it.key == "meat_feast" })
        assertTrue(ignisActions.any { it.key == "jump" })
        assertTrue(ignisActions.any { it.key == "special" })
        assertTrue(ignisActions.any { it.displayName == "Solar Flare" })
    }

    @Test
    fun registry_containsDracoAndHarryShellsWithLuffyActionParity() {
        val draco = CompanionShellRegistry.find("draco_shimeji")
        assertNotNull(draco)
        assertEquals("draco_shimeji", draco.id)
        assertEquals("Draco Malfoy (Slytherin Heiress)", draco.name)
        assertEquals("draco", draco.assetDirectory)
        assertTrue(draco.description.contains("Serpensortia") || draco.description.contains("Slytherin"))

        val harry = CompanionShellRegistry.find("harry_shimeji")
        assertNotNull(harry)
        assertEquals("harry_shimeji", harry.id)
        assertEquals("Harry Potter (Boy Who Lived)", harry.name)
        assertEquals("harry", harry.assetDirectory)
        assertTrue(harry.description.contains("Expelliarmus") || harry.description.contains("Gryffindor"))

        val luffyActions = CompanionActionRegistry.getActionsForShell("luffy_shimeji")
        val dracoActions = CompanionActionRegistry.getActionsForShell("draco_shimeji")
        val harryActions = CompanionActionRegistry.getActionsForShell("harry_shimeji")

        for (luffyAct in luffyActions) {
            assertTrue("Draco must include Luffy action '${luffyAct.key}'", dracoActions.any { it.key == luffyAct.key })
            assertTrue("Harry must include Luffy action '${luffyAct.key}'", harryActions.any { it.key == luffyAct.key })
        }
        assertTrue(dracoActions.any { it.key == "special" && it.displayName == "Serpensortia" })
        assertTrue(harryActions.any { it.key == "special" && it.displayName == "Expelliarmus" })
    }

    @Test
    fun registry_containsKaoriShellWithLuffyActionParity() {
        val kaori = CompanionShellRegistry.find("kaori_shimeji")
        assertNotNull(kaori)
        assertEquals("kaori_shimeji", kaori.id)
        assertEquals("Kaori (Ember Koi Mystic)", kaori.name)
        assertEquals("kaori", kaori.assetDirectory)
        assertTrue(kaori.description.contains("Koi Blaze") || kaori.description.contains("Koi"))

        val luffyActions = CompanionActionRegistry.getActionsForShell("luffy_shimeji")
        val kaoriActions = CompanionActionRegistry.getActionsForShell("kaori_shimeji")
        for (luffyAct in luffyActions) {
            assertTrue("Kaori must include Luffy action '${luffyAct.key}'", kaoriActions.any { it.key == luffyAct.key })
        }
        assertTrue(kaoriActions.any { it.key == "special" && it.displayName == "Koi Blaze" })
    }

    @Test
    fun registry_containsKorraShellWith24FrameLuffyActionParity() {
        val korra = CompanionShellRegistry.find("korra_shimeji")
        assertNotNull(korra)
        assertEquals("korra_shimeji", korra.id)
        assertEquals("Avatar Korra", korra.name)
        assertEquals("korra", korra.assetDirectory)
        assertTrue(korra.description.contains("24-frame") && korra.description.contains("Avatar State"))

        val luffyActions = CompanionActionRegistry.getActionsForShell("luffy_shimeji")
        val korraActions = CompanionActionRegistry.getActionsForShell("korra_shimeji")
        for (luffyAct in luffyActions) {
            assertTrue("Korra must include Luffy action '${luffyAct.key}'", korraActions.any { it.key == luffyAct.key })
        }
        assertTrue(korraActions.any { it.key == "special" && it.displayName == "Avatar State" })
        assertTrue(korraActions.all { it.customActionFrames.size == 24 })
    }

    @Test
    fun registry_containsGhostshellShell() {
        val ghostshell = CompanionShellRegistry.find("ghostshell_shimeji")
        assertNotNull(ghostshell)
        assertEquals("ghostshell_shimeji", ghostshell.id)
        assertEquals("GhostShell (Mech Pilot)", ghostshell.name)
        assertEquals("ghostshell", ghostshell.assetDirectory)

        val aliasShell = CompanionShellRegistry.find("ghostshell")
        assertEquals("ghostshell_shimeji", aliasShell.id)

        val ghost = CompanionShellRegistry.find("ghostshell_ghost_shimeji")
        assertNotNull(ghost)
        assertEquals("ghostshell_ghost_shimeji", ghost.id)
        assertEquals("ghostshell_ghost", ghost.assetDirectory)

        val all = CompanionShellRegistry.getAllShells()
        val gsIdx = all.indexOfFirst { it.id == "ghostshell_shimeji" }
        val spiritIdx = all.indexOfFirst { it.id == "ghostshell_ghost_shimeji" }
        val tokoIdx = all.indexOfFirst { it.id == "toko_shimeji" }
        assertEquals(0, gsIdx)
        assertEquals(1, spiritIdx)
        assertEquals(2, tokoIdx)

        val gsActions = CompanionActionRegistry.getActionsForShell("ghostshell_shimeji")
        assertTrue(gsActions.any { it.key == "deploy" })
        assertTrue(gsActions.any { it.key == "wave" })
    }
}

