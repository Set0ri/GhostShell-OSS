package com.ghostnshell.engine

import com.ghostnshell.NativeEngine
import com.ghostnshell.overlay.ShellShortcuts

/** Work with catalog IDs for spawning, normalized IDs for comparison and instance IDs for removal. */
internal object MobileLineup {
    private fun key(id: String) = ShellCatalogData.normalizeShellId(id)

    fun matches(live: List<Map<String, Any?>>, selection: List<String>): Boolean =
        selection.isNotEmpty() && live.size == selection.size &&
            live.map { key(it.str("shell_id")) }.toSet() == selection.map(::key).toSet()

    fun preview(catalog: List<String>, saved: List<String>, current: List<String>, solo: String): List<String> {
        val byKey = catalog.associateBy(::key)
        fun available(ids: List<String>) = ids.mapNotNull { byKey[key(it)] }.distinct()
        return available(saved).takeIf { it.size >= 2 }
            ?: available(current).takeIf { it.size >= 2 }
            ?: available(listOf(solo, "ghostshell", "ignis", "vesper") + catalog).take(3)
    }

    /** Called only on Deploy. Keep shared companions (including their position, tools and chat).
     * Confirm every addition before retiring the old lineup, on both JNI and managed hosts. */
    fun deploy(engine: Long, selection: List<String>): Int {
        require(selection.isNotEmpty() && selection.distinctBy(::key).size == selection.size)
        val old = ShellShortcuts.crew(engine).toMutableList()
        val added = mutableListOf<Int>()
        fun remove(id: Int) = NativeEngine.executeRpcMap(engine, "engine.despawn_companion",
            mapOf("companion_id" to id)).bool("removed")
        val ids = try {
            selection.map { sid ->
                val existing = old.firstOrNull { key(it.str("shell_id")) == key(sid) }
                if (existing != null) {
                    old.remove(existing)
                    existing.numInt("companion_id")
                } else {
                    val result = NativeEngine.executeRpcMap(engine, "engine.spawn_companion", mapOf("shell_id" to sid))
                    result.numInt("companion_id", -1).also {
                        check(it >= 0) { "Shell is unavailable" }
                        added.add(it)
                    }
                }
            }
        } catch (failure: Exception) {
            added.forEach { remove(it) }
            throw failure
        }
        old.forEach { remove(it.numInt("companion_id")) }
        check(matches(ShellShortcuts.crew(engine), selection))
        return ids.first()
    }
}
