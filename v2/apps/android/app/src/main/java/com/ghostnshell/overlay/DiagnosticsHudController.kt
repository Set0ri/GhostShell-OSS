package com.ghostnshell.overlay

import android.view.MotionEvent
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Typeface
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.LinearLayout
import android.widget.TextView
import androidx.compose.ui.graphics.toArgb
import com.ghostnshell.mobile.FloatingChrome
import com.ghostnshell.mobile.PhoneControl

/** The collapsed monitor has the same 48dp target as the tray. */
class DiagnosticsHudController(private val context: Context, private val dp: Float) {
    private fun px(n: Int) = (n * dp).toInt()
    private val medium = Typeface.create("sans-serif-medium", Typeface.NORMAL)
    private fun label(title: String, sp: Float, bold: Boolean = false) = TextView(context).apply {
        text = title
        textSize = sp
        if (bold) typeface = medium
        fontFeatureSettings = "tnum"
        gravity = Gravity.CENTER_VERTICAL
    }
    private fun key(title: String, click: TextView.() -> Unit) = label(title, 15f, true).apply {
        minimumHeight = px(48)
        minimumWidth = px(48)
        gravity = Gravity.CENTER
        setOnClickListener { click() }
    }
    private fun row() = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
    }
    private fun weight(gap: Int = 0) = LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f).apply { marginStart = px(gap) }
    private val chart = RateChart(context, dp)
    private val compact = label("Measuring…", 16f, true)
    private val pill = row().apply {
        contentDescription = "Expand telemetry"
        minimumHeight = px(50)
        setPadding(px(14), 0, px(16), 0)
        addView(chart, LinearLayout.LayoutParams(px(38), px(22)).apply { marginEnd = px(10) })
        addView(compact)
        setOnClickListener { expand(true) }
    }
    private val title = label("Shell telemetry", 18f, true)
    private val count = label("", 15f, true).apply { gravity = Gravity.CENTER }
    private val close = key("Less") { expand(false) }
    private val copy = key("Copy") {
        context.getSystemService(ClipboardManager::class.java)?.setPrimaryClip(ClipData.newPlainText("GhostShell", json))
        text = "Copied"
        postDelayed({ text = "Copy" }, 1400)
    }
    private val hide = key("Hide") { expand(false); GhostOverlayService.setTelemetryEnabled(false) }
    private val rate = label("—", 21f, true)
    private val heap = label("—", 21f, true)
    private val name = label("", 16f, true)
    private val pose = label("", 16f, true)
    private val position = label("", 15f)
    private val target = label("", 15f)
    private val metrics = row().apply {
        setPadding(px(12), px(11), px(12), px(11))
        addView(rate, weight())
        addView(heap, weight(6))
    }
    private val panel = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        visibility = View.GONE
        setPadding(px(16), px(16), px(16), px(16))
        addView(row().apply {
            setPadding(0, 0, 0, px(12))
            addView(title, weight())
            addView(count, LinearLayout.LayoutParams(px(36), px(30)))
        })
        addView(metrics)
        addView(row().apply {
            setPadding(0, px(14), 0, px(5))
            addView(name, weight())
            addView(pose, weight(6))
        })
        addView(row().apply {
            setPadding(0, 0, 0, px(16))
            addView(position, weight())
            addView(target, weight(6))
        })
        addView(row().apply {
            addView(copy, weight())
            addView(close, weight(7))
            addView(hide, weight(7))
        })
    }
    val root = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.END
        visibility = View.GONE
        addView(pill, LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT))
        addView(panel, LinearLayout.LayoutParams(minOf(resources.displayMetrics.widthPixels - px(24), px(316)), WRAP_CONTENT))
    }
    private var theme: FloatingChrome? = null
    private var json = "{}"
    init { applyTheme(null) }

    fun applyTheme(name: String?) {
        val c = FloatingChrome.forName(name)
        if (theme == c) return
        theme = c
        val ink = c.ink.toArgb()
        val paper = c.elevated.toArgb()
        val radius = PhoneControl.BUTTON_RADIUS * dp
        for (l in listOf(title, compact, heap, this.name, close, hide)) l.setTextColor(ink)
        for (l in listOf(position, target)) l.setTextColor(c.secondary.toArgb())
        for (l in listOf(count, pose, rate)) l.setTextColor(c.selectedText.toArgb())
        chart.ink.color = c.countInk.toArgb()
        pill.background = OverlayVectorIcons.glassCardBackground(paper, 16 * dp)
        panel.background = OverlayVectorIcons.glassCardBackground(paper, PhoneControl.COMPOSER_RADIUS * dp)
        count.background = OverlayVectorIcons.glassCardBackground(c.selection.toArgb(), 9 * dp)
        for (v in listOf(metrics, close, hide)) v.background = OverlayVectorIcons.glassCardBackground(c.pill.toArgb(), radius)
        copy.setTextColor(paper)
        copy.background = OverlayVectorIcons.glassCardBackground(ink, radius)
    }

    // Leave the action buttons independent. A short tap still expands the pill.
    internal fun enableDrag(move: (Int, Int) -> Unit) {
        val slop = android.view.ViewConfiguration.get(context).scaledTouchSlop
        var dragging = false
        var previousX = 0f
        var previousY = 0f
        val drag = View.OnTouchListener { view, event ->
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    previousX = event.rawX
                    previousY = event.rawY
                    dragging = false
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = event.rawX - previousX
                    val dy = event.rawY - previousY
                    if (dragging || dx * dx + dy * dy > slop * slop) {
                        dragging = true
                        previousX = event.rawX
                        previousY = event.rawY
                        move(dx.toInt(), dy.toInt())
                    }
                }
                MotionEvent.ACTION_UP -> if (!dragging) view.performClick()
            }
            true
        }
        pill.setOnTouchListener(drag)
        title.setOnClickListener { expand(false) }
        title.setOnTouchListener(drag)
    }

    private fun expand(open: Boolean) {
        pill.visibility = if (open) View.GONE else View.VISIBLE
        panel.visibility = if (open) View.VISIBLE else View.GONE
        (if (open) panel else pill).revealConversation(dp)
    }

    private fun TextView.show(value: String) { if (text != value) text = value }

    fun updateMetrics(x: Int, y: Int, stateName: String, physicsHz: Int, companionCount: Int, fps: Int = 0, shellName: String = "Shell") {
        val rt = Runtime.getRuntime()
        val used = ((rt.totalMemory() - rt.freeMemory()) / (1024L * 1024L)).coerceAtLeast(1L)
        val current = if (fps > 0) "$fps fps" else "— fps"
        chart.push(fps)
        compact.show("$current   ·   $used MB")
        pill.contentDescription = "Expand telemetry, $current, $used MB heap"
        rate.show(current)
        heap.show("$used MB")
        count.show(companionCount.toString())
        count.contentDescription = "$companionCount shells"
        name.show(shellName)
        pose.show(when (stateName) {
            "SitDangleLegs" -> "Dangling"
            "CeilingHang" -> "Hanging"
            "ClimbWall" -> "Climbing"
            "CeilingCrawl" -> "Traversing"
            else -> stateName.replace('_', ' ')
        })
        position.show("$x, $y px")
        target.show(if (physicsHz > 0) "$physicsHz Hz target" else "— Hz")
        json = org.json.JSONObject().put("heap_mb", used).put("x", x).put("y", y)
            .put("state", stateName).put("physics_hz", physicsHz).put("fps", fps)
            .put("companions", companionCount).put("ts", System.currentTimeMillis()).toString()
    }
}

private class RateChart(context: Context, private val dp: Float) : View(context) {
    val ink = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        strokeWidth = dp * 2
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val samples = IntArray(18)
    private val trace = Path()
    private var n = 0
    fun push(fps: Int) {
        if (fps <= 0) return
        if (n == samples.size) samples.copyInto(samples, 0, 1) else n++
        samples[n - 1] = fps
        invalidate()
    }
    override fun onDraw(canvas: Canvas) {
        if (n == 0) return
        trace.rewind()
        val max = maxOf(90, samples.max())
        var y = height / 2f
        for (i in 0 until n) {
            val x = 4 * dp + (width - 8 * dp) * (i + samples.size - n) / samples.lastIndex
            y = height - 4 * dp - (height - 8 * dp) * samples[i] / max
            if (i == 0) trace.moveTo(4 * dp, y)
            trace.lineTo(x, y)
        }
        canvas.drawPath(trace, ink)
        canvas.drawCircle(width - 4 * dp, y, 2 * dp, ink)
    }
}
