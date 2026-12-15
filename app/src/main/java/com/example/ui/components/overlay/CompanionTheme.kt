package com.example.ui.components.overlay

import com.ghostnshell.mobile.FloatingChrome
import com.ghostnshell.mobile.ShellSizing
import android.content.Context
import android.content.SharedPreferences
import androidx.compose.ui.graphics.Color
import kotlin.math.abs
import kotlin.math.roundToInt

/**
 * Canonical Shell UI Rig size preset (`75%` = 45.dp, `100%` = 60.dp default, `145%` = 87.dp).
 */
data class ShellSizePreset(
    val label: String,
    val scale: Float,
    val visualDp: Int
)

enum class CompanionTheme {
    GOOGLE_LIGHT,
    GOOGLE_DARK,
    NEON_COSMOS;

    val displayName: String
        get() = when (this) {
            GOOGLE_LIGHT -> "Light"
            GOOGLE_DARK -> "Dark"
            NEON_COSMOS -> "Neon"
        }

    internal val chrome: FloatingChrome
        get() = when (this) {
            GOOGLE_LIGHT -> FloatingChrome.Day
            GOOGLE_DARK -> FloatingChrome.Night
            NEON_COSMOS -> FloatingChrome.Neon
        }

    val bubbleBg get() = chrome.surface
    val bubbleText get() = chrome.ink
    val wingSpineBg get() = chrome.spine
    val wingExpandedBg get() = chrome.drawer
    val buttonBg get() = chrome.pill
    val trayHoverBg get() = chrome.hover
    val trayActiveBg get() = chrome.selection
    val trayIconIdle get() = chrome.secondary
    val buttonIcon get() = chrome.accent
    val panelBg get() = chrome.elevated
    val panelTextPrimary get() = chrome.ink
    val panelTextSecondary get() = chrome.secondary
    val accentColor get() = chrome.accent

    /**
     * Theme-harmonized sculpted L1a standalone notification bubble gradient, dot ink & pulse ring.
     */
    val notifFillTop: Color
        get() = when (this) {
            GOOGLE_LIGHT -> Color(0xFFFFFFFF)
            GOOGLE_DARK -> Color(0xFF24304C)
            NEON_COSMOS -> Color(0xFF2B214A)
        }

    val notifFillBottom: Color
        get() = when (this) {
            GOOGLE_LIGHT -> Color(0xFFE8EEF9)
            GOOGLE_DARK -> Color(0xFF151E32)
            NEON_COSMOS -> Color(0xFF18122C)
        }

    val notifDotInk: Color
        get() = when (this) {
            GOOGLE_LIGHT -> Color(0xFF0F172A)
            GOOGLE_DARK -> Color(0xFFF8FAFC)
            NEON_COSMOS -> Color(0xFFF5F3FF)
        }

    val notifPulseColor: Color
        get() = when (this) {
            GOOGLE_LIGHT -> Color(0xFF4F46E5)
            GOOGLE_DARK -> Color(0xFF818CF8)
            NEON_COSMOS -> Color(0xFFA855F7)
        }

    companion object {
        const val PREFS_NAME = "companion_settings"
        private const val KEY_THEME = "companion_theme"
        private const val KEY_CHILL_AUTO_MODE = "companion_chill_auto_mode"
        const val KEY_SIZE_SCALE = "companion_size_scale"
        const val KEY_HOVER_MODAL_ENABLED = "companion_hover_modal_enabled"
        const val KEY_DO_NOT_DISTURB = "companion_do_not_disturb"
        const val KEY_BUBBLE_STYLE = "companion_bubble_style"
        const val KEY_RIG_V2_MIGRATED = "shell_ui_rig_v2_migrated"

        /** Compact by default. The original 60 dp size stays at 100%. */
        const val DEFAULT_SIZE_SCALE = ShellSizing.DEFAULT

        val SHELL_SIZE_PRESETS = ShellSizing.presets.map { scale ->
            ShellSizePreset(ShellSizing.percent(scale), scale, ShellSizing.dp(scale))
        }

        val EmeraldBadgeColor = Color(0xFF10B981)

        /**
         * Formats an internal scale (where 0.50f = 60.dp = "100%") into the canonical Rig percentage label.
         */
        fun formatRelativeRigPercent(scale: Float): String {
            for (preset in SHELL_SIZE_PRESETS) {
                if (abs(scale - preset.scale) < 0.012f) return preset.label
            }
            val pct = ((scale / ShellSizing.REFERENCE) * 100f).roundToInt().coerceAtLeast(10)
            return "$pct%"
        }

        fun nextCanonicalSizePreset(currentScale: Float) =
            SHELL_SIZE_PRESETS[ShellSizing.nextIndex(currentScale)]

        /**
         * One-time migration for Shell UI Rig v2 defaults:
         *  - Resets legacy 0.58f / 0.60f / 1.0f companion_size_scale installs once to the compact default.
         *  - Defaults companion_bubble_style to COMPACT_BADGE (L1a standalone vector bubble).
         *  - Initializes companion_hover_modal_enabled to true.
         */
        fun ensureShellUiRigV2Migrated(prefs: SharedPreferences) {
            if (prefs.getBoolean(KEY_RIG_V2_MIGRATED, false)) return
            val editor = prefs.edit().putBoolean(KEY_RIG_V2_MIGRATED, true)
            if (!prefs.contains(KEY_SIZE_SCALE)) {
                editor.putFloat(KEY_SIZE_SCALE, DEFAULT_SIZE_SCALE)
            } else {
                val existingScale = prefs.getFloat(KEY_SIZE_SCALE, DEFAULT_SIZE_SCALE)
                if (
                    abs(existingScale - 0.58f) < 0.03f ||
                    abs(existingScale - 0.60f) < 0.03f ||
                    abs(existingScale - 1.00f) < 0.03f
                ) {
                    editor.putFloat(KEY_SIZE_SCALE, DEFAULT_SIZE_SCALE)
                }
            }
            val existingBubbleStyle = prefs.getString(KEY_BUBBLE_STYLE, null)
            if (existingBubbleStyle == null || existingBubbleStyle == "FLOATING_BALLOON") {
                editor.putString(KEY_BUBBLE_STYLE, "COMPACT_BADGE")
            }
            if (!prefs.contains(KEY_HOVER_MODAL_ENABLED)) {
                editor.putBoolean(KEY_HOVER_MODAL_ENABLED, true)
            }
            if (!prefs.contains(KEY_DO_NOT_DISTURB)) {
                editor.putBoolean(KEY_DO_NOT_DISTURB, false)
            }
            editor.apply()
        }

        fun load(context: Context): CompanionTheme {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            ensureShellUiRigV2Migrated(prefs)
            val name = prefs.getString(KEY_THEME, GOOGLE_LIGHT.name) ?: GOOGLE_LIGHT.name
            return try {
                valueOf(name)
            } catch (e: Exception) {
                GOOGLE_LIGHT
            }
        }

        fun save(context: Context, theme: CompanionTheme) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit().putString(KEY_THEME, theme.name).apply()
        }

        fun isChillAutoModeEnabled(context: Context): Boolean {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            return prefs.getBoolean(KEY_CHILL_AUTO_MODE, false)
        }

        fun setChillAutoModeEnabled(context: Context, enabled: Boolean) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit().putBoolean(KEY_CHILL_AUTO_MODE, enabled).apply()
        }

        fun getCompanionScale(context: Context): Float {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            ensureShellUiRigV2Migrated(prefs)
            return prefs.getFloat(KEY_SIZE_SCALE, DEFAULT_SIZE_SCALE)
        }

        fun setCompanionScale(context: Context, scale: Float) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            ensureShellUiRigV2Migrated(prefs)
            prefs.edit().putFloat(KEY_SIZE_SCALE, scale).apply()
        }

        fun isHoverModalEnabled(context: Context): Boolean {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            ensureShellUiRigV2Migrated(prefs)
            return prefs.getBoolean(KEY_HOVER_MODAL_ENABLED, true)
        }

        fun setHoverModalEnabled(context: Context, enabled: Boolean) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            ensureShellUiRigV2Migrated(prefs)
            prefs.edit().putBoolean(KEY_HOVER_MODAL_ENABLED, enabled).apply()
        }

        fun isDoNotDisturbEnabled(context: Context): Boolean {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            ensureShellUiRigV2Migrated(prefs)
            return prefs.getBoolean(KEY_DO_NOT_DISTURB, false)
        }

        fun setDoNotDisturbEnabled(context: Context, enabled: Boolean) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            ensureShellUiRigV2Migrated(prefs)
            prefs.edit().putBoolean(KEY_DO_NOT_DISTURB, enabled).apply()
        }
    }
}
