package com.example.tinyavatar

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.util.Log
import com.example.data.CompanionProfile
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import kotlin.coroutines.resume

/**
 * Strongly typed insights extracted from an on-device screen snapshot.
 */
data class ScreenInsight(
    val appCategory: String,
    val headline: String?,
    val isDarkMode: Boolean,
    val isAmoledBlack: Boolean,
    val isLandscape: Boolean,
    val summary: String,
    val extractedKeywords: List<String> = emptyList()
)

/**
 * Low-level color, theme, and geometry metrics calculated directly from the Bitmap buffer.
 */
data class VisualMetrics(
    val isPortrait: Boolean,
    val meanLuminance: Float,
    val isDarkMode: Boolean,
    val isAmoledBlack: Boolean,
    val averageTopColor: Int
)

/**
 * High-performance, offline-capable Screen Analysis Engine.
 * Combines Android Bitmap heuristics (luminance, color signature, layout structure)
 * with on-device ML Kit Text Recognition to comprehend user context in < 150ms.
 */
object LocalScreenAnalyzer {
    private const val TAG = "LocalScreenAnalyzer"

    /**
     * Analyzes a screen bitmap locally without requiring an internet connection or cloud API key.
     */
    suspend fun analyze(
        context: Context?,
        bitmap: Bitmap,
        profile: CompanionProfile
    ): ScreenInsight = withContext(Dispatchers.Default) {
        val startTime = System.currentTimeMillis()

        // 1. Calculate visual pixel metrics (luminance, theme, orientation)
        val metrics = calculateVisualMetrics(bitmap)

        // 2. Perform on-device Text Recognition via ML Kit
        val recognizedTextBlocks = recognizeTextFromBitmap(bitmap)
        val allLines = recognizedTextBlocks.flatMap { it.lines.map { line -> line.text } }
        val fullText = allLines.joinToString(" ")

        Log.d(TAG, "[DEBUG] Text recognition found ${recognizedTextBlocks.size} blocks, ${allLines.size} lines (${fullText.length} chars)")

        // 3. Classify active app / context and extract prominent headline
        val (appCategory, headline, keywords) = classifyScreenContent(allLines, fullText, metrics)

        // 4. Synthesize intelligent, goal-aligned companion dialogue
        val observation = synthesizePersonaObservation(
            profile = profile,
            appCategory = appCategory,
            headline = headline,
            metrics = metrics,
            keywords = keywords
        )

        val duration = System.currentTimeMillis() - startTime
        Log.i(TAG, "[SUCCESS] Screen analyzed locally in ${duration}ms: Category=$appCategory, Headline=\"$headline\", Theme=${if (metrics.isDarkMode) "Dark" else "Light"}")

        ScreenInsight(
            appCategory = appCategory,
            headline = headline,
            isDarkMode = metrics.isDarkMode,
            isAmoledBlack = metrics.isAmoledBlack,
            isLandscape = !metrics.isPortrait,
            summary = observation,
            extractedKeywords = keywords
        )
    }

    /**
     * Runs ML Kit Text Recognition with safety timeout and fallback.
     */
    private suspend fun recognizeTextFromBitmap(
        bitmap: Bitmap
    ): List<com.google.mlkit.vision.text.Text.TextBlock> = withTimeoutOrNull(2000L) {
        try {
            val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
            val image = InputImage.fromBitmap(bitmap, 0)

            suspendCancellableCoroutine { continuation ->
                recognizer.process(image)
                    .addOnSuccessListener { visionText ->
                        if (continuation.isActive) {
                            continuation.resume(visionText.textBlocks)
                        }
                    }
                    .addOnFailureListener { ex ->
                        Log.w(TAG, "[WARNING] ML Kit text recognition error: ${ex.message}")
                        if (continuation.isActive) {
                            continuation.resume(emptyList())
                        }
                    }
            }
        } catch (e: Exception) {
            Log.w(TAG, "[WARNING] Text recognition exception: ${e.message}")
            emptyList()
        }
    } ?: emptyList()

    /**
     * Computes luminance, theme mode, and AMOLED blackness by sampling pixels.
     */
    fun calculateVisualMetrics(bitmap: Bitmap): VisualMetrics {
        val width = bitmap.width
        val height = bitmap.height
        val isPortrait = height >= width

        var totalLuminance = 0.0
        var darkPixelCount = 0
        var sampleCount = 0

        // Downsample grid: sample 32x32 points evenly
        val stepX = (width / 32).coerceAtLeast(1)
        val stepY = (height / 32).coerceAtLeast(1)

        var y = 0
        while (y < height) {
            var x = 0
            while (x < width) {
                val pixel = bitmap.getPixel(x, y)
                val r = Color.red(pixel)
                val g = Color.green(pixel)
                val b = Color.blue(pixel)

                // Standard Rec. 601 relative luminance formula
                val lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
                totalLuminance += lum
                if (lum < 0.08) {
                    darkPixelCount++
                }
                sampleCount++
                x += stepX
            }
            y += stepY
        }

        val meanLum = if (sampleCount > 0) (totalLuminance / sampleCount).toFloat() else 0.5f
        val isDarkMode = meanLum < 0.45f
        val amoledRatio = if (sampleCount > 0) darkPixelCount.toFloat() / sampleCount else 0f
        val isAmoledBlack = amoledRatio > 0.40f

        // Sample top toolbar region (around 10% height, center X)
        val topY = (height * 0.10f).toInt().coerceIn(0, height - 1)
        val topX = (width * 0.50f).toInt().coerceIn(0, width - 1)
        val topBarColor = bitmap.getPixel(topX, topY)

        return VisualMetrics(
            isPortrait = isPortrait,
            meanLuminance = meanLum,
            isDarkMode = isDarkMode,
            isAmoledBlack = isAmoledBlack,
            averageTopColor = topBarColor
        )
    }

    /**
     * Extracts content category, headline, and domain keywords from recognized text lines.
     */
    internal fun classifyScreenContent(
        lines: List<String>,
        fullText: String,
        metrics: VisualMetrics
    ): Triple<String, String?, List<String>> {
        val lowerText = fullText.lowercase()
        val keywords = mutableListOf<String>()

        // 1. URL & Web Domain Detection
        val urlRegex = Regex("""(?:https?://)?(?:www\.)?([a-zA-Z0-9-]+\.(?:com|org|net|io|edu|gov|dev|ai|app))""")
        val urlMatch = urlRegex.find(fullText)
        if (urlMatch != null) {
            keywords.add(urlMatch.groupValues[1])
        }

        // 2. Identify Active Application / Environment
        val appCategory = when {
            urlMatch != null || lowerText.contains("chrome") || lowerText.contains("google search") || lowerText.contains("search or type url") -> {
                keywords.add("Web Browser")
                "Chrome & Web"
            }
            lowerText.contains("compose") || lowerText.contains("inbox") || lowerText.contains("gmail") || lowerText.contains("email") || lowerText.contains("help me write") -> {
                keywords.add("Email")
                "Email & Messaging"
            }
            lowerText.contains("uefa") || lowerText.contains("champions league") || lowerText.contains("arsenal") || lowerText.contains("napoli") || lowerText.contains("premier league") -> {
                keywords.add("Sports")
                "Live Sports & Scores"
            }
            lowerText.contains("ghostshell") || lowerText.contains("digitally embodied") || lowerText.contains("choose your shell") -> {
                keywords.add("GhostShell")
                "GhostShell Companion Hub"
            }
            lowerText.contains("youtube") || lowerText.contains("subscribe") || lowerText.contains("subscriptions") || lowerText.contains("views •") -> {
                keywords.add("Video")
                "YouTube & Media"
            }
            lowerText.contains("settings") || lowerText.contains("network & internet") || lowerText.contains("connected devices") ||
            lowerText.contains("display") || lowerText.contains("battery") || lowerText.contains("system update") -> {
                keywords.add("System Preferences")
                "Android Settings"
            }
            lowerText.contains("whatsapp") || lowerText.contains("messages") || lowerText.contains("telegram") ||
            lowerText.contains("type a message") || lowerText.contains("online") || lowerText.contains("incoming call") -> {
                keywords.add("Messages")
                "Communication & Chat"
            }
            lowerText.contains("reddit") || lowerText.contains("upvote") || lowerText.contains("r/") || lowerText.contains("share") && lowerText.contains("comments") -> {
                keywords.add("Social Community")
                "Reddit & Discussions"
            }
            lowerText.contains("github") || lowerText.contains("repository") || lowerText.contains("pull request") || lowerText.contains("commit") -> {
                keywords.add("Code")
                "GitHub & Development"
            }
            lowerText.contains("maps") || lowerText.contains("navigate") || lowerText.contains("directions") || lowerText.contains("traffic") -> {
                keywords.add("Navigation")
                "Maps & Navigation"
            }
            lowerText.contains("camera") || lowerText.contains("photo") || lowerText.contains("portrait") || lowerText.contains("video") -> {
                keywords.add("Photography")
                "Camera & Gallery"
            }
            lowerText.contains("clock") || lowerText.contains("timer") || lowerText.contains("stopwatch") || lowerText.contains("alarm") -> {
                keywords.add("Clock")
                "Clock & Timers"
            }
            !metrics.isPortrait -> {
                keywords.add("Landscape")
                "Full-Screen Media / Gaming"
            }
            lines.size < 6 && (lowerText.contains("search") || lowerText.contains("weather") || lowerText.contains("google")) -> {
                keywords.add("Launcher")
                "Home Screen"
            }
            lines.size > 20 -> {
                keywords.add("Article")
                "Reading & Documents"
            }
            else -> {
                "Active Apps"
            }
        }

        // 3. Extract the most meaningful headline or title
        val headline = extractProminentHeadline(lines)

        return Triple(appCategory, headline, keywords)
    }

    /**
     * Filters out trivial status bar elements (battery, clock, carrier) and picks
     * the highest-prominence textual headline.
     */
    private fun extractProminentHeadline(lines: List<String>): String? {
        val ignoreKeywords = setOf(
            "5g", "lte", "4g", "wi-fi", "wifi", "am", "pm", "search", "search...",
            "battery", "100%", "90%", "80%", "70%", "60%", "50%", "google", "type a message",
            "home", "back", "recent", "share", "more", "done", "cancel"
        )

        val candidates = lines.filter { line ->
            val trimmed = line.trim()
            val lower = trimmed.lowercase()
            trimmed.length in 4..80 &&
            !ignoreKeywords.contains(lower) &&
            !lower.matches(Regex("""^\d{1,2}:\d{2}.*""")) && // Clock times like "3:42 PM"
            !lower.matches(Regex("""^\d+%$""")) // Battery percentage like "85%"
        }

        return candidates.firstOrNull()?.trim()
    }

    /**
     * Synthesizes an energetic, witty, context-aware observation aligned with the avatar's
     * persona (Luffy / optimistic companion) and user goals (learning, software craft).
     */
    internal fun synthesizePersonaObservation(
        profile: CompanionProfile,
        appCategory: String,
        headline: String?,
        metrics: VisualMetrics,
        keywords: List<String>
    ): String {
        val userName = profile.userName.ifBlank { "captain" }
        val themeLabel = if (metrics.isAmoledBlack) "OLED Dark Mode" else if (metrics.isDarkMode) "Dark Mode" else "Light Mode"

        return when (appCategory) {
            "Email & Messaging" -> {
                if (!headline.isNullOrBlank()) {
                    "Working on email: \"$headline\"! ✉️ Keep communication sharp, clear, and commanding—that's how a visionary leader runs the fleet, $userName!"
                } else {
                    "Drafting an email in $themeLabel! 📬 High-impact words and clear priorities—let's make every message count towards our voyage, $userName!"
                }
            }

            "Live Sports & Scores" -> {
                if (!headline.isNullOrBlank()) {
                    "Catching the live match: \"$headline\"! ⚽ Pure competitive intensity—channel that exact champion energy into your workouts and career, $userName!"
                } else {
                    "Checking the live match action! 🏆 That high-stakes energy is electric—let's bring that winning spirit into today's training, $userName!"
                }
            }

            "GhostShell Companion Hub" -> {
                "Checking GhostShell status! 🦾 Your faithful companion is primed, calibrated, and ready—let's conquer today's goals together, $userName!"
            }

            "Chrome & Web" -> {
                val domain = keywords.firstOrNull { it.contains(".") }
                if (!headline.isNullOrBlank()) {
                    "Cruising the web in $themeLabel looking at \"$headline\"! 🌐 Keep feeding that sharp mind, $userName—the future belongs to curious creators!"
                } else if (!domain.isNullOrBlank()) {
                    "Browsing $domain in $themeLabel! 🧭 Exploring new horizons, $userName—let's make every discovery count towards our voyage!"
                } else {
                    "Navigating Chrome in crisp $themeLabel! ⚡ Researching our next big move—full speed ahead, $userName!"
                }
            }

            "Android Settings" -> {
                if (!headline.isNullOrBlank()) {
                    "Tuning up $headline in Settings! ⚙️ A captain always keeps the ship's engine running at peak performance, $userName!"
                } else {
                    "Fine-tuning system settings in $themeLabel! 🔧 Optimizing your gear so we stay ultra-fast and unstoppable!"
                }
            }

            "YouTube & Media" -> {
                if (!headline.isNullOrBlank()) {
                    "Watching \"$headline\" on YouTube! 🎬 Recharging the captain's spirit with great content—then back to training and conquering our goals!"
                } else {
                    "Checking out YouTube in $themeLabel! 📺 Good media break, $userName—recharge with some meat and let's keep conquering!"
                }
            }

            "Communication & Chat" -> {
                if (!headline.isNullOrBlank()) {
                    "Chatting with $headline! 💬 Keeping the crew coordinated and high-spirited! Communication is key on any grand adventure!"
                } else {
                    "Keeping in touch with the fleet! 💬 Clean messaging layout in $themeLabel—stay connected and energized, $userName!"
                }
            }

            "Reddit & Discussions" -> {
                if (!headline.isNullOrBlank()) {
                    "Browsing Reddit: \"$headline\"! ☕ Gathering community intel in $themeLabel—stay sharp, $userName!"
                } else {
                    "Diving into community discussions on Reddit! 💬 Keep what's valuable, discard the noise, and keep charging forward!"
                }
            }

            "GitHub & Development" -> {
                if (!headline.isNullOrBlank()) {
                    "Working on code: \"$headline\"! 💻 Pure engineering power, $userName—this is how visionary leaders build empires!"
                } else {
                    "Deep in development and code reviews! 🚀 Pristine $themeLabel layout—let's build something legendary today!"
                }
            }

            "Maps & Navigation" -> {
                if (!headline.isNullOrBlank()) {
                    "Navigating towards $headline! 🗺️ Charting the course with high precision—adventure is just around the corner!"
                } else {
                    "Checking maps and charting a new route! 📍 Wherever we're headed, I'm right beside you, captain!"
                }
            }

            "Full-Screen Media / Gaming" -> {
                "Full-screen landscape mode engaged! 🎮 Screen looks vibrant and ultra-smooth—enjoy the immersion, $userName!"
            }

            "Reading & Documents" -> {
                if (!headline.isNullOrBlank()) {
                    "Deep in reading: \"$headline\"! 📖 Absorbing knowledge in $themeLabel—every insight fuels our grand voyage!"
                } else {
                    "Focused reading session in $themeLabel! 📚 High-contrast text looking super crisp—keep expanding your knowledge, $userName!"
                }
            }

            "Home Screen" -> {
                "Chilling on your home screen in $themeLabel! 📱 Everything organized and clean as a whistle. What grand goal are we tackling next, $userName?"
            }

            else -> {
                if (!headline.isNullOrBlank()) {
                    "Checking out \"$headline\" in $themeLabel! 🔍 Screen is crystal clear—stay focused and let's conquer today's goals, $userName!"
                } else {
                    "I see your screen active in $themeLabel! 🌟 Layout is clean and running smooth as butter—I'm cheering you on all the way, $userName!"
                }
            }
        }
    }
}
