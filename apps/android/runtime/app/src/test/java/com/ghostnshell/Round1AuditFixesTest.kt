package com.ghostnshell

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.ghostnshell.engine.CustomBehaviorRuleKt
import com.ghostnshell.engine.JsonCodec
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.obj
import com.ghostnshell.engine.str
import com.ghostnshell.overlay.GhostOverlayService
import com.ghostnshell.overlay.SpriteAssetRenderer
import com.ghostnshell.sensory.AndroidSensoryController
import com.sun.net.httpserver.HttpServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.File
import java.net.InetSocketAddress
import java.nio.file.Files
import java.security.MessageDigest
import java.util.Collections
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class Round1AuditFixesTest : EngineFixtureTest() {

    private fun newTempDir(prefix: String): File =
        Files.createTempDirectory(prefix).toFile().apply { deleteOnExit() }

    @Before
    fun resetBefore() {
        val sh = NativeEngine.getSharedHandleOrNull()
        if (sh != 0L) NativeEngine.destroy(sh)
        GhostOverlayService.isActive = false
    }

    @After
    fun resetAfter() {
        val sh = NativeEngine.getSharedHandleOrNull()
        if (sh != 0L) NativeEngine.destroy(sh)
        GhostOverlayService.isActive = false
    }

    @Test
    fun testP0_1_P0_2_P1_6_P1_7_P1_10_P3_19_AutoApiPromotionModelOverrideMultiTurn620ModelsAndNonBlockingTick() {
        val chatRequests = Collections.synchronizedList(ArrayList<Map<String, Any?>>())
        var artificialChatDelayMs = 0L
        val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0)
        server.executor = Executors.newCachedThreadPool()

        server.createContext("/v1/models") { ex ->
            val models = (0 until 620).map { idx ->
                linkedMapOf(
                    "id" to "org/android-model-%03d".format(idx),
                    "name" to "Android Display %03d".format(idx),
                    "display_name" to "Android Display %03d".format(idx),
                    "pricing" to linkedMapOf("prompt" to "0.000001", "completion" to "0.000002"),
                )
            }
            val raw = JsonCodec.stringify(linkedMapOf("data" to models)).toByteArray(Charsets.UTF_8)
            ex.responseHeaders.add("Content-Type", "application/json")
            ex.sendResponseHeaders(200, raw.size.toLong())
            ex.responseBody.use { it.write(raw) }
        }

        server.createContext("/gemini") { ex ->
            val reqText = ex.requestBody.bufferedReader(Charsets.UTF_8).use { it.readText() }
            val parsed = JsonCodec.parseObject(reqText) ?: emptyMap()
            chatRequests.add(parsed)
            val contents = parsed.arr("contents").orEmpty()
            val roles = contents.mapNotNull { (it as? Map<*, *>)?.get("role")?.toString() }
            val valid = roles.isNotEmpty() && roles.first() == "user" && (1 until roles.size).none { roles[it] == roles[it - 1] }
            if (!valid) {
                val err = JsonCodec.stringify(linkedMapOf("error" to "Invalid Gemini roles: $roles")).toByteArray(Charsets.UTF_8)
                ex.sendResponseHeaders(400, err.size.toLong())
                ex.responseBody.use { it.write(err) }
                return@createContext
            }
            val resp = linkedMapOf(
                "candidates" to listOf(
                    linkedMapOf(
                        "content" to linkedMapOf(
                            "role" to "model",
                            "parts" to listOf(linkedMapOf("text" to "AndroidGemini[${roles.joinToString(",")}]")),
                        ),
                    ),
                ),
            )
            val raw = JsonCodec.stringify(resp).toByteArray(Charsets.UTF_8)
            ex.responseHeaders.add("Content-Type", "application/json")
            ex.sendResponseHeaders(200, raw.size.toLong())
            ex.responseBody.use { it.write(raw) }
        }

        server.createContext("/claude") { ex ->
            val reqText = ex.requestBody.bufferedReader(Charsets.UTF_8).use { it.readText() }
            val parsed = JsonCodec.parseObject(reqText) ?: emptyMap()
            chatRequests.add(parsed)
            val msgs = parsed.arr("messages").orEmpty()
            val roles = msgs.mapNotNull { (it as? Map<*, *>)?.get("role")?.toString() }
            val valid = roles.isNotEmpty() && roles.first() == "user" && (1 until roles.size).none { roles[it] == roles[it - 1] }
            if (!valid) {
                val err = JsonCodec.stringify(linkedMapOf("error" to "Invalid Claude roles: $roles")).toByteArray(Charsets.UTF_8)
                ex.sendResponseHeaders(400, err.size.toLong())
                ex.responseBody.use { it.write(err) }
                return@createContext
            }
            val resp = linkedMapOf(
                "id" to "msg-android-r1",
                "content" to listOf(linkedMapOf("type" to "text", "text" to "AndroidClaude[${roles.joinToString(",")}]")),
            )
            val raw = JsonCodec.stringify(resp).toByteArray(Charsets.UTF_8)
            ex.responseHeaders.add("Content-Type", "application/json")
            ex.sendResponseHeaders(200, raw.size.toLong())
            ex.responseBody.use { it.write(raw) }
        }

        server.createContext("/v1/chat/completions") { ex ->
            val reqText = ex.requestBody.bufferedReader(Charsets.UTF_8).use { it.readText() }
            val parsed = JsonCodec.parseObject(reqText) ?: emptyMap()
            chatRequests.add(parsed)
            if (artificialChatDelayMs > 0L) {
                Thread.sleep(artificialChatDelayMs)
            }
            val modelUsed = parsed.str("model", "gpt-4o-mini")
            val msgs = parsed.arr("messages").orEmpty()
            val resp = linkedMapOf(
                "id" to "cmpl-android-r1",
                "model" to modelUsed,
                "choices" to listOf(
                    linkedMapOf(
                        "index" to 0,
                        "message" to linkedMapOf("role" to "assistant", "content" to "LiveReply[$modelUsed|msgs=${msgs.size}]"),
                    ),
                ),
                "usage" to linkedMapOf("prompt_tokens" to 30, "completion_tokens" to 12),
            )
            val raw = JsonCodec.stringify(resp).toByteArray(Charsets.UTF_8)
            ex.responseHeaders.add("Content-Type", "application/json")
            ex.sendResponseHeaders(200, raw.size.toLong())
            ex.responseBody.use { it.write(raw) }
        }
        server.start()

        val baseUrl = "http://127.0.0.1:${server.address.port}"
        val dir = newTempDir("gns_r1_ai_")
        val h1 = NativeEngine.create(1080, 2200, dir, spawnDefaults = true)
        try {
            NativeEngine.executeRpcMap(h1, "budget.set_hard_cap", mapOf("hard_cap_usd" to 10.0))

            // [P3-19]: Short < 20 char typo key must NOT trigger synthetic paid route
            NativeEngine.executeRpcMap(h1, "ai.set_key", mapOf("provider" to "chatgpt", "key" to "shorttypo"))
            val typoTurn = NativeEngine.executeRpcMap(h1, "talk_bar.send", mapOf("message" to "Typo key test"))
            assertFalse("[P3-19] Short typo key must not mark used_paid_api=true", typoTurn.bool("used_paid_api"))

            // [P0-1]: Valid >= 20 char key auto-promotes inherited Generative -> API without manual cascade edits
            NativeEngine.executeRpcMap(
                h1,
                "ai.set_key",
                mapOf("provider" to "chatgpt", "key" to "opaque-live-credential-fixture-9f8e7d6c5b4a3210"),
            )
            val cascAuto = NativeEngine.executeRpcMap(h1, "settings.get_cascade")
            assertEquals("API", cascAuto.obj("resolved_preview")?.obj("main_shell")?.str("chat_ai"))

            // [P1-6]: Set model_override and verify persistence + live request forwarding
            NativeEngine.executeRpcMap(
                h1,
                "settings.update_cascade",
                mapOf("tier" to "main_shell", "model_override" to "gpt-4.1-mini-override"),
            )

            // [P1-10]: Multi-turn history forwarded across turns
            val t1 = NativeEngine.executeRpcMap(
                h1,
                "talk_bar.send",
                mapOf("message" to "Secret token THOUSAND-SUNNY", "endpoint_override" to "$baseUrl/v1/chat/completions"),
            )
            assertTrue(t1.bool("used_paid_api"))
            assertEquals("gpt-4.1-mini-override", t1.str("model_used"))

            val t2 = NativeEngine.executeRpcMap(
                h1,
                "talk_bar.send",
                mapOf("message" to "Repeat my secret token", "endpoint_override" to "$baseUrl/v1/chat/completions"),
            )
            assertTrue(t2.bool("used_paid_api"))
            assertTrue(chatRequests.size >= 2)
            val secondMsgs = chatRequests.last().arr("messages").orEmpty()
            val serializedMsgs = JsonCodec.stringify(secondMsgs)
            assertTrue("[P1-10] Turn 2 must include prior user message", serializedMsgs.contains("THOUSAND-SUNNY"))
            assertTrue("[P1-10] Turn 2 must include prior assistant turn", serializedMsgs.contains("LiveReply[gpt-4.1-mini-override"))

            // [P0-2]: Concurrent engine.tick MUST NOT block behind slow 240ms talk_bar.send HTTP call!
            artificialChatDelayMs = 240L
            val slowChatDone = CountDownLatch(1)
            val bgThread = Thread {
                NativeEngine.executeRpcMap(
                    h1,
                    "talk_bar.send",
                    mapOf("message" to "Hold HTTP open 240ms", "endpoint_override" to "$baseUrl/v1/chat/completions"),
                )
                slowChatDone.countDown()
            }
            bgThread.start()
            Thread.sleep(35L)
            val tickStartNs = System.nanoTime()
            val tickRes = NativeEngine.executeRpcMap(h1, "engine.tick", mapOf("dt_seconds" to 0.016))
            val tickElapsedMs = (System.nanoTime() - tickStartNs) / 1_000_000.0
            assertNotNull(tickRes.arr("companions"))
            assertTrue("[P0-2] Android engine.tick blocked behind HTTP (${tickElapsedMs}ms)", tickElapsedMs < 100.0)
            assertTrue(slowChatDone.await(5, TimeUnit.SECONDS))
            artificialChatDelayMs = 0L

            // [P1-6]: Route-keyword model_override ("Generative") stays local even when API keys exist
            NativeEngine.executeRpcMap(h1, "settings.update_cascade", mapOf("tier" to "main_shell", "model_override" to "Generative"))
            val localOverride = NativeEngine.executeRpcMap(h1, "talk_bar.send", mapOf("message" to "Local override check"))
            assertEquals("Generative", localOverride.str("route_used"))
            assertFalse(localOverride.bool("used_paid_api"))

            // [P1-10]: Seed 16 turns so rolling 16-turn slice begins on an `assistant` turn & verify Gemini + Claude strict alternation!
            repeat(7) { idx ->
                NativeEngine.executeRpcMap(h1, "talk_bar.send", mapOf("message" to "Filler turn $idx"))
            }
            NativeEngine.executeRpcMap(h1, "ai.set_key", mapOf("provider" to "gemini", "key" to "opaque-live-credential-fixture-9f8e7d6c5b4a3210"))
            NativeEngine.executeRpcMap(h1, "settings.update_cascade", mapOf("tier" to "main_shell", "model_override" to "gemini-2.5-flash"))
            val gemRes = NativeEngine.executeRpcMap(
                h1,
                "talk_bar.send",
                mapOf("message" to "Verify Gemini alternation", "endpoint_override" to "$baseUrl/gemini"),
            )
            assertTrue(gemRes.bool("used_paid_api"))
            assertTrue(gemRes.str("reply").startsWith("AndroidGemini["))

            NativeEngine.executeRpcMap(h1, "ai.set_key", mapOf("provider" to "claude", "key" to "opaque-live-credential-fixture-9f8e7d6c5b4a3210"))
            NativeEngine.executeRpcMap(h1, "settings.update_cascade", mapOf("tier" to "main_shell", "model_override" to "claude-3-7-sonnet"))
            val claudeRes = NativeEngine.executeRpcMap(
                h1,
                "talk_bar.send",
                mapOf("message" to "Verify Claude alternation", "endpoint_override" to "$baseUrl/claude"),
            )
            assertTrue(claudeRes.bool("used_paid_api"))
            assertTrue(claudeRes.str("reply").startsWith("AndroidClaude["))

            NativeEngine.executeRpcMap(h1, "settings.update_cascade", mapOf("tier" to "main_shell", "model_override" to "gpt-4.1-mini-override"))

            // [P1-7]: Live refresh fetches all 620 models (> 500) without truncation + exposes top-level models in ai.get_hub_state
            NativeEngine.executeRpcMap(
                h1,
                "ai.set_key",
                mapOf("provider" to "openrouter", "key" to "opaque-live-credential-fixture-9f8e7d6c5b4a3210"),
            )
            val listed = NativeEngine.executeRpcMap(
                h1,
                "ai.list_models",
                mapOf("provider" to "openrouter", "live_refresh" to true, "endpoint_override" to "$baseUrl/v1/models"),
            )
            assertEquals(620, listed.numInt("count"))
            val firstModel = listed.arr("models")?.firstOrNull() as? Map<*, *>
            assertEquals("Android Display 000", firstModel?.get("display_name") ?: firstModel?.get("name"))

            val hubState = NativeEngine.executeRpcMap(h1, "ai.get_hub_state")
            assertTrue((hubState.arr("models")?.size ?: 0) >= 620)
        } finally {
            NativeEngine.destroy(h1)
            server.stop(0)
        }

        // Verify model_override persisted on disk across restart
        val h2 = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            val cascReloaded = NativeEngine.executeRpcMap(h2, "settings.get_cascade")
            assertEquals("gpt-4.1-mini-override", cascReloaded.obj("resolved_preview")?.obj("main_shell")?.str("model_override"))
        } finally {
            NativeEngine.destroy(h2)
        }
    }

    @Test
    fun testP0_3_P0_4_P1_11_AsyncBgRpcHonestGemmaVerifyHttpStreamAndHonestVision() {
        val ggufPayload = "GGUF_ANDROID_STREAM_WEIGHTS_ROUND1_TEST_DATA".toByteArray(Charsets.UTF_8)
        val expectedSha = MessageDigest.getInstance("SHA-256")
            .digest(ggufPayload)
            .joinToString("") { "%02x".format(it) }

        val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0)
        server.createContext("/gemma.gguf") { ex ->
            ex.responseHeaders.add("Content-Type", "application/octet-stream")
            ex.sendResponseHeaders(200, ggufPayload.size.toLong())
            ex.responseBody.use { it.write(ggufPayload) }
        }
        server.start()

        val dir = newTempDir("gns_r1_gemma_")
        val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = true)
        try {
            // [P0-3]: Verify NativeEngine.executeRpcAsync & executeRpcBg run off main thread and marshal callback onto main looper
            val asyncRes = kotlinx.coroutines.runBlocking {
                NativeEngine.executeRpcAsync(h, "catalog.list_shells")
            }
            assertEquals(48, asyncRes.numInt("total_catalog_count"))

            val latch = CountDownLatch(1)
            var bgShellCount = 0
            NativeEngine.executeRpcBg(h, "catalog.list_shells") { res ->
                bgShellCount = res.numInt("total_catalog_count")
                latch.countDown()
            }
            val deadline = System.currentTimeMillis() + 5_000L
            while (latch.count > 0L && System.currentTimeMillis() < deadline) {
                org.robolectric.Shadows.shadowOf(android.os.Looper.getMainLooper()).idle()
                if (latch.count > 0L) Thread.sleep(15L)
            }
            org.robolectric.Shadows.shadowOf(android.os.Looper.getMainLooper()).idle()
            assertEquals(0L, latch.count)
            assertEquals(48, bgShellCount)

            // [P0-4]: verify_file fails honestly when file is missing
            val missingVerify = NativeEngine.executeRpcMap(
                h,
                "onboarding.update",
                mapOf("action" to "verify_file", "file_path" to File(dir, "nonexistent.gguf").absolutePath),
            )
            assertEquals(false, missingVerify.obj("verify_result")?.get("verified"))

            // [P0-4]: Real HTTP streaming download + SHA-256 verification
            val destGguf = File(dir, "gemma_streamed.gguf")
            val dlRes = NativeEngine.executeRpcMap(
                h,
                "onboarding.update",
                mapOf(
                    "action" to "start_download",
                    "download_url" to "http://127.0.0.1:${server.address.port}/gemma.gguf",
                    "dest_path" to destGguf.absolutePath,
                    "expected_sha256" to expectedSha,
                ),
            )
            assertEquals("VerifiedReady", dlRes.str("status"))
            assertTrue(destGguf.isFile && destGguf.length() == ggufPayload.size.toLong())

            // [P0-4]: Local generative reply never echoes raw prompt/system instructions
            val localTurn = NativeEngine.executeRpcMap(h, "talk_bar.send", mapOf("message" to "Hello companion!"))
            val reply = localTurn.str("reply")
            assertTrue(reply.isNotBlank())
            assertFalse(reply.contains("[Gemma-2-2B-Local]"))
            assertFalse(reply.contains("You are "))

            // [P1-11]: /vision without real image (even with trailing prompt text OR metadata-only screenshot!) sets honest_no_capture=true
            NativeEngine.executeRpcMap(h, "ui.multimodal", mapOf("action" to "screenshot", "width" to 1080, "height" to 2200))
            val vis = NativeEngine.executeRpcMap(h, "talk_bar.send", mapOf("message" to "/vision what is on screen?"))
            assertTrue(vis.bool("trigger_vision_capture"))
            assertTrue(vis.bool("honest_no_capture"))
        } finally {
            NativeEngine.destroy(h)
            server.stop(0)
        }
    }

    @Test
    fun testP1_8_P1_9_P1_12_P1_13_P1_14_P2_15_StoreMintCustomSpritesSensoryGuardLuffy24AndHttpMcp() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val mcpMethods = Collections.synchronizedList(ArrayList<String>())
        val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0)
        server.createContext("/mcp") { ex ->
            val rawReq = ex.requestBody.bufferedReader(Charsets.UTF_8).use { it.readText() }
            val parsed = JsonCodec.parseObject(rawReq) ?: emptyMap()
            val method = parsed.str("method")
            mcpMethods.add(method)
            val reply = when (method) {
                "initialize" -> linkedMapOf(
                    "jsonrpc" to "2.0",
                    "id" to (parsed["id"] ?: 1),
                    "result" to linkedMapOf("protocolVersion" to "2024-11-05", "capabilities" to emptyMap<String, Any>()),
                )
                "notifications/initialized" -> linkedMapOf("ok" to true)
                else -> linkedMapOf(
                    "jsonrpc" to "2.0",
                    "id" to (parsed["id"] ?: 2),
                    "result" to linkedMapOf(
                        "tasks" to listOf(linkedMapOf("id" to "android_mcp_1", "title" to "Android HTTP MCP Verified", "completed" to false)),
                    ),
                )
            }
            val bytes = JsonCodec.stringify(reply).toByteArray(Charsets.UTF_8)
            ex.responseHeaders.add("Content-Type", "application/json")
            ex.sendResponseHeaders(200, bytes.size.toLong())
            ex.responseBody.use { it.write(bytes) }
        }
        server.start()

        val dir = newTempDir("gns_r1_store_mcp_")
        val h = NativeEngine.ensureSharedHandle(dir, 1080, 2200, spawnDefaults = false)
        try {
            // [P1-12]: Canonical Store IDs match Rust store.rs + canonical slug collision guard ("Aria" -> "aria_2")
            val storeItems = NativeEngine.executeRpcMap(h, "catalog.list_store").arr("items").orEmpty()
            val storeIds = storeItems.mapNotNull { (it as? Map<*, *>)?.get("id")?.toString() }.toSet()
            assertTrue(storeIds.containsAll(listOf("zen_study_companion", "cinema_night_bundle", "wand_duel", "draco_24fps_bible")))

            val ariaCollision = NativeEngine.executeRpcMap(
                h,
                "catalog.create_shell",
                mapOf("name" to "Aria", "bio" to "Custom Aria", "behavior_pack_id" to "zen_focus", "spawn" to false),
            )
            assertEquals("aria_2", ariaCollision.str("shell_id"))

            // [P1-12] + [P1-13]: Mint new shell in Composable Store as Main Shell and decode real Bitmap via SpriteAssetRenderer
            val minted = NativeEngine.executeRpcMap(
                h,
                "catalog.create_shell",
                mapOf(
                    "name" to "Solstice Valkyrie",
                    "bio" to "Forged in Android Composable Store.",
                    "quote" to "Dawn breaks cleanly!",
                    "recipe_ids" to listOf("eat_popcorn"),
                    "generic_action_ids" to listOf("jump"),
                    "behavior_pack_id" to "zen_focus",
                    "spawn" to true,
                ),
            )
            assertTrue(minted.bool("success"))
            val mintedId = minted.str("shell_id")
            val compiledMap = minted.obj("compiled_sprites")
            assertNotNull("[P1-13] catalog.create_shell must export compiled_sprites", compiledMap)

            val cascMain = NativeEngine.executeRpcMap(h, "settings.get_cascade", mapOf("main_shell_id" to mintedId))
            assertEquals("Chill", cascMain.obj("resolved_preview")?.obj("main_shell")?.str("speech_cadence"))
            assertEquals("Zen", cascMain.obj("resolved_preview")?.obj("main_shell")?.str("physical_behavior"))

            val renderer = SpriteAssetRenderer(context)
            assertTrue(SpriteAssetRenderer.materializeCompiledSprites(context, mintedId, compiledMap))
            val bmp = renderer.loadPreviewBitmap(mintedId)
            assertNotNull("[P1-13] Custom minted shell must decode a real non-null Bitmap on Android", bmp)
            assertTrue((bmp?.width ?: 0) > 0 && (bmp?.height ?: 0) > 0)
            // Procedural vector rig preview bitmap also renders non-null for Settings Live Preview!
            assertNotNull(renderer.loadPreviewBitmap("cosmic_singularity"))

            // [P1-14]: CustomBehaviorRuleKt("luffy") matches "luffy_24fps" + swarm.spawn_straw_hats reuses existing luffy_24fps!
            val rule = CustomBehaviorRuleKt(
                id = "straw_hat_greet",
                name = "Straw Hat Greet",
                scope = "subset",
                subsetIds = listOf("luffy"),
                speakText = "Meat time!",
            )
            assertTrue("[P1-14] Rule targeting 'luffy' must match 'luffy_24fps'", rule.matchesShell("luffy_24fps"))
            assertTrue("[P1-14] Rule targeting 'luffy' must match 'luffy_gear5_24fps'", rule.matchesShell("luffy_gear5_24fps"))
            assertFalse(rule.matchesShell("zoro"))

            // Despawn minted shell so we start clean with luffy_24fps + zoro on stage
            val curComps = NativeEngine.executeRpcMap(h, "engine.get_snapshots").arr("companions").orEmpty()
            for (c in curComps) {
                val cid = ((c as? Map<*, *>)?.get("id") as? Number)?.toInt() ?: continue
                NativeEngine.executeRpcMap(h, "engine.despawn_companion", mapOf("companion_id" to cid))
            }
            NativeEngine.executeRpcMap(h, "engine.spawn_companion", mapOf("shell_id" to "luffy_24fps", "x" to 300.0, "y" to 1600.0))
            NativeEngine.executeRpcMap(h, "engine.spawn_companion", mapOf("shell_id" to "zoro", "x" to 340.0, "y" to 1600.0))
            val crewRes = NativeEngine.executeRpcMap(h, "swarm.spawn_straw_hats")
            assertEquals(10, crewRes.numInt("count"))
            val afterCrew = NativeEngine.executeRpcMap(h, "engine.get_snapshots").arr("companions").orEmpty()
            assertEquals(10, afterCrew.size)

            // [P1-8] + [P2-15]: Configure HTTP MCP upstream using `"server"` alias + verify persistence across restart
            NativeEngine.executeRpcMap(
                h,
                "mcp.configure_upstream",
                mapOf("server" to "tasks", "endpoint_url" to "http://127.0.0.1:${server.address.port}/mcp"),
            )

            // Destroy and recreate handle on same dir to prove custom BehaviorPack + MCP upstreams survive restart!
            NativeEngine.destroy(h)
            val hReloaded = NativeEngine.ensureSharedHandle(dir, 1080, 2200, spawnDefaults = false)
            val cascAfter = NativeEngine.executeRpcMap(hReloaded, "settings.get_cascade", mapOf("main_shell_id" to mintedId))
            assertEquals("Chill", cascAfter.obj("resolved_preview")?.obj("main_shell")?.str("speech_cadence"))
            assertEquals("Zen", cascAfter.obj("resolved_preview")?.obj("main_shell")?.str("physical_behavior"))

            val mcpRes = NativeEngine.executeRpcMap(
                hReloaded,
                "mcp.client_call",
                mapOf("mcp_method" to "tasks.list_tasks", "mcp_params" to emptyMap<String, Any>()),
            )
            assertEquals(listOf("initialize", "notifications/initialized", "tools/call"), mcpMethods.toList())
            val tasksArr = mcpRes.arr("tasks")
            assertNotNull("[P1-8] Top-level tasks array must be exposed", tasksArr)
            assertEquals("android_mcp_1", (tasksArr?.firstOrNull() as? Map<*, *>)?.get("id"))

            val draftRes = NativeEngine.executeRpcMap(
                hReloaded,
                "mcp.client_call",
                mapOf(
                    "mcp_method" to "email.draft_message",
                    "mcp_params" to mapOf("to" to "test@ghostnshell.local", "subject" to "Check", "body" to "Body check"),
                ),
            )
            assertTrue(draftRes.str("draft_id").isNotEmpty())

            // [P1-9]: Android 14+ MediaProjection single-use guard & stale clip cache cleanup
            val sensory = AndroidSensoryController(context) { hReloaded }
            assertFalse(sensory.canReuseMediaProjectionForSecondDisplay(34))
            assertFalse(sensory.canCaptureScreenVideoOnCurrentToken(34))

            val staleClip = File(context.cacheDir, "ghost_clip_stale_test.mp4")
            staleClip.writeBytes(ByteArray(256) { 0x42 })
            assertTrue(staleClip.exists())
            val pruned = sensory.pruneStaleClipCache(maxAgeMs = 0L)
            assertTrue("[P1-9] pruneStaleClipCache must delete leaked ghost_clip_*.mp4 files", pruned >= 1)
            assertFalse(staleClip.exists())

            sensory.localSandboxCapture = false
            assertEquals(false, sensory.captureScreenshot()["ok"])
            assertFalse(sensory.startLiveScreenShare())
            assertFalse(sensory.isLiveSharing)
            assertFalse(sensory.toggleClipCapture())
            assertFalse(sensory.isRecordingClip)
            assertFalse(sensory.isMicListening)
            assertTrue("[P1-9] captureScreenshot without active projection must flag requiresReconsent", sensory.requiresReconsent)
        } finally {
            val sh = NativeEngine.getSharedHandleOrNull()
            if (sh != 0L) NativeEngine.destroy(sh)
            server.stop(0)
        }
    }
}
