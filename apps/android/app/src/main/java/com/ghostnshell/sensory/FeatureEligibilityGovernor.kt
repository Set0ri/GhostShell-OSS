package com.ghostnshell.sensory

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Bitmap
import android.os.BatteryManager
import android.os.PowerManager
import java.io.File
import java.io.PrintWriter
import java.io.StringWriter
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

enum class OptionalFeature(
    val id: String,
    val title: String,
    val subtitle: String,
    val estimatedOverheadMs: Float,
    val minTotalRamMb: Long,
    val blockedInEco: Boolean,
) {
    CONTINUOUS_VISION(
        id = "continuous_vision",
        title = "Continuous Screen Vision",
        subtitle = "1-5 Hz dHash64 perceptual screen diffing",
        estimatedOverheadMs = 1.85f,
        minTotalRamMb = 3072L,
        blockedInEco = true,
    ),
    CONTINUOUS_VOICE(
        id = "continuous_voice",
        title = "Continuous Voice Dictation",
        subtitle = "Hands-free SpeechRecognizer wake & transcription",
        estimatedOverheadMs = 0.95f,
        minTotalRamMb = 2048L,
        blockedInEco = true,
    ),
    LOCAL_OCR_ANALYSIS(
        id = "local_ocr_analysis",
        title = "Local Screen Heuristics",
        subtitle = "Zero-API 20x20 luminance & palette domain classifier",
        estimatedOverheadMs = 1.15f,
        minTotalRamMb = 2048L,
        blockedInEco = false,
    ),
    AUTONOMOUS_TOOLS(
        id = "autonomous_tools",
        title = "Autonomous MCP Tooling",
        subtitle = "Background task, browser & draft delegation",
        estimatedOverheadMs = 0.55f,
        minTotalRamMb = 2048L,
        blockedInEco = false,
    ),
    STREAMING_SPEECH(
        id = "streaming_speech",
        title = "Streaming Speech Typewriter",
        subtitle = "Word-by-word animated speech balloon cadence",
        estimatedOverheadMs = 0.25f,
        minTotalRamMb = 1024L,
        blockedInEco = false,
    ),
}

data class DeviceTelemetryProbe(
    val batteryPercent: Int = 85,
    val isCharging: Boolean = false,
    val isPowerSaveMode: Boolean = false,
    val totalRamMb: Long = 6144L,
    val availRamMb: Long = 2400L,
    val lowMemoryFlag: Boolean = false,
    val jvmHeapRatio: Float = 0.32f,
    val performanceMode: String = "Balanced",
    val targetFps: Int = 60,
)

data class FeatureGateStatus(
    val feature: OptionalFeature,
    val eligible: Boolean,
    val active: Boolean,
    val reason: String,
)

data class EligibilityReport(
    val probe: DeviceTelemetryProbe,
    val frameBudgetMs: Float,
    val baseEngineMs: Float,
    val activeOverheadMs: Float,
    val utilizationRatio: Float,
    val gates: List<FeatureGateStatus>,
) {
    val totalEstimatedFrameMs: Float
        get() = baseEngineMs + activeOverheadMs
}

object FeatureEligibilityGovernor {

    fun probeDevice(
        context: Context,
        performanceMode: String = "Balanced",
        targetFps: Int = 60,
    ): DeviceTelemetryProbe {
        val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
        val isPowerSave = runCatching { pm?.isPowerSaveMode ?: false }.getOrDefault(false)

        val bm = context.getSystemService(Context.BATTERY_SERVICE) as? BatteryManager
        val sticky = runCatching {
            context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        }.getOrNull()
        val level = sticky?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = sticky?.getIntExtra(BatteryManager.EXTRA_SCALE, -1) ?: -1
        val propCap = runCatching { bm?.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY) ?: -1 }.getOrDefault(-1)
        val batteryPct = when {
            level >= 0 && scale > 0 -> ((level * 100f) / scale).roundToInt().coerceIn(0, 100)
            propCap in 0..100 -> propCap
            else -> 85
        }
        val status = sticky?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
        val isCharging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
            status == BatteryManager.BATTERY_STATUS_FULL ||
            runCatching { bm?.isCharging ?: false }.getOrDefault(false)

        val am = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
        val memInfo = ActivityManager.MemoryInfo()
        val hasMem = runCatching { am?.getMemoryInfo(memInfo); am != null }.getOrDefault(false)
        val totalRamMb = if (hasMem && memInfo.totalMem > 0L) memInfo.totalMem / (1024L * 1024L) else 6144L
        val availRamMb = if (hasMem && memInfo.availMem > 0L) memInfo.availMem / (1024L * 1024L) else 2048L
        val lowMem = if (hasMem) memInfo.lowMemory else false

        val rt = Runtime.getRuntime()
        val maxHeap = rt.maxMemory().coerceAtLeast(16L * 1024L * 1024L).toFloat()
        val usedHeap = (rt.totalMemory() - rt.freeMemory()).coerceAtLeast(0L).toFloat()
        val heapRatio = (usedHeap / maxHeap).coerceIn(0f, 1f)

        return DeviceTelemetryProbe(
            batteryPercent = batteryPct,
            isCharging = isCharging,
            isPowerSaveMode = isPowerSave,
            totalRamMb = totalRamMb,
            availRamMb = availRamMb,
            lowMemoryFlag = lowMem,
            jvmHeapRatio = heapRatio,
            performanceMode = performanceMode,
            targetFps = targetFps.coerceIn(15, 240),
        )
    }

    fun evaluate(
        probe: DeviceTelemetryProbe,
        requestedFeatures: Set<OptionalFeature>,
        companionCount: Int = 2,
    ): EligibilityReport {
        val frameBudgetMs = (1000f / probe.targetFps.coerceIn(15, 240)).coerceAtLeast(4.16f)
        val baseEngineMs = (0.38f + companionCount.coerceAtLeast(1) * 0.045f).coerceAtMost(frameBudgetMs * 0.65f)
        val isEco = probe.performanceMode.equals("HighestPerformance", ignoreCase = true) ||
            probe.performanceMode.equals("Eco", ignoreCase = true)
        val criticalBattery = probe.batteryPercent < 15 && !probe.isCharging
        val severeHeap = probe.jvmHeapRatio > 0.85f || probe.lowMemoryFlag

        var activeOverhead = 0f
        val gates = OptionalFeature.entries.map { feat ->
            val reason = when {
                severeHeap && feat != OptionalFeature.STREAMING_SPEECH ->
                    "Paused: low memory / JVM heap above 85%"
                criticalBattery && feat.blockedInEco ->
                    "Paused: battery below 15% (unplugged)"
                probe.isPowerSaveMode && feat.blockedInEco ->
                    "Paused: Android Battery Saver active"
                isEco && feat.blockedInEco ->
                    "Paused: Eco performance profile selected"
                probe.totalRamMb < feat.minTotalRamMb ->
                    "Unavailable: requires ${feat.minTotalRamMb / 1024} GB device RAM"
                else -> "Eligible within ${"%.1f".format(frameBudgetMs)}ms frame budget"
            }
            val eligible = reason.startsWith("Eligible")
            val active = eligible && requestedFeatures.contains(feat)
            if (active) activeOverhead += feat.estimatedOverheadMs
            FeatureGateStatus(feature = feat, eligible = eligible, active = active, reason = reason)
        }
        val util = ((baseEngineMs + activeOverhead) / frameBudgetMs).coerceIn(0f, 1.5f)
        return EligibilityReport(
            probe = probe,
            frameBudgetMs = frameBudgetMs,
            baseEngineMs = baseEngineMs,
            activeOverheadMs = activeOverhead,
            utilizationRatio = util,
            gates = gates,
        )
    }
}

data class ScreenHeuristicSummary(
    val domain: String,
    val avgLuminance: Int,
    val avgSaturation: Int,
    val warmBias: Int,
    val commentary: String,
)

object LocalScreenHeuristicAnalyzer {

    fun analyzeBitmap(bmp: Bitmap): ScreenHeuristicSummary {
        val gridW = 20
        val gridH = 20
        val scaled = Bitmap.createScaledBitmap(bmp, gridW, gridH, true)
        val pixels = IntArray(gridW * gridH)
        scaled.getPixels(pixels, 0, gridW, 0, 0, gridW, gridH)
        if (scaled !== bmp) scaled.recycle()
        return analyzeArgbGrid(pixels, gridW, gridH)
    }

    fun analyzeArgbGrid(argb: IntArray, width: Int, height: Int): ScreenHeuristicSummary {
        if (argb.isEmpty() || width <= 0 || height <= 0) {
            return ScreenHeuristicSummary("Idle Screen", 0, 0, 0, "Quiet dark canvas detected.")
        }
        var lumSum = 0L
        var satSum = 0L
        var warmSum = 0L
        for (px in argb) {
            val r = (px shr 16) and 0xFF
            val g = (px shr 8) and 0xFF
            val b = px and 0xFF
            val lum = (r * 299 + g * 587 + b * 114) / 1000
            val maxC = max(r, max(g, b))
            val minC = min(r, min(g, b))
            val sat = if (maxC == 0) 0 else ((maxC - minC) * 255) / maxC
            lumSum += lum
            satSum += sat
            warmSum += (r - b)
        }
        val n = argb.size
        val avgLum = (lumSum / n).toInt().coerceIn(0, 255)
        val avgSat = (satSum / n).toInt().coerceIn(0, 255)
        val warmBias = (warmSum / n).toInt().coerceIn(-255, 255)

        val (domain, note) = when {
            avgLum < 68 && avgSat < 95 ->
                "Dark Coding / Terminal" to "Focused dark-theme workspace detected—keeping distractions minimal while you build."
            avgLum > 185 && avgSat < 55 ->
                "Document / Reading" to "Bright reading or documentation layout detected—ready to summarize or take notes."
            avgSat >= 110 ->
                "Vibrant Media / Creative" to "Rich high-saturation visuals on screen—enjoying the colors right beside you!"
            else ->
                "Balanced App Workspace" to "Active mobile workspace in view (${avgLum} lum / ${avgSat} sat)."
        }
        return ScreenHeuristicSummary(
            domain = domain,
            avgLuminance = avgLum,
            avgSaturation = avgSat,
            warmBias = warmBias,
            commentary = note,
        )
    }
}

object CrashDiagnosticStore {
    private const val FILE_NAME = "ghost_crash_diagnostic.txt"
    @Volatile
    private var installed = false

    fun install(context: Context) {
        if (installed) return
        installed = true
        val appCtx = context.applicationContext ?: context
        val prev = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
            runCatching {
                val sw = StringWriter()
                throwable.printStackTrace(PrintWriter(sw))
                recordDiagnostic(
                    appCtx,
                    "Uncaught Exception on thread '${thread.name}'",
                    sw.toString().take(8192),
                )
            }
            prev?.uncaughtException(thread, throwable)
        }
    }

    fun recordDiagnostic(context: Context, title: String, detail: String) {
        runCatching {
            val f = File(context.filesDir, FILE_NAME)
            val ts = System.currentTimeMillis()
            val payload = "=== GhostNShell Diagnostic ($ts) ===\n$title\n\n$detail\n"
            f.writeText(payload, Charsets.UTF_8)
        }
    }

    fun readPendingReport(context: Context): String? = runCatching {
        val f = File(context.filesDir, FILE_NAME)
        if (f.isFile) f.readText(Charsets.UTF_8).takeIf { it.isNotBlank() } else null
    }.getOrNull()

    fun clearReport(context: Context) {
        runCatching { File(context.filesDir, FILE_NAME).delete() }
    }
}
