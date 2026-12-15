package com.ghostnshell.engine

import com.ghostnshell.mobile.ShellSizing
import java.io.File
import kotlin.math.roundToLong
import kotlin.math.sin

object AndroidUiLabHandlers {

    fun handleLabAndMcp(rt: AndroidHostRuntime, method: String, params: Map<String, Any?>, nowSec: Double): Any {
        return when (method) {
        "studio.get_state" -> rt.studio.toMap()
        "studio.reset" -> { rt.studio.reset(); rt.studio.toMap() }
        "studio.step1" -> {
            val traits = params.arr("personality_traits")?.mapNotNull { it as? String } ?: emptyList()
            rt.studio.step1(params.str("name"), params.str("description"), traits, params.str("bio"), params.str("speech_cadence", "Chill")).getOrThrow()
            rt.studio.toMap()
        }
        "studio.step2" -> {
            val imgs = params.arr("image_filenames")?.mapNotNull { it as? String } ?: emptyList()
            rt.studio.step2(imgs, params.optDouble("anchor_y")?.toFloat()).getOrThrow()
            rt.studio.toMap()
        }
        "studio.step3" -> {
            rt.studio.step3(params.str("pipeline", "STRIP_1XN")).getOrThrow()
            rt.studio.toMap()
        }
        "studio.step4" -> {
            val recs = params.arr("recipe_ids")?.mapNotNull { it as? String } ?: listOf("eat_popcorn")
            val rec = rt.studio.step4(recs).getOrThrow()
            rt.customShells[rec.id] = rec
            rt.catalog[rec.id] = rec
            rt.sim.scuffleBoard.getOrPut(rec.id) { linkedMapOf("wins" to 0, "losses" to 0, "items_collected" to 0) }
            rt.cascade.characterDefaults[rec.id] = AndroidHostRuntime.builtinCharacterProfile(rec.id, rec.behaviorArchetype, rec.themeName)
            rt.saveState()
            linkedMapOf("manifest" to rec.toMap(), "studio" to rt.studio.toMap(), "state" to rt.studio.toMap())
        }
        "studio.compile", "lab.studio.compile" -> {
            params.optStr("name")?.let { n ->
                rt.studio.reset()
                val traits = params.arr("personality_traits")?.mapNotNull { it as? String } ?: listOf("Creative")
                rt.studio.step1(n, params.str("description", "Studio shell"), traits, params.str("bio", ""), params.str("speech_cadence", "Chill")).getOrThrow()
            }
            val blobs = ArrayList<Pair<String, ByteArray>>()
            params.arr("reference_images")?.forEachIndexed { idx, raw ->
                @Suppress("UNCHECKED_CAST")
                val m = raw as? Map<String, Any?> ?: return@forEachIndexed
                val fn = m.str("filename", "ref_$idx.png")
                val bytes = m.optStr("bytes_base64")?.let { AndroidPersistence.decodeBase64Clean(it) }
                    ?: m.optStr("bytes_hex")?.let { AndroidPersistence.decodeHexClean(it) }
                    ?: m.optStr("file_path")?.let { runCatching { File(it).readBytes() }.getOrNull() }
                    ?: CharacterStudioKt.encodeRgbaPng(192, 64, idx)
                blobs.add(fn to bytes)
            }
            if (blobs.isEmpty()) blobs.add("studio_strip.png" to CharacterStudioKt.encodeRgbaPng(192, 64, 0))
            if (rt.studio.unlockedStep < 3) rt.studio.step2(blobs.map { it.first }, params.optDouble("anchor_y")?.toFloat()).getOrThrow()
            rt.studio.step3(params.str("pipeline", rt.studio.pipeline)).getOrThrow()
            val playable = rt.studio.step4(params.arr("recipe_ids")?.mapNotNull { it as? String } ?: listOf("eat_popcorn")).getOrThrow()
            val outDir = File(File(rt.dataDir ?: File(System.getProperty("java.io.tmpdir"), "ghostnshell_v2_studio"), "studio_shells"), playable.id)
            val compiled = rt.studio.compileSprites(blobs, outDir, playable)
            rt.customShells[playable.id] = playable
            rt.catalog[playable.id] = playable
            rt.sim.scuffleBoard.getOrPut(playable.id) { linkedMapOf("wins" to 0, "losses" to 0, "items_collected" to 0) }
            rt.cascade.characterDefaults[playable.id] = AndroidHostRuntime.builtinCharacterProfile(playable.id, playable.behaviorArchetype, playable.themeName)
            val spawned = if (params.bool("spawn", false)) rt.spawnShell(playable.id) else null
            rt.saveState()
            linkedMapOf("success" to true, "shell_id" to playable.id, "frames_sliced" to compiled["sliced_frame_count"], "manifest" to playable.toMap(), "compiled" to compiled, "compiled_sprites" to compiled["compiled_sprites"], "spawned_companion_id" to spawned, "catalog_count" to rt.catalog.size, "state" to rt.studio.toMap())
        }
        "genui.query" -> {
            val wid = params.str("widget_id")
            val forceVec = params.bool("force_vector_scan", false)
            val hash = if (forceVec || wid.isBlank()) 0L else GenUiEngineKt.wyhashStr(wid)
            val rawVec = params.arr("query_vector")
            val seed = params.numDouble("vector_seed", 0.42).toFloat()
            val qvec = if (rawVec != null && rawVec.size >= 128) {
                FloatArray(128) { i -> (rawVec[i] as? Number)?.toFloat() ?: 0f }
            } else {
                FloatArray(128) { i -> sin(seed + i * 0.071f) }
            }
            val t0 = System.nanoTime()
            val found = rt.genUi.queryComponent(hash, qvec)
            val elapsedUs = (System.nanoTime() - t0) / 1000.0
            val elapsedMs = elapsedUs / 1000.0
            linkedMapOf("elapsed_us" to ((elapsedUs * 1000.0).roundToLong() / 1000.0), "elapsed_ms" to ((elapsedMs * 10000.0).roundToLong() / 10000.0), "sla_under_0_2ms" to (elapsedMs < 0.2), "catalog_size" to rt.genUi.componentList.size, "component" to found?.toMap())
        }
        "genui.predownload", "genui_predownload" -> {
            val ids = ArrayList<String>()
            (params.arr("widget_ids") ?: params.arr("component_ids") ?: params.arr("bundle_ids") ?: params.arr("queries"))
                ?.mapNotNull { (it as? String)?.trim()?.takeIf { s -> s.isNotEmpty() } }
                ?.let { ids.addAll(it) }
            (params.optStr("bundle_id") ?: params.optStr("widget_id") ?: params.optStr("query"))
                ?.trim()?.takeIf { it.isNotEmpty() && !ids.contains(it) }?.let { ids.add(it) }
            val cached = rt.genUi.predownload(ids, params.optStr("tag"))
            linkedMapOf("success" to true, "cached_ids" to cached, "cached_components" to cached, "predownloaded_count" to cached.size, "total_predownloaded" to rt.genUi.predownloadedIds.size, "catalog_size" to rt.genUi.componentList.size)
        }
        "mcp.client_call" -> rt.mcpClient.execute(params.str("mcp_method", "tasks.list_tasks"), params.obj("mcp_params") ?: emptyMap())
        "mcp.configure_upstream" -> {
            val hdrs = params.obj("headers")?.mapValues { it.value?.toString().orEmpty() } ?: emptyMap()
            val ns = params.optStr("namespace")?.takeIf { it.isNotBlank() }
                ?: params.optStr("server")?.takeIf { it.isNotBlank() }
                ?: "*"
            val res = rt.mcpClient.configureUpstream(
                namespace = ns,
                urlOrCommand = params.optStr("url") ?: params.optStr("endpoint_url") ?: params.optStr("endpoint") ?: params.str("command"),
                transport = params.str("transport", "http"),
                headers = hdrs,
            )
            rt.saveState()
            res
        }
        "mcp.remove_upstream" -> {
            val ns = (params.optStr("namespace") ?: params.str("server", "*")).trim().lowercase().ifEmpty { "*" }
            rt.mcpClient.upstreams.remove(ns)
            rt.saveState()
            linkedMapOf("removed" to true, "namespace" to ns, "upstreams" to LinkedHashMap(rt.mcpClient.upstreams))
        }
        "mcp.get_upstreams", "mcp.list_upstreams" -> rt.mcpClient.listUpstreams()
        "checkpoint.save", "checkpoint_save" -> {
            rt.checkpointSeq += 1L
            rt.dataDir?.let { AndroidPersistence.appendWalRecord(File(it, "checkpoint.wal"), rt.checkpointSeq, mapOf("companions" to rt.sim.companions.size)) }
            rt.saveState()
            linkedMapOf("success" to true, "checkpoint_seq" to rt.checkpointSeq)
        }
        "checkpoint.status", "checkpoint.resume" -> linkedMapOf("success" to true, "resumed" to method.endsWith("resume"), "checkpoint_seq" to rt.checkpointSeq, "companion_count" to rt.sim.companions.size)
        else -> {
            val tool = if (method.startsWith("mcp.inbound")) (params.optStr("tool_name") ?: params.str("tool", "shell_list")) else method
            val tp = if (method.startsWith("mcp.inbound")) (params.obj("tool_params") ?: params.obj("params") ?: emptyMap()) else params
            val reqCid = tp.numInt("companion_id", -1)
            val reqSid = (tp.optStr("shell_id") ?: tp.optStr("target"))?.let { rt.canonicalizeShellId(it) }
            fun resolveTarget(): CompanionEntity? = when {
                reqCid >= 0 -> rt.sim.companions.firstOrNull { it.companionId == reqCid } ?: rt.sim.companions.firstOrNull()
                reqSid != null -> rt.sim.companions.firstOrNull { rt.canonicalizeShellId(it.shellId) == reqSid } ?: rt.sim.companions.firstOrNull()
                else -> rt.sim.companions.firstOrNull()
            }
            when (tool) {
                "shell_list" -> linkedMapOf("companions" to rt.sim.companions.map { linkedMapOf("companion_id" to it.companionId, "shell_id" to it.shellId, "x" to it.x, "y" to it.y) }, "count" to rt.sim.companions.size)
                "shell_get_state" -> {
                    val c = resolveTarget() ?: return linkedMapOf("success" to false, "error" to "No active companions")
                    val st = LinkedHashMap(rt.serializeCompanions(nowSec).first { (it["companion_id"] as? Int) == c.companionId })
                    st["success"] = true; st["lease_holder"] = c.leaseHolder; st["lease_priority"] = c.activeLeasePriority(nowSec)
                    st
                }
                "shell_takeover" -> {
                    val c = resolveTarget() ?: run { rt.spawnShell(reqSid ?: "antigravity"); rt.sim.companions.first() }
                    if (c.activeLeasePriority(nowSec) >= 3) return linkedMapOf("success" to false, "accepted" to false, "granted" to false, "error" to "Preempted by user grab")
                    c.leasePriority = 2
                    c.leaseHolder = tp.optStr("session_id") ?: tp.str("agent_id", "antigravity_agent")
                    c.leaseExpiresSec = nowSec + (tp.optDouble("ttl_secs") ?: tp.numDouble("ttl_seconds", 30.0))
                    tp.optStr("action")?.let { rt.setAction(c.companionId, it) }
                    linkedMapOf("success" to true, "accepted" to true, "granted" to true, "companion_id" to c.companionId, "shell_id" to c.shellId, "holder" to c.leaseHolder)
                }
                "shell_release" -> {
                    val c = resolveTarget()
                    if (c != null && c.activeLeasePriority(nowSec) < 3) { c.leasePriority = 0; c.leaseHolder = "" }
                    linkedMapOf("success" to true, "released" to true, "companion_id" to (c?.companionId ?: -1))
                }
                "shell_speak" -> {
                    val c = resolveTarget() ?: return linkedMapOf("success" to false, "error" to "No active companions")
                    if (c.activeLeasePriority(nowSec) >= 3) return linkedMapOf("success" to false, "error" to "Preempted by user grab")
                    if (c.isSnoozed || rt.cascade.doNotDisturb) {
                        return linkedMapOf(
                            "success" to true,
                            "spoken" to false,
                            "snoozed" to c.isSnoozed,
                            "suppressed_by_dnd" to rt.cascade.doNotDisturb,
                            "companion_id" to c.companionId,
                            "shell_id" to c.shellId,
                            "speech" to null,
                        )
                    }
                    val speech = tp.optStr("text") ?: tp.str("message")
                    c.speechText = speech
                    c.userInitiatedSpeech = false
                    c.ui.bubble.messageModalOpen = speech.isNotBlank()
                    if (tp.optBool("push_unread") == true && !c.ui.bubble.chatDialogOpen) {
                        c.ui.bubble.pushIncomingMessage(speech, nowSec)
                    }
                    linkedMapOf("success" to true, "spoken" to true, "companion_id" to c.companionId, "shell_id" to c.shellId, "speech" to speech)
                }
                "shell_act" -> {
                    val c = resolveTarget() ?: return linkedMapOf("success" to false, "error" to "No active companions")
                    if (c.activeLeasePriority(nowSec) >= 3) return linkedMapOf("success" to false, "error" to "Preempted by user grab")
                    val act = tp.optStr("action") ?: tp.optStr("action_name") ?: tp.str("action_id", "Wave")
                    val ok = rt.setAction(c.companionId, act, tp.numDouble("duration_secs", 4.5))
                    linkedMapOf("success" to ok, "playing" to ok, "companion_id" to c.companionId, "shell_id" to c.shellId, "action" to act)
                }
                "shell_move" -> {
                    val c = resolveTarget() ?: return linkedMapOf("success" to false, "moved" to false, "error" to "No active companions")
                    if (c.activeLeasePriority(nowSec) >= 3) return linkedMapOf("success" to false, "moved" to false, "error" to "Preempted by user grab")
                    val nx = ((tp.optDouble("x") ?: tp.optDouble("target_x"))?.toFloat() ?: c.x).coerceIn(16f, (rt.sim.screenWidth - 16f).coerceAtLeast(32f))
                    val ny = ((tp.optDouble("y") ?: tp.optDouble("target_y"))?.toFloat() ?: c.y).coerceIn(16f, rt.sim.screenHeight.toFloat().coerceAtLeast(32f))
                    c.facingLeft = nx < c.x; c.x = nx; c.y = ny; c.ui.shellX = nx; c.ui.shellY = ny
                    rt.sim.syncDirectBuffer()
                    linkedMapOf("success" to true, "moved" to true, "companion_id" to c.companionId, "shell_id" to c.shellId, "x" to c.x, "y" to c.y)
                }
                "shell_set_name" -> AndroidRpcDelegates.handleSwarm(rt, "swarm.set_character_name", tp, nowSec) { s, x -> rt.spawnShell(s, x) }
                "shell_get_name" -> AndroidRpcDelegates.handleSwarm(rt, "swarm.get_character_name", tp, nowSec) { s, x -> rt.spawnShell(s, x) }
                else -> linkedMapOf("success" to true, "tool" to tool)
            }
        }
        }
    }

    private fun enforceSingleActiveCompanion(rt: AndroidHostRuntime, activeCompanionId: Int, nowSec: Double) {
        for (other in rt.sim.companions) {
            if (other.companionId != activeCompanionId && (other.ui.hasAnyOpenChrome() || other.speechText.isNotBlank())) {
                other.ui.closeAllUi(nowSec, triggerSnooze = false)
                other.speechText = ""
                other.userInitiatedSpeech = false
            }
        }
    }

    private fun companionBubbleVisible(rt: AndroidHostRuntime, c: CompanionEntity?, nowSec: Double): Boolean {
        if (c == null || rt.cascade.doNotDisturb) return false
        val isMain = rt.sim.companions.firstOrNull()?.companionId == c.companionId
        if (rt.cascade.resolveEffective(c.shellId, isMain).chatDisplayMode == "HideChatBubble") return false
        return c.ui.bubble.isVisible(
            nowSec = nowSec,
            isSnoozed = c.isSnoozed,
            buttonTrayOpen = c.ui.buttonTrayOpen,
            expandedPanelOpen = c.ui.expandedPanelOpen,
            isDragging = c.ui.isDragging,
            isHovered = c.ui.isHovered,
            doNotDisturb = rt.cascade.doNotDisturb,
        )
    }

    fun handleUi(rt: AndroidHostRuntime, method: String, params: Map<String, Any?>, nowSec: Double): Any {
        val cid = params.numInt("companion_id", 1)
        val c = rt.sim.companions.firstOrNull { it.companionId == cid } ?: rt.sim.companions.firstOrNull()
        return when (method) {
            "ui.pointer_down" -> {
                val x = params.numDouble("x", 0.0).toFloat()
                val y = params.numDouble("y", 0.0).toFloat()
                c?.apply {
                    ui.shellX = this.x
                    ui.shellY = this.y
                    ui.onPointerDown(x, y)
                    if (!isSnoozed) {
                        haltLocomotionForAttention()
                        rt.sim.syncDirectBuffer()
                    }
                }
                linkedMapOf("ok" to true)
            }
            "ui.pointer_move" -> {
                val x = params.numDouble("x", 0.0).toFloat()
                val y = params.numDouble("y", 0.0).toFloat()
                c?.apply {
                    val entered = ui.onPointerMove(x, y, 1f / 60f, isPinned = isPinned && !isSnoozed)
                    if (entered) {
                        if (isSnoozed) wakeFromSnooze()
                        speechText = ""
                    }
                    if (ui.isDragging && !isPinned) {
                        leasePriority = 3
                        this.x = params.optDouble("world_x")?.toFloat() ?: ui.shellX
                        this.y = params.optDouble("world_y")?.toFloat() ?: ui.shellY
                        rt.sim.syncDirectBuffer()
                    }
                }
                linkedMapOf(
                    "is_dragging" to (c?.ui?.isDragging ?: false),
                    "x" to (c?.x ?: x),
                    "y" to (c?.y ?: y),
                    "is_snoozed" to (c?.isSnoozed ?: false),
                    "is_pinned" to (c?.isPinned ?: false),
                )
            }
            "ui.pointer_up" -> {
                val wasDragging = c?.ui?.isDragging == true
                if (!wasDragging && c?.isSnoozed == true) {
                    c.ui.dragStartPos = null
                    c.ui.pinnedExceededTapSlop = false
                    c.wakeFromSnooze()
                    rt.sim.syncDirectBuffer()
                    return linkedMapOf(
                        "event" to "CompanionWoken",
                        "button_tray_open" to false,
                        "expanded_panel_open" to false,
                        "expanded_mode" to null,
                        "chat_open" to false,
                        "message_modal_open" to false,
                        "draft_text" to c.ui.bubble.draftText,
                        "unread_count" to c.ui.bubble.unreadMessageCount,
                        "bubble_visible" to false,
                        "snooze_k" to c.ui.bubble.k,
                        "snooze_until" to c.ui.bubble.snoozeUntil,
                        "is_snoozed" to false,
                        "snooze_zzz_visible" to false,
                        "snooze_zzz_remaining_ms" to 0L,
                        "is_pinned" to false,
                        "speech" to null,
                    )
                }
                if (c != null) {
                    val isMain = rt.sim.companions.firstOrNull()?.companionId == c.companionId
                    c.ui.autoOpenChatOnUnread = rt.cascade.resolveEffective(c.shellId, isMain).chatDisplayMode == "ShowChatMessage"
                }
                val pendingBefore = c?.ui?.bubble?.pendingUnreadText.orEmpty()
                val ev = c?.ui?.onPointerUp(nowSec) ?: "UiClosed"
                if (wasDragging && c != null) {
                    val (hx, hy) = c.ui.dragHistory.averageVelocity()
                    val cancelled = params.bool("cancelled", false)
                    val vx = if (cancelled) 0f else (params.optDouble("vx")?.toFloat() ?: hx)
                    val vy = if (cancelled) 0f else (params.optDouble("vy")?.toFloat() ?: hy)
                    rt.releaseDrag(c.companionId, vx, vy)
                } else if (c != null) {
                    when (ev) {
                        "SwitchedToTray" -> {
                            c.speechText = ""
                            c.userInitiatedSpeech = false
                            c.haltLocomotionForAttention()
                            rt.sim.syncDirectBuffer()
                            enforceSingleActiveCompanion(rt, c.companionId, nowSec)
                        }
                        "UiClosed" -> {
                            c.speechText = ""
                            c.userInitiatedSpeech = false
                        }
                        "TrayOpened" -> {
                            c.haltLocomotionForAttention()
                            rt.sim.syncDirectBuffer()
                            enforceSingleActiveCompanion(rt, c.companionId, nowSec)
                        }
                        "MessageOpened" -> {
                            if (pendingBefore.isNotBlank() && !rt.cascade.doNotDisturb) {
                                c.speechText = pendingBefore
                            }
                            c.haltLocomotionForAttention()
                            rt.sim.syncDirectBuffer()
                            enforceSingleActiveCompanion(rt, c.companionId, nowSec)
                        }
                    }
                }
                linkedMapOf(
                    "event" to ev,
                    "button_tray_open" to (c?.ui?.buttonTrayOpen ?: false),
                    "expanded_panel_open" to (c?.ui?.expandedPanelOpen ?: false),
                    "expanded_mode" to c?.ui?.expandedMode,
                    "chat_open" to (c?.ui?.bubble?.chatDialogOpen ?: false),
                    "message_modal_open" to (c?.ui?.bubble?.messageModalOpen ?: false),
                    "draft_text" to (c?.ui?.bubble?.draftText ?: ""),
                    "unread_count" to if (rt.cascade.doNotDisturb) 0 else (c?.ui?.bubble?.unreadMessageCount ?: 0),
                    "bubble_visible" to companionBubbleVisible(rt, c, nowSec),
                    "snooze_k" to (c?.ui?.bubble?.k ?: 0),
                    "snooze_until" to (c?.ui?.bubble?.snoozeUntil ?: 0.0),
                    "is_snoozed" to (c?.isSnoozed ?: false),
                    "snooze_zzz_visible" to (c?.isSnoozeZzzVisible(nowSec) ?: false),
                    "snooze_zzz_remaining_ms" to (c?.snoozeZzzRemainingMs(nowSec) ?: 0L),
                    "is_pinned" to (c?.isPinned ?: false),
                    "speech" to c?.speechText?.takeIf { it.isNotBlank() && !c.isSnoozed && (!rt.cascade.doNotDisturb || c.userInitiatedSpeech) },
                )
            }
            "ui.bubble_click" -> {
                val opened = if (c != null && !c.isSnoozed && !rt.cascade.doNotDisturb) {
                    enforceSingleActiveCompanion(rt, c.companionId, nowSec)
                    val promoted = c.ui.bubble.acknowledgeUnreadToMessage()
                    if (promoted.isNotBlank()) {
                        c.speechText = promoted
                    }
                    c.ui.buttonTrayOpen = false
                    c.ui.expandedMode = null
                    c.haltLocomotionForAttention()
                    rt.sim.syncDirectBuffer()
                    true
                } else {
                    false
                }
                linkedMapOf(
                    "message_opened" to opened,
                    "chat_opened" to false,
                    "message_modal_open" to (opened && (c?.ui?.bubble?.messageModalOpen ?: false)),
                    "chat_open" to false,
                    "unread_count" to if (rt.cascade.doNotDisturb) 0 else (c?.ui?.bubble?.unreadMessageCount ?: 0),
                    "button_tray_open" to (c?.ui?.buttonTrayOpen ?: false),
                    "expanded_panel_open" to (c?.ui?.expandedPanelOpen ?: false),
                    "expanded_mode" to c?.ui?.expandedMode,
                    "bubble_visible" to false,
                    "snooze_k" to (c?.ui?.bubble?.k ?: 0),
                    "speech" to c?.speechText?.takeIf { it.isNotBlank() && !c.isSnoozed && !rt.cascade.doNotDisturb },
                )
            }
            "ui.push_message" -> {
                if (c == null || c.isSnoozed || rt.cascade.doNotDisturb) {
                    return linkedMapOf(
                        "unread_count" to 0,
                        "chat_open" to (c?.ui?.bubble?.chatDialogOpen ?: false),
                        "message_modal_open" to (c?.ui?.bubble?.chatDialogOpen == true),
                        "bubble_visible" to false,
                        "is_snoozed" to (c?.isSnoozed ?: false),
                        "suppressed_by_snooze" to (c?.isSnoozed ?: false),
                        "suppressed_by_dnd" to rt.cascade.doNotDisturb,
                        "speech" to null,
                    )
                }
                val isMain = rt.sim.companions.firstOrNull()?.companionId == c.companionId
                val effDm = rt.cascade.resolveEffective(c.shellId, isMain).chatDisplayMode
                if (effDm == "HideChatBubble" && !c.ui.bubble.chatDialogOpen) {
                    c.ui.bubble.unreadMessageCount = 0
                    c.ui.bubble.pendingUnreadText = ""
                    c.ui.bubble.messageModalOpen = false
                    c.speechText = ""
                    return linkedMapOf(
                        "unread_count" to 0,
                        "chat_open" to false,
                        "message_modal_open" to false,
                        "bubble_visible" to false,
                        "speech" to null,
                    )
                }
                c.ui.autoOpenChatOnUnread = effDm == "ShowChatMessage"
                val msg = params.optStr("message") ?: params.str("text", "")
                when {
                    c.ui.bubble.chatDialogOpen -> {
                        if (msg.isNotBlank()) {
                            c.speechText = msg
                            c.userInitiatedSpeech = false
                        }
                        c.ui.bubble.messageModalOpen = true
                        c.ui.bubble.unreadMessageCount = 0
                        c.ui.bubble.pendingUnreadText = ""
                    }
                    c.ui.autoOpenChatOnUnread && !c.ui.isDragging -> {
                        enforceSingleActiveCompanion(rt, c.companionId, nowSec)
                        c.ui.bubble.pushIncomingMessage(msg, nowSec)
                        val promoted = c.ui.bubble.acknowledgeUnreadToMessage().ifBlank { msg }
                        if (promoted.isNotBlank()) {
                            c.speechText = promoted
                            c.userInitiatedSpeech = false
                        }
                        c.ui.bubble.messageModalOpen = true
                        c.ui.buttonTrayOpen = false
                        c.ui.expandedMode = null
                    }
                    else -> {
                        c.ui.bubble.pushIncomingMessage(msg, nowSec)
                    }
                }
                linkedMapOf(
                    "unread_count" to c.ui.bubble.unreadMessageCount,
                    "chat_open" to c.ui.bubble.chatDialogOpen,
                    "message_modal_open" to c.ui.bubble.messageModalOpen,
                    "bubble_visible" to companionBubbleVisible(rt, c, nowSec),
                    "speech" to c.speechText.takeIf { it.isNotBlank() },
                )
            }
            "ui.companion_control" -> {
                val cmd = params.optStr("command") ?: params.optStr("control") ?: params.str("action", "set_action")
                var transformedTo: String? = null
                if (c != null) {
                    val isMain = rt.sim.companions.firstOrNull()?.companionId == c.companionId
                    when (cmd) {
                        "set_action" -> {
                            val act = params.optStr("action") ?: params.str("action_id", "Stand")
                            val prevShell = c.shellId
                            rt.setAction(c.companionId, act, params.numDouble("duration_secs", 5.0))
                            if (c.shellId != prevShell) transformedTo = c.shellId
                        }
                        "signature", "transform_gear5", "transform_ghostshell", "deploy_into_shell", "eject_ghost" -> {
                            if (c.isSnoozed) c.wakeFromSnooze()
                            val reqTarget = when (cmd) {
                                "deploy_into_shell" -> "ghostshell"
                                "eject_ghost" -> "ghostshell_ghost"
                                else -> params.optStr("target_shell_id")?.let { rt.canonicalizeShellId(it) }
                            }
                            val prevShell = c.shellId
                            val actionToTrigger = when {
                                reqTarget == "ghostshell" || cmd == "deploy_into_shell" -> "deploy_into_shell"
                                reqTarget == "ghostshell_ghost" || cmd == "eject_ghost" -> "eject_ghost"
                                c.shellId in setOf("ghostshell_ghost", "ghostshell_ghost_shimeji") -> "deploy_into_shell"
                                c.shellId in setOf("ghostshell", "ghostshell_shimeji") -> "eject_ghost"
                                c.shellId.contains("luffy") -> "gear_5_transform"
                                else -> rt.catalog[c.shellId]?.specialActionName ?: "Cheer"
                            }
                            if (reqTarget != null && prevShell == reqTarget) {
                                c.currentActionName = actionToTrigger
                                c.actionUntilSec = nowSec + 3.0
                                transformedTo = prevShell
                            } else if (rt.setAction(c.companionId, actionToTrigger, 3.0) && c.shellId != prevShell) {
                                transformedTo = c.shellId
                                rt.saveState()
                            }
                        }
                        "dismiss", "despawn" -> {
                            val targetCid = c.companionId
                            rt.sim.companions.removeAll { it.companionId == targetCid }
                            rt.conversationTurns.remove(targetCid)
                            rt.sim.syncDirectBuffer()
                            rt.saveState()
                            return linkedMapOf("ok" to true, "companion_id" to targetCid, "dismissed" to true)
                        }
                        "center" -> {
                            c.wakeFromSnooze()
                            c.x = rt.sim.screenWidth * 0.5f
                            c.y = rt.sim.groundY()
                            c.vx = 0f
                            c.vy = 0f
                            c.isClimbing = false
                            c.isGrounded = true
                            c.ui.buttonTrayOpen = false
                            c.ui.expandedMode = null
                            rt.sim.applySquashImpulse(c.companionId, 0.2f)
                            rt.sim.syncDirectBuffer()
                        }
                        "pin" -> {
                            if (c.isSnoozed) c.wakeFromSnooze()
                            c.isPinned = params.optBool("pinned") ?: !c.isPinned
                            if (c.isPinned) {
                                c.vx = 0f
                                c.vy = 0f
                                if (!c.isClimbing) c.currentActionName = "Sit"
                            }
                            rt.sim.syncDirectBuffer()
                        }
                        "snooze" -> {
                            val en = params.optBool("snoozed") ?: params.optBool("enabled") ?: !c.isSnoozed
                            if (en) {
                                c.enterSilentSnooze(nowSec, rt.sim.groundY())
                            } else {
                                c.wakeFromSnooze()
                            }
                            rt.sim.syncDirectBuffer()
                        }
                        "wake" -> {
                            c.wakeFromSnooze()
                            rt.sim.syncDirectBuffer()
                        }
                        "tickle" -> {
                            c.wakeFromSnooze()
                            c.vy = -260f
                            c.isGrounded = false
                            c.currentActionName = "Cheer"
                            c.actionUntilSec = nowSec + 2.4
                            if (!rt.cascade.doNotDisturb) {
                                c.speechText = rt.catalog[c.shellId]?.quote ?: "Hehe, that tickles!"
                                c.userInitiatedSpeech = false
                                c.ui.bubble.messageModalOpen = true
                            }
                            rt.sim.applySquashImpulse(c.companionId, 0.26f)
                            rt.sim.syncDirectBuffer()
                        }
                        "toggle_dnd", "set_dnd", "do_not_disturb" -> {
                            val nextDnd = params.optBool("do_not_disturb") ?: params.optBool("enabled") ?: !rt.cascade.doNotDisturb
                            rt.cascade.doNotDisturb = nextDnd
                            if (nextDnd) {
                                for (comp in rt.sim.companions) {
                                    comp.speechText = ""
                                    comp.userInitiatedSpeech = false
                                    comp.ui.bubble.clearForDoNotDisturb()
                                }
                            }
                            rt.saveState()
                        }
                        "set_size", "set_scale" -> {
                            val rawScale = params.optDouble("size_scale") ?: params.numDouble("scale", ShellSizing.DEFAULT.toDouble())
                            val sc = rawScale.toFloat().coerceIn(0.01f, 2.50f)
                            c.explicitSizeOverride = sc
                            c.sizeScale = sc
                            if (cmd == "set_size" || params.bool("persist_per_shell", false)) {
                                if (isMain && !params.bool("persist_per_shell", false)) {
                                    rt.cascade.primarySizeScale = sc
                                } else {
                                    rt.cascade.perShellSizeScales[rt.canonicalizeShellId(c.shellId)] = sc
                                }
                                rt.saveState()
                            }
                            rt.sim.syncDirectBuffer()
                        }
                        "toggle_shell_lighting", "toggle_lighting" -> {
                            val norm = rt.canonicalizeShellId(c.shellId)
                            val cur = rt.cascade.isShellLightingEnabled(norm, rt.perfMode.isLightingActive())
                            rt.cascade.perShellLightingOverrides[norm] = params.optBool("enabled") ?: !cur
                            rt.saveState()
                        }
                        "drop_item" -> {
                            val iid = rt.nextItemId++
                            val x = params.optDouble("x")?.toFloat() ?: c.x
                            val y = params.optDouble("y")?.toFloat() ?: (c.y - 120f).coerceAtLeast(80f)
                            val rawType = params["item_type"]
                            val itemType = when (rawType) {
                                is Number -> when (rawType.toInt()) {
                                    0 -> "coin"
                                    1 -> "meat"
                                    2 -> "cake"
                                    else -> "food"
                                }
                                is String -> when (rawType.lowercase()) {
                                    "coin" -> "coin"
                                    "meat" -> "meat"
                                    "cake", "shortcake" -> "cake"
                                    "treat", "food" -> "food"
                                    else -> rawType
                                }
                                else -> "meat"
                            }
                            rt.sim.items.add(WorldItemKt(iid, itemType, x, y))
                            if (!params.bool("keep_tray_open", false)) {
                                c.ui.buttonTrayOpen = false
                                c.ui.expandedMode = null
                            }
                        }
                        "open_reply", "open_chat" -> {
                            val open = params.bool("open", true)
                            if (open) {
                                if (c.isSnoozed) c.wakeFromSnooze()
                                enforceSingleActiveCompanion(rt, c.companionId, nowSec)
                                val promoted = c.ui.bubble.openReplyComposer()
                                if (promoted.isNotBlank()) c.speechText = promoted
                                c.ui.bubble.chatDialogOpen = true
                                c.ui.bubble.messageModalOpen = true
                                c.ui.buttonTrayOpen = false
                                c.ui.expandedMode = null
                                c.haltLocomotionForAttention()
                                rt.sim.syncDirectBuffer()
                            } else {
                                c.ui.bubble.chatDialogOpen = false
                            }
                        }
                        "close_chat" -> {
                            c.ui.bubble.chatDialogOpen = false
                        }
                        "close_message" -> {
                            c.ui.bubble.messageModalOpen = false
                            c.ui.bubble.chatDialogOpen = false
                            c.speechText = ""
                            c.userInitiatedSpeech = false
                        }
                        "set_draft" -> {
                            c.ui.bubble.draftText = params.optStr("text") ?: params.str("draft", "")
                        }
                        "set_expanded_mode" -> {
                            if (c.isSnoozed) c.wakeFromSnooze()
                            enforceSingleActiveCompanion(rt, c.companionId, nowSec)
                            c.ui.expandedMode = ShellUiStateMachineKt.normalizeExpandedMode(
                                params.optStr("mode") ?: params.optStr("expanded_mode"),
                            )
                            c.ui.buttonTrayOpen = true
                            c.ui.bubble.chatDialogOpen = false
                            c.haltLocomotionForAttention()
                            rt.sim.syncDirectBuffer()
                        }
                        "set_expanded_panel" -> {
                            val open = params.bool("open", true)
                            if (open) {
                                if (c.isSnoozed) c.wakeFromSnooze()
                                enforceSingleActiveCompanion(rt, c.companionId, nowSec)
                                c.ui.expandedMode = ShellUiStateMachineKt.normalizeExpandedMode(params.optStr("mode")) ?: "settings"
                                c.ui.buttonTrayOpen = true
                                c.ui.bubble.chatDialogOpen = false
                                c.haltLocomotionForAttention()
                                rt.sim.syncDirectBuffer()
                            } else {
                                c.ui.expandedMode = null
                            }
                        }
                        "hover_notif" -> {
                            val hov = params.optBool("hovered") ?: params.bool("enabled", true)
                            c.ui.isNotifHovered = hov && !c.isSnoozed && !c.ui.isDragging
                            if (!c.isSnoozed && hov) {
                                c.ui.bubble.applyHoverNotifGrace(nowSec)
                                c.haltLocomotionForAttention()
                                rt.sim.syncDirectBuffer()
                            }
                        }
                        "set_hovered", "hover", "hover_shell" -> {
                            val hov = params.optBool("hovered") ?: params.bool("enabled", true)
                            c.ui.isHovered = hov && !c.isSnoozed && !c.ui.isDragging
                            if (c.ui.isHovered) {
                                if (c.ui.bubble.unreadMessageCount > 0) {
                                    c.ui.bubble.applyHoverNotifGrace(nowSec)
                                }
                                c.haltLocomotionForAttention()
                                rt.sim.syncDirectBuffer()
                            }
                        }
                        "close_ui" -> {
                            c.ui.closeAllUi(nowSec, triggerSnooze = true)
                            c.speechText = ""
                            c.userInitiatedSpeech = false
                        }
                    }
                }
                val effLighting = c?.let {
                    rt.cascade.isShellLightingEnabled(rt.canonicalizeShellId(it.shellId), rt.perfMode.isLightingActive())
                } ?: true
                linkedMapOf(
                    "ok" to true,
                    "companion_id" to (c?.companionId ?: cid),
                    "shell_id" to (c?.shellId ?: ""),
                    "transformed_to" to transformedTo,
                    "size_scale" to (c?.sizeScale ?: ShellSizing.DEFAULT),
                    "is_pinned" to (c?.isPinned ?: false),
                    "is_snoozed" to (c?.isSnoozed ?: false),
                    "do_not_disturb" to rt.cascade.doNotDisturb,
                    "snooze_zzz_visible" to (c?.isSnoozeZzzVisible(nowSec) ?: false),
                    "snooze_zzz_remaining_ms" to (c?.snoozeZzzRemainingMs(nowSec) ?: 0L),
                    "lighting_enabled" to effLighting,
                    "speech" to c?.speechText?.takeIf { it.isNotBlank() && !c.isSnoozed && (!rt.cascade.doNotDisturb || c.userInitiatedSpeech) },
                    "action" to (c?.currentActionName ?: "Stand"),
                    "button_tray_open" to (c?.ui?.buttonTrayOpen ?: false),
                    "expanded_panel_open" to (c?.ui?.expandedPanelOpen ?: false),
                    "expanded_mode" to c?.ui?.expandedMode,
                    "chat_open" to (c?.ui?.bubble?.chatDialogOpen ?: false),
                    "message_modal_open" to (c?.ui?.bubble?.messageModalOpen ?: false),
                    "draft_text" to (c?.ui?.bubble?.draftText ?: ""),
                    "unread_count" to if (rt.cascade.doNotDisturb) 0 else (c?.ui?.bubble?.unreadMessageCount ?: 0),
                    "bubble_visible" to companionBubbleVisible(rt, c, nowSec),
                    "snooze_k" to (c?.ui?.bubble?.k ?: 0),
                )
            }
            else -> {
                val act = params.str("action", "status")
                when (act) {
                    "mic_toggle" -> rt.multimodal.micListening = params.optBool("listening") ?: !rt.multimodal.micListening
                    "mic_set" -> rt.multimodal.micListening = params.bool("listening")
                    "mic_transcribed", "mic_transcribe" -> { rt.multimodal.micListening = false; rt.multimodal.lastTranscript = params.str("text") }
                    "clear_attachments" -> rt.multimodal.attachments.clear()
                    "attach_file" -> {
                        val rawPreview = params.optStr("preview_base64") ?: params.optStr("base64")
                        val explicitMime = params.optStr("mime_type")?.trim()?.takeIf { it.isNotEmpty() }
                        val inferredMime = explicitMime?.takeIf { !it.equals("application/octet-stream", ignoreCase = true) }
                            ?: rawPreview?.let { AiProviderHttpHelper.extractMimeFromDataUri(it) }
                            ?: explicitMime
                            ?: "image/png"
                        val cleanPreview = rawPreview?.let { AiProviderHttpHelper.sanitizeBase64Payload(it, 1_048_576) }
                        rt.multimodal.attachments.add(linkedMapOf("seq" to rt.multimodal.nextMediaSeq++, "filename" to params.str("filename", "attach.png"), "mime_type" to inferredMime, "byte_size" to params.numInt("byte_size", 1024), "preview_base64" to cleanPreview))
                    }
                    "screenshot", "capture_screenshot" -> {
                        val cleanJpeg = (params.optStr("base64_jpeg") ?: params.optStr("data_url") ?: params.optStr("preview_base64"))?.let { AiProviderHttpHelper.sanitizeBase64Payload(it, 1_048_576) }
                        rt.multimodal.screenshots.add(linkedMapOf("seq" to rt.multimodal.nextMediaSeq++, "id" to (rt.multimodal.screenshots.size + 1), "width" to params.numInt("width", rt.sim.screenWidth), "height" to params.numInt("height", rt.sim.screenHeight), "base64_jpeg" to cleanJpeg))
                    }
                    "screen_recording", "record_screen" -> rt.multimodal.recordings.add(linkedMapOf("id" to (rt.multimodal.recordings.size + 1), "duration_secs" to params.numDouble("duration_secs", 5.0), "byte_size" to params.numInt("byte_size", 64000)))
                    "live_screenshare", "screenshare_frame" -> {
                        rt.multimodal.screenshareActive = params.bool("active", true)
                        rt.multimodal.screenshareStreamId = params.str("stream_id", "display_primary")
                        rt.multimodal.screenshareFps = params.numInt("fps", 5)
                        params.optStr("dhash_hex")?.toULongOrNull(16)?.let { rt.multimodal.lastFrameDHash = it.toLong() }
                        params.optStr("base64_jpeg")?.let { AiProviderHttpHelper.sanitizeBase64Payload(it, 1_048_576) }?.takeIf { it.isNotEmpty() }?.let {
                            rt.multimodal.screenshots.add(linkedMapOf("seq" to rt.multimodal.nextMediaSeq++, "id" to (rt.multimodal.screenshots.size + 1), "base64_jpeg" to it))
                        }
                    }
                }
                while (rt.multimodal.screenshots.size > 4) rt.multimodal.screenshots.removeAt(0)
                rt.multimodal.toSummaryMap()
            }
        }
    }
}
