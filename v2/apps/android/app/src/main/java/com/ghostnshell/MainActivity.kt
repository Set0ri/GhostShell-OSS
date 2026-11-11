package com.ghostnshell

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.runtime.Composable
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import com.ghostnshell.ui.GhostShellVectorPaths
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.ChatBubble
import androidx.compose.material.icons.rounded.Checkroom
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Layers
import androidx.compose.material.icons.rounded.Memory
import androidx.compose.material.icons.rounded.Savings
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.ghostnshell.engine.str
import com.ghostnshell.overlay.GhostOverlayService
import com.ghostnshell.sensory.AndroidSensoryController
import com.ghostnshell.sensory.CrashDiagnosticStore
import com.ghostnshell.ui.AiHubBudgetScreen
import com.ghostnshell.ui.ChatHistoryScreen
import com.ghostnshell.ui.GhostGlassPalette
import com.ghostnshell.ui.GhostLiquidGlassTheme
import com.ghostnshell.ui.GhostThemeBus
import com.ghostnshell.ui.GhostThemeSpec
import com.ghostnshell.ui.GlassPillButton
import com.ghostnshell.ui.LabStudioScreen
import com.ghostnshell.ui.OnboardingScreen
import com.ghostnshell.ui.SettingsCascadeScreen
import com.ghostnshell.ui.StageObserverScreen
import com.ghostnshell.ui.SwarmBehaviorScreen
import com.ghostnshell.ui.WardrobeStoreScreen
import java.util.Base64

class MainActivity : ComponentActivity() {

    private var engineHandle: Long = 0L
    private lateinit var sensory: AndroidSensoryController

    private var activeTab by mutableIntStateOf(0)
    private var activeThemeName by mutableStateOf("Obsidian")
    private val themeBusListener: (String) -> Unit = { updated ->
        runOnUiThread {
            activeThemeName = GhostThemeSpec.byName(updated).name
        }
    }
    private var studioUploadedSprite by mutableStateOf<Pair<String, String>?>(null)
    private var chatAttachedPhoto by mutableStateOf<Pair<String, String>?>(null)
    private var pendingContentMode: Int = CONTENT_FOR_STAGE
    private var pendingProjectionForLiveShare: Boolean = false
    private var pendingAudioForClip: Boolean = false
    private var pendingMicCallback: ((String) -> Unit)? = null

    private val audioPermLauncher = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) {
            if (pendingAudioForClip) {
                sensory.toggleClipCapture()
            } else {
                val cb = pendingMicCallback ?: {}
                pendingMicCallback = null
                sensory.toggleMicVoice(cb)
            }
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
            CONTENT_FOR_CHAT -> {
                val res = sensory.attachContentUri(uri)
                val fn = res.str("filename", uri.lastPathSegment?.substringAfterLast('/') ?: "photo.jpg")
                val bytes = runCatching { contentResolver.openInputStream(uri)?.use { it.readBytes() } }.getOrNull()
                if (bytes != null && bytes.isNotEmpty()) {
                    chatAttachedPhoto = fn to Base64.getEncoder().encodeToString(bytes.take(524_288).toByteArray())
                }
            }
            else -> {
                sensory.attachContentUri(uri)
            }
        }
    }

    private val projectionLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val data = res.data ?: return@registerForActivityResult
        if (Settings.canDrawOverlays(this)) {
            val svcIntent = Intent(this, GhostOverlayService::class.java).apply {
                action = GhostOverlayService.ACTION_UPGRADE_MEDIA_PROJECTION
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) startForegroundService(svcIntent) else startService(svcIntent)
        }
        if (sensory.bindMediaProjection(res.resultCode, data)) {
            if (pendingProjectionForLiveShare) sensory.toggleLiveScreenShare() else sensory.captureScreenshot()
        } else {
            if (pendingProjectionForLiveShare) sensory.toggleLiveScreenShare() else sensory.captureScreenshot()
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
        super.onCreate(savedInstanceState)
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
        }
        val ping = NativeEngine.executeRpcMap(engineHandle, "engine.ping")
        activeThemeName = GhostThemeSpec.byName(ping.str("theme", "Obsidian")).name
        GhostThemeBus.register(themeBusListener)
        if (intent?.getBooleanExtra(GhostOverlayService.EXTRA_PICK_ATTACHMENT, false) == true) {
            pendingContentMode = CONTENT_FOR_CHAT
            contentPickerLauncher.launch("image/*")
        }

        val navTabs = listOf(
            "Stage" to Icons.Rounded.Layers,
            "Chat" to Icons.Rounded.ChatBubble,
            "Wardrobe" to Icons.Rounded.Checkroom,
            "AI Hub" to Icons.Rounded.Savings,
            "Swarm" to Icons.Rounded.Groups,
            "Cascade" to Icons.Rounded.Tune,
            "Studio" to Icons.Rounded.AutoAwesome,
            "Onboard" to Icons.Rounded.Memory,
        )

        setContent {
            GhostLiquidGlassTheme(themeName = activeThemeName) {
                val spec = GhostThemeSpec.byName(activeThemeName)
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                colors = listOf(spec.bgDeep, spec.ambientGlowA.copy(alpha = 0.22f), spec.bgDeep),
                            ),
                        )
                        .statusBarsPadding(),
                ) {
                    Column(modifier = Modifier.fillMaxSize()) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                GhostShellBrandBadge(modifier = Modifier.size(34.dp))
                                Column {
                                    Text(
                                        text = "GhostShell",
                                        color = GhostGlassPalette.TextPrimary,
                                        fontSize = 19.sp,
                                        fontWeight = FontWeight.Bold,
                                    )
                                    Text(
                                        text = "Liquid-Glass Mobile Companion Studio  |  $activeThemeName",
                                        color = GhostGlassPalette.TextSecondary,
                                        fontSize = 11.5.sp,
                                    )
                                }
                            }
                        }

                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState())
                                .padding(horizontal = 16.dp, vertical = 4.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            navTabs.forEachIndexed { idx, (label, icon) ->
                                GlassPillButton(
                                    text = label,
                                    icon = icon,
                                    selected = activeTab == idx,
                                    onClick = { activeTab = idx },
                                )
                            }
                        }

                        Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                            when (activeTab) {
                                0 -> StageObserverScreen(
                                    engineHandle = engineHandle,
                                    activeThemeName = activeThemeName,
                                    onThemeChanged = { activeThemeName = it },
                                    onMicTrigger = { cb ->
                                        if (hasMicPermission()) sensory.toggleMicVoice(cb)
                                        else {
                                            pendingAudioForClip = false
                                            pendingMicCallback = cb
                                            audioPermLauncher.launch(Manifest.permission.RECORD_AUDIO)
                                        }
                                    },
                                    onAttachTrigger = {
                                        pendingContentMode = CONTENT_FOR_STAGE
                                        contentPickerLauncher.launch("image/*")
                                    },
                                    onScreenshotTrigger = {
                                        if (sensory.hasMediaProjection() || sensory.localSandboxCapture) {
                                            sensory.captureScreenshot()
                                        } else {
                                            pendingProjectionForLiveShare = false
                                            sensory.createMediaProjectionIntent()?.let { projectionLauncher.launch(it) } ?: sensory.captureScreenshot()
                                        }
                                    },
                                    onClipTrigger = {
                                        if (hasMicPermission()) sensory.toggleClipCapture()
                                        else { pendingAudioForClip = true; audioPermLauncher.launch(Manifest.permission.RECORD_AUDIO) }
                                    },
                                    onLiveShareTrigger = {
                                        if (sensory.isLiveSharing || sensory.hasMediaProjection() || sensory.localSandboxCapture) {
                                            sensory.toggleLiveScreenShare()
                                        } else {
                                            pendingProjectionForLiveShare = true
                                            sensory.createMediaProjectionIntent()?.let { projectionLauncher.launch(it) } ?: sensory.toggleLiveScreenShare()
                                        }
                                    },
                                )
                                1 -> ChatHistoryScreen(
                                    engineHandle = engineHandle,
                                    attachedPhoto = chatAttachedPhoto,
                                    onRequestPhotoAttach = {
                                        pendingContentMode = CONTENT_FOR_CHAT
                                        contentPickerLauncher.launch("image/*")
                                    },
                                    onClearAttachedPhoto = { chatAttachedPhoto = null },
                                    onMicDictate = { cb ->
                                        if (hasMicPermission()) {
                                            sensory.onTranscriptOverride = { spoken ->
                                                cb(spoken)
                                                sensory.onTranscriptOverride = null
                                                true
                                            }
                                            sensory.toggleMicVoice(cb)
                                        } else {
                                            pendingAudioForClip = false
                                            pendingMicCallback = cb
                                            audioPermLauncher.launch(Manifest.permission.RECORD_AUDIO)
                                        }
                                    },
                                    onVisionCaptureTrigger = {
                                        if (sensory.hasMediaProjection() || sensory.localSandboxCapture) {
                                            sensory.captureScreenshot()
                                        } else {
                                            pendingProjectionForLiveShare = false
                                            sensory.createMediaProjectionIntent()?.let { projectionLauncher.launch(it) } ?: sensory.captureScreenshot()
                                        }
                                    },
                                )
                                2 -> WardrobeStoreScreen(engineHandle = engineHandle)
                                3 -> AiHubBudgetScreen(engineHandle = engineHandle)
                                4 -> SwarmBehaviorScreen(engineHandle = engineHandle)
                                5 -> SettingsCascadeScreen(
                                    engineHandle = engineHandle,
                                    activeThemeName = activeThemeName,
                                    onThemeChanged = { activeThemeName = it },
                                )
                                6 -> LabStudioScreen(
                                    engineHandle = engineHandle,
                                    uploadedSpriteBase64 = studioUploadedSprite,
                                    onRequestSpriteUpload = {
                                        pendingContentMode = CONTENT_FOR_STUDIO
                                        contentPickerLauncher.launch("image/*")
                                    },
                                )
                                else -> OnboardingScreen(
                                    engineHandle = engineHandle,
                                    onCompleted = { activeTab = 0 },
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    private fun hasMicPermission(): Boolean =
        ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    override fun onResume() {
        super.onResume()
        if (engineHandle != 0L) {
            val ping = NativeEngine.executeRpcMap(engineHandle, "engine.ping")
            val latestTheme = ping.str("theme", activeThemeName)
            if (latestTheme.isNotBlank()) {
                activeThemeName = GhostThemeSpec.byName(latestTheme).name
            }
        }
    }

    override fun onStop() {
        NativeEngine.executeRpcMap(engineHandle, "checkpoint.save")
        super.onStop()
    }

    override fun onDestroy() {
        GhostThemeBus.unregister(themeBusListener)
        if (::sensory.isInitialized) sensory.release()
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
