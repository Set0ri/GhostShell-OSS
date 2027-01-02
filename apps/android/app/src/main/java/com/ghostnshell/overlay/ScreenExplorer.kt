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
    var performing = false
    private var policy: BodyPolicy? = null
    private var initialized = false
    var hint: Triple<Int, String, Long>? = null
    private var socialAfter = 0L

    private fun step(id: Int, action: String, duration: Double) =
        NativeEngine.executeRpcMap(engine, "ui.companion_control", mapOf(
            "companion_id" to id, "command" to "body_step", "action" to action, "duration_secs" to duration
        )).bool("ok")

    private var climbId: Int? = null

    fun inviteClimb(id: Int, now: Long) {
        climbId = id
        nextVisit[id] = now + 1850
    }
    private val origin = IntArray(2)

    private fun route(id: Int, refresh: Boolean, points: List<Map<String, Any>>) =
        NativeEngine.executeRpcMap(engine, "ui.companion_control", mapOf(
            "companion_id" to id, "automatic" to true, "points" to points,
            "command" to if (refresh) "refresh_surface" else "navigate_surface",
        )).bool("ok")

    fun stop() {
        for (id in trips.keys) route(id, true, emptyList())
        trips.clear()
        policy?.prune(emptySet())
        climbId = null
    }

    fun update(view: ShellOverlayView, now: Long, reduced: Boolean) {
        if (now < nextPoll) return
        nextPoll = now + 220
        val w = view.width
        val h = view.height
        if (reduced || w <= 0 || h <= 0) {
            stop()
            return
        }
        val current = view.currentSnapshots()
        val typing = android.os.Build.VERSION.SDK_INT >= 30 &&
            view.rootWindowInsets?.isVisible(android.view.WindowInsets.Type.ime()) == true
        nextVisit.keys.removeAll { id -> current.none { it.companionId == id } }
        turns.keys.retainAll(nextVisit.keys)
        trips.keys.retainAll(nextVisit.keys)
        if (climbId !in nextVisit.keys) climbId = null
        view.getLocationOnScreen(origin)
        val prefs = FirstWeek.preferences(view.context)
        if (!initialized) {
            initialized = true
            if (prefs.getBoolean("physical_engine", true)) policy = BodyPolicy(engine)
        }
        val body = policy
        body?.prune(current.map { it.companionId }.toSet())
        val explore = prefs.getString("exploration", "Balanced")
        val social = prefs.getString("encounters", "Natural")
        val visible = ScreenLedges.visible().filter { explore != "Edges" }.map { it.offset(-origin[0], -origin[1]) }
        for ((index, snap) in current.withIndex()) {
            val id = snap.companionId
            val meta = view.companionMetaFor(id) ?: continue
            val visit = nextVisit.getOrPut(id) { now + 3500L + index * 3700L }
            val half = view.shellFrame(snap).half
            val shell = meta.str("shell_id")
            val actor = body?.actor(id, shell)
            val quiet = meta.str("air_ride").isNotEmpty() || typing || meta.bool("quiet") || meta.str("movement") in listOf("Idle", "Zen")
            val trip = trips[id]
            if (trip != null && meta.bool("chat_open") && trip.w == w && trip.h > h) continue
            if (performing || quiet || FirstWeek.busy(meta) || snap.isDragging || meta.bool("is_pinned") || meta.bool("is_snoozed")) {
                actor?.pending = emptyList()
                if (trip != null && (quiet || snap.isDragging || meta.bool("is_pinned") || meta.bool("is_snoozed"))) {
                    route(id, true, emptyList())
                    trips.remove(id)
                }
                continue
            }
            if (trip != null) {
                // The keyboard temporarily shortens the overlay. The engine pauses the
                // route while the tray owns input, so keep the original coordinates.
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
            if (performing || now < maxOf(visit, nextLaunch) || !snap.isGrounded || snap.isDragging || snap.isClimbing ||
                meta.bool("is_snoozed") || meta.bool("is_pinned") || meta.bool("button_tray_open") ||
                meta.bool("message_modal_open") || meta.bool("chat_open") || meta.str("surface_id").isNotEmpty() ||
                minOf(w,h) < half * 5) continue
            if (body != null && actor != null && id != climbId) {
                if (now < actor.next) continue
                val clips = view.spriteRenderer.repertoire(shell)
                if (clips.isNotEmpty()) {
                    val profile = when (meta.str("movement")) {
                        "Active", "Emotional" -> "active"
                        "Chill" -> "chill"
                        else -> "balanced"
                    }
                    val peers = if (actor.pending.isEmpty() && now >= socialAfter && social != "Off") {
                        current.filter { other ->
                            other.companionId != id && other.isGrounded && !other.isDragging &&
                                view.companionMetaFor(other.companionId)?.let {
                                    FirstWeek.available(it) && it.str("movement") !in listOf("Idle", "Zen") &&
                                        body.actor(other.companionId, it.str("shell_id")).next <= now
                                } == true
                        }
                    } else emptyList()
                    val greeting = if (peers.isEmpty()) null else body.greeting(snap, half, peers.map { peer ->
                        val shellId = view.companionMetaFor(peer.companionId)?.str("shell_id").orEmpty()
                        mapOf("x" to peer.x, "y" to peer.y, "roles" to view.spriteRenderer.repertoire(shellId))
                    }, social == "Frequent")
                    val choice = if (actor.pending.isEmpty()) body.choose(actor, clips, profile, now,
                        trips.isEmpty(), greeting != null, hint?.takeIf { it.first == id && it.third > now }?.second
                            ?: if (explore == "Adventurous") "perch" else null) else null
                    if (choice != null) {
                        if (choice.family == "social" && greeting != null) {
                            val other = peers[greeting.index - 1].companionId
                            val partnerShell = view.companionMetaFor(other)?.str("shell_id").orEmpty()
                            val partner = body.actor(other, partnerShell)
                            if (partner.next > now || !step(other, greeting.gesture, choice.duration)) continue
                            partner.next = now + (choice.duration * 1000).toLong() + 200
                            partner.pending = emptyList()
                            socialAfter = now + (greeting.cooldown * 1000).toLong()
                        }
                        actor.memory = choice.memory
                        if (choice.family != "perch") actor.pending = choice.sequence
                    }
                    val action = actor.pending.firstOrNull()
                    if (action != null) {
                        val duration = when (action) {
                            "jump", "yawn", "wake_stretch", "wave", "cheer" -> 2.0
                            else -> choice?.duration ?: 4.0
                        }
                        actor.pending = if (step(id, action, duration)) actor.pending.drop(1) else emptyList()
                        actor.next = now + (duration * 1000).toLong() + 100
                        continue
                    }
                    if (choice == null) continue
                }
            }
            val turn = turns[id] ?: index
            val frame = view.shellFrame(snap)
            val ledges = visible.filter { usable(it, w, h, half) }.sortedByDescending { it.top }
            val targets = plan(if (id == climbId) emptyList() else ledges, frame.x, w, h, half, turn)
            nextVisit[id] = now + 1500L
            if (route(id, false, points(snap, targets, w, h, half))) {
                if (climbId == id) climbId = null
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
