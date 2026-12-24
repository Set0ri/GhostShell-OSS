package com.ghostnshell

import com.ghostnshell.mobile.styleMatches
import com.ghostnshell.mobile.styleSlots
import org.junit.Assert.*
import org.junit.Test

class ShellStylesTest {
    @Test fun familiesRetainIdentityAndChoices() {
        val ids = listOf("ghostshell", "orbi_navy", "orbi_pink", "ghostshell_ghost", "luffy_shimeji",
            "luffy_gear5_24fps_shimeji", "luffy_24fps", "custom", "custom_3x", "orbi_pink_3x", "orbi_navy_3x")
        val results = styleSlots(ids, "orbi_pink", mapOf("Luffy" to "luffy_24fps"))
        assertEquals(listOf("ghostshell", "orbi_navy_3x", "orbi_pink", "ghostshell_ghost", "luffy_24fps", "custom", "custom_3x"),
            results.map { it.id })
        assertEquals("orbi_navy", results[1].step(-1))
        assertEquals("orbi_navy", results[1].step(1))
        assertEquals("orbi_pink_3x", results[2].step(1))
        assertEquals(3, results[4].ids.size)
        assertEquals(ids.sorted(), results.flatMap { it.ids }.sorted())
    }

    @Test fun filteringKeepsOnlyMatchingStyles() {
        val ids = listOf("weather_navigator", "nami_east_blue_3x", "nami_scarlet_3x")
        val filtered = ids.filter { styleMatches(it, "", "Nami scarlet") }
        val slot = styleSlots(filtered, ids.first(), mapOf("Nami" to "nami_east_blue_3x")).single()
        assertEquals("nami_scarlet_3x", slot.id)
        assertTrue(styleMatches("weather_navigator_shimeji", "Weather Navigator", "Nami"))
        assertFalse(styleMatches("unknown", "Nami", "Scarlet"))
        assertTrue(styleSlots(emptyList(), "", emptyMap()).isEmpty())
    }
}
