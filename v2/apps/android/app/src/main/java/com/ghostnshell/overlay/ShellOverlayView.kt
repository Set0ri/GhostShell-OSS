package com.ghostnshell.overlay

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.os.Build
import android.provider.Settings
import android.view.Choreographer
import android.view.MotionEvent
import android.view.VelocityTracker
import android.view.View
import com.ghostnshell.CompanionSnapshot
import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.SwarmFoveatedTier
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numDouble
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.str
import java.util.Locale
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.sin

/**
 * Hardware-Accelerated Multi-Shell Overlay & Observer Stage View (`ShellOverlayView.kt`).
 *
 * - Renders real character GIF/PNG/24fps/Studio sprites & procedural vector rigs via `SpriteAssetRenderer`
 * - Full v1 Living Light: floor pool elliptical glow, pose-aware dual umbra/penumbra footprints,
 *   character `LightProfile` torso aura, and 4 rising golden-ratio 4-point starlight motes
 * - Dynamic per-shell `sizeScale` (`1%..250%`), aerodynamic/walk `rotation`, and reduced-motion respect
 * - Debug bounding boxes + `48/160/320/640` foveated awareness rings
 * - Observer Mode (`isObserverMode = true`): reads live state without double-ticking when `GhostOverlayService.isActive`
 * - Exact `< 5dp` click vs `>= 5dp` grab + `VelocityTracker` fling + magnetic Close-Target callbacks
 */
class ShellOverlayView(
    context: Context,
    private val engineHandle: Long,
    val isObserverMode: Boolean = false,
    var onUiEvent: ((Int, Map<String, Any?>) -> Unit)? = null,
) : View(context), Choreographer.FrameCallback {

    enum class MultimodalPort {
        MIC_VOICE,
        PHOTO_FILE_ATTACH,
        SCREENSHOT,
        SCREEN_RECORDING,
        LIVE_SCREENSHARE,
    }

    private enum class ShadowPose(val rxMul: Float, val ryMul: Float) {
        SLEEP(1.28f, 0.24f),
        CRAWL(1.22f, 0.22f),
        SIT(0.96f, 0.26f),
        DEFAULT(0.84f, 0.21f),
    }

    private data class LightProfile(val primaryArgb: Int, val secondaryArgb: Int, val intensityMul: Float = 1.0f)

    private val spriteRenderer = SpriteAssetRenderer(context.applicationContext)
    private val density = resources.displayMetrics.density.coerceAtLeast(1f)
    private val dragThresholdPx = 5.0f * density

    private var snapshots: List<CompanionSnapshot> = emptyList()
    private var companionMeta: Map<Int, Map<String, Any?>> = emptyMap()
    private var worldItems: List<Map<String, Any?>> = emptyList()
    private var boundingBoxesEnabled: Boolean = false
    private var lightingEnabled: Boolean = true
    private var frameCounter: Int = 0
    private var runningLoop: Boolean = false
    private var lastFrameNs: Long = 0L

    /** Suppresses canvas speech bubbles when `GhostOverlayService` renders crisp `OverlaySpeechBubble` windows. */
    var suppressCanvasSpeechBubbles: Boolean = false

    /** Invoked with `(companionId, rawScreenX, rawScreenY)` during active drag above threshold. */
    var onDragMoveScreen: ((Int, Float, Float) -> Unit)? = null

    /** Invoked with `(companionId, rawScreenX, rawScreenY, isCancelled)` on release; returns true if dismissed. */
    var onDragEndScreen: ((Int, Float, Float, Boolean) -> Boolean)? = null

    private val auraPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val floorPoolPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val penumbraPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(95, 5, 9, 20) }
    private val umbraPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(175, 3, 6, 15) }
    private val motePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val motePath = Path()
    private val itemPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val bubbleBgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(216, 15, 23, 42) }
    private val bubbleTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.rgb(241, 245, 249)
        textSize = 11.5f * density
    }
    private val debugBoxPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 1.5f * density
        color = Color.argb(210, 45, 212, 191)
    }
    private val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 1.1f * density
        pathEffect = DashPathEffect(floatArrayOf(8f, 6f), 0f)
    }

    private var activeCompanionId: Int = 0
    private var downX: Float = 0f
    private var downY: Float = 0f
    private var exceededDragThreshold: Boolean = false
    private var lastPreSnapVx: Float = 0f
    private var lastPreSnapVy: Float = 0f
    private var velocityTracker: VelocityTracker? = null
    var onFrameTick: ((List<CompanionSnapshot>, Int) -> Unit)? = null
    var openTrayCompanionId: Int? = null
        private set

    private fun scheduleNextFrame() {
        val delayMs = if (Build.FINGERPRINT.equals("robolectric", ignoreCase = true)) 16L else 0L
        Choreographer.getInstance().postFrameCallbackDelayed(this, delayMs)
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        syncFromEngine()
        runningLoop = true
        lastFrameNs = 0L
        scheduleNextFrame()
    }

    override fun onDetachedFromWindow() {
        runningLoop = false
        Choreographer.getInstance().removeFrameCallback(this)
        velocityTracker?.recycle()
        velocityTracker = null
        super.onDetachedFromWindow()
    }

    override fun doFrame(frameTimeNanos: Long) {
        if (!runningLoop) return
        val dt = if (lastFrameNs == 0L) (1f / 60f) else ((frameTimeNanos - lastFrameNs) / 1_000_000_000f).coerceIn(0.002f, 0.05f)
        lastFrameNs = frameTimeNanos

        // Observer Mode never double-ticks while Floating Overlay Service is actively driving physics
        val shouldTickHere = !isObserverMode || !GhostOverlayService.isActive
        if (shouldTickHere) {
            NativeEngine.tick(engineHandle, dt)
        }
        if (frameCounter % 6L == 0L) {
            syncMetadataFromEngine()
        }
        snapshots = NativeEngine.readSnapshotsZeroCopy(NativeEngine.getDirectBuffer(engineHandle))
        frameCounter++
        onFrameTick?.invoke(snapshots, frameCounter)
        invalidate()
        scheduleNextFrame()
    }

    private fun syncMetadataFromEngine() {
        val state = NativeEngine.executeRpcMap(engineHandle, "engine.get_world_state")
        boundingBoxesEnabled = state.bool("bounding_boxes_enabled", false)
        lightingEnabled = state.bool("lighting_enabled", true)
        @Suppress("UNCHECKED_CAST")
        val compList = (state.arr("companions") as? List<Map<String, Any?>>).orEmpty()
        companionMeta = compList.associateBy { it.numInt("companion_id") }
        @Suppress("UNCHECKED_CAST")
        worldItems = (state.arr("items") as? List<Map<String, Any?>>).orEmpty()
    }

    fun syncFromEngine() {
        syncMetadataFromEngine()
        snapshots = NativeEngine.readSnapshotsZeroCopy(NativeEngine.getDirectBuffer(engineHandle))
    }

    fun currentSnapshots(): List<CompanionSnapshot> = snapshots

    fun companionMetaFor(companionId: Int): Map<String, Any?>? = companionMeta[companionId]

    fun updateSnapshots(next: List<CompanionSnapshot>) {
        snapshots = next
        postInvalidateOnAnimation()
    }

    private fun mapScaleX(snap: CompanionSnapshot): Float =
        if (width > 0 && snap.screenWidth > 0) width.toFloat() / snap.screenWidth.toFloat() else 1f

    private fun mapScaleY(snap: CompanionSnapshot): Float =
        if (height > 0 && snap.screenHeight > 0) height.toFloat() / snap.screenHeight.toFloat() else 1f

    private fun isReducedMotionEnabled(): Boolean {
        val scale = runCatching {
            Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f)
        }.getOrDefault(1f)
        return scale <= 0.01f
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val nowMs = System.currentTimeMillis()
        val baseHalf = 60f * density
        val reducedMotion = isReducedMotionEnabled()

        // 1. Draw dropped foraging items (`coin`, `meat`, `cake`, `food`)
        val refSnap = snapshots.firstOrNull()
        val sxWorld = if (refSnap != null) mapScaleX(refSnap) else 1f
        val syWorld = if (refSnap != null) mapScaleY(refSnap) else 1f
        for (item in worldItems) {
            val ix = item.numDouble("x").toFloat() * sxWorld
            val iy = item.numDouble("y").toFloat() * syWorld
            val kind = item.str("item_type", "meat")
            itemPaint.color = when (kind) {
                "coin" -> Color.rgb(251, 191, 36)
                "meat" -> Color.rgb(251, 113, 133)
                "cake" -> Color.rgb(244, 114, 182)
                else -> Color.rgb(52, 211, 153)
            }
            canvas.drawCircle(ix, iy - 10f * density, 11f * density, itemPaint)
        }

        // 2. Draw companions, Living Light floor pools/shadows/auras/motes, sprites, debug rings, and speech
        for (snap in snapshots) {
            val sx = mapScaleX(snap)
            val sy = mapScaleY(snap)
            val drawX = snap.x * sx
            val drawY = snap.y * sy
            val shadowY = snap.contactShadowY * sy
            val meta = companionMeta[snap.companionId]
            val shellId = meta?.str("shell_id") ?: "aria"
            val actionName = meta?.str("action") ?: "Stand"
            val isSnoozed = meta?.bool("is_snoozed") == true
            val sizeScale = ((meta?.get("size_scale") as? Number)?.toFloat() ?: abs(snap.scaleY)).coerceIn(0.01f, 2.50f)
            val effectiveHalf = (baseHalf * sizeScale).coerceAtLeast(6f * density)
            val hook = spriteRenderer.resolveHook(shellId, actionName)
            val shellLightingOn = (meta?.get("lighting_enabled") as? Boolean) ?: lightingEnabled

            if (boundingBoxesEnabled) {
                drawFoveatedRings(canvas, drawX, drawY - effectiveHalf, sx)
            }

            val profile = resolveLightProfile(shellId, hook?.auraArgb, meta?.str("aura_hex"))
            val heightGap = (shadowY - drawY).coerceAtLeast(0f)
            val groundAttenuation = (1f - (heightGap / (220f * density)).coerceIn(0f, 0.78f))

            if (shellLightingOn) {
                // Floor Pool Elliptical Glow
                val poolRx = (effectiveHalf * 1.55f).coerceAtLeast(12f * density)
                val poolAlpha = (88f * groundAttenuation * profile.intensityMul).toInt().coerceIn(0, 165)
                if (poolAlpha > 4) {
                    floorPoolPaint.shader = RadialGradient(
                        0f,
                        0f,
                        poolRx,
                        intArrayOf(
                            withAlpha(profile.primaryArgb, poolAlpha),
                            withAlpha(profile.secondaryArgb, (poolAlpha * 0.45f).toInt()),
                            Color.TRANSPARENT,
                        ),
                        floatArrayOf(0f, 0.62f, 1f),
                        Shader.TileMode.CLAMP,
                    )
                    canvas.save()
                    canvas.translate(drawX, shadowY + 2f * density)
                    canvas.scale(1f, 0.25f)
                    canvas.drawCircle(0f, 0f, poolRx, floorPoolPaint)
                    canvas.restore()
                }

                // Radial Torso Aura
                val breath = if (reducedMotion) 1f else (1f + 0.08f * sin(nowMs * 0.0032f + snap.companionId).toFloat())
                val auraRadius = (effectiveHalf * 1.72f * snap.auraIntensity.coerceAtLeast(0.38f) * profile.intensityMul * breath)
                    .coerceAtLeast(10f * density)
                auraPaint.shader = RadialGradient(
                    drawX,
                    drawY - effectiveHalf,
                    auraRadius,
                    intArrayOf(
                        withAlpha(profile.primaryArgb, 128),
                        withAlpha(profile.secondaryArgb, 46),
                        Color.TRANSPARENT,
                    ),
                    floatArrayOf(0f, 0.58f, 1f),
                    Shader.TileMode.CLAMP,
                )
                canvas.drawCircle(drawX, drawY - effectiveHalf, auraRadius, auraPaint)
            }

            // Pose-Aware Dual Umbra + Penumbra Contact Footprint
            val pose = classifyShadowPose(actionName, snap.locomotionState, isSnoozed)
            val hookMul = hook?.shadowScale ?: 1f
            val baseFootRx = effectiveHalf * pose.rxMul * hookMul * groundAttenuation.coerceAtLeast(0.38f)
            val baseFootRy = effectiveHalf * pose.ryMul * hookMul * groundAttenuation.coerceAtLeast(0.38f)
            val baseOpacity = snap.contactShadowOpacity.coerceIn(0.14f, 0.88f) * groundAttenuation
            penumbraPaint.alpha = (baseOpacity * 108f).toInt().coerceIn(14, 130)
            umbraPaint.alpha = (baseOpacity * 205f).toInt().coerceIn(28, 220)
            canvas.drawOval(
                RectF(
                    drawX - baseFootRx * 1.34f,
                    shadowY - baseFootRy * 1.25f,
                    drawX + baseFootRx * 1.34f,
                    shadowY + baseFootRy * 1.35f,
                ),
                penumbraPaint,
            )
            canvas.drawOval(
                RectF(
                    drawX - baseFootRx * 0.78f,
                    shadowY - baseFootRy * 0.72f,
                    drawX + baseFootRx * 0.78f,
                    shadowY + baseFootRy * 0.85f,
                ),
                umbraPaint,
            )

            // Character Sprite with Aerodynamic/Walk Rotation & Spring Scale
            canvas.save()
            val norm = com.ghostnshell.engine.ShellCatalogData.normalizeShellId(shellId)
            val isRig = norm == "cosmic_singularity" || norm == "custom_holo_core" || norm == "vector_knight"
            val dir = if (isRig) {
                if (snap.facingLeft) -1f else 1f
            } else {
                // Bundled sprites face left natively: mirror right when facingLeft == false (including right-wall climbing)
                if (snap.facingLeft) 1f else -1f
            }
            canvas.translate(drawX, drawY)
            val rotDeg = snap.rotation * (180f / Math.PI.toFloat())
            if (abs(rotDeg) > 0.05f) {
                canvas.rotate(rotDeg, 0f, -effectiveHalf)
            }
            canvas.scale(snap.scaleX * dir, snap.scaleY)
            spriteRenderer.drawCompanionSprite(
                canvas = canvas,
                shellId = shellId,
                actionName = actionName,
                locomotionState = snap.locomotionState,
                frameTick = snap.currentFrame + frameCounter,
                halfSizePx = baseHalf,
                nowMs = nowMs,
            )
            canvas.restore()

            // 4 Rising Golden-Ratio 4-Point Starlight Motes
            if (shellLightingOn && !reducedMotion && sizeScale >= 0.18f) {
                drawStarlightMotes(canvas, drawX, drawY - effectiveHalf, effectiveHalf, profile.primaryArgb, nowMs, snap.companionId)
            }

            if (boundingBoxesEnabled) {
                canvas.drawRect(drawX - effectiveHalf, drawY - effectiveHalf * 2f, drawX + effectiveHalf, drawY, debugBoxPaint)
            }

            if (!suppressCanvasSpeechBubbles) {
                val speech = meta?.str("speech").orEmpty()
                if (speech.isNotEmpty() && !isSnoozed) {
                    drawCanvasSpeechBubble(canvas, speech, drawX, drawY - effectiveHalf * 2.15f)
                }
            }
        }
    }

    private fun drawStarlightMotes(
        canvas: Canvas,
        cx: Float,
        cy: Float,
        radius: Float,
        tintArgb: Int,
        nowMs: Long,
        seedId: Int,
    ) {
        val tSec = nowMs / 1000f
        for (i in 0 until 4) {
            val phi = (i * 0.618034f + seedId * 0.27f)
            val progress = ((tSec * 0.42f + phi) % 1.0f)
            val fade = sin(progress * Math.PI).toFloat().coerceIn(0f, 1f)
            if (fade <= 0.05f) continue
            val sway = sin((tSec * 1.7f + i * 1.9f).toDouble()).toFloat() * (radius * 0.22f)
            val laneOffset = ((i - 1.5f) / 1.5f) * (radius * 0.72f)
            val mx = cx + laneOffset + sway
            val my = cy + radius * 0.45f - progress * (radius * 1.55f)
            val r = (2.4f + (i % 2) * 1.1f) * density * (0.65f + 0.35f * fade)
            motePaint.color = withAlpha(tintArgb, (fade * 195f).toInt().coerceIn(0, 225))
            motePath.reset()
            motePath.moveTo(mx, my - r)
            motePath.quadTo(mx, my, mx + r, my)
            motePath.quadTo(mx, my, mx, my + r)
            motePath.quadTo(mx, my, mx - r, my)
            motePath.quadTo(mx, my, mx, my - r)
            motePath.close()
            canvas.drawPath(motePath, motePaint)
        }
    }

    private fun drawCanvasSpeechBubble(canvas: Canvas, speech: String, cx: Float, bottomY: Float) {
        val lines = wrapBubbleLines(speech, maxCharsPerLine = 42, maxLines = 2)
        if (lines.isEmpty()) return
        val maxTw = lines.maxOf { bubbleTextPaint.measureText(it) }
        val padH = 11f * density
        val padV = 7f * density
        val lineH = 15f * density
        val boxH = padV * 2f + lineH * lines.size
        val boxW = maxTw + padH * 2f
        val left = (cx - boxW * 0.5f).coerceIn(8f, (width - boxW - 8f).coerceAtLeast(8f))
        val top = (bottomY - boxH).coerceAtLeast(8f)
        val rect = RectF(left, top, left + boxW, top + boxH)
        canvas.drawRoundRect(rect, 13f * density, 13f * density, bubbleBgPaint)
        for ((idx, line) in lines.withIndex()) {
            val ty = rect.top + padV + lineH * (idx + 0.8f)
            canvas.drawText(line, rect.left + padH, ty, bubbleTextPaint)
        }
    }

    private fun wrapBubbleLines(text: String, maxCharsPerLine: Int, maxLines: Int): List<String> {
        val clean = text.trim().replace('\n', ' ')
        if (clean.isEmpty()) return emptyList()
        if (clean.length <= maxCharsPerLine) return listOf(clean)
        val words = clean.split(Regex("\\s+"))
        val out = ArrayList<String>(maxLines)
        var current = StringBuilder()
        for (w in words) {
            if (current.isEmpty()) {
                current.append(w.take(maxCharsPerLine))
            } else if (current.length + 1 + w.length <= maxCharsPerLine) {
                current.append(' ').append(w)
            } else {
                out.add(current.toString())
                if (out.size >= maxLines) {
                    val last = out[out.lastIndex]
                    out[out.lastIndex] = if (last.length > maxCharsPerLine - 3) last.take(maxCharsPerLine - 3) + "..." else "$last..."
                    return out
                }
                current = StringBuilder(w.take(maxCharsPerLine))
            }
        }
        if (current.isNotEmpty() && out.size < maxLines) out.add(current.toString())
        return out
    }

    private fun classifyShadowPose(actionName: String, locomotionState: Int, isSnoozed: Boolean): ShadowPose {
        if (isSnoozed || locomotionState == 9) return ShadowPose.SLEEP
        val low = actionName.lowercase(Locale.ROOT)
        return when {
            low.contains("sleep") || low.contains("lie") || low.contains("nap") -> ShadowPose.SLEEP
            locomotionState == 7 || locomotionState == 16 || low.contains("crawl") || low.contains("ceiling") -> ShadowPose.CRAWL
            locomotionState == 8 || low.contains("sit") || low.contains("popcorn") || low.contains("tea") || low.contains("read") -> ShadowPose.SIT
            else -> ShadowPose.DEFAULT
        }
    }

    private fun resolveLightProfile(shellId: String, hookArgb: Int?, auraHex: String?): LightProfile {
        val low = shellId.lowercase(Locale.ROOT)
        val fallback = hookArgb ?: parseHexColorSafe(auraHex ?: "#818CF8")
        return when {
            low.contains("gear5") || low.contains("nika") -> LightProfile(Color.rgb(254, 240, 138), Color.rgb(248, 250, 252), 1.25f)
            low.contains("luffy") -> LightProfile(Color.rgb(251, 191, 36), Color.rgb(248, 113, 113), 1.08f)
            low.contains("rei") -> LightProfile(Color.rgb(125, 211, 252), Color.rgb(196, 181, 253), 1.05f)
            low.contains("gojo") -> LightProfile(Color.rgb(56, 189, 248), Color.rgb(168, 85, 247), 1.18f)
            low.contains("miku") -> LightProfile(Color.rgb(45, 212, 191), Color.rgb(56, 189, 248), 1.10f)
            low.contains("zero_two") -> LightProfile(Color.rgb(244, 114, 182), Color.rgb(251, 113, 133), 1.08f)
            else -> LightProfile(fallback, Color.rgb(45, 212, 191), 1.0f)
        }
    }

    private fun withAlpha(argb: Int, alpha: Int): Int =
        Color.argb(alpha.coerceIn(0, 255), Color.red(argb), Color.green(argb), Color.blue(argb))

    private fun drawFoveatedRings(canvas: Canvas, cx: Float, cy: Float, scale: Float) {
        val tiers = listOf(
            SwarmFoveatedTier.CONTACT.maxRadiusPx to Color.argb(175, 251, 113, 133),
            SwarmFoveatedTier.NEAR.maxRadiusPx to Color.argb(145, 251, 191, 36),
            SwarmFoveatedTier.SOCIAL.maxRadiusPx to Color.argb(120, 45, 212, 191),
            SwarmFoveatedTier.PERIPHERAL.maxRadiusPx to Color.argb(95, 129, 140, 248),
        )
        for ((rad, col) in tiers) {
            ringPaint.color = col
            canvas.drawCircle(cx, cy, rad * scale, ringPaint)
        }
    }

    fun handleCompanionTouch(companionId: Int, event: MotionEvent): Boolean {
        if (companionId <= 0) return false
        if (snapshots.none { it.companionId == companionId }) syncFromEngine()
        if (snapshots.none { it.companionId == companionId }) return false
        if (event.actionMasked == MotionEvent.ACTION_DOWN) {
            if (activeCompanionId != 0 && activeCompanionId != companionId) {
                NativeEngine.executeRpcMap(
                    engineHandle,
                    "ui.pointer_up",
                    mapOf("companion_id" to activeCompanionId, "vx" to 0f, "vy" to 0f, "cancelled" to true),
                )
            }
            activeCompanionId = companionId
            downX = event.rawX
            downY = event.rawY
            exceededDragThreshold = false
            lastPreSnapVx = 0f
            lastPreSnapVy = 0f
            velocityTracker?.recycle()
            val rawEv = MotionEvent.obtain(event.downTime, event.eventTime, MotionEvent.ACTION_DOWN, event.rawX, event.rawY, 0)
            velocityTracker = VelocityTracker.obtain().also { it.addMovement(rawEv) }
            rawEv.recycle()
            NativeEngine.executeRpcMap(
                engineHandle,
                "ui.pointer_down",
                mapOf("companion_id" to companionId, "x" to 0.0, "y" to 0.0),
            )
            return true
        }
        if (activeCompanionId != companionId) return false
        return processTouchCoordinates(event.rawX, event.rawY, event, forceNearest = true)
    }

    fun handleScreenTouch(event: MotionEvent): Boolean =
        processTouchCoordinates(event.rawX, event.rawY, event, forceNearest = true)

    override fun onTouchEvent(event: MotionEvent): Boolean =
        processTouchCoordinates(event.x, event.y, event, forceNearest = false)

    private fun processTouchCoordinates(px: Float, py: Float, event: MotionEvent, forceNearest: Boolean): Boolean {
        if (snapshots.isEmpty()) syncFromEngine()
        val baseHitHalf = 60f * density
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                val hit = snapshots.minByOrNull { s ->
                    val sMul = ((companionMeta[s.companionId]?.get("size_scale") as? Number)?.toFloat() ?: abs(s.scaleY)).coerceIn(0.25f, 2.50f)
                    val hh = baseHitHalf * sMul
                    hypot(px - s.x * mapScaleX(s), py - (s.y * mapScaleY(s) - hh * mapScaleY(s)))
                }
                if (hit != null) {
                    val sMul = ((companionMeta[hit.companionId]?.get("size_scale") as? Number)?.toFloat() ?: abs(hit.scaleY)).coerceIn(0.25f, 2.50f)
                    val hitHalf = (baseHitHalf * sMul).coerceIn(24f * density, 150f * density)
                    val hx = hit.x * mapScaleX(hit)
                    val hy = hit.y * mapScaleY(hit) - hitHalf * mapScaleY(hit).coerceIn(0.45f, 1.0f)
                    if (forceNearest || hypot(px - hx, py - hy) <= hitHalf * 1.85f) {
                        activeCompanionId = hit.companionId
                        downX = px
                        downY = py
                        exceededDragThreshold = false
                        lastPreSnapVx = 0f
                        lastPreSnapVy = 0f
                        velocityTracker?.recycle()
                        val rawEv = MotionEvent.obtain(event.downTime, event.eventTime, MotionEvent.ACTION_DOWN, px, py, 0)
                        velocityTracker = VelocityTracker.obtain().also { it.addMovement(rawEv) }
                        rawEv.recycle()
                        NativeEngine.executeRpcMap(
                            engineHandle,
                            "ui.pointer_down",
                            mapOf("companion_id" to activeCompanionId, "x" to 0.0, "y" to 0.0),
                        )
                        return true
                    }
                }
            }
            MotionEvent.ACTION_MOVE -> {
                if (activeCompanionId != 0) {
                    val rawEv = MotionEvent.obtain(event.downTime, event.eventTime, MotionEvent.ACTION_MOVE, px, py, 0)
                    velocityTracker?.addMovement(rawEv)
                    rawEv.recycle()
                    velocityTracker?.computeCurrentVelocity(1000)
                    val mvx = velocityTracker?.xVelocity ?: 0f
                    val mvy = velocityTracker?.yVelocity ?: 0f
                    if (abs(mvx) > 25f || abs(mvy) > 25f) {
                        lastPreSnapVx = mvx
                        lastPreSnapVy = mvy
                    }
                    val dxDp = (px - downX) / density
                    val dyDp = (py - downY) / density
                    if (hypot(px - downX, py - downY) >= dragThresholdPx) {
                        exceededDragThreshold = true
                        openTrayCompanionId = null
                        onDragMoveScreen?.invoke(activeCompanionId, event.rawX, event.rawY)
                    }
                    val snap = snapshots.firstOrNull { it.companionId == activeCompanionId }
                    val wx = if (snap != null) px / mapScaleX(snap) else px
                    val wy = if (snap != null) py / mapScaleY(snap) else py
                    NativeEngine.executeRpcMap(
                        engineHandle,
                        "ui.pointer_move",
                        mapOf("companion_id" to activeCompanionId, "x" to dxDp, "y" to dyDp, "world_x" to wx, "world_y" to wy),
                    )
                    syncFromEngine()
                    invalidate()
                    return true
                }
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                if (activeCompanionId != 0) {
                    val cid = activeCompanionId
                    val wasDrag = exceededDragThreshold
                    val rawEv = MotionEvent.obtain(event.downTime, event.eventTime, event.actionMasked, px, py, 0)
                    velocityTracker?.addMovement(rawEv)
                    rawEv.recycle()
                    velocityTracker?.computeCurrentVelocity(1000)
                    val snap = snapshots.firstOrNull { it.companionId == cid }
                    val sx = if (snap != null) mapScaleX(snap).coerceAtLeast(0.05f) else 1f
                    val sy = if (snap != null) mapScaleY(snap).coerceAtLeast(0.05f) else 1f
                    val curVx = velocityTracker?.xVelocity ?: 0f
                    val curVy = velocityTracker?.yVelocity ?: 0f
                    val useCurrent = abs(curVx) > 25f || abs(curVy) > 25f
                    val isCancelled = event.actionMasked == MotionEvent.ACTION_CANCEL
                    val screenVx = if (isCancelled) 0f else if (useCurrent) curVx else lastPreSnapVx
                    val screenVy = if (isCancelled) 0f else if (useCurrent) curVy else lastPreSnapVy
                    val res = NativeEngine.executeRpcMap(
                        engineHandle,
                        "ui.pointer_up",
                        mapOf("companion_id" to cid, "vx" to (screenVx / sx), "vy" to (screenVy / sy), "cancelled" to isCancelled),
                    )
                    val dismissed = if (wasDrag) {
                        onDragEndScreen?.invoke(cid, event.rawX, event.rawY, isCancelled) == true
                    } else {
                        false
                    }
                    if (!dismissed) {
                        openTrayCompanionId = if (res.bool("button_tray_open") || res.bool("chat_open")) cid else null
                        onUiEvent?.invoke(cid, res)
                    } else {
                        openTrayCompanionId = null
                    }
                    velocityTracker?.recycle()
                    velocityTracker = null
                    activeCompanionId = 0
                    exceededDragThreshold = false
                    syncFromEngine()
                    invalidate()
                    return true
                }
            }
        }
        return false
    }

    private fun parseHexColorSafe(hex: String): Int =
        runCatching { Color.parseColor(hex) }.getOrDefault(Color.rgb(129, 140, 248))
}
