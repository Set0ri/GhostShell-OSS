package com.ghostnshell.overlay

import com.ghostnshell.CompanionSnapshot
import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.numDouble
import com.ghostnshell.engine.obj
import com.ghostnshell.engine.str
import kotlin.random.Random

/** JNI uses the very same HostRuntime as physics. Time on the wire is monotonic seconds. */
internal class BodyPolicy(private val engine: Long) {
    data class Choice(val family: String, val sequence: List<String>, val duration: Double,
                      val memory: Map<String, Any?>)
    class Actor(val shell: String) {
        var memory: Map<String, Any?> = emptyMap()
        var pending = emptyList<String>()
        var next = 0L
    }

    private val actors = mutableMapOf<Int, Actor>()
    fun prune(ids: Set<Int>) { actors.keys.retainAll(ids) }
    fun actor(id: Int, shell: String) = actors[id]?.takeIf { it.shell == shell }
        ?: Actor(shell).also { actors[id] = it }

    data class Greeting(val index: Int, val gesture: String, val cooldown: Double)

    fun greeting(anchor: CompanionSnapshot, half: Float, peers: List<Map<String, Any>>, frequent: Boolean): Greeting? {
        val actors = listOf(mapOf("x" to anchor.x, "y" to anchor.y)) + peers
        val result = NativeEngine.executeRpcMap(engine, "runtime.group", mapOf(
            "kind" to "greet", "actors" to actors, "reach" to half * 6, "tolerance" to half, "frequent" to frequent,
        ))
        val index = result.numInt("index")
        if (index !in 1..peers.size) return null
        return Greeting(index, result.str("gesture"), result.numDouble("cooldown"))
    }

    fun choose(a: Actor, clips: Set<String>, profile: String, now: Long, surfaces: Boolean,
               peers: Boolean, bias: String? = null, draw: Double = Random.nextDouble()): Choice? {
        val result = NativeEngine.executeRpcMap(engine, "runtime.plan", mapOf(
            "version" to 1, "profile" to profile, "now" to now / 1000.0, "clips" to clips,
            "surfaces" to surfaces, "peers" to peers, "memory" to a.memory,
            "hint" to bias, "perchBias" to if (bias == "perch") 1.7 else 1.0,
            "draws" to listOf(draw, Random.nextDouble(), Random.nextDouble(), Random.nextDouble()),
        ))
        val memory = result.obj("memory") ?: return null
        val steps = result.arr("sequence")?.map { it as? String ?: return null } ?: return null
        if (steps.isEmpty() || !clips.containsAll(steps)) return null
        return Choice(result.str("family"), steps, result.numDouble("duration"), memory)
    }
}
