package com.ghostnshell.engine

import kotlin.math.min
import kotlin.math.sin

data class GenUiComponentKt(
    val id: String,
    val queryHash: Long,
    val tag: String,
    val componentName: String,
    val title: String = componentName,
    val glassBlur: String = "24px",
    val border: String = "none",
    val propsSchema: String = "{\"variant\":\"liquid_glass\",\"padding\":16}",
    val pqCodes: ByteArray,
) {
    fun toMap(): Map<String, Any?> = linkedMapOf(
        "id" to id,
        "query_hash" to (queryHash.toULong().toString()),
        "tag" to tag,
        "title" to title,
        "component_name" to componentName,
        "glass_blur" to glassBlur,
        "border" to border,
        "props_schema" to propsSchema,
    )
}

class GenUiEngineKt {
    private val centroids = FloatArray(8 * 256 * 16)
    val hashIndex = HashMap<Long, GenUiComponentKt>(1400)
    val namedAliasIndex = HashMap<Long, Int>(32)
    val pqCodesDense = ByteArray(1000 * 8)
    val componentList = ArrayList<GenUiComponentKt>(1000)
    val predownloadedIds = LinkedHashSet<String>()

    init {
        for (s in 0 until 8) {
            for (c in 0 until 256) {
                val base = (s * 256 + c) * 16
                for (d in 0 until 16) {
                    centroids[base + d] = sin(c * 0.0245f + s * 0.31f + d * 0.17f)
                }
            }
        }
        val tags = arrayOf(
            "card", "badge", "modal", "slider", "tooltip",
            "talk_bubble", "action_dock", "telemetry_hud", "palette_picker", "status_pill",
        )
        val vec = FloatArray(128)
        for (i in 0 until 1000) {
            val id = "genui_widget_$i"
            val h = wyhashStr(id)
            for (d in 0 until 128) vec[d] = sin(i * 0.013f + d * 0.071f)
            val codes = quantize(vec)
            System.arraycopy(codes, 0, pqCodesDense, i * 8, 8)
            val comp = GenUiComponentKt(
                id = id,
                queryHash = h,
                tag = tags[i % tags.size],
                componentName = "GenUiComponent_$i",
                pqCodes = codes,
            )
            hashIndex[h] = comp
            hashIndex[wyhashStr("widget_%04d".format(i))] = comp
            componentList.add(comp)
        }
        CANONICAL_WIDGET_ALIASES.forEachIndexed { idx, alias ->
            val h = wyhashStr(alias)
            namedAliasIndex[h] = idx
            hashIndex[h] = componentList[idx]
        }
        listOf("pomodoro_ring" to 1, "task_card" to 3, "system_hud" to 7).forEach { (alias, idx) ->
            val h = wyhashStr(alias)
            namedAliasIndex[h] = idx
            hashIndex[h] = componentList[idx]
        }
        // 1-pass warm touch of dense 8 KB PQ code array + centroids
        queryComponent(0L, FloatArray(128) { 0.42f })
    }

    private fun quantize(vector: FloatArray): ByteArray {
        val codes = ByteArray(8)
        for (s in 0 until 8) {
            val vOff = s * 16
            var bestDist = Float.MAX_VALUE
            var bestC = 0
            for (c in 0 until 256) {
                val cOff = (s * 256 + c) * 16
                var dist = 0f
                for (d in 0 until 16) {
                    val diff = vector[vOff + d] - centroids[cOff + d]
                    dist += diff * diff
                }
                if (dist < bestDist) {
                    bestDist = dist
                    bestC = c
                }
            }
            codes[s] = bestC.toByte()
        }
        return codes
    }

    fun queryComponent(queryHash: Long, queryVec: FloatArray): GenUiComponentKt? {
        if (queryHash != 0L) {
            hashIndex[queryHash]?.let { return it }
            namedAliasIndex[queryHash]?.let { idx ->
                if (idx in 0 until componentList.size) return componentList[idx]
            }
        }
        if (componentList.isEmpty()) return null
        val adc = FloatArray(8 * 256)
        for (s in 0 until 8) {
            val vOff = s * 16
            for (c in 0 until 256) {
                val cOff = (s * 256 + c) * 16
                var sum = 0f
                for (d in 0 until 16) {
                    val diff = queryVec[vOff + d] - centroids[cOff + d]
                    sum += diff * diff
                }
                adc[s * 256 + c] = sum
            }
        }
        if (pqCodesDense.size == componentList.size * 8) {
            var bestDist = Float.MAX_VALUE
            var bestIdx = 0
            val p = pqCodesDense
            val count = componentList.size
            for (i in 0 until count) {
                val base = i shl 3
                val dist = adc[0 * 256 + (p[base].toInt() and 0xFF)] +
                    adc[1 * 256 + (p[base + 1].toInt() and 0xFF)] +
                    adc[2 * 256 + (p[base + 2].toInt() and 0xFF)] +
                    adc[3 * 256 + (p[base + 3].toInt() and 0xFF)] +
                    adc[4 * 256 + (p[base + 4].toInt() and 0xFF)] +
                    adc[5 * 256 + (p[base + 5].toInt() and 0xFF)] +
                    adc[6 * 256 + (p[base + 6].toInt() and 0xFF)] +
                    adc[7 * 256 + (p[base + 7].toInt() and 0xFF)]
                if (dist < bestDist) {
                    bestDist = dist
                    bestIdx = i
                }
            }
            return componentList[bestIdx]
        }
        var bestDist = Float.MAX_VALUE
        var best: GenUiComponentKt? = null
        for (i in 0 until componentList.size) {
            val comp = componentList[i]
            val p = comp.pqCodes
            val dist = adc[0 * 256 + (p[0].toInt() and 0xFF)] +
                adc[1 * 256 + (p[1].toInt() and 0xFF)] +
                adc[2 * 256 + (p[2].toInt() and 0xFF)] +
                adc[3 * 256 + (p[3].toInt() and 0xFF)] +
                adc[4 * 256 + (p[4].toInt() and 0xFF)] +
                adc[5 * 256 + (p[5].toInt() and 0xFF)] +
                adc[6 * 256 + (p[6].toInt() and 0xFF)] +
                adc[7 * 256 + (p[7].toInt() and 0xFF)]
            if (dist < bestDist) {
                bestDist = dist
                best = comp
            }
        }
        return best
    }

    fun predownload(ids: List<String>, tagFilter: String?): List<String> {
        val added = ArrayList<String>()
        for (rawId in ids) {
            val id = rawId.trim()
            if (id.isEmpty()) continue
            val h = wyhashStr(id)
            val exact = hashIndex[h]
            if (exact != null) {
                predownloadedIds.add(exact.id)
                added.add(id)
            } else {
                val qvec = FloatArray(128) { d -> sin(((h and 0xFFFFFFFFL).toFloat() * 0.0001f) + (d * 0.071f)) }
                queryComponent(h, qvec)?.let { comp ->
                    predownloadedIds.add(comp.id)
                    added.add(comp.id)
                }
            }
        }
        if (!tagFilter.isNullOrBlank()) {
            componentList.filter { it.tag.equals(tagFilter.trim(), ignoreCase = true) }
                .take(12)
                .forEach {
                    predownloadedIds.add(it.id)
                    added.add(it.id)
                }
        }
        return added
    }

    companion object {
        val CANONICAL_WIDGET_ALIASES: List<String> = listOf(
            "weather_card",
            "pomodoro_timer",
            "budget_meter",
            "task_list",
            "email_digest",
            "browser_tab",
            "shell_dossier",
            "telemetry_card",
            "action_strip",
            "mood_ring",
        )

        fun wyhash64(seed: Long, value: Long): Long {
            val a = value xor 0x2d358dccaa6c78a5L
            val b = seed xor -0x7447b46c69d15337L
            val lo = a * b
            val hi = unsignedMultiplyHigh(a, b)
            return lo xor hi
        }

        private fun unsignedMultiplyHigh(x: Long, y: Long): Long {
            val x0 = x and 0xFFFFFFFFL
            val x1 = x ushr 32
            val y0 = y and 0xFFFFFFFFL
            val y1 = y ushr 32
            val p00 = x0 * y0
            val p01 = x0 * y1
            val p10 = x1 * y0
            val p11 = x1 * y1
            val middle = (p00 ushr 32) + (p01 and 0xFFFFFFFFL) + (p10 and 0xFFFFFFFFL)
            return p11 + (p01 ushr 32) + (p10 ushr 32) + (middle ushr 32)
        }

        fun wyhashStr(s: String): Long {
            val bytes = s.toByteArray(Charsets.UTF_8)
            var h = 0x45d9f3bL
            var i = 0
            while (i < bytes.size) {
                var chunk = 0L
                val limit = min(8, bytes.size - i)
                for (b in 0 until limit) {
                    chunk = chunk or ((bytes[i + b].toLong() and 0xFFL) shl (b * 8))
                }
                h = wyhash64(h, chunk)
                i += 8
            }
            return wyhash64(h, bytes.size.toLong())
        }
    }
}
