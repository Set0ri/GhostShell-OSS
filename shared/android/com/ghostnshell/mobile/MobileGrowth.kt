package com.ghostnshell.mobile

import android.content.Context
import android.content.SharedPreferences
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import org.json.JSONObject
import kotlin.random.Random

internal data class Age(val form: String, val name: String, val rarity: String, val level: Int)
internal data class Progress(val total: Int, val level: Int, val age: Age, val index: Int, val next: Age?,
    val earned: Int, val needed: Int, val hatched: Boolean) {
    val ready get() = next != null && level >= next.level
    val fraction get() = if (ready || needed == 0) 1f else earned.toFloat() / needed
    val amount get() = when { ready -> "Ready to evolve"; needed == 0 -> "Max level"; else -> "$earned / $needed XP" }
}
internal data class GrowthEvent(val slug: String, val name: String, val gain: Int, val levelUp: Boolean,
    val progress: Progress, val stamp: Long, val before: Float, val lucky: Boolean, val overlay: Boolean) {
    val label get() = when {
        progress.ready -> "✦  $name can evolve"
        levelUp -> "✦  $name · Level ${progress.level}"
        else -> name
    } + "  +$gain XP"
}

internal const val GROWTH_ROOT = "shelldex/growth"
internal val evolvingIds = setOf("nightlight_pastoral_hd", "milk_pastoral_hd")

// The application and overlay share a single local ledger. No keystrokes or messages are stored.
internal class MobileGrowth(private val prefs: SharedPreferences, rules: JSONObject) {
    private val levels = rules.getJSONArray("levels").let { a -> List(a.length()) { a.getInt(it) } }
    private val rewards = rules.getJSONObject("rewards")
    private val shells = rules.getJSONObject("shells")
    val ages = rules.getJSONArray("stages").let { a -> List(a.length()) { i ->
        val age = a.getJSONObject(i)
        Age(age.getString("form"), age.getString("name"), age.getString("rarity"), age.getInt("level"))
    } }
    val actions = rules.getJSONArray("actions").let { a -> List(a.length()) { a.getString(it) } }
    private val entries = mutableStateMapOf<String, Progress>()
    var enabled by mutableStateOf(prefs.getBoolean("enabled",true))
        private set
    var event by mutableStateOf<GrowthEvent?>(null)
        private set

    init { evolvingIds.forEach { entries[it] = read(it) } }

    private fun read(id: String): Progress {
        val xp = prefs.getInt("$id.xp",0).coerceIn(0, levels.last())
        val level = levels.count { it <= xp }
        val unlocked = ages.indexOfLast { level >= it.level }
        val index = prefs.getInt("$id.age",unlocked).coerceIn(0, unlocked)
        val base = levels[level - 1]
        return Progress(xp, level, ages[index], index, ages.getOrNull(index+1), xp-base,
            (levels.getOrNull(level) ?: xp)-base, prefs.getBoolean("$id.hatched",false))
    }
    fun name(slug: String) = shells.getJSONObject(slug).getString("name")
    fun beatMs(slug: String) = (shells.getJSONObject(slug).getDouble("beat") * 1000).toLong()
    fun egg(slug: String) = shells.getJSONObject(slug).getString("egg")
    fun current(id: String) = entries[ShellPrints.slug(id)]
    fun visible(id: String) = if (enabled) current(id) else null
    fun toggle(value: Boolean) {
        prefs.edit().putBoolean("enabled",value).apply()
        event = null
        enabled = value
    }
    fun path(id: String, action: String = "idle", index: Int? = null): String? {
        val slug = ShellPrints.slug(id)
        val age = ages.getOrNull(index ?: current(slug)?.index ?: return null) ?: return null
        val key = action.lowercase().takeIf { it in actions && android.os.Build.VERSION.SDK_INT >= 28 } ?: "idle"
        return "$GROWTH_ROOT/$slug/${age.form}/$key." + if (key == "idle") "gif" else "webp"
    }
    @Synchronized
    fun earn(id: String, kind: String, now: Long = System.currentTimeMillis(), roll: Double = Random.nextDouble(), overlay: Boolean = false): GrowthEvent? {
        val slug = ShellPrints.slug(id)
        val p = visible(slug) ?: return null
        val reward = rewards.optJSONObject(kind) ?: return null
        fun recent(key: String, ms: Long): Boolean {
            val stamp = prefs.getLong("$slug.$key",-1L)
            return stamp >= 0 && now - stamp in 0 until ms
        }
        if (p.ready || p.needed == 0 || recent("last",3000) || recent(kind,1000L * reward.getInt("seconds"))) return null
        val gain = reward.getInt("xp") + if (roll < .125) 2 else 0
        val xp = minOf(p.total + gain, levels.last())
        prefs.edit().putInt("$slug.xp",xp).putInt("$slug.age",p.index)
            .putLong("$slug.last",now).putLong("$slug.$kind",now).apply()
        val next = read(slug)
        entries[slug] = next
        return GrowthEvent(slug, shells.getJSONObject(slug).getString("name"), xp-p.total,
            next.level > p.level, next, now, p.fraction, xp-p.total > reward.getInt("xp"), overlay).also { event = it }
    }
    @Synchronized
    fun evolve(id: String): Progress? {
        val slug = ShellPrints.slug(id)
        val p = visible(slug)?.takeIf { it.ready } ?: return null
        prefs.edit().putInt("$slug.age",p.index+1).apply()
        event = null
        return read(slug).also { entries[slug] = it }
    }
    fun hatch(id: String) {
        val slug = ShellPrints.slug(id)
        if (visible(slug)?.hatched != false) return
        prefs.edit().putBoolean("$slug.hatched",true).apply()
        entries[slug] = read(slug)
    }
    companion object {
        @Volatile private var owner: Pair<Context, MobileGrowth>? = null
        fun get(context: Context): MobileGrowth {
            val app = context.applicationContext
            owner?.takeIf { it.first === app }?.let { return it.second }
            return synchronized(this) {
                owner?.takeIf { it.first === app }?.second ?: MobileGrowth(
                    app.getSharedPreferences("shell-growth",Context.MODE_PRIVATE),
                    app.assets.open("$GROWTH_ROOT/rules.json").bufferedReader().use { JSONObject(it.readText()) }
                ).also { owner = app to it }
            }
        }
    }
}

@Composable
internal fun rememberGrowth(): MobileGrowth {
    val app = LocalContext.current.applicationContext
    return remember(app) { MobileGrowth.get(app) }
}
