package com.ghostnshell

import com.ghostnshell.overlay.ScreenLedges
import android.Manifest
import android.content.ComponentName
import android.content.Intent
import android.content.ServiceConnection
import android.content.pm.PackageManager
import android.net.Uri
import android.os.IBinder
import android.os.Bundle
import android.widget.Toast
import com.ghostnshell.sensory.ScreenCaptureService
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.windowInsetsBottomHeight
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.core.content.ContextCompat
import com.ghostnshell.engine.str
import com.ghostnshell.overlay.GhostOverlayService
import com.ghostnshell.sensory.AndroidSensoryController
import com.ghostnshell.sensory.CrashDiagnosticStore
import com.ghostnshell.ui.GhostLiquidGlassTheme
import com.ghostnshell.ui.GhostMobileShellScaffold
import com.ghostnshell.ui.GhostMobileTab
import com.ghostnshell.ui.GhostShellVectorPaths
import com.ghostnshell.ui.GhostThemeBus
import com.ghostnshell.ui.GhostThemeSpec
import com.ghostnshell.ui.HubSubSection
import java.util.Base64
import kotlinx.coroutines.CompletableDeferred
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import com.ghostnshell.sensory.readChatPhoto
import com.ghostnshell.sensory.ScreenShare

class MainActivity : ComponentActivity() {

    private var engineHandle: Long = 0L
    private lateinit var sensory: AndroidSensoryController

    private var activeTab by mutableStateOf(GhostMobileTab.STAGE)
    private var hubSubSection by mutableStateOf(HubSubSection.CASCADE)
    private var activeThemeName by mutableStateOf(GhostThemeSpec.GoogleLight.name)
    private val themeBusListener: (String) -> Unit = { updated ->
        runOnUiThread {
            activeThemeName = GhostThemeSpec.byName(updated).name
        }
    }
    private var studioUploadedSprite by mutableStateOf<Pair<String, String>?>(null)
    private var chatAttachedPhoto by mutableStateOf<Pair<String, String>?>(null)
    private var pendingContentMode: Int = CONTENT_FOR_STAGE
    private enum class Capture { SNAPSHOT, CLIP, LIVE }
    private var pendingCapture: Capture? = null
    private var chatCapture: CompletableDeferred<Boolean>? = null

    // A chat retry must wait for this exact frame, not an earlier screenshot in the hub.
    private suspend fun captureForChat(): Boolean {
        if (chatCapture != null || pendingCapture != null || sensory.isRecordingClip) return false
        if (sensory.localSandboxCapture || sensory.isLiveSharing) return sensory.captureScreenshot()["ok"] != false
        if (captureConnection != null) return false
        val result = CompletableDeferred<Boolean>()
        chatCapture = result
        try {
            requestCapture(Capture.SNAPSHOT)
            return result.await()
        } finally {
            chatCapture = null
        }
    }
    private var captureConnection: ServiceConnection? = null
    private var pendingVoice: (() -> Unit)? = null

    private fun notice(message: String) = Toast.makeText(this, message, Toast.LENGTH_LONG).show()

    private val audioPermLauncher = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        val start = pendingVoice
        pendingVoice = null
        if (granted) start?.invoke()
        else notice("Allow microphone access in app settings to use voice.")
    }

    private fun voice(dictate: Boolean, callback: (String) -> Unit) {
        if (sensory.isMicListening) return sensory.stopMicVoice()
        if (pendingVoice != null) return
        val start = { sensory.toggleMicVoice(callback, dictateOnly = dictate) }
        if (hasMicPermission()) start() else {
            pendingVoice = start
            audioPermLauncher.launch(Manifest.permission.RECORD_AUDIO)
        }
    }

    private val contentPickerLauncher = registerForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        if (uri == null) return@registerForActivityResult
        when (pendingContentMode) {
            CONTENT_FOR_STUDIO -> {
                val bytes = runCatching { contentResolver.openInputStream(uri)?.use { it.readBytes() } }.getOrNull()
                if (bytes != null && bytes.isNotEmpty()) {
                    val fn = uri.lastPathSegment?.substringAfterLast('/') ?: "studio_upload.png"
                    studioUploadedSprite = fn to Base64.getEncoder().encodeToString(bytes)
                }
            }
            else -> lifecycleScope.launch {
                val photo = withContext(Dispatchers.IO) { readChatPhoto(contentResolver, uri) }
                if (photo == null) notice("Couldn’t open that image. Choose another photo.")
                else {
                    chatAttachedPhoto = photo.name to photo.jpeg
                    activeTab = GhostMobileTab.CHAT
                }
            }
        }
    }

    private fun onFrameCaptured() {
        if (chatCapture != null) chatCapture?.complete(true)
        else sensory.takeSnapshot()?.let {
            chatAttachedPhoto = "Screenshot" to it
            activeTab = GhostMobileTab.CHAT
        }
    }

    private fun releaseCaptureService() {
        captureConnection?.let { unbindService(it) }
        captureConnection = null
        chatCapture?.complete(false)
    }

    private fun requestCapture(mode: Capture) {
        if (mode == Capture.CLIP && sensory.isRecordingClip) return sensory.stopClipCapture()
        if (mode == Capture.LIVE) ScreenShare.owner?.let { return it.stopLiveScreenShare() }
        if (ScreenShare.owner != null) {
            val frame = ScreenShare.frame
            if (mode == Capture.SNAPSHOT && frame != null) {
                chatAttachedPhoto = "Screenshot" to frame
                activeTab = GhostMobileTab.CHAT
            } else notice("Finish the current share first.")
            return
        }
        if (pendingCapture != null || captureConnection != null || sensory.isLiveSharing) {
            notice("Finish the current screen capture first.")
            return
        }
        if (sensory.localSandboxCapture) {
            when (mode) {
                Capture.SNAPSHOT -> if (sensory.captureScreenshot()["ok"] != false) onFrameCaptured()
                Capture.LIVE -> sensory.startLiveScreenShare()
                Capture.CLIP -> notice("Turn off local capture to record a screen clip.")
            }
            return
        }
        pendingCapture = mode
        runCatching { projectionLauncher.launch(checkNotNull(sensory.createMediaProjectionIntent())) }
            .onFailure {
                pendingCapture = null
                chatCapture?.complete(false)
                notice("Screen capture is unavailable.")
            }
    }

    private val projectionLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val mode = pendingCapture ?: return@registerForActivityResult
        pendingCapture = null
        val data = res.data
        if (res.resultCode != RESULT_OK || data == null) {
            chatCapture?.complete(false)
            return@registerForActivityResult
        }
        // Wait for foreground promotion before consuming the single-use projection token.
        val connection = object : ServiceConnection {
            override fun onServiceConnected(name: ComponentName, binder: IBinder) {
                if (captureConnection !== this) return
                val promoted = runCatching { (binder as ScreenCaptureService.CaptureBinder).enterForeground() }.isSuccess
                if (!promoted || !sensory.bindMediaProjection(res.resultCode, data, waitForPicker = mode != Capture.CLIP)) {
                    releaseCaptureService()
                    notice("Screen capture could not start.")
                    return
                }
                when (mode) {
                    Capture.SNAPSHOT -> sensory.captureSingleFrame { onFrameCaptured() }
                    Capture.LIVE -> sensory.startLiveScreenShare()
                    Capture.CLIP -> sensory.toggleClipCapture()
                }
            }

            override fun onServiceDisconnected(name: ComponentName) {
                if (captureConnection === this) {
                    sensory.endProjection()
                    releaseCaptureService()
                }
            }
        }
        if (runCatching { bindService(Intent(this, ScreenCaptureService::class.java), connection, BIND_AUTO_CREATE) }.getOrDefault(false)) {
            captureConnection = connection
        } else {
            chatCapture?.complete(false)
            notice("Screen capture service is unavailable.")
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (intent.getBooleanExtra(GhostOverlayService.EXTRA_PICK_ATTACHMENT, false)) {
            pendingContentMode = CONTENT_FOR_CHAT
            contentPickerLauncher.launch("image/*")
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        activeTab = GhostMobileTab.entries.getOrNull(savedInstanceState?.getInt("tab") ?: -1) ?: activeTab
        pendingContentMode = savedInstanceState?.getInt("picker") ?: pendingContentMode
        pendingCapture = Capture.entries.getOrNull(savedInstanceState?.getInt("capture") ?: -1)
        CrashDiagnosticStore.install(applicationContext)
        val dm = resources.displayMetrics
        engineHandle = NativeEngine.ensureSharedHandle(
            dataDir = filesDir,
            width = dm.widthPixels,
            height = dm.heightPixels,
            spawnDefaults = true,
        )
        sensory = AndroidSensoryController(applicationContext) { engineHandle }.apply {
            sandboxViewProvider = { window?.decorView }
            onProjectionStopped = { releaseCaptureService() }
        }
        val ping = NativeEngine.executeRpcMap(engineHandle, "engine.ping")
        activeThemeName = GhostThemeSpec.byName(ping.str("theme", GhostThemeSpec.GoogleLight.name)).name
        GhostThemeBus.register(themeBusListener)
        if (intent?.getBooleanExtra(GhostOverlayService.EXTRA_PICK_ATTACHMENT, false) == true) {
            pendingContentMode = CONTENT_FOR_CHAT
            contentPickerLauncher.launch("image/*")
        }

        setContent {
            val daylight = GhostThemeSpec.byName(activeThemeName).isLight
            // Three-button navigation can keep the system's tint even with an app theme override.
            // Leave the gesture handle over the app and give the button strip its system surface.
            val density = LocalDensity.current
            val buttonBar = WindowInsets.navigationBars.getBottom(density) > with(density) { 32.dp.roundToPx() }
            val lightNavigation = if (buttonBar) !isSystemInDarkTheme() else daylight
            androidx.compose.runtime.LaunchedEffect(daylight, lightNavigation) {
                val bars = androidx.core.view.WindowCompat.getInsetsController(window, window.decorView)
                bars.isAppearanceLightStatusBars = daylight
                bars.isAppearanceLightNavigationBars = lightNavigation
            }
            GhostLiquidGlassTheme(themeName = activeThemeName) {
                GhostMobileShellScaffold(
                    engineHandle = engineHandle,
                    activeThemeName = activeThemeName,
                    onThemeChanged = { activeThemeName = it },
                    activeTab = activeTab,
                    onSelectTab = { activeTab = it },
                    hubSubSection = hubSubSection,
                    onSelectHubSubSection = { hubSubSection = it },
                    onMicTrigger = { cb -> voice(false, cb) },
                    onAttachTrigger = {
                        pendingContentMode = CONTENT_FOR_STAGE
                        contentPickerLauncher.launch("image/*")
                    },
                    onScreenshotTrigger = { requestCapture(Capture.SNAPSHOT) },
                    onClipTrigger = { requestCapture(Capture.CLIP) },
                    onLiveShareTrigger = { requestCapture(Capture.LIVE) },
                    chatAttachedPhoto = chatAttachedPhoto,
                    onRequestPhotoAttach = {
                        pendingContentMode = CONTENT_FOR_CHAT
                        contentPickerLauncher.launch("image/*")
                    },
                    onClearAttachedPhoto = { chatAttachedPhoto = null },
                    onMicDictate = { cb -> voice(true, cb) },
                    onVisionCaptureTrigger = { if (captureForChat()) sensory.takeSnapshot() else null },
                    micListening = sensory.isMicListening,
                    studioUploadedSprite = studioUploadedSprite,
                    onClearSpriteUpload = { studioUploadedSprite = null },
                    onRequestSpriteUpload = {
                        pendingContentMode = CONTENT_FOR_STUDIO
                        contentPickerLauncher.launch("image/*")
                    },
                )
            }
            if (buttonBar && lightNavigation != daylight) {
                Box(Modifier.fillMaxSize()) {
                    Spacer(Modifier.fillMaxWidth().align(androidx.compose.ui.Alignment.BottomCenter)
                        .windowInsetsBottomHeight(WindowInsets.navigationBars)
                        .background(if (lightNavigation) Color(0xffeef2f8) else Color(0xff111521)))
                }
            }
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        outState.putInt("tab", activeTab.ordinal)
        outState.putInt("picker", pendingContentMode)
        outState.putInt("capture", pendingCapture?.ordinal ?: -1)
        super.onSaveInstanceState(outState)
    }

    private fun hasMicPermission(): Boolean =
        ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    override fun onResume() {
        super.onResume()
        ScreenLedges.foreground = true
        if (engineHandle != 0L) {
            val ping = NativeEngine.executeRpcMap(engineHandle, "engine.ping")
            val latestTheme = ping.str("theme", activeThemeName)
            if (latestTheme.isNotBlank()) {
                activeThemeName = GhostThemeSpec.byName(latestTheme).name
            }
        }
    }

    override fun onPause() {
        ScreenLedges.foreground = false
        super.onPause()
    }

    override fun onStop() {
        NativeEngine.executeRpcMap(engineHandle, "checkpoint.save")
        super.onStop()
    }

    override fun onDestroy() {
        GhostThemeBus.unregister(themeBusListener)
        if (::sensory.isInitialized) sensory.release()
        releaseCaptureService()
        super.onDestroy()
    }

    companion object {
        private const val CONTENT_FOR_STAGE = 0
        private const val CONTENT_FOR_STUDIO = 1
        private const val CONTENT_FOR_CHAT = 2
    }
}

/**
 * Authentic GhostShell Vector Brand Badge (34dp) featuring exact parsed Bezier paths from ghostshell-mark.svg.
 */
@Composable
fun GhostShellBrandBadge(modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        drawRoundRect(
            color = Color(0xFF28292D),
            topLeft = Offset.Zero,
            size = size,
            cornerRadius = CornerRadius(w * 0.28f, h * 0.28f)
        )
        val target = minOf(w, h) * 0.74f
        val scale = target / GhostShellVectorPaths.VB_WIDTH
        val ox = (w - GhostShellVectorPaths.VB_WIDTH * scale) / 2f
        val oy = (h - GhostShellVectorPaths.VB_HEIGHT * scale) / 2f
        with(GhostShellVectorPaths) {
            drawFullMark(left = ox, top = oy, scale = scale)
        }
    }
}
