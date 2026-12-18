package com.ghostnshell.ui

import android.content.Context
import org.json.JSONObject

/** Browsing a community pack never adds it to the playable device lineup. */
internal class ShellDexCatalog(private val packs: List<Pack>) {
    data class Pack(val slug: String, val name: String, val category: String)

    fun search(query: String): List<Pack> {
        val term = query.trim()
        if (term.isEmpty()) return emptyList()
        return packs.filter { "${it.name} ${it.category} ${it.slug}".contains(term, ignoreCase = true) }
    }

    companion object {
        const val REPOSITORY = "https://github.com/Set0ri/Shelldex"
        private const val PREVIOUS_REPOSITORY = "https://github.com/Set0ri/GhostShell-shell-packs"
        fun load(context: Context) = runCatching {
            context.assets.open("shelldex/registry.json").bufferedReader().use { parse(it.readText()) }
        }.getOrElse { ShellDexCatalog(emptyList()) }

        fun parse(source: String): ShellDexCatalog {
            val catalog = JSONObject(source)
            require(catalog.getInt("version") == 1)
            val repository = catalog.getString("repository")
            require(repository == REPOSITORY || repository == PREVIOUS_REPOSITORY)
            val rows = catalog.getJSONArray("shells")
            return ShellDexCatalog(List(rows.length()) { index ->
                val row = rows.getJSONObject(index)
                Pack(row.getString("slug"), row.getString("name"), row.optString("category", "ShellDex"))
            })
        }
    }
}
