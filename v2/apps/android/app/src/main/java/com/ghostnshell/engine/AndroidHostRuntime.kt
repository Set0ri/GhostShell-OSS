package com.ghostnshell.engine

import java.io.File
import kotlin.math.max

internal const val DEFAULT_THEME = "GoogleLight"

class AndroidHostRuntime(
    width: Int = 1080,
    height: Int = 2200,
    val dataDir: File? = null,
    spawnDefaults: Boolean = false,
) {
    val catalog: LinkedHashMap<String, ShellRecord> = LinkedHashMap()
    val customShells: LinkedHashMap<String, ShellRecord> = LinkedHashMap()
    val customCharacterDefaults: LinkedHashMap<String, ShellSettingsProfileKt> = LinkedHashMap()
    val modifiedShellIds: LinkedHashSet<String> = LinkedHashSet()
    val cascade: SettingsCascadeKt = SettingsCascadeKt()
    val perfMode: PerformanceModeState = PerformanceModeState()
    val sim: SwarmSimEngine = SwarmSimEngine(width.coerceAtLeast(320), height.coerceAtLeast(480))
    val aiBudget: AiBudgetManager = AiBudgetManager(dataDir)
    val genUi: GenUiEngineKt = GenUiEngineKt()
    val studio: CharacterStudioKt = CharacterStudioKt()
    val mcpClient: McpClientBridgeKt = McpClientBridgeKt()
    val telemetry: TelemetryLabKt = TelemetryLabKt()
    val multimodal: MultimodalHubKt = MultimodalHubKt()
    val visualHooks: LinkedHashMap<String, ActionVisualHookKt> = LinkedHashMap()
    val conversationTurns: HashMap<Int, Int> = HashMap()
    val chatHistory: MutableList<Map<String, Any?>> = ArrayList()

    var onboardingCompleted: Boolean = false
    var agyControllerEnabled: Boolean = true
    var autonomousMcpOptIn: Boolean = false
    var activeThemeName: String = DEFAULT_THEME
    var checkpointSeq: Long = 0L
    private var nextCompanionId: Int = 1
    internal var nextItemId: Int = 1
    private var nextChatMsgId: Long = 1L

    init {
        sim.knownCatalogIds = catalog.keys
        for (rec in ShellCatalogData.createCanonical50()) {
            catalog[rec.id] = rec
            cascade.characterDefaults[rec.id] = builtinCharacterProfile(rec.id, rec.behaviorArchetype, rec.themeName)
        }
        visualHooks["eat_popcorn"] = ActionVisualHookKt("eat_popcorn", "#FBBF24", 1.28f, 0.78f, 1.8f)
        visualHooks["wand_duel"] = ActionVisualHookKt("wand_duel", "#34D399", 1.45f, 0.92f, 2.6f)
        visualHooks["Serpensortia"] = ActionVisualHookKt("Serpensortia", "#10B981", 1.40f, 0.88f, 2.2f)
        visualHooks["gear_5_transform"] = ActionVisualHookKt("gear_5_transform", "#C084FC", 1.55f, 0.96f, 3.0f)
        visualHooks["bajrang_dawn_punch"] = ActionVisualHookKt("bajrang_dawn_punch", "#E879F9", 1.60f, 0.98f, 3.2f)
        visualHooks["at_field_barrier"] = ActionVisualHookKt("at_field_barrier", "#F59E0B", 1.48f, 0.92f, 2.4f)
        visualHooks["deploy_into_shell"] = ActionVisualHookKt("deploy_into_shell", "#37B396", 1.55f, 0.95f, 3.2f)
        visualHooks["eject_ghost"] = ActionVisualHookKt("eject_ghost", "#7CE8D2", 1.35f, 0.85f, 2.0f)
        AndroidPersistence.loadRuntimeState(this)
        if (spawnDefaults && sim.companions.isEmpty()) {
            spawnShell("ghostshell", 260f, sim.groundY())
            spawnShell("antigravity", 560f, sim.groundY())
        }
    }

    var simClockAdvanceSecs: Double = 0.0
    fun nowSecs(): Double = (System.currentTimeMillis() / 1000.0) + simClockAdvanceSecs
    fun saveState() = AndroidPersistence.saveRuntimeState(this)

    @Synchronized
    fun recordChatMessage(
        role: String,
        author: String,
        shellId: String,
        companionId: Int,
        text: String,
        imageBase64: String? = null,
        mimeType: String? = null,
    ) {
        if (chatHistory.size >= 200) {
            chatHistory.removeAt(0)
        }
        val entry = linkedMapOf<String, Any?>(
            "id" to nextChatMsgId++,
            "role" to role,
            "author" to author,
            "shell_id" to shellId,
            "companion_id" to companionId,
            "text" to text,
            "timestamp_ms" to System.currentTimeMillis(),
        )
        if (!imageBase64.isNullOrBlank()) {
            entry["image_base64"] = imageBase64.take(65_536)
            entry["mime_type"] = mimeType ?: "image/jpeg"
        }
        chatHistory.add(entry)
    }

    fun canonicalizeShellId(raw: String): String {
        val trimmed = raw.trim()
        return catalog[trimmed]?.id
            ?: catalog[trimmed.lowercase()]?.id
            ?: ShellCatalogData.canonicalizeShellId(trimmed, catalog.keys)
    }

    @Synchronized
    fun spawnShell(rawShellId: String, x: Float? = null, y: Float? = null, explicitId: Int? = null): Int {
        val norm = canonicalizeShellId(rawShellId)
        val rec = catalog[norm] ?: catalog[rawShellId] ?: catalog["aria"]!!
        val cid = explicitId ?: nextCompanionId++
        nextCompanionId = max(nextCompanionId, cid + 1)
        sim.companions.removeAll { it.companionId == cid }
        val isMain = sim.companions.isEmpty()
        val px = x ?: (180f + ((cid * 130) % max(240, sim.screenWidth - 240)))
        val py = y ?: sim.groundY()
        val entity = CompanionEntity(cid, rec.id, px, py, ShimejiArchetype.fromName(rec.behaviorArchetype)).apply {
            auraHex = rec.accentHex
            speechText = ""
            sizeScale = cascade.resolveSizeScale(rec.id, isMain)
            totalFrames = if (rec.id.endsWith("_24fps") || rec.id in setOf("korra", "kaori", "knight")) 24 else 12
        }
        sim.companions.add(entity)
        sim.scuffleBoard.getOrPut(rec.id) { mutableMapOf("wins" to 0, "losses" to 0, "items_collected" to 0) }
        sim.syncDirectBuffer()
        return cid
    }

    fun findOrSpawnShell(shellId: String, defaultX: Float): Int {
        val norm = canonicalizeShellId(shellId)
        sim.companions.firstOrNull { it.shellId == norm || it.shellId == shellId }?.let { return it.companionId }
        val baseFamily = ShellCatalogData.baseCharacterFamilyId(norm)
        if (norm == baseFamily) {
            sim.companions.firstOrNull { ShellCatalogData.shellMatchesIdOrFamily(it.shellId, norm) }?.let { return it.companionId }
        }
        return spawnShell(norm, defaultX, sim.groundY())
    }

    @Synchronized
    fun tick(dt: Float) {
        if (dt > 0.25f) {
            simClockAdvanceSecs += dt.toDouble()
        }
        sim.step(dt.coerceIn(0.0005f, 0.25f), nowSecs(), cascade)
    }

    @Synchronized
    fun handleDrag(id: Int, x: Float, y: Float) {
        val c = sim.companions.firstOrNull { it.companionId == id } ?: return
        if (c.isPinned) return
        if (c.isSnoozed) c.wakeFromSnooze()
        if (!c.ui.isDragging) c.ui.onPointerDown(c.x, c.y)
        val entered = c.ui.onPointerMove(x, y, 1f / 60f, isPinned = false)
        if (entered) c.speechText = ""
        c.x = x; c.y = y; c.ui.shellX = x; c.ui.shellY = y
        sim.syncDirectBuffer()
    }

    @Synchronized
    fun releaseDrag(id: Int, vx: Float, vy: Float) {
        val c = sim.companions.firstOrNull { it.companionId == id } ?: return
        c.ui.isDragging = false
        c.ui.dragStartPos = null
        c.vx = vx.coerceIn(-2400f, 2400f)
        c.vy = vy.coerceIn(-2400f, 2400f)
        c.isGrounded = c.y >= sim.groundY()
        c.leasePriority = 0
        sim.applySquashImpulse(id, 0.22f)
        sim.syncDirectBuffer()
    }

    @Synchronized
    fun setAction(id: Int, actionName: String, durSec: Double = 4.5): Boolean {
        val c = sim.companions.firstOrNull { it.companionId == id } ?: return false
        val trimmed = actionName.trim()
        if (trimmed.isEmpty()) return false
        val low = trimmed.lowercase()
        if (low == "gear_5_transform" && c.shellId in setOf("luffy_24fps", "luffy_gear5_24fps", "luffy")) {
            val targetShell = if (c.shellId == "luffy_gear5_24fps") "luffy_24fps" else "luffy_gear5_24fps"
            c.shellId = targetShell
            c.totalFrames = 24
            c.currentFrame = 0
            c.currentActionName = "gear_5_transform"
            c.actionUntilSec = nowSecs() + 1.4
            val rec = catalog[targetShell]
            c.auraHex = rec?.accentHex ?: "#C084FC"
            c.auraIntensity = 0.96f
            if (!c.isSnoozed && !cascade.doNotDisturb && rec != null) {
                c.speechText = rec.quote
                c.userInitiatedSpeech = false
                c.ui.bubble.messageModalOpen = rec.quote.isNotEmpty()
            }
            if (c.isGrounded) {
                c.vy = -290f
                c.isGrounded = false
            }
            sim.applySquashImpulse(c.companionId, 0.30f)
            sim.syncDirectBuffer()
            return true
        }
        if ((low in setOf("deploy_into_shell", "deploy", "enter_shell") || (low in setOf("gear_5_transform", "transform_ghostshell") && c.shellId in setOf("ghostshell_ghost", "ghostshell_ghost_shimeji"))) && c.shellId in setOf("ghostshell_ghost", "ghostshell_ghost_shimeji")) {
            val targetShell = "ghostshell"
            c.shellId = targetShell
            c.totalFrames = 24
            c.currentFrame = 0
            c.currentActionName = "deploy_into_shell"
            c.actionUntilSec = nowSecs() + 1.4
            val rec = catalog[targetShell]
            c.auraHex = visualHooks["deploy_into_shell"]?.auraHex ?: rec?.accentHex ?: "#37B396"
            c.auraIntensity = 0.98f
            if (!c.isSnoozed && !cascade.doNotDisturb) {
                c.speechText = rec?.quote ?: "Systems online! Ghost deployed into cockpit chassis!"
                c.userInitiatedSpeech = false
                c.ui.bubble.messageModalOpen = true
            }
            if (c.isGrounded) {
                c.vy = -290f
                c.isGrounded = false
            }
            sim.applySquashImpulse(c.companionId, 0.30f)
            sim.syncDirectBuffer()
            return true
        }
        if ((low in setOf("eject_ghost", "eject") || (low in setOf("gear_5_transform", "transform_ghostshell") && c.shellId in setOf("ghostshell", "ghostshell_shimeji"))) && c.shellId in setOf("ghostshell", "ghostshell_shimeji")) {
            val targetShell = "ghostshell_ghost"
            c.shellId = targetShell
            c.totalFrames = 24
            c.currentFrame = 0
            c.currentActionName = "eject_ghost"
            c.actionUntilSec = nowSecs() + 1.4
            val rec = catalog[targetShell]
            c.auraHex = visualHooks["eject_ghost"]?.auraHex ?: rec?.accentHex ?: "#7CE8D2"
            c.auraIntensity = 0.90f
            if (!c.isSnoozed && !cascade.doNotDisturb) {
                c.speechText = rec?.quote ?: "Wheee! Spirit unbound—free to float anywhere!"
                c.userInitiatedSpeech = false
                c.ui.bubble.messageModalOpen = true
            }
            if (c.isGrounded) {
                c.vy = -290f
                c.isGrounded = false
            }
            sim.applySquashImpulse(c.companionId, 0.30f)
            sim.syncDirectBuffer()
            return true
        }
        c.currentActionName = trimmed
        c.actionUntilSec = nowSecs() + durSec
        visualHooks[trimmed]?.let { c.auraHex = it.auraHex; c.auraIntensity = it.auraIntensity } ?: run { c.auraIntensity = 0.68f }
        when {
            low == "left_wall_climb" || low == "climb_left_wall" -> {
                c.x = 24f; c.vx = 0f; c.vy = -90f; c.facingLeft = true; c.isClimbing = true; c.isGrounded = false; c.locomotionState = 6
            }
            low == "right_wall_climb" || low == "climb_right_wall" -> {
                c.x = (sim.screenWidth.toFloat() - 24f).coerceAtLeast(24f); c.vx = 0f; c.vy = -90f; c.facingLeft = false; c.isClimbing = true; c.isGrounded = false; c.locomotionState = 6
            }
            low == "floor_crawl" || low == "crawl_floor" || low == "crawl" || low.contains("creep") -> {
                c.isClimbing = false; c.isGrounded = true; c.vy = 0f
                if (low.contains("left")) c.facingLeft = true else if (low.contains("right")) c.facingLeft = false
                c.vx = if (c.facingLeft) -64f else 64f; c.locomotionState = 16
            }
            low == "high_jump" || low == "super_jump" -> {
                c.isClimbing = false; c.vy = -860f; c.vx = if (c.facingLeft) -110f else 110f; c.isGrounded = false; c.locomotionState = 3
            }
            low.contains("jump") || low.contains("flip") -> {
                c.isClimbing = false; c.vy = -440f; c.isGrounded = false; c.locomotionState = 3
            }
            low.contains("balloon") || low == "float_down" || low == "float" -> {
                c.isClimbing = false; c.isGrounded = false; c.y = 48f; c.vx = 0f; c.vy = 20f; c.locomotionState = 10
            }
            low == "fall" || low == "drop" -> {
                c.isClimbing = false; c.isGrounded = false; c.y = 120f; c.vx = 0f; c.vy = 140f; c.locomotionState = 4
            }
            low == "land" || low == "landing" -> {
                c.isClimbing = false; c.isGrounded = true; c.vx = 0f; c.vy = 0f; c.locomotionState = 5; sim.applySquashImpulse(c.companionId, 0.45f)
            }
            low.contains("sit") || low.contains("read") || low.contains("tea") || low.contains("popcorn") -> {
                c.isClimbing = false; c.isGrounded = true; c.vx = 0f; c.vy = 0f; c.locomotionState = 8
            }
            low.contains("sleep") || low.contains("sprawl") || low.contains("snooze") -> {
                c.isClimbing = false; c.isGrounded = true; c.vx = 0f; c.vy = 0f; c.locomotionState = 9
            }
            low == "meat_feast" || low == "feast" -> {
                c.isClimbing = false; c.isGrounded = true; c.vx = 0f; c.vy = 0f; c.locomotionState = 11
            }
            low.contains("cheer") -> {
                c.isClimbing = false; c.isGrounded = true; c.vx = 0f; c.vy = 0f; c.locomotionState = 12
            }
            low.contains("climb") || low.contains("wall") -> {
                c.vx = 0f; c.vy = -90f; c.isClimbing = true; c.isGrounded = false; c.locomotionState = 6
            }
            low.contains("ceiling") -> {
                c.y = 48f; c.vy = 0f; c.vx = if (c.facingLeft) -65f else 65f; c.isClimbing = true; c.isGrounded = false; c.locomotionState = 7
            }
            low == "walk_left" || low == "move_left" -> {
                c.isClimbing = false; c.isGrounded = true; c.facingLeft = true; c.vx = -132f; c.vy = 0f; c.locomotionState = 1
            }
            low == "walk_right" || low == "move_right" -> {
                c.isClimbing = false; c.isGrounded = true; c.facingLeft = false; c.vx = 132f; c.vy = 0f; c.locomotionState = 1
            }
            low == "run_left" || low == "dash_left" -> {
                c.isClimbing = false; c.isGrounded = true; c.facingLeft = true; c.vx = -225f; c.vy = 0f; c.locomotionState = 2
            }
            low == "run_right" || low == "dash_right" -> {
                c.isClimbing = false; c.isGrounded = true; c.facingLeft = false; c.vx = 225f; c.vy = 0f; c.locomotionState = 2
            }
            low.contains("run") || low.contains("dash") -> {
                c.isClimbing = false; c.isGrounded = true; c.vx = if (c.facingLeft) -225f else 225f; c.vy = 0f; c.locomotionState = 2
            }
            low.contains("walk") -> {
                c.isClimbing = false; c.isGrounded = true; c.vx = if (c.facingLeft) -132f else 132f; c.vy = 0f; c.locomotionState = 1
            }
            low == "stand" || low == "standup" || low == "idle" -> {
                c.isClimbing = false; c.isGrounded = true; c.vx = 0f; c.vy = 0f; c.locomotionState = 0
            }
        }
        sim.syncDirectBuffer()
        return true
    }

    private fun isLockFreeNetworkMethod(method: String): Boolean = when (method) {
        "talk_bar.send", "ai.chat", "budget.execute_query",
        "ai.get_hub_state", "ai.list_models", "ai.set_key", "ai.set_api_key",
        "budget.query_provider_usage", "mcp.client_call" -> true
        else -> false
    }

    fun executeRpcJson(rawJson: String): String {
        val req = try {
            JsonCodec.parseObject(rawJson)
        } catch (_: Throwable) {
            return JsonCodec.stringify(linkedMapOf("jsonrpc" to "2.0", "id" to null, "error" to linkedMapOf("code" to -32700, "message" to "Parse error")))
        }
        val id = req["id"]
        val method = req.str("method")
        val params = req.obj("params") ?: emptyMap()
        return try {
            val result = if (isLockFreeNetworkMethod(method)) {
                dispatch(method, params, nowSecs())
            } else {
                synchronized(this) { dispatch(method, params, nowSecs()) }
            }
            JsonCodec.stringify(linkedMapOf("jsonrpc" to "2.0", "id" to id, "result" to result))
        } catch (rpcEx: RpcException) {
            JsonCodec.stringify(linkedMapOf("jsonrpc" to "2.0", "id" to id, "error" to linkedMapOf("code" to rpcEx.code, "message" to rpcEx.message)))
        } catch (argEx: IllegalArgumentException) {
            JsonCodec.stringify(linkedMapOf("jsonrpc" to "2.0", "id" to id, "error" to linkedMapOf("code" to -32602, "message" to (argEx.message ?: "Invalid params"))))
        } catch (t: Throwable) {
            JsonCodec.stringify(linkedMapOf("jsonrpc" to "2.0", "id" to id, "error" to linkedMapOf("code" to -32603, "message" to (t.message ?: "Internal error"))))
        }
    }

    private class RpcException(val code: Int, override val message: String) : RuntimeException(message)

    fun serializeCompanions(nowSec: Double): List<Map<String, Any?>> =
        sim.companions.mapIndexed { idx, c ->
            val rec = catalog[c.shellId]
            val dnd = cascade.doNotDisturb
            val hideBubble = cascade.resolveEffective(c.shellId, idx == 0).chatDisplayMode == "HideChatBubble"
            val activeSpeech = if (c.isSnoozed || c.speechText.isEmpty() || ((dnd || hideBubble) && !c.userInitiatedSpeech && !c.ui.bubble.chatDialogOpen)) {
                null
            } else {
                c.speechText
            }
            val unreadCount = if (dnd || hideBubble || c.isSnoozed) 0 else c.ui.bubble.unreadMessageCount
            val bubbleVis = !hideBubble && c.ui.bubble.isVisible(
                nowSec = nowSec,
                isSnoozed = c.isSnoozed,
                buttonTrayOpen = c.ui.buttonTrayOpen,
                expandedPanelOpen = c.ui.expandedPanelOpen,
                isDragging = c.ui.isDragging,
                isHovered = c.ui.isHovered,
                doNotDisturb = dnd,
            )
            linkedMapOf(
                "id" to c.companionId, "companion_id" to c.companionId, "shell_id" to c.shellId,
                "name" to sim.getCharacterName(c.shellId, "default_user", rec?.name ?: c.shellId),
                "is_main" to (idx == 0), "x" to c.x, "y" to c.y, "vx" to c.vx, "vy" to c.vy,
                "scale_x" to c.scaleX, "scale_y" to c.scaleY, "size_scale" to c.sizeScale,
                "rotation" to c.rotation, "facing_left" to c.facingLeft,
                "is_dragging" to c.ui.isDragging, "is_grounded" to c.isGrounded, "is_climbing" to c.isClimbing,
                "is_pinned" to c.isPinned, "is_snoozed" to c.isSnoozed,
                "snooze_zzz_visible" to c.isSnoozeZzzVisible(nowSec),
                "snooze_zzz_remaining_ms" to c.snoozeZzzRemainingMs(nowSec),
                "action" to c.currentActionName,
                "aura_intensity" to c.auraIntensity, "aura_hex" to c.auraHex,
                "lighting_enabled" to cascade.isShellLightingEnabled(c.shellId, perfMode.isLightingActive()),
                "speech" to activeSpeech,
                "active_speech" to activeSpeech,
                "button_tray_open" to c.ui.buttonTrayOpen,
                "expanded_panel_open" to c.ui.expandedPanelOpen,
                "expanded_mode" to c.ui.expandedMode,
                "chat_open" to c.ui.bubble.chatDialogOpen,
                "message_modal_open" to (c.ui.bubble.messageModalOpen && !c.isSnoozed && ((!dnd && !hideBubble) || c.userInitiatedSpeech || c.ui.bubble.chatDialogOpen)),
                "draft_text" to c.ui.bubble.draftText,
                "unread_count" to unreadCount,
                "bubble_visible" to bubbleVis,
                "chat_bubble_hidden" to hideBubble,
                "snooze_k" to c.ui.bubble.k,
                "snooze_until" to c.ui.bubble.snoozeUntil,
                "neighbors" to sim.scanNeighbors(c.companionId).map { it.toMap() },
            )
        }

    private fun buildWorldSnapshotMap(nowSec: Double): LinkedHashMap<String, Any?> = linkedMapOf(
        "companions" to serializeCompanions(nowSec),
        "items" to sim.items.map { it.toMap() },
        "bounding_boxes_enabled" to telemetry.boundingBoxesEnabled,
        "target_fps" to perfMode.targetFps(),
        "physics_hz" to perfMode.physicsHz(),
        "lighting_enabled" to perfMode.isLightingActive(),
        "performance_mode" to perfMode.toMap(),
        "theme" to activeThemeName,
        "count" to sim.companions.size,
        "hd2d_stage_preset" to cascade.hd2dStagePreset,
        "per_shell_lighting_overrides" to LinkedHashMap(cascade.perShellLightingOverrides),
        "primary_size_scale" to cascade.primarySizeScale,
        "secondary_size_scale" to cascade.secondarySizeScale,
        "hover_modal_enabled" to cascade.hoverModalEnabled,
        "do_not_disturb" to cascade.doNotDisturb,
        "vision_mode" to cascade.visionMode,
        "vision_hz" to cascade.visionHz,
        "local_sandbox_capture" to cascade.localSandboxCapture,
    )

    private fun dispatch(method: String, params: Map<String, Any?>, nowSec: Double): Any = when (method) {
        "engine.ping", "engine.status" -> linkedMapOf(
            "ok" to true,
            "status" to "ok",
            "version" to "2.0.0",
            "width" to sim.screenWidth,
            "height" to sim.screenHeight,
            "theme" to activeThemeName,
            "catalog_count" to catalog.size,
            "catalog_shells" to catalog.size,
            "companion_count" to sim.companions.size,
            "performance_mode" to perfMode.toMap(),
            "performance_config" to perfMode.toMap(),
        )
        "engine.resize" -> {
            val w = params.numInt("width", sim.screenWidth).coerceIn(320, 7680)
            val h = params.numInt("height", sim.screenHeight).coerceIn(240, 4320)
            sim.screenWidth = w
            sim.screenHeight = h
            val gy = sim.groundY()
            val maxCx = (w - 32f).coerceAtLeast(32f)
            for (c in sim.companions) {
                c.x = c.x.coerceIn(32f, maxCx)
                c.y = if (c.isGrounded && !c.isClimbing) gy else c.y.coerceIn(48f, gy)
                c.contactShadowY = gy
                c.ui.shellX = c.x
                c.ui.shellY = c.y
            }
            sim.syncDirectBuffer()
            linkedMapOf("width" to w, "height" to h, "screen_width" to w, "screen_height" to h)
        }
        "theme.set" -> {
            val nextTheme = (params.optStr("theme") ?: params.optStr("theme_id") ?: DEFAULT_THEME).trim().ifEmpty { DEFAULT_THEME }
            activeThemeName = nextTheme
            saveState()
            linkedMapOf("ok" to true, "theme" to activeThemeName, "theme_id" to activeThemeName)
        }
        "engine.tick" -> {
            val rawDt = (params.optDouble("dt_seconds") ?: params.optDouble("dt") ?: (1.0 / 60.0)).toFloat().coerceAtLeast(0.0005f)
            tick(rawDt)
            buildWorldSnapshotMap(nowSecs())
        }
        "engine.get_world_state", "engine.get_snapshots" -> buildWorldSnapshotMap(nowSec)
        "engine.spawn_companion", "shell_spawn" -> {
            val raw = params.str("shell_id", "aria")
            val norm = canonicalizeShellId(raw)
            if (!catalog.containsKey(norm) && !catalog.containsKey(raw)) throw RpcException(-32602, "Unknown shell_id '$raw'")
            val cid = spawnShell(norm, params.optDouble("x")?.toFloat(), params.optDouble("y")?.toFloat())
            val initialAction = params.optStr("action") ?: params.optStr("action_id")
            if (initialAction != null) {
                setAction(cid, initialAction, params.numDouble("duration_secs", 4.5))
            }
            linkedMapOf("success" to true, "spawned" to true, "companion_id" to cid, "shell_id" to norm)
        }
        "engine.despawn_companion", "shell_despawn" -> {
            val targetId = params.optDouble("companion_id")?.toInt() ?: params.numInt("id", -1)
            val removed = sim.companions.removeAll { it.companionId == targetId }
            sim.syncDirectBuffer()
            if (removed) saveState()
            linkedMapOf("removed" to removed, "success" to removed)
        }
        "engine.spawn_item", "swarm.drop_item" -> {
            val iid = nextItemId++
            val x = params.numDouble("x", 480.0).toFloat()
            val y = params.numDouble("y", 160.0).toFloat()
            val rawType = params["item_type"]
            val itemType = when (rawType) {
                is Number -> when (rawType.toInt()) { 0 -> "coin"; 1 -> "meat"; else -> "cake" }
                is String -> when (rawType.lowercase()) { "coin" -> "coin"; "meat" -> "meat"; "cake" -> "cake"; "food" -> "food"; else -> rawType.lowercase() }
                else -> "meat"
            }
            sim.items.add(WorldItemKt(iid, itemType, x, y))
            linkedMapOf("ok" to true, "item_id" to iid, "item_type" to itemType, "x" to x, "y" to y)
        }
        "engine.set_performance_mode" -> {
            val explicitMode = params.optStr("mode")?.trim()?.takeIf { it.isNotEmpty() }?.let { raw ->
                when (raw.lowercase()) {
                    "eco" -> "Eco"
                    "turbo" -> "Turbo"
                    "ultra" -> "Ultra"
                    "custom" -> "Custom"
                    "highestperformance", "highest performance" -> "HighestPerformance"
                    "highestquality", "highest quality" -> "HighestQuality"
                    "balanced" -> "Balanced"
                    else -> raw
                }
            }
            params.optBool("hardware_boost")?.let { perfMode.hardwareBoost = it; cascade.hardwareBoost = it }
            params.optDouble("max_concurrency")?.let { perfMode.maxConcurrency = it.toInt().coerceIn(1, 32) }
            val explicitLighting = params.optBool("lighting_enabled")
            if (explicitMode != null) {
                perfMode.mode = explicitMode
                cascade.systemPerformanceMode = explicitMode
                perfMode.presetLightingOverride = explicitLighting
                if (explicitMode == "Custom") {
                    params.optDouble("target_fps")?.let { perfMode.customTargetFps = it.toInt().coerceIn(15, 240) }
                    params.optDouble("physics_hz")?.let { perfMode.customPhysicsHz = it.toInt().coerceIn(15, 500) }
                    params.optDouble("max_tick_ms")?.let { perfMode.customMaxTickMs = it.toFloat().coerceIn(0.1f, 5f) }
                }
                perfMode.lightingEnabled = explicitLighting ?: perfMode.isLightingActive()
            } else if (explicitLighting != null) {
                perfMode.lightingEnabled = explicitLighting
                perfMode.presetLightingOverride = explicitLighting
            }
            saveState()
            val pmMap = LinkedHashMap(perfMode.toMap())
            pmMap["performance_mode"] = perfMode.toMap()
            pmMap
        }
        "onboarding.get_state" -> aiBudget.getOnboardingStateMap(onboardingCompleted)
        "onboarding.update" -> AndroidCatalogAiHandlers.handleOnboardingUpdate(this, params)
        "catalog.list_shells" -> AndroidCatalogAiHandlers.handleListShells(this, params)
        "catalog.get_shell" -> AndroidCatalogAiHandlers.handleGetShell(this, params)
        "catalog.create_shell", "store.compose_shell" -> AndroidCatalogAiHandlers.handleCreateShell(this, params)
        "catalog.resolve_asset" -> {
            val sid = canonicalizeShellId(params.str("shell_id", "aria"))
            val f = params.optStr("file") ?: "idle.png"
            linkedMapOf("shell_id" to sid, "exists" to catalog.containsKey(sid), "asset_path" to "characters/$sid/$f")
        }
        "catalog.get_store", "catalog.list_store" -> {
            val allItems = ShellCatalogData.SHELL_RECIPES + ShellCatalogData.BEHAVIOR_PACKS +
                ShellCatalogData.CHARACTER_CARDS + ShellCatalogData.GENERIC_ACTIONS
            linkedMapOf(
                "items" to allItems,
                "count" to allItems.size,
                "recipes" to ShellCatalogData.SHELL_RECIPES,
                "behavior_packs" to ShellCatalogData.BEHAVIOR_PACKS,
                "character_cards" to ShellCatalogData.CHARACTER_CARDS,
                "generic_actions" to ShellCatalogData.GENERIC_ACTIONS,
            )
        }
        "catalog.apply_generic_action" -> AndroidCatalogAiHandlers.handleStoreApply(this, params, "action")
        "catalog.apply_shell_recipe" -> AndroidCatalogAiHandlers.handleStoreApply(this, params, "recipe")
        "catalog.apply_behavior_pack" -> AndroidCatalogAiHandlers.handleStoreApply(this, params, "pack")
        "catalog.apply_character_card" -> AndroidCatalogAiHandlers.handleStoreApply(this, params, "card")
        "anim.get_visual_hooks" -> linkedMapOf("hooks" to visualHooks.values.map { it.toMap() }, "count" to visualHooks.size)
        "anim.register_visual_hook" -> {
            val actId = params.str("action_id", "custom_hook")
            visualHooks[actId] = ActionVisualHookKt(actId, params.str("aura_hex", "#2DD4BF"), params.numDouble("radius_scale", 1.3).toFloat(), params.numDouble("aura_intensity", 0.8).toFloat())
            linkedMapOf("success" to true, "registered_count" to 1, "total_hooks" to visualHooks.size)
        }
        "ai.get_hub_state" -> AndroidCatalogAiHandlers.handleAiHubState(this, params)
        "ai.list_models" -> AndroidCatalogAiHandlers.handleAiListModels(this, params)
        "ai.set_key", "ai.set_api_key" -> AndroidCatalogAiHandlers.handleAiSetKey(this, params)
        "ai.select_model" -> {
            val p = AiBudgetManager.normalizeProvider(params.str("provider")) ?: throw RpcException(-32602, "Invalid provider")
            val m = (params.optStr("model") ?: params.str("model_id")).ifBlank { throw RpcException(-32602, "model required") }
            if (params.bool("make_active")) {
                if (aiBudget.apiKeys[p].isNullOrBlank()) throw RpcException(-32602, "Save a key first")
                aiBudget.preferredProvider = p
            }
            aiBudget.selectedModels[p] = m
            saveState()
            linkedMapOf("success" to true, "provider" to p, "model" to m)
        }
        "talk_bar.send", "ai.chat" -> AndroidCatalogAiHandlers.handleTalkBarSend(this, params, nowSec)
        "chat.get_history" -> linkedMapOf("messages" to chatHistory.toList(), "count" to chatHistory.size)
        "chat.clear_history" -> { chatHistory.clear(); saveState(); linkedMapOf("cleared" to true, "count" to 0) }
        "budget.set_hard_cap", "budget.set_cap" -> {
            val cap = params.optDouble("hard_cap_usd") ?: throw RpcException(-32602, "hard_cap_usd required")
            if (!cap.isFinite() || cap < 0.0) throw RpcException(-32602, "Invalid hard_cap_usd")
            aiBudget.setHardCap(cap)
            saveState()
            linkedMapOf("hard_cap_usd" to aiBudget.hardCapUsd, "current_spend_usd" to aiBudget.currentSpendUsd, "remaining_usd" to aiBudget.remainingBudgetUsd())
        }
        "budget.execute_query" -> AndroidCatalogAiHandlers.handleBudgetQuery(this, params)
        "budget.query_provider_usage", "ai.sync_provider_usage" -> {
            val prov = AiBudgetManager.normalizeProvider(params.str("provider", "openrouter")) ?: params.str("provider", "openrouter").lowercase()
            val live = if (prov == "openrouter") aiBudget.queryOpenRouterUsage() else null
            synchronized(this) {
                val rep = live?.first ?: aiBudget.currentSpendUsd
                val effCap = live?.second?.let { minOf(it, aiBudget.hardCapUsd) } ?: aiBudget.hardCapUsd
                linkedMapOf(
                    "provider" to prov,
                    "live_synced" to (live != null),
                    "provider_billing_api_supported" to (prov == "openrouter"),
                    "local_ledger_spend_usd" to aiBudget.currentSpendUsd,
                    "provider_reported_usage_usd" to rep,
                    "hard_cap_usd" to aiBudget.hardCapUsd,
                    "remaining_credits_usd" to maxOf(0.0, effCap - maxOf(rep, aiBudget.currentSpendUsd)),
                )
            }
        }
        "swarm.get_state", "swarm.get_status" -> {
            val orderedIds = LinkedHashSet<String>()
            sim.companions.forEach { orderedIds.add(canonicalizeShellId(it.shellId)) }
            sim.scuffleBoard.keys.forEach { orderedIds.add(canonicalizeShellId(it)) }
            val normBoard = LinkedHashMap<String, Map<String, Int>>()
            for (sid in orderedIds) {
                var foraged = 0
                var wins = 0
                var losses = 0
                sim.scuffleBoard.forEach { (rawKey, wl) ->
                    if (canonicalizeShellId(rawKey) == sid) {
                        foraged += (wl["items_collected"] ?: wl["foraged"] ?: 0)
                        wins += (wl["wins"] ?: 0)
                        losses += (wl["losses"] ?: 0)
                    }
                }
                normBoard[sid] = linkedMapOf(
                    "wins" to wins,
                    "losses" to losses,
                    "items_collected" to foraged,
                )
            }
            for (fallback in listOf("luffy", "zoro", "sanji", "nami", "chopper", "aria", "antigravity", "draco_24fps")) {
                if (orderedIds.size >= 8) break
                orderedIds.add(fallback)
            }
            val lb = orderedIds.map { sid ->
                val wl = normBoard[sid]
                val foraged = wl?.get("items_collected") ?: 0
                val wins = wl?.get("wins") ?: 0
                val losses = wl?.get("losses") ?: 0
                linkedMapOf<String, Any?>(
                    "shell_id" to sid,
                    "name" to (catalog[sid]?.name ?: sid),
                    "items_foraged" to foraged,
                    "wins" to wins,
                    "losses" to losses,
                )
            }.sortedByDescending { row ->
                ((row["wins"] as? Int) ?: 0) * 3 + ((row["items_foraged"] as? Int) ?: 0)
            }
            linkedMapOf(
                "companions" to serializeCompanions(nowSec), "couple_stage_index" to sim.coupleStageIndex,
                "couple_active" to sim.coupleActive, "straw_hat_crew" to ShellCatalogData.STRAW_HAT_CREW,
                "straw_hat_assembled" to sim.strawHatAssembled, "custom_rules" to sim.customRules.map { it.toMap() },
                "scuffle_leaderboard" to normBoard, "leaderboard" to lb, "saved_nicknames" to sim.savedNicknames,
                "total_playful_tosses" to sim.totalPlayfulTosses,
            )
        }
        "swarm.trigger_playful_toss" -> {
            val thrower = params.optDouble("thrower_id")?.toInt() ?: params.numInt("tosser_id", 1)
            val target = params.numInt("target_id", 2)
            val ok = sim.triggerPlayfulToss(thrower, target, nowSec)
            linkedMapOf("success" to ok, "tossed" to ok, "thrower_id" to thrower, "target_id" to target, "total_playful_tosses" to sim.totalPlayfulTosses)
        }
        "swarm.trigger_duel", "swarm.advance_couple_stage", "swarm.spawn_luffy_pair", "swarm.trigger_bump", "swarm.spawn_straw_hats", "swarm.substitute_macro", "swarm.set_character_name", "swarm.get_character_name", "swarm.set_personality", "catalog.update_personality", "swarm.add_custom_behavior", "swarm.add_custom_rule" ->
            AndroidRpcDelegates.handleSwarm(this, method, params, nowSec, ::findOrSpawnShell)
        "settings.get_cascade", "settings.update_cascade", "settings.update" ->
            AndroidRpcDelegates.handleSettings(this, method, params)
        "lab.get_telemetry" -> telemetry.getSnapshot(sim.companions.size, perfMode)
        "lab.toggle_bounding_boxes" -> {
            val en = params.optBool("enabled") ?: !telemetry.boundingBoxesEnabled
            telemetry.boundingBoxesEnabled = en
            linkedMapOf(
                "enabled" to en,
                "bounding_boxes" to linkedMapOf(
                    "physics_aabb" to en,
                    "hit_test_rects" to en,
                    "perception_fov" to en,
                    "speech_bounds" to en,
                    "wing_anchors" to en,
                    "item_triggers" to en,
                ),
                "bounding_boxes_enabled" to en,
            )
        }
        "lab.log_error" -> { telemetry.logError(params.str("subsystem", "android-lab"), params.numInt("code", 1001), params.str("message", "Diagnostic event"), params.str("severity", "Warning")); linkedMapOf("logged" to true, "recent_errors" to telemetry.recentErrors(25)) }
        "studio.get_state", "studio.reset", "studio.step1", "studio.step2", "studio.step3", "studio.step4", "studio.compile", "lab.studio.compile", "genui.query", "genui.predownload", "genui_predownload", "mcp.client_call", "mcp.configure_upstream", "mcp.remove_upstream", "mcp.get_upstreams", "mcp.list_upstreams", "mcp.inbound_call", "mcp.inbound_execute", "shell_list", "shell_get_state", "shell_takeover", "shell_release", "shell_speak", "shell_act", "shell_move", "shell_set_name", "shell_get_name", "checkpoint.save", "checkpoint_save", "checkpoint.status", "checkpoint.resume" ->
            AndroidUiLabHandlers.handleLabAndMcp(this, method, params, nowSec)
        "ui.pointer_down", "ui.pointer_move", "ui.pointer_up", "ui.companion_control", "ui.bubble_click", "ui.push_message", "ui.multimodal" ->
            AndroidUiLabHandlers.handleUi(this, method, params, nowSec)
        else -> throw RpcException(-32601, "Method not found: $method")
    }

    companion object {
        fun builtinCharacterProfile(id: String, archetype: String, themeName: String): ShellSettingsProfileKt {
            val (chat, speech, phys) = when (id) {
                "ghostshell" -> Triple("Generative", "Active", "Dynamic")
                "ghostshell_ghost" -> Triple("Generative", "Chill", "Zen")
                "antigravity", "aria" -> Triple("Generative", "Chill", "Balanced")
                "antigravity_ta_24fps" -> Triple("Antigravity", "Active", "Balanced")
                "draco", "draco_24fps" -> Triple("Static", "Emotional", "Active")
                "harry" -> Triple("Static", "Chill", "Active")
                "luffy", "luffy_24fps" -> Triple("Static", "Active", "Active")
                "luffy_gear5_24fps" -> Triple("Generative", "Emotional", "Active")
                "rei_ayanami_24fps" -> Triple("Generative", "Zen", "Zen")
                "zoro" -> Triple("Static", "Idle", "Zen")
                "robin" -> Triple("Generative", "Zen", "Chill")
                "chopper" -> Triple("Static", "Emotional", "Emotional")
                "nami" -> Triple("Static", "Active", "Balanced")
                "sanji" -> Triple("Static", "Emotional", "Active")
                "usopp" -> Triple("Static", "Emotional", "Chill")
                "franky" -> Triple("Static", "Active", "Emotional")
                "brook" -> Triple("Static", "Chill", "Balanced")
                "jinbe" -> Triple("Static", "Zen", "Zen")
                "law" -> Triple("Static", "Idle", "Chill")
                "gojo" -> Triple("Generative", "Chill", "Active")
                "jinx" -> Triple("Static", "Emotional", "Active")
                "vi" -> Triple("Static", "Chill", "Active")
                "korra" -> Triple("Static", "Active", "Active")
                "antigravity_witch_24fps" -> Triple("Antigravity", "Active", "Balanced")
                "lisa" -> Triple("Static", "Emotional", "Active")
                "pip" -> Triple("Static", "Chill", "Emotional")
                "caitlyn" -> Triple("Generative", "Zen", "Balanced")
                "cyra" -> Triple("Generative", "Idle", "Balanced")
                "hot_ta" -> Triple("Generative", "Active", "Chill")
                "custom_holo_core" -> Triple("Antigravity", "Zen", "Balanced")
                "ekko" -> Triple("Generative", "Active", "Active")
                "mel" -> Triple("Generative", "Zen", "Chill")
                "vesper" -> Triple("Generative", "Chill", "Zen")
                "roz" -> Triple("Static", "Zen", "Chill")
                "cosmic_singularity" -> Triple("Generative", "Zen", "Zen")
                "hinata" -> Triple("Static", "Idle", "Chill")
                "nezuko" -> Triple("Static", "Chill", "Emotional")
                "zerotwo" -> Triple("Static", "Emotional", "Active")
                "ignis" -> Triple("Static", "Active", "Emotional")
                "kaori" -> Triple("Generative", "Emotional", "Balanced")
                "knight" -> Triple("Static", "Zen", "Active")
                "orbi_navy" -> Triple("Generative", "Chill", "Chill")
                "orbi_pink" -> Triple("Generative", "Emotional", "Balanced")
                "sora" -> Triple("Static", "Active", "Balanced")
                "viper" -> Triple("Generative", "Idle", "Active")
                "jennie" -> Triple("Static", "Chill", "Chill")
                "menhera" -> Triple("Static", "Emotional", "Chill")
                else -> {
                    val cMode = if (themeName.contains("Cosmic") || themeName.contains("Cyber") || themeName.contains("Holo")) "Generative" else "Static"
                    when (archetype.uppercase()) {
                        "HYPERACTIVE" -> Triple(cMode, "Active", "Active")
                        "DYNAMIC_RUSHER" -> Triple(cMode, "Chill", "Active")
                        "COSMIC_FLOAT" -> Triple(cMode, "Zen", "Chill")
                        "ALOOF_CONFIDENT" -> Triple(cMode, "Chill", "Balanced")
                        "TIMID_CURIOUS" -> Triple(cMode, "Emotional", "Chill")
                        "METHODICAL_NAVIGATOR" -> Triple(cMode, "Zen", "Balanced")
                        "STOIC_WANDERER" -> Triple(cMode, "Idle", "Zen")
                        else -> Triple(cMode, "Chill", "Balanced")
                    }
                }
            }
            return ShellSettingsProfileKt(chatAiMode = chat, speechCadence = speech, physicalBehavior = phys)
        }
    }
}
