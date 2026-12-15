package com.example.ui.components

import android.content.res.AssetManager
import java.io.FileNotFoundException
import java.io.InputStream

/** Public folder names differ from the stable IDs used by saves and playback. */
internal object CharacterAssets {
    private val legacy = mapOf(
        "cyber_ta" to "antigravity_ta_24fps",
        "starlight_witch" to "antigravity_witch_24fps"
    )
    private val current = legacy.entries.associate { (folder, id) -> id to folder }

    fun playbackId(id: String): String {
        val key = id.trim().lowercase().removeSuffix("_shimeji")
        return legacy[key]?.let { "${it}_shimeji" } ?: id
    }

    fun directory(name: String): String = name.lowercase().let { current[it] ?: it }

    /** Prefer the current asset. Personal builds may still supply the old layout. */
    fun open(assets: AssetManager, path: String): InputStream {
        if (!path.startsWith("characters/")) return assets.open(path)
        val folder = path.removePrefix("characters/").substringBefore('/')
        val original = legacy[folder] ?: return assets.open(path)
        return try {
            assets.open(path)
        } catch (_: FileNotFoundException) {
            assets.open(path.replaceFirst("characters/$folder/", "characters/$original/"))
        }
    }
}
