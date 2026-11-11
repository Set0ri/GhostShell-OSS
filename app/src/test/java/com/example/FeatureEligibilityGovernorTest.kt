package com.example

import com.example.tinyavatar.*
import org.junit.Assert.*
import org.junit.Test

class FeatureEligibilityGovernorTest {

    @Test
    fun testEcoModeGating() {
        val mode = PerformanceMode.ECO

        val streamEval = FeatureEligibilityGovernor.evaluate(OptionalFeature.STREAMING_SPEECH, mode)
        assertFalse("Streaming speech must be gated in Eco mode", streamEval.isEligible)
        assertTrue("Reason should indicate recomposition throttling", streamEval.reason.contains("recomposition", ignoreCase = true))
        assertTrue("Fallback must specify batch text delivery", streamEval.fallbackBehavior.contains("batch", ignoreCase = true))

        val visionEval = FeatureEligibilityGovernor.evaluate(OptionalFeature.LIVE_VISION_STREAM, mode)
        assertFalse("Live vision streaming must be gated in Eco mode", visionEval.isEligible)
        assertTrue("Fallback must specify one-shot snapshot", visionEval.fallbackBehavior.contains("snapshot", ignoreCase = true))

        val toolsEval = FeatureEligibilityGovernor.evaluate(OptionalFeature.AUTONOMOUS_TOOLS, mode)
        assertFalse("Autonomous tool calling must be gated in Eco mode", toolsEval.isEligible)
        assertTrue("Fallback must specify direct dialogue", toolsEval.fallbackBehavior.contains("dialogue", ignoreCase = true))

        val volumetricEval = FeatureEligibilityGovernor.evaluate(OptionalFeature.VOLUMETRIC_HD2D_BG, mode)
        assertFalse("Volumetric shaders must be gated in Eco mode", volumetricEval.isEligible)

        val devHudEval = FeatureEligibilityGovernor.evaluate(OptionalFeature.DEV_TELEMETRY_HUD, mode)
        assertTrue("Telemetry HUD remains available in Eco mode with throttled frequency", devHudEval.isEligible)
        assertTrue("HUD badge must indicate throttled state", devHudEval.statusBadge.contains("Throttled", ignoreCase = true))
    }

    @Test
    fun testBatterySaverGatingOverridesPerformanceMode() {
        // Even in Turbo or Ultra mode, if device battery saver is active, features must throttle
        val turboMode = PerformanceMode.TURBO
        val eval = FeatureEligibilityGovernor.evaluate(
            OptionalFeature.LIVE_VISION_STREAM,
            turboMode,
            isBatterySaverActive = true
        )
        assertFalse("Battery saver must override high-FPS mode and gate live vision", eval.isEligible)
    }

    @Test
    fun testBalancedModeEligibility() {
        val mode = PerformanceMode.BALANCED

        val streamEval = FeatureEligibilityGovernor.evaluate(OptionalFeature.STREAMING_SPEECH, mode)
        assertTrue("Streaming speech must be eligible in Balanced mode", streamEval.isEligible)

        val toolsEval = FeatureEligibilityGovernor.evaluate(OptionalFeature.AUTONOMOUS_TOOLS, mode)
        assertTrue("Tool calling must be eligible in Balanced mode", toolsEval.isEligible)

        val hudEval = FeatureEligibilityGovernor.evaluate(OptionalFeature.DEV_TELEMETRY_HUD, mode)
        assertTrue("Dev HUD must be eligible in Balanced mode", hudEval.isEligible)

        val bgEval = FeatureEligibilityGovernor.evaluate(OptionalFeature.VOLUMETRIC_HD2D_BG, mode)
        assertTrue("Volumetric BG must be eligible in Balanced mode", bgEval.isEligible)
    }

    @Test
    fun testTurboAndUltraModeEligibility() {
        listOf(PerformanceMode.TURBO, PerformanceMode.ULTRA).forEach { mode ->
            OptionalFeature.entries.forEach { feature ->
                val eval = FeatureEligibilityGovernor.evaluate(feature, mode)
                assertTrue("Feature $feature must be eligible in ${mode.displayName} mode", eval.isEligible)
            }
        }
    }

    @Test
    fun testCumulativeBudgetPreservesEcoHeadroom() {
        val activeFeatures = setOf(
            OptionalFeature.STREAMING_SPEECH,
            OptionalFeature.AUTONOMOUS_TOOLS,
            OptionalFeature.LIVE_VISION_STREAM,
            OptionalFeature.DEV_TELEMETRY_HUD
        )

        // In Ultra mode, all features contribute to overhead
        val ultraBudget = FeatureEligibilityGovernor.calculateCumulativeBudget(activeFeatures, PerformanceMode.ULTRA)
        assertTrue("Ultra budget overhead must include all features", ultraBudget.totalCpuPercent > 5.0f)
        assertTrue("Ultra budget frame overhead must be calculated", ultraBudget.totalFrameOverheadMs > 2.0f)

        // In Eco mode, gated features are excluded from active compute overhead
        val ecoBudget = FeatureEligibilityGovernor.calculateCumulativeBudget(activeFeatures, PerformanceMode.ECO)
        assertTrue(
            "Eco budget must exclude gated features (CPU should be <= 1.0% with only throttled HUD)",
            ecoBudget.totalCpuPercent <= 1.0f
        )
        assertTrue(
            "Eco budget frame overhead must be drastically lower than Ultra budget",
            ecoBudget.totalFrameOverheadMs < ultraBudget.totalFrameOverheadMs
        )
        assertFalse("Eco budget must not be over budget", ecoBudget.isOverBudget)
    }

    @Test
    fun testPerformanceModeFromFpsMapping() {
        assertEquals(PerformanceMode.ECO, PerformanceMode.fromFps(24))
        assertEquals(PerformanceMode.ECO, PerformanceMode.fromFps(30))
        assertEquals(PerformanceMode.BALANCED, PerformanceMode.fromFps(60))
        assertEquals(PerformanceMode.TURBO, PerformanceMode.fromFps(90))
        assertEquals(PerformanceMode.ULTRA, PerformanceMode.fromFps(120))
    }

    @Test
    fun testToolExecutionLatencyAndGating() {
        val brain = com.example.network.GeminiBrain()

        // 1. In Eco Mode, tool call must be gated immediately
        val gatedRes = brain.executeAutonomousTool("change_pose", "Jumping", PerformanceMode.ECO)
        assertFalse("Tool execution must be gated in Eco mode", gatedRes.isSuccess)
        assertTrue("Telemetry notice must indicate gating", gatedRes.telemetryNotice.contains("Gated", ignoreCase = true))
        assertTrue("Latency should be measured (non-negative)", gatedRes.latencyMs >= 0)

        // 2. In Balanced Mode, tool call should succeed
        val balancedRes = brain.executeAutonomousTool("say_dialogue", "Ahoy Captain!", PerformanceMode.BALANCED)
        assertTrue("say_dialogue tool must succeed in Balanced mode", balancedRes.isSuccess)
        assertTrue("Telemetry notice must mention dialogue", balancedRes.telemetryNotice.contains("Posted dialogue"))
        assertTrue("Latency must be recorded", balancedRes.latencyMs >= 0)

        // 3. Recenter tool in Balanced Mode
        val recenterRes = brain.executeAutonomousTool("recenter", "center", PerformanceMode.BALANCED)
        assertTrue("recenter tool must succeed in Balanced mode", recenterRes.isSuccess)
        assertTrue("Notice should indicate recentering", recenterRes.telemetryNotice.contains("recentered", ignoreCase = true))

        // 4. Structured param pose tool
        val structuredRes = brain.executeAutonomousTool("change_pose", "action=SitAndDangleLegs&msg=Taking a breather", PerformanceMode.BALANCED)
        assertTrue("Structured tool param must succeed", structuredRes.isSuccess)
        assertTrue("Notice should include parsed pose and extra message", structuredRes.telemetryNotice.contains("SitAndDangleLegs") && structuredRes.telemetryNotice.contains("Taking a breather"))

        // 5. Unknown tool handling
        val unknownRes = brain.executeAutonomousTool("non_existent_tool", "xyz", PerformanceMode.BALANCED)
        assertFalse("Unknown tool must fail cleanly", unknownRes.isSuccess)
        assertTrue("Notice must indicate unknown tool", unknownRes.telemetryNotice.contains("Unknown tool"))
    }
}
