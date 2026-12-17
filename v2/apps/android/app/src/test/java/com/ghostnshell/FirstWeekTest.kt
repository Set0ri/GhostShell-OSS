package com.ghostnshell

import com.ghostnshell.overlay.FirstWeek
import org.junit.Assert.*
import org.junit.Test

class FirstWeekTest {
    private val start = 1_800_000_000_000L
    private var seen = -1L
    private var time = 0L
    private var director = FirstWeek(start, seen)
    private val actors = mutableListOf<Int>()
    private val lines = mutableListOf<String>()
    private val climbs = mutableListOf<Int>()

    private fun tick(ids: List<Int> = listOf(8, 4), quiet: Boolean = false, accept: Boolean = true) {
        director.update(start + time, time, 8, ids, quiet,
            play = { actor, _, line ->
                if (accept) {
                    actors.add(actor)
                    if (line.isNotEmpty()) {
                        assertEquals(8, actor)
                        lines.add(line)
                    }
                }
                accept
            },
            started = { seen = it },
            climb = { climbs.add(it) },
        )
        time += 250
    }

    @Test fun firstWeekSoloAndDuetReachEveryMilestoneOnce() {
        for (cast in listOf(listOf(8), listOf(8, 4))) {
            seen = -1L
            climbs.clear()
            for (scene in FirstWeek.scenes) {
                actors.clear()
                lines.clear()
                director = FirstWeek(start, seen)
                time = scene.after - 1
                assertTrue(director.waiting(start + time, time))
                tick(cast)
                assertFalse(director.waiting(start + time, time))
                assertTrue(actors.isEmpty())
                repeat(90) { tick(cast) }
                assertEquals(scene.after, seen)
                assertEquals(scene.beats.map { if (cast.size > 1 && it.partner) 4 else 8 }, actors)
                assertEquals(listOf(if (cast.size > 1) scene.together else scene.solo), lines)
                director = FirstWeek(start, seen)
                repeat(5) { tick(cast) }
                assertEquals(1, lines.size)
            }
            assertEquals(listOf(8, 8), climbs)
        }
    }

    @Test fun noCatchUpOrReplayAfterInterruption() {
        time = 48 * 3600_000L
        repeat(3) { tick(quiet = true) }
        repeat(32) { tick(accept = false) }
        assertEquals(-1L, seen)
        repeat(3) { tick() }
        assertEquals(48 * 3600_000L, seen)
        director.interrupt(time)
        repeat(80) { tick() }
        assertEquals(1, actors.size)
        assertTrue(lines.isEmpty())
        assertTrue(climbs.isEmpty())
    }

    @Test fun noPerformanceDuringChatDragSleepOrLease() {
        val idle = mapOf<String, Any?>("is_grounded" to true)
        assertTrue(FirstWeek.available(idle))
        for (field in listOf("is_dragging", "is_snoozed", "is_pinned", "chat_open", "button_tray_open",
            "message_modal_open", "expanded_panel_open", "is_climbing", "bubble_visible")) {
            assertFalse(field, FirstWeek.available(idle + (field to true)))
        }
        for ((key, value) in mapOf("speech" to "ok", "draft_text" to "hello", "lease_priority" to 2,
            "unread_count" to 3, "surface_id" to "card")) {
            assertFalse(key, FirstWeek.available(idle + (key to value)))
        }
        time = 1800
        tick(listOf(4))
        assertTrue(actors.isEmpty())
        tick()
        tick(quiet = true)
        repeat(80) { tick() }
        assertFalse(director.playing)
        assertEquals(listOf(8), actors)
    }
}
