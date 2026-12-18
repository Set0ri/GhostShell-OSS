package com.ghostnshell

import com.ghostnshell.engine.AiBudgetManager
import com.ghostnshell.engine.CharacterStudioKt
import com.ghostnshell.engine.JsonCodec
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numDouble
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.numLong
import com.ghostnshell.engine.obj
import com.ghostnshell.engine.str
import com.ghostnshell.overlay.GhostOverlayService
import com.ghostnshell.sensory.AndroidSensoryController
import com.ghostnshell.ui.resolveCascadeUserDisplayName
import com.sun.net.httpserver.HttpServer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.io.File
import java.net.InetSocketAddress
import java.nio.file.Files
import java.security.MessageDigest
import java.util.Base64
import java.util.concurrent.atomic.AtomicReference

class GhostNShellStudioSensoryTest : EngineFixtureTest() {

    private fun newTempDir(prefix: String): File =
        Files.createTempDirectory(prefix).toFile().apply { deleteOnExit() }

    @Test
    fun daylightIsDefaultAndSavedDarkModeSurvivesRestart() {
        val dir = newTempDir("daylight_")
        val h = NativeEngine.create(720, 1600, dir, spawnDefaults = false)
        try {
            assertEquals("GoogleLight", NativeEngine.executeRpcMap(h, "engine.ping").str("theme"))
            NativeEngine.executeRpcMap(h, "theme.set", mapOf("theme" to "Obsidian"))
        } finally {
            NativeEngine.destroy(h)
        }
        val restored = NativeEngine.create(720, 1600, dir, spawnDefaults = false)
        try {
            assertEquals("Obsidian", NativeEngine.executeRpcMap(restored, "engine.ping").str("theme"))
        } finally {
            NativeEngine.destroy(restored)
        }
    }

    @Test
    fun testSettingsCascadeNonClobberingChatDisplayAndDiskPersistence() {
        val dir = newTempDir("gns_cascade_")
        val h1 = NativeEngine.create(1080, 2200, dir, spawnDefaults = true)
        try {
            // Set explicit Main Shell & Other Shell overrides
            NativeEngine.executeRpcMap(
                h1,
                "settings.update_cascade",
                mapOf("tier" to "main_shell", "chat_ai" to "Antigravity", "chat_display_mode" to "ShowChatMessage"),
            )
            NativeEngine.executeRpcMap(
                h1,
                "settings.update_cascade",
                mapOf("tier" to "other_shell", "companion_id" to "aria", "speech_cadence" to "Zen"),
            )

            // Updating System MUST NOT clobber explicit Main or Other Shell overrides
            NativeEngine.executeRpcMap(
                h1,
                "settings.update_cascade",
                mapOf("tier" to "system", "chat_ai" to "API", "speech_cadence" to "Active", "chat_display_mode" to "NotificationBadge"),
            )

            val snap = NativeEngine.executeRpcMap(h1, "settings.get_cascade", mapOf("main_shell_id" to "antigravity", "companion_id" to "aria"))
            val mainEff = snap.obj("resolved_preview")!!.obj("main_shell")!!
            val otherEff = snap.obj("resolved_preview")!!.obj("other_shell")!!
            assertEquals("Antigravity", mainEff.str("chat_ai"))
            assertEquals("Active", mainEff.str("speech_cadence")) // Default inherited System
            assertEquals("ShowChatMessage", mainEff.str("chat_display_mode"))
            assertEquals("API", otherEff.str("chat_ai")) // Default inherited System
            assertEquals("Zen", otherEff.str("speech_cadence")) // Explicit override preserved

            NativeEngine.executeRpcMap(h1, "theme.set", mapOf("theme" to "Sakura"))
            NativeEngine.executeRpcMap(h1, "checkpoint.save")
        } finally {
            NativeEngine.destroy(h1)
        }

        assertTrue(File(dir, "state_store.json").isFile)
        assertTrue(File(dir, "settings_cascade.json").isFile)
        assertTrue(File(dir, "checkpoint.wal").isFile)

        // Reload in a brand-new runtime instance and verify full persistence
        val h2 = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            val ping = NativeEngine.executeRpcMap(h2, "engine.ping")
            assertEquals("Sakura", ping.str("theme"))
            val snap2 = NativeEngine.executeRpcMap(h2, "settings.get_cascade", mapOf("main_shell_id" to "antigravity", "companion_id" to "aria"))
            assertEquals("Antigravity", snap2.obj("resolved_preview")!!.obj("main_shell")!!.str("chat_ai"))
            assertEquals("Zen", snap2.obj("resolved_preview")!!.obj("other_shell")!!.str("speech_cadence"))
        } finally {
            NativeEngine.destroy(h2)
        }
    }

    @Test
    fun testUiThreeCaseClickGrabFlingZeroCopyAndExponentialSnooze() {
        val expectedSnooze = listOf(5.0, 10.0, 20.0, 40.0, 80.0, 160.0, 300.0, 300.0)
        for ((k, exp) in expectedSnooze.withIndex()) {
            assertEquals(exp, GhostOverlayService.computeSnoozeDurationSeconds(k), 1e-6)
        }

        val dir = newTempDir("gns_ui_")
        val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = true)
        try {
            val snaps0 = NativeEngine.readSnapshotsZeroCopy(NativeEngine.getDirectBuffer(h))
            assertTrue(snaps0.isNotEmpty())
            val cid = snaps0.first().companionId

            // Case 1: < 5px click with no unread -> opens button tray
            NativeEngine.executeRpcMap(h, "ui.pointer_down", mapOf("companion_id" to cid, "x" to 0.0, "y" to 0.0))
            NativeEngine.executeRpcMap(h, "ui.pointer_move", mapOf("companion_id" to cid, "x" to 2.5, "y" to 1.5))
            val c1 = NativeEngine.executeRpcMap(h, "ui.pointer_up", mapOf("companion_id" to cid))
            assertTrue(c1.bool("button_tray_open"))
            assertFalse(c1.bool("chat_open"))

            // Case 2: Push unread message with NotificationBubble -> bubble visible, bubble_click opens L2 message modal FIRST (chat_open = false)
            val pushed = NativeEngine.executeRpcMap(h, "ui.push_message", mapOf("companion_id" to cid, "message" to "Hello from mobile!"))
            assertEquals(1, pushed.numInt("unread_count"))
            assertTrue(pushed.bool("bubble_visible"))

            // Closing UI without addressing unread increments k -> snooze backoff
            val closed = NativeEngine.executeRpcMap(h, "ui.companion_control", mapOf("companion_id" to cid, "command" to "close_ui"))
            assertEquals(1, closed.numInt("snooze_k"))
            assertFalse(closed.bool("bubble_visible"))

            val bubClick = NativeEngine.executeRpcMap(h, "ui.bubble_click", mapOf("companion_id" to cid))
            assertTrue(bubClick.bool("message_opened"))
            assertFalse(bubClick.bool("chat_opened"))
            assertTrue(bubClick.bool("message_modal_open"))
            assertFalse(bubClick.bool("chat_open"))
            assertEquals(0, bubClick.numInt("unread_count"))

            // Case 3: >= 5px drag + velocity fling
            NativeEngine.executeRpcMap(h, "ui.pointer_down", mapOf("companion_id" to cid, "x" to 0.0, "y" to 0.0))
            val dragMove = NativeEngine.executeRpcMap(h, "ui.pointer_move", mapOf("companion_id" to cid, "x" to 18.0, "y" to -12.0, "world_x" to 420.0, "world_y" to 900.0))
            assertTrue(dragMove.bool("is_dragging"))
            NativeEngine.executeRpcMap(h, "ui.pointer_up", mapOf("companion_id" to cid, "vx" to 340.0, "vy" to -280.0))

            val snaps1 = NativeEngine.readSnapshotsZeroCopy(NativeEngine.getDirectBuffer(h))
            val moved = snaps1.first { it.companionId == cid }
            assertEquals(340f, moved.vx, 1f)
            assertEquals(-280f, moved.vy, 1f)
        } finally {
            NativeEngine.destroy(h)
        }
    }

    @Test
    fun testGenUiSub02MsSlaPredownloadAndMcpBridge() {
        val dir = newTempDir("gns_genui_")
        val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = true)
        try {
            // JIT warmup
            repeat(16) {
                NativeEngine.executeRpcMap(h, "genui.query", mapOf("widget_id" to "widget_0042"))
            }
            val exact = NativeEngine.executeRpcMap(h, "genui.query", mapOf("widget_id" to "widget_0042"))
            assertNotNull(exact.obj("component"))
            assertTrue("Exact Wyhash lookup took ${exact.numDouble("elapsed_ms")}ms (must be < 0.2ms)", exact.numDouble("elapsed_ms") < 0.2)

            // Semantic 128-D Product Quantization fallback
            val pqVec = List(128) { idx -> kotlin.math.sin(idx * 0.05) }
            val pqRes = NativeEngine.executeRpcMap(h, "genui.query", mapOf("query_vector" to pqVec))
            assertNotNull(pqRes.obj("component"))

            val pre = NativeEngine.executeRpcMap(h, "genui.predownload", mapOf("widget_ids" to listOf("genui_widget_1", "genui_widget_2"), "tag" to "card"))
            assertTrue(pre.bool("success"))
            assertTrue(pre.numInt("total_predownloaded") >= 2)

            val tasks = NativeEngine.executeRpcMap(h, "mcp.client_call", mapOf("mcp_method" to "tasks.list_tasks"))
            assertTrue((tasks.arr("tasks")?.size ?: 0) >= 1)

            val tab = NativeEngine.executeRpcMap(h, "mcp.client_call", mapOf("mcp_method" to "browser.open_tab", "mcp_params" to mapOf("url" to "https://example.org")))
            assertEquals("https://example.org", tab.str("url"))

            val draft = NativeEngine.executeRpcMap(h, "mcp.client_call", mapOf("mcp_method" to "email.draft_message", "mcp_params" to mapOf("to" to "dev@example.org", "subject" to "Parity")))
            assertTrue(draft.str("draft_id").isNotEmpty())

            // Verify user grab (priority 3) preempts inbound MCP shell_takeover (priority 2)
            val cid = NativeEngine.readSnapshotsZeroCopy(NativeEngine.getDirectBuffer(h)).first().companionId
            NativeEngine.executeRpcMap(h, "ui.pointer_down", mapOf("companion_id" to cid, "x" to 0.0, "y" to 0.0))
            NativeEngine.executeRpcMap(h, "ui.pointer_move", mapOf("companion_id" to cid, "x" to 12.0, "y" to 0.0))
            val denied = NativeEngine.executeRpcMap(h, "shell_takeover", mapOf("companion_id" to cid, "agent_id" to "subagent_alpha", "action" to "Wave"))
            assertFalse("User grab must block agent shell_takeover", denied.bool("accepted"))
            NativeEngine.executeRpcMap(h, "ui.pointer_up", mapOf("companion_id" to cid))
            val granted = NativeEngine.executeRpcMap(h, "shell_takeover", mapOf("companion_id" to cid, "agent_id" to "subagent_alpha", "action" to "Wave"))
            assertTrue("Released shell must accept agent shell_takeover", granted.bool("accepted"))
        } finally {
            NativeEngine.destroy(h)
        }
    }

    @Test
    fun testStudioFourStepPngGifSlicingAndSensoryDHash64() {
        val dir = newTempDir("gns_studio_")
        val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            val initialCatalogSize = NativeEngine.getManagedRuntime(h)!!.catalog.size
            val stripPng = CharacterStudioKt.encodeRgbaPng(192, 64, 1)
            val b64Png = Base64.getEncoder().encodeToString(stripPng)
            val resPng = NativeEngine.executeRpcMap(
                h,
                "lab.studio.compile",
                mapOf(
                    "name" to "Aurora Fox",
                    "description" to "Sliced strip test",
                    "pipeline" to "STRIP_1XN",
                    "reference_images" to listOf(mapOf("filename" to "fox_strip.png", "bytes_base64" to b64Png)),
                    "spawn" to true,
                ),
            )
            assertTrue(resPng.bool("success"))
            assertEquals("aurora_fox_shimeji", resPng.str("shell_id"))
            assertEquals(3, resPng.numInt("frames_sliced"))
            val outDirPng = File(File(dir, "studio_shells"), "aurora_fox_shimeji")
            val frame0 = File(outDirPng, "frame_000.png")
            assertTrue(frame0.isFile)
            val sig = frame0.readBytes().take(4)
            assertEquals(listOf(0x89.toByte(), 0x50.toByte(), 0x4E.toByte(), 0x47.toByte()), sig)

            // Synthetic GIF89a with 3 image descriptors (0x2C)
            val gifBytes = ByteArrayOutputStream().apply {
                write("GIF89a".toByteArray(Charsets.US_ASCII))
                write(byteArrayOf(64, 0, 64, 0, 0, 0, 0))
                write(byteArrayOf(0x2C, 0x00, 0x2C, 0x00, 0x2C, 0x3B))
            }.toByteArray()
            val resGif = NativeEngine.executeRpcMap(
                h,
                "lab.studio.compile",
                mapOf(
                    "name" to "Cyber Moth",
                    "pipeline" to "GIF_FRAMES",
                    "reference_images" to listOf(mapOf("filename" to "moth.gif", "bytes_base64" to Base64.getEncoder().encodeToString(gifBytes))),
                ),
            )
            assertEquals(3, resGif.numInt("frames_sliced"))
            assertEquals(initialCatalogSize + 2, resGif.numInt("catalog_count"))
        } finally {
            NativeEngine.destroy(h)
        }

        // Verify 64-bit perceptual dHash math
        val gradAsc = IntArray(72) { idx -> (idx % 9) * 25 }
        val gradDesc = IntArray(72) { idx -> (8 - (idx % 9)) * 25 }
        val hashA = AndroidSensoryController.computeDHash64FromLuminance(gradAsc)
        val hashA2 = AndroidSensoryController.computeDHash64FromLuminance(gradAsc.clone())
        val hashB = AndroidSensoryController.computeDHash64FromLuminance(gradDesc)
        assertEquals(0, AndroidSensoryController.hammingDistance64(hashA, hashA2))
        assertEquals(64, AndroidSensoryController.hammingDistance64(hashA, hashB))
    }

    @Test
    fun testOnboardingVerifyFileAndGemmaRequiredBytesParity() {
        assertEquals(1_503_238_553L, AiBudgetManager.GEMMA_REQUIRED_BYTES)
        val dir = newTempDir("gns_verify_")
        val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = false)
        try {
            val init = NativeEngine.executeRpcMap(h, "onboarding.get_state")
            assertEquals(1_503_238_553L, init.numLong("required_bytes"))

            val weightsFile = File(dir, "local_gemma_q4.gguf")
            val bytes = "GGUF_ANDROID_PARITY_WEIGHTS_D2".toByteArray(Charsets.UTF_8)
            weightsFile.writeBytes(bytes)
            val sha = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }

            val okRes = NativeEngine.executeRpcMap(
                h,
                "onboarding.update",
                mapOf("action" to "verify_file", "file_path" to weightsFile.absolutePath, "expected_sha256" to sha),
            )
            val vrOk = okRes.obj("verify_result")!!
            assertTrue(vrOk.bool("verified"))
            assertEquals(sha, vrOk.str("sha256"))
            assertEquals("VerifiedReady", okRes.str("status"))
            assertEquals(weightsFile.absolutePath, okRes.str("weights_path"))

            val badRes = NativeEngine.executeRpcMap(
                h,
                "onboarding.update",
                mapOf("action" to "verify_file", "file_path" to weightsFile.absolutePath, "expected_sha256" to "f".repeat(64)),
            )
            assertFalse(badRes.obj("verify_result")!!.bool("verified"))
            assertEquals("ChecksumMismatch", badRes.str("status"))
            assertNull("Checksum mismatch must clear weights_path", badRes["weights_path"])

            val dirRes = NativeEngine.executeRpcMap(h, "onboarding.update", mapOf("action" to "verify_file", "file_path" to dir.absolutePath))
            assertFalse("Directory path must fail verify_file", dirRes.obj("verify_result")!!.bool("verified"))
            assertEquals("Error", dirRes.str("status"))
        } finally {
            NativeEngine.destroy(h)
        }
    }

    @Test
    fun testLocalHttpServerDynamicPricingMultimodalVisionSettlementRefundAndUserMacro() {
        val lastGeminiBody = AtomicReference("")
        val lastOpenRouterBody = AtomicReference("")
        val lastClaudeBody = AtomicReference("")
        val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0)
        server.createContext("/v1/models") { ex ->
            val resp = """{"data":[{"id":"dyn/test-v1","pricing":{"prompt":"0.00001","completion":"0.00002"}}]}"""
            val bytes = resp.toByteArray(Charsets.UTF_8)
            ex.responseHeaders.add("Content-Type", "application/json")
            ex.sendResponseHeaders(200, bytes.size.toLong())
            ex.responseBody.use { it.write(bytes) }
        }
        server.createContext("/v1beta") { ex ->
            lastGeminiBody.set(ex.requestBody.readBytes().toString(Charsets.UTF_8))
            val resp = """{"candidates":[{"content":{"parts":[{"thought":true,"text":"internal"},{"text":"Gemini saw pixel"}]}}],"usageMetadata":{"promptTokenCount":1000,"candidatesTokenCount":500}}"""
            val bytes = resp.toByteArray(Charsets.UTF_8)
            ex.responseHeaders.add("Content-Type", "application/json")
            ex.sendResponseHeaders(200, bytes.size.toLong())
            ex.responseBody.use { it.write(bytes) }
        }
        server.createContext("/v1/chat") { ex ->
            lastOpenRouterBody.set(ex.requestBody.readBytes().toString(Charsets.UTF_8))
            val resp = """{"choices":[{"message":{"content":"Greetings {{user}} / {{user_name}}"}}],"usage":{"prompt_tokens":2000,"completion_tokens":1000}}"""
            val bytes = resp.toByteArray(Charsets.UTF_8)
            ex.responseHeaders.add("Content-Type", "application/json")
            ex.sendResponseHeaders(200, bytes.size.toLong())
            ex.responseBody.use { it.write(bytes) }
        }
        server.createContext("/v1/messages") { ex ->
            lastClaudeBody.set(ex.requestBody.readBytes().toString(Charsets.UTF_8))
            val resp = """{"content":[{"type":"thinking","thinking":"step1"},{"type":"text","text":"Claude real reply"}],"usage":{"input_tokens":500,"output_tokens":250}}"""
            val bytes = resp.toByteArray(Charsets.UTF_8)
            ex.responseHeaders.add("Content-Type", "application/json")
            ex.sendResponseHeaders(200, bytes.size.toLong())
            ex.responseBody.use { it.write(bytes) }
        }
        server.createContext("/fail500") { ex ->
            ex.requestBody.readBytes()
            val bytes = """{"error":"upstream"}""".toByteArray(Charsets.UTF_8)
            ex.sendResponseHeaders(500, bytes.size.toLong())
            ex.responseBody.use { it.write(bytes) }
        }
        server.start()
        val base = "http://127.0.0.1:${server.address.port}"
        val dir = newTempDir("gns_http_")
        val h = NativeEngine.create(1080, 2200, dir, spawnDefaults = true)
        try {
            val orKeyRes = NativeEngine.executeRpcMap(h, "ai.set_key", mapOf("provider" to "OpenRouter", "key" to "sk-test-or", "endpoint_override" to "$base/v1/models"))
            NativeEngine.executeRpcMap(h, "ai.set_key", mapOf("provider" to "Gemini", "key" to "sk-test-gem", "endpoint_override" to "$base/v1/models"))
            NativeEngine.executeRpcMap(h, "ai.set_key", mapOf("provider" to "Claude", "key" to "sk-test-cl", "endpoint_override" to "$base/v1/models"))
            val dynModelEntry = orKeyRes.arr("models")!!.first() as Map<*, *>
            assertEquals(10.0, (dynModelEntry["input_per_1m_usd"] as Number).toDouble(), 1e-6)
            assertEquals(20.0, (dynModelEntry["output_per_1m_usd"] as Number).toDouble(), 1e-6)
            assertEquals(0.03, NativeEngine.getManagedRuntime(h)!!.aiBudget.calculateTokenCostUsd("dyn/test-v1", 1_000L, 1_000L), 1e-6)

            // HTTP 500 error with endpoint_override must refund reservation to 0.0
            val errRes = NativeEngine.executeRpcMap(h, "budget.execute_query", mapOf("provider" to "OpenRouter", "model" to "dyn/test-v1", "prompt" to "fail", "endpoint_override" to "$base/fail500"))
            assertFalse(errRes.bool("used_paid_api"))
            assertEquals(0.0, errRes.numDouble("settled_usd"), 1e-9)
            assertEquals(0.0, errRes.numDouble("current_spend_usd"), 1e-9)
            val hubAfterErr = NativeEngine.executeRpcMap(h, "ai.get_hub_state")
            assertEquals(0.0, hubAfterErr.obj("budget")!!.numDouble("reserved_usd"), 1e-9)

            // Screenshot with wrapped base64 -> Gemini inlineData + thought skip + actual token settlement
            NativeEngine.executeRpcMap(h, "ui.multimodal", mapOf("action" to "screenshot", "width" to 8, "height" to 8, "base64_jpeg" to "iVBORw0K\r\nGgoAAA=="))
            val gemRes = NativeEngine.executeRpcMap(h, "budget.execute_query", mapOf("provider" to "Gemini", "model" to "dyn/test-v1", "prompt" to "look", "endpoint_override" to "$base/v1beta/models/dyn:generateContent"))
            assertEquals("Gemini saw pixel", gemRes.str("reply"))
            assertTrue(lastGeminiBody.get().contains("\"inlineData\"") && lastGeminiBody.get().contains("iVBORw0KGgoAAA=="))
            assertEquals(1000L, gemRes.numLong("actual_input_tokens"))
            assertEquals(500L, gemRes.numLong("actual_output_tokens"))
            assertEquals(0.02, gemRes.numDouble("settled_usd"), 1e-6)

            // Non-image attachment preserves screenshots list while preventing stale screenshot leak into Claude
            val mmAfterTxt = NativeEngine.executeRpcMap(h, "ui.multimodal", mapOf("action" to "attach_file", "filename" to "notes.txt", "mime_type" to "text/plain", "byte_size" to 12, "preview_base64" to "aGVsbG8="))
            assertEquals(1, mmAfterTxt.numInt("screenshots_count"))
            val clRes = NativeEngine.executeRpcMap(h, "budget.execute_query", mapOf("provider" to "Claude", "model" to "dyn/test-v1", "prompt" to "read", "endpoint_override" to "$base/v1/messages"))
            assertEquals("Claude real reply", clRes.str("reply"))
            assertFalse("Stale screenshot must not leak after text attachment", lastClaudeBody.get().contains("iVBORw0KGgoAAA=="))

            // Image attachment + Claude image source + OpenRouter talk_bar.send in API mode + user macro
            NativeEngine.executeRpcMap(h, "ui.multimodal", mapOf("action" to "attach_file", "filename" to "pic.jpg", "mime_type" to "image/jpeg", "byte_size" to 9, "preview_base64" to "/9j/4AAQ\nSkZJ"))
            val clImg = NativeEngine.executeRpcMap(h, "budget.execute_query", mapOf("provider" to "Claude", "model" to "dyn/test-v1", "prompt" to "see", "endpoint_override" to "$base/v1/messages"))
            assertEquals("Claude real reply", clImg.str("reply"))
            assertTrue(lastClaudeBody.get().contains("\"media_type\":\"image/jpeg\"") && lastClaudeBody.get().contains("/9j/4AAQSkZJ"))

            NativeEngine.executeRpcMap(h, "settings.update_cascade", mapOf("tier" to "main_shell", "user_display_name" to "Major Kusanagi", "chat_ai" to "API"))
            val tb1 = NativeEngine.executeRpcMap(h, "talk_bar.send", com.ghostnshell.sensory.chatParams("Check in", "/9j/4AAQSkZJ") + mapOf("provider" to "OpenRouter", "model" to "dyn/test-v1", "endpoint_override" to "$base/v1/chat"))
            assertEquals("Greetings Major Kusanagi / Major Kusanagi", tb1.str("reply"))
            assertTrue(lastOpenRouterBody.get().contains("data:image/jpeg;base64,/9j/4AAQSkZJ"))
            assertTrue(lastOpenRouterBody.get().contains("Major Kusanagi"))
            val tb2 = NativeEngine.executeRpcMap(h, "talk_bar.send", mapOf("message" to "Ping", "user_name" to "Batou", "provider" to "OpenRouter", "model" to "dyn/test-v1", "endpoint_override" to "$base/v1/chat"))
            assertEquals("Greetings Batou / Batou", tb2.str("reply"))
            assertFalse("Attachments belong to one turn", lastOpenRouterBody.get().contains("data:image"))

            // When actual provider usage exceeds remaining cap, commitSpend clamps to hard_cap_usd
            NativeEngine.executeRpcMap(h, "budget.set_hard_cap", mapOf("hard_cap_usd" to 0.145))
            val capRes = NativeEngine.executeRpcMap(h, "budget.execute_query", mapOf("provider" to "OpenRouter", "model" to "dyn/test-v1", "prompt" to "hi", "endpoint_override" to "$base/v1/chat"))
            assertTrue(capRes.bool("used_paid_api"))
            assertEquals(0.145, capRes.numDouble("current_spend_usd"), 1e-6)
        } finally {
            NativeEngine.destroy(h)
            server.stop(0)
        }
    }

    @Test
    fun testKeylessApiFallbackThoughtGuardContentBlocksAnd600kBase64() {
        val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0)
        val lastBody = AtomicReference("")
        server.createContext("/thought_only") { ex ->
            ex.requestBody.readBytes()
            val body = """{"candidates":[{"content":{"parts":[{"thought":true,"text":"SECRET_CHAIN_OF_THOUGHT"}]}}],"usageMetadata":{"promptTokenCount":50,"totalTokenCount":50}}""".toByteArray(Charsets.UTF_8)
            ex.responseHeaders.add("Content-Type", "application/json")
            ex.sendResponseHeaders(200, body.size.toLong())
            ex.responseBody.use { it.write(body) }
        }
        server.createContext("/blocks") { ex ->
            lastBody.set(String(ex.requestBody.readBytes(), Charsets.UTF_8))
            val body = """{"choices":[{"message":{"content":[{"type":"text","text":"Block "},{"type":"output_text","text":"reply OK"}]}}],"usage":{"prompt_tokens":120,"completion_tokens":40}}""".toByteArray(Charsets.UTF_8)
            ex.responseHeaders.add("Content-Type", "application/json")
            ex.sendResponseHeaders(200, body.size.toLong())
            ex.responseBody.use { it.write(body) }
        }
        server.start()
        val base = "http://127.0.0.1:${server.address.port}"
        val h = NativeEngine.create(1080, 2200, newTempDir("gns_audit_fix_"), spawnDefaults = true)
        try {
            // 1. Keyless talk_bar.send in API mode must fall back locally WITHOUT charging paid USD budget
            NativeEngine.executeRpcMap(h, "settings.update_cascade", mapOf("tier" to "main_shell", "chat_ai" to "API"))
            val keylessTurn = NativeEngine.executeRpcMap(h, "talk_bar.send", mapOf("message" to "Hello keyless"))
            assertFalse("Keyless API chat must not report used_paid_api=true", keylessTurn.bool("used_paid_api"))
            val hub0 = NativeEngine.executeRpcMap(h, "ai.get_hub_state")
            assertEquals("Keyless API chat must not charge current_spend_usd", 0.0, hub0.obj("budget")!!.numDouble("current_spend_usd"), 1e-9)

            // 2. Gemini thought-only response must NOT leak chain-of-thought and must refund reservation
            NativeEngine.executeRpcMap(h, "ai.set_key", mapOf("provider" to "Gemini", "key" to "opaque-live-credential-fixture-9f8e7d6c5b4a3210"))
            NativeEngine.executeRpcMap(h, "ai.set_key", mapOf("provider" to "OpenRouter", "key" to "opaque-live-credential-fixture-9f8e7d6c5b4a3210"))
            val thoughtRes = NativeEngine.executeRpcMap(h, "budget.execute_query", mapOf("provider" to "Gemini", "model" to "gemini-2.5-flash", "prompt" to "think", "endpoint_override" to "$base/thought_only"))
            assertFalse("Thought-only response without answer text must refund reservation", thoughtRes.bool("used_paid_api"))
            assertFalse("Must never leak internal Gemini thought block", thoughtRes.str("reply").contains("SECRET_CHAIN_OF_THOUGHT"))
            assertEquals(0.0, thoughtRes.numDouble("settled_usd"), 1e-9)

            // 3. Data-URI automatic MIME inference (even when mime_type is application/octet-stream) + OpenRouter content blocks
            NativeEngine.executeRpcMap(h, "ui.multimodal", mapOf("action" to "attach_file", "filename" to "diagram.bin", "mime_type" to "application/octet-stream", "byte_size" to 12, "preview_base64" to "data:image/webp;base64,UklGRh4AAABXRUJQ"))
            val blockRes = NativeEngine.executeRpcMap(h, "budget.execute_query", mapOf("provider" to "OpenRouter", "model" to "openai/gpt-4o-mini", "prompt" to "blocks", "endpoint_override" to "$base/blocks"))
            assertTrue(blockRes.bool("used_paid_api"))
            assertEquals("Block reply OK", blockRes.str("reply"))
            assertTrue("Data URI with octet-stream must infer image/webp", lastBody.get().contains("data:image/webp;base64,UklGRh4AAABXRUJQ"))

            // 4. 450 KB binary attachment (600,000 base64 chars > old 524,288 truncation cap) preserved intact
            val raw450k = ByteArray(450_000) { ((it * 31 + 7) and 0xFF).toByte() }
            val b64_600k = Base64.getEncoder().encodeToString(raw450k)
            assertEquals(600_000, b64_600k.length)
            NativeEngine.executeRpcMap(h, "ui.multimodal", mapOf("action" to "attach_file", "filename" to "hd_capture.png", "mime_type" to "image/png", "byte_size" to raw450k.size, "preview_base64" to b64_600k))
            val stored600k = NativeEngine.getManagedRuntime(h)!!.multimodal.attachments.last().str("preview_base64")
            assertEquals("600,000-char base64 payload must not be truncated at 524,288 chars", 600_000, stored600k.length)
            assertEquals(b64_600k, stored600k)

            // 5. Rust JNI top-level user_display_name resolution vs system fallback
            assertEquals("Togusa", resolveCascadeUserDisplayName(mapOf("user_display_name" to "  Togusa  ", "system" to mapOf("default_chat_ai" to "Generative"))))
            assertEquals("Aramaki", resolveCascadeUserDisplayName(mapOf("system" to mapOf("user_display_name" to "Aramaki"))))
            assertEquals("Explorer", resolveCascadeUserDisplayName(mapOf("user_display_name" to "   ", "system" to emptyMap<String, Any?>())))
        } finally {
            NativeEngine.destroy(h)
            server.stop(0)
        }
    }

    @Test
    fun testFeatureEligibilityGovernorScreenHeuristicsAndHD2DThemes() {
        val allFeats = com.ghostnshell.sensory.OptionalFeature.entries.toSet()

        // 1. Healthy 6 GB Balanced @ 60 FPS -> all 5 features eligible
        val normalReport = com.ghostnshell.sensory.FeatureEligibilityGovernor.evaluate(
            com.ghostnshell.sensory.DeviceTelemetryProbe(
                batteryPercent = 82,
                isCharging = false,
                isPowerSaveMode = false,
                totalRamMb = 6144L,
                jvmHeapRatio = 0.28f,
                performanceMode = "Balanced",
                targetFps = 60,
            ),
            allFeats,
            companionCount = 2,
        )
        assertEquals(5, normalReport.gates.count { it.eligible && it.active })

        // 2. Eco mode or low unplugged battery (< 15%) -> pauses CONTINUOUS_VISION & CONTINUOUS_VOICE while keeping STREAMING_SPEECH
        val ecoReport = com.ghostnshell.sensory.FeatureEligibilityGovernor.evaluate(
            com.ghostnshell.sensory.DeviceTelemetryProbe(
                batteryPercent = 11,
                isCharging = false,
                totalRamMb = 6144L,
                performanceMode = "Eco",
                targetFps = 30,
            ),
            allFeats,
            companionCount = 1,
        )
        assertFalse(ecoReport.gates.first { it.feature == com.ghostnshell.sensory.OptionalFeature.CONTINUOUS_VISION }.eligible)
        assertFalse(ecoReport.gates.first { it.feature == com.ghostnshell.sensory.OptionalFeature.CONTINUOUS_VOICE }.eligible)
        assertTrue(ecoReport.gates.first { it.feature == com.ghostnshell.sensory.OptionalFeature.STREAMING_SPEECH }.eligible)

        // 3. Severe JVM heap (> 85%) pauses heavy features cleanly
        val heapReport = com.ghostnshell.sensory.FeatureEligibilityGovernor.evaluate(
            com.ghostnshell.sensory.DeviceTelemetryProbe(jvmHeapRatio = 0.91f, totalRamMb = 6144L),
            allFeats,
        )
        assertFalse(heapReport.gates.first { it.feature == com.ghostnshell.sensory.OptionalFeature.LOCAL_OCR_ANALYSIS }.eligible)

        // 4. LocalScreenHeuristicAnalyzer domain classification
        val darkGrid = IntArray(400) { 0xFF181A1F.toInt() }
        val docGrid = IntArray(400) { 0xFFF8FAFC.toInt() }
        val vibrantGrid = IntArray(400) { 0xFFFF2288.toInt() }
        assertTrue(com.ghostnshell.sensory.LocalScreenHeuristicAnalyzer.analyzeArgbGrid(darkGrid, 20, 20).domain.contains("Coding"))
        assertTrue(com.ghostnshell.sensory.LocalScreenHeuristicAnalyzer.analyzeArgbGrid(docGrid, 20, 20).domain.contains("Document"))
        assertTrue(com.ghostnshell.sensory.LocalScreenHeuristicAnalyzer.analyzeArgbGrid(vibrantGrid, 20, 20).domain.contains("Vibrant"))

        // 5. 13 HD2D Stage Presets & GoogleLight Theme
        assertEquals(13, com.ghostnshell.ui.HD2DStageCatalog.PRESETS.size)
        assertTrue(com.ghostnshell.ui.GhostThemeSpec.byName("GoogleLight").isLight)
        assertTrue(com.ghostnshell.ui.GhostThemeSpec.byName("Light").isLight)
    }
}

