package com.example.tinyavatar

/**
 * Strongly typed performance modes for GhostShell rendering and physics loops.
 * Uses crisp vector icon keys (`iconName`) with zero raw Unicode emojis.
 */
enum class PerformanceMode(
    val id: String,
    val displayName: String,
    val targetFps: Int,
    val iconName: String,
    val emoji: String = "",
    val description: String
) {
    ECO(
        id = "ECO",
        displayName = "Eco",
        targetFps = 30,
        iconName = "shield_check",
        description = "33.3ms budget • Battery saving & idle sleep throttling"
    ),
    BALANCED(
        id = "BALANCED",
        displayName = "Balanced",
        targetFps = 60,
        iconName = "gauge",
        description = "16.7ms budget • Standard 60Hz smooth dynamics"
    ),
    TURBO(
        id = "TURBO",
        displayName = "Turbo",
        targetFps = 90,
        iconName = "zap",
        description = "11.1ms budget • 90Hz high refresh fluid animations"
    ),
    ULTRA(
        id = "ULTRA",
        displayName = "Ultra",
        targetFps = 120,
        iconName = "deploy",
        description = "8.3ms budget • 120Hz zero-lag peak responsiveness"
    );

    val frameBudgetMs: Float
        get() = 1000f / targetFps

    companion object {
        fun fromFps(fps: Int): PerformanceMode {
            return when {
                fps <= 35 -> ECO
                fps <= 75 -> BALANCED
                fps <= 105 -> TURBO
                else -> ULTRA
            }
        }

        fun fromString(str: String?): PerformanceMode {
            return entries.find { it.name.equals(str, ignoreCase = true) } ?: BALANCED
        }
    }
}
