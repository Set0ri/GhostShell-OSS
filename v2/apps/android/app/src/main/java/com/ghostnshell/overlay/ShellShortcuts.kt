package com.ghostnshell.overlay

import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.ShellCatalogData
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numDouble
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.str
import com.ghostnshell.mobile.ShellSizing

/** Local gestures never need a provider or a screen frame. A group command only
 * addresses companions already present and available for play. */
internal object ShellShortcuts {
    val actions = linkedMapOf(
        "jump" to "Jump", "wave" to "Wave", "dance" to "Dance", "sit" to "Sit",
        "cheer" to "Cheer", "popcorn" to "eat_popcorn",
    )
    private val group = Regex("""(?:please )?(?:everyone|everybody|all shells|both of you|crew)[, ]+?(?:please )?(jump|dance|wave|cheer|sit)(?: please)?[!?.]*""")
    fun groupVoice(spoken: String) = group.matchEntire(spoken.trim().lowercase())?.groupValues?.get(1)

    fun crew(engine: Long): List<Map<String, Any?>> {
        @Suppress("UNCHECKED_CAST")
        return (NativeEngine.executeRpcMap(engine, "engine.get_world_state").arr("companions")
            as? List<Map<String, Any?>>).orEmpty()
    }

    fun play(engine: Long, verb: String, target: Int?, all: Boolean = false): Int {
        val action = actions[verb] ?: return 0
        val crew = crew(engine)
        val selected = target ?: crew.firstOrNull()?.numInt("companion_id")
        var performed = 0
        for (actor in crew) {
            val id = actor.numInt("companion_id")
            if (!all && id != selected) continue
            if (actor.bool("is_snoozed") || actor.bool("is_dragging") || actor.bool("is_pinned") ||
                actor.numInt("lease_priority") > 0 || (id != selected &&
                (actor.bool("chat_open") || actor.bool("button_tray_open") || actor.bool("message_modal_open")))) continue
            if (id == selected && (actor.bool("button_tray_open") || actor.bool("chat_open"))) {
                control(engine, id, "close_ui")
            }
            control(engine, id, "set_action", mapOf("action" to action, "duration_secs" to when (verb) {
                "jump" -> 0.75
                "sit", "popcorn" -> 4.0
                else -> 2.4
            }))
            performed++
        }
        return performed
    }

    fun control(engine: Long, id: Int, command: String, args: Map<String, Any> = emptyMap()) =
        NativeEngine.executeRpcMap(engine, "ui.companion_control",
            mapOf("companion_id" to id, "command" to command) + args)

    fun signature(engine: Long, id: Int) {
        val actor = crew(engine).firstOrNull { it.numInt("companion_id") == id } ?: return
        if (actor.bool("is_pinned") || actor.bool("is_snoozed") || actor.bool("is_dragging")) return
        val shell = ShellCatalogData.normalizeShellId(actor.str("shell_id"))
        control(engine, id, "close_ui")
        if (shell == "ghostshell" || shell == "ghostshell_ghost") {
            control(engine, id, "transform_ghostshell", mapOf("target_shell_id" to
                if (shell == "ghostshell") "ghostshell_ghost" else "ghostshell"))
        } else {
            val move = ShellCatalogData.getBespokeActionsForShell(shell).firstOrNull()?.id ?: "special"
            control(engine, id, "set_action", mapOf("action" to move, "duration_secs" to 2.5))
        }
    }

    fun cycleSize(engine: Long, id: Int) {
        val actor = crew(engine).firstOrNull { it.numInt("companion_id") == id } ?: return
        val scale = actor.numDouble("size_scale", ShellSizing.DEFAULT.toDouble()).toFloat()
        val next = ShellSizing.presets[ShellSizing.nextIndex(scale)]
        control(engine, id, "set_size", mapOf("size_scale" to next))
    }
}
