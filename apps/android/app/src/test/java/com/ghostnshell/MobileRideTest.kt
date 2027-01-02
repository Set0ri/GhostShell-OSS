package com.ghostnshell

import com.ghostnshell.engine.arr
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.str
import com.ghostnshell.overlay.ShellShortcuts
import org.junit.Assert.*
import org.junit.Test

class MobileRideTest {
    @Test fun installedTransportKeepsTheRiderAndChatTogether() = withHostJni {
        val handle = NativeEngine.create(width = 1080, height = 2404)
        try {
            val id = NativeEngine.executeRpcMap(handle, "engine.spawn_companion",
                mapOf("shell_id" to "ghostshell")).numInt("companion_id")
            fun current() = ShellShortcuts.crew(handle).single { it.numInt("companion_id") == id }
            fun command(name: String) = ShellShortcuts.control(handle, id, name,
                mapOf("radius" to 111, "height" to 200, "depth" to 38))
            assertTrue(command("ride_fly").bool("ok"))
            repeat(110) { NativeEngine.tick(handle, 1f / 60f) }
            assertEquals("fly", current().str("air_ride"))
            assertTrue(command("ride_hover").bool("ok"))
            assertEquals("hover", current().str("air_ride"))
            command("open_reply")
            val result = NativeEngine.executeRpcMap(handle, "talk_bar.send",
                mapOf("message" to "Hello", "model" to "static", "companion_id" to id))
            val text = result.str("reply")
            assertTrue(text.isNotBlank())
            repeat(24) { NativeEngine.tick(handle, 1f / 60f) }
            assertEquals(text, current().str("speech"))
            val history = NativeEngine.executeRpcMap(handle, "chat.get_history").arr("messages")!!
            assertEquals(text, (history.last() as Map<*, *>)["text"])
            assertTrue(command("ride_land").bool("ok"))
            assertEquals("", current().str("air_ride"))
        } finally {
            NativeEngine.nativeDestroy(handle)
        }
    }
}
