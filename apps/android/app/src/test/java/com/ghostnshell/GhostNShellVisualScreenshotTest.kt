package com.ghostnshell

import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.assertIsOff
import androidx.compose.ui.test.assertIsOn
import androidx.compose.ui.test.assertIsSelected
import com.ghostnshell.mobile.PhoneControl
import android.graphics.drawable.InsetDrawable
import android.graphics.drawable.GradientDrawable
import androidx.compose.ui.graphics.toArgb
import com.ghostnshell.mobile.FloatingChrome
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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.test.hasScrollToIndexAction
import androidx.compose.ui.test.hasScrollToKeyAction
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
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
import com.ghostnshell.overlay.GhostOverlayService
import com.ghostnshell.overlay.OverlayTrayWidgets
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import androidx.compose.ui.test.swipe
import androidx.compose.ui.geometry.Offset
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
class GhostNShellVisualScreenshotTest : EngineFixtureTest() {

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
        // The test clock does not advance background WebP decoding. Warm the same cache the grid uses.
        val assets = org.robolectric.RuntimeEnvironment.getApplication().assets
        for (id in listOf("ghostshell", "ghostshell_ghost", "vesper", "antigravity_ta_24fps", "kaori", "orbi_navy", "starlight_witch")) {
            val print = checkNotNull(com.ghostnshell.mobile.ShellPrints.edition(assets, id))
            checkNotNull(com.ghostnshell.mobile.ShellPrints.load(assets, print.getString("art")))
        }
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

    @Test
    @Config(qualifiers = "w720dp-h800dp-xhdpi")
    fun mobile_v2_still_worlds() {
        val context = org.robolectric.RuntimeEnvironment.getApplication()
        val rows = listOf(
            listOf("kaori", "ignis", "vesper", "ghostshell_ghost", "mother"),
            listOf("ghostshell", "cyber_ta", "aria", "starlight_witch", "antigravity"),
            listOf("viper", "orbi_pink", "orbi_navy", "cyra", "kaajal"),
        )
        val catalog = com.ghostnshell.engine.ShellCatalogData.createAvailableShells(context).associateBy {
            com.ghostnshell.engine.ShellCatalogData.normalizeShellId(it.id)
        }
        val packaged = com.ghostnshell.engine.ShellCatalogData.availableShellIds(context)
        val candidates = catalog.values.map { it.toMap() + ("assets_available" to false) } +
            listOf(mapOf("id" to "missing_scene", "assets_available" to false),
                mapOf("id" to "studio_shell", "assets_available" to true))
        val visible = candidates.filter { com.ghostnshell.engine.ShellCatalogData.isRenderable(it, packaged) }
        val expected = rows.flatten().toSet() + setOf("nightlight_pastoral_hd", "milk_pastoral_hd", "studio_shell")
        val ids = visible.map { com.ghostnshell.engine.ShellCatalogData.normalizeShellId(it["id"].toString()) }
        assertTrue(ids.size == expected.size && ids.toSet() == expected && ids.last() == "studio_shell")
        val renderer = SpriteAssetRenderer(context)
        val previews = rows.flatten().associateWith { id ->
            val record = catalog.getValue(id)
            val print = checkNotNull(com.ghostnshell.mobile.ShellPrints.edition(context.assets, record.id))
            val bitmap = checkNotNull(com.ghostnshell.mobile.ShellPrints.load(context.assets, print.getString("art")))
            assertTrue("Expected a portrait for $id", bitmap.height > bitmap.width)
            checkNotNull(renderer.loadPreviewBitmap(record.id)).asImageBitmap()
        }
        composeTestRule.setContent {
            Column(Modifier.fillMaxSize().background(Color(0xff12192c)).padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterVertically)) {
                for (row in rows) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        for (id in row) {
                            val record = catalog.getValue(id)
                            val title = com.ghostnshell.ui.MobileUiFormatters.formatShellDisplay(
                                record.id, record.name, record.category, record.downloadCount).cleanTitle
                            com.ghostnshell.mobile.ShellPrint(id, title, previews[id], Modifier.weight(1f))
                        }
                    }
                }
            }
        }
        captureAndAssertRoborazziPng("mobile_v2_prints.png")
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

        val root = if (fileName.startsWith("phone_v2_growth_") || fileName in setOf("phone_v2_details.png", "phone_v2_cardback.png",
                "phone_v2_panorama.png", "phone_v2_credits.png")) {
            composeTestRule.onNode(androidx.compose.ui.test.isDialog())
        } else composeTestRule.onRoot()
        root.captureRoboImage(filePath = outFile.path)

        assertTrue("Expected output PNG at ${outFile.absolutePath}", outFile.exists() && outFile.length() > 1024L)
        val decoded = BitmapFactory.decodeFile(outFile.absolutePath)
        assertNotNull("Decoded PNG bitmap must not be null for $fileName", decoded)
        val bmp = decoded!!
        assertTrue("Expected width > 100 for $fileName, got ${bmp.width}", bmp.width > 100)
        assertTrue("Expected height > 100 for $fileName, got ${bmp.height}", bmp.height > 100)

        if (fileName == "phone_v2_cardback.png") {
            // Sample the engraving itself, excluding the number, logo, and controls.
            val center = HashSet<Int>()
            for (y in bmp.height / 3 until bmp.height * 2 / 3 step 8) {
                for (x in bmp.width / 5 until bmp.width * 4 / 5 step 8) center.add(bmp.getPixel(x, y))
            }
            assertTrue("The Eclipse artwork must be visible", center.size > 32)
        }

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
    fun studioStarterUsesTheShippedPilotStrip() {
        val bytes = org.robolectric.RuntimeEnvironment.getApplication().assets
            .open(com.ghostnshell.ui.PILOT_STRIP).use { it.readBytes() }
        val preview = checkNotNull(com.ghostnshell.ui.previewFrames(bytes))
        assertTrue(preview.frames.size == 24)
        assertTrue(preview.frames.all { it.width == it.height && it.width == 256 })
        assertTrue(preview.digest == com.ghostnshell.ui.sha256Hex(bytes))
    }

    @Test
    @Config(qualifiers = "w360dp-h800dp-xhdpi")
    fun cardBackSettings() {
        val h = createSeededShippedRuntime(720, 1600)
        val prefs = org.robolectric.RuntimeEnvironment.getApplication().getSharedPreferences("shelldex", Context.MODE_PRIVATE)
        composeTestRule.setContent {
            GhostLiquidGlassTheme(themeName = "Obsidian") {
                Box(Modifier.fillMaxSize().background(LocalGhostTheme.current.bgDeep)) {
                    com.ghostnshell.ui.SettingsCascadeScreen(engineHandle = h, activeThemeName = "Obsidian")
                }
            }
        }
        fun option(title: String) = composeTestRule.onNodeWithText(title)
        option("Eclipse").assertIsSelected()
        option("Catch the light").performScrollTo().assertIsOn()
        option("Pearl").performClick().assertIsSelected()
        option("Catch the light").performClick().assertIsOff()
        assertTrue(prefs.getString("cardBack", null) == "Pearl")
        assertTrue(!prefs.getBoolean("catchLight", true))
        // The card menu can change both values while this page is still open.
        prefs.edit().putString("cardBack", "Riemann").putBoolean("catchLight", true).apply()
        option("Riemann").assertIsSelected()
        option("Catch the light").assertIsOn()
        captureAndAssertRoborazziPng("phone_v2_settings_backs.png")
        option("Movement & physics").performScrollTo().performClick()
        option("Gravity").assertExists()
        option("Movement & physics").performClick()
        option("Eclipse").performClick().assertIsSelected()
    }

    @Test
    @Config(qualifiers = "w320dp-h640dp-xhdpi")
    fun mobile_v2_compact_card_tray() {
        val id = "ghostshell"
        val chrome = com.ghostnshell.mobile.FloatingChrome.Night
        composeTestRule.setContent {
            val shelf = com.ghostnshell.mobile.rememberStyleShelf(listOf(id), id)
            com.ghostnshell.mobile.ExpandedDeck(shelf, id, "GhostShell", chrome, {}, {},
                print = { _, modifier, face, tilt, expanded ->
                    com.ghostnshell.mobile.ShellPrint(id, "GhostShell · Lantern", null,
                        modifier, face, tilt = tilt, expanded = expanded)
                }) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                    com.ghostnshell.mobile.DeployAction(chrome, false, Modifier.weight(1f), compact = true) {}
                    com.ghostnshell.mobile.CircleAction(Icons.Rounded.Tune, "Customize", chrome.ink, chrome.pill) {}
                }
            }
        }
        val deploy = composeTestRule.onNodeWithText("Deploy").fetchSemanticsNode().boundsInRoot
        fun bounds(name: String) = composeTestRule.onNodeWithContentDescription(name).fetchSemanticsNode().boundsInRoot
        val tabs = listOf("Front", "Details", "Back").map { bounds(it) }
        val tune = bounds("Customize")
        check(tabs.all { it.right <= deploy.left && deploy.center.y in it.top..it.bottom })
        check(tune.left >= deploy.right && deploy.center.y in tune.top..tune.bottom)
        check(composeTestRule.onAllNodesWithText("GhostShell", useUnmergedTree = true).fetchSemanticsNodes().size == 2)
        composeTestRule.onNodeWithText("GhostShell · Lantern").assertDoesNotExist()
        captureAndAssertRoborazziPng("phone_v2_growth_compact_tray.png")
    }

    @Test
    @Config(qualifiers = "w360dp-h800dp-xhdpi")
    fun mobile_v2_evolving_deck() {
        val id = "milk_pastoral_hd"
        val ctx = org.robolectric.RuntimeEnvironment.getApplication()
        val store = com.ghostnshell.mobile.MobileGrowth.get(ctx)
        val chrome = com.ghostnshell.mobile.FloatingChrome.Night
        var deployed = false
        composeTestRule.setContent {
            val shelf = com.ghostnshell.mobile.rememberStyleShelf(listOf(id), id)
            com.ghostnshell.mobile.ExpandedDeck(shelf, id, "Milk", chrome, {}, {},
                print = { _, modifier, face, tilt, expanded ->
                    com.ghostnshell.mobile.ShellPrint(id,"Milk",null,modifier,face,tilt=tilt,expanded=expanded)
                }, hatchDeploy = { deployed = true }) {
                com.ghostnshell.mobile.DeployAction(chrome, false, Modifier.fillMaxWidth()) {}
            }
        }
        fun control(label: String) = composeTestRule.onNodeWithContentDescription(label, useUnmergedTree = true)
        composeTestRule.waitUntil(5000) {
            composeTestRule.onAllNodesWithContentDescription("Milk",useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
        }
        composeTestRule.onNodeWithText("LEGENDARY", useUnmergedTree = true).assertExists()
        captureAndAssertRoborazziPng("phone_v2_growth_front.png")
        composeTestRule.onNodeWithText("Hatch Milk").performClick()
        composeTestRule.onNodeWithText("Skip").performClick()
        check(store.visible(id)?.hatched == true && !deployed)
        control("Details").performClick()
        composeTestRule.waitUntil(5000) {
            composeTestRule.onAllNodesWithContentDescription("Forms",useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
        }
        control("Replay hatch").assertDoesNotExist()
        control("Egg").assertExists()
        control("Replay first form").assertExists()
        captureAndAssertRoborazziPng("phone_v2_growth_details.png")
        control("Replay first form").performClick()
        composeTestRule.onNodeWithText("Skip").assertExists()
        composeTestRule.mainClock.advanceTimeBy(8200)
        composeTestRule.onNodeWithText("Done").assertExists()
        composeTestRule.onNode(androidx.compose.ui.test.hasText("Deploy") and
            androidx.compose.ui.test.hasAnyAncestor(androidx.compose.ui.test.hasTestTag("hatchActions"))).performClick()
        check(deployed && store.visible(id)?.total == 0)
        store.earn(id, "tap", System.currentTimeMillis()-5000, .5)
        control("Choose action").performClick()
        composeTestRule.onNodeWithText("Wave").performClick()
        composeTestRule.mainClock.advanceTimeBy(440)
        check(store.current(id)?.level == 2)
        captureAndAssertRoborazziPng("phone_v2_growth_levelup.png")
        composeTestRule.mainClock.advanceTimeBy(800)
        val progress = checkNotNull(store.current(id))
        composeTestRule.onNodeWithText(progress.amount, useUnmergedTree = true).assertExists()
        captureAndAssertRoborazziPng("phone_v2_growth_rollover.png")
        control("Replay first form").performClick()
        composeTestRule.onNodeWithText("Skip").performClick()
        check(store.current(id) == progress)
        store.toggle(false)
        control("Replay hatch").assertDoesNotExist()
        composeTestRule.onNodeWithText("Lv 4", useUnmergedTree = true).assertDoesNotExist()
        store.toggle(true)
    }

    @Test
    fun mobile_v2_evolving_ledger() {
        val ctx = org.robolectric.RuntimeEnvironment.getApplication()
        val prefs = ctx.getSharedPreferences("growth-test", Context.MODE_PRIVATE)
        val rules = ctx.assets.open("shelldex/growth/rules.json").bufferedReader().use { org.json.JSONObject(it.readText()) }
        fun reopen() = com.ghostnshell.mobile.MobileGrowth(prefs, rules)
        for (id in com.ghostnshell.mobile.evolvingIds) {
            var ledger = reopen()
            check(ledger.current(id)?.total == 0)
            ledger.hatch(id)
            check(ledger.earn(id, "tap", 1000L, .5)?.gain == 5)
            ledger = reopen()
            check(ledger.current(id)?.hatched == true)
            check(ledger.earn(id, "tap", 21000L) == null)
            check(ledger.earn(id, "typing", 22000L, .5)?.levelUp == true)
            check(ledger.earn(id, "play", 23000L) == null)
            check(ledger.earn(id, "chat", 25000L, .01)?.gain == 9)
            var now = 60000L
            for (index in 0..4) {
                check(ledger.current(id)?.index == index)
                ledger.actions.forEach { action ->
                    ctx.assets.open(checkNotNull(ledger.path(id,action))).use { check(it.read() >= 0) }
                }
                if (index == 4) break
                while (ledger.current(id)?.ready == false) {
                    check(ledger.earn(id,"tap",now,.5) != null)
                    now += 36000L
                }
                ledger = reopen()
                check(ledger.current(id)?.index == index && ledger.earn(id,"tap",now) == null)
                check(ledger.evolve(id)?.index == index+1 && ledger.evolve(id) == null)
            }
            ledger.hatch(id)
            check(ledger.current(id)?.level == 20 && ledger.current(id)?.total == 3850)
            ledger.toggle(false)
            ledger = reopen()
            check(ledger.visible(id) == null && ledger.current(id)?.index == 4)
            ledger.toggle(true)
            check(ledger.earn(id,"tap",now) == null)
        }
    }

    @Test
    @Config(qualifiers = "w360dp-h800dp-xhdpi")
    fun mobile_v2_evolving_card() {
        val showMilk = mutableStateOf(false)
        composeTestRule.setContent {
            val (slug, name) = if (showMilk.value) "milk_pastoral_hd" to "Milk" else "nightlight_pastoral_hd" to "Oden"
            Box(Modifier.fillMaxSize().background(Color(0xff10121a)).padding(12.dp), contentAlignment = Alignment.Center) {
                com.ghostnshell.mobile.ShellPrint(slug, name, com.ghostnshell.mobile.rememberCatalogPortrait(slug),
                    Modifier.fillMaxWidth(), com.ghostnshell.mobile.CardFace.Details)
            }
        }
        fun stat(label: String) = composeTestRule.onNodeWithContentDescription(label, useUnmergedTree = true)
        fun awaitCard(name: String) = composeTestRule.waitUntil(5000) {
            composeTestRule.onAllNodesWithContentDescription("Forms", useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty() &&
                composeTestRule.onAllNodesWithContentDescription(name, useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
        }
        awaitCard("Oden")
        fun bounds(label: String) = stat(label).fetchSemanticsNode().boundsInRoot
        val tray = bounds("Actions")
        check(bounds("Downloads").right < tray.left && bounds("Forms").left > tray.right)
        composeTestRule.onNodeWithText("169", useUnmergedTree = true).assertExists()
        composeTestRule.onNodeWithText("5", useUnmergedTree = true).assertExists()
        fun text(label: String) = composeTestRule.onNodeWithText(label, useUnmergedTree = true)
        val name = text("Oden").fetchSemanticsNode().boundsInRoot
        val xp = text("0 / 8 XP").fetchSemanticsNode().boundsInRoot
        val level = text("Lvl 1").fetchSemanticsNode().boundsInRoot
        check(name.right < level.left && level.center.y in name.top..name.bottom)
        check(level.right < xp.left && xp.center.y in level.top..level.bottom)
        check(bounds("Choose action").bottom < name.top)
        val next = text("Lv 4").fetchSemanticsNode().boundsInRoot
        val locked = bounds("Next evolution at level 4")
        check(next.bottom < tray.top && kotlin.math.abs(next.center.x - locked.center.x) < 2)
        check(next.center.y > locked.center.y)
        text("Next evolution at Lv 4").assertDoesNotExist()
        val egg = bounds("Egg")
        val baby = bounds("Hatch first form")
        check(egg.right < baby.left && baby.right < locked.left)
        check(kotlin.math.abs(egg.center.y - baby.center.y) < 2)
        check(kotlin.math.abs(egg.center.x + locked.center.x - 2 * baby.center.x) < 3)
        captureAndAssertRoborazziPng("phone_v2_evolution.png")
        stat("Forms").performTouchInput { down(center); up() }
        check(bounds("Story").bottom < tray.top)
        stat("Nature").assertExists()
        captureAndAssertRoborazziPng("phone_v2_evolving_edition.png")
        composeTestRule.onNodeWithContentDescription("Pack").performClick()
        text("Lvl 1").assertDoesNotExist()
        check(text("Oden").fetchSemanticsNode().boundsInRoot.bottom < name.top)
        check(bounds("Pack ID").bottom < tray.top && bounds("Actions") == tray)
        composeTestRule.onNodeWithText("Actions").assertDoesNotExist()
        composeTestRule.onNodeWithText("Downloads").assertDoesNotExist()
        captureAndAssertRoborazziPng("phone_v2_evolving_pack.png")
        stat("Forms").performTouchInput { down(center); up() }
        val growth = com.ghostnshell.mobile.MobileGrowth.get(org.robolectric.RuntimeEnvironment.getApplication())
        val oden = "nightlight_pastoral_hd"
        repeat(9) { growth.earn(oden,"tap", 100_000L + 36_000L * it, .7) }
        text("Ready to evolve").assertDoesNotExist()
        text("✦  Evolve Oden").assertDoesNotExist()
        val evolve = bounds("Evolve Oden")
        val milestone = text("Lvl 4").fetchSemanticsNode().boundsInRoot
        val readyName = text("Oden").fetchSemanticsNode().boundsInRoot
        check(readyName.right < milestone.left && evolve.left > milestone.right)
        check(kotlin.math.abs(readyName.center.y - evolve.center.y) < 2)
        check(evolve.bottom <= bounds("Egg").top && growth.current(oden)?.index == 0)
        captureAndAssertRoborazziPng("phone_v2_evolution_ready.png")
        stat("Evolve Oden").performClick()
        stat("Evolve Oden").assertDoesNotExist()
        check(growth.current(oden)?.index == 1)
        composeTestRule.onNodeWithText("Skip").performClick()
        text("Lvl 4").assertExists()
        val evolved = growth.current(oden)
        stat("Replay level 4 evolution").performClick()
        composeTestRule.onNodeWithText("Skip").performClick()
        check(growth.current(oden) == evolved)
        stat("Replay level 9 evolution").assertDoesNotExist()
        text("Lv 9").assertExists()
        captureAndAssertRoborazziPng("phone_v2_evolution_advanced.png")

        // Exercise the later marks on the same card, with the clock and XP
        // moving through the actual ledger. Stop offering evolution at max.
        var now = 500_000L
        for (index in 2..growth.ages.lastIndex) {
            val age = growth.ages[index]
            while (growth.current(oden)?.ready == false) {
                checkNotNull(growth.earn(oden, "tap", now, .7))
                now += 36_000L
            }
            check(growth.current(oden)?.next == age)
            text("Lvl ${age.level}").assertExists()
            check(bounds("Evolve Oden").bottom <= bounds("Egg").top)
            captureAndAssertRoborazziPng("phone_v2_evolution_ready_${age.level}.png")
            stat("Evolve Oden").performClick()
            composeTestRule.onNodeWithText("Skip").performClick()
            check(growth.current(oden)?.index == index)
        }
        stat("Evolve Oden").assertDoesNotExist()
        text("Max level").assertExists()
        text("Lvl 20").assertExists()
        showMilk.value = true
        awaitCard("Milk")
        check(text("Milk").fetchSemanticsNode().boundsInRoot.right < text("Lvl 1").fetchSemanticsNode().boundsInRoot.left)
        stat("Hatch first form").assertExists()
        stat("Pack ID").assertDoesNotExist()
        captureAndAssertRoborazziPng("phone_v2_evolution_milk.png")
        stat("Hatch first form").performClick()
        composeTestRule.onNodeWithText("Skip").performClick()
        stat("Replay first form").performClick()
        composeTestRule.onNodeWithText("Skip").performClick()
        text("0 / 8 XP").assertExists()
        stat("Forms").performTouchInput { down(center); up() }
        check(bounds("Nature").bottom < tray.top)
        composeTestRule.onNodeWithText("Sunrise", useUnmergedTree = true).assertExists()
        captureAndAssertRoborazziPng("phone_v2_evolving_milk_edition.png")
    }

    @Test
    @Config(qualifiers = "w360dp-h800dp-xhdpi")
    fun mobile_v2_phone_navigation() {
        val h = createSeededShippedRuntime(720, 1600)
        NativeEngine.spawnCompanion(h, 1, 340f, 1180f, "ghostshell")
        NativeEngine.getManagedRuntime(h)!!.aiBudget.importBudgetState(hardCap = 10.0, spend = 2.4, fallbacks = 3L)
        val tab = mutableStateOf(GhostMobileTab.STAGE)
        val hub = mutableStateOf(HubSubSection.CASCADE)
        composeTestRule.mainClock.autoAdvance = false
        composeTestRule.setContent {
            GhostLiquidGlassTheme(themeName = "Obsidian") {
                GhostMobileShellScaffold(
                    engineHandle = h, activeThemeName = "Obsidian", onThemeChanged = {},
                    activeTab = tab.value, onSelectTab = { tab.value = it },
                    hubSubSection = hub.value, onSelectHubSubSection = { hub.value = it },
                )
            }
        }
        fun capture(name: String) {
            composeTestRule.mainClock.advanceTimeBy(800)
            composeTestRule.waitForIdle()
            captureAndAssertRoborazziPng("phone_v2_$name.png")
        }
        fun tap(label: String) {
            if (label in setOf("Shells", "Lab", "Chat", "Settings") &&
                composeTestRule.onAllNodesWithContentDescription("Show navigation").fetchSemanticsNodes().isNotEmpty()) {
                composeTestRule.onNodeWithContentDescription("Show navigation").performClick()
                composeTestRule.mainClock.advanceTimeBy(350)
            }
            composeTestRule.onNodeWithText(label).performClick()
        }

        capture("stage")
        composeTestRule.onNodeWithContentDescription("Next shell").performClick()
        capture("next")
        composeTestRule.onNodeWithText("Astral Sorceress").assertExists()
        composeTestRule.onNodeWithContentDescription("Previous shell").performClick()
        composeTestRule.mainClock.advanceTimeBy(650)
        composeTestRule.onNodeWithText("Mech Pilot").assertExists()
        fun press(action: String) = composeTestRule.onNodeWithContentDescription(action).performClick()
        tap("Mech Pilot")
        composeTestRule.mainClock.advanceTimeBy(500)
        composeTestRule.onNodeWithContentDescription("Details").assertExists()
        press("Close details")
        composeTestRule.mainClock.advanceTimeBy(350)
        composeTestRule.onNodeWithContentDescription("Stage controls").assertDoesNotExist()
        composeTestRule.onNodeWithContentDescription("Store").assertDoesNotExist()
        composeTestRule.onNodeWithContentDescription("Manage").assertDoesNotExist()
        composeTestRule.onNodeWithText("Vision").assertDoesNotExist()
        tap("Swarm")
        capture("swarm")
        composeTestRule.onNodeWithContentDescription("Next shell").assertDoesNotExist()
        press("Gather")
        press("Cheer")
        capture("gathered")
        press("Change scene")
        press("Sky drop")
        capture("night")
        press("Pause stage")
        press("Edit swarm")
        capture("squad")
        tap("Done")
        composeTestRule.mainClock.advanceTimeBy(550)
        tap("Solo")
        composeTestRule.mainClock.advanceTimeBy(350)
        press("Single card view")
        capture("list")
        composeTestRule.onNodeWithText("Solo").assertExists()
        // The seeded deck has Vesper second, unlike the engine registry. Swipe the card,
        // then swipe the pedestal back. Neither gesture should alter the crew.
        fun dragAcross(y: Float, forward: Boolean) {
            composeTestRule.onRoot().performTouchInput {
                val from = if (forward) .82f else .18f
                swipe(Offset(width * from, height * y), Offset(width * (1f - from), height * y), 360)
            }
            composeTestRule.mainClock.advanceTimeBy(850)
            composeTestRule.waitForIdle()
        }
        dragAcross(.74f, true)
        composeTestRule.onNodeWithText("Astral Sorceress").assertExists()
        composeTestRule.onNodeWithText("2 / ", substring = true).assertExists()
        dragAcross(.18f, false)
        composeTestRule.onNodeWithText("Mech Pilot").assertExists()
        composeTestRule.onNodeWithText("1 / ", substring = true).assertExists()
        assertTrue(NativeEngine.getManagedRuntime(h)!!.sim.companions.map { it.shellId } == listOf("ghostshell"))
        tap("Shelldex")
        capture("listbrowse")
        composeTestRule.onNodeWithContentDescription("Next card").assertExists()
        press("Grid view")
        capture("wardrobe")
        press("Search collection")
        composeTestRule.mainClock.advanceTimeBy(500)
        press("Sort shells")
        capture("filters")
        press("Sort shells")
        composeTestRule.mainClock.advanceTimeBy(300)
        val search = composeTestRule.onNode(androidx.compose.ui.test.hasSetTextAction())
        search.performTextInput("automata")
        composeTestRule.mainClock.advanceTimeBy(500)
        tap("Automata Blade")
        composeTestRule.mainClock.advanceTimeBy(500)
        composeTestRule.onNodeWithText("Open in ShellDex").assertExists()
        press("Details")
        composeTestRule.mainClock.advanceTimeBy(600)
        composeTestRule.onNodeWithContentDescription("Next action").assertDoesNotExist()
        press("Close details")
        composeTestRule.mainClock.advanceTimeBy(350)
        search.performTextReplacement("Vesper")
        capture("match")
        composeTestRule.onNodeWithContentDescription("Next shell").assertDoesNotExist()
        composeTestRule.onNodeWithContentDescription("Vesper").assertExists()
        press("Close search")
        composeTestRule.mainClock.advanceTimeBy(300)
        tap("Vesper")
        capture("details")
        val deploy = composeTestRule.onNode(androidx.compose.ui.test.hasText("Deploy") and
            androidx.compose.ui.test.hasAnyAncestor(androidx.compose.ui.test.isDialog())).fetchSemanticsNode().boundsInRoot
        val customize = composeTestRule.onNodeWithContentDescription("Customize").fetchSemanticsNode().boundsInRoot
        val tabs = composeTestRule.onNodeWithContentDescription("Details").fetchSemanticsNode().boundsInRoot
        check(tabs.right < deploy.left && deploy.right < customize.left && deploy.center.y in tabs.top..tabs.bottom)
        val serial = composeTestRule.onNode(androidx.compose.ui.test.hasText("#010") and
            androidx.compose.ui.test.hasAnyAncestor(androidx.compose.ui.test.isDialog()), useUnmergedTree = true)
        serial.assertExists()
        fun awaitBack(name: String) {
            composeTestRule.waitUntil(timeoutMillis = 5000) {
                composeTestRule.mainClock.advanceTimeBy(64)
                composeTestRule.onAllNodesWithContentDescription("$name card back", useUnmergedTree = true)
                    .fetchSemanticsNodes().isNotEmpty()
            }
            serial.assertDoesNotExist()
            composeTestRule.onNode(androidx.compose.ui.test.hasText("LEGENDARY") and
                androidx.compose.ui.test.hasAnyAncestor(androidx.compose.ui.test.isDialog()),
                useUnmergedTree = true).assertDoesNotExist()
        }
        press("Details")
        composeTestRule.waitUntil(timeoutMillis = 10000) {
            composeTestRule.mainClock.advanceTimeBy(64)
            composeTestRule.onAllNodesWithContentDescription("Choose action", useUnmergedTree = true)
                .fetchSemanticsNodes().isNotEmpty()
        }
        capture("panorama")
        composeTestRule.onNodeWithText("Creator").assertDoesNotExist()
        press("Choose action")
        composeTestRule.mainClock.advanceTimeBy(350)
        tap("Walk")
        composeTestRule.mainClock.advanceTimeBy(300)
        composeTestRule.onNode(androidx.compose.ui.test.hasContentDescription("Choose action") and
            androidx.compose.ui.test.hasText("Walk")).assertExists()
        press("Choose action")
        composeTestRule.mainClock.advanceTimeBy(350)
        tap("Idle")
        composeTestRule.mainClock.advanceTimeBy(350)
        composeTestRule.onNodeWithText("Included").assertDoesNotExist()
        composeTestRule.onNodeWithText("Downloads").assertDoesNotExist()
        composeTestRule.onNodeWithText("Rarity").assertDoesNotExist()
        composeTestRule.onNodeWithContentDescription("Nature", useUnmergedTree = true).assertExists()
        composeTestRule.onNodeWithContentDescription("Actions", useUnmergedTree = true).performTouchInput { down(center); up() }
        composeTestRule.mainClock.advanceTimeBy(300)
        for (label in listOf("Pack", "Edition", "Credits")) {
            composeTestRule.onNodeWithContentDescription(label).performClick()
            composeTestRule.mainClock.advanceTimeBy(120)
            composeTestRule.onNodeWithText(label).assertExists()
            if (label == "Pack") {
                composeTestRule.onNodeWithContentDescription("Pack ID").assertExists()
                composeTestRule.onNodeWithText("Actions").assertDoesNotExist()
                composeTestRule.onNodeWithText("Downloads").assertDoesNotExist()
            }
        }
        composeTestRule.onNodeWithContentDescription("Creator").assertExists()
        composeTestRule.onNodeWithContentDescription("Creator", useUnmergedTree = true).performTouchInput { down(center); up() }
        composeTestRule.mainClock.advanceTimeBy(500)
        composeTestRule.onNodeWithContentDescription("Creator").assertExists()
        capture("credits")
        press("Back")
        awaitBack("Eclipse")
        capture("cardback")
        val backTab = composeTestRule.onNodeWithContentDescription("Choose card back")
        val backBounds = composeTestRule.onNodeWithContentDescription("Eclipse card back", useUnmergedTree = true)
            .fetchSemanticsNode().boundsInRoot
        check(backTab.fetchSemanticsNode().boundsInRoot.top >= backBounds.bottom) {
            "The design picker belongs below the artwork"
        }
        for (back in listOf("Riemann", "Pearl", "Eclipse")) {
            backTab.performClick()
            composeTestRule.mainClock.advanceTimeBy(350)
            val light = composeTestRule.onNodeWithText("Catch the light")
            if (back == "Riemann") light.assertIsOn().performClick()
            if (back == "Pearl") light.assertIsOff().performClick()
            if (back == "Eclipse") light.assertIsOn()
            composeTestRule.mainClock.advanceTimeBy(300)
            composeTestRule.onNodeWithText(back).performClick()
            composeTestRule.mainClock.advanceTimeBy(300)
            val prefs = org.robolectric.RuntimeEnvironment.getApplication().getSharedPreferences("shelldex", 0)
            org.junit.Assert.assertEquals(back, prefs.getString("cardBack", null))
            awaitBack(back)
            composeTestRule.mainClock.advanceTimeBy(350)
        }
        press("Front")
        composeTestRule.mainClock.advanceTimeBy(500)
        composeTestRule.onNode(androidx.compose.ui.test.isDialog()).performTouchInput {
            swipe(Offset(width * .18f, height * .4f), Offset(width * .88f, height * .4f), 350)
        }
        composeTestRule.mainClock.advanceTimeBy(900)
        composeTestRule.onNodeWithContentDescription("Previous card").assertDoesNotExist()
        composeTestRule.onNode(androidx.compose.ui.test.isDialog()).performTouchInput {
            swipe(Offset(width * .88f, height * .4f), Offset(width * .18f, height * .4f), 350)
        }
        composeTestRule.mainClock.advanceTimeBy(900)
        composeTestRule.onNodeWithContentDescription("Close details").performClick()
        composeTestRule.mainClock.advanceTimeBy(250)
        composeTestRule.onNodeWithText("Shelldex").assertExists()
        // Both the grid card and the pedestal show the last full-screen selection.
        composeTestRule.onNodeWithContentDescription("Vesper").assertExists()
        composeTestRule.onNodeWithText("Astral Sorceress").assertExists()
        composeTestRule.onAllNodes(hasScrollToIndexAction())[0].performScrollToIndex(0)
        composeTestRule.mainClock.advanceTimeBy(250)
        press("Vesper")
        composeTestRule.mainClock.advanceTimeBy(500)
        press("About")
        composeTestRule.mainClock.advanceTimeBy(300)
        tap("Stage controls")
        capture("tools")
        tap("Back to stage")
        composeTestRule.mainClock.advanceTimeBy(500)
        press("Vesper")
        composeTestRule.mainClock.advanceTimeBy(500)
        press("Customize")
        capture("store")
        for (section in listOf("Recipes", "Packs", "Cards")) {
            tap(section)
            capture(section.lowercase())
        }
        tap("Mint")
        capture("mint")
        tap("Chat")
        capture("chat")
        composeTestRule.onNodeWithContentDescription("Attach photo or share screen").performClick()
        capture("chattools")
        composeTestRule.onNodeWithContentDescription("Mention a shell").performClick()
        capture("mentions")
        composeTestRule.onNodeWithContentDescription("Back to tools").performClick()
        composeTestRule.mainClock.advanceTimeBy(300)
        composeTestRule.onNodeWithContentDescription("Quick actions").performClick()
        capture("actions")
        tap("Lab")
        // The two tracks decode off the UI thread, independently of the test clock.
        composeTestRule.waitUntil(timeoutMillis = 5000) {
            composeTestRule.mainClock.advanceTimeBy(64)
            composeTestRule.onAllNodesWithText("SHA-256", substring = true).fetchSemanticsNodes().isNotEmpty()
        }
        capture("studio")
        composeTestRule.onNodeWithText("GhostShell · Mech Pilot").assertExists()
        composeTestRule.onNodeWithText("GhostShell Pilot").assertExists()
        composeTestRule.onNode(hasText("Motion") and hasClickAction()).performClick()
        capture("motion")
        tap("Slice")
        capture("slice")
        tap("Pose")
        capture("pose")
        tap("Usage")
        capture("telemetry")
        tap("Telemetry")
        composeTestRule.mainClock.advanceTimeBy(350)
        assertTrue(GhostOverlayService.telemetryEnabled.value)
        val world = { NativeEngine.executeRpcMap(h, "engine.get_world_state")["bounding_boxes_enabled"] }
        assertTrue(world() == false)
        tap("Bounding boxes")
        capture("debug")
        assertTrue(world() == true)
        tap("Telemetry")
        composeTestRule.mainClock.advanceTimeBy(350)
        assertTrue(!GhostOverlayService.telemetryEnabled.value && world() == true)
        tap("Bounding boxes")
        composeTestRule.mainClock.advanceTimeBy(350)
        assertTrue(world() == false)
        tap("MCP")
        capture("mcp")
        tap("Settings")
        composeTestRule.mainClock.advanceTimeBy(300)
        for (section in HubSubSection.entries) {
            tap(section.label)
            capture(section.name.lowercase())
            if (section == HubSubSection.CASCADE) {
                for (label in listOf("Profile", "AI", "Device", "Privacy")) {
                    tap(label)
                    capture(label.lowercase())
                }
            }
        }
        composeTestRule.onNodeWithContentDescription("Theme Picker").performClick()
        capture("themes")
    }

    @Test
    @Config(qualifiers = "w390dp-h844dp-xhdpi")
    fun mobile_v2_light_daily_flows() {
        val h = createSeededShippedRuntime(780, 1688)
        NativeEngine.spawnCompanion(h, 1, 340f, 1180f, "ghostshell")
        val tab = mutableStateOf(GhostMobileTab.STAGE)
        val hub = mutableStateOf(HubSubSection.BUDGET)
        composeTestRule.mainClock.autoAdvance = false
        composeTestRule.setContent {
            GhostLiquidGlassTheme(themeName = "GoogleLight") {
                GhostMobileShellScaffold(
                    engineHandle = h, activeThemeName = "GoogleLight", onThemeChanged = {},
                    activeTab = tab.value, onSelectTab = { tab.value = it },
                    hubSubSection = hub.value, onSelectHubSubSection = { hub.value = it },
                )
            }
        }
        fun capture(name: String) {
            composeTestRule.mainClock.advanceTimeBy(850)
            composeTestRule.waitForIdle()
            captureAndAssertRoborazziPng("phone_v2_day$name.png")
        }
        capture("stage")
        for (label in listOf("Shelldex", "Chat", "Settings")) {
            composeTestRule.onNode(hasText(label) and hasClickAction()).performClick()
            capture(when (label) { "Shelldex" -> "shells"; "Settings" -> "hub"; else -> "chat" })
            if (label == "Shelldex") {
                composeTestRule.onNodeWithContentDescription("Single card view").performClick()
                capture("list")
                composeTestRule.onNodeWithContentDescription("Grid view").performClick()
                composeTestRule.mainClock.advanceTimeBy(400)
            }
            if (label == "Chat") {
                composeTestRule.onNodeWithContentDescription("Attach photo or share screen").performClick()
                capture("attach")
                composeTestRule.onNodeWithText("Share screen").performClick()
                capture("models")
                composeTestRule.onNodeWithText("Connect a model").assertExists()
            }
        }
    }

    @Test
    @Config(qualifiers = "w320dp-h640dp-xhdpi")
    fun mobile_v2_phone_compact() {
        val h = createSeededShippedRuntime(640, 1280)
        NativeEngine.spawnCompanion(h, 1, 180f, 950f, "ghostshell")
        NativeEngine.spawnCompanion(h, 2, 440f, 950f, "ghostshell_ghost")
        val tab = mutableStateOf(GhostMobileTab.STAGE)
        ShadowSettings.setCanDrawOverlays(false)
        composeTestRule.mainClock.autoAdvance = true
        composeTestRule.setContent {
            GhostLiquidGlassTheme(themeName = "GoogleLight") {
                GhostMobileShellScaffold(
                    engineHandle = h, activeThemeName = "GoogleLight", onThemeChanged = {},
                    activeTab = tab.value, onSelectTab = { tab.value = it },
                    hubSubSection = HubSubSection.CASCADE, onSelectHubSubSection = {},
                )
            }
        }
        fun capture(name: String) {
            composeTestRule.mainClock.advanceTimeBy(800)
            composeTestRule.waitForIdle()
            captureAndAssertRoborazziPng("phone_v2_$name.png")
        }
        try {
            capture("compact")
            // A small drag previews the next print without replacing a running companion.
            composeTestRule.onRoot().performTouchInput {
                swipe(Offset(width * .64f, height * .24f), Offset(width * .53f, height * .24f), 260)
            }
            composeTestRule.mainClock.advanceTimeBy(500)
            composeTestRule.onNodeWithText("Mech Pilot").assertExists()
            composeTestRule.onRoot().performTouchInput {
                swipe(Offset(width * .86f, height * .32f), Offset(width * .14f, height * .32f), 300)
            }
            composeTestRule.mainClock.advanceTimeBy(500)
            capture("swipe")
            composeTestRule.waitForIdle()
            composeTestRule.onNodeWithText("Astral Sorceress").assertExists()
            val ids = NativeEngine.getManagedRuntime(h)!!.sim.companions.map { it.shellId }
            assertTrue("Browsing leaves the live lineup alone", ids == listOf("ghostshell", "ghostshell_ghost"))
            composeTestRule.onNodeWithText("Vision").assertDoesNotExist()
            composeTestRule.onNodeWithText("Settings").performClick()
            composeTestRule.mainClock.advanceTimeBy(400)
            composeTestRule.onNodeWithText("Privacy").performClick()
            composeTestRule.mainClock.advanceTimeBy(400)
            composeTestRule.onNodeWithText("Vision").performClick()
            capture("perception")
            composeTestRule.onNodeWithText("Screen perception").assertExists()
            composeTestRule.onNodeWithText("Take a snapshot").assertExists()
            composeTestRule.onNodeWithText("Dismiss").performClick()
            composeTestRule.mainClock.advanceTimeBy(350)
            composeTestRule.onNodeWithText("Shells").performClick()
            composeTestRule.mainClock.advanceTimeBy(400)
            composeTestRule.onNodeWithText("Swarm").performClick()
            composeTestRule.mainClock.advanceTimeBy(450)
            composeTestRule.onNodeWithText("Deploy").performClick()
            capture("permission")
            composeTestRule.onNodeWithText("Allow floating shells").assertExists()
            composeTestRule.onNodeWithText("Dismiss").performClick()
            composeTestRule.mainClock.advanceTimeBy(350)
            ShadowSettings.setCanDrawOverlays(true)
            GhostOverlayService.isActive = true
            capture("active")
            composeTestRule.onNodeWithText("Recall").assertExists()
            composeTestRule.onNodeWithText("Chat").performClick()
            capture("compactchat")
            composeTestRule.onNodeWithContentDescription("Attach photo or share screen").performClick()
            composeTestRule.mainClock.advanceTimeBy(350)
            composeTestRule.onNodeWithContentDescription("Mention a shell").performClick()
            capture("recipients")
            composeTestRule.onNodeWithText("Ghost").performClick()
            composeTestRule.mainClock.advanceTimeBy(400)
            composeTestRule.onNodeWithText("Message Ghost").assertExists()
            composeTestRule.onNodeWithText("Shells").performClick()
            composeTestRule.mainClock.advanceTimeBy(400)
            composeTestRule.onNodeWithText("Shelldex").performClick()
            capture("compactwardrobe")
            composeTestRule.onNodeWithText("Shells").performClick()
            composeTestRule.mainClock.advanceTimeBy(800)
            composeTestRule.onNodeWithContentDescription("Edit swarm").performClick()
            capture("compactmanager")
            composeTestRule.onNodeWithText("Done").performClick()
            composeTestRule.mainClock.advanceTimeBy(500)
            composeTestRule.onNodeWithText("Solo").performClick()
            composeTestRule.mainClock.advanceTimeBy(450)
            assertTrue(NativeEngine.getManagedRuntime(h)!!.sim.companions.size == 2)
            composeTestRule.onNodeWithText("Recall").assertExists()
            composeTestRule.onNodeWithText("Deploy").performClick()
            composeTestRule.mainClock.advanceTimeBy(400)
            composeTestRule.onNodeWithText("Deploy").assertDoesNotExist()
            composeTestRule.onNodeWithText("Recall").assertExists()
            assertTrue(NativeEngine.getManagedRuntime(h)!!.sim.companions.single().shellId == "vesper")
        } finally {
            ShadowSettings.setCanDrawOverlays(true)
            GhostOverlayService.isActive = false
        }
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
        composeTestRule.onNodeWithText("Shells").assertExists()
        composeTestRule.onNodeWithText("Shelldex").assertExists()

        val hero = composeTestRule.onNodeWithText("Solo").fetchSemanticsNode().boundsInRoot
        val deploy = composeTestRule.onNodeWithText("Deploy").fetchSemanticsNode().boundsInRoot
        val selector = composeTestRule.onNodeWithContentDescription("Single card view").fetchSemanticsNode().boundsInRoot
        assertTrue(hero.height > 0 && hero.bottom <= deploy.top)
        assertTrue(selector.height > 0 && deploy.bottom <= selector.top)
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
        composeTestRule.onNodeWithText("AI").performClick()
        composeTestRule.mainClock.advanceTimeBy(350)
        composeTestRule.onNodeWithText("Download Gemma 2B").performScrollTo()
        composeTestRule.waitForIdle()
        composeTestRule.onNode(hasText("Settings") and hasClickAction()).assertExists()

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
            text = "What should I look for in the sky tonight?",
        )
        rt.recordChatMessage(
            role = "assistant",
            author = "GhostShell",
            shellId = "ghostshell",
            companionId = cid1,
            text = "Try finding Orion. Look for three bright stars in a short, straight line. That’s his belt.",
        )

        rt.recordChatMessage("user", "Explorer", "ghostshell", cid1, "What’s the bright red one nearby?")
        rt.recordChatMessage("assistant", "GhostShell (Mech Pilot)", "ghostshell", cid1,
            "That might be Betelgeuse, on Orion’s shoulder. Try comparing its color with Rigel on the opposite side.")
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
            val loadedChat = composeTestRule.onAllNodesWithText("Try finding Orion", substring = true).fetchSemanticsNodes().isNotEmpty() ||
                composeTestRule.onAllNodesWithText("What should I look for", substring = true).fetchSemanticsNodes().isNotEmpty()
            val loadedBudget = composeTestRule.onAllNodesWithText("Set up AI").fetchSemanticsNodes().isNotEmpty()
            if (loadedChat && loadedBudget) break
            Thread.sleep(30L)
        }
        composeTestRule.onAllNodes(hasScrollToIndexAction())[0].performScrollToIndex(0)
        composeTestRule.mainClock.advanceTimeBy(250L)
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithText("Chat").assertExists()

        captureAndAssertRoborazziPng("mobile_v2_chat_and_budget.png")
    }

    @Test
    fun mobile_v2_overlay_tray() {
        lateinit var widgets: OverlayTrayWidgets
        lateinit var notification: OverlayNotificationBubbleView
        lateinit var message: OverlaySpeechBubbleController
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
        // Freeze the scene so a notification stays above its owner across captures.
        NativeEngine.getManagedRuntime(h)!!.sim.companions.forEach { shell ->
            shell.isPinned = true
            shell.x = if (shell.companionId == cid1) 245f else 865f
            shell.y = if (shell.companionId == cid1) 1530f else 1910f
        }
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
                                    text = "GhostShell  •  Overlay preview"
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
                            speechText = "Tap me for tools, or drag me to move.",
                            showReplyPill = true,
                        )
                        message = speechBubble
                        speechBubble.root.visibility = View.GONE
                        speechBubble.setTtlPaused(true)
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
                                topMargin = (248 * dp).toInt()
                            },
                        )

                        val tray = OverlayTrayBuilder.buildExpandableTray(
                            context = ctx,
                            dp = dp,
                            mentionCandidatesProvider = { listOf("ghostshell", "vesper", "kaori") },
                        )
                        widgets = tray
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
                                marginStart = (166 * dp).toInt()
                                topMargin = (411 * dp).toInt()
                            },
                        )

                        val (notifBubble, _) =
                            OverlayTrayBuilder.buildNotificationBubble(ctx, dp) {}
                        notification = notifBubble
                        notifBubble.updateUnread(0, false)
                        rootCanvas.addView(
                            notifBubble,
                            FrameLayout.LayoutParams(
                                FrameLayout.LayoutParams.WRAP_CONTENT,
                                FrameLayout.LayoutParams.WRAP_CONTENT,
                                Gravity.TOP or Gravity.START,
                            ).apply {
                                marginStart = (105 * dp).toInt()
                                topMargin = (460 * dp).toInt()
                            },
                        )

                        tray.chatRow.visibility = View.GONE
                        tray.syncDraftInput("How does this work?")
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
        composeTestRule.runOnIdle {
            widgets.setWingSide(true)
            widgets.spineColumn.getChildAt(1).performClick()
        }
        ShadowLooper.idleMainLooper(350, TimeUnit.MILLISECONDS)
        composeTestRule.mainClock.advanceTimeBy(450)
        composeTestRule.waitForIdle()
        assertTrue(widgets.visionGrid.visibility == View.VISIBLE)
        assertTrue(widgets.buttonBarContainer.getChildAt(0) == widgets.drawerContainer)
        val density = widgets.root.resources.displayMetrics.density
        for (i in 0..2) {
            val tile = widgets.spineColumn.getChildAt(i)
            assertTrue(tile.width >= (48 * density).toInt() && tile.height >= (48 * density).toInt())
            assertTrue(!tile.contentDescription.isNullOrBlank())
        }
        fun assertTraySelection(chrome: FloatingChrome) {
            val tile = widgets.spineColumn.getChildAt(1)
            assertTrue(tile.isSelected)
            val selected = (tile.background as InsetDrawable).drawable as GradientDrawable
            assertTrue(selected.shape == GradientDrawable.RECTANGLE)
            assertTrue(selected.cornerRadius == PhoneControl.BUTTON_RADIUS * density)
            assertTrue((tile as FrameLayout).childCount == 1)
            assertTrue(tile.getChildAt(0) is ImageView)
            assertTrue(selected.color?.defaultColor == chrome.selection.toArgb())
            assertTrue(widgets.spineColumn.getChildAt(0).background == null)
            assertTrue(widgets.chatInput.currentTextColor == chrome.ink.toArgb())
        }
        assertTraySelection(FloatingChrome.Night)
        captureAndAssertRoborazziPng("mobile_v2_vision.png")
        composeTestRule.runOnIdle {
            widgets.updateCompanionToggleStates(true, true, false, false, "GoogleLight")
        }
        composeTestRule.waitForIdle()
        assertTraySelection(FloatingChrome.Day)
        captureAndAssertRoborazziPng("mobile_v2_vision_light.png")
        composeTestRule.runOnIdle {
            widgets.updateCompanionToggleStates(true, true, false, false, "Obsidian")
        }
        composeTestRule.runOnIdle { widgets.spineColumn.getChildAt(1).performClick() }
        composeTestRule.mainClock.advanceTimeBy(450)
        composeTestRule.waitForIdle()
        assertTrue(widgets.drawerContainer.visibility == View.GONE)
        captureAndAssertRoborazziPng("mobile_v2_spine.png")
        composeTestRule.runOnIdle {
            widgets.root.visibility = View.GONE
            message.root.visibility = View.GONE
            notification.updateUnread(2, true, "Obsidian")
        }
        fun captureOverlay(key: String) {
            ShadowLooper.idleMainLooper(550, TimeUnit.MILLISECONDS)
            composeTestRule.mainClock.advanceTimeBy(500)
            composeTestRule.waitForIdle()
            captureAndAssertRoborazziPng("mobile_v2_$key.png")
        }
        captureOverlay("unread")
        assertTrue(notification.minimumWidth >= (48 * density).toInt())
        assertTrue(notification.countBadgeView.text == "2")
        composeTestRule.runOnIdle { notification.updateUnread(12, true, "GoogleLight") }
        captureOverlay("unread_light")
        assertTrue(notification.countBadgeView.text == "9+")
        assertTrue(notification.contentDescription == "12 unread messages")
        composeTestRule.runOnIdle {
            notification.updateUnread(0, false)
            message.root.visibility = View.VISIBLE
            (message.root.layoutParams as FrameLayout.LayoutParams).also {
                it.topMargin = (378 * density).toInt()
                message.root.layoutParams = it
            }
        }
        captureOverlay("message")
        composeTestRule.runOnIdle {
            widgets.updateCompanionToggleStates(true, true, false, false, "GoogleLight")
            message.applyTheme("GoogleLight")
            message.root.visibility = View.VISIBLE
            message.configurePlacement(22, 232, 250f, true, false, false)
            widgets.chatRow.visibility = View.VISIBLE
        }
        captureOverlay("reply_light")
        assertTrue(notification.visibility == View.GONE)
    }
}
