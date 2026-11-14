package com.ghostnshell

import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.Color as AndroidColor
import android.view.Gravity
import android.view.View
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChatBubble
import androidx.compose.material.icons.rounded.Checkroom
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Layers
import androidx.compose.material.icons.rounded.Savings
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.test.hasScrollToIndexAction
import androidx.compose.ui.test.hasScrollToKeyAction
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToIndex
import androidx.compose.ui.test.performScrollToKey
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.ghostnshell.engine.ShellRecord
import com.ghostnshell.engine.numInt
import com.ghostnshell.overlay.OverlayNotificationBubbleView
import com.ghostnshell.overlay.OverlaySpeechBubbleController
import com.ghostnshell.overlay.OverlayTrayBuilder
import com.ghostnshell.overlay.OverlayVectorIcons
import com.ghostnshell.overlay.ShellOverlayView
import com.ghostnshell.overlay.SpriteAssetRenderer
import com.ghostnshell.ui.AiHubBudgetScreen
import com.ghostnshell.ui.ChatHistoryScreen
import com.ghostnshell.ui.GhostGlassPalette
import com.ghostnshell.ui.GhostLiquidGlassTheme
import com.ghostnshell.ui.GhostMobileShellScaffold
import com.ghostnshell.ui.GhostMobileTab
import com.ghostnshell.ui.GhostThemeSpec
import com.ghostnshell.ui.GlassPillButton
import com.ghostnshell.ui.HD2DStageCatalog
import com.ghostnshell.ui.HubSubSection
import com.ghostnshell.ui.LiquidGlassCard
import com.ghostnshell.ui.LocalGhostTheme
import com.github.takahirom.roborazzi.RobolectricDeviceQualifiers
import com.github.takahirom.roborazzi.captureRoboImage
import java.io.File
import java.nio.file.Files
import java.util.concurrent.TimeUnit
import org.junit.After
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowLooper
import org.robolectric.shadows.ShadowSettings
import org.robolectric.shadows.ShadowTrace

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = RobolectricDeviceQualifiers.Pixel8, sdk = [34])
class GhostNShellVisualScreenshotTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    private val activeHandles = ArrayList<Long>()

    @Before
    fun setUp() {
        ShadowTrace.reset()
        NativeEngine.forceManagedRuntime = true
        ShadowSettings.setCanDrawOverlays(true)
    }

    @After
    fun tearDown() {
        for (h in activeHandles) {
            NativeEngine.destroy(h)
        }
        activeHandles.clear()
        NativeEngine.forceManagedRuntime = false
        ShadowTrace.reset()
    }

    private fun createSeededShippedRuntime(
        width: Int = 1080,
        height: Int = 2400,
    ): Long {
        val tempDir = Files.createTempDirectory("gns_v2_visual_").toFile().apply { deleteOnExit() }
        val h = NativeEngine.create(width = width, height = height, dataDir = tempDir, spawnDefaults = false)
        activeHandles.add(h)

        val rt = NativeEngine.getManagedRuntime(h)!!
        val shippedPriorityOrder = listOf(
            "ghostshell" to 520_000L,
            "vesper" to 440_000L,
            "antigravity_ta_24fps" to 388_000L,
            "kaori" to 312_000L,
            "orbi_navy" to 248_000L,
            "pip" to 194_000L,
            "antigravity_witch_24fps" to 176_000L,
            "aria" to 158_000L,
            "ignis" to 142_000L,
            "orbi_pink" to 124_000L,
            "cyra" to 96_000L,
            "ghostshell_ghost" to 88_000L,
        )
        val snapshot = LinkedHashMap(rt.catalog)
        rt.catalog.clear()
        for ((sid, dlCount) in shippedPriorityOrder) {
            val base: ShellRecord = snapshot[sid] ?: continue
            rt.catalog[sid] = base.copy(downloadCount = dlCount)
        }
        rt.sim.knownCatalogIds = rt.catalog.keys
        return h
    }

    @Composable
    private fun GhostNShellMobileStudioFrame(
        themeName: String = "Obsidian",
        selectedTabIndex: Int,
        content: @Composable () -> Unit,
    ) {
        val navTabs = listOf(
            "Stage" to Icons.Rounded.Layers,
            "Chat" to Icons.Rounded.ChatBubble,
            "Wardrobe" to Icons.Rounded.Checkroom,
            "AI Hub" to Icons.Rounded.Savings,
            "Swarm" to Icons.Rounded.Groups,
            "Cascade" to Icons.Rounded.Tune,
        )

        GhostLiquidGlassTheme(themeName = themeName) {
            val spec = GhostThemeSpec.byName(themeName)
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(
                                spec.bgDeep,
                                spec.ambientGlowA.copy(alpha = 0.22f),
                                spec.bgDeep,
                            ),
                        ),
                    ),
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
                                    text = "Liquid-Glass Mobile Companion Studio  |  $themeName",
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
                                selected = selectedTabIndex == idx,
                                onClick = {},
                            )
                        }
                    }

                    Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                        content()
                    }
                }
            }
        }
    }

    @Composable
    private fun ShippedOriginalsStageStrip() {
        val context = LocalContext.current
        val theme = LocalGhostTheme.current
        val spriteLoader = remember(context) { SpriteAssetRenderer(context.applicationContext) }
        val sixOriginals = remember {
            listOf(
                "ghostshell" to "GhostShell",
                "vesper" to "Vesper",
                "antigravity_ta_24fps" to "Cyber TA",
                "kaori" to "Kaori",
                "orbi_navy" to "Orbi Navy",
                "pip" to "Pip",
            )
        }

        LiquidGlassCard(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 6.dp),
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "Active Stage & Shipped Originals",
                        color = GhostGlassPalette.TextPrimary,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = "6 Core Shells • 60 FPS",
                        color = theme.accentSecondary,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Medium,
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    for ((sid, shortLabel) in sixOriginals) {
                        val bmp = remember(sid) { spriteLoader.loadPreviewBitmap(sid) }
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(3.dp),
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(44.dp)
                                    .clip(RoundedCornerShape(13.dp))
                                    .background(theme.cardElevated),
                                contentAlignment = Alignment.Center,
                            ) {
                                if (bmp != null) {
                                    Image(
                                        bitmap = bmp.asImageBitmap(),
                                        contentDescription = shortLabel,
                                        modifier = Modifier.size(36.dp),
                                    )
                                }
                            }
                            Text(
                                text = shortLabel,
                                color = GhostGlassPalette.TextSecondary,
                                fontSize = 9.5.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }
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

        val sampleStepX = (bmp.width / 32).coerceAtLeast(1)
        val sampleStepY = (bmp.height / 32).coerceAtLeast(1)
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
        assertTrue(
            "Expected rich visual pixel variance (> 16 distinct sampled colors) in $fileName, got ${uniqueColors.size}",
            uniqueColors.size > 16,
        )
    }

    @Test
    fun mobile_v2_hub_wardrobe() {
        composeTestRule.mainClock.autoAdvance = false
        val h = createSeededShippedRuntime()
        NativeEngine.spawnCompanion(h, 1, 300f, 1960f, "ghostshell")
        NativeEngine.spawnCompanion(h, 2, 740f, 1960f, "vesper")

        composeTestRule.setContent {
            GhostLiquidGlassTheme(themeName = "Obsidian") {
                GhostMobileShellScaffold(
                    engineHandle = h,
                    activeThemeName = "Obsidian",
                    onThemeChanged = {},
                    activeTab = GhostMobileTab.WARDROBE,
                    onSelectTab = {},
                    hubSubSection = HubSubSection.CASCADE,
                    onSelectHubSubSection = {},
                )
            }
        }

        composeTestRule.mainClock.advanceTimeBy(300L)
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithText("Wardrobe").assertExists()
        composeTestRule.onNodeWithText("Stage").assertExists()

        captureAndAssertRoborazziPng("mobile_v2_hub_wardrobe.png")
    }

    @Test
    fun mobile_v2_settings() {
        // Keep autoAdvance = true so verticalScroll's animateScrollBy completes immediately without spinning
        composeTestRule.mainClock.autoAdvance = true
        val h = createSeededShippedRuntime()
        NativeEngine.spawnCompanion(h, 1, 320f, 1960f, "ghostshell")
        NativeEngine.executeRpcMap(
            h,
            "engine.set_performance_mode",
            mapOf("mode" to "Balanced", "lighting_enabled" to true, "hardware_boost" to true),
        )
        NativeEngine.executeRpcMap(
            h,
            "settings.update_cascade",
            mapOf("local_sandbox_capture" to true, "hover_modal_enabled" to true),
        )

        composeTestRule.setContent {
            GhostLiquidGlassTheme(themeName = "Obsidian") {
                GhostMobileShellScaffold(
                    engineHandle = h,
                    activeThemeName = "Obsidian",
                    onThemeChanged = {},
                    activeTab = GhostMobileTab.HUB,
                    onSelectTab = {},
                    hubSubSection = HubSubSection.CASCADE,
                    onSelectHubSubSection = {},
                )
            }
        }

        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithText("Download Gemma 2B").performScrollTo()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithText("Hub").assertExists()

        captureAndAssertRoborazziPng("mobile_v2_settings.png")
    }

    @Test
    fun mobile_v2_chat_and_budget() {
        composeTestRule.mainClock.autoAdvance = false
        val h = createSeededShippedRuntime()
        val cid1 = NativeEngine.executeRpcMap(h, "engine.spawn_companion", mapOf("shell_id" to "ghostshell")).numInt("companion_id", 1)

        val rt = NativeEngine.getManagedRuntime(h)!!
        rt.aiBudget.importBudgetState(hardCap = 10.00, spend = 2.40, fallbacks = 3L)
        rt.recordChatMessage(
            role = "user",
            author = "Explorer",
            shellId = "ghostshell",
            companionId = cid1,
            text = "Check CI status & keep spend inside $10 cap.",
        )
        rt.recordChatMessage(
            role = "assistant",
            author = "GhostShell",
            shellId = "ghostshell",
            companionId = cid1,
            text = "All 14 Rust & Android suites green! Spend is $2.40 ($7.60 left) — idle banter routed to Gemma-4B.",
        )

        composeTestRule.setContent {
            GhostLiquidGlassTheme(themeName = "Obsidian") {
                GhostMobileShellScaffold(
                    engineHandle = h,
                    activeThemeName = "Obsidian",
                    onThemeChanged = {},
                    activeTab = GhostMobileTab.CHAT,
                    onSelectTab = {},
                    hubSubSection = HubSubSection.BUDGET,
                    onSelectHubSubSection = {},
                )
            }
        }

        val deadline = System.currentTimeMillis() + 3_000L
        while (System.currentTimeMillis() < deadline) {
            ShadowLooper.idleMainLooper(50, TimeUnit.MILLISECONDS)
            composeTestRule.mainClock.advanceTimeBy(100L)
            val loadedChat = composeTestRule.onAllNodesWithText("All 14 Rust", substring = true).fetchSemanticsNodes().isNotEmpty() ||
                composeTestRule.onAllNodesWithText("Check CI status", substring = true).fetchSemanticsNodes().isNotEmpty()
            val loadedBudget = composeTestRule.onAllNodesWithText("Spent: \$2.40", substring = true).fetchSemanticsNodes().isNotEmpty()
            if (loadedChat && loadedBudget) break
            Thread.sleep(30L)
        }
        composeTestRule.onAllNodes(hasScrollToIndexAction())[0].performScrollToIndex(1)
        composeTestRule.mainClock.advanceTimeBy(250L)
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithText("Chat").assertExists()

        captureAndAssertRoborazziPng("mobile_v2_chat_and_budget.png")
    }

    @Test
    fun mobile_v2_overlay_tray() {
        composeTestRule.mainClock.autoAdvance = false
        val h = createSeededShippedRuntime(width = 1080, height = 2280)
        val cid1 = NativeEngine.executeRpcMap(
            h,
            "engine.spawn_companion",
            mapOf("shell_id" to "ghostshell", "x" to 250.0, "y" to 1240.0),
        ).numInt("companion_id", 1)
        val cid2 = NativeEngine.executeRpcMap(
            h,
            "engine.spawn_companion",
            mapOf("shell_id" to "vesper", "x" to 830.0, "y" to 1710.0),
        ).numInt("companion_id", 2)
        NativeEngine.executeRpcMap(
            h,
            "ui.companion_control",
            mapOf("companion_id" to cid1, "command" to "set_size", "size_scale" to 0.85),
        )
        NativeEngine.executeRpcMap(
            h,
            "ui.companion_control",
            mapOf("companion_id" to cid2, "command" to "set_size", "size_scale" to 0.72),
        )
        NativeEngine.spawnItem(h, 1, 0, 520f, 1520f)
        NativeEngine.tick(h, 1f / 60f)

        composeTestRule.setContent {
            GhostLiquidGlassTheme(themeName = "Obsidian") {
                AndroidView(
                    modifier = Modifier.fillMaxSize(),
                    factory = { ctx: Context ->
                        val dp = ctx.resources.displayMetrics.density.coerceAtLeast(1f)
                        val rootCanvas = FrameLayout(ctx)

                        val backdropImg = ImageView(ctx).apply {
                            scaleType = ImageView.ScaleType.CENTER_CROP
                            setImageBitmap(HD2DStageCatalog.renderWallpaperBitmap("cyber_nexus", 540, 1200))
                        }
                        rootCanvas.addView(
                            backdropImg,
                            FrameLayout.LayoutParams(
                                FrameLayout.LayoutParams.MATCH_PARENT,
                                FrameLayout.LayoutParams.MATCH_PARENT,
                            ),
                        )

                        val topStatusPill = LinearLayout(ctx).apply {
                            orientation = LinearLayout.HORIZONTAL
                            gravity = Gravity.CENTER_VERTICAL
                            background = OverlayVectorIcons.glassCardBackground(
                                OverlayVectorIcons.DARK_SURFACE,
                                20f * dp,
                            )
                            val ph = (14 * dp).toInt()
                            val pv = (9 * dp).toInt()
                            setPadding(ph, pv, ph, pv)
                            addView(
                                TextView(ctx).apply {
                                    text = "GhostShell 2.0 Overlay  •  API 34 Pass-Through  •  60 FPS"
                                    setTextColor(AndroidColor.rgb(241, 245, 249))
                                    textSize = 11.5f
                                },
                            )
                        }
                        rootCanvas.addView(
                            topStatusPill,
                            FrameLayout.LayoutParams(
                                FrameLayout.LayoutParams.WRAP_CONTENT,
                                FrameLayout.LayoutParams.WRAP_CONTENT,
                                Gravity.TOP or Gravity.CENTER_HORIZONTAL,
                            ).apply {
                                topMargin = (20 * dp).toInt()
                            },
                        )

                        val stageView = ShellOverlayView(ctx, h, isObserverMode = true).apply {
                            syncFromEngine()
                        }
                        rootCanvas.addView(
                            stageView,
                            FrameLayout.LayoutParams(
                                FrameLayout.LayoutParams.MATCH_PARENT,
                                FrameLayout.LayoutParams.MATCH_PARENT,
                            ),
                        )

                        val speechBubble = OverlaySpeechBubbleController(
                            context = ctx,
                            dp = dp,
                            onOpenReply = {},
                            onDismiss = {},
                        )
                        speechBubble.applyTheme("Obsidian")
                        speechBubble.showOrUpdateSpeech(
                            authorName = "GhostShell",
                            speechText = "All tests green! Tap a wing tile or reply below.",
                            showReplyPill = true,
                        )
                        speechBubble.setReplyPillExpanded(true)
                        speechBubble.configurePlacement(
                            bubbleLeftPx = (22 * dp).toInt(),
                            bubbleWidthPx = (232 * dp).toInt(),
                            mascotCenterXPx = 250f,
                            showBeak = true,
                            flippedBelow = false,
                            showReplyPill = true,
                        )
                        rootCanvas.addView(
                            speechBubble.root,
                            FrameLayout.LayoutParams(
                                FrameLayout.LayoutParams.WRAP_CONTENT,
                                FrameLayout.LayoutParams.WRAP_CONTENT,
                                Gravity.TOP or Gravity.START,
                            ).apply {
                                marginStart = (22 * dp).toInt()
                                topMargin = (268 * dp).toInt()
                            },
                        )

                        val tray = OverlayTrayBuilder.buildExpandableTray(
                            context = ctx,
                            dp = dp,
                            mentionCandidatesProvider = { listOf("ghostshell", "vesper", "kaori") },
                        )
                        tray.setWingSide(false)
                        tray.setExpandedModeUi("settings")
                        tray.updateCompanionToggleStates(true, true, false, false, "Obsidian")
                        tray.updateTalkUnreadBadge(2)
                        tray.root.visibility = View.VISIBLE
                        rootCanvas.addView(
                            tray.root,
                            FrameLayout.LayoutParams(
                                FrameLayout.LayoutParams.WRAP_CONTENT,
                                FrameLayout.LayoutParams.WRAP_CONTENT,
                                Gravity.TOP or Gravity.START,
                            ).apply {
                                marginStart = (158 * dp).toInt()
                                topMargin = (392 * dp).toInt()
                            },
                        )

                        val (notifBubble: OverlayNotificationBubbleView, countBadge) =
                            OverlayTrayBuilder.buildNotificationBubble(ctx, dp) {}
                        countBadge.text = "2"
                        notifBubble.visibility = View.VISIBLE
                        rootCanvas.addView(
                            notifBubble,
                            FrameLayout.LayoutParams(
                                FrameLayout.LayoutParams.WRAP_CONTENT,
                                FrameLayout.LayoutParams.WRAP_CONTENT,
                                Gravity.TOP or Gravity.START,
                            ).apply {
                                marginStart = (296 * dp).toInt()
                                topMargin = (576 * dp).toInt()
                            },
                        )

                        tray.chatRow.visibility = View.VISIBLE
                        tray.syncDraftInput("Keep Living Light on Balanced while I review PRs")
                        rootCanvas.addView(
                            tray.chatRow,
                            FrameLayout.LayoutParams(
                                (372 * dp).toInt(),
                                FrameLayout.LayoutParams.WRAP_CONTENT,
                                Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL,
                            ).apply {
                                bottomMargin = (24 * dp).toInt()
                            },
                        )

                        rootCanvas
                    },
                )
            }
        }

        ShadowLooper.idleMainLooper(500, TimeUnit.MILLISECONDS)
        composeTestRule.mainClock.advanceTimeBy(350L)
        ShadowLooper.idleMainLooper(500, TimeUnit.MILLISECONDS)
        composeTestRule.waitForIdle()

        captureAndAssertRoborazziPng("mobile_v2_overlay_tray.png")
    }
}
