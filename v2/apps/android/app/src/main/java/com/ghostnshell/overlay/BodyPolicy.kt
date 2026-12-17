package com.ghostnshell.overlay

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.pow
import kotlin.random.Random

/** Policy decisions run only at beat boundaries. The native integrator owns all motion. */
internal class BodyPolicy(private val spec: JSONObject, private val random: Random = Random.Default) {
    data class Choice(val family: String, val sequence: List<String>, val duration: Double, val cooldown: Long)
    class Actor(val shell: String) {
        val ready = mutableMapOf<String, Long>()
        var pending = emptyList<String>()
        var recent = emptyList<List<String>>()
        var next = 0L
    }

    private val actors = mutableMapOf<Int, Actor>()
    fun prune(ids: Set<Int>) { actors.keys.retainAll(ids) }
    fun actor(id: Int, shell: String) = actors[id]?.takeIf { it.shell == shell }
        ?: Actor(shell).also { actors[id] = it }

    private fun JSONArray.rows() = (0 until length()).map { getJSONArray(it) }
    fun choose(a: Actor, clips: Set<String>, profile: String, now: Long, surfaces: Boolean,
               peers: Boolean, bias: String? = null, draw: Double? = null): Choice? {
        val weights = spec.getJSONObject("profiles").optJSONArray(profile)
            ?: spec.getJSONObject("profiles").getJSONArray("balanced")
        val families = spec.getJSONArray("families")
        val pool = mutableListOf<Pair<Double, Choice>>()
        var sum = 0.0
        for (i in 0 until families.length()) {
            val f = families.getJSONObject(i)
            val id = f.getString("id")
            if (id == "curious" || (id == "perch" && !surfaces) || (id == "social" && !peers) ||
                now < (a.ready[id] ?: 0L) || weights.getDouble(i) == 0.0) continue
            val options = f.getJSONArray("variants").rows().map { row ->
                (0 until row.length()).map { row.getString(it) }
            }.filter { seq -> clips.containsAll(seq) }
            if (options.isEmpty()) continue
            val seq = (options - a.recent.toSet()).ifEmpty { options }.random(random)
            val bounds = f.getJSONArray("seconds")
            val duration = random.nextDouble(bounds.getDouble(0), bounds.getDouble(1))
            val score = f.getDouble("weight") * weights.getDouble(i) * (if (id == bias) 1.7 else 1.0)
            sum += score.pow(1.0 / spec.getDouble("temperature"))
            pool += sum to Choice(id, seq, duration, f.getLong("cooldown") * 1000)
        }
        if (sum == 0.0) return null
        val roll = (draw ?: random.nextDouble()) * sum
        return pool.first { it.first > roll }.second
    }

    companion object {
        fun load(context: Context) = runCatching {
            val source = context.assets.open("behavior/policy.json").bufferedReader().use { it.readText() }
            BodyPolicy(JSONObject(source).also { require(it.getInt("version") == 1) })
        }.getOrNull()
    }
}
