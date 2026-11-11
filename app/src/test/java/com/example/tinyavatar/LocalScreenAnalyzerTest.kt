package com.example.tinyavatar

import android.graphics.Bitmap
import android.graphics.Color
import com.example.data.CompanionProfile
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class LocalScreenAnalyzerTest {

    @Test
    fun testDarkModeVisualMetrics() {
        // Create a solid black 100x200 bitmap
        val bitmap = Bitmap.createBitmap(100, 200, Bitmap.Config.ARGB_8888)
        bitmap.eraseColor(Color.BLACK)

        val metrics = LocalScreenAnalyzer.calculateVisualMetrics(bitmap)
        assertTrue("Portrait should be true", metrics.isPortrait)
        assertTrue("Luminance should indicate dark mode", metrics.isDarkMode)
        assertTrue("Black pixels should indicate AMOLED black", metrics.isAmoledBlack)
        assertTrue("Mean luminance should be near 0", metrics.meanLuminance < 0.1f)
    }

    @Test
    fun testLightModeVisualMetrics() {
        // Create a solid white 200x100 bitmap (landscape)
        val bitmap = Bitmap.createBitmap(200, 100, Bitmap.Config.ARGB_8888)
        bitmap.eraseColor(Color.WHITE)

        val metrics = LocalScreenAnalyzer.calculateVisualMetrics(bitmap)
        assertFalse("Portrait should be false in landscape", metrics.isPortrait)
        assertFalse("Luminance should not be dark mode", metrics.isDarkMode)
        assertFalse("White screen is not AMOLED black", metrics.isAmoledBlack)
        assertTrue("Mean luminance should be high", metrics.meanLuminance > 0.8f)
    }

    @Test
    fun testAnalyzeGeneratesSpecificGoalOrientedObservation() = runBlocking {
        val bitmap = Bitmap.createBitmap(108, 240, Bitmap.Config.ARGB_8888)
        bitmap.eraseColor(Color.DKGRAY)

        val profile = CompanionProfile(
            name = "Toko",
            userName = "Alex",
            userPriorities = "cloud architect, marathon training"
        )

        val insight = LocalScreenAnalyzer.analyze(null, bitmap, profile)

        assertNotNull("Insight should not be null", insight)
        assertTrue("Summary should contain user name or goal context", insight.summary.contains("Alex") || insight.summary.contains("goals"))
        assertTrue("Summary should not be empty", insight.summary.length > 20)
        assertTrue("Should detect dark mode", insight.isDarkMode)
    }

    @Test
    fun testClassifyEmailScreen() {
        val lines = listOf("Re: Alex <> Taylor", "Compose email", "Help me write", "Send")
        val fullText = lines.joinToString(" ")
        val metrics = VisualMetrics(
            isPortrait = true,
            meanLuminance = 0.1f,
            isDarkMode = true,
            isAmoledBlack = true,
            averageTopColor = Color.BLACK
        )

        val (category, headline, keywords) = LocalScreenAnalyzer.classifyScreenContent(lines, fullText, metrics)
        assertEquals("Email & Messaging", category)
        assertEquals("Re: Alex <> Taylor", headline)
        assertTrue(keywords.contains("Email"))
    }

    @Test
    fun testClassifySportsScreen() {
        val lines = listOf("UEFA Champions League", "NAP 0 - 0 ARS", "49'")
        val fullText = lines.joinToString(" ")
        val metrics = VisualMetrics(
            isPortrait = true,
            meanLuminance = 0.5f,
            isDarkMode = false,
            isAmoledBlack = false,
            averageTopColor = Color.DKGRAY
        )

        val (category, headline, keywords) = LocalScreenAnalyzer.classifyScreenContent(lines, fullText, metrics)
        assertEquals("Live Sports & Scores", category)
        assertEquals("UEFA Champions League", headline)
        assertTrue(keywords.contains("Sports"))
    }

    @Test
    fun testSynthesizePersonaObservationEmail() {
        val profile = CompanionProfile(
            name = "Luffy",
            userName = "Alex",
            userPriorities = "cloud architect, marathon training"
        )
        val metrics = VisualMetrics(
            isPortrait = true,
            meanLuminance = 0.05f,
            isDarkMode = true,
            isAmoledBlack = true,
            averageTopColor = Color.BLACK
        )

        val observation = LocalScreenAnalyzer.synthesizePersonaObservation(
            profile = profile,
            appCategory = "Email & Messaging",
            headline = "Re: Partnership sync",
            metrics = metrics,
            keywords = listOf("Email")
        )

        assertTrue(observation.contains("Alex"))
        assertTrue(observation.contains("Re: Partnership sync"))
        assertTrue(observation.contains("fleet") || observation.contains("visionary"))
    }
}
