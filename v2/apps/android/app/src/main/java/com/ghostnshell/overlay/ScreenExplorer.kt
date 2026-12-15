package com.ghostnshell.overlay

import com.ghostnshell.CompanionSnapshot
import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.str
import kotlin.math.abs

/** Plan in overlay pixels, then use the same native route and physics as desktop.
 * The host sends geometry only. Hit testing, drawing, dragging and telemetry
 * all continue to use a single engine snapshot. */
internal class ScreenExplorer(private val engine: Long) {
    private data class Trip(val w: Int, val h: Int, val half: Float, val edges: List<Ledge>)
    private val trips = mutableMapOf<Int, Trip>()
    private val nextVisit = mutableMapOf<Int, Long>()
    private val turns = mutableMapOf<Int, Int>()
    private var nextPoll = 0L
    private var nextLaunch = 0L
    private val origin = IntArray(2)

    private fun route(id: Int, refresh: Boolean, points: List<Map<String, Any>>) =
        NativeEngine.executeRpcMap(engine, "ui.companion_control", mapOf(
            "companion_id" to id, "automatic" to true, "points" to points,
            "command" to if (refresh) "refresh_surface" else "navigate_surface",
        )).bool("ok")

    fun stop() {
        for (id in trips.keys) route(id, true, emptyList())
        trips.clear()
    }

    fun update(view: ShellOverlayView, now: Long, reduced: Boolean) {
        if (now < nextPoll) return
        nextPoll = now + 220
        val w = view.width
        val h = view.height
        if (reduced || w <= 0 || h <= 0) {
            if (trips.isNotEmpty()) stop()
            return
        }
        val current = view.currentSnapshots()
        nextVisit.keys.removeAll { id -> current.none { it.companionId == id } }
        turns.keys.retainAll(nextVisit.keys)
        trips.keys.retainAll(nextVisit.keys)
        view.getLocationOnScreen(origin)
        val visible = ScreenLedges.visible().map { it.offset(-origin[0], -origin[1]) }
        for ((index, snap) in current.withIndex()) {
            val id = snap.companionId
            val meta = view.companionMetaFor(id) ?: continue
            val visit = nextVisit.getOrPut(id) { now + 3500L + index * 3700L }
            val half = view.shellFrame(snap).half
            val trip = trips[id]
            if (trip != null) {
                // The keyboard temporarily shortens the overlay. The engine pauses the
                // route while the tray owns input, so keep the original coordinates.
                if (meta.bool("chat_open") && trip.w == w && trip.h > h) continue
                val refreshed = if (trip.w != w || trip.h != h || abs(trip.half - half) > 1f) emptyList()
                    else trip.edges.mapNotNull { target ->
                        if (target.id.startsWith("border:")) target
                        else visible.firstOrNull { it.id == target.id && abs(it.top - target.top) < h * .16f &&
                            abs(it.left - target.left) < w * .16f && usable(it, w, h, half) }
                    }
                if (!route(id, true, points(snap, refreshed, w, h, half)) || refreshed.isEmpty()) {
                    trips.remove(id)
                    nextVisit[id] = now + 7200L
                }
                continue
            }
            if (now < maxOf(visit, nextLaunch) || !snap.isGrounded || snap.isDragging || snap.isClimbing ||
                meta.bool("is_snoozed") || meta.bool("is_pinned") || meta.bool("button_tray_open") ||
                meta.bool("message_modal_open") || meta.bool("chat_open") || meta.str("surface_id").isNotEmpty() ||
                minOf(w,h) < half * 5) continue
            val turn = turns[id] ?: index
            val frame = view.shellFrame(snap)
            val ledges = visible.filter { usable(it, w, h, half) }.sortedByDescending { it.top }
            val targets = plan(ledges, frame.x, w, h, half, turn)
            nextVisit[id] = now + 1500L
            if (route(id, false, points(snap, targets, w, h, half))) {
                trips[id] = Trip(w, h, half, targets)
                turns[id] = turn + 1
                nextLaunch = now + 4600L
            }
        }
    }

    private fun usable(edge: Ledge, w: Int, h: Int, half: Float) =
        edge.left >= -1 && edge.right <= w + 1 && edge.right - edge.left > 3f * half &&
            edge.top in maxOf(half * 2.6f, h * .1f)..(h - 1.5f * half)

    internal fun plan(edges: List<Ledge>, x: Float, w: Int, h: Int, half: Float, turn: Int): List<Ledge> {
        val first = edges.firstOrNull { it.top < h * .92f } ?: edges.firstOrNull()
        if (first != null && turn % 3 != 1) {
            val second = edges.firstOrNull { it.top < first.top - half * 3f && first.top - it.top < h * .45f }
            return listOfNotNull(first, second)
        }
        val left = if (turn < 2) x < w * .5f else turn % 4 < 2
        val wall = if (left) half else w - half
        val end = if (left) w * .36f else w * .64f
        return listOf(Ledge("border:${if (left) "left" else "right"}", wall, end, half * 2))
    }

    private fun points(snap: CompanionSnapshot, edges: List<Ledge>, w: Int, h: Int, half: Float): List<Map<String,Any>> {
        val sx = snap.screenWidth.toFloat() / w
        val sy = snap.screenHeight.toFloat() / h
        return edges.mapIndexed { index, e ->
            val border = e.id.startsWith("border:")
            val center = (e.left + e.right) * .5f
            val offset = (e.right - e.left - half * 2) * .23f
            val seat = center + if ((snap.companionId + index) % 2 == 0) offset else -offset
            buildMap {
                put("id", e.id)
                put("clearance", 2 * half * sy)
                put("x", (if (border) e.right else seat) * sx)
                put("y", (if (border) e.top else e.top + half * .34f) * sy)
                if (border) {
                    put("edge", listOf(e.left * sx, h * .77f * sy))
                    put("ceiling", true)
                    put("dwell", 1.8f)
                } else if (index == edges.lastIndex) put("dwell", 4.4f)
            }
        }
    }
}
