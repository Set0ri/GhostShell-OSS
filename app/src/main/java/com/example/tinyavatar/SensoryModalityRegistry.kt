package com.example.tinyavatar

import java.util.concurrent.atomic.AtomicInteger
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Extensible Sensory Modality Registry & Built-in Providers (GhostShell 1.0).
 *
 * Built-in Forms of Screen / Sensory Input:
 *  1. `attachment`: Explicit user-attached image, file, snippet, or exported clip
 *  2. `screenshot`: Discrete single-frame snapshot (on-demand or smart event-driven)
 *  3. `video`:      Dual-mode! Ephemeral 4s in-RAM rolling keyframe ring buffer +
 *                   explicit [SensoryModalityRegistry.exportVideoClipForChat] clip attachment
 *  4. `liveshare`:  Continuous delta-gated real-time co-viewing stream
 */
class SensoryModalityException(
    val code: String,
    val modalityId: String? = null,
    override val message: String
) : RuntimeException(message)

data class SensoryCaptureOptions(
    val userInitiated: Boolean = false,
    val activeWindowTitle: String? = null,
    val payloadBase64: String? = null,
    val textSnippet: String? = null,
    val fileName: String? = null,
    val forceEmit: Boolean = false
)

data class SensoryPercept(
    val modalityId: String,
    val kind: String,
    val summary: String,
    val salience: Double = 0.5,
    val saliencyRatio: Double = 0.0,
    val payloadBase64: String? = null,
    val textSnippet: String? = null,
    val skippedStatic: Boolean = false,
    val frameCount: Int = 1,
    val durationMs: Long = 0L,
    val capturedAtMs: Long = System.currentTimeMillis()
)

data class VideoKeyframeEntry(
    val timestampMs: Long,
    val payloadBase64: String,
    val digest: IntArray,
    val delta: Double
)

data class ExportedVideoClipAttachment(
    val modalityId: String = "attachment",
    val sourceModality: String = "video",
    val kind: String = "video_clip_attachment",
    val clipId: String,
    val fileName: String,
    val frameCount: Int,
    val durationMs: Long,
    val motionIntensity: Double,
    val previewBase64: String,
    val frames: List<VideoKeyframeEntry>,
    val capturedAtMs: Long
)

data class ModalityStatusCard(
    val id: String,
    val displayName: String,
    val iconName: String,
    val shortHint: String,
    val enabled: Boolean,
    val priority: Int,
    val qualityLevel: QualityLevel,
    val permission: SensoryPermissionState,
    val estFrameMs: Float,
    val estCpuPct: Float
)

interface SensoryModalityProvider {
    val id: String
    val displayName: String
    val iconName: String
    val shortHint: String
    val defaultPriority: Int
    val defaultEnabled: Boolean
    val defaultPermission: SensoryPermissionState
    val estFrameMs: Float
    val estCpuPct: Float
    var qualityLevel: QualityLevel

    fun capture(options: SensoryCaptureOptions = SensoryCaptureOptions()): SensoryPercept
    fun applyQuality(level: QualityLevel) {
        qualityLevel = level
    }
    fun purgeBuffers() {}
}

internal object PerceptualDigestUtil {
    fun computeDigest(payload: String?): IntArray {
        if (payload.isNullOrEmpty() || payload.length < 16) {
            return intArrayOf(payload?.length ?: 0, 0, 0, 0, 0)
        }
        val len = payload.length
        val sectorSize = max(1, len / 5)
        val stride = max(1, sectorSize / 48)
        val sectors = IntArray(5)
        for (s in 0 until 5) {
            val start = s * sectorSize
            val end = min(len, start + sectorSize)
            var hash = -2128831035
            var i = start
            while (i < end) {
                hash = hash xor payload[i].code
                hash *= 16777619
                i += stride
            }
            sectors[s] = hash
        }
        return sectors
    }

    fun computeChangeRatio(prev: IntArray?, next: IntArray): Double {
        if (prev == null || prev.size != next.size) return 1.0
        var changed = 0
        for (i in next.indices) {
            if (prev[i] != next[i]) changed++
        }
        return ((changed.toDouble() / next.size) * 100.0).roundToInt() / 100.0
    }
}

class AttachmentModalityProvider(
    private val maxPayloadChars: Int = 10 * 1024 * 1024
) : SensoryModalityProvider {
    override val id = "attachment"
    override val displayName = "Attachment"
    override val iconName = "attach"
    override val shortHint = "Explicit user photos, files, snippets & exported 4s clips"
    override val defaultPriority = 92
    override val defaultEnabled = true
    override val defaultPermission = SensoryPermissionState.IMPLICIT_USER_INTENT
    override val estFrameMs = 0.1f
    override val estCpuPct = 0.1f
    override var qualityLevel: QualityLevel = QualityLevel.FULL

    @Volatile
    var lastAttachment: SensoryPercept? = null
        private set

    override fun capture(options: SensoryCaptureOptions): SensoryPercept {
        val b64 = options.payloadBase64
        val text = options.textSnippet
        if (b64.isNullOrBlank() && text.isNullOrBlank()) {
            throw SensoryModalityException("EMPTY_ATTACHMENT", id, "Attachment requires image payload or text content")
        }
        if (b64 != null && b64.length > maxPayloadChars) {
            throw SensoryModalityException("ATTACHMENT_TOO_LARGE", id, "Selected attachment exceeds safe memory limit")
        }
        val name = options.fileName ?: if (b64 != null) "visual_attachment.jpg" else "snippet.txt"
        return SensoryPercept(
            modalityId = id,
            kind = if (b64 != null) "image" else "text",
            summary = "User attached $name",
            salience = 0.90,
            saliencyRatio = 1.0,
            payloadBase64 = b64,
            textSnippet = text?.take(32_000)
        ).also { lastAttachment = it }
    }

    override fun purgeBuffers() {
        lastAttachment = null
    }
}

class ScreenshotModalityProvider(
    private val captureScreenFn: ((maxEdge: Int, modalityId: String) -> String?)? = null
) : SensoryModalityProvider {
    override val id = "screenshot"
    override val displayName = "Screenshot"
    override val iconName = "vision"
    override val shortHint = "Discrete single-frame snapshot with 5-sector perceptual diffing"
    override val defaultPriority = 72
    override val defaultEnabled = true
    override val defaultPermission = SensoryPermissionState.IMPLICIT_USER_INTENT
    override val estFrameMs = 0.4f
    override val estCpuPct = 0.35f
    override var qualityLevel: QualityLevel = QualityLevel.FULL

    private var lastDigest: IntArray? = null

    override fun capture(options: SensoryCaptureOptions): SensoryPercept {
        if (qualityLevel == QualityLevel.SHED && !options.userInitiated) {
            throw SensoryModalityException("BUDGET_SHED", id, "Screenshot modality temporarily shed by Governor")
        }
        val maxEdge = when (qualityLevel) {
            QualityLevel.FULL -> 1024
            QualityLevel.REDUCED -> 640
            else -> 384
        }
        val raw = options.payloadBase64 ?: captureScreenFn?.invoke(maxEdge, id)
        val digest = PerceptualDigestUtil.computeDigest(raw)
        val delta = if (raw != null) PerceptualDigestUtil.computeChangeRatio(lastDigest, digest) else 0.0
        lastDigest = digest

        return SensoryPercept(
            modalityId = id,
            kind = "screenshot",
            summary = if (raw != null) "Screen snapshot (${maxEdge}px, delta ${(delta * 100).roundToInt()}%)" else "Local perceptual screen check",
            salience = max(0.30, delta),
            saliencyRatio = delta,
            payloadBase64 = if (qualityLevel == QualityLevel.MINIMAL && !options.userInitiated) null else raw
        )
    }

    override fun purgeBuffers() {
        lastDigest = null
    }
}

class VideoClipModalityProvider(
    val windowDurationMs: Long = 4000L,
    val maxFrames: Int = 12,
    private val captureScreenFn: ((maxEdge: Int, modalityId: String) -> String?)? = null
) : SensoryModalityProvider {
    override val id = "video"
    override val displayName = "Video Clip (4s RAM)"
    override val iconName = "fps"
    override val shortHint = "Dual-mode 4s @ 3fps ephemeral RAM buffer + Chat clip export (zero disk writes)"
    override val defaultPriority = 38
    override val defaultEnabled = false
    override val defaultPermission = SensoryPermissionState.UNASKED
    override val estFrameMs = 1.6f
    override val estCpuPct = 1.4f
    override var qualityLevel: QualityLevel = QualityLevel.FULL

    private val lock = Any()
    private val frames = ArrayDeque<VideoKeyframeEntry>()

    val bufferedFrameCount: Int
        get() = synchronized(lock) { frames.size }

    fun sampleKeyframe(options: SensoryCaptureOptions = SensoryCaptureOptions()): VideoKeyframeEntry? {
        if (qualityLevel == QualityLevel.SHED) {
            throw SensoryModalityException("BUDGET_SHED", id, "Video modality shed by Resource Governor")
        }
        val maxEdge = if (qualityLevel == QualityLevel.FULL) 512 else 384
        val raw = options.payloadBase64 ?: captureScreenFn?.invoke(maxEdge, id) ?: return null
        val digest = PerceptualDigestUtil.computeDigest(raw)
        val now = System.currentTimeMillis()

        return synchronized(lock) {
            val prev = frames.lastOrNull()
            val delta = if (prev != null) PerceptualDigestUtil.computeChangeRatio(prev.digest, digest) else 1.0
            val entry = VideoKeyframeEntry(now, raw, digest, delta)
            frames.addLast(entry)
            val cutoff = now - windowDurationMs
            val cap = if (qualityLevel == QualityLevel.FULL) maxFrames else max(4, maxFrames / 2)
            while (frames.size > cap || (frames.size > 1 && frames.first().timestampMs < cutoff)) {
                frames.removeFirst()
            }
            entry
        }
    }

    override fun capture(options: SensoryCaptureOptions): SensoryPercept {
        sampleKeyframe(options)
        return synchronized(lock) {
            if (frames.isEmpty()) {
                return@synchronized SensoryPercept(
                    modalityId = id,
                    kind = "video_clip",
                    summary = "Video buffer warming up (0 frames)",
                    salience = 0.20,
                    saliencyRatio = 0.0,
                    frameCount = 0
                )
            }
            val motion = ((frames.sumOf { it.delta } / frames.size) * 100.0).roundToInt() / 100.0
            val latest = frames.last()
            val oldest = frames.first()
            SensoryPercept(
                modalityId = id,
                kind = "video_clip",
                summary = "Rolling video buffer (${frames.size} frames, motion ${(motion * 100).roundToInt()}%)",
                salience = min(1.0, 0.35 + motion * 0.65),
                saliencyRatio = motion,
                payloadBase64 = latest.payloadBase64,
                frameCount = frames.size,
                durationMs = max(0L, latest.timestampMs - oldest.timestampMs),
                capturedAtMs = latest.timestampMs
            )
        }
    }

    fun exportClipForChat(): ExportedVideoClipAttachment = synchronized(lock) {
        if (frames.isEmpty()) {
            throw SensoryModalityException("EMPTY_VIDEO_BUFFER", id, "No buffered video frames available to attach yet.")
        }
        val snapshot = frames.toList()
        val oldest = snapshot.first()
        val latest = snapshot.last()
        val motion = ((snapshot.sumOf { it.delta } / snapshot.size) * 100.0).roundToInt() / 100.0
        ExportedVideoClipAttachment(
            clipId = "clip_${latest.timestampMs}",
            fileName = "screen_clip_${snapshot.size}f.clip",
            frameCount = snapshot.size,
            durationMs = max(333L, latest.timestampMs - oldest.timestampMs),
            motionIntensity = motion,
            previewBase64 = latest.payloadBase64,
            frames = snapshot,
            capturedAtMs = latest.timestampMs
        )
    }

    override fun applyQuality(level: QualityLevel) {
        qualityLevel = level
        if (level == QualityLevel.SHED) {
            purgeBuffers()
        }
    }

    override fun purgeBuffers() = synchronized(lock) {
        frames.clear()
    }
}

class LiveShareModalityProvider(
    private val captureScreenFn: ((maxEdge: Int, modalityId: String) -> String?)? = null
) : SensoryModalityProvider {
    override val id = "liveshare"
    override val displayName = "LiveShare Stream"
    override val iconName = "telemetry"
    override val shortHint = "Continuous delta-gated co-viewing stream (skips static frames)"
    override val defaultPriority = 25
    override val defaultEnabled = false
    override val defaultPermission = SensoryPermissionState.UNASKED
    override val estFrameMs = 2.8f
    override val estCpuPct = 2.4f
    override var qualityLevel: QualityLevel = QualityLevel.FULL

    private var lastDigest: IntArray? = null
    var skippedStaticFrames: Int = 0
        private set
    var emittedDeltaFrames: Int = 0
        private set

    override fun capture(options: SensoryCaptureOptions): SensoryPercept {
        if (qualityLevel == QualityLevel.SHED) {
            throw SensoryModalityException("BUDGET_SHED", id, "LiveShare stream temporarily shed by Governor")
        }
        val maxEdge = if (qualityLevel == QualityLevel.FULL) 768 else 512
        val raw = options.payloadBase64 ?: captureScreenFn?.invoke(maxEdge, id)
        val digest = PerceptualDigestUtil.computeDigest(raw)
        val changeRatio = if (raw != null) PerceptualDigestUtil.computeChangeRatio(lastDigest, digest) else 0.0
        lastDigest = digest

        val isStaticSkip = !options.forceEmit && changeRatio == 0.0 && emittedDeltaFrames > 0
        if (isStaticSkip) {
            skippedStaticFrames++
            return SensoryPercept(
                modalityId = id,
                kind = "liveshare_heartbeat",
                summary = "LiveShare frame unchanged (delta-skipped)",
                salience = 0.05,
                saliencyRatio = 0.0,
                skippedStatic = true
            )
        }

        emittedDeltaFrames++
        return SensoryPercept(
            modalityId = id,
            kind = "liveshare_frame",
            summary = "LiveShare co-view delta (${(changeRatio * 100).roundToInt()}% screen change)",
            salience = max(0.40, changeRatio),
            saliencyRatio = changeRatio,
            payloadBase64 = raw,
            skippedStatic = false
        )
    }

    override fun applyQuality(level: QualityLevel) {
        qualityLevel = level
        if (level == QualityLevel.SHED) purgeBuffers()
    }

    override fun purgeBuffers() {
        lastDigest = null
    }
}

class SensoryModalityRegistry(
    val permissionGate: SensoryPermissionGate = SensoryPermissionGate(),
    val governor: ResourcePriorityGovernor? = null,
    val worldBlackboard: WorldBlackboard? = null,
    captureScreenFn: ((maxEdge: Int, modalityId: String) -> String?)? = null
) {
    companion object {
        private val seqGen = AtomicInteger(0)
    }

    private val instanceId = "sensory_registry_${seqGen.incrementAndGet()}"
    private val lock = Any()
    private val providers = LinkedHashMap<String, SensoryModalityProvider>()

    init {
        registerModality(AttachmentModalityProvider())
        registerModality(ScreenshotModalityProvider(captureScreenFn))
        registerModality(VideoClipModalityProvider(captureScreenFn = captureScreenFn))
        registerModality(LiveShareModalityProvider(captureScreenFn))

        permissionGate.onPrivacyShieldChange("${instanceId}_privacy") { paused ->
            if (paused) purgeAllBuffers()
            worldBlackboard?.updateSensory { privacyShieldPaused = paused }
        }
        governor?.onChange("${instanceId}_governor") {
            syncWithGovernor()
        }
    }

    fun registerModality(provider: SensoryModalityProvider): SensoryModalityProvider {
        if (provider.id.isBlank()) {
            throw SensoryModalityException("INVALID_PROVIDER", null, "Modality provider requires a non-blank id")
        }
        synchronized(lock) {
            providers[provider.id] = provider
        }
        permissionGate.registerModalityPermission(provider.id, provider.defaultPermission)
        if (governor != null && governor.getChannel(provider.id) == null) {
            governor.registerChannel(
                ResourceChannel(
                    id = provider.id,
                    kind = "modality",
                    label = provider.displayName,
                    priority = provider.defaultPriority,
                    enabled = provider.defaultEnabled,
                    canShed = provider.id != "attachment",
                    estFrameMs = provider.estFrameMs,
                    estCpuPct = provider.estCpuPct
                )
            )
        }
        syncBlackboardActiveList()
        return provider
    }

    fun unregisterModality(modalityId: String): Boolean {
        val removed = synchronized(lock) { providers.remove(modalityId) } ?: return false
        removed.purgeBuffers()
        governor?.removeChannel(modalityId)
        syncBlackboardActiveList()
        return true
    }

    fun getModality(modalityId: String): SensoryModalityProvider? = synchronized(lock) {
        providers[modalityId]
    }

    fun listModalities(): List<ModalityStatusCard> = synchronized(lock) {
        providers.values.map { p ->
            val ch = governor?.getChannel(p.id)
            ModalityStatusCard(
                id = p.id,
                displayName = p.displayName,
                iconName = p.iconName,
                shortHint = p.shortHint,
                enabled = ch?.enabled ?: p.defaultEnabled,
                priority = ch?.priority ?: p.defaultPriority,
                qualityLevel = ch?.qualityLevel ?: p.qualityLevel,
                permission = permissionGate.getPermission(p.id),
                estFrameMs = p.estFrameMs,
                estCpuPct = p.estCpuPct
            )
        }.sortedByDescending { it.priority }
    }

    fun setModalityEnabled(modalityId: String, enabled: Boolean) {
        val provider = getModality(modalityId)
            ?: throw SensoryModalityException("UNKNOWN_MODALITY", modalityId, "Unknown modality: $modalityId")
        governor?.setChannelEnabled(modalityId, enabled)
        if (enabled) {
            val curPerm = permissionGate.getPermission(modalityId)
            if (curPerm == SensoryPermissionState.UNASKED || curPerm == SensoryPermissionState.IMPLICIT_USER_INTENT) {
                permissionGate.setPermission(modalityId, SensoryPermissionState.SESSION_ONLY)
            }
        } else {
            provider.purgeBuffers()
        }
        syncWithGovernor()
    }

    fun syncWithGovernor() {
        val gov = governor ?: return
        val snapshot = synchronized(lock) { providers.toMap() }
        for ((id, p) in snapshot) {
            val ch = gov.getChannel(id) ?: continue
            p.applyQuality(if (ch.enabled) ch.qualityLevel else QualityLevel.SHED)
        }
        syncBlackboardActiveList()
    }

    fun capture(modalityId: String, options: SensoryCaptureOptions = SensoryCaptureOptions()): SensoryPercept {
        val provider = getModality(modalityId)
            ?: throw SensoryModalityException("UNKNOWN_MODALITY", modalityId, "Modality '$modalityId' is not registered")

        if (governor != null && modalityId != "attachment") {
            val ch = governor.getChannel(modalityId)
            if (ch != null && !ch.enabled && !options.userInitiated) {
                throw SensoryModalityException("MODALITY_DISABLED", modalityId, "Modality '$modalityId' is turned OFF")
            }
        }

        val activeTitle = options.activeWindowTitle ?: worldBlackboard?.spatial?.activeWindowTitle
        val verdict = permissionGate.evaluateAccess(
            modalityId = modalityId,
            activeWindowOrPackage = activeTitle,
            userInitiated = options.userInitiated
        )
        if (!verdict.allowed) {
            throw SensoryModalityException(verdict.code.name, modalityId, verdict.message)
        }

        val percept = provider.capture(options)
        if (!percept.skippedStatic) {
            worldBlackboard?.recordModalityPercept(modalityId, percept)
        }
        return percept
    }

    fun exportVideoClipForChat(): ExportedVideoClipAttachment {
        val videoProvider = getModality("video") as? VideoClipModalityProvider
            ?: throw SensoryModalityException("VIDEO_UNAVAILABLE", "video", "Video clip modality is not registered")
        val clip = videoProvider.exportClipForChat()
        worldBlackboard?.recordModalityPercept(
            "attachment",
            SensoryPercept(
                modalityId = "attachment",
                kind = "video_clip_attachment",
                summary = "Exported ${clip.frameCount}-frame video clip to Chat",
                salience = 0.92,
                saliencyRatio = clip.motionIntensity
            )
        )
        return clip
    }

    fun purgeAllBuffers() {
        val snapshot = synchronized(lock) { providers.values.toList() }
        snapshot.forEach { it.purgeBuffers() }
    }

    fun destroy() {
        purgeAllBuffers()
        permissionGate.offPrivacyShieldChange("${instanceId}_privacy")
        permissionGate.clearSessionGrants()
        governor?.offChange("${instanceId}_governor")
    }

    private fun syncBlackboardActiveList() {
        val wb = worldBlackboard ?: return
        val active = listModalities()
            .filter { it.enabled && it.qualityLevel != QualityLevel.SHED }
            .map { it.id }
        wb.updateSensory { activeModalities = active }
    }
}
