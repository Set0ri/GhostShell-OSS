package com.ghostnshell.engine

object AndroidRpcDelegates {

    fun handleSwarm(
        rt: AndroidHostRuntime,
        method: String,
        params: Map<String, Any?>,
        nowSec: Double,
        findOrSpawn: (String, Float) -> Int,
    ): Any = when (method) {
        "swarm.trigger_duel" -> {
            val act = params.str("action", "expelliarmus")
            val dracoShell = if (params.str("draco_variant") in listOf("draco_24fps", "female")) "draco_24fps" else "draco"
            val duel = SwarmInteractionsData.resolveDuel(act) ?: throw IllegalArgumentException("Unsupported duel '$act'")
            val hid = findOrSpawn("harry", 320f)
            val did = findOrSpawn(dracoShell, 620f)
            rt.sim.companions.firstOrNull { it.companionId == hid }?.apply {
                facingLeft = false
                if (!isSnoozed && !rt.cascade.doNotDisturb) {
                    speechText = duel.getValue("actor_dialogue")
                    userInitiatedSpeech = false
                    ui.bubble.messageModalOpen = true
                }
            }
            rt.sim.companions.firstOrNull { it.companionId == did }?.apply {
                facingLeft = true
                if (!isSnoozed && !rt.cascade.doNotDisturb) {
                    speechText = duel.getValue("partner_dialogue")
                    userInitiatedSpeech = false
                    ui.bubble.messageModalOpen = true
                }
            }
            rt.setAction(hid, duel.getValue("actor_action"))
            rt.setAction(did, duel.getValue("partner_action"))
            linkedMapOf("success" to true, "harry_id" to hid, "draco_id" to did, "draco_variant" to dracoShell, "duel" to duel)
        }
        "swarm.advance_couple_stage" -> {
            val dracoShell = if (params.str("draco_variant") in listOf("draco_24fps", "female")) "draco_24fps" else "draco"
            val hid = findOrSpawn("harry", 340f)
            val did = findOrSpawn(dracoShell, 620f)
            val nextIdx = if (params.bool("wrap", false)) {
                (rt.sim.coupleStageIndex + 1).mod(8)
            } else {
                if (rt.sim.coupleStageIndex < 0) 0 else minOf(7, rt.sim.coupleStageIndex + 1)
            }
            rt.sim.coupleStageIndex = nextIdx
            rt.sim.coupleActive = true
            val stageName = ShellCatalogData.COUPLE_STAGES[nextIdx]
            val hEnt = rt.sim.companions.firstOrNull { it.companionId == hid }
            val dEnt = rt.sim.companions.firstOrNull { it.companionId == did }
            if (hEnt != null && dEnt != null) {
                val mid = (hEnt.x + dEnt.x) * 0.5f
                hEnt.x += (mid - hEnt.x) * 0.35f
                dEnt.x += (mid - dEnt.x) * 0.35f
                hEnt.facingLeft = hEnt.x > dEnt.x
                dEnt.facingLeft = dEnt.x > hEnt.x
            }
            rt.setAction(hid, stageName)
            rt.setAction(did, stageName)
            linkedMapOf("stage_index" to nextIdx, "stage_name" to stageName, "harry_id" to hid, "draco_id" to did, "draco_variant" to dracoShell)
        }
        "swarm.spawn_luffy_pair" -> {
            val partner = rt.canonicalizeShellId(params.str("partner_id", "zoro"))
            if (!rt.catalog.containsKey(partner)) throw IllegalArgumentException("Unknown companion '$partner'")
            val lid = findOrSpawn("luffy", 380f)
            val pid = findOrSpawn(partner, 520f)
            val (lLine, pLine) = SwarmInteractionsData.luffyPairDialogue(partner)
            rt.sim.companions.firstOrNull { it.companionId == lid }?.apply {
                x = 380f
                facingLeft = false
                if (!isSnoozed && !rt.cascade.doNotDisturb) {
                    speechText = lLine
                    userInitiatedSpeech = false
                    ui.bubble.messageModalOpen = true
                }
            }
            rt.sim.companions.firstOrNull { it.companionId == pid }?.apply {
                x = 520f
                facingLeft = true
                if (!isSnoozed && !rt.cascade.doNotDisturb) {
                    speechText = pLine
                    userInitiatedSpeech = false
                    ui.bubble.messageModalOpen = true
                }
            }
            rt.sim.syncDirectBuffer()
            linkedMapOf("success" to true, "luffy_id" to lid, "partner_id" to pid, "partner_shell" to partner, "luffy_dialogue" to lLine, "partner_dialogue" to pLine)
        }
        "swarm.trigger_bump" -> {
            val idA = findOrSpawn(params.str("shell_a", "luffy"), 490f)
            val idB = findOrSpawn(params.str("shell_b", "zoro"), 508f)
            val bumpY = (rt.sim.groundY() - 56f).coerceAtLeast(48f)
            val beforeBumps = rt.sim.totalBumps
            val cA = rt.sim.companions.first { it.companionId == idA }.apply { x = 492f; y = bumpY; vx = 180f; vy = 0f; facingLeft = false }
            val cB = rt.sim.companions.first { it.companionId == idB }.apply { x = 508f; y = bumpY; vx = -180f; vy = 0f; facingLeft = true }
            rt.tick(1f / 60f)
            if (!cA.isSnoozed && !rt.cascade.doNotDisturb) {
                cA.speechText = "Whoa—watch it!"
                cA.userInitiatedSpeech = false
                cA.ui.bubble.messageModalOpen = true
            }
            if (!cB.isSnoozed && !rt.cascade.doNotDisturb) {
                cB.speechText = "Oof! Spring recoil!"
                cB.userInitiatedSpeech = false
                cB.ui.bubble.messageModalOpen = true
            }
            linkedMapOf("bumped" to (rt.sim.totalBumps > beforeBumps && cA.vx < 0f && cB.vx > 0f), "id_a" to idA, "id_b" to idB, "post_vx_a" to cA.vx, "post_vx_b" to cB.vx)
        }
        "swarm.spawn_straw_hats" -> {
            val layout = params.str("layout", "Line")
            val cx = params.numDouble("center_x", rt.sim.screenWidth * 0.5).toFloat()
            val gy = params.numDouble("ground_y", rt.sim.groundY().toDouble()).toFloat()
            val slots = rt.sim.computeStrawHatFormation(layout, cx, gy)
            for (slot in slots) {
                val sid = slot["companion_id"] as String
                val tx = (slot["target_x"] as Number).toFloat()
                val ty = (slot["target_y"] as Number).toFloat()
                val cid = findOrSpawn(sid, tx)
                rt.sim.companions.firstOrNull { it.companionId == cid }?.apply { x = tx; y = ty }
            }
            rt.sim.syncDirectBuffer()
            linkedMapOf("slots" to slots, "count" to slots.size)
        }
        "swarm.substitute_macro" -> {
            val tpl = params.str("template", "Hello {{user}}, {{char}} sees {{target}}!")
            val cVal = params.str("char", "Aria")
            val uVal = params.optStr("user") ?: rt.cascade.userDisplayName
            val tVal = params.str("target", "Draco")
            val rendered = SafeLinearMacroEngineKt.substitute(tpl, mapOf("char" to cVal, "character_name" to cVal, "user" to uVal, "user_name" to uVal, "target" to tVal))
            linkedMapOf("rendered" to rendered)
        }
        "swarm.set_character_name" -> {
            val aiId = params.str("ai_id").trim()
            val userId = params.str("human_user_id").trim()
            val nick = params.str("nickname").trim()
            if (aiId.isEmpty() || userId.isEmpty() || nick.isEmpty()) throw IllegalArgumentException("ai_id, human_user_id, and nickname required")
            rt.sim.setCharacterName(aiId, userId, nick)
            rt.saveState()
            linkedMapOf("ai_id" to aiId, "human_user_id" to userId, "nickname" to rt.sim.getCharacterName(aiId, userId, aiId))
        }
        "swarm.get_character_name" -> {
            val aiId = params.str("ai_id", "aria")
            val userId = params.str("human_user_id", "default_user")
            val rec = rt.catalog[rt.canonicalizeShellId(aiId)]
            val defName = params.optStr("default_name") ?: rec?.name ?: aiId
            linkedMapOf("ai_id" to aiId, "human_user_id" to userId, "nickname" to rt.sim.getCharacterName(aiId, userId, defName), "default_name" to defName, "personality_prompt" to (rec?.personalityPrompt ?: ""), "quote" to (rec?.quote ?: ""), "bio" to (rec?.bio ?: ""))
        }
        "swarm.set_personality", "catalog.update_personality" -> {
            val sid = rt.canonicalizeShellId(params.optStr("shell_id") ?: params.str("ai_id"))
            val prompt = params.str("personality_prompt").trim()
            val rec = rt.catalog[sid] ?: throw IllegalArgumentException("Unknown shell '$sid'")
            if (prompt.isEmpty()) throw IllegalArgumentException("personality_prompt required")
            rec.personalityPrompt = prompt
            params.optStr("quote")?.let { rec.quote = it }
            params.optStr("nickname")?.let { rt.sim.setCharacterName(sid, params.str("human_user_id", "default_user"), it) }
            rt.modifiedShellIds.add(sid)
            rt.saveState()
            linkedMapOf("success" to true, "shell_id" to sid, "personality_prompt" to prompt, "shell" to rec.toMap())
        }
        else -> {
            val rId = params.optStr("id") ?: "rule_${rt.sim.customRules.size + 1}"
            val inferredScope = when {
                params.containsKey("subset_ids") || params.containsKey("target_shells") -> "subset"
                params.containsKey("target_id") -> "single"
                else -> "all"
            }
            val scope = params.optStr("scope") ?: params.str("target_type", inferredScope)
            val rawTargetPat = (params.optStr("pattern") ?: params.optStr("target_pattern") ?: "").trim()
            if (scope.equals("pattern", true) || scope.equals("regex", true)) {
                val effectivePat = rawTargetPat.ifEmpty { params.optStr("target_id")?.trim().orEmpty() }
                if (effectivePat.isEmpty() || SafeLinearRegexKt.compile(effectivePat) == null) {
                    throw IllegalArgumentException("Invalid SafeLinearRegex pattern '$effectivePat'")
                }
            }
            val msgPat = (params.optStr("message_pattern") ?: "").trim()
            if (params.containsKey("message_pattern") && (msgPat.isEmpty() || SafeLinearRegexKt.compile(msgPat) == null)) {
                throw IllegalArgumentException("Invalid message_pattern regex '$msgPat'")
            }
            val partPat = (params.optStr("partner_pattern") ?: "").trim()
            if (params.containsKey("partner_pattern") && (partPat.isEmpty() || SafeLinearRegexKt.compile(partPat) == null)) {
                throw IllegalArgumentException("Invalid partner_pattern regex '$partPat'")
            }
            val subset = (params.arr("subset_ids") ?: params.arr("target_shells"))?.mapNotNull { it as? String } ?: listOf("harry", "draco")
            val tier = when ((params.optStr("trigger_tier") ?: params.str("trigger", "Near")).lowercase()) {
                "contact" -> SwarmFoveatedTier.CONTACT
                "social" -> SwarmFoveatedTier.SOCIAL
                "peripheral" -> SwarmFoveatedTier.PERIPHERAL
                else -> SwarmFoveatedTier.NEAR
            }
            val rule = CustomBehaviorRuleKt(
                id = rId,
                name = params.str("name", "Custom Rule"),
                scope = scope,
                targetId = params.str("target_id", "aria"),
                targetPattern = rawTargetPat,
                messagePattern = msgPat,
                partnerPattern = partPat,
                subsetIds = subset,
                triggerTier = tier,
                probability = params.numDouble("probability", 1.0).toFloat().coerceIn(0f, 1f),
                playAction = params.optStr("play_action") ?: params.str("action", "Cheer"),
                speakText = params.optStr("speak_text") ?: params.optStr("speech") ?: params.str("action_value", "{{char}} waves to {{target}}!"),
            )
            rt.sim.customRules.removeAll { it.id == rId }
            rt.sim.customRules.add(rule)
            rt.saveState()
            linkedMapOf("success" to true, "rule_id" to rId, "rules" to rt.sim.customRules.map { it.toMap() })
        }
    }

    fun handleSettings(rt: AndroidHostRuntime, method: String, params: Map<String, Any?>): Any {
        val hasCloudKey = rt.aiBudget.apiKeys.values.any { it.isNotBlank() }
        if (method == "settings.get_cascade") {
            val mainId = rt.canonicalizeShellId(params.str("main_shell_id", "antigravity"))
            val otherId = rt.canonicalizeShellId(params.str("companion_id", "aria"))
            return linkedMapOf(
                "cascade" to rt.cascade.toMap(),
                "hover_modal_enabled" to rt.cascade.hoverModalEnabled,
                "do_not_disturb" to rt.cascade.doNotDisturb,
                "is_dirty" to rt.cascade.isDirty,
                "debounce_ms" to 150,
                "resolved_preview" to linkedMapOf(
                    "main_shell" to rt.cascade.resolveEffective(mainId, true, hasCloudKey = hasCloudKey).toMap(),
                    "other_shells" to rt.cascade.resolveEffective(otherId, false, ignorePerShell = true, hasCloudKey = hasCloudKey).toMap(),
                    "other_shell" to rt.cascade.resolveEffective(otherId, false, hasCloudKey = hasCloudKey).toMap(),
                ),
                "performance_mode" to rt.perfMode.toMap(),
                "theme" to rt.activeThemeName,
                "gemma_status" to rt.aiBudget.gemmaStatus,
            )
        }
        val tier = params.str("tier", "main_shell").lowercase()
        val cid = rt.canonicalizeShellId(params.str("companion_id", "aria"))
        val isSystem = tier == "system"
        val isOtherBlanket = tier == "other_shells"
        val isOtherSpecific = tier == "other_shell"

        (params["user_display_name"] as? String)?.let { rawUdn ->
            val trimmed = rawUdn.trim()
            rt.cascade.userDisplayName = if (trimmed.isEmpty()) "Explorer" else trimmed
        }
        (params["user_focus_priorities"] as? String)?.let { rt.cascade.userFocusPriorities = it.trim() }
        (params.optStr("theme_id") ?: params.optStr("theme"))?.trim()?.takeIf { it.isNotEmpty() }?.let { rt.activeThemeName = it }
        (params.optBool("hover_modal_enabled") ?: params.obj("system")?.optBool("hover_modal_enabled"))?.let {
            rt.cascade.hoverModalEnabled = it
        }
        (params.optBool("do_not_disturb") ?: params.obj("system")?.optBool("do_not_disturb"))?.let { nextDnd ->
            rt.cascade.doNotDisturb = nextDnd
            if (nextDnd) {
                for (comp in rt.sim.companions) {
                    comp.speechText = ""
                    comp.userInitiatedSpeech = false
                    comp.ui.bubble.clearForDoNotDisturb()
                }
            }
        }
        var clearPrimary = false
        var clearSecondary = false
        val touchedSizeShells = HashSet<String>()
        params.optDouble("primary_size_scale")?.let {
            rt.cascade.primarySizeScale = it.toFloat().coerceIn(0.01f, 2.50f)
            clearPrimary = true
        }
        params.optDouble("secondary_size_scale")?.let {
            rt.cascade.secondarySizeScale = it.toFloat().coerceIn(0.01f, 2.50f)
            clearSecondary = true
        }
        params.optDouble("size_scale")?.let { rawScale ->
            val clamped = rawScale.toFloat().coerceIn(0.01f, 2.50f)
            when {
                isOtherSpecific -> {
                    rt.cascade.perShellSizeScales[cid] = clamped
                    touchedSizeShells.add(cid)
                }
                isOtherBlanket -> {
                    rt.cascade.secondarySizeScale = clamped
                    clearSecondary = true
                }
                else -> {
                    rt.cascade.primarySizeScale = clamped
                    clearPrimary = true
                }
            }
        }
        params.optDouble("shell_size_scale")?.let { rawScale ->
            val targetSizeShell = rt.canonicalizeShellId(params.optStr("shell_id") ?: cid)
            rt.cascade.perShellSizeScales[targetSizeShell] = rawScale.toFloat().coerceIn(0.01f, 2.50f)
            touchedSizeShells.add(targetSizeShell)
        }
        (params["per_shell_size_scales"] as? Map<*, *>)?.forEach { (k, v) ->
            val sid = rt.canonicalizeShellId(k?.toString().orEmpty())
            if (sid.isNotEmpty()) {
                when (v) {
                    null -> {
                        rt.cascade.perShellSizeScales.remove(sid)
                        touchedSizeShells.add(sid)
                    }
                    is Number -> {
                        rt.cascade.perShellSizeScales[sid] = v.toFloat().coerceIn(0.01f, 2.50f)
                        touchedSizeShells.add(sid)
                    }
                }
            }
        }
        val resetSizeStr = (params["reset_shell_size"] as? String)?.trim()?.takeIf { it.isNotEmpty() }
        if (resetSizeStr != null) {
            val normReset = rt.canonicalizeShellId(resetSizeStr)
            rt.cascade.perShellSizeScales.remove(normReset)
            touchedSizeShells.add(normReset)
        } else if (params.bool("reset_shell_size", false)) {
            val targetSizeShell = rt.canonicalizeShellId(params.optStr("shell_id") ?: cid)
            rt.cascade.perShellSizeScales.remove(targetSizeShell)
            touchedSizeShells.add(targetSizeShell)
        }
        params.optDouble("pace_multiplier")?.let { rt.cascade.paceMultiplier = it.toFloat().coerceIn(0.20f, 2.00f) }
        params.optDouble("gravity_scale")?.let { rt.cascade.gravityScale = it.toFloat().coerceIn(0.50f, 3.00f) }
        params.optDouble("bounce_restitution")?.let { rt.cascade.bounceRestitution = it.toFloat().coerceIn(0.10f, 0.95f) }
        params.optDouble("floor_friction")?.let { rt.cascade.floorFriction = it.toFloat().coerceIn(0.70f, 0.99f) }
        params.optBool("auto_item_spawn_enabled")?.let { rt.cascade.autoItemSpawnEnabled = it }
        params.optDouble("item_spawn_interval_secs")?.let { rt.cascade.itemSpawnIntervalSecs = it.toFloat().coerceIn(5f, 60f) }
        params.optStr("hd2d_stage_preset")?.trim()?.takeIf { it.isNotEmpty() }?.let { rt.cascade.hd2dStagePreset = it }
        params.optStr("vision_mode")?.trim()?.takeIf { it.isNotEmpty() }?.let { rt.cascade.visionMode = it.uppercase() }
        params.optDouble("vision_hz")?.let { rt.cascade.visionHz = it.toInt().coerceIn(1, 5) }
        params.optBool("local_sandbox_capture")?.let { rt.cascade.localSandboxCapture = it }
        params.optBool("hardware_boost")?.let {
            rt.cascade.hardwareBoost = it
            rt.perfMode.hardwareBoost = it
        }
        params.optBool("shell_lighting_enabled")?.let { enabled ->
            val targetShell = rt.canonicalizeShellId(
                params.optStr("shell_lighting_id") ?: params.optStr("shell_id") ?: cid,
            )
            rt.cascade.perShellLightingOverrides[targetShell] = enabled
        }
        (params["shell_lighting_override"] as? Map<*, *>)?.let { ov ->
            val sid = ov["shell_id"]?.toString()?.let { rt.canonicalizeShellId(it) }
            val en = ov["enabled"] as? Boolean
            if (!sid.isNullOrEmpty() && en != null) {
                rt.cascade.perShellLightingOverrides[sid] = en
            }
        }
        (params["per_shell_lighting_overrides"] as? Map<*, *>)?.forEach { (k, v) ->
            val sid = rt.canonicalizeShellId(k?.toString().orEmpty())
            if (sid.isNotEmpty()) {
                when (v) {
                    null -> rt.cascade.perShellLightingOverrides.remove(sid)
                    is Boolean -> rt.cascade.perShellLightingOverrides[sid] = v
                }
            }
        }
        val resetLightStr = (params["reset_shell_lighting"] as? String)?.trim()?.takeIf { it.isNotEmpty() }
        if (resetLightStr != null) {
            rt.cascade.perShellLightingOverrides.remove(rt.canonicalizeShellId(resetLightStr))
        } else if (params.bool("reset_shell_lighting", false)) {
            val targetShell = rt.canonicalizeShellId(
                params.optStr("shell_lighting_id") ?: params.optStr("shell_id") ?: cid,
            )
            rt.cascade.perShellLightingOverrides.remove(targetShell)
        }

        val rawChat = params["chat_ai"]
        val parsedChatMode: String? = when (rawChat) {
            is String -> rawChat
            is Map<*, *> -> if (rawChat.containsKey("Custom")) "Custom" else null
            else -> null
        }
        val custMap = (rawChat as? Map<*, *>)?.get("Custom") as? Map<*, *>
        val custInit = custMap?.get("initial")?.toString() ?: params.optStr("custom_initial")
        val custFollow = custMap?.get("follow_up")?.toString() ?: params.optStr("custom_follow_up")
        val modelOv = params.optStr("model_override") ?: params.optStr("default_model_override")

        val rawPhys = params["physical_behavior"]
        var parsedPhys: String? = null
        var parsedSeed: Long? = params.optDouble("random_seed")?.toLong()
        if (rawPhys is String) {
            parsedPhys = rawPhys
        } else if (rawPhys is Map<*, *>) {
            if (rawPhys.containsKey("Random")) {
                parsedPhys = "Random"
                (rawPhys["Random"] as? Number)?.let { parsedSeed = it.toLong() }
            }
        }

        if (isSystem) {
            parsedChatMode?.let { rt.cascade.systemChatAi = it }
            custInit?.let { rt.cascade.systemCustomInitial = it }
            custFollow?.let { rt.cascade.systemCustomFollowUp = it }
            params.optStr("speech_cadence")?.let { rt.cascade.systemSpeechCadence = it }
            parsedPhys?.let { rt.cascade.systemPhysicalBehavior = it }
            parsedSeed?.let { rt.cascade.systemRandomSeed = it }
            params.optStr("chat_display_mode")?.let { rt.cascade.systemChatDisplayMode = it }
            modelOv?.let { rt.cascade.systemModelOverride = it.trim().ifEmpty { "Default" } }
        } else {
            val target = when {
                isOtherBlanket -> rt.cascade.otherShellsDefault
                isOtherSpecific -> rt.cascade.otherShells.getOrPut(cid) { ShellSettingsProfileKt() }
                else -> rt.cascade.mainShell
            }
            parsedChatMode?.let { target.chatAiMode = it }
            custInit?.let { target.customInitialTrigger = it }
            custFollow?.let { target.customFollowUpTrigger = it }
            params.optStr("speech_cadence")?.let { target.speechCadence = it }
            parsedPhys?.let { target.physicalBehavior = it }
            parsedSeed?.let { target.randomSeed = it }
            params.optStr("chat_display_mode")?.let { target.chatDisplayMode = it }
            modelOv?.let { target.modelOverride = it.trim().ifEmpty { "Default" } }
        }
        for ((idx, comp) in rt.sim.companions.withIndex()) {
            val normCompId = rt.canonicalizeShellId(comp.shellId)
            if ((idx == 0 && clearPrimary) || (idx > 0 && clearSecondary) || touchedSizeShells.contains(normCompId) || touchedSizeShells.contains(comp.shellId)) {
                comp.explicitSizeOverride = null
            }
            if (comp.explicitSizeOverride == null) {
                comp.sizeScale = rt.cascade.resolveSizeScale(comp.shellId, idx == 0)
            }
        }
        rt.sim.syncDirectBuffer()
        rt.cascade.lastModifiedMs = System.currentTimeMillis()
        rt.saveState()
        val eff = when {
            isOtherBlanket -> rt.cascade.resolveEffective(cid, false, ignorePerShell = true, hasCloudKey = hasCloudKey)
            isOtherSpecific -> rt.cascade.resolveEffective(cid, false, hasCloudKey = hasCloudKey)
            isSystem -> rt.cascade.resolveEffective(cid, false, hasCloudKey = hasCloudKey)
            else -> rt.cascade.resolveEffective(cid, true, hasCloudKey = hasCloudKey)
        }
        return linkedMapOf(
            "auto_saved" to true,
            "hover_modal_enabled" to rt.cascade.hoverModalEnabled,
            "do_not_disturb" to rt.cascade.doNotDisturb,
            "effective" to eff.toMap(),
            "cascade" to rt.cascade.toMap(),
        )
    }
}
