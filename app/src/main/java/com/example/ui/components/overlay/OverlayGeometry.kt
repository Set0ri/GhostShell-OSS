package com.example.ui.components.overlay

import com.ghostnshell.mobile.TrayMetrics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.roundToLong

/**
 * Geometric Sizing, Spatial Solver, and Deterministic Tap-Transition Rules for GhostShell Overlay UI.
 *
 * 1:1 synchronized with canonical `GhostNShell 2.0/apps/shell_ui_rig/public/js/spatial_solver.js`
 * and `fsm.js`:
 *  - Default 50% scale (`0.50f` -> `60.dp`, labeled `"100%"` default; presets `75%`=45.dp, `100%`=60.dp, `145%`=87.dp)
 *  - Locked `162.dp` 3-button-high tray (`56.dp` darker spine, `170.dp` Vision `2x3`, `220.dp` Settings `3x3`)
 *  - Preferred `left-wing` tray orientation (reversing Spine/Drawer order so `56.dp` Spine hugs shell)
 *  - Scenario 1 (Variant B): Side-by-side `left-wing` tray + `right` L2 message (`>= 18.dp` lateral clearance)
 *    with automatic narrow-screen / edge vertical-stack fallback (`min(crownY - 15.dp, wingTop - 12.dp) - bubbleH`)
 *  - Scenario 2 (Flow 1): 1-tap L5 Talk -> Tray transition (preserving draft) and 1-tap Tray -> Pure Ambient Idle
 */
object OverlayGeometry {
    val MascotBaseSize: Dp = 120.dp
    /** Canonical default mascot visual size (`120.dp * 0.50f = 60.dp`). */
    val MascotSize: Dp = 60.dp
    val MinMascotHitTarget: Dp = 48.dp
    /** Unclipped crown headroom above mascot head so `28x27.dp` L1a bubble, `Zzz` wave & L3 hover pill never clip. */
    val MascotCrownHeadroom: Dp = 36.dp
    val MascotSideHeadroom: Dp = 24.dp

    val ElementGap: Dp = 10.dp
    val WindowPadding: Dp = 8.dp
    val BubbleCrownGap: Dp = 8.dp
    val HoverCrownGap: Dp = 5.dp
    val PairedChatGap: Dp = 7.dp
    val VariantBLateralClearance: Dp = 18.dp
    val VerticalStackTrayGap: Dp = 12.dp
    val ReplyPillBottomOverhang: Dp = 10.dp

    // Lateral Two-Tone Outward-Expanding 3-Button-High Tray (L4 / L6)
    val ActionDockWidth: Dp = TrayMetrics.SPINE.dp
    val VisionTrayWidth: Dp = (TrayMetrics.SPINE + TrayMetrics.VISION).dp
    val SettingsTrayWidth: Dp = (TrayMetrics.SPINE + TrayMetrics.SETTINGS).dp
    val ActionTrayHeight: Dp = TrayMetrics.HEIGHT.dp
    val ActionTrayCornerRadius: Dp = 23.dp
    val TrayTooltipHeadroom: Dp = 28.dp

    // L1b 3-Glyph Zzz Sleep Wave
    val SnoozePillWidth: Dp = 34.dp
    val SnoozePillHeight: Dp = 30.dp
    val SnoozePillOffsetAboveHead: Dp = 4.dp
    const val SNOOZE_ZZZ_TOTAL_MS: Long = 4800L
    const val SNOOZE_ZZZ_FADEOUT_MS: Long = 750L

    // L1a Standalone Filled Vector Notification Bubble (28x27.dp)
    val HeadNotificationWidth: Dp = 28.dp
    val HeadNotificationExpandedWidth: Dp = 28.dp
    val HeadNotificationHeight: Dp = 27.dp
    val HeadNotificationXOffsetRatio: Float = 0.56f
    val HeadNotificationYOffsetAboveHead: Dp = 2.dp
    const val DEFAULT_HEAD_TOP_RATIO: Float = 0.22f

    private val SHELL_HEAD_TOP_RATIOS: Map<String, Float> = mapOf(
        "antigravity" to 0.109f,
        "antigravity_ta_24fps" to 0.227f,
        "antigravity_witch_24fps" to 0.238f,
        "aria" to 0.078f,
        "brook" to 0.082f,
        "caitlyn" to 0.285f,
        "cc_24fps" to 0.238f,
        "chopper" to 0.102f,
        "cyra" to 0.102f,
        "draco" to 0.203f,
        "draco_24fps" to 0.211f,
        "ekko" to 0.285f,
        "franky" to 0.078f,
        "ghostshell" to 0.199f,
        "ghostshell_ghost" to 0.195f,
        "gojo" to 0.113f,
        "harry" to 0.207f,
        "hinata" to 0.074f,
        "hot_ta" to 0.246f,
        "ignis" to 0.203f,
        "jennie" to 0.102f,
        "jinbe" to 0.074f,
        "jinx" to 0.312f,
        "kallen_24fps" to 0.246f,
        "kaori" to 0.203f,
        "knight" to 0.449f,
        "retro_knight" to 0.449f,
        "korra" to 0.207f,
        "law" to 0.121f,
        "lisa" to 0.102f,
        "lucy_24fps" to 0.238f,
        "lucy_lounge_12fps" to 0.137f,
        "luffy" to 0.188f,
        "luffy_24fps" to 0.238f,
        "luffy_gear5_24fps" to 0.238f,
        "mel" to 0.285f,
        "menhera" to 0.082f,
        "menhera_chan" to 0.082f,
        "nami" to 0.074f,
        "nezuko" to 0.125f,
        "orbi_navy" to 0.43f,
        "orbi_pink" to 0.43f,
        "pip" to 0.113f,
        "raven_24fps" to 0.238f,
        "rei_ayanami_24fps" to 0.238f,
        "robin" to 0.078f,
        "roz" to 0.109f,
        "sanji" to 0.074f,
        "sora" to 0.109f,
        "toko" to 0.109f,
        "usopp" to 0.078f,
        "vesper" to 0.207f,
        "vi" to 0.277f,
        "viper" to 0.109f,
        "yor_forger_24fps" to 0.238f,
        "yoruichi_24fps" to 0.25f,
        "zero_lelouch_24fps" to 0.246f,
        "zero_two" to 0.102f,
        "zero_two_plugsuit_12fps" to 0.137f,
        "zerotwo" to 0.102f,
        "zoro" to 0.066f
    )

    fun headTopRatioForCharacter(characterIdOrAssetDir: String?): Float {
        val raw = characterIdOrAssetDir?.trim()?.lowercase().orEmpty()
        if (raw.isEmpty()) return DEFAULT_HEAD_TOP_RATIO
        SHELL_HEAD_TOP_RATIOS[raw]?.let { return it }
        val stripped = raw.removeSuffix("_shimeji")
        SHELL_HEAD_TOP_RATIOS[stripped]?.let { return it }
        return DEFAULT_HEAD_TOP_RATIO
    }

    fun headCrownOffsetDp(mascotSizeDp: Dp, characterIdOrAssetDir: String? = null): Dp =
        mascotSizeDp * headTopRatioForCharacter(characterIdOrAssetDir)

    // L1a Intermittent Peek Cadence & Unaddressed Exponential Snooze Constants
    const val MAX_UNREAD_PER_SHELL: Int = 2
    const val L1A_INITIAL_PEEK_MS: Long = 5200L
    const val L1A_REMINDER_PEEK_MS: Long = 3800L
    const val L1A_HOVER_HOLD_MS: Long = 3200L
    val L1A_REST_INTERVALS_MS: LongArray = longArrayOf(12_000L, 20_000L, 33_000L, 45_000L)

    /**
     * Per-shell autonomous slowdown cooldown after `ignoredCount` unacknowledged messages:
     *  - `0` -> `0L`
     *  - `1` -> `>= 15_000L` (`1.2x` normal cadence)
     *  - `2` -> `>= 300_000L` (`5m`, `12x` drastic slowdown)
     *  - `3` -> `>= 900_000L` (`15m`, `36x` slowdown)
     *  - `4+` -> `>= 1_800_000L` (`30m`, `72x` quiet-companionship mode)
     */
    fun computeIgnoredShellCooldownMs(ignoredCount: Int, baseCadenceMs: Long = 25_000L): Long {
        val base = baseCadenceMs.coerceAtLeast(5_000L)
        return when {
            ignoredCount <= 0 -> 0L
            ignoredCount == 1 -> maxOf(15_000L, (base * 1.2).toLong())
            ignoredCount == 2 -> maxOf(300_000L, base * 12L)
            ignoredCount == 3 -> maxOf(900_000L, base * 36L)
            else -> maxOf(1_800_000L, base * 72L)
        }
    }

    // L3 Minimal & Combined Hover Pill
    val HoverPillHeight: Dp = 24.dp
    val CombinedHoverPillHeight: Dp = 26.dp

    // L2 Minimal Companion Speech Modal & L5 Antigravity-Style Talk Composer
    val SpeechBubbleWidth: Dp = 248.dp
    val ExpandedSpeechBubbleWidth: Dp = 248.dp
    val SpeechBubbleHeight: Dp = 84.dp
    val TalkPanelWidth: Dp = 288.dp
    val TalkPanelHeight: Dp = 108.dp
    val VisionPanelWidth: Dp = (TrayMetrics.SPINE + TrayMetrics.VISION).dp
    val VisionPanelHeight: Dp = TrayMetrics.HEIGHT.dp
    val PerformancePanelWidth: Dp = 280.dp
    val PerformancePanelHeight: Dp = 490.dp

    fun mascotSizeDp(sizeScale: Float): Dp = (120f * sizeScale).dp

    /**
     * Damped sub-linear scaling for L1a Chat Notification Bubble, its green badge circle,
     * interior 3 breathing dots, and unread count number relative to canonical `60.dp` (`100%`) shell size.
     */
    fun notifBubbleScale(mascotSizeDp: Dp): Float {
        val ratio = (mascotSizeDp.value / 60f).coerceAtLeast(0.3f)
        return ratio.pow(0.38f).coerceIn(0.86f, 1.44f)
    }

    /**
     * Gentle damped sub-linear scaling for L3 Hover & Combined Hover-Notification Pill chrome.
     */
    fun uiChromeScale(mascotSizeDp: Dp): Float {
        val ratio = (mascotSizeDp.value / 60f).coerceAtLeast(0.3f)
        return ratio.pow(0.24f).coerceIn(0.92f, 1.24f)
    }

    /**
     * Dynamic unclipped crown headroom above mascot head so scaled L1a notification bubbles
     * never clip at larger shell sizes (`145%+`).
     */
    fun mascotCrownHeadroomDp(mascotSizeDp: Dp): Dp {
        val s = notifBubbleScale(mascotSizeDp)
        return max(MascotCrownHeadroom.value, 35f * s).dp
    }

    fun trayTotalWidthDp(trayMode: String, showTray: Boolean): Dp = when {
        !showTray -> ActionDockWidth
        trayMode.equals("VISION", ignoreCase = true) -> VisionTrayWidth
        else -> SettingsTrayWidth
    }

    /**
     * Canonical word-count speech TTL: `clamp(3.5 + 0.38 * words, 4.5, 12.0)` seconds.
     */
    fun computeSpeechWordCountTtlMs(text: String): Long {
        val clean = text.trim()
        val words = if (clean.isEmpty()) 0 else clean.split(Regex("\\s+")).count { it.isNotEmpty() }
        val seconds = (3.5 + 0.38 * words).coerceIn(4.5, 12.0)
        return (seconds * 1000.0).roundToLong()
    }

    /**
     * Exponential unaddressed snooze: $T_k = \min(300\text{s}, 5\text{s} \cdot 2^k)$ for $k \ge 0$.
     */
    fun computeUnreadExponentialSnoozeMs(dismissIndex: Int): Long {
        val clampedExp = dismissIndex.coerceIn(0, 10)
        val rawMs = 5000L * (1L shl clampedExp)
        return min(300_000L, rawMs)
    }

    /**
     * Resolves preferred tray wing side:
     * Preferred is `left-wing` (`isTrayOnRight = false`), placing the tray to the left of the shell
     * with the `56.dp` Spine hugging the shell and Drawer expanding leftward.
     * Flips to `right-wing` (`isTrayOnRight = true`) near the left screen edge when `left-wing` would clip.
     */
    fun resolvePreferredTrayOnRight(
        mascotX: Int,
        mascotVisualWidthPx: Int,
        trayWidthPx: Int,
        gapPx: Int,
        safeLeftPx: Int,
        safeRightPx: Int
    ): Boolean {
        val leftCandidateX = mascotX - gapPx - trayWidthPx
        if (leftCandidateX >= safeLeftPx) {
            return false // Preferred left-wing fits cleanly
        }
        val rightCandidateEnd = mascotX + mascotVisualWidthPx + gapPx + trayWidthPx
        if (rightCandidateEnd <= safeRightPx) {
            return true // Flip to right-wing near left screen edge
        }
        val leftSpace = mascotX - safeLeftPx
        val rightSpace = safeRightPx - (mascotX + mascotVisualWidthPx)
        return rightSpace > leftSpace
    }

    data class DialogPlacement(
        val xPx: Int,
        val yPx: Int,
        val tailOffsetPx: Float,
        val isTailOnTop: Boolean,
        val isVerticalStackFallback: Boolean
    )

    /**
     * Pure spatial solver for Standalone L2, Paired L2+L5, and Scenario 1 (Variant B) Tray + L2 coexistence.
     */
    fun solveDialogPlacement(
        mascotX: Int,
        mascotY: Int,
        mascotVisualSizePx: Int,
        dialogWidthPx: Int,
        dialogHeightPx: Int,
        showMenu: Boolean,
        isPairedTalk: Boolean,
        isTrayOnRight: Boolean,
        trayX: Int,
        trayY: Int,
        trayWidthPx: Int,
        trayHeightPx: Int,
        safeLeftPx: Int,
        safeTopPx: Int,
        safeRightPx: Int,
        safeBottomPx: Int,
        crownGapPx: Int,
        variantBClearancePx: Int,
        verticalStackTrayGapPx: Int,
        cornerSafePx: Float,
        headCrownOffsetPx: Int = 0
    ): DialogPlacement {
        val shellCenterX = mascotX + mascotVisualSizePx / 2f
        val crownY = mascotY + headCrownOffsetPx
        val maxDialogX = (safeRightPx - dialogWidthPx).coerceAtLeast(safeLeftPx)

        // Case 1: Variant B Coexistence (3-Button Tray open + Standalone L2 Speech Bubble open)
        if (showMenu && !isPairedTalk) {
            val trayRight = trayX + trayWidthPx
            if (!isTrayOnRight) {
                // Tray is on left-wing -> try placing L2 on opposite (right) side with >= 18.dp lateral clearance
                val minRightSideX = trayRight + variantBClearancePx
                val idealRightX = (shellCenterX - dialogWidthPx * 0.28f).roundToInt().coerceAtLeast(minRightSideX)
                if (minRightSideX + dialogWidthPx <= safeRightPx) {
                    val finalX = idealRightX.coerceIn(minRightSideX, maxDialogX)
                    val aboveY = crownY - crownGapPx - dialogHeightPx
                    val isTailTop = aboveY < safeTopPx
                    val finalY = if (!isTailTop) {
                        aboveY
                    } else {
                        (mascotY + mascotVisualSizePx + crownGapPx).coerceAtMost(
                            (safeBottomPx - dialogHeightPx).coerceAtLeast(safeTopPx)
                        )
                    }
                    val tailOffset = (shellCenterX - (finalX + dialogWidthPx / 2f)).coerceIn(
                        -(dialogWidthPx / 2f - cornerSafePx),
                        (dialogWidthPx / 2f - cornerSafePx)
                    )
                    return DialogPlacement(
                        xPx = finalX,
                        yPx = finalY,
                        tailOffsetPx = tailOffset,
                        isTailOnTop = isTailTop,
                        isVerticalStackFallback = false
                    )
                }
            } else {
                // Tray is on right-wing -> try placing L2 on opposite (left) side with >= 18.dp lateral clearance
                val maxLeftSideRight = trayX - variantBClearancePx
                val maxLeftX = maxLeftSideRight - dialogWidthPx
                if (maxLeftX >= safeLeftPx) {
                    val idealLeftX = (shellCenterX - dialogWidthPx * 0.72f).roundToInt()
                    val finalX = idealLeftX.coerceIn(safeLeftPx, maxLeftX)
                    val aboveY = crownY - crownGapPx - dialogHeightPx
                    val isTailTop = aboveY < safeTopPx
                    val finalY = if (!isTailTop) {
                        aboveY
                    } else {
                        (mascotY + mascotVisualSizePx + crownGapPx).coerceAtMost(
                            (safeBottomPx - dialogHeightPx).coerceAtLeast(safeTopPx)
                        )
                    }
                    val tailOffset = (shellCenterX - (finalX + dialogWidthPx / 2f)).coerceIn(
                        -(dialogWidthPx / 2f - cornerSafePx),
                        (dialogWidthPx / 2f - cornerSafePx)
                    )
                    return DialogPlacement(
                        xPx = finalX,
                        yPx = finalY,
                        tailOffsetPx = tailOffset,
                        isTailOnTop = isTailTop,
                        isVerticalStackFallback = false
                    )
                }
            }

            // Narrow-Screen / Edge Vertical-Stack Fallback:
            // Stack L2 cleanly above both shell crown and tray top: min(crownY - 15.dp, wingTop - 12.dp) - bubbleH
            val centeredX = (shellCenterX - dialogWidthPx / 2f).roundToInt().coerceIn(safeLeftPx, maxDialogX)
            val stackedBottom = min(crownY - crownGapPx, trayY - verticalStackTrayGapPx)
            val stackedY = stackedBottom - dialogHeightPx
            val isTailTop = stackedY < safeTopPx
            val finalY = if (!isTailTop) {
                stackedY
            } else {
                val belowBothTop = maxOf(mascotY + mascotVisualSizePx + crownGapPx, trayY + trayHeightPx + verticalStackTrayGapPx)
                belowBothTop.coerceAtMost((safeBottomPx - dialogHeightPx).coerceAtLeast(safeTopPx))
            }
            val tailOffset = (shellCenterX - (centeredX + dialogWidthPx / 2f)).coerceIn(
                -(dialogWidthPx / 2f - cornerSafePx),
                (dialogWidthPx / 2f - cornerSafePx)
            )
            return DialogPlacement(
                xPx = centeredX,
                yPx = finalY,
                tailOffsetPx = tailOffset,
                isTailOnTop = isTailTop,
                isVerticalStackFallback = true
            )
        }

        // Case 2: Standalone L2 Message OR Paired L2 + L5 Talk Stack
        val centeredX = (shellCenterX - dialogWidthPx / 2f).roundToInt().coerceIn(safeLeftPx, maxDialogX)
        val aboveY = crownY - crownGapPx - dialogHeightPx
        val isTailTop = aboveY < safeTopPx
        val finalY = if (!isTailTop) {
            aboveY
        } else {
            (mascotY + mascotVisualSizePx + crownGapPx).coerceAtMost(
                (safeBottomPx - dialogHeightPx).coerceAtLeast(safeTopPx)
            )
        }
        val tailOffset = (shellCenterX - (centeredX + dialogWidthPx / 2f)).coerceIn(
            -(dialogWidthPx / 2f - cornerSafePx),
            (dialogWidthPx / 2f - cornerSafePx)
        )
        return DialogPlacement(
            xPx = centeredX,
            yPx = finalY,
            tailOffsetPx = tailOffset,
            isTailOnTop = isTailTop,
            isVerticalStackFallback = false
        )
    }

    data class ShellTapTransition(
        val nextSnoozed: Boolean,
        val nextShowMenu: Boolean,
        val nextShowTray: Boolean,
        val nextTrayMode: String,
        val nextActiveSubmenu: String,
        val nextShowBubble: Boolean,
        val preserveChatDraft: Boolean = true,
        val triggerUnreadSnoozeIfUnread: Boolean = false,
        val wokeFromSleepSilently: Boolean = false
    )

    /**
     * Pure state machine resolver for tapping the Shell (`< 5.dp` drag):
     *  - Snoozed -> Wakes silently into calm patrol (zero speech bubble, zero tray opening).
     *  - Flow 1 (L5 Talk open) -> Closes BOTH L5 Talk & L2 Speech (preserving draft) and opens 3-Button Tray in 1 tap.
     *  - Flow 1 (3-Button Tray open, including Variant B) -> Closes everything to Pure Ambient Idle.
     *  - Variant B (Standalone L2 open, Tray closed) -> Opens 3-Button Tray while keeping L2 open!
     *  - Pure Ambient Idle -> Opens 3-Button Tray.
     */
    fun resolveShellTapTransition(
        isSnoozed: Boolean,
        showMenu: Boolean,
        activeSubmenu: String,
        showBubble: Boolean
    ): ShellTapTransition {
        if (isSnoozed) {
            return ShellTapTransition(
                nextSnoozed = false,
                nextShowMenu = false,
                nextShowTray = false,
                nextTrayMode = "",
                nextActiveSubmenu = "",
                nextShowBubble = false,
                preserveChatDraft = true,
                triggerUnreadSnoozeIfUnread = false,
                wokeFromSleepSilently = true
            )
        }
        if (activeSubmenu == "TALK") {
            return ShellTapTransition(
                nextSnoozed = false,
                nextShowMenu = true,
                nextShowTray = false,
                nextTrayMode = "",
                nextActiveSubmenu = "",
                nextShowBubble = false,
                preserveChatDraft = true,
                triggerUnreadSnoozeIfUnread = true
            )
        }
        if (showMenu) {
            return ShellTapTransition(
                nextSnoozed = false,
                nextShowMenu = false,
                nextShowTray = false,
                nextTrayMode = "",
                nextActiveSubmenu = "",
                nextShowBubble = false,
                preserveChatDraft = true,
                triggerUnreadSnoozeIfUnread = true
            )
        }
        if (showBubble) {
            // Scenario 1 — Variant B: keep standalone L2 open while opening 3-Button Tray!
            return ShellTapTransition(
                nextSnoozed = false,
                nextShowMenu = true,
                nextShowTray = false,
                nextTrayMode = "",
                nextActiveSubmenu = "",
                nextShowBubble = true,
                preserveChatDraft = true,
                triggerUnreadSnoozeIfUnread = false
            )
        }
        return ShellTapTransition(
            nextSnoozed = false,
            nextShowMenu = true,
            nextShowTray = false,
            nextTrayMode = "",
            nextActiveSubmenu = "",
            nextShowBubble = false,
            preserveChatDraft = true,
            triggerUnreadSnoozeIfUnread = false
        )
    }
}
