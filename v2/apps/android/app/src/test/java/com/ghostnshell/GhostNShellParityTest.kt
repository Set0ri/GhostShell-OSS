package com.ghostnshell

import com.ghostnshell.engine.SafeLinearMacroEngineKt
import com.ghostnshell.engine.SafeLinearRegexKt
import com.ghostnshell.engine.ShimejiArchetype
import com.ghostnshell.engine.SwarmFoveatedTier
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numDouble
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.numLong
import com.ghostnshell.engine.obj
import com.ghostnshell.engine.str
import com.ghostnshell.overlay.OverlayVectorIcons
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files
import java.security.MessageDigest
import java.util.concurrent.Callable
import java.util.concurrent.Executors

class GhostNShellParityTest {

    private fun newTempDir(prefix: String): File =
        Files.createTempDirectory(prefix).toFile().apply { deleteOnExit() }

    @Test
    fun testCatalog47ShellsFemaleDracoAndFourWaySorting() {
        val dir = newTempDir("gns_catalog_")
        val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            val all = NativeEngine.executeRpcMap(h, "catalog.list_shells")
            assertEquals(50, all.numInt("total_catalog_count"))
            @Suppress("UNCHECKED_CAST")
            val shells = all.arr("shells") as List<Map<String, Any?>>
            assertEquals(50, shells.size)
            assertNotNull(shells.firstOrNull { it.str("id") == "luffy_24fps" })
            assertNotNull(shells.firstOrNull { it.str("id") == "luffy_gear5_24fps" })
            assertNotNull(shells.firstOrNull { it.str("id") == "rei_ayanami_24fps" })

            val draco = shells.firstOrNull { it.str("id") == "draco" }
            val draco24 = shells.firstOrNull { it.str("id") == "draco_24fps" }
            assertNotNull(draco)
            assertNotNull(draco24)
            assertEquals("Draco Malfoy (Slytherin Heiress)", draco!!.str("name"))
            assertEquals("Draco Malfoy 24fps (Slytherin Heiress)", draco24!!.str("name"))
            assertTrue(draco.str("bio").contains("emerald ribbons", ignoreCase = true))

            for (field in listOf("DownloadCount", "Date", "Theme", "Name")) {
                val asc = NativeEngine.executeRpcMap(h, "catalog.list_shells", mapOf("sort_field" to field, "sort_order" to "Ascending"))
                val desc = NativeEngine.executeRpcMap(h, "catalog.list_shells", mapOf("sort_field" to field, "sort_order" to "Descending"))
                val ascFirst = (asc.arr("shells")!!.first() as Map<*, *>)["id"]
                val descLast = (desc.arr("shells")!!.last() as Map<*, *>)["id"]
                assertEquals("Field $field Asc first must match Desc last", ascFirst, descLast)
            }

            val filtered = NativeEngine.executeRpcMap(h, "catalog.list_shells", mapOf("query" to "slytherin"))
            assertTrue(filtered.numInt("matched_count") >= 2)

            val badSpawn = NativeEngine.executeRpcEnvelope(h, "engine.spawn_companion", mapOf("shell_id" to "nonexistent_xyz"))
            assertEquals(-32602, badSpawn.obj("error")?.numInt("code"))
        } finally {
            NativeEngine.destroy(h)
        }
    }

    @Test
    fun testModularStoreFourTabsNonDestructive() {
        val dir = newTempDir("gns_store_")
        val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            val store = NativeEngine.executeRpcMap(h, "catalog.get_store")
            assertTrue((store.arr("generic_actions")?.size ?: 0) >= 4)
            assertTrue((store.arr("recipes")?.size ?: 0) >= 3)
            assertTrue((store.arr("behavior_packs")?.size ?: 0) >= 3)
            assertTrue((store.arr("character_cards")?.size ?: 0) >= 3)

            NativeEngine.executeRpcMap(h, "engine.spawn_companion", mapOf("shell_id" to "draco_24fps"))
            val a1 = NativeEngine.executeRpcMap(h, "catalog.apply_generic_action", mapOf("shell_id" to "draco_24fps", "action_id" to "eat_popcorn"))
            assertTrue(a1.bool("success"))
            val a2 = NativeEngine.executeRpcMap(h, "catalog.apply_shell_recipe", mapOf("shell_id" to "draco_24fps", "recipe_id" to "slytherin_silk_aura"))
            assertTrue(a2.bool("success"))
            val a3 = NativeEngine.executeRpcMap(h, "catalog.apply_behavior_pack", mapOf("shell_id" to "draco_24fps", "pack_id" to "deep_work_zen"))
            assertTrue(a3.bool("success"))
            val a4 = NativeEngine.executeRpcMap(h, "catalog.apply_character_card", mapOf("shell_id" to "draco_24fps", "card_id" to "heiress_draco_card"))
            val updatedShell = a4.obj("shell")!!
            assertTrue((updatedShell.arr("applied_actions") ?: emptyList<Any>()).contains("eat_popcorn"))
            assertTrue((updatedShell.arr("applied_recipes") ?: emptyList<Any>()).contains("slytherin_silk_aura"))
        } finally {
            NativeEngine.destroy(h)
        }
    }

    @Test
    fun testOnboardingUncheckedByDefaultAndStreamingSha256() {
        val dir = newTempDir("gns_onboard_")
        val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            val init = NativeEngine.executeRpcMap(h, "onboarding.get_state")
            assertFalse("Gemma must be unchecked by default", init.bool("download_checked", true))
            assertFalse(init.bool("download_gemma_checked", true))
            assertTrue("StatFs free space must be positive", init.numLong("free_space_bytes") > 0L)

            val fakeWeights = File(dir, "mock_gemma.bin")
            val payload = ByteArray(40_960) { i -> (i * 31 + 7).toByte() }
            fakeWeights.writeBytes(payload)
            val sha = MessageDigest.getInstance("SHA-256").digest(payload).joinToString("") { "%02x".format(it) }

            val mismatch = NativeEngine.executeRpcMap(
                h,
                "onboarding.update",
                mapOf("action" to "start_download", "source_file" to fakeWeights.absolutePath, "expected_sha256" to "0".repeat(64)),
            )
            assertEquals("ChecksumMismatch", mismatch.str("status"))

            val verified = NativeEngine.executeRpcMap(
                h,
                "onboarding.update",
                mapOf("action" to "start_download", "source_file" to fakeWeights.absolutePath, "expected_sha256" to sha),
            )
            assertEquals("VerifiedReady", verified.str("status"))
            assertTrue(verified.bool("download_checked"))

            val cancelled = NativeEngine.executeRpcMap(h, "onboarding.update", mapOf("action" to "cancel_download"))
            assertEquals("Cancelled", cancelled.str("status"))
        } finally {
            NativeEngine.destroy(h)
        }
    }

    @Test
    fun testAtomicHardUsdSpendCapZeroOvershootUnderConcurrency() {
        val dir = newTempDir("gns_budget_")
        val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            val negEnv = NativeEngine.executeRpcEnvelope(h, "budget.set_hard_cap", mapOf("hard_cap_usd" to -1.0))
            assertEquals(-32602, negEnv.obj("error")?.numInt("code"))

            NativeEngine.executeRpcMap(h, "budget.set_hard_cap", mapOf("hard_cap_usd" to 0.05))
            val pool = Executors.newFixedThreadPool(8)
            val tasks = (1..24).map {
                Callable {
                    NativeEngine.executeRpcMap(
                        h,
                        "budget.execute_query",
                        mapOf("provider" to "gemini", "model" to "gemini-2.5-pro", "measured_usd" to 0.012, "prompt" to "Concurrent test $it"),
                    )
                }
            }
            val results = pool.invokeAll(tasks).map { it.get() }
            pool.shutdown()

            val hub = NativeEngine.executeRpcMap(h, "ai.get_hub_state")
            val b = hub.obj("budget")!!
            val spent = b.numDouble("current_spend_usd")
            val fallbacks = b.numLong("fallback_invocations")
            assertTrue("Spent $spent must NEVER exceed hard cap 0.05", spent <= 0.05 + 1e-9)
            assertTrue("Spent should accumulate allowed queries", spent >= 0.024)
            assertTrue("Over-cap queries must gracefully fallback locally", fallbacks > 0L)
            assertTrue(results.any { !it.bool("used_paid_api") })
        } finally {
            NativeEngine.destroy(h)
        }
    }

    @Test
    fun testFoveatedTiersDuelsCoupleStagesStrawHatsBumpAndScuffle() {
        assertEquals(SwarmFoveatedTier.CONTACT, SwarmFoveatedTier.classifyDistance(0f))
        assertEquals(SwarmFoveatedTier.CONTACT, SwarmFoveatedTier.classifyDistance(48f))
        assertEquals(SwarmFoveatedTier.NEAR, SwarmFoveatedTier.classifyDistance(48.01f))
        assertEquals(SwarmFoveatedTier.NEAR, SwarmFoveatedTier.classifyDistance(160f))
        assertEquals(SwarmFoveatedTier.SOCIAL, SwarmFoveatedTier.classifyDistance(320f))
        assertEquals(SwarmFoveatedTier.PERIPHERAL, SwarmFoveatedTier.classifyDistance(640f))
        assertNull(SwarmFoveatedTier.classifyDistance(640.01f))

        val dir = newTempDir("gns_swarm_")
        val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            val duel = NativeEngine.executeRpcMap(h, "swarm.trigger_duel", mapOf("action" to "serpensortia", "draco_variant" to "draco_24fps"))
            assertTrue(duel.bool("success"))
            assertEquals("draco_24fps", duel.str("draco_variant"))

            val seenStages = ArrayList<String>()
            repeat(8) {
                val st = NativeEngine.executeRpcMap(h, "swarm.advance_couple_stage", mapOf("draco_variant" to "draco_24fps"))
                seenStages.add(st.str("stage_name"))
            }
            assertEquals(listOf("couple_bump", "couple_stumble", "couple_glance", "couple_blush", "couple_hold_hands", "couple_lean", "couple_embrace", "couple_kiss"), seenStages)

            val pair = NativeEngine.executeRpcMap(h, "swarm.spawn_luffy_pair", mapOf("partner_id" to "zoro"))
            assertTrue(pair.bool("success"))
            assertTrue(pair.str("luffy_dialogue").isNotEmpty())

            for (fmt in listOf("Line", "Circle", "ApexVee")) {
                val crew = NativeEngine.executeRpcMap(h, "swarm.spawn_straw_hats", mapOf("layout" to fmt))
                assertEquals(10, crew.numInt("count"))
            }

            val bump = NativeEngine.executeRpcMap(h, "swarm.trigger_bump", mapOf("shell_a" to "luffy", "shell_b" to "zoro"))
            assertTrue(bump.bool("bumped"))

            // Contested foraging scuffle W/L leaderboard
            val gy = NativeEngine.getManagedRuntime(h)!!.sim.groundY()
            NativeEngine.spawnCompanion(h, 91, 400f, gy, "luffy")
            NativeEngine.spawnCompanion(h, 92, 412f, gy, "zoro")
            NativeEngine.executeRpcMap(h, "engine.spawn_item", mapOf("item_type" to "meat", "x" to 406.0, "y" to gy.toDouble()))
            NativeEngine.tick(h, 1f / 60f)
            val sw = NativeEngine.executeRpcMap(h, "swarm.get_state")
            val board = sw.obj("scuffle_leaderboard")!!
            assertTrue("Contested item scuffle must record W/L stats", board.isNotEmpty())
        } finally {
            NativeEngine.destroy(h)
        }
    }

    @Test
    fun testLinearMacroSubstitutionEdgeCasesAndScopedNicknames() {
        assertEquals("", SafeLinearMacroEngineKt.substitute("", mapOf("char" to "Aria")))
        assertEquals("{{{char", SafeLinearMacroEngineKt.substitute("{{{char", mapOf("char" to "Aria")))
        assertEquals("Hi Alex, Lady Draco greets Harry!", SafeLinearMacroEngineKt.substitute("Hi {{user}}, {{char}} greets {{target}}!", mapOf("user" to "Alex", "char" to "Lady Draco", "target" to "Harry")))

        // Adversarial ReDoS nested braces must finish in linear time (< 50ms)
        val adversarial = "{".repeat(3000) + "char" + "}".repeat(3000)
        val t0 = System.nanoTime()
        val advOut = SafeLinearMacroEngineKt.substitute(adversarial, mapOf("char" to "Aria"))
        val elapsedMs = (System.nanoTime() - t0) / 1_000_000.0
        assertTrue("Linear macro engine took ${elapsedMs}ms", elapsedMs < 50.0)
        assertTrue(advOut.contains("Aria"))

        val dir = newTempDir("gns_nick_")
        val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            NativeEngine.executeRpcMap(h, "swarm.set_character_name", mapOf("ai_id" to "draco_24fps", "human_user_id" to "alice", "nickname" to "Princess Draco"))
            NativeEngine.executeRpcMap(h, "swarm.set_character_name", mapOf("ai_id" to "draco_24fps", "human_user_id" to "bob", "nickname" to "Prefect Malfoy"))

            val nAlice = NativeEngine.executeRpcMap(h, "swarm.get_character_name", mapOf("ai_id" to "draco_24fps", "human_user_id" to "alice"))
            val nBob = NativeEngine.executeRpcMap(h, "swarm.get_character_name", mapOf("ai_id" to "draco_24fps", "human_user_id" to "bob"))
            assertEquals("Princess Draco", nAlice.str("nickname"))
            assertEquals("Prefect Malfoy", nBob.str("nickname"))

            for (scope in listOf("single", "subset", "all")) {
                val r = NativeEngine.executeRpcMap(h, "swarm.add_custom_behavior", mapOf("id" to "r_$scope", "scope" to scope, "target_id" to "aria", "trigger_tier" to "Contact"))
                assertTrue(r.bool("success"))
            }
        } finally {
            NativeEngine.destroy(h)
        }
    }

    @Test
    fun test47ProgrammedDefaultsOtherShellsCascadePatternRulesAndInboundMcpParity() {
        val dir = newTempDir("gns_d1_parity_")
        val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            val rt = NativeEngine.getManagedRuntime(h)!!
            assertEquals(50, rt.cascade.characterDefaults.size)
            val taEff = rt.cascade.resolveEffective("antigravity_ta_24fps", true)
            assertEquals("Antigravity", taEff.chatAiMode); assertEquals("Active", taEff.speechCadence); assertEquals("Balanced", taEff.physicalBehavior)
            val dracoEff = rt.cascade.resolveEffective("draco_24fps", false)
            assertEquals("Static", dracoEff.chatAiMode); assertEquals("Emotional", dracoEff.speechCadence); assertEquals("Active", dracoEff.physicalBehavior)
            val robinEff = rt.cascade.resolveEffective("robin", false)
            assertEquals("Generative", robinEff.chatAiMode); assertEquals("Zen", robinEff.speechCadence); assertEquals("Chill", robinEff.physicalBehavior)
            val zoroEff = rt.cascade.resolveEffective("zoro", false)
            assertEquals("Static", zoroEff.chatAiMode); assertEquals("Idle", zoroEff.speechCadence); assertEquals("Zen", zoroEff.physicalBehavior)

            // Blanket other_shells vs per-shell other_shell + Random seed map + user_display_name
            NativeEngine.executeRpcMap(h, "settings.update_cascade", mapOf("tier" to "other_shells", "speech_cadence" to "Zen", "physical_behavior" to mapOf("Random" to 777L), "user_display_name" to "  Captain  "))
            NativeEngine.executeRpcMap(h, "settings.update_cascade", mapOf("tier" to "other_shell", "companion_id" to "draco_24fps", "speech_cadence" to "Emotional"))
            assertEquals("Zen", rt.cascade.resolveEffective("zoro", false).speechCadence)
            assertEquals("Random", rt.cascade.resolveEffective("zoro", false).physicalBehavior)
            assertEquals(777L, rt.cascade.resolveEffective("zoro", false).randomSeed)
            assertEquals("Emotional", rt.cascade.resolveEffective("draco_24fps", false).speechCadence)
            val mac = NativeEngine.executeRpcMap(h, "swarm.substitute_macro", mapOf("template" to "Ahoy {{user}}!"))
            assertEquals("Ahoy Captain!", mac.str("rendered"))
            NativeEngine.executeRpcMap(h, "settings.update_cascade", mapOf("tier" to "system", "user_display_name" to "   "))
            assertEquals("Explorer", rt.cascade.userDisplayName)

            // SafeLinearRegexKt linear bound + 512/513-char cap + malformed -32602 rejection + scope="pattern"
            assertFalse(SafeLinearRegexKt.matches("", "draco"))
            assertFalse(SafeLinearRegexKt.matches("(unclosed", "draco"))
            assertFalse(SafeLinearRegexKt.matches("[z-a]", "draco"))
            assertTrue(SafeLinearRegexKt.matches("a".repeat(512), "a".repeat(512)))
            assertFalse(SafeLinearRegexKt.matches("a".repeat(513), "a".repeat(600)))
            val t0 = System.nanoTime()
            assertFalse(SafeLinearRegexKt.matches("(a+)+$", "a".repeat(4000) + "!"))
            assertTrue(((System.nanoTime() - t0) / 1_000_000.0) < 40.0)

            val badPatEnv = NativeEngine.executeRpcEnvelope(h, "swarm.add_custom_rule", mapOf("id" to "bad_pat", "scope" to "pattern", "pattern" to "(unclosed"))
            assertEquals(-32602, badPatEnv.obj("error")?.numInt("code"))

            NativeEngine.executeRpcMap(h, "swarm.add_custom_rule", mapOf("id" to "pat_wiz", "scope" to "pattern", "pattern" to "^(draco|harry).*$", "message_pattern" to "(a+)+$", "trigger_tier" to "Peripheral", "play_action" to "Wave", "speak_text" to "Matched for {{user}}!"))
            assertTrue(rt.sim.customRules.first { it.id == "pat_wiz" }.matchesShell("draco_24fps"))
            assertFalse(rt.sim.customRules.first { it.id == "pat_wiz" }.matchesShell("luffy"))

            // Inbound MCP tools + component_ids + 524_288 multimodal cap
            val sp = NativeEngine.executeRpcMap(h, "engine.spawn_companion", mapOf("shell_id" to "draco_24fps"))
            val cid = sp.numInt("companion_id")
            assertEquals("draco_24fps", NativeEngine.executeRpcMap(h, "shell_get_state", mapOf("companion_id" to cid)).str("shell_id"))
            assertEquals("Protego!", NativeEngine.executeRpcMap(h, "shell_speak", mapOf("companion_id" to cid, "text" to "Protego!")).str("speech"))
            assertEquals("Cheer", NativeEngine.executeRpcMap(h, "shell_act", mapOf("companion_id" to cid, "action" to "Cheer")).str("action"))
            val mv = NativeEngine.executeRpcMap(h, "shell_move", mapOf("companion_id" to cid, "x" to 720.0, "y" to 840.0))
            assertTrue(mv.bool("moved")); assertEquals(720.0, mv.numDouble("x"), 0.5)
            NativeEngine.userGrabStart(h, cid, rt.nowSecs())
            assertFalse("UserGrab priority 3 must preempt shell_move", NativeEngine.executeRpcMap(h, "shell_move", mapOf("companion_id" to cid, "x" to 100.0)).bool("moved"))
            NativeEngine.userGrabEnd(h, cid)
            assertTrue(NativeEngine.executeRpcMap(h, "shell_release", mapOf("companion_id" to cid)).bool("released"))

            val pre = NativeEngine.executeRpcMap(h, "genui.predownload", mapOf("component_ids" to listOf("comp_alpha", "comp_beta")))
            assertEquals(2, (pre.arr("cached_ids") ?: emptyList<Any>()).size)
            val wcManaged = NativeEngine.executeRpcMap(h, "genui.query", mapOf("widget_id" to "weather_card"))
            assertEquals("genui_widget_0", wcManaged.obj("component")?.str("id"))
            val bigB64 = "A".repeat(65_536)
            NativeEngine.executeRpcMap(h, "ui.multimodal", mapOf("action" to "screenshot", "base64_jpeg" to bigB64))
            assertEquals(65_536, (rt.multimodal.screenshots.last()["base64_jpeg"] as String).length)
        } finally {
            NativeEngine.destroy(h)
        }
    }

    @Test
    fun testLiveRustJniBridgeCreateWithDirSpawnWithShellAndPersistence() {
        val candidates = listOf(
            File("../../../target/release/ghostnshell_ffi.dll"),
            File("../../target/release/ghostnshell_ffi.dll"),
            File("../../../v2/target/release/ghostnshell_ffi.dll"),
            File("v2/target/release/ghostnshell_ffi.dll"),
        )
        val isWin = (System.getProperty("os.name") ?: "").lowercase().contains("win")
        val dll = candidates.firstOrNull { it.isFile }
        org.junit.Assume.assumeTrue("Host ghostnshell_ffi.dll must exist for live JNI verification", dll != null)
        if (dll == null) return
        val prevForce = NativeEngine.forceManagedRuntime
        try {
            assertTrue("Rust ghostnshell_ffi.dll must load via JNI", NativeEngine.loadNativeLibraryFromPath(dll))
            NativeEngine.forceManagedRuntime = false
            val dir = newTempDir("gns_live_jni_")
            val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
            assertTrue("Native pointer handle must be non-zero", h != 0L)
            assertNull("Handle must be backed by Rust JNI, not managed fallback", NativeEngine.getManagedRuntime(h))
            try {
                NativeEngine.spawnCompanion(h, 7, 360f, 1800f, "draco_24fps")
                NativeEngine.tick(h, 1f / 60f)
                val snaps = NativeEngine.readSnapshotsZeroCopy(NativeEngine.getDirectBuffer(h))
                assertTrue(snaps.any { it.companionId == 7 })
                val st = NativeEngine.executeRpcMap(h, "shell_get_state", mapOf("companion_id" to 7))
                assertEquals("draco_24fps", st.str("shell_id"))

                // Verify live Rust JNI GenUI parity for LabStudioScreen (`widget_0042`, `weather_card`, `query_vector`, `widget_ids` + `tag`)
                val q42 = NativeEngine.executeRpcMap(h, "genui.query", mapOf("widget_id" to "widget_0042"))
                assertTrue(q42.bool("sla_under_0_2ms"))
                assertEquals("genui_widget_42", q42.obj("component")?.str("id"))
                assertEquals("GenUiComponent_42", q42.obj("component")?.str("title"))

                val qAlias = NativeEngine.executeRpcMap(h, "genui.query", mapOf("widget_id" to "weather_card"))
                assertEquals("genui_widget_0", qAlias.obj("component")?.str("id"))

                val targetVec = List(128) { d -> kotlin.math.sin((7 * 0.013) + (d * 0.071)) }
                val qVec = NativeEngine.executeRpcMap(h, "genui.query", mapOf("query_vector" to targetVec))
                assertEquals("genui_widget_7", qVec.obj("component")?.str("id"))

                val preJni = NativeEngine.executeRpcMap(
                    h,
                    "genui.predownload",
                    mapOf("widget_ids" to listOf("widget_0001", "widget_0002", "widget_0042"), "tag" to "card"),
                )
                assertTrue(preJni.bool("success"))
                assertTrue(preJni.numInt("total_predownloaded") >= 3)
                assertTrue((preJni.arr("cached_ids")?.size ?: 0) >= 3)

                NativeEngine.executeRpcMap(h, "settings.update_cascade", mapOf("tier" to "system", "user_display_name" to "JniTester"))
            } finally {
                NativeEngine.destroy(h)
            }
            assertTrue("nativeDestroy must flush state_store.json", File(dir, "state_store.json").isFile)
            assertTrue("nativeDestroy must flush settings_cascade.json", File(dir, "settings_cascade.json").isFile)
        } finally {
            NativeEngine.forceManagedRuntime = if (NativeEngine.isJniLoaded) true else prevForce
        }
    }

    @Test
    fun testV1Parity50ShellsGear5MetamorphosisWallClimbPlayfulTossAndSlashCommands() {
        // 1. 3x8 Segmented 24fps Strip Frame Math (`part 1..3`, `col 0..7` from `nowMs`)
        val f0 = com.ghostnshell.overlay.SpriteAssetRenderer.resolveSegmented24fpsFrame(0L)
        val f7 = com.ghostnshell.overlay.SpriteAssetRenderer.resolveSegmented24fpsFrame(292L)
        val f8 = com.ghostnshell.overlay.SpriteAssetRenderer.resolveSegmented24fpsFrame(334L)
        val f23 = com.ghostnshell.overlay.SpriteAssetRenderer.resolveSegmented24fpsFrame(959L)
        val f24 = com.ghostnshell.overlay.SpriteAssetRenderer.resolveSegmented24fpsFrame(1000L)
        assertEquals(1 to 0, f0)
        assertEquals(1 to 7, f7)
        assertEquals(2 to 0, f8)
        assertEquals(3 to 7, f23)
        assertEquals(1 to 0, f24)

        val dir = newTempDir("gns_v1_parity_")
        val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            val rt = NativeEngine.getManagedRuntime(h)!!
            // 2. Alias normalization (`gear5_luffy` -> `luffy_gear5_24fps`, `rei` -> `rei_ayanami_24fps`)
            val spRei = NativeEngine.executeRpcMap(h, "engine.spawn_companion", mapOf("shell_id" to "rei", "x" to 720.0))
            val cidRei = spRei.numInt("companion_id")
            assertEquals("rei_ayanami_24fps", spRei.str("shell_id"))

            // 3. Live `gear_5_transform` metamorphosis (`luffy_24fps <-> luffy_gear5_24fps`) preserving companionId & position
            val spLuffy = NativeEngine.executeRpcMap(h, "engine.spawn_companion", mapOf("shell_id" to "luffy_24fps", "x" to 412.0))
            val cidLuffy = spLuffy.numInt("companion_id")
            NativeEngine.executeRpcMap(h, "ui.companion_control", mapOf("companion_id" to cidLuffy, "command" to "set_size", "size_scale" to 1.65))
            val snapSized = NativeEngine.readSnapshotsZeroCopy(NativeEngine.getDirectBuffer(h)).first { it.companionId == cidLuffy }
            assertEquals(1.65f, snapSized.scaleY, 0.02f)

            val g5 = NativeEngine.executeRpcMap(h, "ui.companion_control", mapOf("companion_id" to cidLuffy, "command" to "set_action", "action" to "gear_5_transform"))
            assertEquals("luffy_gear5_24fps", g5.str("shell_id"))
            val entAfterG5 = rt.sim.companions.first { it.companionId == cidLuffy }
            assertEquals("luffy_gear5_24fps", entAfterG5.shellId)
            assertEquals(412f, entAfterG5.x, 1f)
            assertEquals(1.65f, entAfterG5.sizeScale, 0.01f)

            NativeEngine.tick(h, 1f / 60f)
            val snapG5 = NativeEngine.readSnapshotsZeroCopy(NativeEngine.getDirectBuffer(h)).first { it.companionId == cidLuffy }
            assertTrue("Zero-copy Gear 5 squash-impulse snapshot must reflect 1.65x sizeScale (scaleX=${snapG5.scaleX}, scaleY=${snapG5.scaleY})", snapG5.scaleX >= 1.90f && snapG5.scaleY >= 1.20f)

            val revert = NativeEngine.executeRpcMap(h, "ui.companion_control", mapOf("companion_id" to cidLuffy, "command" to "set_action", "action" to "gear_5_transform"))
            assertEquals("luffy_24fps", revert.str("shell_id"))

            // 4. Autonomous Wall-Climb -> Ceiling-Crawl physics progression
            entAfterG5.archetype = ShimejiArchetype.HYPERACTIVE
            entAfterG5.isClimbing = false
            entAfterG5.lastClimbSec = -20.0
            for (attempt in 0 until 10) {
                if (entAfterG5.locomotionState == 6) break
                entAfterG5.x = 33f
                entAfterG5.y = rt.sim.groundY()
                entAfterG5.vx = -220f
                entAfterG5.vy = 0f
                entAfterG5.isGrounded = true
                rt.sim.step(1f / 60f, 10.0 + attempt * 0.137, rt.cascade)
            }
            assertEquals("Left wall contact must transition to ClimbWall (6)", 6, entAfterG5.locomotionState)
            entAfterG5.y = 49f
            entAfterG5.vy = -120f
            rt.sim.step(1f / 60f, 12.0, rt.cascade)
            assertEquals("Reaching top edge must transition ClimbWall -> CeilingCrawl (7)", 7, entAfterG5.locomotionState)

            // 5. Playful Toss (`ThrowIe`) between two companions
            entAfterG5.y = rt.sim.groundY()
            entAfterG5.isClimbing = false
            entAfterG5.isGrounded = true
            entAfterG5.locomotionState = 0
            val toss = NativeEngine.executeRpcMap(h, "swarm.trigger_playful_toss", mapOf("thrower_id" to cidLuffy, "target_id" to cidRei))
            assertTrue(toss.bool("success"))
            assertEquals("ThrowIe", rt.sim.companions.first { it.companionId == cidLuffy }.currentActionName)
            assertTrue("Target must receive upward playful arc vy < -300", rt.sim.companions.first { it.companionId == cidRei }.vy < -300f)

            // 6. `@mention` routing, `/slash` commands, and persistent `chat.get_history` / `chat.clear_history`
            val mentionTurn = NativeEngine.executeRpcMap(h, "talk_bar.send", mapOf("companion_id" to cidLuffy, "message" to "@rei status report"))
            assertEquals("rei_ayanami_24fps", mentionTurn.str("shell_id"))

            val cheerSlash = NativeEngine.executeRpcMap(h, "talk_bar.send", mapOf("companion_id" to cidLuffy, "message" to "/cheer"))
            assertEquals("SlashCommand", cheerSlash.str("route_used"))
            assertEquals("Cheer", rt.sim.companions.first { it.companionId == cidLuffy }.currentActionName)

            val snoozeSlash = NativeEngine.executeRpcMap(h, "talk_bar.send", mapOf("companion_id" to cidRei, "message" to "/snooze"))
            assertEquals("SlashCommand", snoozeSlash.str("route_used"))
            assertTrue(rt.sim.companions.first { it.companionId == cidRei }.isSnoozed)

            val hist = NativeEngine.executeRpcMap(h, "chat.get_history")
            assertTrue("Chat history must record multi-turn messages", hist.numInt("count") >= 4)

            val clearSlash = NativeEngine.executeRpcMap(h, "talk_bar.send", mapOf("companion_id" to cidLuffy, "message" to "/clear"))
            assertEquals("SlashCommand", clearSlash.str("route_used"))
            assertEquals(0, NativeEngine.executeRpcMap(h, "chat.get_history").numInt("count"))
        } finally {
            NativeEngine.destroy(h)
        }
    }

    @Test
    fun testAuditBlockers1Through8AndroidManagedAndThemeParity() {
        // Blocker 3.2: All 8 Liquid-Glass themes present on Android
        val themeIds = com.ghostnshell.ui.GhostThemeSpec.ALL_THEMES.map { it.name }
        assertEquals(8, themeIds.size)
        assertTrue(themeIds.containsAll(listOf("Obsidian", "GoogleLight", "Aurora", "Sakura", "Solaris", "Cyber", "Catppuccin", "DarkGlass")))

        val dir = newTempDir("gns_audit_blockers_")
        val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            val sp = NativeEngine.executeRpcMap(h, "engine.spawn_companion", mapOf("shell_id" to "luffy_24fps", "x" to 420.0))
            val cid = sp.numInt("companion_id")

            // engine.status & engine.resize
            val status = NativeEngine.executeRpcMap(h, "engine.status")
            assertEquals(50, status.numInt("catalog_shells"))
            val resized = NativeEngine.executeRpcMap(h, "engine.resize", mapOf("width" to 2200, "height" to 1080))
            assertEquals(2200, resized.numInt("screen_width"))

            // Blocker 2: toggle_shell_lighting, tickle speech, wake, and lab.toggle_bounding_boxes
            val lightOff = NativeEngine.executeRpcMap(h, "ui.companion_control", mapOf("companion_id" to cid, "command" to "toggle_shell_lighting"))
            assertFalse(lightOff.bool("lighting_enabled"))
            val lightOn = NativeEngine.executeRpcMap(h, "ui.companion_control", mapOf("companion_id" to cid, "command" to "toggle_shell_lighting"))
            assertTrue(lightOn.bool("lighting_enabled"))
            val tickle = NativeEngine.executeRpcMap(h, "ui.companion_control", mapOf("companion_id" to cid, "command" to "tickle"))
            assertTrue(tickle.str("speech").isNotEmpty())
            val bbox = NativeEngine.executeRpcMap(h, "lab.toggle_bounding_boxes", mapOf("enabled" to true))
            assertTrue(bbox.bool("bounding_boxes_enabled"))
            val bboxAgain = NativeEngine.executeRpcMap(h, "lab.toggle_bounding_boxes", mapOf("enabled" to true))
            assertTrue("Idempotent lab.toggle_bounding_boxes(enabled=true) must stay true", bboxAgain.bool("bounding_boxes_enabled"))
            val bboxOff = NativeEngine.executeRpcMap(h, "lab.toggle_bounding_boxes", mapOf("enabled" to false))
            assertFalse(bboxOff.bool("bounding_boxes_enabled"))

            // Blocker 4 & 5: shell_lighting_id + shell_id/shell_size_scale/reset_shell_size + Defect #1 & #2 regressions
            NativeEngine.executeRpcMap(h, "settings.update_cascade", mapOf("shell_lighting_id" to "rei_ayanami_24fps", "shell_lighting_enabled" to false))
            assertEquals(false, NativeEngine.getManagedRuntime(h)!!.cascade.perShellLightingOverrides["rei_ayanami_24fps"])
            NativeEngine.executeRpcMap(h, "settings.update_cascade", mapOf("reset_shell_lighting" to "rei_ayanami_24fps"))
            assertFalse("String reset_shell_lighting must clear override", NativeEngine.getManagedRuntime(h)!!.cascade.perShellLightingOverrides.containsKey("rei_ayanami_24fps"))

            val spRei = NativeEngine.executeRpcMap(h, "engine.spawn_companion", mapOf("shell_id" to "rei_ayanami_24fps", "x" to 780.0))
            val cidRei = spRei.numInt("companion_id")
            NativeEngine.executeRpcMap(h, "ui.companion_control", mapOf("companion_id" to cid, "command" to "set_scale", "scale" to 0.72))
            NativeEngine.executeRpcMap(h, "ui.companion_control", mapOf("companion_id" to cidRei, "command" to "set_scale", "scale" to 0.88))
            // Cascade update targeting luffy_24fps must clear luffy_24fps explicitSizeOverride while preserving rei_ayanami_24fps's 0.88 override
            NativeEngine.executeRpcMap(h, "settings.update_cascade", mapOf("shell_id" to "luffy_24fps", "shell_size_scale" to 1.85))
            val luffyAfterCascade = NativeEngine.getManagedRuntime(h)!!.sim.companions.first { it.companionId == cid }
            val reiAfterCascade = NativeEngine.getManagedRuntime(h)!!.sim.companions.first { it.companionId == cidRei }
            assertEquals(1.85f, luffyAfterCascade.sizeScale, 0.03f)
            assertEquals(0.88f, reiAfterCascade.sizeScale, 0.03f)

            NativeEngine.executeRpcMap(h, "settings.update_cascade", mapOf("shell_id" to "zoro", "shell_size_scale" to 1.55))
            assertEquals(1.55f, NativeEngine.getManagedRuntime(h)!!.cascade.perShellSizeScales["zoro"] ?: 0f, 0.02f)
            NativeEngine.executeRpcMap(h, "settings.update_cascade", mapOf("reset_shell_size" to "zoro"))
            assertFalse(NativeEngine.getManagedRuntime(h)!!.cascade.perShellSizeScales.containsKey("zoro"))

            // Minor Managed Parity: settings.update_cascade theme_id syncs activeThemeName & integer drop_item item_type normalizes
            NativeEngine.executeRpcMap(h, "settings.update_cascade", mapOf("tier" to "system", "theme_id" to "Catppuccin"))
            assertEquals("Catppuccin", NativeEngine.executeRpcMap(h, "engine.status").str("theme"))
            NativeEngine.executeRpcMap(h, "ui.companion_control", mapOf("companion_id" to cid, "command" to "drop_item", "item_type" to 0, "x" to 100.0, "y" to 200.0))
            val wsCoin = NativeEngine.executeRpcMap(h, "engine.get_world_state")
            assertTrue("Integer item_type=0 must normalize to coin", wsCoin.arr("items")!!.any { (it as? Map<*, *>)?.get("item_type") == "coin" })
            NativeEngine.getManagedRuntime(h)!!.sim.items.clear()
            NativeEngine.executeRpcMap(h, "engine.despawn_companion", mapOf("companion_id" to cidRei))

            // Blocker 6 + Challenge 1 & 4: Eco (30/30/false), Turbo (90/90 + explicit lighting_enabled/max_concurrency), and canonical scuffle_leaderboard
            val ecoRes = NativeEngine.executeRpcMap(h, "engine.set_performance_mode", mapOf("mode" to "Eco"))
            assertEquals("Eco", ecoRes.obj("performance_mode")?.str("mode"))
            assertEquals(30, ecoRes.obj("performance_mode")?.numInt("target_fps"))
            assertEquals(30, ecoRes.obj("performance_mode")?.numInt("physics_hz"))
            assertFalse(ecoRes.obj("performance_mode")?.bool("lighting_enabled") ?: true)
            val turboRes = NativeEngine.executeRpcMap(h, "engine.set_performance_mode", mapOf("mode" to "Turbo"))
            assertEquals(90, turboRes.obj("performance_mode")?.numInt("target_fps"))
            assertEquals(90, turboRes.obj("performance_mode")?.numInt("physics_hz"))
            assertTrue(turboRes.obj("performance_mode")?.bool("lighting_enabled") ?: false)
            val turboOverride = NativeEngine.executeRpcMap(h, "engine.set_performance_mode", mapOf("mode" to "Turbo", "lighting_enabled" to false, "max_concurrency" to 8))
            assertFalse(turboOverride.obj("performance_mode")?.bool("lighting_enabled") ?: true)
            assertEquals(8, turboOverride.numInt("max_concurrency"))
            val boostRes = NativeEngine.executeRpcMap(h, "engine.set_performance_mode", mapOf("hardware_boost" to true))
            assertEquals("Turbo", boostRes.obj("performance_mode")?.str("mode"))

            val spReiShort = NativeEngine.executeRpcMap(h, "engine.spawn_companion", mapOf("shell_id" to "rei", "x" to 880.0))
            assertEquals("rei_ayanami_24fps", spReiShort.str("shell_id"))
            val swCanon = NativeEngine.executeRpcMap(h, "swarm.get_status")
            assertFalse("scuffle_leaderboard must NOT contain raw alias rei", swCanon.obj("scuffle_leaderboard")?.containsKey("rei") ?: true)
            assertTrue("scuffle_leaderboard must contain canonical rei_ayanami_24fps", swCanon.obj("scuffle_leaderboard")?.containsKey("rei_ayanami_24fps") ?: false)
            NativeEngine.executeRpcMap(h, "engine.despawn_companion", mapOf("companion_id" to spReiShort.numInt("companion_id")))

            // Blocker 7 & 8 + Defect #3: Solo swarm.drop_item pickup increments items_foraged >= 1 with wins == 0
            val luffyComp = NativeEngine.getManagedRuntime(h)!!.sim.companions.first { it.companionId == cid }
            val drop = NativeEngine.executeRpcMap(h, "swarm.drop_item", mapOf("item_type" to "meat", "x" to luffyComp.x.toDouble(), "y" to luffyComp.y.toDouble()))
            assertTrue(drop.numInt("item_id") >= 1)
            val ws = NativeEngine.executeRpcMap(h, "engine.get_world_state")
            assertTrue((ws.arr("items")?.size ?: 0) >= 1)
            repeat(24) { NativeEngine.executeRpcMap(h, "engine.tick", mapOf("dt_seconds" to 1.0 / 30.0)) }
            val swStatus = NativeEngine.executeRpcMap(h, "swarm.get_status")
            val lb = swStatus.arr("leaderboard")
            assertNotNull(lb)
            val luffyRow = lb!!.mapNotNull { it as? Map<*, *> }.firstOrNull { it["shell_id"] == "luffy_24fps" }
            assertNotNull("Leaderboard must contain normalized luffy_24fps entry", luffyRow)
            assertTrue("Solo pickup must increment items_foraged >= 1", ((luffyRow!!["items_foraged"] as? Number)?.toInt() ?: 0) >= 1)
            assertEquals("Solo pickup must NOT increment scuffle wins", 0, (luffyRow["wins"] as? Number)?.toInt() ?: -1)
        } finally {
            NativeEngine.destroy(h)
        }
    }

    @Test
    fun testRound5CrossHostPresetsPersistenceCustomShimejiAndUiRpcParity() {
        val dir = newTempDir("gns_round5_parity_")
        val h1 = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            // R4-1 & R4-7: Balanced 60/60, Ultra 120/120, enriched engine.ping / engine.tick / engine.get_snapshots
            val bal = NativeEngine.executeRpcMap(h1, "engine.set_performance_mode", mapOf("mode" to "Balanced"))
            assertEquals(60, bal.obj("performance_mode")?.numInt("target_fps"))
            assertEquals(60, bal.obj("performance_mode")?.numInt("physics_hz"))
            val ultra = NativeEngine.executeRpcMap(h1, "engine.set_performance_mode", mapOf("mode" to "Ultra"))
            assertEquals(120, ultra.obj("performance_mode")?.numInt("target_fps"))
            assertEquals(120, ultra.obj("performance_mode")?.numInt("physics_hz"))

            val ping = NativeEngine.executeRpcMap(h1, "engine.ping")
            assertEquals(1080, ping.numInt("width"))
            assertNotNull(ping.obj("performance_config"))
            val tickSnap = NativeEngine.executeRpcMap(h1, "engine.tick", mapOf("dt_seconds" to 1.0 / 60.0))
            assertNotNull(tickSnap.obj("performance_mode"))
            assertTrue(tickSnap.containsKey("per_shell_lighting_overrides"))
            val roSnap = NativeEngine.executeRpcMap(h1, "engine.get_snapshots")
            assertNotNull(roSnap.obj("performance_mode"))

            // R4-2: Turbo with preset_lighting_override=false persists across restarts
            val turboMuted = NativeEngine.executeRpcMap(h1, "engine.set_performance_mode", mapOf("mode" to "Turbo", "lighting_enabled" to false))
            assertFalse(turboMuted.obj("performance_mode")?.bool("lighting_enabled") ?: true)

            // R4-5 & R4-6: Studio custom shell compiles to celeste_shimeji and preserves exact key in cascade, store, & scuffle_leaderboard
            NativeEngine.executeRpcMap(h1, "studio.reset")
            NativeEngine.executeRpcMap(h1, "studio.step1", mapOf("name" to "Celeste", "description" to "Starlight", "personality_traits" to listOf("Calm"), "bio" to "Bio", "speech_cadence" to "Chill"))
            NativeEngine.executeRpcMap(h1, "studio.step2", mapOf("image_filenames" to listOf("celeste.png"), "anchor_y" to 0.92))
            NativeEngine.executeRpcMap(h1, "studio.step3", mapOf("pipeline" to "STRIP_1XN"))
            val st4 = NativeEngine.executeRpcMap(h1, "studio.step4", mapOf("recipe_ids" to listOf("eat_popcorn")))
            assertEquals("celeste_shimeji", st4.obj("manifest")?.str("id"))

            NativeEngine.executeRpcMap(
                h1,
                "settings.update_cascade",
                mapOf(
                    "tier" to "other_shell",
                    "companion_id" to "celeste_shimeji",
                    "shell_id" to "celeste_shimeji",
                    "shell_size_scale" to 1.75,
                    "shell_lighting_id" to "celeste_shimeji",
                    "shell_lighting_enabled" to true,
                ),
            )
            val casc = NativeEngine.executeRpcMap(h1, "settings.get_cascade", mapOf("companion_id" to "celeste_shimeji")).obj("cascade")!!
            assertTrue(casc.obj("per_shell_size_scales")!!.containsKey("celeste_shimeji"))
            assertEquals(true, casc.obj("per_shell_lighting_overrides")!!["celeste_shimeji"])
            assertTrue(NativeEngine.executeRpcMap(h1, "catalog.resolve_asset", mapOf("shell_id" to "celeste_shimeji")).bool("exists"))
            assertTrue(NativeEngine.executeRpcMap(h1, "catalog.apply_generic_action", mapOf("shell_id" to "celeste_shimeji", "action_id" to "eat_popcorn")).bool("success"))

            val rt1 = NativeEngine.getManagedRuntime(h1)!!
            rt1.sim.recordScuffleStat("celeste_shimeji", "wins", 2)
            val sw = NativeEngine.executeRpcMap(h1, "swarm.get_status")
            assertEquals(2, sw.obj("scuffle_leaderboard")?.obj("celeste_shimeji")?.numInt("wins"))

            // R4-9 & R4-11: GhostThemeBus notification + ui.companion_control transform_gear5 & dismiss
            var observedBusTheme = ""
            val listener: (String) -> Unit = { observedBusTheme = it }
            com.ghostnshell.ui.GhostThemeBus.register(listener)
            try {
                com.ghostnshell.ui.GhostThemeBus.notifyThemeChanged("google_light")
                assertEquals("GoogleLight", observedBusTheme)
            } finally {
                com.ghostnshell.ui.GhostThemeBus.unregister(listener)
            }

            val cidLuffy = NativeEngine.executeRpcMap(h1, "engine.spawn_companion", mapOf("shell_id" to "luffy_24fps")).numInt("companion_id")
            val g5 = NativeEngine.executeRpcMap(h1, "ui.companion_control", mapOf("companion_id" to cidLuffy, "command" to "transform_gear5"))
            assertEquals("luffy_gear5_24fps", g5.str("transformed_to"))
            val dis = NativeEngine.executeRpcMap(h1, "ui.companion_control", mapOf("companion_id" to cidLuffy, "command" to "dismiss"))
            assertTrue(dis.bool("dismissed"))
        } finally {
            NativeEngine.destroy(h1)
        }

        // Verify Turbo preset_lighting_override=false survived destroy + recreate + Round-6 JNI/Managed schema parity
        val h2 = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            val ping2 = NativeEngine.executeRpcMap(h2, "engine.ping")
            assertEquals("Turbo", ping2.obj("performance_mode")?.str("mode"))
            assertFalse("Turbo preset_lighting_override=false must survive Android reload", ping2.obj("performance_mode")?.bool("lighting_enabled") ?: true)

            // Canonicalize all 50 *_shimeji aliases while preserving custom Studio *_shimeji shells
            assertEquals("zoro", com.ghostnshell.engine.ShellCatalogData.canonicalizeShellId("zoro_shimeji"))
            assertEquals("aria", com.ghostnshell.engine.ShellCatalogData.canonicalizeShellId("aria_shimeji"))
            assertEquals("nami", com.ghostnshell.engine.ShellCatalogData.canonicalizeShellId("nami_shimeji"))
            assertEquals("rei_ayanami_24fps", com.ghostnshell.engine.ShellCatalogData.canonicalizeShellId("rei_ayanami_24fps_shimeji"))
            assertEquals("celeste_shimeji", com.ghostnshell.engine.ShellCatalogData.canonicalizeShellId("celeste_shimeji"))
            assertEquals("miku_shimeji", com.ghostnshell.engine.ShellCatalogData.canonicalizeShellId("miku_shimeji"))

            // Top-level + nested chat_display_mode & Custom Chat AI sibling keys parity across Tiers 2-4
            NativeEngine.executeRpcMap(
                h2,
                "settings.update_cascade",
                mapOf(
                    "tier" to "main_shell",
                    "chat_display_mode" to "ShowChatMessage",
                    "chat_ai" to "Custom",
                    "custom_initial" to "API",
                    "custom_follow_up" to "Local",
                ),
            )
            NativeEngine.executeRpcMap(h2, "settings.update_cascade", mapOf("tier" to "other_shells", "chat_display_mode" to "ShowChatMessage"))
            NativeEngine.executeRpcMap(h2, "settings.update_cascade", mapOf("tier" to "other_shell", "companion_id" to "zoro_shimeji", "chat_display_mode" to "ShowChatMessage"))
            val casc2 = NativeEngine.executeRpcMap(h2, "settings.get_cascade", mapOf("companion_id" to "zoro")).obj("cascade").orEmpty()
            assertEquals("ShowChatMessage", casc2.str("main_shell_chat_display_mode"))
            assertEquals("ShowChatMessage", casc2.str("other_shells_default_chat_display_mode"))
            assertEquals("ShowChatMessage", casc2.obj("other_shell_chat_display_modes")?.str("zoro"))
            assertEquals("ShowChatMessage", casc2.obj("main_shell")?.str("chat_display_mode"))
            assertEquals("ShowChatMessage", casc2.obj("other_shells_default")?.str("chat_display_mode"))
            assertEquals("ShowChatMessage", casc2.obj("other_shells")?.obj("zoro")?.str("chat_display_mode"))
            val customAi = casc2.obj("main_shell")?.obj("chat_ai")?.obj("Custom")
            assertNotNull("Custom Chat AI route must accept flat sibling custom_initial/custom_follow_up", customAi)
            assertEquals("Local", customAi?.str("follow_up"))

            // NativeEngine.setPerformanceMode integer codes 4=Eco, 5=Turbo, 6=Ultra
            NativeEngine.setPerformanceMode(h2, 4)
            assertEquals("Eco", NativeEngine.executeRpcMap(h2, "engine.ping").obj("performance_mode")?.str("mode"))
            NativeEngine.setPerformanceMode(h2, 5)
            assertEquals("Turbo", NativeEngine.executeRpcMap(h2, "engine.ping").obj("performance_mode")?.str("mode"))
            NativeEngine.setPerformanceMode(h2, 6)
            assertEquals("Ultra", NativeEngine.executeRpcMap(h2, "engine.ping").obj("performance_mode")?.str("mode"))
        } finally {
            NativeEngine.destroy(h2)
        }
    }

    @Test
    fun testMidForagingHoverAndClickAttentiveHoldParity() {
        val dir = newTempDir("gns_forage_attentive_hold_")
        val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            val sp = NativeEngine.executeRpcMap(
                h,
                "engine.spawn_companion",
                mapOf("shell_id" to "luffy_24fps", "x" to 280.0, "y" to 2128.0),
            )
            val cid = sp.numInt("companion_id")
            val rt = NativeEngine.getManagedRuntime(h)!!
            val gy = rt.sim.groundY()
            val comp = rt.sim.companions.first { it.companionId == cid }
            comp.x = 280f
            comp.y = gy
            comp.vx = 0f
            comp.vy = 0f
            comp.isGrounded = true
            comp.locomotionState = 0
            comp.actionUntilSec = 0.0

            // Drop meat nearby at x=540 on floor so companion sprints toward it
            NativeEngine.executeRpcMap(h, "swarm.drop_item", mapOf("item_type" to "meat", "x" to 540.0, "y" to gy.toDouble()))
            NativeEngine.executeRpcMap(h, "engine.tick", mapOf("dt_seconds" to 1.0 / 60.0))
            assertTrue("Unattended companion must sprint right toward dropped meat (vx > 80, got ${comp.vx})", comp.vx > 80f)
            assertEquals("Walk", comp.currentActionName)

            // 1. Hovering companion immediately halts sprint and holds stationary across ticks
            NativeEngine.executeRpcMap(
                h,
                "ui.companion_control",
                mapOf("companion_id" to cid, "command" to "set_hovered", "hovered" to true),
            )
            val hoverX = comp.x
            assertEquals(0f, comp.vx, 0.001f)
            assertEquals(0, comp.locomotionState)
            assertEquals("Stand", comp.currentActionName)
            repeat(5) { NativeEngine.executeRpcMap(h, "engine.tick", mapOf("dt_seconds" to 1.0 / 60.0)) }
            assertEquals("Hovered companion must not re-accelerate toward item", 0f, comp.vx, 0.001f)
            assertEquals("Hovered companion X must stay fixed", hoverX, comp.x, 0.01f)

            // Leaving hover resumes foraging sprint
            NativeEngine.executeRpcMap(
                h,
                "ui.companion_control",
                mapOf("companion_id" to cid, "command" to "set_hovered", "hovered" to false),
            )
            NativeEngine.executeRpcMap(h, "engine.tick", mapOf("dt_seconds" to 1.0 / 60.0))
            assertTrue("Unhovered companion must resume item pursuit", comp.vx > 80f)

            // 2. Tapping/clicking companion (ui.pointer_down -> ui.pointer_up TrayOpened) immediately halts sprint
            NativeEngine.executeRpcMap(
                h,
                "ui.pointer_down",
                mapOf("companion_id" to cid, "x" to comp.x.toDouble(), "y" to comp.y.toDouble()),
            )
            val tapX = comp.x
            assertEquals("ui.pointer_down must immediately zero vx", 0f, comp.vx, 0.001f)
            assertEquals(0, comp.locomotionState)
            NativeEngine.executeRpcMap(h, "engine.tick", mapOf("dt_seconds" to 1.0 / 60.0))
            assertEquals("Pressed companion must stay stationary before finger up", tapX, comp.x, 0.01f)

            val upRes = NativeEngine.executeRpcMap(
                h,
                "ui.pointer_up",
                mapOf("companion_id" to cid, "vx" to 0.0, "vy" to 0.0),
            )
            assertEquals("TrayOpened", upRes.str("event"))
            repeat(4) { NativeEngine.executeRpcMap(h, "engine.tick", mapOf("dt_seconds" to 1.0 / 60.0)) }
            assertEquals("Open 3-Button Tray must hold companion stationary", 0f, comp.vx, 0.001f)
            assertEquals(tapX, comp.x, 0.01f)
        } finally {
            NativeEngine.destroy(h)
        }
    }

    @Test
    fun `L1a notification bubble palette respects all 8 GhostThemeSpec themes with high-contrast dot ink`() {
        val light = OverlayVectorIcons.resolveNotificationBubblePalette("GoogleLight")
        assertTrue(light.isLight)
        assertEquals(0xFFFFFF, light.fillTopArgb and 0x00FFFFFF)
        assertEquals(0xE8EEF9, light.fillBottomArgb and 0x00FFFFFF)
        assertEquals(0x0F172A, light.dotInkArgb and 0x00FFFFFF)

        val expectedDarkThemes = mapOf(
            "Obsidian" to (0x24304C to 0xF8FAFC),
            "Aurora" to (0x15424E to 0xECFEFF),
            "Sakura" to (0x461D3A to 0xFDF2F8),
            "Solaris" to (0x463113 to 0xFEF3C7),
            "Cyber" to (0x291A58 to 0x67E8F9),
            "Catppuccin" to (0x3B3C56 to 0xCDD6F4),
            "DarkGlass" to (0x1F304D to 0xF0F9FF),
        )
        for ((themeName, expected) in expectedDarkThemes) {
            val pal = OverlayVectorIcons.resolveNotificationBubblePalette(themeName)
            assertFalse("$themeName must be treated as a dark colorway", pal.isLight)
            assertFalse("isLightThemeName($themeName) must be false", OverlayVectorIcons.isLightThemeName(themeName))
            assertEquals("$themeName fillTop RGB mismatch", expected.first, pal.fillTopArgb and 0x00FFFFFF)
            assertEquals("$themeName dotInk RGB mismatch", expected.second, pal.dotInkArgb and 0x00FFFFFF)
        }
    }

    @Test
    fun testDoNotDisturbMutesNotificationBubblesAndAutonomousMessagesWhileKeepingPhysicsAndDirectChat() {
        val dir = newTempDir("gns_dnd_parity_")
        val h1 = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            val sp = NativeEngine.executeRpcMap(h1, "engine.spawn_companion", mapOf("shell_id" to "luffy_24fps", "x" to 400.0))
            val cid = sp.numInt("companion_id")

            // Default do_not_disturb must be false
            val initCasc = NativeEngine.executeRpcMap(h1, "settings.get_cascade")
            assertFalse(initCasc.bool("do_not_disturb", true))
            assertFalse(initCasc.obj("cascade")?.bool("do_not_disturb", true) ?: true)

            // Queue unread notification & open standalone speech message
            val pushed1 = NativeEngine.executeRpcMap(h1, "ui.push_message", mapOf("companion_id" to cid, "message" to "Proactive check-in!"))
            assertEquals(1, pushed1.numInt("unread_count"))
            val bubClicked = NativeEngine.executeRpcMap(h1, "ui.bubble_click", mapOf("companion_id" to cid))
            assertTrue(bubClicked.bool("message_opened"))
            NativeEngine.executeRpcMap(h1, "ui.push_message", mapOf("companion_id" to cid, "message" to "Another queued note!"))

            // Enable Do Not Disturb via settings.update_cascade -> immediately clears unread & standalone speech
            val dndOn = NativeEngine.executeRpcMap(h1, "settings.update_cascade", mapOf("do_not_disturb" to true))
            assertTrue(dndOn.bool("do_not_disturb"))
            val wsMuted = NativeEngine.executeRpcMap(h1, "engine.get_world_state")
            assertTrue(wsMuted.bool("do_not_disturb"))
            val compMuted = (wsMuted.arr("companions")!!.first() as Map<*, *>)
            assertEquals(0, (compMuted["unread_count"] as Number).toInt())
            assertEquals(false, compMuted["bubble_visible"])
            assertEquals(false, compMuted["message_modal_open"])
            assertNull(compMuted["speech"])

            // While DND is enabled: ui.push_message, shell_speak, tickle quip, and [OODA] background thoughts are suppressed
            val pushedWhileDnd = NativeEngine.executeRpcMap(h1, "ui.push_message", mapOf("companion_id" to cid, "message" to "Should be muted"))
            assertEquals(0, pushedWhileDnd.numInt("unread_count"))
            assertFalse(pushedWhileDnd.bool("bubble_visible", true))
            assertTrue(pushedWhileDnd.bool("suppressed_by_dnd"))

            val speakWhileDnd = NativeEngine.executeRpcMap(h1, "shell_speak", mapOf("companion_id" to cid, "text" to "Inbound autonomous speak", "push_unread" to true))
            assertFalse(speakWhileDnd.bool("spoken", true))
            assertTrue(speakWhileDnd.bool("suppressed_by_dnd"))

            val oodaWhileDnd = NativeEngine.executeRpcMap(h1, "talk_bar.send", mapOf("companion_id" to cid, "message" to "[OODA Workspace Shift] Observe"))
            assertTrue(oodaWhileDnd.bool("suppressed_by_dnd"))
            assertEquals("", oodaWhileDnd.str("reply"))

            // Companion remains physically awake & active (tickle still hops/cheers without speech bubble)
            val tickleDnd = NativeEngine.executeRpcMap(h1, "ui.companion_control", mapOf("companion_id" to cid, "command" to "tickle"))
            assertEquals("Cheer", tickleDnd.str("action"))
            assertNull(tickleDnd["speech"])

            // Direct user-initiated Talk submission still produces a reply
            val userChat = NativeEngine.executeRpcMap(h1, "talk_bar.send", mapOf("companion_id" to cid, "message" to "Hey Luffy!"))
            assertTrue("Direct user chat reply must still render under DND", userChat.str("reply").isNotBlank())
            assertTrue(userChat.bool("message_modal_open"))
        } finally {
            NativeEngine.destroy(h1)
        }

        // Verify persistence across reload + /dnd slash command toggle off
        val h2 = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            val reloaded = NativeEngine.executeRpcMap(h2, "settings.get_cascade")
            assertTrue("do_not_disturb=true must persist across engine restarts", reloaded.bool("do_not_disturb"))
            val cid2 = NativeEngine.executeRpcMap(h2, "engine.spawn_companion", mapOf("shell_id" to "aria")).numInt("companion_id")
            val slashOff = NativeEngine.executeRpcMap(h2, "talk_bar.send", mapOf("companion_id" to cid2, "message" to "/dnd"))
            assertEquals("dnd", slashOff.str("slash_command"))
            assertFalse(slashOff.bool("do_not_disturb", true))
            val pushedAfter = NativeEngine.executeRpcMap(h2, "ui.push_message", mapOf("companion_id" to cid2, "message" to "Restored!"))
            assertEquals(1, pushedAfter.numInt("unread_count"))
        } finally {
            NativeEngine.destroy(h2)
        }
    }
}
