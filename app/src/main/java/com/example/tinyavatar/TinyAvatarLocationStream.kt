package com.example.tinyavatar

import android.util.Log
import com.example.ui.components.AvatarState
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow

object TinyAvatarLocationStream {
    private const val TAG = "TinyAvatarLocationStream"

    data class LocationState(
        val x: Int = 0,
        val y: Int = 0,
        val screenWidth: Int = 1080,
        val screenHeight: Int = 2400,
        val leftWallX: Int = -100,
        val rightWallX: Int = 730,
        val ceilingY: Int = 100,
        val floorY: Int = 1800,
        val contactSurface: String = "Initializing... ⏳",
        val isDragging: Boolean = false,
        val isSnoozed: Boolean = false,
        val isDocked: Boolean = false,
        val walkingDirection: Int = 1,
        val activeActionName: String = "Stand",
        val activeBehaviorName: String = "StandUp",
        val avatarState: AvatarState = AvatarState.IDLE,
        val rotationDegrees: Float = 0f
    )

    private val _liveState = MutableStateFlow(LocationState())
    val liveState = _liveState.asStateFlow()

    /**
     * Updates and publishes location details, automatically determining limits, 
     * rotation vectors, and active surfaces, with logging built in.
     */
    fun updateLocation(
        x: Int,
        y: Int,
        screenWidth: Int,
        screenHeight: Int,
        overlayWidth: Int,
        overlayHeight: Int,
        isDragging: Boolean,
        isSnoozed: Boolean,
        isDocked: Boolean,
        walkingDirection: Int,
        activeActionName: String,
        activeBehaviorName: String,
        avatarState: AvatarState,
        physicsFps: Int
    ) {
        val density = (overlayWidth / 320f).coerceAtLeast(1f)
        val mascotSize = (90 * density).toInt()
        val navBarHeight = (56 * density).toInt()

        val leftWall = 0
        val rightWall = screenWidth - mascotSize
        val ceiling = 0
        val floor = screenHeight - mascotSize - navBarHeight

        // Determine surface contact name
        val contactSurface = when {
            isSnoozed -> "Cosy Sleeping Spot 💤"
            isDragging -> "Held (Spacetime) 🫳"
            isDocked -> "Docked Surface ⚓"
            avatarState == AvatarState.FALLING -> "Airborne (Free Fall) 🪂"
            avatarState == AvatarState.CLIMBING_WALL && x < screenWidth / 2 -> "Left Firewall Boundary 🧱"
            avatarState == AvatarState.CLIMBING_WALL && x >= screenWidth / 2 -> "Right Firewall Boundary 🧱"
            avatarState == AvatarState.CEILING_WALK -> "Upside-Down Ceiling 🧗"
            y >= floor -> "Floor Ground Level 🏠"
            else -> "Ethereal Drift 🌌"
        }

        // Calculate visual rotation angles
        val rotationDegrees = when {
            isSnoozed -> 0f
            isDragging -> 0f
            avatarState == AvatarState.CLIMBING_WALL -> if (x < screenWidth / 2) 90f else -90f
            avatarState == AvatarState.CEILING_WALK -> 180f
            avatarState == AvatarState.FALLING -> (x * 0.5f) % 360f // fun spinning free-fall animation
            else -> 0f
        }

        val state = LocationState(
            x = x,
            y = y,
            screenWidth = screenWidth,
            screenHeight = screenHeight,
            leftWallX = leftWall,
            rightWallX = rightWall,
            ceilingY = ceiling,
            floorY = floor,
            contactSurface = contactSurface,
            isDragging = isDragging,
            isSnoozed = isSnoozed,
            isDocked = isDocked,
            walkingDirection = walkingDirection,
            activeActionName = activeActionName,
            activeBehaviorName = activeBehaviorName,
            avatarState = avatarState,
            rotationDegrees = rotationDegrees
        )

        _liveState.value = state

        val winX = TinyAvatar.instance?.safeLayoutParams?.x ?: 0
        val winY = TinyAvatar.instance?.safeLayoutParams?.y ?: 0
        val compX = TinyAvatar.instance?.windowComposeStateFlow?.value?.contentOffsetX ?: 0
        val compY = TinyAvatar.instance?.windowComposeStateFlow?.value?.contentOffsetY ?: 0

        // Seamless bridge to legacy telemetry object to keep dashboards 100% functional
        TinyAvatarTelemetry.update(
            TinyAvatarTelemetry.TelemetryData(
                x = x,
                y = y,
                winX = winX,
                winY = winY,
                compensationX = compX,
                compensationY = compY,
                state = avatarState,
                walkingDirection = walkingDirection,
                targetY = floor,
                physicsFps = physicsFps,
                screenWidth = screenWidth,
                screenHeight = screenHeight,
                isDragging = isDragging,
                activeBehavior = if (isSnoozed) "Snoozing ($activeActionName) 💤" else {
                    when (avatarState) {
                        AvatarState.IDLE -> "Deep Meditation (Idle)"
                        AvatarState.WALKING -> "Patrolling Interface (Walking)"
                        AvatarState.DRAGGED -> "Suspended in Spacetime (Dragged)"
                        AvatarState.SITTING -> "Analyzing Memory (Sitting)"
                        AvatarState.CHEERING -> "Cheering Up Master! (Cheering)"
                        AvatarState.CLIMBING_WALL -> "Ascending Firewall (Climbing)"
                        AvatarState.CEILING_WALK -> "Defying Gravitational Grid (Ceiling Walk)"
                        AvatarState.FALLING -> "Descending Gracefully (Falling)"
                    }
                },
                rotationDegrees = rotationDegrees,
                leftWallX = leftWall,
                rightWallX = rightWall,
                ceilingY = ceiling,
                floorY = floor,
                contactSurface = contactSurface
            )
        )
    }
}
