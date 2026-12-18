package com.ghostnshell

import java.io.File
import com.ghostnshell.overlay.BodyPolicy
import com.ghostnshell.engine.JsonCodec
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

// System.load changes the JVM for the rest of the test worker. Restore the effective
// routing even when the previous backend was managed because no JNI library was loaded.
internal fun withHostJni(block: () -> Unit) {
    val lib = File(System.getProperty("ghostshell.jni")
        ?: "../../../../engine/target/debug/" + System.mapLibraryName("ghostnshell_ffi"))
    val wasManaged = !NativeEngine.isJniLoaded || NativeEngine.forceManagedRuntime
    assertTrue("Could not load $lib", NativeEngine.loadNativeLibraryFromPath(lib))
    NativeEngine.forceManagedRuntime = false
    try { block() } finally { NativeEngine.forceManagedRuntime = wasManaged }
}

class BodyPolicyTest {
    @Test fun groupsRunOnTheInstalledJniTransportAndRespectDragOwnership() = withHostJni {
        val h = NativeEngine.create()
        try {
            for (id in 1..3) NativeEngine.spawnCompanion(h, id, 160f * id, 1800f, "ignis")
            NativeEngine.handleDrag(h, 2, 210f, 1200f)
            for (game in listOf("group_stack", "group_race", "group_leapfrog")) {
                val result = NativeEngine.executeRpcMap(h, "swarm.trigger_group_behavior", mapOf("behavior" to game))
                val interaction = result["interaction"] as Map<*, *>
                assertEquals(game, interaction["behavior_id"])
                val ids = (interaction["participant_ids"] as List<*>).map { (it as Number).toInt() }
                assertEquals(setOf(1, 3), ids.toSet())
                repeat(10) { NativeEngine.tick(h, 1f / 60) }
            }
        } finally {
            NativeEngine.nativeDestroy(h)
        }
    }

    @Test fun fixtureParityAndInstalledArtwork() = withHostJni {
        val handle = NativeEngine.nativeCreate(1080, 1920)
        try {
            assertTrue(handle != 0L)
            val body = BodyPolicy(handle)
            val greeting = NativeEngine.executeRpcMap(handle, "runtime.group", mapOf(
                "kind" to "greet", "reach" to 200, "frequent" to true,
                "actors" to listOf(mapOf("x" to 100), mapOf("x" to 120, "roles" to listOf("walk")),
                    mapOf("x" to 153, "roles" to listOf("sit", "wave"))),
            ))
            assertEquals("wave", greeting["gesture"])
            assertEquals(2, (greeting["index"] as Number).toInt())
            assertEquals(25, (greeting["cooldown"] as Number).toInt())
            val source = File("../../../../shared/behavior/fixtures.json").readText()
            val rows = JsonCodec.parseObject("""{"rows":$source}""")["rows"] as List<*>
            for ((i, row) in rows.withIndex()) {
                row as Map<*, *>
                val clips = (row["clips"] as List<*>).filterIsInstance<String>().toSet()
                val actor = body.actor(i, "test")
                row["cooldown"]?.let { actor.memory = mapOf("ready" to mapOf(it.toString() to 1.0)) }
                val result = requireNotNull(body.choose(actor, clips, row["profile"].toString(), 0,
                    row["surfaces"] == true, row["peers"] == true, draw = (row["draw"] as Number).toDouble()))
                assertEquals("row $i", row["expect"], result.family)
                assertTrue(clips.containsAll(result.sequence))
                actor.memory = result.memory
                assertTrue(actor.memory.isNotEmpty())
                assertTrue(body.actor(i, "replacement").memory.isEmpty())
            }
        } finally {
            NativeEngine.nativeDestroy(handle)
        }
    }
}
