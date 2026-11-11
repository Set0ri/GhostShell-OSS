package com.example.ui.components.overlay

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.wrapContentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.tinyavatar.debugBounds

/**
 * MascotActionDockWing
 *
 * Modular container for the Two-Tone Outward-Expanding 3-Button-High Tray (`126.dp` locked height):
 *  - Spine only: `46x126.dp`
 *  - Vision `2x3` Drawer: `132x126.dp` (`46.dp` spine + `86.dp` drawer)
 *  - Settings `3x3` Drawer: `172x126.dp` (`46.dp` spine + `126.dp` drawer)
 *  - Preferred `left-wing` (`isTrayOnRight = false`), reversing Spine/Drawer horizontal order so
 *    the `46.dp` Spine always hugs the shell and the Drawer expands outward!
 */
@Composable
fun MascotActionDockWing(
    state: ShellRenderState,
    callbacks: ShellRenderCallbacks,
    mascotLeftDp: Dp,
    mascotTopDp: Dp,
    mascotSizeDp: Dp,
    isTrayOnRight: Boolean,
    isOnBottomHalf: Boolean = false,
    modifier: Modifier = Modifier
) {
    val targetTrayWidth = OverlayGeometry.trayTotalWidthDp(state.trayMode, state.showTray)
    val animatedContainerWidth by animateDpAsState(
        targetValue = targetTrayWidth,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioNoBouncy,
            stiffness = Spring.StiffnessMedium
        ),
        label = "mascot_dock_wing_width"
    )

    val containerHeightDp = OverlayGeometry.ActionTrayHeight + OverlayGeometry.TrayTooltipHeadroom
    val gapDp = OverlayGeometry.ElementGap

    val configuration = LocalConfiguration.current
    val screenWidthDp = configuration.screenWidthDp.dp
    val screenHeightDp = configuration.screenHeightDp.dp

    val rawContainerLeftDp = if (isTrayOnRight) {
        mascotLeftDp + mascotSizeDp + gapDp
    } else {
        mascotLeftDp - animatedContainerWidth - gapDp
    }
    val containerLeftDp = rawContainerLeftDp.coerceIn(
        OverlayGeometry.WindowPadding,
        (screenWidthDp - animatedContainerWidth - OverlayGeometry.WindowPadding).coerceAtLeast(OverlayGeometry.WindowPadding)
    )

    // Center the 126.dp tray body vertically relative to mascot (accounting for 28.dp top tooltip headroom)
    val trayBodyTopDp = (mascotTopDp + (mascotSizeDp - OverlayGeometry.ActionTrayHeight) / 2).coerceIn(
        OverlayGeometry.WindowPadding + OverlayGeometry.TrayTooltipHeadroom,
        (screenHeightDp - OverlayGeometry.ActionTrayHeight - OverlayGeometry.WindowPadding)
            .coerceAtLeast(OverlayGeometry.WindowPadding + OverlayGeometry.TrayTooltipHeadroom)
    )
    val containerTopDp = (trayBodyTopDp - OverlayGeometry.TrayTooltipHeadroom).coerceAtLeast(0.dp)

    Box(
        modifier = modifier
            .offset(x = containerLeftDp, y = containerTopDp)
            .wrapContentSize()
            .debugBounds(state.isTelemetryEnabled, "Action Dock Wing", Color.Magenta),
        contentAlignment = Alignment.TopCenter
    ) {
        UnifiedActionTrayContainer(
            state = state,
            callbacks = callbacks,
            isOnRightHalf = !isTrayOnRight
        )
    }
}
