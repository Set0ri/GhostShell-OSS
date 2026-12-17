package com.example.tinyavatar

import org.junit.Assert.*
import org.junit.Test
import kotlin.math.abs

class HeartbeatConsciousnessWorldAiTest {

    @Test
    fun `HeartbeatClock defaults to Clean 24Hz with 4 deterministic strata, priority order, dormancy and error isolation`() {
        val clock = HeartbeatClock(nowMsProvider = { 1000.0 })
        assertEquals(24.0, clock.getEffectiveHz(HeartbeatStratum.KINEMATICS), 1e-6)
        assertEquals(4.0, clock.getEffectiveHz(HeartbeatStratum.SENSORY_SPATIAL), 1e-6)
        assertEquals(1.0, clock.getEffectiveHz(HeartbeatStratum.CONSCIOUSNESS), 1e-6)
        assertEquals(0.2, clock.getEffectiveHz(HeartbeatStratum.WORLD_DIRECTOR), 1e-6)

        val order = mutableListOf<String>()
        var kinCount = 0
        var sensCount = 0
        var consCount = 0
        var worldCount = 0

        clock.subscribe(HeartbeatStratum.KINEMATICS, "low_prio", priority = 10) { _, _, _ ->
            order.add("low")
            kinCount++
        }
        clock.subscribe(HeartbeatStratum.KINEMATICS, "high_prio", priority = 95) { _, _, _ ->
            order.add("high")
        }
        clock.subscribe(HeartbeatStratum.KINEMATICS, "faulty_sub", priority = 90) { _, _, _ ->
            throw IllegalStateException("Simulated subscriber crash")
        }
        clock.subscribe(HeartbeatStratum.SENSORY_SPATIAL, "sens") { _, _, _ -> sensCount++ }
        clock.subscribe(HeartbeatStratum.CONSCIOUSNESS, "cons") { _, _, _ -> consCount++ }
        clock.subscribe(HeartbeatStratum.WORLD_DIRECTOR, "world") { _, _, _ -> worldCount++ }

        clock.step(1000.0)
        clock.step(1050.0)
        assertEquals(1, kinCount)
        assertEquals(listOf("high", "low"), order.take(2))
        assertTrue(clock.getTelemetry().strata[HeartbeatStratum.KINEMATICS]?.lastError?.contains("Simulated subscriber crash") == true)

        var t = 1050.0
        repeat(100) {
            t += 50.0
            clock.step(t)
        }

        assertTrue("Expected ~120 kinematics ticks over 5s @ 24Hz, got $kinCount", kinCount in 115..125)
        assertEquals(20, sensCount)
        assertEquals(5, consCount)
        assertEquals(1, worldCount)

        clock.setDormant(true)
        assertEquals(12.0, clock.getEffectiveHz(HeartbeatStratum.KINEMATICS), 1e-6)
        clock.destroy()
    }

    @Test
    fun `ShellConsciousness feeds packets, integrates homeostasis, and Boltzmann-samples CALM_FOCUS behaviors`() {
        val ring = CircularRingBuffer<Int>(4)
        for (i in 1..6) ring.push(i)
        assertEquals(4, ring.size)
        assertEquals(listOf(3, 4, 5, 6), ring.toList())

        val bb = WorldBlackboard(eventCapacity = 16)
        val stream = ShellConsciousness(
            shellId = "luffy_24fps_shimeji",
            archetypeId = "HYPERACTIVE",
            worldBlackboard = bb
        )

        try {
            stream.feed(null)
            fail("Expected ConsciousnessException for null packet")
        } catch (e: ConsciousnessException) {
            assertEquals("INVALID_PACKET", e.code)
        }

        stream.feed(
            ConsciousnessPacket(
                type = "USER_WHISPER",
                origin = PerceptOrigin.EXTERNAL,
                modality = "chat",
                summary = "Time to celebrate!",
                salience = 0.92,
                valenceDelta = 0.30,
                arousalDelta = 0.25,
                drivesDelta = mapOf("playfulness" to 0.30, "energy" to 0.15)
            )
        )

        val ctx = stream.samplePromptContext(maxEvents = 4)
        assertEquals("luffy_24fps_shimeji", ctx.shellId)
        assertEquals("USER_WHISPER", ctx.recentConsciousness.first().type)

        bb.updateWorld { phase = WorldPhase.CALM_FOCUS }
        stream.drives.focusRespect = 0.90
        val sampled = stream.sampleBehavior(
            candidates = listOf(BehaviorCandidate("sit", 1.0), BehaviorCandidate("jump", 1.0)),
            rng = { 0.25 }
        )
        val sitProb = sampled.probabilities["sit"] ?: 0.0
        val jumpProb = sampled.probabilities["jump"] ?: 0.0
        assertTrue("sit probability ($sitProb) must exceed jump ($jumpProb) during CALM_FOCUS", sitProb > jumpProb)

        stream.integrateHomeostasis(dtSec = 1.0, isDormant = false)
        assertTrue(stream.drives.appetite in 0.0..1.0)
    }

    @Test
    fun `ResourcePriorityGovernor defaults to CLEAN 24 FPS, protects kinematics, and hysteresis-sheds by priority`() {
        val gov = ResourcePriorityGovernor()
        assertEquals(GovernorProfileId.CLEAN, gov.activeProfile)
        assertEquals(24, gov.targetFps)

        try {
            gov.setChannelEnabled("kinematics", false)
            fail("Expected ResourceGovernorException for disabling kinematics")
        } catch (e: ResourceGovernorException) {
            assertEquals("PROTECTED_CHANNEL", e.code)
        }

        gov.setChannelEnabled("video", true)
        gov.setChannelEnabled("liveshare", true)
        assertEquals(QualityLevel.FULL, gov.getChannel("liveshare")?.qualityLevel)

        // 3 consecutive high-pressure ticks degrade lowest-priority channel ('liveshare', P25) first
        gov.evaluatePressure(frameOverheadMs = 39f)
        gov.evaluatePressure(frameOverheadMs = 39f)
        val deg = gov.evaluatePressure(frameOverheadMs = 39f)
        assertEquals("liveshare", deg.actionTaken?.channelId)
        assertEquals(QualityLevel.REDUCED, gov.getChannel("liveshare")?.qualityLevel)
        assertEquals(QualityLevel.FULL, gov.getChannel("video")?.qualityLevel)

        // 5 consecutive healthy ticks restore 'liveshare' back to FULL
        repeat(5) {
            gov.evaluatePressure(frameOverheadMs = 4.0f)
        }
        assertEquals(QualityLevel.FULL, gov.getChannel("liveshare")?.qualityLevel)
    }

    @Test
    fun `SensoryModalityRegistry enforces PermissionGate, sensitive blocklist, Privacy Shutter purge, 4s video clip export and custom SDK`() {
        val bb = WorldBlackboard()
        val gov = ResourcePriorityGovernor(GovernorProfileId.CLEAN)
        val gate = SensoryPermissionGate()
        var frameSeq = 0

        val registry = SensoryModalityRegistry(
            permissionGate = gate,
            governor = gov,
            worldBlackboard = bb,
            captureScreenFn = { _, _ ->
                frameSeq++
                "FRAME_PAYLOAD_${frameSeq}_${"A".repeat(64)}"
            }
        )

        // 1. Unprompted background screenshot requires consent, while userInitiated succeeds via IMPLICIT_USER_INTENT
        try {
            registry.capture("screenshot", SensoryCaptureOptions(userInitiated = false))
            fail("Expected CONSENT_REQUIRED for unprompted screenshot")
        } catch (e: SensoryModalityException) {
            assertEquals(PermissionDenialCode.CONSENT_REQUIRED.name, e.code)
        }

        val explicitShot = registry.capture("screenshot", SensoryCaptureOptions(userInitiated = true))
        assertEquals("screenshot", explicitShot.modalityId)
        assertTrue(explicitShot.payloadBase64?.contains("FRAME_PAYLOAD_1") == true)

        // 2. Sensitive window/package redaction blocks capture even when GRANTED
        gate.setPermission("screenshot", SensoryPermissionState.GRANTED)
        try {
            registry.capture("screenshot", SensoryCaptureOptions(activeWindowTitle = "1Password — Master Vault"))
            fail("Expected SENSITIVE_WINDOW_REDACTED")
        } catch (e: SensoryModalityException) {
            assertEquals(PermissionDenialCode.SENSITIVE_WINDOW_REDACTED.name, e.code)
        }

        // 3. Dual-mode Video Clip: buffer frames in RAM and export for Chat
        registry.setModalityEnabled("video", true)
        registry.capture("video")
        registry.capture("video")
        registry.capture("video")

        val clip = registry.exportVideoClipForChat()
        assertEquals("video_clip_attachment", clip.kind)
        assertEquals(3, clip.frameCount)
        assertEquals(3, clip.frames.size)

        // 4. LiveShare delta-gate skips duplicate static frames
        val staticRegistry = SensoryModalityRegistry(
            permissionGate = gate,
            governor = gov,
            captureScreenFn = { _, _ -> "IDENTICAL_STATIC_FRAME_DATA_PAYLOAD_1234567890" }
        )
        staticRegistry.setModalityEnabled("liveshare", true)
        val firstLs = staticRegistry.capture("liveshare")
        assertFalse(firstLs.skippedStatic)
        val secondLs = staticRegistry.capture("liveshare")
        assertTrue("Identical consecutive frame must be delta-skipped", secondLs.skippedStatic)

        // 5. Privacy Shutter blocks capture AND purges video RAM buffer across registries sharing gate
        gate.setPrivacyShield(true)
        try {
            registry.capture("screenshot", SensoryCaptureOptions(userInitiated = true))
            fail("Expected PRIVACY_SHIELD_ACTIVE")
        } catch (e: SensoryModalityException) {
            assertEquals(PermissionDenialCode.PRIVACY_SHIELD_ACTIVE.name, e.code)
        }
        try {
            registry.exportVideoClipForChat()
            fail("Expected EMPTY_VIDEO_BUFFER after Privacy Shutter purge")
        } catch (e: SensoryModalityException) {
            assertEquals("EMPTY_VIDEO_BUFFER", e.code)
        }
        gate.setPrivacyShield(false)

        // 6. Extensibility SDK: Register custom third-party modality
        registry.registerModality(object : SensoryModalityProvider {
            override val id = "ide_context"
            override val displayName = "IDE Active File"
            override val iconName = "cpu"
            override val shortHint = "Active IDE cursor & file"
            override val defaultPriority = 64
            override val defaultEnabled = true
            override val defaultPermission = SensoryPermissionState.GRANTED
            override val estFrameMs = 0.2f
            override val estCpuPct = 0.1f
            override var qualityLevel = QualityLevel.FULL

            override fun capture(options: SensoryCaptureOptions): SensoryPercept {
                return SensoryPercept(
                    modalityId = id,
                    kind = "ide_sensor",
                    summary = "Editing WorldAiDirector.kt",
                    salience = 0.7
                )
            }
        })
        val idePercept = registry.capture("ide_context")
        assertEquals("Editing WorldAiDirector.kt", idePercept.summary)

        registry.destroy()
        staticRegistry.destroy()
    }

    @Test
    fun `WorldAiDirector governs clutter cap, safe drop corridors, foraging roles, anti-crowding slots and speech mutex`() {
        val bb = WorldBlackboard()
        val gov = ResourcePriorityGovernor(GovernorProfileId.CLEAN)
        val clock = HeartbeatClock(nowMsProvider = { 10_000.0 })
        val director = WorldAiDirector(
            worldBlackboard = bb,
            governor = gov,
            heartbeatClock = clock,
            maxConcurrentItems = 3,
            minGlobalSpeechGapMs = 12_000L
        )

        val fullCheck = director.evaluateResourceSpawn(
            nowMs = 50_000L,
            companions = listOf(WorldCompanionState("luffy_24fps_shimeji", 400, 1800)),
            activeItems = listOf(
                WorldItemDescriptor("1", "coin", 200, 1800),
                WorldItemDescriptor("2", "meat", 500, 1800),
                WorldItemDescriptor("3", "food", 800, 1800)
            )
        )
        assertFalse(fullCheck.shouldSpawn)
        assertEquals("CLUTTER_CAP_REACHED", fullCheck.reason)

        bb.updateSpatial {
            cursorX = 540
            screenWidth = 1080
        }
        val cleanSpawn = director.evaluateResourceSpawn(
            nowMs = 60_000L,
            companions = listOf(WorldCompanionState("luffy_24fps_shimeji", 400, 1800)),
            activeItems = emptyList(),
            rng = { 0.15 }
        )
        assertTrue(cleanSpawn.shouldSpawn)
        assertTrue(cleanSpawn.itemType in setOf("coin", "meat", "food"))
        assertTrue("Spawn X (${cleanSpawn.x}) must respect cursor safe margin from 540", abs(cleanSpawn.x - 540) >= 130)

        val item = WorldItemDescriptor("item_1", "meat", 500, 1800)
        val comps = listOf(
            WorldCompanionState("c1", 480, 1800),
            WorldCompanionState("c2", 540, 1800),
            WorldCompanionState("c3", 1020, 1800)
        )
        val roles = director.arbitrateItemForaging(comps, listOf(item), nowMs = 65_000L)
        assertEquals(SwarmRole.CHASER, roles["c1"])
        assertEquals(SwarmRole.CONTESTANT, roles["c2"])
        assertEquals(SwarmRole.SPECTATOR, roles["c3"])

        val slots = director.computeAntiCrowdingSlots(comps, screenWidth = 1080)
        assertTrue(slots.getValue("c1") < slots.getValue("c2") && slots.getValue("c2") < slots.getValue("c3"))

        val p1 = director.tryAcquireSpeechPermit("c1", nowMs = 70_000L)
        assertTrue(p1.permitted)
        val p2 = director.tryAcquireSpeechPermit("c2", nowMs = 73_000L)
        assertFalse(p2.permitted)
        assertEquals("GLOBAL_SPEECH_COOLDOWN", p2.reason)
        val pUser = director.tryAcquireSpeechPermit("c2", nowMs = 73_500L, userInitiated = true)
        assertTrue(pUser.permitted)

        clock.destroy()
    }

    @Test
    fun `GhostShellEngineHub integrates TinyAvatarSpeechManager autonomous speech mutex, WorldBlackboard activity, and formatPromptBlock`() {
        val hub = GhostShellEngineHub
        hub.permissionGate.setPrivacyShield(false)
        hub.resourceGovernor.applyProfile(GovernorProfileId.CLEAN)

        // 1. WorldBlackboard.recordUserActivity resets cursorIdleMs and updates activityType
        hub.worldBlackboard.updateSpatial { cursorIdleMs = 42_000L }
        hub.worldBlackboard.recordUserActivity("chat", cursorX = 320, cursorY = 980)
        assertEquals(0L, hub.worldBlackboard.spatial.cursorIdleMs)
        assertEquals(320, hub.worldBlackboard.spatial.cursorX)
        assertEquals("chat", hub.worldBlackboard.sensory.activityType)

        // 2. ShellConsciousness.samplePromptContext().formatPromptBlock() formats rich LLM context
        val stream = hub.getOrCreateConsciousness("luffy_24fps_shimeji")
        stream.feed(
            ConsciousnessPacket(
                type = "USER_CHAT",
                origin = PerceptOrigin.EXTERNAL,
                summary = "User asked about 24fps voyage",
                salience = 0.85,
                valenceDelta = 0.15
            )
        )
        val promptBlock = stream.samplePromptContext().formatPromptBlock()
        assertTrue(promptBlock.contains("Mood:"))
        assertTrue(promptBlock.contains("Habitat Phase:"))
        assertTrue(promptBlock.contains("USER_CHAT"))

        // 3. TinyAvatarSpeechManager obeys WorldAiDirector 12s autonomous speech mutex while allowing user replies
        val speechFlow = kotlinx.coroutines.flow.MutableStateFlow("")
        val showFlow = kotlinx.coroutines.flow.MutableStateFlow(false)
        val collapsedFlow = kotlinx.coroutines.flow.MutableStateFlow(false)
        var ticks = 0

        // First user-initiated line always succeeds and stamps lastSpeechAtMs
        TinyAvatarSpeechManager.saySomething(
            text = "Shishishi! User reply!",
            isAutonomous = false,
            muteLevel = "ACTIVE",
            bubbleSpeechTextFlow = speechFlow,
            showBubbleFlow = showFlow,
            isBubbleCollapsedFlow = collapsedFlow,
            bubbleStyle = DialogueBubbleStyle.FLOATING_BALLOON,
            onSetSpeechTicks = { ticks = it },
            shellId = "luffy_24fps_shimeji"
        )
        assertEquals("Shishishi! User reply!", speechFlow.value)
        assertTrue(showFlow.value)
        assertEquals(300, ticks)

        // Immediate autonomous line within 12s cooldown must be suppressed by WorldAiDirector speech mutex
        speechFlow.value = ""
        showFlow.value = false
        TinyAvatarSpeechManager.saySomething(
            text = "Unprompted autonomous chatter inside 12s window",
            isAutonomous = true,
            muteLevel = "ACTIVE",
            bubbleSpeechTextFlow = speechFlow,
            showBubbleFlow = showFlow,
            isBubbleCollapsedFlow = collapsedFlow,
            bubbleStyle = DialogueBubbleStyle.FLOATING_BALLOON,
            onSetSpeechTicks = { ticks = it },
            shellId = "rei_ayanami_24fps_shimeji"
        )
        assertEquals("", speechFlow.value)
        assertFalse(showFlow.value)
    }

    @Test
    fun `GovernorProfileId fromFps maps Clean 24 through Ultra 120 and isolates per-shell consciousness streams`() {
        assertEquals(GovernorProfileId.CLEAN, GovernorProfileId.fromFps(24))
        assertEquals(GovernorProfileId.ECO, GovernorProfileId.fromFps(30))
        assertEquals(GovernorProfileId.BALANCED, GovernorProfileId.fromFps(60))
        assertEquals(GovernorProfileId.TURBO, GovernorProfileId.fromFps(90))
        assertEquals(GovernorProfileId.ULTRA, GovernorProfileId.fromFps(120))

        val luffyStream = GhostShellEngineHub.getOrCreateConsciousness("luffy_24fps_shimeji")
        val reiStream = GhostShellEngineHub.getOrCreateConsciousness("rei_ayanami_24fps_shimeji")
        assertNotSame(luffyStream, reiStream)
        assertEquals("HYPERACTIVE", luffyStream.archetypeId)
        assertEquals("SERENE", reiStream.archetypeId)
    }

    @Test
    fun `Three-dot tray_talk icon and mid-foraging hover or tap Attentive Hold stop companion immediately`() {
        // 1. Verify canonical 3-dot cutout SVG path on tray_talk
        val talkPaths = com.example.ui.components.icons.GhostShellFilledIcons.rawPaths("tray_talk")
        assertEquals(1, talkPaths.size)
        val d = talkPaths.first()
        assertEquals(talkPaths, com.example.ui.components.icons.GhostShellFilledIcons.rawPaths("chat"))
        // Each dot starts at an absolute position so it can move without shifting its neighbors.
        val dots = Regex("""M([0-9.]+) 10a1\.15 1\.15""").findAll(d).map { it.groupValues[1] }.toList()
        assertEquals(listOf("8.3", "12", "15.7"), dots)

        // 2. Verify WorldAiDirector.arbitrateItemForaging excludes isAttentiveHold = true companions
        val director = WorldAiDirector(
            worldBlackboard = WorldBlackboard(),
            governor = ResourcePriorityGovernor(GovernorProfileId.CLEAN),
            heartbeatClock = HeartbeatClock(nowMsProvider = { 10_000.0 })
        )
        val item = WorldItemDescriptor("meat_1", "meat", 500, 1800)
        val heldNearest = WorldCompanionState("yoruichi", x = 490, y = 1800, isAttentiveHold = true)
        val freeSecond = WorldCompanionState("luffy", x = 620, y = 1800, isAttentiveHold = false)
        val roles = director.arbitrateItemForaging(listOf(heldNearest, freeSecond), listOf(item), nowMs = 20_000L)
        assertNull("Hovered/tapped companion with isAttentiveHold=true must NOT be assigned CHASER/CONTESTANT", roles["yoruichi"])
        assertEquals("Unattended companion must take CHASER role instead", SwarmRole.CHASER, roles["luffy"])

        // 3. Verify TinyAvatarAnimationPipeline immediately halts RUNNING / foraging dash on hover & touch-down
        val scope = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.SupervisorJob())
        try {
            val stubContext = android.content.ContextWrapper(null)
            val pipeline = TinyAvatarAnimationPipeline(stubContext, scope)
            pipeline.syncCoordinates(360, 1800)
            pipeline.targetY = 1800
            pipeline.avatarState = com.example.ui.components.AvatarState.WALKING
            pipeline.activeBehaviorName = "RunAlongWorkAreaFloor"
            pipeline.activeActionName = "Dash"

            // Simulate pointer hover entering sprinting companion
            pipeline.isPointerHoveringShellFlow.value = true
            pipeline.haltLocomotionForUserAttention()
            assertEquals(com.example.ui.components.AvatarState.IDLE, pipeline.avatarState)
            assertEquals("Stand", pipeline.activeActionName)
            val heldX = pipeline.currentX
            repeat(5) { pipeline.stepSingleTickForTest(60, 0.016f) }
            assertEquals("Hovered companion must remain completely stationary across physics ticks", heldX, pipeline.currentX)
            assertEquals("Stand", pipeline.activeActionName)

            // Leave hover, resume sprint, then press/tap companion (isMascotTouchDownFlow = true)
            pipeline.isPointerHoveringShellFlow.value = false
            pipeline.avatarState = com.example.ui.components.AvatarState.WALKING
            pipeline.activeActionName = "Run"
            pipeline.isMascotTouchDownFlow.value = true
            pipeline.haltLocomotionForUserAttention()
            assertEquals(com.example.ui.components.AvatarState.IDLE, pipeline.avatarState)
            assertEquals("Stand", pipeline.activeActionName)
            repeat(4) { pipeline.stepSingleTickForTest(60, 0.016f) }
            assertEquals("Pressed companion must stay stationary at tap X", heldX, pipeline.currentX)
        } finally {
            scope.coroutineContext[kotlinx.coroutines.Job]?.cancel()
        }

        // 4. Verify L1a notification bubble respects CompanionTheme (light surface in GOOGLE_LIGHT, dark/cosmic surface in GOOGLE_DARK & NEON_COSMOS)
        val lightTheme = com.example.ui.components.overlay.CompanionTheme.GOOGLE_LIGHT
        assertEquals(androidx.compose.ui.graphics.Color(0xFFFFFFFF), lightTheme.notifFillTop)
        assertEquals(androidx.compose.ui.graphics.Color(0xFFE8EEF9), lightTheme.notifFillBottom)
        assertEquals(androidx.compose.ui.graphics.Color(0xFF0F172A), lightTheme.notifDotInk)

        val darkTheme = com.example.ui.components.overlay.CompanionTheme.GOOGLE_DARK
        assertEquals(androidx.compose.ui.graphics.Color(0xFF24304C), darkTheme.notifFillTop)
        assertEquals(androidx.compose.ui.graphics.Color(0xFF151E32), darkTheme.notifFillBottom)
        assertEquals(androidx.compose.ui.graphics.Color(0xFFF8FAFC), darkTheme.notifDotInk)

        val neonTheme = com.example.ui.components.overlay.CompanionTheme.NEON_COSMOS
        assertEquals(androidx.compose.ui.graphics.Color(0xFF2B214A), neonTheme.notifFillTop)
        assertEquals(androidx.compose.ui.graphics.Color(0xFF18122C), neonTheme.notifFillBottom)
        assertEquals(androidx.compose.ui.graphics.Color(0xFFF5F3FF), neonTheme.notifDotInk)
    }

    @Test
    fun `Do Not Disturb turns off notification bubble and autonomous companion messages while preserving active locomotion`() {
        assertEquals(
            "companion_do_not_disturb",
            com.example.ui.components.overlay.CompanionTheme.KEY_DO_NOT_DISTURB
        )
        assertTrue(
            "bell_off vector icon must exist in GhostShellFilledIcons",
            com.example.ui.components.icons.GhostShellFilledIcons.rawPaths("bell_off").isNotEmpty()
        )

        val speechText = kotlinx.coroutines.flow.MutableStateFlow("")
        val showBubble = kotlinx.coroutines.flow.MutableStateFlow(false)
        val isCollapsed = kotlinx.coroutines.flow.MutableStateFlow(false)
        val unreadCount = kotlinx.coroutines.flow.MutableStateFlow(0)
        var unreadQueuedInvocations = 0

        // Baseline: Do Not Disturb OFF -> autonomous message queues unread L1a notification bubble
        GhostShellEngineHub.worldAiDirector.tryAcquireSpeechPermit(
            shellId = "dnd_test_reset",
            nowMs = 0L,
            userInitiated = true
        )
        TinyAvatarSpeechManager.saySomething(
            text = "Spontaneous patrol check-in!",
            isAutonomous = true,
            muteLevel = "TALK_OFTEN",
            bubbleSpeechTextFlow = speechText,
            showBubbleFlow = showBubble,
            isBubbleCollapsedFlow = isCollapsed,
            bubbleStyle = DialogueBubbleStyle.COMPACT_BADGE,
            onSetSpeechTicks = {},
            shellId = "dnd_test_shell",
            unreadCountFlow = unreadCount,
            onUnreadQueued = { unreadQueuedInvocations++ },
            doNotDisturb = false
        )
        assertEquals(1, unreadCount.value)
        assertTrue(isCollapsed.value)
        assertEquals(1, unreadQueuedInvocations)

        // Enable Do Not Disturb -> suppresses both L1a compact notification bubbles and L2 floating balloons and clears unread count
        TinyAvatarSpeechManager.saySomething(
            text = "Blocked autonomous thought!",
            isAutonomous = true,
            muteLevel = "TALK_OFTEN",
            bubbleSpeechTextFlow = speechText,
            showBubbleFlow = showBubble,
            isBubbleCollapsedFlow = isCollapsed,
            bubbleStyle = DialogueBubbleStyle.COMPACT_BADGE,
            onSetSpeechTicks = {},
            shellId = "dnd_test_shell_2",
            unreadCountFlow = unreadCount,
            onUnreadQueued = { unreadQueuedInvocations++ },
            doNotDisturb = true
        )
        assertEquals(0, unreadCount.value)
        assertFalse(showBubble.value)
        assertFalse(isCollapsed.value)
        assertEquals("", speechText.value)
        assertEquals("onUnreadQueued must not fire under Do Not Disturb", 1, unreadQueuedInvocations)

        TinyAvatarSpeechManager.saySomething(
            text = "Blocked physics bounce quip!",
            isAutonomous = false,
            muteLevel = "TALK_OFTEN",
            bubbleSpeechTextFlow = speechText,
            showBubbleFlow = showBubble,
            isBubbleCollapsedFlow = isCollapsed,
            bubbleStyle = DialogueBubbleStyle.FLOATING_BALLOON,
            onSetSpeechTicks = {},
            shellId = "dnd_test_shell_2",
            unreadCountFlow = unreadCount,
            doNotDisturb = true
        )
        assertFalse(showBubble.value)
        assertEquals("", speechText.value)

        // Pipeline verification: Do Not Disturb suppresses pipeline.saySomething while companion continues walking actively
        val scope = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.SupervisorJob())
        try {
            val stubContext = android.content.ContextWrapper(null)
            val pipeline = TinyAvatarAnimationPipeline(stubContext, scope)
            pipeline.doNotDisturb = true
            pipeline.syncCoordinates(200, 1800)
            pipeline.leftWallX = 0
            pipeline.rightWallX = 1080
            pipeline.targetY = 1800
            pipeline.avatarState = com.example.ui.components.AvatarState.WALKING
            pipeline.activeBehaviorName = "WalkAlongWorkAreaFloor"
            pipeline.activeActionName = "Walk"

            pipeline.saySomething("Hit the ceiling!", isAutonomous = false)
            assertFalse(pipeline.showBubbleFlow.value)
            assertFalse(pipeline.isBubbleCollapsedFlow.value)
            assertEquals("", pipeline.bubbleSpeechTextFlow.value)
            assertEquals("Companion remains awake and walking during Do Not Disturb", com.example.ui.components.AvatarState.WALKING, pipeline.avatarState)
        } finally {
            scope.coroutineContext[kotlinx.coroutines.Job]?.cancel()
        }
    }
}
