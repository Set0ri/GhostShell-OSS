package com.ghostnshell.engine

import java.io.File
import java.io.FileOutputStream

object AndroidPersistence {

    fun writeAtomicJson(targetFile: File, payload: Map<String, Any?>) {
        try {
            targetFile.parentFile?.mkdirs()
            val tmp = File(targetFile.parentFile, "${targetFile.name}.tmp")
            val bytes = JsonCodec.stringify(payload).toByteArray(Charsets.UTF_8)
            FileOutputStream(tmp).use { fos ->
                fos.write(bytes)
                fos.fd.sync()
            }
            if (targetFile.exists()) targetFile.delete()
            tmp.renameTo(targetFile)
        } catch (_: Throwable) {
        }
    }

    fun appendWalRecord(walFile: File, seq: Long, summary: Map<String, Any?>) {
        try {
            walFile.parentFile?.mkdirs()
            val line = JsonCodec.stringify(linkedMapOf("seq" to seq, "ts" to System.currentTimeMillis(), "data" to summary)) + "\n"
            FileOutputStream(walFile, true).use { fos ->
                fos.write(line.toByteArray(Charsets.UTF_8))
                fos.fd.sync()
            }
        } catch (_: Throwable) {
        }
    }

    fun readJsonMap(file: File): Map<String, Any?>? {
        if (!file.isFile) return null
        return try {
            JsonCodec.parseObject(file.readText(Charsets.UTF_8))
        } catch (_: Throwable) {
            null
        }
    }

    fun decodeBase64Clean(raw: String): ByteArray? {
        val payload = raw.substringAfter("base64,", raw)
        val out = ArrayList<Byte>((payload.length * 3) / 4 + 4)
        var buf = 0
        var bits = 0
        for (ch in payload) {
            if (ch.isWhitespace() || ch == '=') continue
            val v = when (ch) {
                in 'A'..'Z' -> ch.code - 'A'.code
                in 'a'..'z' -> ch.code - 'a'.code + 26
                in '0'..'9' -> ch.code - '0'.code + 52
                '+', '-' -> 62
                '/', '_' -> 63
                else -> return null
            }
            buf = (buf shl 6) or v
            bits += 6
            if (bits >= 8) {
                bits -= 8
                out.add(((buf shr bits) and 0xFF).toByte())
            }
        }
        return out.toByteArray()
    }

    fun decodeHexClean(raw: String): ByteArray? {
        val clean = raw.filter { !it.isWhitespace() }
        if (clean.length % 2 != 0) return null
        val out = ByteArray(clean.length / 2)
        for (i in out.indices) {
            val hi = clean[i * 2].digitToIntOrNull(16) ?: return null
            val lo = clean[i * 2 + 1].digitToIntOrNull(16) ?: return null
            out[i] = ((hi shl 4) or lo).toByte()
        }
        return out
    }

    fun saveRuntimeState(rt: AndroidHostRuntime) {
        val dd = rt.dataDir ?: return
        val cascadeFile = File(dd, "settings_cascade.json")
        writeAtomicJson(cascadeFile, rt.cascade.toMap())

        val stateFile = File(dd, "state_store.json")
        val shellOverrides = LinkedHashMap<String, Any?>()
        for ((sid, rec) in rt.catalog) {
            if (rec.appliedActions.isNotEmpty() || rec.appliedRecipes.isNotEmpty() || sid in rt.modifiedShellIds) {
                shellOverrides[sid] = rec.toMap()
            }
        }
        val stateMap = linkedMapOf<String, Any?>(
            "onboarding_completed" to rt.onboardingCompleted,
            "download_gemma_checked" to rt.aiBudget.downloadGemmaChecked,
            "gemma_runtime" to rt.aiBudget.gemmaRuntime,
            "gemma_status" to rt.aiBudget.gemmaStatus,
            "gemma_weights_path" to rt.aiBudget.gemmaWeightsPath,
            "agy_controller_enabled" to rt.agyControllerEnabled,
            "autonomous_mcp_opt_in" to rt.autonomousMcpOptIn,
            "active_theme" to rt.activeThemeName,
            "performance_mode" to rt.perfMode.toMap(),
            "preferred_provider" to rt.aiBudget.preferredProvider,
            "selected_models" to LinkedHashMap(rt.aiBudget.selectedModels),
            "hard_cap_usd" to rt.aiBudget.hardCapUsd,
            "current_spend_usd" to rt.aiBudget.currentSpendUsd,
            "fallback_invocations" to rt.aiBudget.fallbackInvocations,
            "saved_nicknames" to LinkedHashMap(rt.sim.savedNicknames),
            "scuffle_board" to rt.sim.scuffleBoard.mapValues { LinkedHashMap(it.value) },
            "custom_rules" to rt.sim.customRules.map { it.toMap() },
            "custom_shells" to rt.customShells.values.map { it.toMap() },
            "custom_character_defaults" to rt.customCharacterDefaults.mapValues { it.value.toMap() },
            "shell_overrides" to shellOverrides,
            "mcp_upstreams" to LinkedHashMap(rt.mcpClient.upstreams),
            "chat_history" to rt.chatHistory.takeLast(120),
            "checkpoint_seq" to rt.checkpointSeq,
        )
        writeAtomicJson(stateFile, stateMap)
    }

    fun loadRuntimeState(rt: AndroidHostRuntime) {
        val dd = rt.dataDir ?: return
        readJsonMap(File(dd, "settings_cascade.json"))?.let { cm ->
            cm.optStr("user_display_name")?.trim()?.takeIf { it.isNotEmpty() }?.let { rt.cascade.userDisplayName = it }
            cm.optStr("user_focus_priorities")?.let { rt.cascade.userFocusPriorities = it }
            cm.optDouble("primary_size_scale")?.let { rt.cascade.primarySizeScale = it.toFloat().coerceIn(0.01f, 2.50f) }
            cm.optDouble("secondary_size_scale")?.let { rt.cascade.secondarySizeScale = it.toFloat().coerceIn(0.01f, 2.50f) }
            cm.optBool("hover_modal_enabled")?.let { rt.cascade.hoverModalEnabled = it }
            cm.optBool("do_not_disturb")?.let { rt.cascade.doNotDisturb = it }
            cm.obj("per_shell_size_scales")?.forEach { (sid, v) ->
                (v as? Number)?.let { rt.cascade.perShellSizeScales[sid] = it.toFloat().coerceIn(0.01f, 2.50f) }
            }
            cm.optDouble("pace_multiplier")?.let { rt.cascade.paceMultiplier = it.toFloat().coerceIn(0.20f, 2.00f) }
            cm.optDouble("gravity_scale")?.let { rt.cascade.gravityScale = it.toFloat().coerceIn(0.50f, 3.00f) }
            cm.optDouble("bounce_restitution")?.let { rt.cascade.bounceRestitution = it.toFloat().coerceIn(0.10f, 0.95f) }
            cm.optDouble("floor_friction")?.let { rt.cascade.floorFriction = it.toFloat().coerceIn(0.70f, 0.99f) }
            cm.optBool("auto_item_spawn_enabled")?.let { rt.cascade.autoItemSpawnEnabled = it }
            cm.optDouble("item_spawn_interval_secs")?.let { rt.cascade.itemSpawnIntervalSecs = it.toFloat().coerceIn(5f, 60f) }
            cm.obj("per_shell_lighting_overrides")?.forEach { (sid, v) ->
                (v as? Boolean)?.let { rt.cascade.perShellLightingOverrides[sid] = it }
            }
            cm.optStr("hd2d_stage_preset")?.trim()?.takeIf { it.isNotEmpty() }?.let { rt.cascade.hd2dStagePreset = it }
            cm.optStr("vision_mode")?.trim()?.takeIf { it.isNotEmpty() }?.let { rt.cascade.visionMode = it }
            cm.optDouble("vision_hz")?.let { rt.cascade.visionHz = it.toInt().coerceIn(1, 5) }
            cm.optBool("local_sandbox_capture")?.let { rt.cascade.localSandboxCapture = it }
            cm.optBool("hardware_boost")?.let { rt.cascade.hardwareBoost = it; rt.perfMode.hardwareBoost = it }
            cm.obj("system")?.let { sys ->
                val rawSysChat = sys["default_chat_ai"]
                if (rawSysChat is String) {
                    rt.cascade.systemChatAi = rawSysChat
                } else if (rawSysChat is Map<*, *>) {
                    val cust = rawSysChat["Custom"] as? Map<*, *>
                    if (cust != null) {
                        rt.cascade.systemChatAi = "Custom"
                        rt.cascade.systemCustomInitial = cust["initial"]?.toString() ?: "Phrase"
                        rt.cascade.systemCustomFollowUp = cust["follow_up"]?.toString() ?: "Generative"
                    }
                }
                rt.cascade.systemSpeechCadence = sys.str("default_speech_cadence", rt.cascade.systemSpeechCadence)
                val rawSysPhys = sys["default_physical_behavior"]
                if (rawSysPhys is String) {
                    rt.cascade.systemPhysicalBehavior = rawSysPhys
                } else if (rawSysPhys is Map<*, *>) {
                    (rawSysPhys["Random"] as? Number)?.let {
                        rt.cascade.systemPhysicalBehavior = "Random"
                        rt.cascade.systemRandomSeed = it.toLong()
                    }
                }
                rt.cascade.systemRandomSeed = sys.numLong("random_seed", rt.cascade.systemRandomSeed)
                rt.cascade.systemChatDisplayMode = sys.str("default_chat_display_mode", rt.cascade.systemChatDisplayMode)
                rt.cascade.systemModelOverride = sys.str("default_model_override", rt.cascade.systemModelOverride)
                rt.cascade.systemPerformanceMode = sys.str("performance_mode", rt.cascade.systemPerformanceMode)
                sys.optStr("user_display_name")?.trim()?.takeIf { it.isNotEmpty() }?.let { rt.cascade.userDisplayName = it }
                sys.optBool("hover_modal_enabled")?.let { rt.cascade.hoverModalEnabled = it }
                sys.optBool("do_not_disturb")?.let { rt.cascade.doNotDisturb = it }
            }
            cm.obj("main_shell")?.let { applyProfileMap(rt.cascade.mainShell, it) }
            cm.optStr("main_shell_chat_display_mode")?.takeIf { it.isNotBlank() }?.let { rt.cascade.mainShell.chatDisplayMode = it }
            cm.obj("other_shells_default")?.let { applyProfileMap(rt.cascade.otherShellsDefault, it) }
            cm.optStr("other_shells_default_chat_display_mode")?.takeIf { it.isNotBlank() }?.let { rt.cascade.otherShellsDefault.chatDisplayMode = it }
            cm.obj("other_shells")?.forEach { (sid, v) ->
                (v as? Map<*, *>)?.let { raw ->
                    @Suppress("UNCHECKED_CAST")
                    val p = ShellSettingsProfileKt().also { applyProfileMap(it, raw as Map<String, Any?>) }
                    rt.cascade.otherShells[sid] = p
                }
            }
            cm.obj("other_shell_chat_display_modes")?.forEach { (sid, v) ->
                (v as? String)?.takeIf { it.isNotBlank() }?.let { dm ->
                    rt.cascade.otherShells.getOrPut(sid) { ShellSettingsProfileKt() }.chatDisplayMode = dm
                }
            }
        }

        val sm = readJsonMap(File(dd, "state_store.json")) ?: return
        rt.onboardingCompleted = sm.bool("onboarding_completed", false)
        rt.aiBudget.downloadGemmaChecked = sm.bool("download_gemma_checked", false)
        rt.aiBudget.gemmaRuntime = sm.str("gemma_runtime", "MobileRuntime")
        rt.aiBudget.gemmaWeightsPath = sm.optStr("gemma_weights_path")?.takeIf { File(it).isFile }
        rt.aiBudget.gemmaStatus = if (rt.aiBudget.gemmaWeightsPath != null) "VerifiedReady" else sm.str("gemma_status", "Uninstalled")
        rt.agyControllerEnabled = sm.bool("agy_controller_enabled", true)
        rt.autonomousMcpOptIn = sm.bool("autonomous_mcp_opt_in", false)
        rt.activeThemeName = sm.str("active_theme", DEFAULT_THEME).ifBlank { DEFAULT_THEME }
        rt.checkpointSeq = sm.numLong("checkpoint_seq", 0L)
        sm.obj("performance_mode")?.let { pm ->
            rt.perfMode.mode = pm.str("mode", rt.perfMode.mode)
            rt.perfMode.customTargetFps = pm.numInt("target_fps", rt.perfMode.customTargetFps).coerceIn(15, 240)
            rt.perfMode.customPhysicsHz = pm.numInt("physics_hz", rt.perfMode.customPhysicsHz).coerceIn(15, 500)
            rt.perfMode.customMaxTickMs = pm.numDouble("max_tick_budget_ms", rt.perfMode.customMaxTickMs.toDouble()).toFloat().coerceIn(0.10f, 5.0f)
            rt.perfMode.presetLightingOverride = pm.optBool("preset_lighting_override")
            rt.perfMode.lightingEnabled = pm.bool("lighting_enabled", rt.perfMode.lightingEnabled)
            rt.perfMode.maxConcurrency = pm.numInt("max_concurrency", rt.perfMode.maxConcurrency).coerceIn(1, 32)
            rt.perfMode.hardwareBoost = pm.bool("hardware_boost", rt.perfMode.hardwareBoost)
        }
        rt.aiBudget.importBudgetState(
            sm.numDouble("hard_cap_usd", 5.0),
            sm.numDouble("current_spend_usd", 0.0),
            sm.numLong("fallback_invocations", 0L),
        )
        rt.aiBudget.preferredProvider = sm.optStr("preferred_provider")
        sm.obj("selected_models")?.forEach { (k, v) -> (v as? String)?.let { rt.aiBudget.selectedModels[k] = it } }
        sm.obj("saved_nicknames")?.forEach { (k, v) -> (v as? String)?.let { rt.sim.savedNicknames[k] = it } }
        sm.obj("scuffle_board")?.forEach { (sid, rawStats) ->
            @Suppress("UNCHECKED_CAST")
            val statsMap = rawStats as? Map<String, Any?> ?: return@forEach
            rt.sim.scuffleBoard[sid] = linkedMapOf(
                "wins" to statsMap.numInt("wins", 0),
                "losses" to statsMap.numInt("losses", 0),
                "items_collected" to statsMap.numInt("items_collected", 0),
            )
        }
        rt.sim.customRules.clear()
        sm.arr("custom_rules")?.forEach { item ->
            @Suppress("UNCHECKED_CAST")
            val rm = item as? Map<String, Any?> ?: return@forEach
            val tier = when (rm.str("trigger_tier", "NEAR").uppercase()) {
                "CONTACT" -> SwarmFoveatedTier.CONTACT
                "SOCIAL" -> SwarmFoveatedTier.SOCIAL
                "PERIPHERAL" -> SwarmFoveatedTier.PERIPHERAL
                else -> SwarmFoveatedTier.NEAR
            }
            rt.sim.customRules.add(
                CustomBehaviorRuleKt(
                    id = rm.str("id", "rule_${rt.sim.customRules.size + 1}"),
                    name = rm.str("name", "Custom Rule"),
                    enabled = rm.bool("enabled", true),
                    scope = rm.str("scope", "all"),
                    targetId = rm.str("target_id", "aria"),
                    targetPattern = rm.optStr("target_pattern") ?: rm.str("pattern", ""),
                    messagePattern = rm.str("message_pattern", ""),
                    partnerPattern = rm.str("partner_pattern", ""),
                    subsetIds = rm.arr("subset_ids")?.mapNotNull { it as? String } ?: emptyList(),
                    triggerTier = tier,
                    probability = rm.numDouble("probability", 1.0).toFloat().coerceIn(0f, 1f),
                    playAction = rm.str("play_action", "Cheer"),
                    speakText = rm.str("speak_text", "{{char}} waves to {{target}}!"),
                ),
            )
        }
        sm.arr("custom_shells")?.forEach { item ->
            @Suppress("UNCHECKED_CAST")
            val m = item as? Map<String, Any?> ?: return@forEach
            val theme = m.obj("theme")
            val rec = ShellRecord(
                id = m.str("id"),
                name = m.str("name"),
                date = m.str("date", "2026-10-27"),
                downloadCount = m.numLong("download_count", 1L),
                themeName = theme?.str("name", "Studio") ?: "Studio",
                themeHex = theme?.str("hex_color", "#EDE9FE") ?: "#EDE9FE",
                accentHex = theme?.str("accent_hex", "#818CF8") ?: "#818CF8",
                textHex = theme?.str("text_hex", "#F1F5F9") ?: "#F1F5F9",
                behaviorArchetype = m.str("behavior_archetype", "CHIBI_CELEBRATOR"),
                category = m.str("category", "Studio Custom"),
                specialActionName = m.str("special_action_name", "Cheer"),
                quote = m.str("quote"),
                bio = m.str("bio"),
                personalityPrompt = m.str("personality_prompt"),
                appliedActions = m.arr("applied_actions")?.mapNotNull { it as? String }?.toMutableList() ?: mutableListOf(),
                appliedRecipes = m.arr("applied_recipes")?.mapNotNull { it as? String }?.toMutableList() ?: mutableListOf(),
            )
            m.obj("compiled_sprites")?.forEach { (k, v) ->
                (v as? String)?.takeIf { it.isNotBlank() }?.let { rec.compiledSprites[k] = it }
            }
            rt.customShells[rec.id] = rec
            rt.catalog[rec.id] = rec
            rt.cascade.characterDefaults[rec.id] = AndroidHostRuntime.builtinCharacterProfile(rec.id, rec.behaviorArchetype, rec.themeName)
        }
        sm.obj("shell_overrides")?.forEach { (sid, v) ->
            @Suppress("UNCHECKED_CAST")
            val ov = v as? Map<String, Any?> ?: return@forEach
            val target = rt.catalog[sid] ?: return@forEach
            ov.optStr("name")?.let { target.name = it }
            ov.optStr("bio")?.let { target.bio = it }
            ov.optStr("personality_prompt")?.let { target.personalityPrompt = it }
            ov.optStr("quote")?.let { target.quote = it }
            ov.arr("applied_actions")?.forEach { a -> (a as? String)?.let { if (it !in target.appliedActions) target.appliedActions.add(it) } }
            ov.arr("applied_recipes")?.forEach { r -> (r as? String)?.let { if (it !in target.appliedRecipes) target.appliedRecipes.add(it) } }
            rt.modifiedShellIds.add(sid)
        }
        sm.obj("custom_character_defaults")?.forEach { (sid, rawProf) ->
            @Suppress("UNCHECKED_CAST")
            val pm = rawProf as? Map<String, Any?> ?: return@forEach
            val base = rt.cascade.characterDefaults[sid]?.copy() ?: ShellSettingsProfileKt()
            applyProfileMap(base, pm)
            rt.customCharacterDefaults[sid] = base.copy()
            rt.cascade.characterDefaults[sid] = base
        }
        rt.mcpClient.upstreams.clear()
        sm.obj("mcp_upstreams")?.forEach { (ns, rawUp) ->
            @Suppress("UNCHECKED_CAST")
            val um = rawUp as? Map<String, Any?> ?: return@forEach
            val cleanUrl = um.str("url").trim()
            if (cleanUrl.isNotEmpty()) {
                val hdrs = um.obj("headers")?.mapValues { it.value?.toString().orEmpty() } ?: emptyMap()
                rt.mcpClient.configureUpstream(
                    namespace = um.optStr("namespace") ?: ns,
                    urlOrCommand = cleanUrl,
                    transport = um.str("transport", "http"),
                    headers = hdrs,
                )
            }
        }
        rt.chatHistory.clear()
        sm.arr("chat_history")?.forEach { rawEntry ->
            @Suppress("UNCHECKED_CAST")
            val m = rawEntry as? Map<String, Any?> ?: return@forEach
            rt.chatHistory.add(LinkedHashMap(m))
        }
    }

    private fun applyProfileMap(profile: ShellSettingsProfileKt, map: Map<String, Any?>) {
        val rawChat = map["chat_ai"]
        if (rawChat is String) {
            profile.chatAiMode = rawChat
        } else if (rawChat is Map<*, *>) {
            val cust = rawChat["Custom"] as? Map<*, *>
            if (cust != null) {
                profile.chatAiMode = "Custom"
                profile.customInitialTrigger = cust["initial"]?.toString() ?: "Phrase"
                profile.customFollowUpTrigger = cust["follow_up"]?.toString() ?: "Generative"
            }
        }
        profile.speechCadence = map.str("speech_cadence", profile.speechCadence)
        val rawPhys = map["physical_behavior"]
        if (rawPhys is String) {
            profile.physicalBehavior = rawPhys
        } else if (rawPhys is Map<*, *>) {
            (rawPhys["Random"] as? Number)?.let {
                profile.physicalBehavior = "Random"
                profile.randomSeed = it.toLong()
            }
        }
        map.optDouble("random_seed")?.let { profile.randomSeed = it.toLong() }
        profile.chatDisplayMode = map.str("chat_display_mode", profile.chatDisplayMode)
        profile.modelOverride = map.str("model_override", profile.modelOverride)
    }
}
