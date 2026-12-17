package com.ghostnshell

import java.io.File
import com.ghostnshell.overlay.BodyPolicy
import com.ghostnshell.engine.JsonCodec
import org.junit.Assume.assumeTrue
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BodyPolicyTest {
    @Test fun fixtureParityAndInstalledArtwork() {
        val explicit = System.getenv("GHOSTSHELL_TEST_JNI")
        val lib = File(explicit ?: "../../../target/debug/" + System.mapLibraryName("ghostnshell_ffi"))
        assumeTrue("Build the host JNI library to run native parity", explicit != null || lib.isFile)
        assertTrue(NativeEngine.loadNativeLibraryFromPath(lib))
        val wasManaged = NativeEngine.forceManagedRuntime
        NativeEngine.forceManagedRuntime = false
        val handle = NativeEngine.nativeCreate(1080, 1920)
        try {
            assertTrue(handle != 0L)
            val body = BodyPolicy(handle)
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
            NativeEngine.forceManagedRuntime = wasManaged
        }
    }
}
