package com.ghostnshell.overlay

import android.content.Context
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.str

/** Wall time chooses a scene. Monotonic time spaces its actions. Never replay a backlog. */
internal class FirstWeek(private val startedAt: Long, private var seen: Long) {
    data class Beat(val action: String, val ms: Int, val partner: Boolean = false)
    data class Scene(
        val after: Long, val solo: String, val together: String, val beats: List<Beat>,
        val climb: Boolean = false,
    )
    private data class Run(val scene: Scene, val lead: Int, val partner: Int?, var next: Int = 0)
    private var run: Run? = null
    private var due = 0L
    private var retryUntil = 0L
    private var lastTick = -1L
    val playing get() = run != null

    fun waiting(wall: Long, now: Long): Boolean {
        if (playing) return false
        if (now < due) return true
        val next = scenes.firstOrNull { it.after > seen } ?: return true
        return wall - startedAt < next.after
    }

    fun interrupt(now: Long) {
        run = null
        due = now + 8000
    }

    fun update(
        wall: Long, now: Long, lead: Int, available: List<Int>, quiet: Boolean,
        play: (Int, Beat, String) -> Boolean, started: (Long) -> Unit, climb: (Int) -> Unit,
    ) {
        val gap = if (lastTick < 0) 0 else now - lastTick
        lastTick = now
        if (quiet || (playing && (gap > 4000 || lead != run?.lead))) {
            interrupt(now)
            return
        }
        if (now < due) return
        if (run == null) {
            val scene = scenes.lastOrNull { wall - startedAt >= it.after } ?: return
            if (seen >= scene.after || lead !in available) return
            run = Run(scene, lead, available.firstOrNull { it != lead })
            retryUntil = now + 2400
        }
        val current = run ?: return
        val scene = current.scene
        val beat = scene.beats[current.next]
        val actor = if (beat.partner) current.partner ?: lead else lead
        val last = current.next == scene.beats.lastIndex
        val line = if (!last) "" else if (current.partner != null) scene.together else scene.solo
        if (actor !in available || !play(actor, beat, line)) {
            // A landing can be a few frames late. Never force a pose over a user action.
            if (now >= retryUntil) interrupt(now) else due = now + 300
            return
        }
        if (current.next == 0) {
            seen = scene.after
            started(seen)
        }
        if (last) {
            if (scene.climb) climb(lead)
            run = null
            due = now + 20_000
        } else {
            current.next++
            val other = current.partner != null && scene.beats[current.next].partner != beat.partner
            due = now + if (other) beat.ms * 2 / 3 else beat.ms + 180
            retryUntil = due + 2600
        }
    }

    companion object {
        private const val MINUTE = 60_000L
        private const val HOUR = 60 * MINUTE
        private const val DAY = 24 * HOUR
        private val wave = Beat("Wave", 1500)
        private val hop = Beat("Bounce", 750)
        private val look = Beat("SitLookUp", 1200)
        private val echo = Beat("Wave", 1300, true)
        private val leap = Beat("Jump", 950, true)
        private val cheer = Beat("Cheer", 1550)
        private val tea = Beat("DrinkTea", 2300)
        private val dance = Beat("Dance", 1900)

        val scenes = listOf(
            Scene(1800, "Hi up there. Tap me if you need a hand.", "We both wanted to say hi first.",
                listOf(look, echo, wave)),
            Scene(50_000, "Think I can reach the ceiling?", "Hold my spot. I'm going up.",
                listOf(hop, look), climb = true),
            Scene(5 * MINUTE, "That was my best jump. Your turn.", "We practiced that in the elevator.",
                listOf(hop, leap, cheer)),
            Scene(30 * MINUTE, "I made a tiny cup of tea for you.", "Three cups. One's yours.",
                listOf(look, tea.copy(partner = true), tea)),
            Scene(HOUR, "A little cheer for whatever you got done.", "We started a very small fan club for you.",
                listOf(hop, echo, dance)),
            Scene(10 * HOUR, "I found a reading nook down here.", "It's my turn to read aloud.",
                listOf(look, Beat("Read", 2400))),
            Scene(DAY, "Hello again. I saved your spot.", "Look who's back! We saved you a spot.",
                listOf(wave, leap, Beat("Sit", 2000))),
            Scene(2 * DAY, "My climbing has improved. Watch.", "Race you to the top?",
                listOf(look, echo, hop), climb = true),
            Scene(3 * DAY, "I made up a little dance for us.", "We finally got the steps right.",
                listOf(hop, leap, dance.copy(partner = true), dance)),
            Scene(7 * DAY, "A week together. I'm glad I landed here.", "A whole week with our little crew.",
                listOf(wave, leap, cheer.copy(partner = true), Beat("PoseVictory", 2400))),
        )

        fun preferences(context: Context) = context.getSharedPreferences("shell_moments", Context.MODE_PRIVATE)

        fun busy(c: Map<String, Any?>) = c.bool("is_dragging") || c.bool("button_tray_open") ||
            c.bool("expanded_panel_open") || c.bool("message_modal_open") || c.bool("chat_open") ||
            c.bool("bubble_visible") || c.numInt("unread_count") > 0 || c.str("draft_text").isNotBlank() ||
            c.str("speech").isNotBlank()

        fun available(c: Map<String, Any?>) = !busy(c) && !c.bool("is_snoozed") &&
            !c.bool("is_pinned") && c.numInt("lease_priority") == 0 && c.bool("is_grounded") &&
            !c.bool("is_climbing") && c.str("surface_id").isBlank()
    }
}
