package com.example.ui.components.overlay

import android.view.MotionEvent
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInteropFilter
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import com.example.tinyavatar.debugBounds
import com.example.ui.components.AvatarSprite
import com.example.ui.components.CompanionShell

/**
 * MascotAvatarBox
 *
 * Core interactive viewport rendering the animated Shimeji Avatar sprite.
 * Strictly positioned at (mascotLeft, mascotTop) in the overlay window to guarantee
 * that its physical screen position (mascotAbsoluteX, mascotAbsoluteY) never shifts
 * during window resizing or component expansion passes.
 */
@OptIn(ExperimentalComposeUiApi::class)
@Composable
fun MascotAvatarBox(
    state: ShellRenderState,
    callbacks: ShellRenderCallbacks,
    mascotLeftDp: Dp,
    mascotTopDp: Dp,
    mascotSizeDp: Dp,
    isSnoozed: Boolean = false,
    modifier: Modifier = Modifier
) {
    val topOffsetWithBob = mascotTopDp + (if (isSnoozed) 0.dp else state.mascotGaitBobY.dp)

    Box(
        modifier = modifier
            .offset(x = mascotLeftDp, y = topOffsetWithBob)
            .size(mascotSizeDp)
            .debugBounds(
                state.isTelemetryEnabled,
                "Mascot Box (CX:${state.currentX} CY:${state.currentY})",
                Color.Cyan
            )
            .pointerInteropFilter { mEvent: MotionEvent ->
                callbacks.onTouchMascot(mEvent)
            }
    ) {
        val spriteSize = (120 * state.sizeScale).dp
        val lightProfile = remember(state.profile.selectedShellId) {
            val activeShell = CompanionShell.find(state.profile.selectedShellId)
            CompanionLighting.profileFor(activeShell.assetDirectory ?: activeShell.id)
        }
        val bobPx = with(LocalDensity.current) { (if (isSnoozed) 0f else state.mascotGaitBobY).dp.toPx() }

        if (state.isLightingEnabled) {
            MascotLightBackdrop(
                profile = lightProfile,
                heightAboveFloorPx = state.heightAboveFloorPx.toFloat(),
                groundCompensationPx = bobPx,
                state = state.avatarState,
                isDragging = state.isDragging,
                isSnoozed = isSnoozed,
                modifier = Modifier.size(spriteSize)
            )
        }
        AvatarSprite(
            state = state.avatarState,
            characterName = state.characterName,
            shellId = state.profile.selectedShellId,
            animationFrame = state.walkFrame,
            isFacingRight = (state.walkingDirection == 1),
            rotationDegrees = state.mascotRotationDegrees,
            sizeScale = state.sizeScale,
            squashStretchX = state.mascotScaleX,
            squashStretchY = state.mascotScaleY,
            customFrameIndex = state.walkFrame,
            customActionName = state.customActionName,
            duoPartnerShellId = state.duoPartnerShellId
        )
        if (state.isLightingEnabled) {
            MascotLightMotes(
                profile = lightProfile,
                state = state.avatarState,
                isSnoozed = isSnoozed,
                modifier = Modifier.size(spriteSize)
            )
        }
    }
}
