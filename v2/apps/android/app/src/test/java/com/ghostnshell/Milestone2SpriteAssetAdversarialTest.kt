package com.ghostnshell

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.ghostnshell.overlay.SpriteAssetRenderer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.lang.reflect.Method

/**
 * Empirical Adversarial Test Harness for Milestone M2:
 * 1. SpriteAssetRenderer.kt candidateDirs bidirectional reciprocal resolution
 * 2. 24fps high-res directory discovery and anti-fallback invariants (Rei Ayanami != Aria)
 * 3. Case-insensitivity, whitespace trimming, and _shimeji suffix stripping
 * 4. Segmented 3x8 24fps frame stepping math
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class Milestone2SpriteAssetAdversarialTest {

    private lateinit var context: Context
    private lateinit var renderer: SpriteAssetRenderer
    private lateinit var candidateDirsMethod: Method

    @Before
    fun setUp() {
        context = ApplicationProvider.getApplicationContext<Context>()
        renderer = SpriteAssetRenderer(context)
        candidateDirsMethod = SpriteAssetRenderer::class.java.getDeclaredMethod("candidateDirs", String::class.java).apply {
            isAccessible = true
        }
    }

    @Suppress("UNCHECKED_CAST")
    private fun invokeCandidateDirs(query: String): List<String> {
        return candidateDirsMethod.invoke(renderer, query) as List<String>
    }

    @Test
    fun testCandidateDirsMandatoryQueriesResolveNonEmptyAndHighRes() {
        val mandatoryQueries = listOf(
            "luffy", "luffy_24fps", "luffy_gear5_24fps",
            "draco", "draco_24fps",
            "antigravity", "antigravity_ta_24fps",
            "rei", "rei_ayanami", "rei_ayanami_24fps",
            "toko", "aria",
            "zero_two", "zerotwo"
        )

        for (q in mandatoryQueries) {
            val candidates = invokeCandidateDirs(q)
            assertNotNull("Candidate list for query '$q' must not be null", candidates)
            assertTrue("Candidate list for query '$q' must be non-empty", candidates.isNotEmpty())
            for (dir in candidates) {
                assertTrue("Candidate dir '$dir' for '$q' must not be blank", dir.isNotBlank())
            }
        }
    }

    @Test
    fun testReiAyanamiReciprocalResolutionDoesNotFallBackToAria() {
        // Critical empirical invariant: characters/rei_ayanami does NOT exist on disk in assets;
        // only characters/rei_ayanami_24fps exists.
        // Therefore, "rei_ayanami" MUST put "rei_ayanami_24fps" at the head of candidateDirs
        // and must NOT place "aria" ahead of it.
        val reiVariants = listOf("rei", "rei_ayanami", "rei_ayanami_24fps", "REI_AYANAMI", "rei_ayanami_shimeji")

        for (variant in reiVariants) {
            val candidates = invokeCandidateDirs(variant)
            assertTrue("Candidates for '$variant' must be non-empty", candidates.isNotEmpty())

            // Primary candidate must be the 24fps high-res directory
            assertEquals(
                "Primary candidate for '$variant' must be 'rei_ayanami_24fps'",
                "rei_ayanami_24fps",
                candidates[0]
            )

            val reiIndex = candidates.indexOf("rei_ayanami_24fps")
            val ariaIndex = candidates.indexOf("aria")

            assertTrue("rei_ayanami_24fps must be in candidates for '$variant'", reiIndex >= 0)
            if (ariaIndex >= 0) {
                assertTrue(
                    "rei_ayanami_24fps (idx $reiIndex) must precede fallback aria (idx $ariaIndex) for '$variant'",
                    reiIndex < ariaIndex
                )
            }
        }
    }

    @Test
    fun testLuffyDracoAndAntigravityBidirectionalReciprocalLookups() {
        // Luffy queries: base queries must uncover 24fps and gear5
        val luffyCandidates = invokeCandidateDirs("luffy")
        assertTrue("luffy must include luffy_24fps", luffyCandidates.contains("luffy_24fps"))
        assertTrue("luffy must include luffy_gear5_24fps", luffyCandidates.contains("luffy_gear5_24fps"))
        assertTrue("luffy must include luffy", luffyCandidates.contains("luffy"))

        val luffy24Candidates = invokeCandidateDirs("luffy_24fps")
        assertTrue("luffy_24fps must include luffy_24fps", luffy24Candidates.contains("luffy_24fps"))
        assertTrue("luffy_24fps must include luffy_gear5_24fps", luffy24Candidates.contains("luffy_gear5_24fps"))

        // Draco queries: base queries must uncover draco_24fps
        val dracoCandidates = invokeCandidateDirs("draco")
        assertTrue("draco must include draco_24fps", dracoCandidates.contains("draco_24fps"))
        assertTrue("draco must include draco", dracoCandidates.contains("draco"))

        val draco24Candidates = invokeCandidateDirs("draco_24fps")
        assertTrue("draco_24fps must include draco_24fps", draco24Candidates.contains("draco_24fps"))
        assertTrue("draco_24fps must include draco", draco24Candidates.contains("draco"))

        // Draco aliases: draco_female, slytherin_heiress
        val dracoFemaleCandidates = invokeCandidateDirs("draco_female")
        assertTrue("draco_female must map to draco_24fps", dracoFemaleCandidates.contains("draco_24fps"))
        val heiressCandidates = invokeCandidateDirs("slytherin_heiress")
        assertTrue("slytherin_heiress must map to draco_24fps", heiressCandidates.contains("draco_24fps"))

        // Antigravity queries: base queries must uncover antigravity_ta_24fps and antigravity_witch_24fps
        val agCandidates = invokeCandidateDirs("antigravity")
        assertTrue("antigravity must include antigravity_ta_24fps", agCandidates.contains("antigravity_ta_24fps"))
        assertTrue("antigravity must include antigravity_witch_24fps", agCandidates.contains("antigravity_witch_24fps"))
        assertTrue("antigravity must include antigravity", agCandidates.contains("antigravity"))

        // Antigravity aliases: ta, antigravity_ta
        val taCandidates = invokeCandidateDirs("ta")
        assertTrue("ta must include antigravity_ta_24fps", taCandidates.contains("antigravity_ta_24fps"))
    }

    @Test
    fun testAliasesAndNormalizationRobustness() {
        // Toko -> aria
        val tokoCandidates = invokeCandidateDirs("toko")
        assertEquals("Primary candidate for 'toko' must be 'aria'", "aria", tokoCandidates[0])

        val ariaCandidates = invokeCandidateDirs("aria")
        assertEquals("Primary candidate for 'aria' must be 'aria'", "aria", ariaCandidates[0])

        // Zero two -> zerotwo
        val zeroTwoCandidates = invokeCandidateDirs("zero_two")
        assertEquals("Primary candidate for 'zero_two' must be 'zerotwo'", "zerotwo", zeroTwoCandidates[0])

        val zerotwoCandidates = invokeCandidateDirs("zerotwo")
        assertEquals("Primary candidate for 'zerotwo' must be 'zerotwo'", "zerotwo", zerotwoCandidates[0])

        // Whitespace, casing, and _shimeji suffix stress testing
        val messyZeroTwo = invokeCandidateDirs("  ZERO_TWO_SHIMEJI  ")
        assertEquals("Messy zero two must resolve to 'zerotwo'", "zerotwo", messyZeroTwo[0])

        val messyLuffy = invokeCandidateDirs("   LUFFY_24FPS_shimeji  ")
        assertTrue("Messy luffy must contain luffy_24fps", messyLuffy.contains("luffy_24fps"))

        // Unknown character fallback: must append _24fps and default fallback
        val unknownCandidates = invokeCandidateDirs("cyber_sorcerer")
        assertTrue("Unknown shell must include its own name", unknownCandidates.contains("cyber_sorcerer"))
        assertTrue("Unknown shell must include candidate 24fps", unknownCandidates.contains("cyber_sorcerer_24fps"))
        assertTrue("Unknown shell must include final aria fallback", unknownCandidates.contains("aria"))

        // Unknown 24fps character: must strip _24fps
        val unknown24Candidates = invokeCandidateDirs("quantum_ghost_24fps")
        assertTrue("Unknown 24fps shell must include its own name", unknown24Candidates.contains("quantum_ghost_24fps"))
        assertTrue("Unknown 24fps shell must include stripped base name", unknown24Candidates.contains("quantum_ghost"))
    }

    @Test
    fun testSegmented24fpsSteppingMath() {
        // 3 parts x 8 frames = 24 frames total per second
        // Part 1: frames 0..7
        // Part 2: frames 8..15
        // Part 3: frames 16..23

        // At t = 0ms -> frame 0 -> Part 1, subFrame 0
        val f0 = SpriteAssetRenderer.resolveSegmented24fpsFrame(0L, totalParts = 3, framesPerPart = 8)
        assertEquals(1, f0.first)
        assertEquals(0, f0.second)

        // At t = 42ms (~1 frame at 24fps = 41.67ms) -> frame 1 -> Part 1, subFrame 1
        val f1 = SpriteAssetRenderer.resolveSegmented24fpsFrame(42L, totalParts = 3, framesPerPart = 8)
        assertEquals(1, f1.first)
        assertEquals(1, f1.second)

        // At t = 334ms (~8 frames) -> frame 8 -> Part 2, subFrame 0
        val f8 = SpriteAssetRenderer.resolveSegmented24fpsFrame(334L, totalParts = 3, framesPerPart = 8)
        assertEquals(2, f8.first)
        assertEquals(0, f8.second)

        // At t = 667ms (~16 frames) -> frame 16 -> Part 3, subFrame 0
        val f16 = SpriteAssetRenderer.resolveSegmented24fpsFrame(667L, totalParts = 3, framesPerPart = 8)
        assertEquals(3, f16.first)
        assertEquals(0, f16.second)

        // At t = 959ms (~23 frames) -> frame 23 -> Part 3, subFrame 7
        val f23 = SpriteAssetRenderer.resolveSegmented24fpsFrame(959L, totalParts = 3, framesPerPart = 8)
        assertEquals(3, f23.first)
        assertEquals(7, f23.second)

        // At t = 1000ms (~24 frames) -> loops back to frame 0 -> Part 1, subFrame 0
        val f24 = SpriteAssetRenderer.resolveSegmented24fpsFrame(1000L, totalParts = 3, framesPerPart = 8)
        assertEquals(1, f24.first)
        assertEquals(0, f24.second)

        // Adversarial inputs: negative timestamps or 0 parts
        val fNeg = SpriteAssetRenderer.resolveSegmented24fpsFrame(-500L, totalParts = 3, framesPerPart = 8)
        assertEquals(1, fNeg.first)
        assertEquals(0, fNeg.second)

        val fZeroParts = SpriteAssetRenderer.resolveSegmented24fpsFrame(100L, totalParts = 0, framesPerPart = 0)
        assertTrue(fZeroParts.first >= 1)
        assertTrue(fZeroParts.second >= 0)
    }
}
