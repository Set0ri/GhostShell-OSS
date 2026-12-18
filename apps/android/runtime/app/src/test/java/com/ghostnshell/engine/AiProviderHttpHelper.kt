package com.ghostnshell.engine

import android.os.StatFs
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicBoolean

object AiProviderHttpHelper {

    fun queryFreeDiskBytes(targetDir: File?): Long {
        val probe = targetDir?.takeIf { it.exists() }
            ?: targetDir?.parentFile?.takeIf { it.exists() }
            ?: File(System.getProperty("java.io.tmpdir") ?: ".")
        try {
            val usable = probe.usableSpace
            if (usable > 0L) return usable
        } catch (_: Throwable) {}
        return try {
            StatFs(probe.absolutePath).availableBytes
        } catch (_: Throwable) {
            16L * 1024L * 1024L * 1024L
        }
    }

    fun httpJson(
        method: String,
        url: String,
        headers: Map<String, String>,
        body: Map<String, Any?>?,
        timeoutMs: Int,
    ): Map<String, Any?>? {
        val conn = (URL(url).openConnection() as HttpURLConnection)
        return try {
            conn.requestMethod = method
            conn.connectTimeout = timeoutMs
            conn.readTimeout = timeoutMs
            for ((k, v) in headers) conn.setRequestProperty(k, v)
            if (body != null) {
                conn.doOutput = true
                conn.setRequestProperty("Content-Type", "application/json")
                runCatching { conn.outputStream.use { it.write(JsonCodec.stringify(body).toByteArray(Charsets.UTF_8)) } }
            }
            if (conn.responseCode !in 200..299) {
                runCatching {
                    conn.errorStream?.use { es ->
                        val buf = ByteArray(4096)
                        var drained = 0
                        while (drained < 65_536) {
                            val n = es.read(buf)
                            if (n <= 0) break
                            drained += n
                        }
                    }
                }
                return null
            }
            val raw = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            JsonCodec.parseObject(raw)
        } catch (_: Throwable) {
            null
        } finally {
            runCatching { conn.disconnect() }
        }
    }

    fun extractMimeFromDataUri(raw: String): String? {
        val trimmed = raw.trim()
        if (!trimmed.startsWith("data:", ignoreCase = true)) return null
        val header = trimmed.substring(5).substringBefore(',', "")
        return header.substringBefore(';').trim().lowercase().takeIf { it.startsWith("image/") }
    }

    fun sanitizeBase64Payload(raw: String, maxChars: Int = 1_048_576): String {
        val trimmed = raw.trim()
        val body = if (trimmed.startsWith("data:", ignoreCase = true) && trimmed.contains(',')) {
            trimmed.substringAfter(',')
        } else {
            trimmed
        }
        val sb = StringBuilder(minOf(body.length, maxChars))
        for (ch in body) {
            if (!ch.isWhitespace()) {
                sb.append(ch)
                if (sb.length >= maxChars) break
            }
        }
        return sb.toString()
    }

    fun extractChatText(provider: String, resp: Map<String, Any?>): String? = when (provider) {
        "gemini" -> {
            val cand = (resp["candidates"] as? List<*>)?.firstOrNull() as? Map<*, *>
            val parts = ((cand?.get("content") as? Map<*, *>)?.get("parts") as? List<*>).orEmpty()
            val chosen = parts.firstOrNull { p ->
                val m = p as? Map<*, *> ?: return@firstOrNull false
                m["thought"] != true && !m["text"]?.toString()?.trim().isNullOrEmpty()
            }
            (chosen as? Map<*, *>)?.get("text")?.toString()?.trim()
        }
        "claude" -> {
            val blocks = (resp["content"] as? List<*>).orEmpty()
            val chosen = blocks.firstOrNull { b ->
                val m = b as? Map<*, *> ?: return@firstOrNull false
                val t = m["type"]?.toString()
                t != "thinking" && t != "redacted_thinking" && !m["text"]?.toString()?.trim().isNullOrEmpty()
            }
            (chosen as? Map<*, *>)?.get("text")?.toString()?.trim()
        }
        else -> {
            val choice = (resp["choices"] as? List<*>)?.firstOrNull() as? Map<*, *>
            val msg = choice?.get("message") as? Map<*, *>
            when (val rawContent = msg?.get("content")) {
                is String -> rawContent.trim()
                is List<*> -> rawContent.mapNotNull { item ->
                    val m = item as? Map<*, *> ?: return@mapNotNull null
                    val bType = m["type"]?.toString()
                    if (bType == "thinking" || bType == "redacted_thinking") null else m["text"]?.toString()
                }.joinToString("").trim().takeIf { it.isNotEmpty() }
                else -> null
            }
        }
    }

    fun extractTokenUsage(resp: Map<String, Any?>): Pair<Long, Long>? {
        val um = resp["usageMetadata"] as? Map<*, *>
        if (um != null) {
            val pTok = (um["promptTokenCount"] as? Number)?.toLong()
            if (pTok != null) {
                val cTok = (um["candidatesTokenCount"] as? Number)?.toLong()
                    ?: ((um["totalTokenCount"] as? Number)?.toLong()?.minus(pTok))
                    ?: 0L
                return pTok.coerceAtLeast(0L) to cTok.coerceAtLeast(0L)
            }
        }
        val u = resp["usage"] as? Map<*, *> ?: return null
        val inTok = ((u["input_tokens"] ?: u["prompt_tokens"]) as? Number)?.toLong()
        val outTok = ((u["output_tokens"] ?: u["completion_tokens"]) as? Number)?.toLong()
        return if (inTok != null && outTok != null) inTok.coerceAtLeast(0L) to outTok.coerceAtLeast(0L) else null
    }

    fun streamDownloadWithSha256(
        sourceUrlOrPath: String,
        destFile: File,
        expectedSha256: String?,
        cancelFlag: AtomicBoolean,
        onStatus: (String) -> Unit,
        onProgress: (Long, Long) -> Unit = { _, _ -> },
    ): Boolean {
        cancelFlag.set(false)
        onStatus("Downloading")
        destFile.parentFile?.mkdirs()
        val partFile = File(destFile.parentFile, "${destFile.name}.part")
        return try {
            val md = MessageDigest.getInstance("SHA-256")
            var totalBytes = 0L
            val input = if (sourceUrlOrPath.startsWith("http://") || sourceUrlOrPath.startsWith("https://")) {
                val conn = (URL(sourceUrlOrPath).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 8000
                    readTimeout = 20000
                }
                if (conn.responseCode !in 200..299) {
                    runCatching { conn.disconnect() }
                    partFile.delete()
                    onStatus("Error")
                    return false
                }
                totalBytes = conn.contentLengthLong.takeIf { it > 0L } ?: 0L
                conn.inputStream
            } else {
                val srcFile = File(sourceUrlOrPath)
                totalBytes = srcFile.length().coerceAtLeast(0L)
                FileInputStream(srcFile)
            }
            var downloadedBytes = 0L
            onProgress(0L, totalBytes)
            input.use { ins ->
                FileOutputStream(partFile).use { outs ->
                    val buf = ByteArray(16 * 1024)
                    while (true) {
                        if (cancelFlag.get()) {
                            partFile.delete()
                            onStatus("Cancelled")
                            return false
                        }
                        val n = ins.read(buf)
                        if (n <= 0) break
                        md.update(buf, 0, n)
                        outs.write(buf, 0, n)
                        downloadedBytes += n
                        onProgress(downloadedBytes, totalBytes)
                    }
                    outs.fd.sync()
                }
            }
            val hex = md.digest().joinToString("") { "%02x".format(it) }
            if (!expectedSha256.isNullOrBlank() && !hex.equals(expectedSha256.trim(), ignoreCase = true)) {
                partFile.delete()
                onStatus("ChecksumMismatch")
                return false
            }
            if (destFile.exists()) destFile.delete()
            partFile.renameTo(destFile)
            onProgress(downloadedBytes, if (totalBytes > 0L) totalBytes else downloadedBytes)
            onStatus("VerifiedReady")
            true
        } catch (_: Throwable) {
            partFile.delete()
            onStatus("Error")
            false
        }
    }
}
