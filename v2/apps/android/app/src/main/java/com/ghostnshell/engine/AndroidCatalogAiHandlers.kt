package com.ghostnshell.engine

import com.ghostnshell.mobile.ShellSizing
import java.io.File
import kotlin.math.max

object AndroidCatalogAiHandlers {

    fun handleOnboardingUpdate(rt: AndroidHostRuntime, params: Map<String, Any?>): Map<String, Any?> {
        (params.optBool("download_checked") ?: params.optBool("download_gemma_checked"))?.let { rt.aiBudget.downloadGemmaChecked = it }
        (params.optStr("runtime") ?: params.optStr("selected_runtime"))?.let { r ->
            rt.aiBudget.gemmaRuntime = if (r.contains("mobile", true) || r.contains("litert", true)) "MobileRuntime" else "DesktopGguf"
        }
        val act = params.optStr("action")
        val defaultWeightsFile = params.optStr("dest_path")?.takeIf { it.isNotBlank() }?.let { File(it) }
            ?: File(rt.dataDir ?: File(System.getProperty("java.io.tmpdir") ?: "."), "models/gemma-2-2b-it-q4_k_m.gguf")
        val verifyPath = params.optStr("file_path") ?: params.optStr("weights_path")
        var verifyResult: Map<String, Any?>? = null
        when (act) {
            "skip", "complete" -> rt.onboardingCompleted = true
            "start_download" -> {
                rt.aiBudget.downloadGemmaChecked = true
                val explicitSrc = params.optStr("download_url") ?: params.optStr("source_file")
                val asyncDl = params.bool("async_download", false)
                if (explicitSrc != null) {
                    if (asyncDl) {
                        rt.aiBudget.startDownloadAsync(explicitSrc, defaultWeightsFile, params.optStr("expected_sha256")) {
                            rt.saveState()
                        }
                    } else {
                        val ok = rt.aiBudget.downloadWeightsStreaming(explicitSrc, defaultWeightsFile, params.optStr("expected_sha256"))
                        if (ok) rt.onboardingCompleted = true
                    }
                } else if (asyncDl || System.getenv("GHOSTNSHELL_OFFLINE") != "1") {
                    rt.aiBudget.startDownloadAsync(AiBudgetManager.DEFAULT_GEMMA_GGUF_URL, defaultWeightsFile, params.optStr("expected_sha256")) {
                        rt.saveState()
                    }
                } else {
                    rt.aiBudget.gemmaStatus = "Downloading"
                }
            }
            "cancel_download" -> rt.aiBudget.cancelDownload()
            "verify_file" -> {
                val targetPath = verifyPath?.takeIf { it.isNotBlank() } ?: defaultWeightsFile.absolutePath
                verifyResult = rt.aiBudget.verifyLocalWeightsFile(targetPath, params.optStr("expected_sha256"))
                if (verifyResult["verified"] == true) {
                    rt.onboardingCompleted = true
                }
            }
            "verify_ready" -> {
                val targetPath = verifyPath?.takeIf { it.isNotBlank() } ?: rt.aiBudget.gemmaWeightsPath ?: defaultWeightsFile.absolutePath
                if (File(targetPath).isFile) {
                    verifyResult = rt.aiBudget.verifyLocalWeightsFile(targetPath, params.optStr("expected_sha256"))
                    if (verifyResult["verified"] == true) rt.onboardingCompleted = true
                } else {
                    rt.aiBudget.gemmaStatus = "VerifiedReady"
                    rt.onboardingCompleted = true
                }
            }
            "remove" -> rt.aiBudget.removeWeights()
            null -> if (verifyPath != null) {
                verifyResult = rt.aiBudget.verifyLocalWeightsFile(verifyPath, params.optStr("expected_sha256"))
            }
        }
        rt.saveState()
        val out = LinkedHashMap(rt.aiBudget.getOnboardingStateMap(rt.onboardingCompleted))
        if (verifyResult != null) out["verify_result"] = verifyResult
        return out
    }

    fun handleListShells(rt: AndroidHostRuntime, params: Map<String, Any?>): Map<String, Any?> {
        val q = params.str("query").trim().lowercase()
        val sortField = params.str("sort_field", "DownloadCount")
        val asc = params.str("sort_order", "Descending").lowercase().startsWith("asc")
        val onlyAvailable = params["available_only"] == true || params["only_available"] == true
        val baseCatalog = if (onlyAvailable) {
            rt.catalog.values.filter { s ->
                ShellCatalogData.SHIPPED_CORE_18_IDS.contains(ShellCatalogData.normalizeShellId(s.id)) ||
                    rt.customShells.containsKey(s.id) ||
                    s.compiledSprites.isNotEmpty()
            }
        } else {
            rt.catalog.values.toList()
        }
        var list = baseCatalog.filter { s ->
            q.isEmpty() || s.id.contains(q) || s.name.lowercase().contains(q) ||
                s.themeName.lowercase().contains(q) || s.category.lowercase().contains(q) ||
                s.bio.lowercase().contains(q) || s.personalityPrompt.lowercase().contains(q)
        }
        val cmp = when (sortField.lowercase()) {
            "date" -> compareBy<ShellRecord> { it.date }.thenBy { it.id }
            "theme" -> compareBy<ShellRecord> { it.themeName.lowercase() }.thenBy { it.name.lowercase() }
            "name" -> compareBy<ShellRecord> { it.name.lowercase() }
            else -> compareBy<ShellRecord> { it.downloadCount }.thenBy { it.id }
        }
        list = if (asc) list.sortedWith(cmp) else list.sortedWith(cmp.reversed())
        val totalCount = if (onlyAvailable) baseCatalog.size else rt.catalog.size
        return linkedMapOf("total_catalog_count" to totalCount, "matched_count" to list.size, "shells" to list.map {
            it.toMap() + ("assets_available" to (rt.customShells.containsKey(it.id) || it.compiledSprites.isNotEmpty()))
        })
    }

    fun handleGetShell(rt: AndroidHostRuntime, params: Map<String, Any?>): Map<String, Any?> {
        val sid = rt.canonicalizeShellId(params.str("shell_id"))
        val rec = rt.catalog[sid] ?: throw IllegalArgumentException("Unknown shell_id '$sid'")
        return linkedMapOf("shell" to rec.toMap())
    }

    private fun resolveCanonicalPackId(raw: String): String = when (raw.trim().lowercase()) {
        "zen_focus", "zen" -> "zen_study_companion"
        "hogwarts", "duelists" -> "hogwarts_duelists"
        else -> raw.trim()
    }

    private fun shellSlugCollides(rt: AndroidHostRuntime, candidate: String): Boolean {
        if (rt.catalog.containsKey(candidate) || ShellCatalogData.CANONICAL_50_IDS.contains(candidate)) return true
        val norm = ShellCatalogData.normalizeShellId(candidate)
        return norm != candidate && (rt.catalog.containsKey(norm) || ShellCatalogData.CANONICAL_50_IDS.contains(norm))
    }

    fun handleCreateShell(rt: AndroidHostRuntime, params: Map<String, Any?>): Map<String, Any?> {
        val rawName = params.str("name").trim()
        if (rawName.isEmpty()) throw IllegalArgumentException("Shell name is required")
        val requestedId = (params.optStr("shell_id") ?: params.optStr("id") ?: rawName)
            .lowercase()
            .replace(Regex("[^a-z0-9]+"), "_")
            .trim('_')
            .ifEmpty { "custom_shell" }
        var finalId = requestedId
        var suffix = 2
        while (shellSlugCollides(rt, finalId)) {
            finalId = "${requestedId}_$suffix"
            suffix++
        }

        val cardId = params.optStr("character_card_id") ?: params.optStr("card_id")
        val card = cardId?.let { cid -> ShellCatalogData.CHARACTER_CARDS.firstOrNull { it["id"] == cid } }
        val packId = (params.optStr("behavior_pack_id") ?: params.optStr("pack_id"))?.takeIf { it.isNotBlank() }?.let { resolveCanonicalPackId(it) }
        val pack = packId?.let { pid -> ShellCatalogData.BEHAVIOR_PACKS.firstOrNull { it["id"] == pid } }

        val rawRecipes = params.arr("recipe_ids")?.mapNotNull { it as? String }
            ?: params.optStr("recipe_id")?.takeIf { it.isNotBlank() }?.let { listOf(it) }
            ?: emptyList()
        val recipeIds = rawRecipes.filter { rid ->
            ShellCatalogData.SHELL_RECIPES.any { it["id"] == rid } || ShellCatalogData.GENERIC_ACTIONS.any { it["id"] == rid }
        }
        val rawActions = params.arr("generic_action_ids")?.mapNotNull { it as? String }
            ?: params.arr("action_ids")?.mapNotNull { it as? String }
            ?: params.optStr("action_id")?.takeIf { it.isNotBlank() }?.let { listOf(it) }
            ?: listOf("eat_popcorn")
        val actionIds = rawActions.filter { it.isNotBlank() }

        val themeObj = params.obj("theme")
        val themeName = themeObj?.optStr("name") ?: params.str("theme_name", "Liquid Glass Custom")
        val themeHex = themeObj?.optStr("hex_color") ?: params.optStr("bg_color") ?: params.str("theme_hex", "#EDE9FE")
        val accentHex = themeObj?.optStr("accent_hex") ?: params.optStr("accent_color") ?: params.str("accent_hex", "#818CF8")
        val textHex = themeObj?.optStr("text_hex") ?: params.str("text_hex", "#F1F5F9")
        val archetype = params.str("behavior_archetype", "CHIBI_CELEBRATOR")
        val quote = params.optStr("quote")?.takeIf { it.isNotBlank() }
            ?: card?.optStr("canonical_quote")
            ?: "$rawName ready on your screen!"
        val bio = params.optStr("bio")?.takeIf { it.isNotBlank() }
            ?: "Minted via GhostNShell Composable Store."
        val personality = params.optStr("personality_prompt")?.takeIf { it.isNotBlank() }
            ?: card?.optStr("personality_prompt")
            ?: "You are $rawName, a custom companion created in the GhostNShell Modular Store."

        val combinedRecipes = LinkedHashSet<String>().apply {
            addAll(recipeIds)
            if (packId != null && pack != null) add(packId)
        }.toMutableList()

        val rec = ShellRecord(
            id = finalId,
            name = rawName,
            date = "2026-10-28",
            downloadCount = 1L,
            themeName = themeName,
            themeHex = themeHex,
            accentHex = accentHex,
            textHex = textHex,
            behaviorArchetype = archetype,
            category = params.str("category", "Composable Custom"),
            specialActionName = actionIds.firstOrNull() ?: "Cheer",
            quote = quote,
            bio = bio,
            personalityPrompt = personality,
            appliedActions = actionIds.toMutableList(),
            appliedRecipes = combinedRecipes,
        )

        val blobs = ArrayList<Pair<String, ByteArray>>()
        (params.optStr("sprite_base64") ?: params.optStr("idle_png_base64"))?.let { b64 ->
            AndroidPersistence.decodeBase64Clean(b64)?.takeIf { it.isNotEmpty() }?.let {
                blobs.add("idle.png" to it)
            }
        }
        params.arr("reference_images")?.forEachIndexed { idx, raw ->
            val m = raw as? Map<*, *> ?: return@forEachIndexed
            val fn = m["filename"]?.toString() ?: "ref_$idx.png"
            val bytes = (m["bytes_base64"] ?: m["data_base64"])?.toString()?.let { AndroidPersistence.decodeBase64Clean(it) }
            if (bytes != null && bytes.isNotEmpty()) blobs.add(fn to bytes)
        }
        if (blobs.isEmpty()) {
            blobs.add("minted_strip.png" to CharacterStudioKt.encodeRgbaPng(192, 64, finalId.hashCode()))
        }
        val outDir = File(File(rt.dataDir ?: File(System.getProperty("java.io.tmpdir"), "ghostnshell_v2_studio"), "studio_shells"), finalId)
        rt.studio.pipeline = params.str("pipeline", "STRIP_1XN")
        val compileMeta = rt.studio.compileSprites(blobs, outDir, rec)

        rt.customShells[finalId] = rec
        rt.catalog[finalId] = rec
        rt.sim.scuffleBoard.getOrPut(finalId) { linkedMapOf("wins" to 0, "losses" to 0, "items_collected" to 0) }
        val baseProfile = AndroidHostRuntime.builtinCharacterProfile(finalId, rec.behaviorArchetype, rec.themeName)
        if (pack != null) {
            baseProfile.speechCadence = pack.str("speech_cadence", baseProfile.speechCadence)
            baseProfile.physicalBehavior = pack.str("physical_profile", baseProfile.physicalBehavior)
            rt.cascade.otherShells[finalId] = ShellSettingsProfileKt(
                chatAiMode = "Default",
                speechCadence = baseProfile.speechCadence,
                physicalBehavior = baseProfile.physicalBehavior,
            )
            rt.customCharacterDefaults[finalId] = baseProfile.copy()
        }
        rt.cascade.characterDefaults[finalId] = baseProfile
        val spawned = if (params.bool("spawn", false) || params.bool("spawn_immediately", false)) rt.spawnShell(finalId) else null
        rt.saveState()
        return linkedMapOf(
            "success" to true,
            "shell_id" to finalId,
            "shell" to rec.toMap(),
            "compiled_sprites" to compileMeta["compiled_sprites"],
            "catalog_count" to rt.catalog.size,
            "spawned_companion_id" to spawned,
        )
    }

    fun handleStoreApply(rt: AndroidHostRuntime, params: Map<String, Any?>, kind: String): Map<String, Any?> {
        val sid = rt.canonicalizeShellId(params.str("shell_id"))
        val rec = rt.catalog[sid] ?: throw IllegalArgumentException("Unknown shell_id '$sid'")
        when (kind) {
            "action" -> {
                val aid = params.str("action_id")
                if (ShellCatalogData.GENERIC_ACTIONS.none { it["id"] == aid }) throw IllegalArgumentException("Unknown action '$aid'")
                if (aid !in rec.appliedActions) rec.appliedActions.add(aid)
                rt.sim.companions.firstOrNull { it.shellId == sid }?.let { rt.setAction(it.companionId, aid) }
            }
            "recipe" -> {
                val rid = params.str("recipe_id")
                if (ShellCatalogData.SHELL_RECIPES.none { it["id"] == rid }) throw IllegalArgumentException("Unknown recipe '$rid'")
                if (rid !in rec.appliedRecipes) rec.appliedRecipes.add(rid)
            }
            "pack" -> {
                val pid = resolveCanonicalPackId(params.str("pack_id"))
                val pack = ShellCatalogData.BEHAVIOR_PACKS.firstOrNull { it["id"] == pid } ?: throw IllegalArgumentException("Unknown pack '$pid'")
                val cadence = pack.str("speech_cadence", "Chill")
                val phys = pack.str("physical_profile", "Balanced")
                rt.cascade.otherShells[sid] = ShellSettingsProfileKt(
                    chatAiMode = "Default",
                    speechCadence = cadence,
                    physicalBehavior = phys,
                )
                val existingDefault = rt.cascade.characterDefaults[sid]?.copy()
                    ?: AndroidHostRuntime.builtinCharacterProfile(sid, rec.behaviorArchetype, rec.themeName)
                existingDefault.speechCadence = cadence
                existingDefault.physicalBehavior = phys
                rt.cascade.characterDefaults[sid] = existingDefault
                rt.customCharacterDefaults[sid] = existingDefault.copy()
                if (pid !in rec.appliedRecipes) rec.appliedRecipes.add(pid)
            }
            "card" -> {
                val cid = params.str("card_id")
                val card = ShellCatalogData.CHARACTER_CARDS.firstOrNull { it["id"] == cid } ?: throw IllegalArgumentException("Unknown card '$cid'")
                rec.personalityPrompt = card.str("personality_prompt", rec.personalityPrompt)
                rec.quote = card.str("canonical_quote", rec.quote)
            }
        }
        rt.modifiedShellIds.add(sid)
        rt.saveState()
        return linkedMapOf("success" to true, "shell" to rec.toMap())
    }

    fun handleAiListModels(rt: AndroidHostRuntime, params: Map<String, Any?>): Map<String, Any?> {
        val p = AiBudgetManager.normalizeProvider(params.str("provider", "gemini"))
            ?: throw IllegalArgumentException("Unsupported provider")
        val ep = params.optStr("endpoint_override")
        val force = params.bool("live_refresh", false) || params.bool("force_refresh", false)
        val hasKey = synchronized(rt) { !rt.aiBudget.apiKeys[p].isNullOrBlank() }
        val models = if (hasKey || ep != null) {
            rt.aiBudget.fetchModelsForProvider(p, ep, forceRefresh = force)
        } else {
            rt.aiBudget.curatedModels(p)
        }
        return linkedMapOf(
            "provider" to p,
            "models" to models,
            "count" to models.size,
            "live_refreshed" to (force && (hasKey || ep != null)),
        )
    }

    fun handleAiHubState(rt: AndroidHostRuntime, params: Map<String, Any?> = emptyMap()): Map<String, Any?> {
        val ep = params.optStr("endpoint_override")
        val force = params.bool("live_refresh", false) || params.bool("force_refresh", false)
        val allProviders = listOf("gemini", "claude", "openrouter", "chatgpt")
        val keySnapshot = synchronized(rt) { LinkedHashMap(rt.aiBudget.apiKeys) }
        val flatModels = ArrayList<Map<String, Any?>>()
        val provs = allProviders.map { p ->
            val hasKey = !keySnapshot[p].isNullOrBlank()
            val pModels = if ((force && hasKey) || ep != null) {
                rt.aiBudget.fetchModelsForProvider(p, ep, forceRefresh = force)
            } else {
                rt.aiBudget.knownModels(p)
            }
            if (hasKey) flatModels.addAll(pModels)
            synchronized(rt) {
                linkedMapOf(
                    "provider" to p,
                    "has_key" to hasKey,
                    "masked_key" to rt.aiBudget.getMaskedKey(p),
                    "selected_model" to rt.aiBudget.selectedModels[p],
                    "models" to pModels,
                )
            }
        }
        if (flatModels.isEmpty()) {
            allProviders.forEach { flatModels.addAll(rt.aiBudget.curatedModels(it)) }
        }
        return synchronized(rt) {
            val activeProv = rt.aiBudget.preferredProvider?.takeIf { !rt.aiBudget.apiKeys[it].isNullOrBlank() } ?: allProviders.firstOrNull { !rt.aiBudget.apiKeys[it].isNullOrBlank() } ?: "gemini"
            val activeModel = rt.aiBudget.selectedModels[activeProv] ?: "gemini-2.5-flash"
            val cap = rt.aiBudget.hardCapUsd
            val spend = rt.aiBudget.currentSpendUsd
            val res = rt.aiBudget.totalReservedUsd()
            linkedMapOf(
                "providers" to provs,
                "active_provider" to activeProv,
                "active_model" to activeModel,
                "models" to flatModels,
                "antigravity_controller" to linkedMapOf("enabled" to rt.agyControllerEnabled, "autonomous_opt_in" to rt.autonomousMcpOptIn, "lease_hierarchy" to "Autonomous < Scheduled < Antigravity(TTL) < UserGrab"),
                "budget" to linkedMapOf("hard_cap_usd" to cap, "current_spend_usd" to spend, "reserved_usd" to res, "remaining_usd" to rt.aiBudget.remainingBudgetUsd(), "utilization_ratio" to if (cap > 0.0) ((spend + res) / cap).coerceIn(0.0, 1.0) else 1.0, "fallback_invocations" to rt.aiBudget.fallbackInvocations),
                "gemma_status" to rt.aiBudget.gemmaStatus,
            )
        }
    }

    fun handleAiSetKey(rt: AndroidHostRuntime, params: Map<String, Any?>): Map<String, Any?> {
        val prov = params.str("provider")
        if (prov.equals("antigravity", true)) {
            return synchronized(rt) {
                params.optBool("enabled")?.let { rt.agyControllerEnabled = it }
                params.optBool("autonomous_opt_in")?.let { rt.autonomousMcpOptIn = it }
                rt.saveState()
                linkedMapOf("success" to true, "antigravity_enabled" to rt.agyControllerEnabled, "autonomous_opt_in" to rt.autonomousMcpOptIn)
            }
        }
        val rawKey = params.optStr("key") ?: params.str("api_key")
        val norm = synchronized(rt) {
            if (!rt.aiBudget.setApiKey(prov, rawKey)) throw IllegalArgumentException("Unsupported provider '$prov'")
            val n = AiBudgetManager.normalizeProvider(prov)!!
            rt.saveState()
            n
        }
        if (params.bool("restore_only")) return mapOf("success" to true)
        val models = rt.aiBudget.fetchModelsForProvider(norm, params.optStr("endpoint_override"), forceRefresh = true)
        return synchronized(rt) {
            linkedMapOf("success" to true, "masked_key" to rt.aiBudget.getMaskedKey(norm), "models" to models)
        }
    }

    private fun collectMultimodalImages(rt: AndroidHostRuntime, params: Map<String, Any?>, prompt: String): List<Pair<String, String>> {
        val explicit = params.arr("images")?.mapNotNull { item ->
            val m = item as? Map<*, *> ?: return@mapNotNull null
            val raw = (m["data_base64"] ?: m["base64"] ?: m["data"] ?: m["preview_base64"])?.toString() ?: return@mapNotNull null
            val mime = ((m["mime_type"] ?: m["mimeType"])?.toString()?.trim()?.lowercase()?.takeIf { it.isNotEmpty() })
                ?: AiProviderHttpHelper.extractMimeFromDataUri(raw)
                ?: "image/jpeg"
            val clean = AiProviderHttpHelper.sanitizeBase64Payload(raw)
            if (clean.isNotEmpty()) mime to clean else null
        }.orEmpty()
        if (explicit.isNotEmpty()) return explicit
        if (params.optBool("include_latest_visual") == false) return emptyList()
        if (prompt.contains("[Attached file:")) {
            val att = rt.multimodal.attachments.lastOrNull() ?: return emptyList()
            val mime = att.str("mime_type").trim().lowercase()
            val b64 = att.optStr("preview_base64")?.let { AiProviderHttpHelper.sanitizeBase64Payload(it) }.orEmpty()
            return if (mime.startsWith("image/") && b64.isNotEmpty()) listOf(mime to b64) else emptyList()
        }
        val lastAtt = rt.multimodal.attachments.lastOrNull()
        val lastShot = rt.multimodal.screenshots.asReversed().firstOrNull { !it.optStr("base64_jpeg").isNullOrEmpty() }
        val attSeq = lastAtt?.numLong("seq", 0L) ?: -1L
        val shotSeq = lastShot?.numLong("seq", 0L) ?: -1L
        if (attSeq > shotSeq && lastAtt != null) {
            val mime = lastAtt.str("mime_type").trim().lowercase()
            val b64 = lastAtt.optStr("preview_base64")?.let { AiProviderHttpHelper.sanitizeBase64Payload(it) }.orEmpty()
            return if (mime.startsWith("image/") && b64.isNotEmpty()) listOf(mime to b64) else emptyList()
        }
        if (lastShot != null) {
            val b64 = AiProviderHttpHelper.sanitizeBase64Payload(lastShot.str("base64_jpeg"))
            if (b64.isNotEmpty()) return listOf("image/jpeg" to b64)
        }
        return emptyList()
    }

    fun handleBudgetQuery(
        rt: AndroidHostRuntime,
        params: Map<String, Any?>,
        priorHistory: List<Pair<String, String>> = emptyList(),
        charName: String = "Companion",
    ): Map<String, Any?> {
        val prompt = params.str("prompt", "Hello companion!")
        val sysPrompt = params.optStr("system_prompt") ?: "You are a helpful GhostNShell 2.0 companion."
        val epOverride = params.optStr("endpoint_override")?.trim()?.takeIf { it.isNotEmpty() }
        val parsedHistory = if (priorHistory.isNotEmpty()) {
            priorHistory
        } else {
            params.arr("history")?.mapNotNull { raw ->
                val m = raw as? Map<*, *> ?: return@mapNotNull null
                val r = m["role"]?.toString()?.trim()?.takeIf { it.isNotEmpty() } ?: return@mapNotNull null
                val t = (m["text"] ?: m["content"])?.toString()?.trim()?.takeIf { it.isNotEmpty() } ?: return@mapNotNull null
                r to t
            }.orEmpty()
        }

        val (prov, model, images, measured, cmax, resId, isSynthetic, hasExplicitMeasuredSimulation, hasRealLiveAttempt) = synchronized(rt) {
            val p = AiBudgetManager.normalizeProvider(params.str("provider", "gemini")) ?: "gemini"
            val m = params.optStr("model") ?: params.optStr("model_id") ?: rt.aiBudget.selectedModels[p] ?: rt.aiBudget.curatedModels(p).first().str("id", "gemini-2.5-flash")
            val imgs = collectMultimodalImages(rt, params, prompt)
            val historyTokEstimate = parsedHistory.sumOf { (it.second.length / 4L).coerceAtLeast(2L) }
            val defaultInTok = max(16L, prompt.length / 4L) + historyTokEstimate + (imgs.size * 258L)
            val inTok = if (params["input_tokens"] != null) params.numLong("input_tokens", defaultInTok) else defaultInTok
            val outTok = params.numLong("output_tokens", 96L)
            val meas = params.optDouble("measured_usd") ?: rt.aiBudget.calculateTokenCostUsd(m, inTok, outTok)
            val cm = (meas * 1.25).coerceAtLeast(0.0001)
            val configuredKey = rt.aiBudget.apiKeys[p]?.takeIf { it.isNotEmpty() }
            val synth = configuredKey != null && AiBudgetManager.isSyntheticOrOfflineKey(configuredKey)
            val explicitSim = params["measured_usd"] != null && configuredKey == null && epOverride == null
            val realAttempt = epOverride != null || (configuredKey != null && !synth && configuredKey.trim().length >= 20)
            val reservation = rt.aiBudget.reserveSpend(cm)
            BudgetPrepState(p, m, imgs, meas, cm, reservation, synth, explicitSim, realAttempt)
        }

        val fallbackMsg = "Hovering peacefully right beside you — local zero-cost fallback active!"
        var actualInTok: Long? = null
        var actualOutTok: Long? = null
        var settledUsd = 0.0
        val (usedPaid, reply) = if (resId != null) {
            if ((epOverride == null && isSynthetic) || hasExplicitMeasuredSimulation) {
                settledUsd = synchronized(rt) { rt.aiBudget.commitSpendSettled(resId, measured) ?: 0.0 }
                true to "[$model]: $fallbackMsg"
            } else if (hasRealLiveAttempt) {
                val live = rt.aiBudget.executeLiveProviderChat(prov, model, sysPrompt, prompt, images, epOverride, parsedHistory)
                synchronized(rt) {
                    if (live.isSuccess) {
                        val chatReply = live.getOrThrow()
                        val rawActualUsd = chatReply.usageTokens?.let { (aIn, aOut) ->
                            actualInTok = aIn; actualOutTok = aOut
                            rt.aiBudget.calculateTokenCostUsd(model, aIn, aOut)
                        } ?: measured
                        settledUsd = rt.aiBudget.commitSpendSettled(resId, rawActualUsd) ?: 0.0
                        true to chatReply.text
                    } else {
                        rt.aiBudget.refundReservation(resId)
                        rt.aiBudget.recordLocalFallback()
                        false to rt.aiBudget.executeLocalInferenceOrFallback(prompt, fallbackMsg, charName, parsedHistory)
                    }
                }
            } else {
                synchronized(rt) {
                    rt.aiBudget.refundReservation(resId)
                    rt.aiBudget.recordLocalFallback()
                    false to rt.aiBudget.executeLocalInferenceOrFallback(prompt, fallbackMsg, charName, parsedHistory)
                }
            }
        } else {
            synchronized(rt) {
                false to rt.aiBudget.executeLocalInferenceOrFallback(prompt, fallbackMsg, charName, parsedHistory)
            }
        }
        return synchronized(rt) {
            rt.saveState()
            linkedMapOf("used_paid_api" to usedPaid, "provider" to prov, "model" to model, "reply" to reply, "measured_usd" to measured, "settled_usd" to settledUsd, "actual_input_tokens" to actualInTok, "actual_output_tokens" to actualOutTok, "reserved_cmax_usd" to cmax, "current_spend_usd" to rt.aiBudget.currentSpendUsd, "hard_cap_usd" to rt.aiBudget.hardCapUsd, "remaining_usd" to rt.aiBudget.remainingBudgetUsd(), "fallback_invocations" to rt.aiBudget.fallbackInvocations)
        }
    }

    private data class BudgetPrepState(
        val prov: String,
        val model: String,
        val images: List<Pair<String, String>>,
        val measured: Double,
        val cmax: Double,
        val resId: Long?,
        val isSynthetic: Boolean,
        val hasExplicitMeasuredSimulation: Boolean,
        val hasRealLiveAttempt: Boolean,
    )

    private fun isRouteKeywordModel(raw: String): Boolean {
        return when (raw.trim().lowercase()) {
            "generative", "local_gemma", "gemma_2b", "gemma-2b", "gemma", "local",
            "antigravity", "antigravity_agent", "agy",
            "static", "phrase" -> true
            else -> false
        }
    }

    fun handleTalkBarSend(rt: AndroidHostRuntime, params: Map<String, Any?>, nowSec: Double): Map<String, Any?> {
        val rawMsg = (params.optStr("message") ?: params.optStr("prompt") ?: params.str("text")).trim()
        if (rawMsg.isEmpty()) throw IllegalArgumentException("message required")
        val userId = params.str("human_user_id", "default_user")

        val prep = synchronized(rt) {
            var mentionedCompanion: CompanionEntity? = null
            var msg = rawMsg
            if (rawMsg.startsWith("@") && rawMsg.length > 1) {
                val token = rawMsg.substring(1).takeWhile { !it.isWhitespace() && it != ':' && it != ',' }
                if (token.isNotEmpty()) {
                    val normMention = rt.canonicalizeShellId(token)
                    mentionedCompanion = rt.sim.companions.firstOrNull { comp ->
                        val compNorm = rt.canonicalizeShellId(comp.shellId)
                        val disp = rt.sim.getCharacterName(comp.shellId, userId, rt.catalog[comp.shellId]?.name ?: comp.shellId)
                        compNorm.equals(normMention, ignoreCase = true) ||
                            comp.shellId.equals(token, ignoreCase = true) ||
                            disp.startsWith(token, ignoreCase = true)
                    } ?: if (rt.catalog.containsKey(normMention)) {
                        val spawnedId = rt.findOrSpawnShell(normMention, 480f)
                        rt.sim.companions.firstOrNull { it.companionId == spawnedId }
                    } else {
                        null
                    }
                    if (mentionedCompanion != null) {
                        val stripped = rawMsg.substring(1 + token.length).trimStart(':', ',', ' ')
                        msg = stripped.ifEmpty { "Hello!" }
                    }
                }
            }

            val c = mentionedCompanion
                ?: rt.sim.companions.firstOrNull { it.companionId == params.numInt("companion_id", -1) }
                ?: rt.sim.companions.firstOrNull()
                ?: run { val id = rt.spawnShell("antigravity"); rt.sim.companions.first { it.companionId == id } }
            val isMain = rt.sim.companions.firstOrNull()?.companionId == c.companionId
            val rec = rt.catalog[c.shellId]
            val charName = rt.sim.getCharacterName(c.shellId, userId, rec?.name ?: c.shellId)
            val userDisplay = params.optStr("user")?.trim()?.takeIf { it.isNotEmpty() }
                ?: params.optStr("user_name")?.trim()?.takeIf { it.isNotEmpty() }
                ?: rt.cascade.userDisplayName.trim().ifEmpty { "Explorer" }

            val attachedPreview = params.optStr("attached_image_base64")?.let { it.takeIf { data -> data.length <= 131_072 }?.let { data -> AiProviderHttpHelper.sanitizeBase64Payload(data) } }
                ?: (params.arr("images")?.firstOrNull() as? Map<*, *>)?.let { m ->
                    (m["data_base64"] ?: m["base64"] ?: m["preview_base64"])?.toString()?.let { it.takeIf { data -> data.length <= 131_072 }?.let { data -> AiProviderHttpHelper.sanitizeBase64Payload(data) } }
                }

            if (msg.startsWith("/")) {
                val slashToken = msg.takeWhile { !it.isWhitespace() }.lowercase()
                val slashArg = msg.substringAfter(msg.takeWhile { !it.isWhitespace() }, "").trim()
                when (slashToken) {
                    "/clear" -> {
                        rt.chatHistory.clear()
                        c.speechText = ""
                        c.ui.bubble.messageModalOpen = false
                        rt.saveState()
                        return linkedMapOf(
                            "companion_id" to c.companionId,
                            "shell_id" to c.shellId,
                            "character_name" to charName,
                            "reply" to "Chat history cleared.",
                            "slash_command" to "clear",
                            "route_used" to "SlashCommand",
                            "chat_open" to c.ui.bubble.chatDialogOpen,
                            "message_modal_open" to false,
                            "bubble_visible" to false,
                        )
                    }
                    "/cheer" -> {
                        if (c.isSnoozed) c.wakeFromSnooze()
                        rt.setAction(c.companionId, "Cheer", 4.5)
                        val reply = "$charName cheers wholeheartedly with you, $userDisplay!"
                        c.speechText = reply
                        c.ui.bubble.messageModalOpen = true
                        rt.recordChatMessage("user", userDisplay, c.shellId, c.companionId, rawMsg, attachedPreview)
                        rt.recordChatMessage("assistant", charName, c.shellId, c.companionId, reply)
                        rt.saveState()
                        return linkedMapOf(
                            "companion_id" to c.companionId,
                            "shell_id" to c.shellId,
                            "character_name" to charName,
                            "reply" to reply,
                            "slash_command" to "cheer",
                            "route_used" to "SlashCommand",
                            "chat_open" to c.ui.bubble.chatDialogOpen,
                            "message_modal_open" to true,
                            "bubble_visible" to false,
                        )
                    }
                    "/snooze" -> {
                        c.enterSilentSnooze(nowSec, rt.sim.groundY())
                        rt.sim.syncDirectBuffer()
                        rt.recordChatMessage("user", userDisplay, c.shellId, c.companionId, rawMsg, attachedPreview)
                        rt.recordChatMessage("assistant", charName, c.shellId, c.companionId, "[Silent Snooze]")
                        rt.saveState()
                        return linkedMapOf(
                            "companion_id" to c.companionId,
                            "shell_id" to c.shellId,
                            "character_name" to charName,
                            "reply" to "",
                            "speech" to null,
                            "active_speech" to null,
                            "slash_command" to "snooze",
                            "route_used" to "SlashCommand",
                            "is_snoozed" to true,
                            "snooze_zzz_visible" to c.isSnoozeZzzVisible(nowSec),
                            "snooze_zzz_remaining_ms" to c.snoozeZzzRemainingMs(nowSec),
                            "message_modal_open" to false,
                            "chat_open" to false,
                            "button_tray_open" to false,
                            "expanded_panel_open" to false,
                            "bubble_visible" to false,
                            "unread_count" to 0,
                        )
                    }
                    "/wake" -> {
                        c.wakeFromSnooze()
                        rt.sim.syncDirectBuffer()
                        rt.recordChatMessage("user", userDisplay, c.shellId, c.companionId, rawMsg, attachedPreview)
                        rt.recordChatMessage("assistant", charName, c.shellId, c.companionId, "[Awake]")
                        rt.saveState()
                        return linkedMapOf(
                            "companion_id" to c.companionId,
                            "shell_id" to c.shellId,
                            "character_name" to charName,
                            "reply" to "",
                            "slash_command" to "wake",
                            "route_used" to "SlashCommand",
                            "is_snoozed" to false,
                            "message_modal_open" to false,
                            "chat_open" to false,
                            "button_tray_open" to false,
                            "bubble_visible" to false,
                        )
                    }
                    "/hover" -> {
                        rt.cascade.hoverModalEnabled = !rt.cascade.hoverModalEnabled
                        val reply = if (rt.cascade.hoverModalEnabled) "On-Hover Shell Modal enabled." else "On-Hover Shell Modal disabled."
                        if (!c.isSnoozed && !rt.cascade.doNotDisturb) {
                            c.speechText = reply
                            c.userInitiatedSpeech = true
                            c.ui.bubble.messageModalOpen = true
                        }
                        rt.recordChatMessage("user", userDisplay, c.shellId, c.companionId, rawMsg, attachedPreview)
                        rt.recordChatMessage("assistant", charName, c.shellId, c.companionId, reply)
                        rt.saveState()
                        return linkedMapOf(
                            "companion_id" to c.companionId,
                            "shell_id" to c.shellId,
                            "character_name" to charName,
                            "reply" to reply,
                            "hover_modal_enabled" to rt.cascade.hoverModalEnabled,
                            "slash_command" to "hover",
                            "route_used" to "SlashCommand",
                            "chat_open" to c.ui.bubble.chatDialogOpen,
                            "bubble_visible" to false,
                        )
                    }
                    "/dnd", "/mute" -> {
                        val nextDnd = when (slashArg.lowercase()) {
                            "on", "true", "1", "enable", "enabled" -> true
                            "off", "false", "0", "disable", "disabled" -> false
                            else -> !rt.cascade.doNotDisturb
                        }
                        rt.cascade.doNotDisturb = nextDnd
                        val reply = if (nextDnd) {
                            "Do Not Disturb enabled — notifications and autonomous messages muted."
                        } else {
                            "Do Not Disturb disabled — notifications restored."
                        }
                        if (nextDnd) {
                            for (comp in rt.sim.companions) {
                                comp.speechText = ""
                                comp.userInitiatedSpeech = false
                                comp.ui.bubble.clearForDoNotDisturb()
                            }
                        } else if (!c.isSnoozed) {
                            c.speechText = reply
                            c.userInitiatedSpeech = true
                            c.ui.bubble.messageModalOpen = true
                        }
                        rt.recordChatMessage("user", userDisplay, c.shellId, c.companionId, rawMsg, attachedPreview)
                        rt.recordChatMessage("assistant", charName, c.shellId, c.companionId, reply)
                        rt.saveState()
                        return linkedMapOf(
                            "companion_id" to c.companionId,
                            "shell_id" to c.shellId,
                            "character_name" to charName,
                            "reply" to reply,
                            "speech" to if (nextDnd || c.isSnoozed) null else reply,
                            "do_not_disturb" to nextDnd,
                            "slash_command" to "dnd",
                            "route_used" to "SlashCommand",
                            "chat_open" to c.ui.bubble.chatDialogOpen,
                            "message_modal_open" to (!nextDnd && !c.isSnoozed),
                            "bubble_visible" to false,
                            "unread_count" to 0,
                        )
                    }
                    "/pin" -> {
                        if (c.isSnoozed) c.wakeFromSnooze()
                        c.isPinned = !c.isPinned
                        if (c.isPinned) {
                            c.vx = 0f
                            c.vy = 0f
                        }
                        rt.sim.syncDirectBuffer()
                        val reply = if (c.isPinned) "Pinned in place." else "Unpinned and free to roam."
                        c.speechText = reply
                        c.ui.bubble.messageModalOpen = true
                        rt.recordChatMessage("user", userDisplay, c.shellId, c.companionId, rawMsg, attachedPreview)
                        rt.recordChatMessage("assistant", charName, c.shellId, c.companionId, reply)
                        rt.saveState()
                        return linkedMapOf(
                            "companion_id" to c.companionId,
                            "shell_id" to c.shellId,
                            "character_name" to charName,
                            "reply" to reply,
                            "is_pinned" to c.isPinned,
                            "slash_command" to "pin",
                            "route_used" to "SlashCommand",
                            "chat_open" to c.ui.bubble.chatDialogOpen,
                            "bubble_visible" to false,
                        )
                    }
                    "/meat", "/coin", "/cake" -> {
                        val kind = slashToken.removePrefix("/")
                        val iid = rt.nextItemId++
                        rt.sim.items.add(WorldItemKt(iid, kind, c.x, (c.y - 120f).coerceAtLeast(80f)))
                        c.ui.buttonTrayOpen = false
                        c.ui.expandedMode = null
                        val reply = "Dropped a fresh $kind!"
                        if (!c.isSnoozed) {
                            c.speechText = reply
                            c.ui.bubble.messageModalOpen = true
                        }
                        rt.recordChatMessage("user", userDisplay, c.shellId, c.companionId, rawMsg, attachedPreview)
                        rt.recordChatMessage("assistant", charName, c.shellId, c.companionId, reply)
                        rt.saveState()
                        return linkedMapOf(
                            "companion_id" to c.companionId,
                            "shell_id" to c.shellId,
                            "character_name" to charName,
                            "reply" to reply,
                            "slash_command" to kind,
                            "route_used" to "SlashCommand",
                            "chat_open" to c.ui.bubble.chatDialogOpen,
                            "bubble_visible" to false,
                        )
                    }
                    "/center", "/walk", "/climb", "/jump", "/signature", "/size", "/theme", "/light" -> {
                        val cmdName = slashToken.removePrefix("/")
                        if (c.isSnoozed) c.wakeFromSnooze()
                        when (cmdName) {
                            "center" -> {
                                c.x = rt.sim.screenWidth * 0.5f
                                c.y = rt.sim.groundY()
                                c.vx = 0f
                                c.vy = 0f
                                c.isClimbing = false
                                c.isGrounded = true
                            }
                            "walk" -> rt.setAction(c.companionId, "Walk", 4.0)
                            "climb" -> rt.setAction(c.companionId, "ClimbWall", 5.0)
                            "jump" -> {
                                c.vy = -360f
                                c.isGrounded = false
                                rt.setAction(c.companionId, "Jump", 2.0)
                            }
                            "signature" -> rt.setAction(c.companionId, rec?.specialActionName ?: "Cheer", 3.5)
                            "size" -> {
                                val nextScale = ShellSizing.presets[ShellSizing.nextIndex(c.sizeScale)]
                                c.explicitSizeOverride = nextScale
                                c.sizeScale = nextScale
                            }
                            "theme" -> {
                                val themes = listOf("Obsidian", "GoogleLight", "Aurora", "Sakura", "Solaris", "Cyber", "Catppuccin", "DarkGlass")
                                val idx = themes.indexOfFirst { it.equals(rt.activeThemeName, ignoreCase = true) }
                                rt.activeThemeName = themes[(idx + 1).mod(themes.size)]
                            }
                            "light" -> {
                                val norm = rt.canonicalizeShellId(c.shellId)
                                val cur = rt.cascade.isShellLightingEnabled(norm, rt.perfMode.isLightingActive())
                                rt.cascade.perShellLightingOverrides[norm] = !cur
                            }
                        }
                        rt.sim.syncDirectBuffer()
                        val reply = "Executed /$cmdName."
                        c.speechText = reply
                        c.ui.bubble.messageModalOpen = true
                        rt.recordChatMessage("user", userDisplay, c.shellId, c.companionId, rawMsg, attachedPreview)
                        rt.recordChatMessage("assistant", charName, c.shellId, c.companionId, reply)
                        rt.saveState()
                        return linkedMapOf(
                            "companion_id" to c.companionId,
                            "shell_id" to c.shellId,
                            "character_name" to charName,
                            "reply" to reply,
                            "slash_command" to cmdName,
                            "route_used" to "SlashCommand",
                            "chat_open" to c.ui.bubble.chatDialogOpen,
                            "bubble_visible" to false,
                        )
                    }
                    "/zen" -> {
                        rt.cascade.systemSpeechCadence = "Zen"
                        rt.cascade.systemPhysicalBehavior = "Zen"
                        val targetTier = if (isMain) rt.cascade.mainShell else rt.cascade.otherShells.getOrPut(c.shellId) { ShellSettingsProfileKt() }
                        targetTier.speechCadence = "Zen"
                        targetTier.physicalBehavior = "Zen"
                        val reply = "Deep Work Zen engaged—quietly keeping watch at the edge."
                        c.speechText = reply
                        rt.recordChatMessage("user", userDisplay, c.shellId, c.companionId, rawMsg, attachedPreview)
                        rt.recordChatMessage("assistant", charName, c.shellId, c.companionId, reply)
                        rt.saveState()
                        return linkedMapOf(
                            "companion_id" to c.companionId,
                            "shell_id" to c.shellId,
                            "character_name" to charName,
                            "reply" to reply,
                            "slash_command" to "zen",
                            "route_used" to "SlashCommand",
                            "chat_open" to c.ui.bubble.chatDialogOpen,
                            "bubble_visible" to c.ui.bubble.isVisible(nowSec),
                        )
                    }
                    "/vision" -> {
                        val realImages = collectMultimodalImages(rt, params, "[Mobile Screenshot] /vision")
                        if (realImages.isEmpty()) {
                            val reply = "$charName: Ready to inspect your screen—tap Snapshot in Vision or attach an image!"
                            c.speechText = reply
                            c.ui.bubble.pushIncomingMessage()
                            rt.recordChatMessage("user", userDisplay, c.shellId, c.companionId, rawMsg, attachedPreview)
                            rt.recordChatMessage("assistant", charName, c.shellId, c.companionId, reply)
                            rt.saveState()
                            return linkedMapOf(
                                "companion_id" to c.companionId,
                                "shell_id" to c.shellId,
                                "character_name" to charName,
                                "reply" to reply,
                                "slash_command" to "vision",
                                "honest_no_capture" to true,
                                "trigger_vision_capture" to true,
                                "route_used" to "SlashCommand",
                                "chat_open" to c.ui.bubble.chatDialogOpen,
                                "bubble_visible" to c.ui.bubble.isVisible(nowSec),
                            )
                        }
                        msg = slashArg.ifEmpty { "Describe what is currently visible on the screen." }
                    }
                }
            }

            val isBackgroundOoda = rawMsg.startsWith("[OODA") || params.bool("autonomous", false)
            if (isBackgroundOoda && rt.cascade.doNotDisturb) {
                return linkedMapOf(
                    "companion_id" to c.companionId,
                    "shell_id" to c.shellId,
                    "character_name" to charName,
                    "reply" to "",
                    "speech" to null,
                    "suppressed_by_dnd" to true,
                    "do_not_disturb" to true,
                    "route_used" to "SuppressedByDnd",
                    "chat_open" to c.ui.bubble.chatDialogOpen,
                    "message_modal_open" to false,
                    "bubble_visible" to false,
                    "unread_count" to 0,
                )
            }

            val epOverride = params.optStr("endpoint_override")?.trim()?.takeIf { it.isNotEmpty() }
            val anyCloudKey = epOverride != null || rt.aiBudget.apiKeys.values.any { k ->
                k.isNotBlank() && (AiBudgetManager.isSyntheticOrOfflineKey(k) || k.trim().length >= 20)
            }
            val eff = rt.cascade.resolveEffective(c.shellId, isMain, hasCloudKey = anyCloudKey)
            val turn = rt.conversationTurns[c.companionId] ?: 0
            rt.conversationTurns[c.companionId] = turn + 1
            val matchedRuleLine = rt.sim.customRules.firstOrNull { r ->
                r.enabled && r.messagePattern.isNotEmpty() && r.matchesShell(c.shellId) &&
                    SafeLinearRegexKt.matches(r.messagePattern, msg, caseInsensitive = false)
            }?.speakText
            val fallback = matchedRuleLine ?: rec?.quote ?: "$charName: Right beside you!"
            val baseSysPrompt = rec?.personalityPrompt?.takeIf { it.isNotBlank() }?.let { "$it\nCharacter name: $charName. Speaking with user '$userDisplay'." }
                ?: "You are $charName, a GhostNShell 2.0 companion speaking with '$userDisplay'."
            val focusNote = rt.cascade.userFocusPriorities.trim()
            val sysPrompt = if (focusNote.isNotEmpty()) "$baseSysPrompt\nUser focus priorities: $focusNote" else baseSysPrompt
            var trigger = if (eff.chatAiMode == "Custom") {
                if (turn == 0) eff.customInitialTrigger else eff.customFollowUpTrigger
            } else eff.chatAiMode

            val explicitProv = params.optStr("provider")?.trim()?.takeIf { it.isNotEmpty() }?.let { AiBudgetManager.normalizeProvider(it) }
            val explicitModel = (params.optStr("model") ?: params.optStr("model_id"))?.trim()?.takeIf { it.isNotEmpty() }
            val modelOverride = eff.modelOverride.trim().takeIf { it.isNotEmpty() && !it.equals("Default", ignoreCase = true) }
            val effectiveModelDirective = explicitModel ?: modelOverride
            var inferredOverrideProv: String? = null
            if (effectiveModelDirective != null) {
                when (effectiveModelDirective.lowercase()) {
                    "generative", "local_gemma", "gemma_2b", "gemma-2b", "gemma", "local" -> trigger = "Generative"
                    "antigravity_agent", "antigravity", "agy" -> trigger = "Antigravity"
                    "static", "phrase" -> trigger = "Static"
                    else -> {
                        inferredOverrideProv = AiBudgetManager.inferProviderForModel(effectiveModelDirective)
                        if (trigger == "Generative" && anyCloudKey) {
                            trigger = "API"
                        }
                    }
                }
            }

            val activeProv = explicitProv?.takeIf { epOverride != null || !rt.aiBudget.apiKeys[it].isNullOrBlank() }
                ?: inferredOverrideProv?.takeIf { epOverride != null || !rt.aiBudget.apiKeys[it].isNullOrBlank() }
                ?: rt.aiBudget.preferredProvider?.takeIf { !rt.aiBudget.apiKeys[it].isNullOrBlank() }
                ?: listOf("gemini", "claude", "openrouter", "chatgpt").firstOrNull { !rt.aiBudget.apiKeys[it].isNullOrBlank() }
                ?: explicitProv
                ?: inferredOverrideProv
                ?: "gemini"
            val hasApiRouteCredential = epOverride != null || !rt.aiBudget.apiKeys[activeProv].isNullOrBlank()
            val activeModel = explicitModel?.takeIf { !isRouteKeywordModel(it) }
                ?: modelOverride?.takeIf { !isRouteKeywordModel(it) }
                ?: rt.aiBudget.selectedModels[activeProv]
                ?: rt.aiBudget.curatedModels(activeProv).first().str("id", "gemini-2.5-flash")

            val priorHistory: List<Pair<String, String>> = rt.chatHistory
                .asSequence()
                .filter { it.str("shell_id") == c.shellId }
                .mapNotNull { entry ->
                    val r = entry.str("role").trim()
                    val t = entry.str("text").trim()
                    if (r.isNotEmpty() && t.isNotEmpty()) r to t else null
                }
                .toList()
                .takeLast(12)

            TalkPrepState(
                companionId = c.companionId,
                shellId = c.shellId,
                charName = charName,
                userDisplay = userDisplay,
                attachedPreview = attachedPreview,
                msg = msg,
                fallback = fallback,
                sysPrompt = sysPrompt,
                trigger = trigger,
                activeProv = activeProv,
                activeModel = activeModel,
                hasApiRouteCredential = hasApiRouteCredential,
                epOverride = epOverride,
                priorHistory = priorHistory,
                chatDisplayMode = eff.chatDisplayMode,
                agyEnabled = rt.agyControllerEnabled,
            )
        }

        var usedPaid = false
        var actualInTok: Any? = null
        var actualOutTok: Any? = null
        var settledUsd: Any? = null
        val rawReply = when (prep.trigger) {
            "Static", "Phrase" -> prep.fallback
            "Antigravity" -> if (prep.agyEnabled) "[Antigravity -> ${prep.charName}]: ${prep.fallback}" else prep.fallback
            "API", "Api" -> if (prep.hasApiRouteCredential) {
                val historyMaps = prep.priorHistory.map { (r, t) -> linkedMapOf<String, Any?>("role" to r, "text" to t) }
                val qParams = linkedMapOf<String, Any?>(
                    "provider" to prep.activeProv,
                    "model" to prep.activeModel,
                    "system_prompt" to prep.sysPrompt,
                    "prompt" to prep.msg,
                    "history" to historyMaps,
                )
                params["images"]?.let { qParams["images"] = it }
                qParams["include_latest_visual"] = params.optBool("include_latest_visual") ?: rawMsg.startsWith("/vision")
                prep.epOverride?.let { qParams["endpoint_override"] = it }
                val res = handleBudgetQuery(rt, qParams, priorHistory = prep.priorHistory, charName = prep.charName)
                usedPaid = res.bool("used_paid_api")
                actualInTok = res["actual_input_tokens"]
                actualOutTok = res["actual_output_tokens"]
                settledUsd = if (usedPaid) res["settled_usd"] else null
                res.str("reply", prep.fallback)
            } else {
                synchronized(rt) {
                    rt.aiBudget.executeLocalInferenceOrFallback(prep.msg, prep.fallback, charName = prep.charName, history = prep.priorHistory)
                }
            }
            else -> synchronized(rt) {
                rt.aiBudget.executeLocalInferenceOrFallback(prep.msg, prep.fallback, charName = prep.charName, history = prep.priorHistory)
            }
        }

        return synchronized(rt) {
            val c = rt.sim.companions.firstOrNull { it.companionId == prep.companionId }
            val targetDisplay = params.optStr("target")?.trim()?.takeIf { it.isNotEmpty() } ?: prep.userDisplay
            val rendered = SafeLinearMacroEngineKt.substitute(rawReply, mapOf("char" to prep.charName, "character_name" to prep.charName, "user" to prep.userDisplay, "user_name" to prep.userDisplay, "target" to targetDisplay))
            if (c != null && !c.isSnoozed) {
                c.speechText = rendered
                c.userInitiatedSpeech = true
                c.ui.bubble.messageModalOpen = true
                c.ui.bubble.unreadMessageCount = 0
                c.ui.bubble.pendingUnreadText = ""
            }
            rt.recordChatMessage("user", prep.userDisplay, prep.shellId, prep.companionId, rawMsg, prep.attachedPreview)
            rt.recordChatMessage("assistant", prep.charName, prep.shellId, prep.companionId, rendered)
            rt.saveState()
            linkedMapOf(
                "companion_id" to prep.companionId,
                "shell_id" to prep.shellId,
                "character_name" to prep.charName,
                "reply" to if (c?.isSnoozed == true) "" else rendered,
                "speech" to c?.speechText?.takeIf { it.isNotBlank() && !c.isSnoozed },
                "route_used" to prep.trigger,
                "provider_used" to prep.activeProv,
                "model_used" to prep.activeModel,
                "chat_display_mode" to prep.chatDisplayMode,
                "used_paid_api" to usedPaid,
                "actual_input_tokens" to actualInTok,
                "actual_output_tokens" to actualOutTok,
                "settled_usd" to settledUsd,
                "chat_open" to (c?.ui?.bubble?.chatDialogOpen ?: false),
                "message_modal_open" to (c?.ui?.bubble?.messageModalOpen ?: false),
                "bubble_visible" to (c?.ui?.bubble?.isVisible(nowSec, isSnoozed = c.isSnoozed, doNotDisturb = rt.cascade.doNotDisturb) ?: false),
            )
        }
    }

    private data class TalkPrepState(
        val companionId: Int,
        val shellId: String,
        val charName: String,
        val userDisplay: String,
        val attachedPreview: String?,
        val msg: String,
        val fallback: String,
        val sysPrompt: String,
        val trigger: String,
        val activeProv: String,
        val activeModel: String,
        val hasApiRouteCredential: Boolean,
        val epOverride: String?,
        val priorHistory: List<Pair<String, String>>,
        val chatDisplayMode: String,
        val agyEnabled: Boolean,
    )
}
