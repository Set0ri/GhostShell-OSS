package com.ghostnshell.engine

import kotlin.math.min
import kotlin.math.roundToInt

class McpClientBridgeKt {
    val tasks: MutableList<MutableMap<String, Any?>> = mutableListOf(
        linkedMapOf("task_id" to "task_1", "title" to "Review GhostNShell 2.0 parity", "status" to "needsAction"),
    )
    val emailThreads: MutableList<MutableMap<String, Any?>> = mutableListOf(
        linkedMapOf("id" to "msg_001", "from" to "team@example.com", "subject" to "GhostNShell 2.0 Release", "snippet" to "Milestone verification ready.", "messages_count" to 3),
        linkedMapOf("id" to "msg_002", "from" to "antigravity@gemini.corp", "subject" to "Antigravity Bridge Sync", "snippet" to "MCP tools handshake established.", "messages_count" to 1),
    )
    var currentUrl: String = "about:blank"
    val clickedSelectors: MutableList<String> = mutableListOf()
    val upstreams: MutableMap<String, Map<String, Any?>> = LinkedHashMap()

    fun configureUpstream(
        namespace: String,
        urlOrCommand: String,
        transport: String = "http",
        headers: Map<String, String> = emptyMap(),
    ): Map<String, Any?> {
        val ns = namespace.trim().lowercase().ifEmpty { "*" }
        val cleanUrl = urlOrCommand.trim()
        if (cleanUrl.isEmpty()) {
            upstreams.remove(ns)
            return linkedMapOf("configured" to false, "removed" to true, "namespace" to ns, "upstreams" to LinkedHashMap(upstreams))
        }
        val entry = linkedMapOf<String, Any?>(
            "namespace" to ns,
            "transport" to transport.trim().lowercase().ifEmpty { "http" },
            "url" to cleanUrl,
            "headers" to LinkedHashMap(headers),
        )
        upstreams[ns] = entry
        return linkedMapOf("configured" to true, "namespace" to ns, "upstream" to entry, "upstreams" to LinkedHashMap(upstreams))
    }

    fun listUpstreams(): Map<String, Any?> = linkedMapOf(
        "upstreams" to LinkedHashMap(upstreams),
        "count" to upstreams.size,
    )

    private fun executeHttpUpstream(url: String, headers: Map<String, String>, method: String, params: Map<String, Any?>): Map<String, Any?>? {
        if (!url.startsWith("http://", true) && !url.startsWith("https://", true)) return null
        val initReq = linkedMapOf<String, Any?>(
            "jsonrpc" to "2.0",
            "id" to 1,
            "method" to "initialize",
            "params" to linkedMapOf(
                "protocolVersion" to "2024-11-05",
                "capabilities" to emptyMap<String, Any?>(),
                "clientInfo" to linkedMapOf("name" to "ghostnshell-android", "version" to "2.0.0"),
            ),
        )
        AiProviderHttpHelper.httpJson("POST", url, headers, initReq, 4000)
        val notifyReq = linkedMapOf<String, Any?>("jsonrpc" to "2.0", "method" to "notifications/initialized")
        AiProviderHttpHelper.httpJson("POST", url, headers, notifyReq, 2500)

        val callReq = linkedMapOf<String, Any?>(
            "jsonrpc" to "2.0",
            "id" to 2,
            "method" to "tools/call",
            "params" to linkedMapOf(
                "name" to method,
                "arguments" to params,
            ),
        )
        val resp = AiProviderHttpHelper.httpJson("POST", url, headers, callReq, 6000) ?: return null
        if (resp["error"] != null) return resp
        val rawRes = resp.obj("result") ?: return resp
        val contentBlocks = rawRes.arr("content")
        val parsedContentObj = (contentBlocks?.firstOrNull() as? Map<*, *>)?.get("text")?.toString()?.let { txt ->
            runCatching { JsonCodec.parseObject(txt) }.getOrNull()
        }
        val effectivePayload = parsedContentObj?.takeIf { it.isNotEmpty() } ?: rawRes
        return LinkedHashMap<String, Any?>().apply {
            put("jsonrpc", "2.0")
            put("id", resp["id"] ?: 2)
            put("upstream_transport", "http")
            effectivePayload.forEach { (k, v) -> if (k != "jsonrpc" && k != "id" && k != "result") put(k, v) }
            put("result", effectivePayload)
        }
    }

    fun execute(method: String, params: Map<String, Any?>): Map<String, Any?> {
        val ns = method.substringBefore('.', "").lowercase()
        val upstreamCfg = upstreams[ns] ?: upstreams["*"]
        if (upstreamCfg != null) {
            val uUrl = upstreamCfg.str("url")
            @Suppress("UNCHECKED_CAST")
            val uHeaders = (upstreamCfg["headers"] as? Map<String, String>).orEmpty()
            executeHttpUpstream(uUrl, uHeaders, method, params)?.let { return it }
        }
        return when (method) {
            "tasks.create_task", "create_task" -> {
                val title = params.str("title").trim()
                if (title.isEmpty()) return errorObj(-32602, "title required")
                val rec = linkedMapOf<String, Any?>(
                    "task_id" to "task_${tasks.size + 1}",
                    "title" to title,
                    "status" to "needsAction",
                    "notes" to params.optStr("notes"),
                )
                tasks.add(rec)
                linkedMapOf("jsonrpc" to "2.0", "id" to 1, "task_id" to rec["task_id"], "title" to title, "result" to rec)
            }
            "tasks.list_tasks", "list_tasks" -> {
                val list = tasks.toList()
                linkedMapOf("jsonrpc" to "2.0", "id" to 1, "tasks" to list, "result" to linkedMapOf("tasks" to list))
            }
            "tasks.update_task", "update_task" -> {
                val tid = params.str("task_id")
                val found = tasks.firstOrNull { it["task_id"] == tid }
                    ?: return errorObj(-32004, "Task not found: $tid")
                params.optStr("status")?.let { found["status"] = it }
                params.optStr("title")?.let { found["title"] = it }
                linkedMapOf("jsonrpc" to "2.0", "id" to 1, "task" to found, "result" to found)
            }
            "browser.navigate", "browser.open_url", "browser.open_tab", "open_url", "open_tab" -> {
                val url = params.str("url").trim()
                if (url.isEmpty()) return errorObj(-32602, "url required")
                currentUrl = url
                linkedMapOf("jsonrpc" to "2.0", "id" to 1, "status" to 200, "url" to currentUrl, "result" to linkedMapOf("status" to 200, "url" to currentUrl))
            }
            "browser.click_element", "click_element" -> {
                val sel = params.str("selector").trim()
                if (sel.isEmpty()) return errorObj(-32602, "selector required")
                clickedSelectors.add(sel)
                linkedMapOf("jsonrpc" to "2.0", "id" to 1, "status" to "clicked", "selector" to sel, "result" to linkedMapOf("status" to "clicked", "selector" to sel))
            }
            "browser.scrape_text", "scrape_text" ->
                linkedMapOf("jsonrpc" to "2.0", "id" to 1, "url" to currentUrl, "result" to linkedMapOf("url" to currentUrl, "content" to "<html><body>Page: $currentUrl</body></html>"))
            "browser.screenshot", "browser.capture_screenshot", "capture_screenshot" ->
                linkedMapOf("jsonrpc" to "2.0", "id" to 1, "format" to "png", "result" to linkedMapOf("format" to "png", "data" to "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="))
            "email.send_email", "email.draft_message", "send_email", "draft_message" -> {
                val to = params.str("to").trim()
                val subject = params.str("subject").trim()
                val body = params.str("body").trim()
                if (to.isEmpty() || subject.isEmpty()) return errorObj(-32602, "to and subject required")
                val id = "msg_%03d".format(emailThreads.size + 1)
                emailThreads.add(linkedMapOf("id" to id, "from" to "user@ghostnshell.local", "subject" to subject, "snippet" to body.take(48), "messages_count" to 1))
                linkedMapOf("jsonrpc" to "2.0", "id" to 1, "status" to "sent", "id" to id, "draft_id" to id, "result" to linkedMapOf("status" to "sent", "id" to id, "draft_id" to id))
            }
            "email.list_threads", "list_threads" -> {
                val list = emailThreads.toList()
                linkedMapOf("jsonrpc" to "2.0", "id" to 1, "messages" to list, "result" to linkedMapOf("messages" to list))
            }
            "email.get_thread", "get_thread" -> {
                val tid = params.str("id")
                val th = emailThreads.firstOrNull { it["id"] == tid } ?: return errorObj(-32004, "Thread not found: $tid")
                linkedMapOf("jsonrpc" to "2.0", "id" to 1, "thread" to th, "result" to th)
            }
            else -> errorObj(-32601, "Method not found: $method")
        }
    }

    private fun errorObj(code: Int, msg: String): Map<String, Any?> =
        linkedMapOf("jsonrpc" to "2.0", "id" to 1, "error" to linkedMapOf("code" to code, "message" to msg))
}

class TelemetryLabKt {
    var boundingBoxesEnabled: Boolean = false
    private val errorRing = ArrayDeque<Map<String, Any?>>(64)

    init {
        logError("telemetry-hud", 0, "Zero-copy snapshot buffer & AndroidHostRuntime online", "Info")
    }

    @Synchronized
    fun logError(subsystem: String, code: Int, message: String, severity: String) {
        if (errorRing.size >= 64) errorRing.removeFirst()
        errorRing.addLast(
            linkedMapOf(
                "subsystem" to subsystem,
                "code" to code,
                "message" to message,
                "severity" to severity,
                "timestamp_ms" to System.currentTimeMillis(),
            ),
        )
    }

    @Synchronized
    fun recentErrors(limit: Int = 25): List<Map<String, Any?>> =
        errorRing.takeLast(limit).reversed()

    fun getSnapshot(companionCount: Int, perf: PerformanceModeState): Map<String, Any?> {
        val rt = Runtime.getRuntime()
        val usedMb = ((rt.totalMemory() - rt.freeMemory()).toDouble() / (1024.0 * 1024.0)).coerceAtLeast(1.0)
        val estCpu = min(100.0, 1.4 + companionCount * 0.42 + (perf.physicsHz() / 120.0) * 0.8)
        val estGpu = min(100.0, companionCount * 0.45 + if (perf.isLightingActive()) 1.2 else 0.2)
        val estVramMb = 18.0 + companionCount * 2.4 + if (perf.isLightingActive()) 6.0 else 0.0
        val tickMs = ((0.18 + companionCount * 0.015).coerceAtMost(perf.maxTickBudgetMs().toDouble()) * 100.0).roundToInt() / 100.0
        val cpuRounded = (estCpu * 100.0).roundToInt() / 100.0
        val gpuRounded = (estGpu * 100.0).roundToInt() / 100.0
        val ramRounded = (usedMb * 10.0).roundToInt() / 10.0
        val vramRounded = (estVramMb * 10.0).roundToInt() / 10.0
        return linkedMapOf(
            "bounding_boxes_enabled" to boundingBoxesEnabled,
            "cpu_percent" to cpuRounded,
            "gpu_percent" to gpuRounded,
            "ram_mb" to ramRounded.roundToInt(),
            "vram_mb" to vramRounded.roundToInt(),
            "frame_tick_ms" to tickMs,
            "hud" to linkedMapOf(
                "companion_count" to companionCount,
                "target_fps" to perf.targetFps(),
                "physics_hz" to perf.physicsHz(),
                "bounding_boxes_enabled" to boundingBoxesEnabled,
                "ram_rss_mb" to ramRounded,
                "estimated_cpu_percent" to cpuRounded,
                "estimated_vram_mb" to vramRounded,
                "frame_tick_ms" to tickMs,
            ),
            "estimated_gpu_percent" to gpuRounded,
            "recent_errors" to recentErrors(25),
        )
    }
}

class MultimodalHubKt {
    var micListening: Boolean = false
    var lastTranscript: String = ""
    val attachments: MutableList<Map<String, Any?>> = mutableListOf()
    val screenshots: MutableList<Map<String, Any?>> = mutableListOf()
    val recordings: MutableList<Map<String, Any?>> = mutableListOf()
    var nextMediaSeq: Long = 1L
    var screenshareActive: Boolean = false
    var screenshareStreamId: String = "display_primary"
    var screenshareFps: Int = 5
    var lastFrameDHash: Long = 0L

    fun micStateMap(): Map<String, Any?> = when {
        micListening -> linkedMapOf("state" to "Listening")
        lastTranscript.isNotEmpty() -> linkedMapOf("state" to "Transcribed", "text" to lastTranscript)
        else -> linkedMapOf("state" to "Idle")
    }

    fun toSummaryMap(): Map<String, Any?> = linkedMapOf(
        "mic_state" to micStateMap(),
        "attachments_count" to attachments.size,
        "screenshots_count" to screenshots.size,
        "has_visual_capture" to (
            screenshots.any { !it.optStr("base64_jpeg").isNullOrEmpty() } ||
                attachments.any { !it.optStr("preview_base64").isNullOrEmpty() }
            ),
        "recordings_count" to recordings.size,
        "screenshare" to linkedMapOf(
            "active" to screenshareActive,
            "stream_id" to screenshareStreamId,
            "fps" to screenshareFps,
            "last_dhash" to lastFrameDHash.toULong().toString(16),
        ),
    )
}

object SwarmInteractionsData {
    fun resolveDuel(action: String): Map<String, String>? = when (action.trim().lowercase()) {
        "expelliarmus" -> mapOf(
            "actor_action" to "wand_duel",
            "partner_action" to "CastSpell",
            "actor_dialogue" to "Expelliarmus! Keep your wand steady, Malfoy!",
            "partner_dialogue" to "Protego! As if you could disarm a Slytherin Heiress that easily, Potter!",
        )
        "serpensortia" -> mapOf(
            "actor_action" to "CastSpell",
            "partner_action" to "wand_duel",
            "actor_dialogue" to "Whoa—emerald magic?! Finite Incantatem!",
            "partner_dialogue" to "Serpensortia! Behold emerald-silver Slytherin grace!",
        )
        "protego", "protego_shield" -> mapOf(
            "actor_action" to "CastSpell",
            "partner_action" to "wand_duel",
            "actor_dialogue" to "Protego Maxima! Our shields are resonating!",
            "partner_dialogue" to "Protego! Silver-emerald wards never crack, Potter!",
        )
        "lumos", "lumos_maxima" -> mapOf(
            "actor_action" to "CastSpell",
            "partner_action" to "CastSpell",
            "actor_dialogue" to "Lumos Maxima! Lighting up the stage together!",
            "partner_dialogue" to "Lumos Solem! Not bad, Potter... our starlight matches.",
        )
        "sectumsempra", "stupefy" -> mapOf(
            "actor_action" to "wand_duel",
            "partner_action" to "wand_duel",
            "actor_dialogue" to "Stupefy! Careful on the landing, Draco!",
            "partner_dialogue" to "Rennervate! Quick reflexes, Chosen One—encore?",
        )
        else -> null
    }

    fun luffyPairDialogue(partner: String): Pair<String, String> = when (partner.lowercase()) {
        "zoro" -> "Shishishi! Zoro, don't get lost on this screen!" to "Hmph. Just point me toward the strongest challenge, Captain."
        "nami" -> "Nami! Chart us a course to Pirate Meat Island!" to "Only if you stay within our USD budget cap, Luffy!"
        "sanji" -> "Sanji!! Make us a giant pirate feast!" to "Coming right up! Extra meat for the Captain and dessert for the ladies!"
        "chopper" -> "Chopper! Do the cool transformation!" to "Stop complimenting me, you jerk~ ehehe!"
        "robin" -> "Robin! What does that code Poneglyph say?" to "Fufufu... it says our architecture has zero borders."
        "law" -> "Tra-guy! Let's form an alliance!" to "Room! You never stick to the plan, Straw Hat-ya..."
        else -> "Shishishi! Let's sail across this screen, $partner!" to "Aye aye, Captain Luffy!"
    }
}
