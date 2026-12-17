package com.example

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToIndex
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.ChatMessage
import com.example.data.CompanionDao
import com.example.data.CompanionProfile
import com.example.data.CompanionRepository
import com.example.ui.components.AvatarSprite
import com.example.ui.components.AvatarState
import com.example.ui.components.CompanionShell
import com.example.ui.components.CompanionShellRegistry
import com.example.ui.components.overlay.CompanionTheme
import com.example.ui.components.overlay.OverlayBehaviorPillBar
import com.example.ui.components.overlay.ShellRenderState
import com.example.ui.components.overlay.ShellRenderCallbacks
import com.example.ui.components.overlay.UnifiedActionTrayContainer
import androidx.compose.ui.test.onNodeWithContentDescription
import com.example.ui.components.overlay.OverlaySpeechBubble
import com.example.ui.components.overlay.OverlayTalkPanel
import com.example.ui.screens.FullScreenGhostShellSettingsPage
import com.example.ui.screens.DashboardScreen
import com.example.ui.screens.SettingsPageActions
import com.example.ui.screens.SettingsPageUiState
import com.example.ui.theme.AvatarCompanionTheme
import com.github.takahirom.roborazzi.RobolectricDeviceQualifiers
import com.github.takahirom.roborazzi.captureRoboImage
import java.io.File
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = RobolectricDeviceQualifiers.Pixel8, sdk = [34])
class GhostShellMobileScreenshotTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    @Test
    fun daylightDefaultRespectsSavedTheme() {
        val app = org.robolectric.RuntimeEnvironment.getApplication()
        check(CompanionTheme.load(app) == CompanionTheme.GOOGLE_LIGHT)
        CompanionTheme.save(app, CompanionTheme.GOOGLE_DARK)
        check(CompanionTheme.load(app) == CompanionTheme.GOOGLE_DARK)
    }

    private class InMemoryCompanionDao(initialProfile: CompanionProfile) : CompanionDao {
        private val profileState = MutableStateFlow<CompanionProfile?>(initialProfile)
        private val messagesState = MutableStateFlow<List<ChatMessage>>(emptyList())

        override fun getProfileFlow(): Flow<CompanionProfile?> = profileState
        override suspend fun getProfileDirect(): CompanionProfile? = profileState.value
        override suspend fun insertProfile(profile: CompanionProfile) {
            profileState.value = profile
        }
        override suspend fun updateProfile(profile: CompanionProfile) {
            profileState.value = profile
        }
        override fun getChatHistoryFlow(): Flow<List<ChatMessage>> = messagesState
        override suspend fun getChatHistoryDirect(): List<ChatMessage> = messagesState.value
        override suspend fun insertChatMessage(message: ChatMessage) {
            messagesState.value = messagesState.value + message
        }
        override suspend fun clearChatHistory() {
            messagesState.value = emptyList()
        }
    }

    private fun captureAndAssertRoborazziPng(fileName: String) {
        val outFile = File("build/outputs/roborazzi/$fileName")
        outFile.parentFile?.mkdirs()
        if (System.getProperty("roborazzi.test.verify") != "true" &&
            System.getProperty("roborazzi.test.compare") != "true"
        ) {
            System.setProperty("roborazzi.test.record", "true")
        }

        composeTestRule.onRoot().captureRoboImage(filePath = outFile.path)

        assertTrue("Expected output PNG at ${outFile.absolutePath}", outFile.exists() && outFile.length() > 1024L)
        val decoded = BitmapFactory.decodeFile(outFile.absolutePath)
        assertNotNull("Decoded PNG bitmap must not be null for $fileName", decoded)
        val bmp = decoded!!
        assertTrue("Expected width > 100 for $fileName, got ${bmp.width}", bmp.width > 100)
        assertTrue("Expected height > 100 for $fileName, got ${bmp.height}", bmp.height > 100)

        val sampleStepX = (bmp.width / 96).coerceAtLeast(1)
        val sampleStepY = (bmp.height / 96).coerceAtLeast(1)
        val uniqueColors = HashSet<Int>()
        var y = 0
        while (y < bmp.height) {
            var x = 0
            while (x < bmp.width) {
                uniqueColors.add(bmp.getPixel(x, y))
                x += sampleStepX
            }
            y += sampleStepY
        }
        assertTrue("Expected rich visual variance (> 16 distinct sampled colors) in $fileName, got ${uniqueColors.size}", uniqueColors.size > 16)
    }

    @Composable
    private fun ShippedCompanionCard(
        shell: CompanionShell,
        roleBadge: String,
        subtitle: String,
        isPrimaryActive: Boolean,
        modifier: Modifier = Modifier
    ) {
        val cardShape = RoundedCornerShape(22.dp)
        Column(
            modifier = modifier
                .shadow(elevation = 14.dp, shape = cardShape, spotColor = Color.Black.copy(alpha = 0.42f))
                .clip(cardShape)
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            Color(0xE01C253B),
                            Color(0xCC141B2D)
                        )
                    )
                )
                .padding(14.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(shell.accentColor.copy(alpha = 0.18f))
                        .padding(horizontal = 8.dp, vertical = 3.dp)
                ) {
                    Text(
                        text = roleBadge,
                        color = shell.accentColor,
                        fontSize = 9.5.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1
                    )
                }
                if (isPrimaryActive) {
                    Box(
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(Color(0xFF10B981).copy(alpha = 0.22f))
                            .padding(horizontal = 7.dp, vertical = 2.5.dp)
                    ) {
                        Text(
                            text = "ACTIVE",
                            color = Color(0xFF34D399),
                            fontSize = 9.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            Box(
                modifier = Modifier
                    .size(116.dp)
                    .clip(RoundedCornerShape(20.dp))
                    .background(
                        Brush.radialGradient(
                            colors = listOf(
                                shell.accentColor.copy(alpha = 0.26f),
                                Color(0xFF0D1322)
                            )
                        )
                    ),
                contentAlignment = Alignment.Center
            ) {
                AvatarSprite(
                    state = AvatarState.IDLE,
                    characterName = shell.name,
                    shellId = shell.id,
                    animationFrame = 0,
                    sizeScale = 0.86f,
                    customFrameIndex = 1
                )
            }

            Spacer(modifier = Modifier.height(10.dp))

            Text(
                text = shell.name.substringBefore(" ("),
                color = Color(0xFFF8FAFC),
                fontSize = 15.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = subtitle,
                color = Color(0xFF94A3B8),
                fontSize = 11.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(modifier = Modifier.height(8.dp))
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(Color.White.copy(alpha = 0.06f))
                    .padding(horizontal = 10.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "${shell.deployCount} deploys",
                    color = Color(0xFFCBD5E1),
                    fontSize = 10.5.sp,
                    fontWeight = FontWeight.Medium
                )
                Text(
                    text = if (isPrimaryActive) "Deployed" else "Ready",
                    color = if (isPrimaryActive) Color(0xFF34D399) else shell.accentColor,
                    fontSize = 10.5.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }
    }

    @Test
    @Config(qualifiers = "w360dp-h800dp-xhdpi")
    fun mobile_v1_phone_navigation() {
        val assets = org.robolectric.RuntimeEnvironment.getApplication().assets
        for (art in assets.list("still-worlds").orEmpty().filter { it.endsWith(".webp") }) {
            checkNotNull(com.ghostnshell.mobile.ShellPrints.load(assets, art.removeSuffix(".webp")))
        }
        val panel = mutableStateOf("HOME")
        val repository = CompanionRepository(InMemoryCompanionDao(CompanionProfile(
            name = "GhostShell", selectedShellId = "ghostshell_shimeji", userName = "Explorer"
        )))
        composeTestRule.mainClock.autoAdvance = false
        composeTestRule.setContent {
            AvatarCompanionTheme {
                key(panel.value) { DashboardScreen(repository, initialPanel = panel.value) }
            }
        }
        fun capture(name: String) {
            composeTestRule.mainClock.advanceTimeBy(800)
            if (name in listOf("islands", "gallery", "shelldex", "egg")) {
                // Allow the asset loader on Dispatchers.IO to finish before sampling the UI.
                composeTestRule.waitUntil(5000) {
                    composeTestRule.mainClock.advanceTimeByFrame()
                    composeTestRule.onAllNodesWithContentDescription(
                        if (name == "shelldex") "GhostShell" else if (name == "egg") "Luminous Jade Egg" else "Yggdrasil Nocturne",
                        substring = true,
                    ).fetchSemanticsNodes().isNotEmpty()
                }
            }
            composeTestRule.waitForIdle()
            captureAndAssertRoborazziPng("phone_v1_$name.png")
        }
        for (name in listOf("HOME", "CHAT", "PROFILE", "CHARCARD", "SETTINGS", "LABS", "SHELLDEX")) {
            composeTestRule.runOnIdle { panel.value = name }
            capture(name.lowercase())
            if (name == "SETTINGS") {
                composeTestRule.onNodeWithText("Profile").performClick()
                capture("profile")
            }
            if (name == "SHELLDEX") {
                composeTestRule.onNodeWithContentDescription("Stage controls").assertExists()
            }
            if (name == "HOME") {
                composeTestRule.onNodeWithText("Shelldex").performClick()
                composeTestRule.mainClock.advanceTimeBy(500)
                composeTestRule.onNodeWithContentDescription("Single card view").performClick()
                capture("list")
                composeTestRule.onNodeWithContentDescription("Grid view").performClick()
                composeTestRule.mainClock.advanceTimeBy(300)
                composeTestRule.onNodeWithText("Shells").performClick()
                composeTestRule.mainClock.advanceTimeBy(500)
                composeTestRule.onNodeWithContentDescription("Next shell").performClick()
                capture("next")
                composeTestRule.onNodeWithContentDescription("Previous shell").performClick()
                composeTestRule.mainClock.advanceTimeBy(500)
                composeTestRule.onNodeWithContentDescription("Stage controls").performClick()
                capture("tools")
            }
        }
        composeTestRule.onAllNodes(androidx.compose.ui.test.hasScrollToIndexAction())[0].performScrollToIndex(0)
        composeTestRule.mainClock.advanceTimeBy(400)
        composeTestRule.onNodeWithText("Islands").performClick()
        capture("islands")
        composeTestRule.onNodeWithText("Gallery").performClick()
        capture("gallery")
        composeTestRule.onNodeWithText("+ New Egg").performClick()
        capture("egg")
    }

    @Test
    @Config(qualifiers = "w320dp-h640dp-xhdpi")
    fun mobile_v1_phone_trays() {
        val mode = mutableStateOf("")
        val profile = CompanionProfile(name = "GhostShell", selectedShellId = "ghostshell_shimeji")
        val callbacks = java.lang.reflect.Proxy.newProxyInstance(
            ShellRenderCallbacks::class.java.classLoader, arrayOf(ShellRenderCallbacks::class.java),
        ) { proxy, method, args ->
            when (method.name) {
                "equals" -> return@newProxyInstance proxy === args?.firstOrNull()
                "hashCode" -> return@newProxyInstance System.identityHashCode(proxy)
                "toString" -> return@newProxyInstance "Tray test"
                "onSettingsIconClick" -> mode.value = "SETTINGS"
                "onVisionIconClick" -> mode.value = "VISION"
            }
            null
        } as ShellRenderCallbacks
        composeTestRule.mainClock.autoAdvance = false
        composeTestRule.setContent {
            AvatarCompanionTheme(theme = CompanionTheme.GOOGLE_DARK) {
                Box(Modifier.fillMaxSize().background(Brush.verticalGradient(
                    listOf(Color(0xFF393F6A), Color(0xFF997B93), Color(0xFF172638))
                )), contentAlignment = Alignment.Center) {
                    val state = ShellRenderState(
                        theme = CompanionTheme.GOOGLE_DARK, profile = profile, characterName = "GhostShell",
                        avatarState = com.example.ui.components.AvatarState.IDLE, walkFrame = 0, walkingDirection = 1,
                        isDragging = false, showMenu = true, showTray = mode.value.isNotEmpty(), activeSubmenu = "",
                        showBubble = false, bubbleSpeechText = "", isBubbleCollapsed = false, isSnoozed = false,
                        showSnoozePill = false, isVisionActive = false, isChillMode = false, isTelemetryEnabled = false,
                        muteLevel = "None", loadingBrainSpeech = false, attachedImageBitmap = null,
                        windowState = com.example.tinyavatar.TinyAvatar.WindowComposeState(),
                        currentX = 0, currentY = 0, lastAppliedX = 0, lastAppliedY = 0, chatInputText = "",
                        trayMode = mode.value,
                    )
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        val context = androidx.compose.ui.platform.LocalContext.current
                        val sprite = androidx.compose.runtime.remember {
                            context.assets.open("characters/ghostshell/preview.png").use { BitmapFactory.decodeStream(it).asImageBitmap() }
                        }
                        androidx.compose.foundation.Image(sprite, state.characterName, Modifier.size(64.dp))
                        UnifiedActionTrayContainer(state, callbacks, isOnRightHalf = false, includeTooltipHeadroom = false)
                    }
                }
            }
        }
        for ((label, name) in listOf("Talk" to "tray", "Vision" to "vision", "Controls" to "controls")) {
            composeTestRule.mainClock.advanceTimeBy(450)
            if (name != "tray") composeTestRule.onNodeWithContentDescription(label).performClick()
            composeTestRule.mainClock.advanceTimeBy(450)
            composeTestRule.waitForIdle()
            captureAndAssertRoborazziPng("phone_v1_$name.png")
        }
    }

    @Test
    fun mobile_v1_companion_cards() {
        composeTestRule.mainClock.autoAdvance = false
        val ghostShell = CompanionShellRegistry.find("ghostshell")
        val vesperShell = CompanionShellRegistry.find("vesper_shimeji")
        val kaoriShell = CompanionShellRegistry.find("kaori_shimeji")
        val orbiPinkShell = CompanionShellRegistry.find("orbi_pink_shimeji")

        composeTestRule.setContent {
            AvatarCompanionTheme(theme = CompanionTheme.GOOGLE_DARK) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                colors = listOf(
                                    Color(0xFF080C16),
                                    Color(0xFF10182B),
                                    Color(0xFF0A0F1D)
                                )
                            )
                        )
                        .padding(horizontal = 18.dp, vertical = 22.dp),
                    verticalArrangement = Arrangement.SpaceBetween
                ) {
                    Column {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(
                                    text = "GhostShell",
                                    color = Color(0xFFF8FAFC),
                                    fontSize = 22.sp,
                                    fontWeight = FontWeight.ExtraBold
                                )
                                Text(
                                    text = "Original Companion Wardrobe • Liquid Glass",
                                    color = Color(0xFF94A3B8),
                                    fontSize = 12.sp
                                )
                            }
                            Box(
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .background(Color(0xFF37B396).copy(alpha = 0.20f))
                                    .padding(horizontal = 12.dp, vertical = 6.dp)
                            ) {
                                Text(
                                    text = "60 FPS • Core 4",
                                    color = Color(0xFF34D399),
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(18.dp))

                        Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(14.dp)
                            ) {
                                ShippedCompanionCard(
                                    shell = ghostShell,
                                    roleBadge = "MECH PILOT",
                                    subtitle = "29 Actions • Cockpit Sync",
                                    isPrimaryActive = true,
                                    modifier = Modifier.weight(1f)
                                )
                                ShippedCompanionCard(
                                    shell = vesperShell,
                                    roleBadge = "SORCERESS",
                                    subtitle = "Astral Nova • Living Light",
                                    isPrimaryActive = false,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(14.dp)
                            ) {
                                ShippedCompanionCard(
                                    shell = kaoriShell,
                                    roleBadge = "KOI MYSTIC",
                                    subtitle = "Koi Blaze • Ember Spirit",
                                    isPrimaryActive = false,
                                    modifier = Modifier.weight(1f)
                                )
                                ShippedCompanionCard(
                                    shell = orbiPinkShell,
                                    roleBadge = "ORB MASCOT",
                                    subtitle = "Alpha Bounce • Snow Flurry",
                                    isPrimaryActive = false,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .shadow(12.dp, RoundedCornerShape(20.dp), spotColor = Color.Black.copy(alpha = 0.4f))
                            .clip(RoundedCornerShape(20.dp))
                            .background(Color(0xD91A2236))
                            .padding(horizontal = 16.dp, vertical = 14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = "System Overlay Pass-Through",
                                color = Color(0xFFF1F5F9),
                                fontSize = 13.5.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = "Zero borders • Living Light • Local-first privacy",
                                color = Color(0xFF94A3B8),
                                fontSize = 11.sp
                            )
                        }
                        Box(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(Color(0xFF37B396))
                                .padding(horizontal = 14.dp, vertical = 8.dp)
                        ) {
                            Text(
                                text = "Deploy",
                                color = Color(0xFF061310),
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }

        composeTestRule.mainClock.advanceTimeBy(300L)
        captureAndAssertRoborazziPng("mobile_v1_companion_cards.png")
    }

    @Test
    fun mobile_v1_chat_and_input() {
        composeTestRule.mainClock.autoAdvance = false

        composeTestRule.setContent {
            AvatarCompanionTheme(theme = CompanionTheme.GOOGLE_DARK) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                colors = listOf(
                                    Color(0xFF0A0F1E),
                                    Color(0xFF131D35),
                                    Color(0xFF090D18)
                                )
                            )
                        )
                        .padding(horizontal = 20.dp, vertical = 24.dp)
                ) {
                    Column(
                        modifier = Modifier.fillMaxSize(),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(18.dp))
                                .background(Color(0xCC182238))
                                .padding(horizontal = 16.dp, vertical = 12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(
                                    text = "Floating Mobile Overlay",
                                    color = Color(0xFFF8FAFC),
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = "Speech Modal (L2) + Whisper Input Bar (L5)",
                                    color = Color(0xFF94A3B8),
                                    fontSize = 11.5.sp
                                )
                            }
                            Box(
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .background(Color(0xFF8AB4F8).copy(alpha = 0.2f))
                                    .padding(horizontal = 10.dp, vertical = 4.dp)
                            ) {
                                Text(
                                    text = "Pass-Through",
                                    color = Color(0xFF8AB4F8),
                                    fontSize = 10.5.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }

                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OverlaySpeechBubble(
                                visible = true,
                                text = "Neural sync locked at `60 FPS`! Ready to summarize notifications or keep quiet watch on your home screen, **Explorer**.",
                                onClose = {},
                                theme = CompanionTheme.GOOGLE_DARK,
                                tailOffsetDp = 0f,
                                isTailOnTop = false,
                                isPairedWithTalk = false,
                                onReply = {}
                            )

                            Box(
                                modifier = Modifier
                                    .size(144.dp)
                                    .clip(CircleShape)
                                    .background(
                                        Brush.radialGradient(
                                            colors = listOf(
                                                Color(0xFF37B396).copy(alpha = 0.28f),
                                                Color.Transparent
                                            )
                                        )
                                    ),
                                contentAlignment = Alignment.Center
                            ) {
                                AvatarSprite(
                                    state = AvatarState.IDLE,
                                    characterName = "GhostShell",
                                    shellId = "ghostshell_shimeji",
                                    animationFrame = 0,
                                    sizeScale = 1.05f,
                                    customFrameIndex = 1
                                )
                            }

                            Spacer(modifier = Modifier.height(6.dp))

                            OverlayTalkPanel(
                                chatInputText = "Check today's build status and stay in Balanced cadence",
                                onChatInputChange = {},
                                loadingBrainSpeech = false,
                                onSayClicked = {},
                                onMicClicked = {},
                                onAttachClicked = {},
                                attachedImageBitmap = null,
                                onRemoveAttachmentClicked = {},
                                theme = CompanionTheme.GOOGLE_DARK,
                                characterName = "GhostShell",
                                isVoiceListening = false
                            )
                        }

                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OverlayBehaviorPillBar(
                                currentCadence = "Bal",
                                onCadenceSelected = {},
                                onTalkClicked = {},
                                theme = CompanionTheme.GOOGLE_DARK
                            )
                            Text(
                                text = "Tap companion to toggle Wing • Drag to floor or walls",
                                color = Color(0xFF64748B),
                                fontSize = 11.sp
                            )
                        }
                    }
                }
            }
        }

        composeTestRule.mainClock.advanceTimeBy(350L)
        captureAndAssertRoborazziPng("mobile_v1_chat_and_input.png")
    }

    @Test
    fun mobile_v1_settings() {
        composeTestRule.mainClock.autoAdvance = false

        val initialProfile = CompanionProfile(
            id = 1,
            name = "GhostShell",
            themeSelection = 0,
            selectedShellId = "ghostshell_shimeji",
            userName = "Explorer",
            userPriorities = "Deep focus coding, clean architecture & battery-aware sensory"
        )
        val repository = CompanionRepository(InMemoryCompanionDao(initialProfile))
        val settingsState = SettingsPageUiState(
            profile = initialProfile,
            theme = CompanionTheme.GOOGLE_DARK,
            activeScale = 0.50f,
            isChillAutoMode = true,
            charNameInput = "GhostShell",
            userNameInput = "Explorer",
            userPrioritiesInput = "Deep focus coding, clean architecture & battery-aware sensory",
            isShellTelemetryEnabled = true,
            isDocked = false,
            physicsFps = 60,
            companionMuteLevel = "BALANCED",
            companionBubbleStyle = "COMPACT_BADGE",
            isTinyAvatarRunning = true,
            isLightingEnabled = true,
            activePanel = "SETTINGS"
        )

        composeTestRule.setContent {
            AvatarCompanionTheme(theme = CompanionTheme.GOOGLE_DARK) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color(0xFF141824))
                ) {
                    FullScreenGhostShellSettingsPage(
                        state = settingsState,
                        actions = SettingsPageActions(),
                        repository = repository,
                        modifier = Modifier.fillMaxSize()
                    )
                }
            }
        }

        composeTestRule.mainClock.advanceTimeBy(300L)
        captureAndAssertRoborazziPng("mobile_v1_settings.png")
    }
}
