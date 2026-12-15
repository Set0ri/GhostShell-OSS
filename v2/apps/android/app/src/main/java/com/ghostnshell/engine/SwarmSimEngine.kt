package com.ghostnshell.engine

import com.ghostnshell.mobile.ShellSizing
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToLong
import kotlin.math.sin

class CompanionEntity(
    val companionId: Int,
    var shellId: String,
    var x: Float,
    var y: Float,
    var archetype: ShimejiArchetype,
) {
    var vx: Float = if (companionId % 2 == 0) -archetype.walkSpeed * 0.5f else archetype.walkSpeed * 0.5f
    var vy: Float = 0f
    var scaleX: Float = 1f
    var scaleY: Float = 1f
    var sizeScale: Float = ShellSizing.DEFAULT
    var explicitSizeOverride: Float? = null
    var rotation: Float = 0f
    var stateFlags: Int = 1
    var locomotionState: Int = 1
    var facingLeft: Boolean = vx < 0f
    var isGrounded: Boolean = true
    var isClimbing: Boolean = false
    var isPinned: Boolean = false
    var isSnoozed: Boolean = false
    var snoozeZzzUntilSec: Double = 0.0
    var currentActionId: Int = 1
    var currentActionName: String = "Walk"
    var actionUntilSec: Double = 0.0
    var lastClimbSec: Double = -20.0
    var lastTossSec: Double = -30.0
    var lastBumpSec: Double = -10.0
    var currentFrame: Int = 0
    var totalFrames: Int = 12
    var frameAccumSec: Float = 0f
    var auraIntensity: Float = 0.45f
    var auraHex: String = "#818CF8"
    var contactShadowY: Float = y
    var contactShadowOpacity: Float = 0.55f
    var speechText: String = ""
    var userInitiatedSpeech: Boolean = false
    var leasePriority: Int = 0
    var leaseHolder: String = ""
    var leaseExpiresSec: Double = 0.0
    val ui: ShellUiStateMachineKt = ShellUiStateMachineKt(x, y)

    fun snoozeZzzRemainingMs(nowSec: Double): Long {
        if (!isSnoozed) return 0L
        return ((snoozeZzzUntilSec - nowSec) * 1000.0).roundToLong().coerceAtLeast(0L)
    }

    fun isSnoozeZzzVisible(nowSec: Double): Boolean =
        isSnoozed && !ui.isDragging && snoozeZzzRemainingMs(nowSec) > 0L

    fun enterSilentSnooze(nowSec: Double, groundY: Float? = null) {
        isSnoozed = true
        vx = 0f
        vy = 0f
        speechText = ""
        userInitiatedSpeech = false
        ui.buttonTrayOpen = false
        ui.expandedMode = null
        ui.isHovered = false
        ui.isNotifHovered = false
        ui.bubble.clearAllForSnooze()
        snoozeZzzUntilSec = nowSec + 4.800
        if (!isPinned && isClimbing) {
            isClimbing = false
            isGrounded = false
            if (groundY != null) {
                y = groundY
                isGrounded = true
                locomotionState = 9
                currentActionName = "Sleep"
            } else {
                locomotionState = 9
                currentActionName = "Sleep"
            }
        } else if (!isPinned && !isGrounded && groundY != null) {
            y = groundY
            isGrounded = true
            locomotionState = 9
            currentActionName = "Sleep"
        } else {
            locomotionState = 9
            currentActionName = "Sleep"
        }
    }

    fun wakeFromSnooze() {
        isSnoozed = false
        isPinned = false
        snoozeZzzUntilSec = 0.0
        speechText = ""
        userInitiatedSpeech = false
        ui.buttonTrayOpen = false
        ui.expandedMode = null
        ui.bubble.chatDialogOpen = false
        ui.bubble.messageModalOpen = false
        locomotionState = 0
        currentActionName = "Stand"
    }

    fun haltLocomotionForAttention() {
        if (isSnoozed || isPinned || ui.isDragging) return
        vx = 0f
        if (isGrounded || isClimbing) {
            vy = 0f
        }
        if (locomotionState in setOf(1, 2, 5, 15, 16) || currentActionName.lowercase().let {
                it.contains("walk") || it.contains("run") || it.contains("dash") || it.contains("chase") || it.contains("crawl")
            }
        ) {
            locomotionState = 0
            currentActionName = "Stand"
        }
    }

    fun activeLeasePriority(nowSec: Double): Int {
        if (ui.isDragging || leasePriority >= 3) return 3
        if (leasePriority == 2 && nowSec < leaseExpiresSec) return 2
        return 0
    }
}

class SwarmSimEngine(var screenWidth: Int = 1080, var screenHeight: Int = 2200) {
    companion object {
        /** Minimum visible horizontal speed (px/s) before facing is forced to match motion. */
        const val FACING_RECONCILE_MIN_SPEED = 12f

        /** Walk, Run, Jump, Fall, Land, CeilingCrawl, Balloon, ForagingDash, FloorCrawl (Rust parity). */
        val MOVING_LOCOMOTION_STATES: Set<Int> = setOf(1, 2, 3, 4, 5, 7, 10, 15, 16)
    }

    val companions: MutableList<CompanionEntity> = ArrayList()
    val items: MutableList<WorldItemKt> = ArrayList()
    val scuffleBoard: MutableMap<String, MutableMap<String, Int>> = LinkedHashMap()
    val savedNicknames: MutableMap<String, String> = LinkedHashMap()
    val customRules: MutableList<CustomBehaviorRuleKt> = ArrayList()
    var knownCatalogIds: Set<String> = emptySet()
    var coupleStageIndex: Int = -1
    var coupleActive: Boolean = false
    var strawHatAssembled: Boolean = false
    var orbiAssembled: Boolean = false
    var orbiGroupStageIndex: Int = 0
    var orbiComfortFlip: Boolean = false
    private var lastOrbiInteractionSec: Double = -20.0

    data class StackLink(val carrierId: Int, val offsetY: Float, var remainingSec: Float)
    data class ActiveGroupRace(val runners: MutableList<Int>, val dir: Float, var remainingSec: Float)
    data class ActiveLeapfrog(val participants: MutableList<Int>, var dir: Float, var hopsRemaining: Int, var hopCooldownSec: Float)

    val stackLinks: MutableMap<Int, StackLink> = LinkedHashMap()
    var activeGroupRace: ActiveGroupRace? = null
    var activeLeapfrog: ActiveLeapfrog? = null
    var genericGroupPlayIndex: Int = 0
    private var lastGenericGroupInteractionSec: Double = -20.0
    var totalForagedItems: Int = 0
    var totalBumps: Long = 0L
    var totalPlayfulTosses: Long = 0L
    private var autoItemAccumSec: Float = 0f
    private var autoItemSeq: Int = 5000
    val directSnapshotBuffer: ByteBuffer =
        ByteBuffer.allocateDirect(256 * 64).order(ByteOrder.nativeOrder())

    fun groundY(): Float = max(120f, screenHeight.toFloat() - 72f)

    fun applySquashImpulse(companionId: Int, strength: Float) {
        val c = companions.firstOrNull { it.companionId == companionId } ?: return
        val s = strength.coerceIn(0.05f, 0.45f)
        c.scaleX = (1f + s).coerceAtMost(1.45f)
        c.scaleY = (1f - s * 0.85f).coerceAtLeast(0.55f)
    }

    fun triggerPlayfulToss(throwerId: Int, targetId: Int, nowSec: Double): Boolean {
        val thrower = companions.firstOrNull { it.companionId == throwerId } ?: return false
        val target = companions.firstOrNull { it.companionId == targetId } ?: return false
        if (thrower.companionId == target.companionId) return false
        if (thrower.isSnoozed || target.isSnoozed) return false
        if (thrower.ui.isAttentiveHoldActive() || target.ui.isAttentiveHoldActive()) return false
        val sign = if (target.x >= thrower.x) 1f else -1f
        thrower.facingLeft = sign < 0f
        thrower.currentActionName = "ThrowIe"
        thrower.actionUntilSec = nowSec + 2.2
        thrower.lastTossSec = nowSec
        target.vy = -440f
        target.vx = sign * 155f
        target.isGrounded = false
        target.isClimbing = false
        target.facingLeft = sign < 0f
        target.currentActionName = "Jump"
        target.actionUntilSec = nowSec + 1.8
        target.lastTossSec = nowSec
        applySquashImpulse(thrower.companionId, 0.20f)
        applySquashImpulse(target.companionId, 0.25f)
        totalPlayfulTosses += 1L
        syncDirectBuffer()
        return true
    }

    fun scanNeighbors(originId: Int): List<SwarmNeighborMatch> {
        val origin = companions.firstOrNull { it.companionId == originId } ?: return emptyList()
        val matches = ArrayList<SwarmNeighborMatch>()
        for (other in companions) {
            if (other.companionId == originId) continue
            val dx = other.x - origin.x
            val dy = other.y - origin.y
            val dist = hypot(dx, dy)
            val tier = SwarmFoveatedTier.classifyDistance(dist) ?: continue
            matches.add(SwarmNeighborMatch(other.companionId, other.shellId, dist, tier, dx, dy))
        }
        matches.sortWith(compareBy<SwarmNeighborMatch> { it.distance }.thenBy { it.companionId })
        return matches
    }

    fun step(dtRaw: Float, nowSec: Double, cascade: SettingsCascadeKt) {
        val dt = dtRaw.coerceIn(0.0005f, 0.05f)
        val preTickX = HashMap<Int, Float>(companions.size * 2).apply {
            for (c in companions) put(c.companionId, c.x)
        }
        val gy = groundY()
        val maxX = max(64f, screenWidth.toFloat() - 36f)
        val gravMul = cascade.gravityScale.coerceIn(0.50f, 3.00f)
        val bounceRest = cascade.bounceRestitution.coerceIn(0.10f, 0.95f)
        val friction = cascade.floorFriction.coerceIn(0.70f, 0.99f)
        val globalPace = cascade.paceMultiplier.coerceIn(0.20f, 2.00f)

        if (cascade.autoItemSpawnEnabled && items.size < 8) {
            autoItemAccumSec += dt
            val interval = cascade.itemSpawnIntervalSecs.coerceIn(5f, 60f)
            if (autoItemAccumSec >= interval) {
                autoItemAccumSec = 0f
                val seq = autoItemSeq++
                val kinds = arrayOf("meat", "coin", "boba", "tea")
                val spawnX = (96f + ((seq * 173) % max(160, screenWidth - 192))).coerceIn(48f, maxX)
                items.add(WorldItemKt(seq, kinds[seq % kinds.size], spawnX, 96f))
            }
        } else if (!cascade.autoItemSpawnEnabled) {
            autoItemAccumSec = 0f
        }

        for (it in items) {
            if (it.claimed) continue
            if (it.y < gy) {
                it.vy += 980f * gravMul * dt
                it.y = min(gy, it.y + it.vy * dt)
                if (it.y >= gy) it.vy = 0f
            }
        }

        for ((idx, c) in companions.withIndex()) {
            val eff = cascade.resolveEffective(c.shellId, idx == 0)
            c.sizeScale = (c.explicitSizeOverride ?: cascade.resolveSizeScale(c.shellId, idx == 0)).coerceIn(0.01f, 2.50f)
            c.ui.autoOpenChatOnUnread = eff.chatDisplayMode == "ShowChatMessage"
            if (cascade.doNotDisturb) {
                if (c.ui.bubble.unreadMessageCount > 0 || c.ui.bubble.pendingUnreadText.isNotEmpty()) {
                    c.ui.bubble.unreadMessageCount = 0
                    c.ui.bubble.pendingUnreadText = ""
                }
                if (!c.userInitiatedSpeech) {
                    c.speechText = ""
                    if (!c.ui.bubble.chatDialogOpen) {
                        c.ui.bubble.messageModalOpen = false
                    }
                }
            } else if (eff.speechCadence == "None" && !c.ui.bubble.chatDialogOpen && c.ui.bubble.unreadMessageCount == 0) {
                c.speechText = ""
                c.userInitiatedSpeech = false
            }
            c.scaleX += (1f - c.scaleX) * min(1f, dt * 11f)
            c.scaleY += (1f - c.scaleY) * min(1f, dt * 11f)
            val pace = physicalMultiplier(eff.physicalBehavior, c.companionId, eff.randomSeed) * globalPace
            c.frameAccumSec += dt * pace.coerceAtLeast(0.35f)
            if (c.frameAccumSec >= 1f / 24f) {
                c.frameAccumSec = 0f
                c.currentFrame = (c.currentFrame + 1) % max(1, c.totalFrames)
            }
            if (c.ui.isDragging) {
                c.x = c.ui.shellX
                c.y = c.ui.shellY
                val dragVx = c.ui.dragHistory.averageVelocity().first
                val targetRot = (dragVx * 0.00024f).coerceIn(-0.314f, 0.314f)
                val rotAlpha = 1f - 0.5.pow((dt / 0.050f).toDouble()).toFloat()
                c.rotation += (targetRot - c.rotation) * rotAlpha
                c.contactShadowY = gy
                c.contactShadowOpacity = (0.65f - ((gy - c.y).coerceAtLeast(0f) / 900f)).coerceIn(0.15f, 0.65f)
                continue
            }
            if (c.isSnoozed) {
                c.speechText = ""
                c.ui.buttonTrayOpen = false
                c.ui.expandedMode = null
                c.ui.bubble.clearAllForSnooze()
                if (!c.isPinned && (c.isClimbing || !c.isGrounded)) {
                    c.isClimbing = false
                    val grav = (if (c.archetype.hoverZeroG) 320f else 1180f) * gravMul
                    c.vy += grav * dt
                    c.y += c.vy * dt
                    if (c.y >= gy) {
                        c.y = gy
                        c.vy = 0f
                        c.isGrounded = true
                    }
                }
                c.vx = 0f
                if (c.isGrounded || c.isPinned) c.vy = 0f
                c.locomotionState = 9
                c.currentActionName = "Sleep"
                c.rotation *= 0.5.pow((dt / 0.03517f).toDouble()).toFloat()
                if (abs(c.rotation) < 0.002f) c.rotation = 0f
            } else if (c.isPinned || pace <= 0f || (c.ui.isAttentiveHoldActive() && (c.isGrounded || c.isClimbing))) {
                c.vx = 0f
                c.vy = 0f
                if (!c.isPinned && c.ui.isAttentiveHoldActive() && (
                        c.locomotionState in setOf(1, 2, 5, 15, 16) ||
                        c.currentActionName.lowercase().let {
                            it.contains("walk") || it.contains("run") || it.contains("dash") || it.contains("chase") || it.contains("crawl")
                        }
                    )
                ) {
                    c.locomotionState = 0
                    c.currentActionName = "Stand"
                }
                c.rotation *= 0.5.pow((dt / 0.03517f).toDouble()).toFloat()
                if (abs(c.rotation) < 0.002f) c.rotation = 0f
            } else if (stackLinks.containsKey(c.companionId)) {
                // Stacked companions track their carrier in stepGenericGroupBehaviors
            } else if (c.isClimbing) {
                c.x = (c.x + c.vx * pace * dt).coerceIn(24f, maxX)
                c.y = (c.y + c.vy * pace * dt).coerceIn(48f, gy)
                c.rotation *= 0.5.pow((dt / 0.03517f).toDouble()).toFloat()
                if (abs(c.rotation) < 0.002f) c.rotation = 0f
                if (c.y <= 48f && c.vy < 0f) {
                    c.y = 48f
                    c.vy = 0f
                    val dir = if (c.x <= screenWidth * 0.5f) 1f else -1f
                    c.vx = dir * 68f
                    c.facingLeft = dir < 0f
                    c.currentActionName = "CeilingCrawl"
                    c.locomotionState = 7
                    c.actionUntilSec = nowSec + 4.0
                } else if (c.y <= 50f && abs(c.vx) > 5f && (nowSec > c.actionUntilSec || c.x <= 28f || c.x >= maxX - 4f)) {
                    c.isClimbing = false
                    c.isGrounded = false
                    c.vy = 55f
                    c.currentActionName = "Fall"
                    c.locomotionState = 4
                    c.actionUntilSec = nowSec + 1.2
                }
            } else {
                if (!c.isGrounded) {
                    val grav = (if (c.archetype.hoverZeroG) 320f else 1180f) * gravMul
                    c.vy += grav * dt
                    if (c.ui.isAttentiveHoldActive()) {
                        c.vx = 0f
                    }
                }
                val nearestItem = if (!c.ui.isAttentiveHoldActive()) {
                    items.filter { !it.claimed }.minByOrNull { hypot(it.x - c.x, it.y - c.y) }
                } else null
                if (nearestItem != null && hypot(nearestItem.x - c.x, nearestItem.y - c.y) <= 420f) {
                    val dir = if (nearestItem.x >= c.x) 1f else -1f
                    c.vx = dir * max(135f, c.archetype.walkSpeed * 1.35f) * pace.coerceAtLeast(0.5f)
                    c.facingLeft = dir < 0f
                } else if (c.isGrounded && nowSec > c.actionUntilSec) {
                    // Autonomous state transition cycle (4 to 15s idle dwell, purposeful walking)
                    val pseudoRoll = (((nowSec * 1000.0).toLong() + c.companionId * 79L) and 0x3FFL) / 1024.0
                    val jumpChance = (c.archetype.jumpProb * 0.20f).coerceIn(0.01f, 0.08f)

                    if (c.locomotionState == 5) {
                        // Recover from Land -> enter calm Idle dwell
                        c.locomotionState = 0
                        c.currentActionName = "Stand"
                        c.vx = 0f
                        val dwellSec = 4.0 + pseudoRoll * 11.0 // 4.0 to 15.0 seconds
                        c.actionUntilSec = nowSec + (dwellSec / pace.coerceAtLeast(0.35f))
                    } else if (c.locomotionState == 1 && c.actionUntilSec > 0.0 && abs(c.vx) <= c.archetype.walkSpeed * 0.85f * pace) {
                        // Finished autonomous walking -> transition to Idle resting dwell
                        c.locomotionState = 0
                        c.currentActionName = "Stand"
                        c.vx = 0f
                        val dwellSec = 4.0 + pseudoRoll * 11.0 // 4.0 to 15.0 seconds
                        c.actionUntilSec = nowSec + (dwellSec / pace.coerceAtLeast(0.35f))
                    } else if (abs(c.vx) < 15f) {
                        // Transition from Idle -> either small jump hop or purposeful walk
                        if (pseudoRoll < jumpChance) {
                            c.vy = -380f
                            c.vx = (if (c.facingLeft) -1f else 1f) * c.archetype.walkSpeed * 0.65f * pace
                            c.isGrounded = false
                            c.locomotionState = 3 // Jump
                            c.currentActionName = "Jump"
                            c.actionUntilSec = nowSec + 1.6
                        } else {
                            // Purposeful walk across screen (4.0 to 9.0s)
                            c.locomotionState = 1 // Walk
                            c.currentActionName = "Walk"
                            val walkDuration = 4.0 + (pseudoRoll * 5.0)
                            c.actionUntilSec = nowSec + walkDuration
                            val dir = if (c.facingLeft) -1f else 1f
                            c.vx = dir * c.archetype.walkSpeed * 0.70f * pace
                        }
                    }
                }
                val stepVx = if (c.isGrounded) c.vx * pace.coerceIn(0.2f, 2.0f) else c.vx
                c.x += stepVx * dt
                c.y += c.vy * dt
                if (c.y < 36f && c.vy < 0f) {
                    c.y = 36f
                    c.vy = -c.vy * bounceRest
                }
                if (c.x <= 32f || c.x >= maxX) {
                    val hitLeft = c.x <= 32f
                    c.x = if (hitLeft) 32f else maxX
                    if (!c.isGrounded && abs(c.vx) > 240f) {
                        c.vx = (if (hitLeft) abs(c.vx) else -abs(c.vx)) * bounceRest
                        c.facingLeft = c.vx < 0f
                        applySquashImpulse(c.companionId, 0.22f)
                    } else {
                        val climbRoll = (((nowSec * 1000.0).toLong() + c.companionId * 131L) and 0x3FFL) / 1024f
                        if (c.isGrounded && !c.archetype.hoverZeroG && nowSec - c.lastClimbSec > 8.0 && climbRoll < c.archetype.climbProb) {
                            c.isClimbing = true
                            c.isGrounded = false
                            c.vx = 0f
                            c.vy = -max(78f, c.archetype.walkSpeed * 0.72f)
                            c.facingLeft = hitLeft
                            c.currentActionName = "ClimbWall"
                            c.locomotionState = 6
                            c.actionUntilSec = nowSec + 4.5
                            c.lastClimbSec = nowSec
                        } else {
                            val rebound = abs(c.vx).takeIf { it > 25f } ?: (c.archetype.walkSpeed * 0.6f * pace.coerceAtLeast(0.2f))
                            c.vx = if (hitLeft) rebound else -rebound
                            c.facingLeft = !hitLeft
                        }
                    }
                }
                if (c.y >= gy && !c.isClimbing) {
                    val wasAirborne = !c.isGrounded
                    if (c.vy > 420f) {
                        applySquashImpulse(c.companionId, 0.28f)
                        c.y = gy
                        c.vy = -c.vy * (bounceRest * 0.55f)
                        c.vx *= friction
                        if (abs(c.vy) < 95f) {
                            c.vy = 0f
                            c.isGrounded = true
                            c.locomotionState = 5 // Land
                            c.currentActionName = "Landing"
                            c.actionUntilSec = nowSec + 1.5 // 1.5 second landing pause
                        } else {
                            c.isGrounded = false
                        }
                    } else {
                        if (c.vy > 160f) applySquashImpulse(c.companionId, 0.24f)
                        c.y = gy
                        c.vy = 0f
                        c.isGrounded = true
                        if (wasAirborne) {
                            c.locomotionState = 5 // Land
                            c.currentActionName = "Landing"
                            c.vx = 0f
                            c.actionUntilSec = nowSec + 1.5 // 1.5 second landing pause
                        } else if (c.locomotionState != 1) {
                            // Apply friction only when not in active Walk state
                            c.vx *= (0.95f + (friction - 0.70f) * 0.14f).coerceIn(0.92f, 0.992f)
                        }
                    }
                } else if (!c.isClimbing) {
                    c.isGrounded = false
                }
                val targetRot = when {
                    !c.isGrounded && !c.isClimbing -> (c.vx / 600f).coerceIn(-0.18f, 0.18f)
                    // Grounded walking stays upright (1.0 parity, matches Rust kinematics).
                    else -> 0f
                }
                val decayAlpha = 1f - 0.5.pow((dt / 0.03517f).toDouble()).toFloat()
                c.rotation += (targetRot - c.rotation) * decayAlpha
                if (targetRot == 0f && abs(c.rotation) < 0.002f) c.rotation = 0f
            }
            c.ui.shellX = c.x
            c.ui.shellY = c.y
            c.contactShadowY = gy
            c.contactShadowOpacity = (0.68f - ((gy - c.y).coerceAtLeast(0f) / 850f)).coerceIn(0.16f, 0.72f)
            if (nowSec > c.actionUntilSec && !c.isPinned && !c.isSnoozed && !c.isClimbing && !c.ui.isAttentiveHoldActive()) {
                c.currentActionName = if (abs(c.vx) > 15f && pace > 0f) "Walk" else "Stand"
                c.auraIntensity = if (abs(c.vx) > 120f) 0.62f else 0.42f
            }
        }
        stepGenericGroupBehaviors(nowSec, dt, cascade)
        resolveCollisionsAndForaging(nowSec, cascade)
        reconcileFacingWithMotion(preTickX, dt)
        syncDirectBuffer()
    }

    /**
     * Anti-moonwalk pass (mirrors Rust `SharedGhostEngine::reconcile_facing_with_motion`):
     * sprites always face their real direction of travel, regardless of which subsystem
     * (bumps, tosses, foraging, duels) last wrote `facingLeft`.
     */
    internal fun reconcileFacingWithMotion(preTickX: Map<Int, Float>, dt: Float) {
        if (dt <= 0f) return
        for (c in companions) {
            if (c.ui.isDragging) continue
            // Android renders the walk cycle whenever |vx| > 15 (e.g. foraging while state==Idle).
            val moving = c.locomotionState in MOVING_LOCOMOTION_STATES || (!c.isClimbing && abs(c.vx) > 15f)
            if (!moving) continue
            val x0 = preTickX[c.companionId] ?: continue
            val dx = c.x - x0
            if (!dx.isFinite() || abs(dx / dt) < FACING_RECONCILE_MIN_SPEED) continue
            val movingLeft = dx < 0f
            if (c.facingLeft != movingLeft) {
                c.facingLeft = movingLeft
                if (stackLinks.containsKey(c.companionId) || c.locomotionState == 1 || c.locomotionState == 2 || c.locomotionState == 15 || c.locomotionState == 16) {
                    c.vx = if (movingLeft) -abs(c.vx) else abs(c.vx)
                }
            }
        }
    }

    fun physicalMultiplier(profile: String, companionId: Int, randomSeed: Long = 42L): Float = when (profile) {
        "Idle" -> 0f
        "Zen" -> 0.20f
        "Chill" -> 0.35f
        "Active" -> 1.50f
        "Emotional" -> 1.25f
        "Random" -> {
            val table = floatArrayOf(0.35f, 0.65f, 1.0f, 1.35f, 1.55f)
            table[((companionId * 31L + abs(randomSeed)).mod(5L)).toInt()]
        }
        else -> 1.0f
    }

    private fun resolveCollisionsAndForaging(nowSec: Double, cascade: SettingsCascadeKt) {
        val bumpedThisStep = HashSet<Int>()
        for (i in 0 until companions.size) {
            for (j in i + 1 until companions.size) {
                val a = companions[i]
                val b = companions[j]
                if (a.ui.isDragging || b.ui.isDragging) continue
                if (a.isSnoozed || b.isSnoozed) continue
                if (a.ui.isAttentiveHoldActive() || b.ui.isAttentiveHoldActive()) continue
                if (stackLinks.containsKey(a.companionId) || stackLinks.containsKey(b.companionId)) continue
                if (activeLeapfrog?.participants?.contains(a.companionId) == true || activeLeapfrog?.participants?.contains(b.companionId) == true) continue
                if (bumpedThisStep.contains(a.companionId) || bumpedThisStep.contains(b.companionId)) continue
                if (nowSec - a.lastBumpSec < 0.30 || nowSec - b.lastBumpSec < 0.30) continue
                val dx = b.x - a.x
                val dy = b.y - a.y
                val dist = hypot(dx, dy)
                if (dist in 0.01f..36f && (b.vx - a.vx) * dx < 0f) {
                    val impulse = max(140f, (abs(a.vx) + abs(b.vx)) * 0.55f)
                    val sign = if (dx >= 0f) 1f else -1f
                    val push = ((36.5f - dist).coerceAtLeast(0f)) * 0.5f
                    a.x -= sign * push
                    b.x += sign * push
                    a.vx = -sign * impulse
                    b.vx = sign * impulse
                    a.facingLeft = a.vx < 0f
                    b.facingLeft = b.vx < 0f
                    a.lastBumpSec = nowSec
                    b.lastBumpSec = nowSec
                    applySquashImpulse(a.companionId, 0.26f)
                    applySquashImpulse(b.companionId, 0.26f)
                    bumpedThisStep.add(a.companionId)
                    bumpedThisStep.add(b.companionId)
                    totalBumps += 1L
                } else if (
                    dist in 37f..56f &&
                    a.isGrounded && b.isGrounded &&
                    !a.isPinned && !b.isPinned &&
                    !a.isSnoozed && !b.isSnoozed &&
                    nowSec - a.lastTossSec > 18.0 &&
                    nowSec - b.lastTossSec > 18.0 &&
                    (a.archetype == ShimejiArchetype.HYPERACTIVE || a.archetype == ShimejiArchetype.DYNAMIC_RUSHER)
                ) {
                    val tossRoll = (((nowSec * 1000.0).toLong() + a.companionId * 53L + b.companionId * 19L) and 0x3FFL) / 1024f
                    if (tossRoll < 0.035f) {
                        triggerPlayfulToss(a.companionId, b.companionId, nowSec)
                        bumpedThisStep.add(a.companionId)
                        bumpedThisStep.add(b.companionId)
                    }
                }
            }
        }
        for (item in items) {
            if (item.claimed) continue
            val contenders = companions.filter { !it.isSnoozed && hypot(it.x - item.x, it.y - item.y) <= 48f }
            if (contenders.isEmpty()) continue
            item.contested = contenders.size >= 2
            val winner = contenders.maxByOrNull { c ->
                c.archetype.walkSpeed + ((c.companionId * 37 + item.id * 17) % 53)
            } ?: continue
            item.claimed = true
            totalForagedItems += 1
            recordScuffleStat(winner.shellId, "items_collected", 1)
            if (contenders.size >= 2) {
                recordScuffleStat(winner.shellId, "wins", 1)
                if (maySpeakAutomatically(cascade, winner)) {
                    winner.speechText = "Got the ${item.itemType}!"
                    winner.userInitiatedSpeech = false
                    winner.ui.bubble.messageModalOpen = true
                }
                winner.currentActionName = "PoseVictory"
                winner.actionUntilSec = nowSec + 3.0
                for (loser in contenders) {
                    if (loser.companionId != winner.companionId) {
                        recordScuffleStat(loser.shellId, "losses", 1)
                        loser.vx = if (loser.x < winner.x) -135f else 135f
                    }
                }
            }
        }
        items.removeAll { it.claimed }
        if (nowSec - lastOrbiInteractionSec >= 14.0) {
            val pink = companions.firstOrNull { !it.isSnoozed && !it.ui.isDragging && canonicalizeId(it.shellId) == "orbi_pink" }
            val navy = companions.firstOrNull { !it.isSnoozed && !it.ui.isDragging && canonicalizeId(it.shellId) == "orbi_navy" }
            if (pink != null && navy != null && hypot(pink.x - navy.x, pink.y - navy.y) <= 160f) {
                lastOrbiInteractionSec = nowSec
                triggerOrbiGroupStage(pink, navy, nowSec, cascade)
            }
        }
        // A formation moves the whole group. Let both partners finish recoil first.
        if (nowSec - lastGenericGroupInteractionSec >= 18.0 && stackLinks.isEmpty() &&
            activeGroupRace == null && activeLeapfrog == null && companions.none { nowSec - it.lastBumpSec < .30 }) {
            var closePairFound = false
            for (i in 0 until companions.size) {
                val a = companions[i]
                if (a.isSnoozed || a.ui.isDragging || !a.isGrounded) continue
                for (j in i + 1 until companions.size) {
                    val b = companions[j]
                    if (b.isSnoozed || b.ui.isDragging || !b.isGrounded) continue
                    if (hypot(a.x - b.x, a.y - b.y) <= 140f) {
                        closePairFound = true
                        break
                    }
                }
                if (closePairFound) break
            }
            if (closePairFound) {
                lastGenericGroupInteractionSec = nowSec
                triggerGenericGroupBehavior(nowSec, cascade, null)
            }
        }
        for ((idx, c) in companions.withIndex()) {
            if (c.isSnoozed) continue
            val nearest = scanNeighbors(c.companionId).firstOrNull() ?: continue
            val eff = cascade.resolveEffective(c.shellId, idx == 0)
            for (rule in customRules) {
                if (!rule.enabled || !rule.matchesShell(c.shellId)) continue
                if (rule.probability <= 0f) continue
                if (rule.probability < 1f) {
                    val roll = (((nowSec * 1000.0).toLong() + c.companionId * 97L + rule.id.hashCode()) and 0x3FFL) / 1024f
                    if (roll > rule.probability) continue
                }
                if (nearest.tier.ordinal <= rule.triggerTier.ordinal) {
                    if (rule.playAction.isNotBlank()) {
                        c.currentActionName = rule.playAction
                        c.actionUntilSec = nowSec + 3.0
                        if (rule.playAction.contains("jump", ignoreCase = true) && c.isGrounded) {
                            c.vy = -380f
                            c.isGrounded = false
                        }
                    }
                    if (!cascade.doNotDisturb && eff.speechCadence != "None" && rule.speakText.isNotBlank()) {
                        val charName = getCharacterName(c.shellId, "default_user", c.shellId)
                        val targetName = getCharacterName(nearest.shellId, "default_user", nearest.shellId)
                        val uName = cascade.userDisplayName.ifBlank { "Explorer" }
                        c.speechText = SafeLinearMacroEngineKt.substitute(
                            rule.speakText,
                            mapOf("char" to charName, "character_name" to charName, "user" to uName, "user_name" to uName, "target" to targetName),
                        )
                        c.userInitiatedSpeech = false
                        c.ui.bubble.messageModalOpen = true
                    }
                }
            }
        }
    }

    fun canonicalizeId(raw: String): String {
        val trimmed = raw.trim()
        if (trimmed in knownCatalogIds || trimmed in scuffleBoard || companions.any { it.shellId == trimmed }) {
            return trimmed
        }
        val lower = trimmed.lowercase()
        if (lower in knownCatalogIds || lower in scuffleBoard || companions.any { it.shellId == lower }) {
            return lower
        }
        return ShellCatalogData.canonicalizeShellId(trimmed, knownCatalogIds)
    }

    fun recordScuffleStat(shellId: String, field: String, delta: Int) {
        val norm = canonicalizeId(shellId)
        val stats = scuffleBoard.getOrPut(norm) { linkedMapOf("wins" to 0, "losses" to 0, "items_collected" to 0) }
        stats[field] = (stats[field] ?: 0) + delta
    }

    fun setCharacterName(aiId: String, humanUserId: String, nickname: String) {
        savedNicknames["${canonicalizeId(aiId)}::${humanUserId.trim()}"] = nickname.trim()
    }

    fun getCharacterName(aiId: String, humanUserId: String, defaultName: String): String =
        savedNicknames["${canonicalizeId(aiId)}::${humanUserId.trim()}"] ?: defaultName

    fun triggerOrbiGroupStage(
        pink: CompanionEntity,
        navy: CompanionEntity,
        nowSec: Double,
        cascade: SettingsCascadeKt,
        actionOverride: String? = null
    ) {
        data class OrbiStageSpec(
            val id: String,
            val pinkAction: String,
            val navyAction: String,
            val pinkLine: String,
            val navyLine: String,
            val locoState: Int
        )
        val specs = listOf(
            OrbiStageSpec("orbi_snow_day_play", "snow_day_custom", "snow_day_custom", "Orbi Pink: Catching crystal snowflakes with you!", "Orbi Navy: Snow telemetry calibrated — flurry mode active.", 11),
            OrbiStageSpec("orbi_binary_orbit", "balloon", "balloon", "Orbi Pink: Launching into binary zero-G orbit!", "Orbi Navy: Twin planetary trajectory locked in harmony.", 10),
            OrbiStageSpec("orbi_confetti_cheer", "cheer", "cheer", "Orbi Pink: Confetti blast for a great streak!", "Orbi Navy: Morale telemetry peaking at 100%.", 8),
            OrbiStageSpec(
                "orbi_raincloud_comfort",
                if (orbiComfortFlip) "hello" else "cry",
                if (orbiComfortFlip) "cry" else "hello",
                if (orbiComfortFlip) "Orbi Pink: Right beside you — waving that cloud away!" else "Orbi Pink: Tiny raincloud overhead...",
                if (orbiComfortFlip) "Orbi Navy: Tiny drizzle overhead... feeling better already!" else "Orbi Navy: Right beside you, twin — clearing the skies!",
                11
            ),
            OrbiStageSpec("orbi_sync_dash", "dash", "dash", "Orbi Pink: Twin orbital thrusters at full speed!", "Orbi Navy: Zooming across the screen side-by-side.", 15),
            OrbiStageSpec("orbi_cozy_nap", "sleep", "sleep", "Orbi Pink: Nestling in for a cozy orbital nap...", "Orbi Navy: Planetary batteries recharging in standby...", 9)
        )
        val stage = if (actionOverride != null) {
            specs.firstOrNull { it.id == actionOverride.lowercase() } ?: specs[0]
        } else {
            val picked = specs[orbiGroupStageIndex % specs.size]
            orbiGroupStageIndex = (orbiGroupStageIndex + 1) % specs.size
            picked
        }
        if (stage.id == "orbi_raincloud_comfort") {
            orbiComfortFlip = !orbiComfortFlip
        }
        val midX = ((pink.x + navy.x) * 0.5f).coerceIn(80f, max(80f, screenWidth - 80f))
        val gy = groundY()
        when (stage.id) {
            "orbi_binary_orbit" -> {
                pink.x = midX - 42f; navy.x = midX + 42f
                pink.vx = 120f; navy.vx = -120f
                pink.vy = -260f; navy.vy = -260f
                pink.isGrounded = false; navy.isGrounded = false
                pink.facingLeft = false; navy.facingLeft = true
            }
            "orbi_sync_dash" -> {
                val dashRight = midX < screenWidth * 0.5f
                pink.x = midX - 28f; navy.x = midX + 28f
                pink.y = gy; navy.y = gy
                val dvx = if (dashRight) 220f else -220f
                pink.vx = dvx; navy.vx = dvx
                pink.vy = 0f; navy.vy = 0f
                pink.facingLeft = !dashRight; navy.facingLeft = !dashRight
            }
            else -> {
                pink.x = midX - 32f; navy.x = midX + 32f
                pink.y = gy; navy.y = gy
                pink.vx = 0f; navy.vx = 0f
                pink.vy = if (stage.id == "orbi_confetti_cheer") -120f else 0f
                navy.vy = if (stage.id == "orbi_confetti_cheer") -120f else 0f
                pink.facingLeft = false; navy.facingLeft = true
            }
        }
        pink.locomotionState = stage.locoState
        navy.locomotionState = stage.locoState
        pink.currentActionName = stage.pinkAction
        navy.currentActionName = stage.navyAction
        pink.actionUntilSec = nowSec + 4.5
        navy.actionUntilSec = nowSec + 4.5
        pink.auraIntensity = 0.72f
        navy.auraIntensity = 0.72f
        if (maySpeakAutomatically(cascade, pink)) {
            pink.speechText = stage.pinkLine; pink.userInitiatedSpeech = false; pink.ui.bubble.messageModalOpen = true
        }
        if (maySpeakAutomatically(cascade, navy)) {
            navy.speechText = stage.navyLine; navy.userInitiatedSpeech = false; navy.ui.bubble.messageModalOpen = true
        }
        orbiAssembled = true
        syncDirectBuffer()
    }

    fun triggerGenericGroupBehavior(
        nowSec: Double,
        cascade: SettingsCascadeKt,
        behaviorOverride: String? = null
    ): Boolean {
        val participants = companions.filter { !it.isSnoozed && !it.isPinned && !it.ui.isDragging }.take(4)
        if (participants.size < 2) return false

        val chosen = when (behaviorOverride?.trim()?.lowercase()) {
            "stack", "group_stack", "stack_tower", "tower" -> { genericGroupPlayIndex = 1; 0 }
            "race", "group_race", "sprint_race", "sprint" -> { genericGroupPlayIndex = 2; 1 }
            "leapfrog", "group_leapfrog", "leap_frog", "vault" -> { genericGroupPlayIndex = 0; 2 }
            else -> {
                val cur = genericGroupPlayIndex % 3
                genericGroupPlayIndex = (cur + 1) % 3
                cur
            }
        }

        stackLinks.clear()
        activeGroupRace = null
        activeLeapfrog = null

        val midX = (participants.sumOf { it.x.toDouble() }.toFloat() / participants.size)
            .coerceIn(90f, max(90f, screenWidth - 90f))
        val gy = groundY()
        val dir = if (midX < screenWidth * 0.5f) 1f else -1f
        val names = participants.joinToString(", ") { it.shellId }
        val leader = participants[0]

        val dialogue = when (chosen) {
            0 -> {
                for ((tier, comp) in participants.withIndex()) {
                    comp.x = midX
                    comp.y = (gy - tier * 58f).coerceAtLeast(36f)
                    comp.vx = dir * 55f
                    comp.vy = 0f
                    comp.facingLeft = dir < 0f
                    comp.actionUntilSec = nowSec + 5.2
                    if (tier == 0) {
                        comp.isGrounded = true
                        comp.locomotionState = 1
                        comp.currentActionName = "Walk"
                    } else {
                        comp.isGrounded = false
                        val isTop = tier + 1 == participants.size
                        comp.locomotionState = if (isTop) 8 else 6
                        comp.currentActionName = "StackRide"
                        stackLinks[comp.companionId] = StackLink(participants[tier - 1].companionId, 58f, 5.2f)
                    }
                }
                "Companion Tower! $names stacked ${participants.size} high on the navigation bar!"
            }
            1 -> {
                val ids = mutableListOf<Int>()
                for ((idx, comp) in participants.withIndex()) {
                    ids.add(comp.companionId)
                    comp.x = (midX - dir * 32f + idx * 18f).coerceIn(32f, max(40f, screenWidth - 32f))
                    comp.y = gy
                    comp.vx = dir * (210f + idx * 18f)
                    comp.vy = 0f
                    comp.isGrounded = true
                    comp.facingLeft = dir < 0f
                    comp.locomotionState = 15
                    comp.currentActionName = "dash"
                    comp.actionUntilSec = nowSec + 2.8
                }
                activeGroupRace = ActiveGroupRace(ids, dir, 2.6f)
                "SPRINT RACE! $names! Ready... GO!"
            }
            else -> {
                val ordered = if (dir > 0f) participants.sortedBy { it.x } else participants.sortedByDescending { it.x }
                val spacing = 74f
                val startX = (midX - dir * ((ordered.size - 1) * spacing * 0.5f)).coerceIn(40f, max(60f, screenWidth - 40f))
                for ((idx, comp) in ordered.withIndex()) {
                    comp.x = (startX + dir * idx * spacing).coerceIn(32f, max(40f, screenWidth - 32f))
                    comp.y = gy
                    comp.facingLeft = dir < 0f
                    comp.actionUntilSec = nowSec + 1.2
                    if (idx == 0) {
                        comp.vx = dir * 215f
                        comp.vy = -410f
                        comp.isGrounded = false
                        comp.locomotionState = 3
                        comp.currentActionName = "jump"
                    } else {
                        comp.vx = 0f
                        comp.vy = 0f
                        comp.isGrounded = true
                        comp.locomotionState = 6
                        comp.currentActionName = "sit"
                    }
                }
                activeLeapfrog = ActiveLeapfrog(ordered.map { it.companionId }.toMutableList(), dir, 2, 1.05f)
                "Leapfrog! $names are vaulting across the taskbar!"
            }
        }
        if (maySpeakAutomatically(cascade, leader)) {
            leader.speechText = dialogue
            leader.userInitiatedSpeech = false
            leader.ui.bubble.messageModalOpen = true
        }
        syncDirectBuffer()
        return true
    }

    private fun maySpeakAutomatically(cascade: SettingsCascadeKt, shell: CompanionEntity): Boolean =
        !cascade.doNotDisturb && cascade.resolveEffective(shell.shellId, companions.firstOrNull() === shell).speechCadence != "None"

    private fun stepGenericGroupBehaviors(nowSec: Double, dt: Float, cascade: SettingsCascadeKt) {
        if (dt <= 0f) return
        if (stackLinks.isNotEmpty()) {
            val toDetach = mutableListOf<Pair<Int, Boolean>>()
            val keys = stackLinks.keys.toList()
            for ((idx, riderId) in keys.withIndex()) {
                val link = stackLinks[riderId] ?: continue
                link.remainingSec -= dt
                val carrier = companions.firstOrNull { it.companionId == link.carrierId }
                val rider = companions.firstOrNull { it.companionId == riderId }
                if (carrier == null || rider == null || carrier.isSnoozed || rider.isSnoozed || carrier.ui.isDragging || rider.ui.isDragging || link.remainingSec <= 0f) {
                    toDetach.add(riderId to (link.remainingSec <= 0f))
                } else {
                    val sway = sin((nowSec * 3.2 + idx).toFloat()) * (1.6f * (idx + 1))
                    rider.x = (carrier.x + sway).coerceIn(32f, max(40f, screenWidth - 32f))
                    rider.y = (carrier.y - link.offsetY).coerceAtLeast(36f)
                    rider.vx = carrier.vx
                    rider.vy = 0f
                    rider.isGrounded = false
                    rider.facingLeft = carrier.facingLeft
                }
            }
            for ((rid, hop) in toDetach) {
                stackLinks.remove(rid)
                if (hop) {
                    companions.firstOrNull { it.companionId == rid }?.let { r ->
                        r.vx = if (rid % 2 == 0) 110f else -110f
                        r.vy = -280f
                        r.facingLeft = r.vx < 0f
                        r.isGrounded = false
                        r.locomotionState = 3
                        r.currentActionName = "Jump"
                    }
                }
            }
        }

        val race = activeGroupRace
        if (race != null) {
            race.remainingSec -= dt
            for ((idx, cid) in race.runners.withIndex()) {
                val r = companions.firstOrNull { it.companionId == cid } ?: continue
                if (!r.ui.isDragging) {
                    r.x = (r.x + idx * 18f * race.dir * dt).coerceIn(32f, max(40f, screenWidth - 32f))
                }
            }
            if (race.remainingSec <= 0f) {
                val activeRunners = race.runners.mapNotNull { cid -> companions.firstOrNull { it.companionId == cid } }
                val winner = activeRunners.maxByOrNull { it.x * race.dir }
                for (r in activeRunners) {
                    r.vx = 0f
                    if (winner != null && r.companionId == winner.companionId) {
                        r.locomotionState = 8
                        r.currentActionName = "cheer"
                        r.actionUntilSec = nowSec + 3.0
                    } else {
                        r.locomotionState = 6
                        r.currentActionName = "sit"
                        r.actionUntilSec = nowSec + 3.0
                    }
                }
                if (winner != null && maySpeakAutomatically(cascade, winner)) {
                    winner.speechText = "Won the sprint race! High five!"
                    winner.userInitiatedSpeech = false
                    winner.ui.bubble.messageModalOpen = true
                }
                activeGroupRace = null
            }
        }

        val leap = activeLeapfrog
        if (leap != null) {
            leap.hopCooldownSec -= dt
            if (leap.hopCooldownSec <= 0f) {
                val activeList = leap.participants.mapNotNull { cid -> companions.firstOrNull { it.companionId == cid } }
                if (activeList.size < 2 || leap.hopsRemaining <= 0) {
                    for (c in activeList) {
                        c.vx = 0f; c.vy = 0f
                        c.locomotionState = 8
                        c.currentActionName = "cheer"
                        c.actionUntilSec = nowSec + 2.5
                    }
                    if (activeList.isNotEmpty() && maySpeakAutomatically(cascade, activeList[0])) {
                        activeList[0].speechText = "Leapfrog relay complete! High five!"
                        activeList[0].userInitiatedSpeech = false
                        activeList[0].ui.bubble.messageModalOpen = true
                    }
                    activeLeapfrog = null
                } else {
                    leap.hopsRemaining -= 1
                    leap.hopCooldownSec = 1.05f
                    val ordered = if (leap.dir > 0f) activeList.sortedBy { it.x } else activeList.sortedByDescending { it.x }
                    val frontX = ordered.last().x
                    val flipped = (leap.dir > 0f && frontX >= screenWidth - 160f) || (leap.dir < 0f && frontX <= 160f)
                    if (flipped) leap.dir = -leap.dir
                    val finalOrder = if (flipped) ordered.reversed() else ordered
                    val leaper = finalOrder.first()
                    val gy = groundY()
                    for (c in finalOrder) {
                        c.facingLeft = leap.dir < 0f
                        if (c.companionId == leaper.companionId) {
                            c.vx = leap.dir * 215f
                            c.vy = -410f
                            c.isGrounded = false
                            c.locomotionState = 3
                            c.currentActionName = "jump"
                            c.actionUntilSec = nowSec + 1.2
                        } else {
                            c.y = gy; c.vx = 0f; c.vy = 0f
                            c.isGrounded = true
                            c.locomotionState = 6
                            c.currentActionName = "sit"
                            c.actionUntilSec = nowSec + 1.2
                        }
                    }
                }
            }
        }
    }

    fun computeStrawHatFormation(layout: String, centerX: Float, gy: Float): List<Map<String, Any?>> {
        strawHatAssembled = true
        return ShellCatalogData.STRAW_HAT_CREW.mapIndexed { i, crewId ->
            val (tx, ty) = when (layout.lowercase()) {
                "circle" -> {
                    val angle = (2.0 * PI * i) / 10.0
                    (centerX + (cos(angle) * 180.0).toFloat()) to (gy - 80f + (sin(angle) * 60.0).toFloat())
                }
                "apexvee", "vee" -> {
                    val offset = i - 4.5f
                    (centerX + offset * 68f) to (gy - abs(offset) * 22f)
                }
                else -> (centerX + (i - 4.5f) * 74f) to gy
            }
            linkedMapOf("companion_id" to crewId, "target_x" to tx.coerceIn(36f, max(80f, screenWidth - 36f)), "target_y" to ty)
        }
    }

    fun syncDirectBuffer() {
        val buf = directSnapshotBuffer
        for (slot in 0 until 256) {
            val base = slot * 64
            if (slot < companions.size) {
                val c = companions[slot]
                val sMul = c.sizeScale.coerceIn(0.01f, 2.50f)
                buf.putInt(base + 0, c.companionId)
                buf.putFloat(base + 4, c.x); buf.putFloat(base + 8, c.y)
                buf.putFloat(base + 12, c.vx); buf.putFloat(base + 16, c.vy)
                buf.putFloat(base + 20, c.scaleX * sMul); buf.putFloat(base + 24, c.scaleY * sMul)
                buf.putFloat(base + 28, c.rotation); buf.putInt(base + 32, c.stateFlags)
                buf.put(base + 36, c.locomotionState.toByte())
                buf.put(base + 37, (if (c.facingLeft) 1 else 0).toByte())
                buf.put(base + 38, (if (c.ui.isDragging) 1 else 0).toByte())
                buf.put(base + 39, (if (c.isGrounded) 1 else 0).toByte())
                buf.put(base + 40, (if (c.isClimbing) 1 else 0).toByte())
                buf.put(base + 41, c.currentActionId.toByte())
                buf.putShort(base + 42, c.currentFrame.toShort()); buf.putShort(base + 44, c.totalFrames.toShort())
                buf.putShort(base + 46, screenWidth.toShort()); buf.putShort(base + 48, screenHeight.toShort())
                buf.putShort(base + 50, 0)
                buf.putFloat(base + 52, c.auraIntensity); buf.putFloat(base + 56, c.contactShadowY)
                buf.putFloat(base + 60, c.contactShadowOpacity)
            } else {
                buf.putInt(base + 0, 0)
            }
        }
    }
}
