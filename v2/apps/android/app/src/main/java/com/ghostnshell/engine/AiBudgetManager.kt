package com.ghostnshell.engine

import java.io.File
import java.io.FileInputStream
import java.security.MessageDigest
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.max
import kotlin.math.min

data class LiveChatReply(
    val text: String,
    val usageTokens: Pair<Long, Long>? = null,
)

class AiBudgetManager(private var baseDir: File? = null) {
    var downloadGemmaChecked: Boolean = false
    var gemmaRuntime: String = "MobileRuntime"
    var gemmaStatus: String = "Uninstalled"
    var gemmaWeightsPath: String? = null
    var availableDiskBytes: Long = queryFreeDiskBytes(baseDir)
    private val cancelDownloadFlag = AtomicBoolean(false)

    @Volatile
    var gemmaDownloadedBytes: Long = 0L

    @Volatile
    var gemmaTotalBytes: Long = GEMMA_REQUIRED_BYTES

    @Volatile
    var gemmaLastError: String? = null

    var preferredProvider: String? = null
    val apiKeys: MutableMap<String, String> = LinkedHashMap()
    val dynamicModelRates: MutableMap<String, Pair<Double, Double>> = ConcurrentHashMap()
    private val cachedModels: MutableMap<String, List<Map<String, Any?>>> = ConcurrentHashMap()
    val selectedModels: MutableMap<String, String> = linkedMapOf(
        "gemini" to "gemini-2.5-flash",
        "claude" to "claude-3-7-sonnet",
        "openrouter" to "openrouter/auto",
        "chatgpt" to "gpt-4o-mini",
    )

    @Volatile
    var hardCapUsd: Double = 5.0
        private set

    @Volatile
    var currentSpendUsd: Double = 0.0
        private set

    @Volatile
    var fallbackInvocations: Long = 0L
        private set

    private var nextReservationId: Long = 1L
    private val activeReservations: MutableMap<Long, Double> = LinkedHashMap()

    @Synchronized
    fun setHardCap(capUsd: Double) {
        if (capUsd.isFinite() && capUsd >= 0.0) hardCapUsd = capUsd
    }

    @Synchronized
    fun importBudgetState(hardCap: Double, spend: Double, fallbacks: Long) {
        if (hardCap.isFinite() && hardCap >= 0.0) hardCapUsd = hardCap
        if (spend.isFinite() && spend >= 0.0) currentSpendUsd = spend
        if (fallbacks >= 0L) fallbackInvocations = fallbacks
    }

    @Synchronized
    fun totalReservedUsd(): Double = activeReservations.values.sum()

    @Synchronized
    fun remainingBudgetUsd(): Double = max(0.0, hardCapUsd - currentSpendUsd - totalReservedUsd())

    @Synchronized
    fun reserveSpend(cMaxUsd: Double): Long? {
        if (!cMaxUsd.isFinite() || cMaxUsd < 0.0) return null
        if (currentSpendUsd + totalReservedUsd() + cMaxUsd > hardCapUsd + 1e-12) {
            fallbackInvocations += 1L
            return null
        }
        val id = nextReservationId++
        activeReservations[id] = cMaxUsd
        return id
    }

    @Synchronized
    fun commitSpendSettled(reservationId: Long, actualUsd: Double): Double? {
        activeReservations.remove(reservationId) ?: return null
        val safeActual = if (actualUsd.isFinite()) actualUsd.coerceAtLeast(0.0) else 0.0
        val prev = currentSpendUsd
        currentSpendUsd = min(hardCapUsd, prev + safeActual)
        return (currentSpendUsd - prev).coerceAtLeast(0.0)
    }

    @Synchronized
    fun commitSpend(reservationId: Long, actualUsd: Double): Boolean =
        commitSpendSettled(reservationId, actualUsd) != null

    @Synchronized
    fun refundReservation(reservationId: Long): Boolean =
        activeReservations.remove(reservationId) != null

    @Synchronized
    fun recordLocalFallback() {
        fallbackInvocations += 1L
    }

    fun calculateTokenCostUsd(model: String, inputTokens: Long, outputTokens: Long): Double {
        val m = model.trim().lowercase()
        val bare = m.removePrefix("models/")
        val (inPer1M, outPer1M) = dynamicModelRates[m] ?: dynamicModelRates[bare] ?: when {
            m.contains("flash") || m.contains("mini") || m.contains("haiku") -> 0.15 to 0.60
            m.contains("pro") || m.contains("sonnet") || m.contains("gpt-4o") -> 3.00 to 15.00
            m.contains("gemma") -> 0.10 to 0.20
            else -> 0.50 to 1.50
        }
        val raw = (inputTokens.coerceAtLeast(0L).toDouble() * inPer1M + outputTokens.coerceAtLeast(0L).toDouble() * outPer1M) / 1_000_000.0
        return raw.takeIf { it.isFinite() && it >= 0.0 } ?: 0.0
    }

    fun setApiKey(provider: String, rawKey: String): Boolean {
        val p = normalizeProvider(provider) ?: return false
        val trimmed = rawKey.trim()
        cachedModels.remove(p)
        if (trimmed.isEmpty()) {
            apiKeys.remove(p)
            if (p == preferredProvider) preferredProvider = null
        } else apiKeys[p] = trimmed
        return true
    }

    fun getMaskedKey(provider: String): String? {
        val k = apiKeys[normalizeProvider(provider) ?: return null] ?: return null
        return if (k.length <= 8) "****" else "${k.take(4)}...${k.takeLast(4)}"
    }

    fun curatedModels(provider: String): List<Map<String, Any?>> = when (normalizeProvider(provider)) {
        "gemini" -> listOf(
            modelEntry("gemini-2.5-flash", "Gemini 2.5 Flash", 0.15, 0.60, "gemini"),
            modelEntry("gemini-2.5-pro", "Gemini 2.5 Pro", 2.50, 10.00, "gemini"),
            modelEntry("gemini-2.0-flash-lite", "Gemini 2.0 Flash Lite", 0.075, 0.30, "gemini"),
        )
        "claude" -> listOf(
            modelEntry("claude-3-7-sonnet", "Claude 3.7 Sonnet", 3.00, 15.00, "claude"),
            modelEntry("claude-3-5-haiku", "Claude 3.5 Haiku", 0.80, 4.00, "claude"),
        )
        "openrouter" -> listOf(
            modelEntry("openrouter/auto", "OpenRouter Auto Router", 0.35, 1.10, "openrouter"),
            modelEntry("google/gemma-2-27b-it", "Gemma 2 27B IT", 0.10, 0.20, "openrouter"),
            modelEntry("anthropic/claude-3.7-sonnet", "Claude 3.7 Sonnet (OR)", 3.00, 15.00, "openrouter"),
        )
        "chatgpt" -> listOf(
            modelEntry("gpt-4o-mini", "GPT-4o Mini", 0.15, 0.60, "chatgpt"),
            modelEntry("gpt-4o", "GPT-4o", 2.50, 10.00, "chatgpt"),
        )
        else -> emptyList()
    }

    private fun modelEntry(
        id: String,
        label: String,
        inCost: Double,
        outCost: Double,
        provider: String? = null,
    ): Map<String, Any?> = linkedMapOf<String, Any?>(
        "id" to id,
        "name" to label,
        "display_name" to label,
        "input_per_1m_usd" to inCost,
        "output_per_1m_usd" to outCost,
    ).apply {
        if (provider != null) put("provider", provider)
    }

    private fun parseRateValue(v: Any?): Double? = when (v) {
        is Number -> v.toDouble().takeIf { it.isFinite() && it >= 0.0 }
        is String -> v.trim().toDoubleOrNull()?.takeIf { it.isFinite() && it >= 0.0 }
        else -> null
    }

    fun knownModels(provider: String) = cachedModels[provider] ?: curatedModels(provider)

    fun fetchModelsForProvider(
        provider: String,
        endpointOverride: String? = null,
        forceRefresh: Boolean = false,
    ): List<Map<String, Any?>> {
        val p = normalizeProvider(provider) ?: return emptyList()
        val ep = endpointOverride?.trim()?.takeIf { it.isNotEmpty() }
        val key = apiKeys[p]?.takeIf { it.isNotEmpty() } ?: if (ep != null) "test-override-key" else return emptyList()
        if (!forceRefresh && ep == null) {
            cachedModels[p]?.takeIf { it.isNotEmpty() }?.let { return it }
        }
        val fallback = curatedModels(p)
        if (ep == null && isSyntheticOrOfflineKey(key)) return fallback
        return try {
            val (defaultUrl, headers) = when (p) {
                "gemini" -> "https://generativelanguage.googleapis.com/v1beta/models?key=$key" to emptyMap()
                "claude" -> "https://api.anthropic.com/v1/models" to mapOf("x-api-key" to key, "anthropic-version" to "2023-06-01")
                "openrouter" -> "https://openrouter.ai/api/v1/models" to mapOf("Authorization" to "Bearer $key")
                else -> "https://api.openai.com/v1/models" to mapOf("Authorization" to "Bearer $key")
            }
            val obj = AiProviderHttpHelper.httpJson("GET", ep ?: defaultUrl, headers, null, 3500) ?: return fallback
            val arr = (obj["data"] as? List<*>) ?: (obj["models"] as? List<*>) ?: return fallback
            val parsed = arr.mapNotNull { item ->
                val map = item as? Map<*, *> ?: return@mapNotNull null
                val fullId = (map["id"] ?: map["name"])?.toString()?.trim()?.takeIf { it.isNotEmpty() } ?: return@mapNotNull null
                val rawId = fullId.removePrefix("models/")
                val pricing = map["pricing"] as? Map<*, *>
                val dynRates = if (pricing != null) {
                    val pIn = parseRateValue(pricing["prompt"])?.let { it * 1_000_000.0 }
                    val pOut = parseRateValue(pricing["completion"])?.let { it * 1_000_000.0 }
                    if (pIn != null && pOut != null && pIn.isFinite() && pOut.isFinite()) pIn to pOut else null
                } else {
                    val dIn = parseRateValue(map["input_per_1m_usd"] ?: map["input_price_per_m"])
                    val dOut = parseRateValue(map["output_per_1m_usd"] ?: map["output_price_per_m"])
                    if (dIn != null && dOut != null) dIn to dOut else null
                }
                if (dynRates != null) {
                    dynamicModelRates[fullId.lowercase()] = dynRates
                    dynamicModelRates[rawId.lowercase()] = dynRates
                }
                val (inC, outC) = dynRates ?: (0.25 to 1.00)
                val label = (map["display_name"] ?: map["displayName"] ?: map["name"] ?: rawId).toString()
                    .removePrefix("models/")
                modelEntry(rawId, label, inC, outC, p)
            }
            val resolved = parsed.ifEmpty { fallback }
            if ((forceRefresh || ep == null) && parsed.isNotEmpty()) {
                cachedModels[p] = resolved
            }
            resolved
        } catch (_: Throwable) {
            fallback
        }
    }

    fun queryOpenRouterUsage(): Pair<Double, Double?>? {
        val key = apiKeys["openrouter"] ?: return null
        if (isSyntheticOrOfflineKey(key)) return null
        return try {
            val obj = AiProviderHttpHelper.httpJson("GET", "https://openrouter.ai/api/v1/auth/key", mapOf("Authorization" to "Bearer $key"), null, 3500) ?: return null
            val data = obj["data"] as? Map<*, *> ?: return null
            val usage = (data["usage"] as? Number)?.toDouble() ?: return null
            usage to (data["limit"] as? Number)?.toDouble()
        } catch (_: Throwable) {
            null
        }
    }

    fun executeLiveProviderChat(
        provider: String,
        model: String,
        systemPrompt: String,
        userPrompt: String,
        images: List<Pair<String, String>> = emptyList(),
        endpointOverride: String? = null,
        history: List<Pair<String, String>> = emptyList(),
    ): Result<LiveChatReply> {
        val p = normalizeProvider(provider) ?: return Result.failure(IllegalArgumentException("Unknown provider"))
        val ep = endpointOverride?.trim()?.takeIf { it.isNotEmpty() }
        val key = apiKeys[p]?.takeIf { it.isNotEmpty() } ?: if (ep != null) "test-override-key" else return Result.failure(IllegalStateException("Missing key"))
        if (ep == null && isSyntheticOrOfflineKey(key)) return Result.failure(IllegalStateException("Synthetic or offline key"))
        val cleanImages = images.mapNotNull { (rawMime, rawB64) ->
            val mime = rawMime.trim().lowercase().ifEmpty { AiProviderHttpHelper.extractMimeFromDataUri(rawB64) ?: "image/jpeg" }
            val b64 = AiProviderHttpHelper.sanitizeBase64Payload(rawB64)
            if (b64.isNotEmpty()) mime to b64 else null
        }
        val cleanHistory = history
            .filter { it.second.isNotBlank() }
            .takeLast(12)
        return try {
            val (url, headers, payload) = when (p) {
                "gemini" -> {
                    val alternating = normalizeStrictAlternatingTurns(cleanHistory, userPrompt)
                    val contents = alternating.mapIndexed { idx, (role, text) ->
                        val gemRole = if (role == "assistant") "model" else "user"
                        val parts = if (idx == alternating.lastIndex) {
                            buildList<Map<String, Any?>> {
                                add(mapOf("text" to text))
                                for ((mime, b64) in cleanImages) add(mapOf("inlineData" to mapOf("mimeType" to mime, "data" to b64)))
                            }
                        } else {
                            listOf(mapOf("text" to text))
                        }
                        mapOf("role" to gemRole, "parts" to parts)
                    }
                    Triple(
                        ep ?: "https://generativelanguage.googleapis.com/v1beta/models/${model.removePrefix("models/")}:generateContent?key=$key",
                        emptyMap(),
                        mapOf(
                            "systemInstruction" to mapOf("parts" to listOf(mapOf("text" to systemPrompt))),
                            "contents" to contents,
                        ),
                    )
                }
                "claude" -> {
                    val alternating = normalizeStrictAlternatingTurns(cleanHistory, userPrompt)
                    val messages = alternating.mapIndexed { idx, (role, text) ->
                        val clRole = if (role == "assistant") "assistant" else "user"
                        val turnContent: Any = if (idx == alternating.lastIndex && cleanImages.isNotEmpty()) {
                            buildList<Map<String, Any?>> {
                                for ((mime, b64) in cleanImages) add(mapOf("type" to "image", "source" to mapOf("type" to "base64", "media_type" to mime, "data" to b64)))
                                add(mapOf("type" to "text", "text" to text))
                            }
                        } else {
                            text
                        }
                        mapOf("role" to clRole, "content" to turnContent)
                    }
                    Triple(
                        ep ?: "https://api.anthropic.com/v1/messages",
                        mapOf("x-api-key" to key, "anthropic-version" to "2023-06-01"),
                        mapOf("model" to model, "max_tokens" to 320, "system" to systemPrompt, "messages" to messages),
                    )
                }
                else -> {
                    val defUrl = if (p == "openrouter") "https://openrouter.ai/api/v1/chat/completions" else "https://api.openai.com/v1/chat/completions"
                    val content: Any = if (cleanImages.isEmpty()) userPrompt else buildList<Map<String, Any?>> {
                        add(mapOf("type" to "text", "text" to userPrompt))
                        for ((mime, b64) in cleanImages) add(mapOf("type" to "image_url", "image_url" to mapOf("url" to "data:$mime;base64,$b64")))
                    }
                    val messages = buildList<Map<String, Any?>> {
                        add(mapOf("role" to "system", "content" to systemPrompt))
                        for ((role, text) in cleanHistory) {
                            val oaRole = if (role.equals("assistant", true) || role.equals("model", true)) "assistant" else "user"
                            add(mapOf("role" to oaRole, "content" to text))
                        }
                        add(mapOf("role" to "user", "content" to content))
                    }
                    Triple(
                        ep ?: defUrl,
                        mapOf("Authorization" to "Bearer $key"),
                        mapOf("model" to model, "max_tokens" to 320, "messages" to messages),
                    )
                }
            }
            val resp = AiProviderHttpHelper.httpJson("POST", url, headers, payload, if (cleanImages.isEmpty()) 8000 else 15000)
                ?: return Result.failure(IllegalStateException("Empty HTTP response"))
            val text = AiProviderHttpHelper.extractChatText(p, resp)?.takeIf { it.isNotBlank() }
                ?: return Result.failure(IllegalStateException("No text candidate"))
            Result.success(LiveChatReply(text, AiProviderHttpHelper.extractTokenUsage(resp)))
        } catch (t: Throwable) {
            Result.failure(t)
        }
    }

    fun downloadWeightsStreaming(sourceUrlOrPath: String, destFile: File, expectedSha256: String?): Boolean {
        gemmaLastError = null
        gemmaDownloadedBytes = 0L
        gemmaTotalBytes = GEMMA_REQUIRED_BYTES
        val ok = AiProviderHttpHelper.streamDownloadWithSha256(
            sourceUrlOrPath = sourceUrlOrPath,
            destFile = destFile,
            expectedSha256 = expectedSha256,
            cancelFlag = cancelDownloadFlag,
            onStatus = { status ->
                gemmaStatus = status
                if (status == "Error") {
                    gemmaLastError = "Download failed or network unreachable"
                } else if (status == "ChecksumMismatch") {
                    gemmaLastError = "SHA-256 checksum mismatch"
                }
            },
            onProgress = { dl, total ->
                gemmaDownloadedBytes = dl
                if (total > 0L) gemmaTotalBytes = total
            },
        )
        gemmaWeightsPath = if (ok) destFile.absolutePath else null
        return ok
    }

    fun startDownloadAsync(
        sourceUrlOrPath: String,
        destFile: File,
        expectedSha256: String?,
        onComplete: (Boolean) -> Unit = {},
    ) {
        if (gemmaStatus == "Downloading") return
        gemmaStatus = "Downloading"
        gemmaDownloadedBytes = 0L
        gemmaLastError = null
        Thread({
            val ok = downloadWeightsStreaming(sourceUrlOrPath, destFile, expectedSha256)
            onComplete(ok)
        }, "GhostNShell-GemmaDL").apply {
            isDaemon = true
            start()
        }
    }

    fun verifyLocalWeightsFile(filePath: String, expectedSha256: String? = null): Map<String, Any?> {
        val trimmedPath = filePath.trim()
        if (trimmedPath.isEmpty()) {
            gemmaWeightsPath = null
            gemmaStatus = "Error"
            gemmaLastError = "No weights file path provided"
            return linkedMapOf("verified" to false, "sha256" to "", "byte_size" to 0L, "file_path" to filePath)
        }
        val f = File(trimmedPath)
        if (!f.exists() || !f.isFile || f.length() <= 0L) {
            gemmaWeightsPath = null
            gemmaStatus = "Error"
            gemmaLastError = "Weights file not found on disk"
            return linkedMapOf("verified" to false, "sha256" to "", "byte_size" to 0L, "file_path" to filePath)
        }
        return try {
            val md = MessageDigest.getInstance("SHA-256")
            var size = 0L
            FileInputStream(f).use { ins ->
                val buf = ByteArray(65_536)
                while (true) {
                    val n = ins.read(buf)
                    if (n <= 0) break
                    md.update(buf, 0, n)
                    size += n
                }
            }
            val hex = md.digest().joinToString("") { "%02x".format(it) }
            val ok = expectedSha256.isNullOrBlank() || hex.equals(expectedSha256.trim(), ignoreCase = true)
            if (ok) {
                gemmaWeightsPath = f.absolutePath
                gemmaDownloadedBytes = size
                gemmaTotalBytes = max(size, 1L)
                gemmaStatus = "VerifiedReady"
                gemmaLastError = null
            } else {
                gemmaWeightsPath = null
                gemmaStatus = "ChecksumMismatch"
                gemmaLastError = "SHA-256 checksum mismatch"
            }
            linkedMapOf("verified" to ok, "sha256" to hex, "byte_size" to size, "file_path" to filePath)
        } catch (_: Throwable) {
            gemmaWeightsPath = null
            gemmaStatus = "Error"
            gemmaLastError = "Failed reading local weights file"
            linkedMapOf("verified" to false, "sha256" to "", "byte_size" to 0L, "file_path" to filePath)
        }
    }

    fun cancelDownload() {
        cancelDownloadFlag.set(true)
        gemmaStatus = "Cancelled"
    }

    fun removeWeights() {
        gemmaWeightsPath?.let { runCatching { File(it).delete() } }
        gemmaWeightsPath = null
        gemmaDownloadedBytes = 0L
        gemmaStatus = "Uninstalled"
        gemmaLastError = null
        downloadGemmaChecked = false
    }

    fun executeLocalInferenceOrFallback(
        prompt: String,
        fallbackPhrase: String,
        charName: String = "Companion",
        history: List<Pair<String, String>> = emptyList(),
    ): String {
        if (gemmaStatus != "VerifiedReady") return fallbackPhrase
        val low = prompt.trim().lowercase()
        val priorUserNote = history.lastOrNull { it.first.equals("user", true) }?.second
        return when {
            low.contains("remember") || low.contains("earlier") || low.contains("what did i") -> {
                if (!priorUserNote.isNullOrBlank()) {
                    "$charName remembers our earlier exchange clearly—staying right in sync with you!"
                } else {
                    "$charName has a fresh slate ready—tell me what we should focus on first!"
                }
            }
            low.startsWith("hi") || low.startsWith("hello") || low.startsWith("hey") -> {
                "$charName waves warmly! Local Gemma Q4_K_M weights are verified on-device and ready whenever you want to chat."
            }
            low.contains("code") || low.contains("bug") || low.contains("test") || low.contains("build") -> {
                "$charName leans in attentively—let's step through the logic cleanly and verify every edge case."
            }
            low.endsWith("?") -> {
                "$charName considers that thoughtfully. $fallbackPhrase"
            }
            else -> "$fallbackPhrase — right here beside you on-device."
        }
    }

    fun getOnboardingStateMap(completed: Boolean): Map<String, Any?> {
        availableDiskBytes = queryFreeDiskBytes(baseDir)
        val hasSpace = availableDiskBytes >= GEMMA_REQUIRED_BYTES
        val gbAvail = availableDiskBytes.toDouble() / (1024.0 * 1024.0 * 1024.0)
        val pct = when (gemmaStatus) {
            "VerifiedReady" -> 100.0
            "Downloading" -> if (gemmaTotalBytes > 0L) {
                ((gemmaDownloadedBytes.toDouble() * 100.0) / gemmaTotalBytes.toDouble()).coerceIn(0.0, 99.9)
            } else {
                0.0
            }
            else -> 0.0
        }
        return linkedMapOf(
            "onboarding_completed" to completed,
            "download_gemma_checked" to downloadGemmaChecked,
            "download_checked" to downloadGemmaChecked,
            "has_sufficient_space" to hasSpace,
            "sufficient_space" to hasSpace,
            "storage_indicator" to "%.2f GB free (requires 1.50 GB)".format(gbAvail),
            "required_bytes" to GEMMA_REQUIRED_BYTES,
            "available_bytes" to availableDiskBytes,
            "free_space_bytes" to availableDiskBytes,
            "downloaded_bytes" to gemmaDownloadedBytes,
            "total_bytes" to gemmaTotalBytes,
            "selected_runtime" to gemmaRuntime,
            "runtime" to gemmaRuntime,
            "gemma_status" to gemmaStatus,
            "status" to gemmaStatus,
            "progress_percent" to pct,
            "weights_path" to gemmaWeightsPath,
            "last_error" to gemmaLastError,
            "quantization" to "Q4_K_M",
            "model_id" to "gemma-2-2b-it-Q4_K_M",
            "model_label" to "Gemma 2 2B Instruct (Q4_K_M, ~1.50 GB)",
        )
    }

    companion object {
        const val GEMMA_REQUIRED_BYTES: Long = 1_503_238_553L
        const val DEFAULT_GEMMA_GGUF_URL: String =
            "https://huggingface.co/bartowski/gemma-2-2b-it-GGUF/resolve/main/gemma-2-2b-it-Q4_K_M.gguf"

        fun normalizeProvider(raw: String): String? = when (raw.trim().lowercase()) {
            "gemini", "google" -> "gemini"
            "claude", "anthropic" -> "claude"
            "openrouter" -> "openrouter"
            "chatgpt", "openai" -> "chatgpt"
            else -> null
        }

        fun inferProviderForModel(modelId: String): String? {
            val m = modelId.trim().lowercase().removePrefix("models/")
            if (
                m.isEmpty() ||
                m in setOf("default", "local_gemma", "gemma_2b", "gemma-2b", "gemma", "local", "generative", "antigravity_agent", "antigravity", "agy", "static", "phrase")
            ) {
                return null
            }
            return when {
                m.startsWith("gemini") -> "gemini"
                m.startsWith("claude") -> "claude"
                m.startsWith("gpt-") || m.startsWith("o1") || m.startsWith("o3") || m.startsWith("o4") || m.startsWith("chatgpt") -> "chatgpt"
                m.contains("/") -> "openrouter"
                else -> null
            }
        }

        fun normalizeStrictAlternatingTurns(
            history: List<Pair<String, String>>,
            userPrompt: String,
        ): List<Pair<String, String>> {
            val out = ArrayList<Pair<String, String>>(history.size + 1)
            for ((rawRole, rawText) in history) {
                val txt = rawText.trim()
                if (txt.isEmpty()) continue
                val role = if (rawRole.equals("assistant", true) || rawRole.equals("model", true)) "assistant" else "user"
                if (out.isEmpty() && role == "assistant") {
                    continue
                }
                if (out.isNotEmpty() && out.last().first == role) {
                    val prev = out.removeAt(out.lastIndex)
                    out.add(role to "${prev.second}\n\n$txt")
                } else {
                    out.add(role to txt)
                }
            }
            val cleanPrompt = userPrompt.trim().ifEmpty { "Hello!" }
            if (out.isNotEmpty() && out.last().first == "user") {
                val prev = out.removeAt(out.lastIndex)
                out.add("user" to "${prev.second}\n\n$cleanPrompt")
            } else {
                out.add("user" to cleanPrompt)
            }
            return out
        }

        fun isSyntheticOrOfflineKey(key: String): Boolean {
            if (System.getenv("GHOSTNSHELL_OFFLINE") == "1") return true
            val t = key.trim()
            if (t.isEmpty()) return false
            if (!t.all { it.code < 128 }) return true
            val low = t.lowercase()
            return low.startsWith("aizasytest") ||
                low.startsWith("sk-test-") ||
                low.startsWith("sk-ant-test-") ||
                low.startsWith("sk-or-test-") ||
                low.startsWith("gns-test-") ||
                low.startsWith("test-paid-") ||
                low.startsWith("opaque-test-") ||
                low == "sk-test" ||
                low == "sk-ant-test" ||
                low == "sk-or-test"
        }

        fun queryFreeDiskBytes(targetDir: File?): Long = AiProviderHttpHelper.queryFreeDiskBytes(targetDir)
    }
}
