package com.example.ui.components.overlay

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

    /**
     * Canonical 0.80f (0xCC) matte-velvet liquid glass surface for L2/L3/L5 bubbles & pills.
     */
    val bubbleBg: Color
        get() = when (this) {
            GOOGLE_LIGHT -> Color(0xDCF8FAFD) // Luminous VisionOS frost pearl (#F8FAFD)
            GOOGLE_DARK -> Color(0xDC182032)  // Midnight spatial glass (#182032)
            NEON_COSMOS -> Color(0xCC151226)  // 80% matte-velvet cosmic indigo (#151226)
        }

    val bubbleText: Color
        get() = when (this) {
            GOOGLE_LIGHT -> Color(0xFF0F172A)
            GOOGLE_DARK -> Color(0xFFF8FAFC)
            NEON_COSMOS -> Color(0xFFF5F3FF)
        }

    /**
     * Darker 0.84f (0xD6) two-tone spine surface hugging the shell on the 3-button tray.
     */
    val wingSpineBg: Color
        get() = when (this) {
            GOOGLE_LIGHT -> Color(0xD6EBEEF5) // 84% slightly deeper cool pearl spine
            GOOGLE_DARK -> Color(0xD60D0F16)  // 84% deeper velvet spine
            NEON_COSMOS -> Color(0xD60E0B1C)  // 84% deeper cosmic spine
        }

    /**
     * Slightly lighter 0.76f (0xC2) two-tone outward-expanding drawer surface (zero border divider).
     */
    val wingExpandedBg: Color
        get() = when (this) {
            GOOGLE_LIGHT -> Color(0xC2FFFFFF) // 76% airy white drawer
            GOOGLE_DARK -> Color(0xC21A1E2A)  // 76% slightly lighter slate drawer
            NEON_COSMOS -> Color(0xC21E1936)  // 76% slightly lighter cosmic drawer
        }

    val buttonBg: Color
        get() = when (this) {
            GOOGLE_LIGHT -> Color(0x140F172A) // Subtle hover/press tint (transparent at rest in tray)
            GOOGLE_DARK -> Color(0x17FFFFFF)
            NEON_COSMOS -> Color(0x1CA855F7)
        }

    val trayHoverBg: Color
        get() = when (this) {
            GOOGLE_LIGHT -> Color(0x120F172A)
            GOOGLE_DARK -> Color(0x17FFFFFF)
            NEON_COSMOS -> Color(0x1FA855F7)
        }

    val trayActiveBg: Color
        get() = when (this) {
            GOOGLE_LIGHT -> Color(0x1F4F46E5)
            GOOGLE_DARK -> Color(0x26818CF8)
            NEON_COSMOS -> Color(0x2EA855F7)
        }

    val trayIconIdle: Color
        get() = when (this) {
            GOOGLE_LIGHT -> Color(0xDC334155)
            GOOGLE_DARK -> Color(0xDCE2E8F0)
            NEON_COSMOS -> Color(0xDCE9D5FF)
        }

    val buttonIcon: Color
        get() = when (this) {
            GOOGLE_LIGHT -> Color(0xFF4F46E5)
            GOOGLE_DARK -> Color(0xFF818CF8)
            NEON_COSMOS -> Color(0xFFF3E8FF)
        }

    /**
     * Canonical VisionOS Liquid-Glass surface for overlay panels & modals.
     */
    val panelBg: Color
        get() = when (this) {
            GOOGLE_LIGHT -> Color(0xEAFFFFFF)
            GOOGLE_DARK -> Color(0xEA182032)
            NEON_COSMOS -> Color(0xCC151226)
        }

    val panelTextPrimary: Color
        get() = when (this) {
            GOOGLE_LIGHT -> Color(0xFF0F172A)
            GOOGLE_DARK -> Color(0xFFF8FAFC)
            NEON_COSMOS -> Color(0xFFFFFFFF)
        }

    val panelTextSecondary: Color
        get() = when (this) {
            GOOGLE_LIGHT -> Color(0xFF64748B)
            GOOGLE_DARK -> Color(0xFF94A3B8)
            NEON_COSMOS -> Color(0xFFC084FC)
        }

    val accentColor: Color
        get() = when (this) {
            GOOGLE_LIGHT -> Color(0xFF4F46E5)
            GOOGLE_DARK -> Color(0xFF818CF8)
            NEON_COSMOS -> Color(0xFFA855F7)
        }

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

        /** Canonical default scale: 0.50f (120.dp * 0.50f = 60.dp, labeled "100%"). */
        const val DEFAULT_SIZE_SCALE = 0.50f

        val SHELL_SIZE_PRESETS: List<ShellSizePreset> = listOf(
            ShellSizePreset(label = "75%", scale = 0.375f, visualDp = 45),
            ShellSizePreset(label = "100%", scale = 0.50f, visualDp = 60),
            ShellSizePreset(label = "145%", scale = 0.725f, visualDp = 87)
        )

        val EmeraldBadgeColor = Color(0xFF10B981)

        /**
         * Formats an internal scale (where 0.50f = 60.dp = "100%") into the canonical Rig percentage label.
         */
        fun formatRelativeRigPercent(scale: Float): String {
            for (preset in SHELL_SIZE_PRESETS) {
                if (abs(scale - preset.scale) < 0.012f) return preset.label
            }
            val pct = ((scale / DEFAULT_SIZE_SCALE) * 100f).roundToInt().coerceAtLeast(10)
            return "$pct%"
        }

        /**
         * Cycles across the 3 canonical Shell UI Rig presets: 75% (0.375f) -> 100% (0.50f) -> 145% (0.725f).
         */
        fun nextCanonicalSizePreset(currentScale: Float): ShellSizePreset {
            val idx = SHELL_SIZE_PRESETS.indexOfFirst { abs(currentScale - it.scale) < 0.025f }
            return if (idx >= 0) {
                SHELL_SIZE_PRESETS[(idx + 1) % SHELL_SIZE_PRESETS.size]
            } else {
                when {
                    currentScale < 0.44f -> SHELL_SIZE_PRESETS[1] // -> 100%
                    currentScale < 0.62f -> SHELL_SIZE_PRESETS[2] // -> 145%
                    else -> SHELL_SIZE_PRESETS[0]                 // -> 75%
                }
            }
        }

        /**
         * One-time migration for Shell UI Rig v2 defaults:
         *  - Resets legacy 0.58f / 0.60f / 1.0f companion_size_scale installs once to 0.50f (60.dp).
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
            val name = prefs.getString(KEY_THEME, GOOGLE_DARK.name) ?: GOOGLE_DARK.name
            return try {
                valueOf(name)
            } catch (e: Exception) {
                GOOGLE_DARK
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
