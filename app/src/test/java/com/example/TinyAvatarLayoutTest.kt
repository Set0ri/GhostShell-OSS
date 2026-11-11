package com.example.tinyavatar

import android.content.Context
import android.view.View
import android.view.WindowManager
import androidx.test.core.app.ApplicationProvider
import com.example.ui.components.overlay.CompanionTheme
import com.example.ui.components.overlay.OverlayGeometry
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowSettings

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class TinyAvatarLayoutTest {

    @Before
    fun setUp() {
        ShadowSettings.setCanDrawOverlays(true)
        val context = ApplicationProvider.getApplicationContext<Context>()
        context.getSharedPreferences(CompanionTheme.PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .clear()
            .commit()
    }

    @Test
    fun testMascotWindowPermanentTightFootprintAndDefault60DpScale() {
        val service = Robolectric.buildService(TinyAvatar::class.java).get()
        service.initPipelineForTest()
        val density = service.resources.displayMetrics.density

        // Canonical default scale is 0.50f (120.dp * 0.50f = 60.dp, labeled "100%")
        assertEquals(0.50f, CompanionTheme.DEFAULT_SIZE_SCALE, 0.001f)
        assertEquals(0.50f, service.sizeScaleFlow.value, 0.001f)
        val mascotVisualSizePx = service.getMascotVisualSizePx(density)
        assertEquals((60f * density).toInt(), mascotVisualSizePx)
        assertEquals("COMPACT_BADGE", service.bubbleStyleFlow.value)

        // Mascot window starts at tight bounds around mascot + crown headroom
        val (initialWidth, initialHeight) = service.getMascotWindowDimensionsPx(density)
        service.layoutParams = WindowManager.LayoutParams().apply {
            width = initialWidth
            height = initialHeight
        }

        // Simulate opening menu
        service.updateWindowSize(showMenu = true)
        val menuOpenWidth = service.layoutParams.width
        val menuOpenHeight = service.layoutParams.height

        // Simulate closing menu
        service.updateWindowSize(showMenu = false)
        val menuClosedWidth = service.layoutParams.width
        val menuClosedHeight = service.layoutParams.height

        // In the decoupled architecture, the mascot window is permanently invariant, guaranteeing 0px jitter
        assertEquals("Mascot window width remains tightly invariant when menu opens", initialWidth, menuOpenWidth)
        assertEquals("Mascot window height remains tightly invariant when menu opens", initialHeight, menuOpenHeight)
        assertEquals("Mascot window width remains tightly invariant when menu closes", initialWidth, menuClosedWidth)
        assertEquals("Mascot window height remains tightly invariant when menu closes", initialHeight, menuClosedHeight)
    }

    @Test
    fun testCanonicalSizePresetsAndV2Migration() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val prefs = context.getSharedPreferences(CompanionTheme.PREFS_NAME, Context.MODE_PRIVATE)

        // Simulate legacy 0.58f scale + FLOATING_BALLOON install before migration
        prefs.edit()
            .putFloat(CompanionTheme.KEY_SIZE_SCALE, 0.58f)
            .putString(CompanionTheme.KEY_BUBBLE_STYLE, "FLOATING_BALLOON")
            .putBoolean(CompanionTheme.KEY_RIG_V2_MIGRATED, false)
            .commit()

        CompanionTheme.ensureShellUiRigV2Migrated(prefs)

        assertTrue(prefs.getBoolean(CompanionTheme.KEY_RIG_V2_MIGRATED, false))
        assertEquals(0.50f, prefs.getFloat(CompanionTheme.KEY_SIZE_SCALE, 0f), 0.001f)
        assertEquals("COMPACT_BADGE", prefs.getString(CompanionTheme.KEY_BUBBLE_STYLE, ""))
        assertTrue(prefs.getBoolean(CompanionTheme.KEY_HOVER_MODAL_ENABLED, false))

        // Verify the 3 canonical presets: 75% (0.375f / 45dp), 100% (0.50f / 60dp), 145% (0.725f / 87dp)
        val presets = CompanionTheme.SHELL_SIZE_PRESETS
        assertEquals(3, presets.size)
        assertEquals("75%", presets[0].label)
        assertEquals(0.375f, presets[0].scale, 0.001f)
        assertEquals(45, presets[0].visualDp)

        assertEquals("100%", presets[1].label)
        assertEquals(0.50f, presets[1].scale, 0.001f)
        assertEquals(60, presets[1].visualDp)

        assertEquals("145%", presets[2].label)
        assertEquals(0.725f, presets[2].scale, 0.001f)
        assertEquals(87, presets[2].visualDp)

        // Verify cycling 100% -> 145% -> 75% -> 100%
        val p1 = CompanionTheme.nextCanonicalSizePreset(0.50f)
        assertEquals("145%", p1.label)
        val p2 = CompanionTheme.nextCanonicalSizePreset(p1.scale)
        assertEquals("75%", p2.label)
        val p3 = CompanionTheme.nextCanonicalSizePreset(p2.scale)
        assertEquals("100%", p3.label)
    }

    @Test
    fun testDecoupledDockSeparateWindowCanonicalDimensions() {
        val density = 3.0f

        // 1. Base 3-Button Spine (46.dp x 126.dp)
        val spineW = (OverlayGeometry.ActionDockWidth.value * density).toInt()
        val lockedH = (OverlayGeometry.ActionTrayHeight.value * density).toInt()
        assertEquals((46 * density).toInt(), spineW)
        assertEquals((126 * density).toInt(), lockedH)

        // 2. Expand Vision 2x3 Drawer (132.dp x 126.dp)
        val visionW = (OverlayGeometry.VisionTrayWidth.value * density).toInt()
        assertEquals((132 * density).toInt(), visionW)

        // 3. Expand Settings 3x3 Drawer (172.dp x 126.dp)
        val settingsW = (OverlayGeometry.SettingsTrayWidth.value * density).toInt()
        assertEquals((172 * density).toInt(), settingsW)

        // 4. Preferred left-wing when space exists on left, flipping to right-wing near left edge
        assertFalse(
            "Should prefer left-wing when left clearance fits",
            OverlayGeometry.resolvePreferredTrayOnRight(
                mascotX = 240,
                mascotVisualWidthPx = 60,
                trayWidthPx = 46,
                gapPx = 10,
                safeLeftPx = 8,
                safeRightPx = 404
            )
        )
        assertTrue(
            "Should flip to right-wing when near left screen edge",
            OverlayGeometry.resolvePreferredTrayOnRight(
                mascotX = 20,
                mascotVisualWidthPx = 60,
                trayWidthPx = 132,
                gapPx = 10,
                safeLeftPx = 8,
                safeRightPx = 404
            )
        )
    }

    @Test
    fun testVariantBSideBySideAndNarrowScreenVerticalStackFallback() {
        // Wide viewport (e.g. tablet/landscape 800px): left-wing tray + right L2 modal side-by-side (>= 18px clearance)
        val widePlacement = OverlayGeometry.solveDialogPlacement(
            mascotX = 300,
            mascotY = 400,
            mascotVisualSizePx = 60,
            dialogWidthPx = 248,
            dialogHeightPx = 74,
            showMenu = true,
            isPairedTalk = false,
            isTrayOnRight = false,
            trayX = 244, // 300 - 10 - 46
            trayY = 367,
            trayWidthPx = 46,
            trayHeightPx = 126,
            safeLeftPx = 8,
            safeTopPx = 24,
            safeRightPx = 792,
            safeBottomPx = 880,
            crownGapPx = 15,
            variantBClearancePx = 18,
            verticalStackTrayGapPx = 12,
            cornerSafePx = 22f
        )
        assertFalse("Wide viewport should keep Variant B horizontal split", widePlacement.isVerticalStackFallback)
        assertTrue(
            "L2 modal must maintain >= 18px lateral clearance from left-wing tray right edge",
            widePlacement.xPx >= (244 + 46 + 18)
        )
        assertEquals("L2 modal sits 15px above crown", 400 - 15 - 74, widePlacement.yPx)

        // Narrow portrait viewport (390px wide) with 172px Settings drawer open:
        // Horizontal split would overlap/clip, so solver must stack L2 cleanly above both crown and tray top!
        val narrowPlacement = OverlayGeometry.solveDialogPlacement(
            mascotX = 190,
            mascotY = 420,
            mascotVisualSizePx = 60,
            dialogWidthPx = 248,
            dialogHeightPx = 74,
            showMenu = true,
            isPairedTalk = false,
            isTrayOnRight = false,
            trayX = 8,
            trayY = 387, // above crownY - 15? min(420 - 15 = 405, 387 - 12 = 375) -> 375 - 74 = 301
            trayWidthPx = 172,
            trayHeightPx = 126,
            safeLeftPx = 8,
            safeTopPx = 24,
            safeRightPx = 382,
            safeBottomPx = 820,
            crownGapPx = 15,
            variantBClearancePx = 18,
            verticalStackTrayGapPx = 12,
            cornerSafePx = 22f
        )
        assertTrue("Narrow portrait viewport must engage vertical-stack fallback", narrowPlacement.isVerticalStackFallback)
        assertEquals(
            "Vertical-stack fallback must place L2 at min(crownY - 15, wingTop - 12) - bubbleH",
            minOf(420 - 15, 387 - 12) - 74,
            narrowPlacement.yPx
        )
    }

    @Test
    fun testFlow1AndSnoozeTapTransitions() {
        // 1. Snoozed -> 1 tap wakes silently into calm patrol (zero bubble, zero tray)
        val wake = OverlayGeometry.resolveShellTapTransition(
            isSnoozed = true,
            showMenu = false,
            activeSubmenu = "",
            showBubble = false
        )
        assertTrue(wake.wokeFromSleepSilently)
        assertFalse(wake.nextSnoozed)
        assertFalse(wake.nextShowMenu)
        assertFalse(wake.nextShowBubble)

        // 2. Scenario 2 Flow 1: L5 Talk open -> 1 tap closes BOTH L5 & L2 (preserving draft) and opens 3-Button Tray
        val talkToTray = OverlayGeometry.resolveShellTapTransition(
            isSnoozed = false,
            showMenu = false,
            activeSubmenu = "TALK",
            showBubble = true
        )
        assertTrue(talkToTray.nextShowMenu)
        assertFalse(talkToTray.nextShowBubble)
        assertEquals("", talkToTray.nextActiveSubmenu)
        assertTrue(talkToTray.preserveChatDraft)

        // 3. Scenario 1 Variant B: Standalone L2 open -> 1 tap opens 3-Button Tray while keeping L2 open!
        val l2ToVariantB = OverlayGeometry.resolveShellTapTransition(
            isSnoozed = false,
            showMenu = false,
            activeSubmenu = "",
            showBubble = true
        )
        assertTrue(l2ToVariantB.nextShowMenu)
        assertTrue(l2ToVariantB.nextShowBubble)
        assertEquals("", l2ToVariantB.nextActiveSubmenu)

        // 4. Scenario 2 Flow 1: 3-Button Tray open (including Variant B) -> 1 tap closes everything to Pure Ambient Idle
        val trayToIdle = OverlayGeometry.resolveShellTapTransition(
            isSnoozed = false,
            showMenu = true,
            activeSubmenu = "",
            showBubble = true
        )
        assertFalse(trayToIdle.nextShowMenu)
        assertFalse(trayToIdle.nextShowBubble)
        assertEquals("", trayToIdle.nextActiveSubmenu)
        assertTrue(trayToIdle.triggerUnreadSnoozeIfUnread)
    }

    @Test
    fun testWordCountSpeechTtlAndExponentialUnreadSnooze() {
        // Word-count TTL: clamp(3.5 + 0.38 * words, 4.5, 12.0)s
        assertEquals(4500L, OverlayGeometry.computeSpeechWordCountTtlMs("Hi!"))
        assertEquals(7300L, OverlayGeometry.computeSpeechWordCountTtlMs("One two three four five six seven eight nine ten"))
        assertEquals(
            12000L,
            OverlayGeometry.computeSpeechWordCountTtlMs(
                List(35) { "word" }.joinToString(" ")
            )
        )

        // Exponential unaddressed snooze: min(300s, 5s * 2^k)
        assertEquals(5_000L, OverlayGeometry.computeUnreadExponentialSnoozeMs(0))
        assertEquals(10_000L, OverlayGeometry.computeUnreadExponentialSnoozeMs(1))
        assertEquals(20_000L, OverlayGeometry.computeUnreadExponentialSnoozeMs(2))
        assertEquals(300_000L, OverlayGeometry.computeUnreadExponentialSnoozeMs(8))
    }

    @Test
    fun testMascotAnchoringDuringMenuTransition() {
        val service = Robolectric.buildService(TinyAvatar::class.java).get()
        service.initPipelineForTest()
        val density = service.resources.displayMetrics.density
        val (w, h) = service.getMascotWindowDimensionsPx(density)
        service.layoutParams = WindowManager.LayoutParams().apply {
            width = w
            height = h
        }

        assertFalse("Service window starts in non-expanded state", service.isWindowExpanded)
        service.updateWindowSize(showMenu = true)
        assertTrue("Service window must be in expanded state when menu is open", service.isWindowExpanded)
        service.updateWindowSize(showMenu = false)
        assertFalse("Service window transitions back to non-expanded state when menu is closed", service.isWindowExpanded)
    }
}
