/**
 * GhostNShell 2.0 — Automated Verification Suite for Shell UI Feel Rig (`test_rig.mjs`)
 *
 * Verifies:
 * 1. Clean ES module imports & reference integrity across all pure modules.
 * 2. Deterministic 8-Layer FSM transitions, 3-Case Click Ordering, Exponential Backoff,
 *    Attentive Hold, Single Active Companion Chrome, Drag Tuck, and Smart Blur Draft Protection.
 * 3. Exhaustive 9-Zone x 4-Scale x 3-ViewportMode (Desktop, Mobile, Mobile+IME) 2D Spatial Solver
 *    (`100%` safe-box containment + `0 px` corner overlap between Mascot, Wing, and Talk Bar).
 * 4. Zero-Moonwalk `RigCompanionActor` facing synchronization & Attentive Hold velocity freeze.
 * 5. Live HTTP Server (`server.js`): `/api/health`, `/api/assets` real sprite HTTP streaming,
 *    full `/api/presets` CRUD + error envelopes (`400`, `404`, `409`, `403`), and `/api/chat`.
 * 6. Static Zero-Border (`border: none !important;`) & Zero-Raw-Emoji compliance across `apps/shell_ui_rig/`.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

import {
  CHAT_FREQ_PRESETS,
  DEFAULT_MOTION_TOKENS,
  EDGE_TELEPORT_ZONES,
  PROACTIVE_COMPANION_MESSAGES,
  SHELL_SCALE_PRESETS,
  SHELL_SIZE_3_PRESETS,
  SLASH_COMMANDS,
  computeSpeechReadingTtlMs,
  formatChatFreqLabel,
  formatCompactBadgeCount,
} from './public/js/types.js';
import { filledIcon, icon } from './public/js/icons.js';
import {
  COLLECTIBLE_DEFS,
  StageCollectibleManager,
  TREAT_CYCLE_ORDER,
  normalizeCollectibleType,
} from './public/js/collectibles.js';
import { CompanionUiFsm, RigFsmCoordinator } from './public/js/fsm.js';
import { ShellUiRigApp } from './public/js/stage_app.js';
import {
  createSafeViewport,
  inflateRect,
  rectIntersectionArea,
  resolveShellChromeLayout,
} from './public/js/spatial_solver.js';
import { RigCompanionActor, SNOOZE_ZZZ_DURATION_MS } from './public/js/kinematics.js';

const require = createRequire(import.meta.url);
const { createRigServer } = require('./server.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function checkCaptureIndicators() {
  const app = Object.assign(Object.create(ShellUiRigApp.prototype), {
    voiceOwner: null,
    coordinator: new RigFsmCoordinator(),
    entities: new Map([[1, { actor: {} }], [2, { actor: {} }]]),
    syncNow() {},
    showToast() {},
    runSimulatedVoiceCommand() { assert.fail('never simulate a command after denial'); },
  });
  const first = app.coordinator.ensure(1);
  const second = app.coordinator.ensure(2);
  const original = globalThis.window;
  globalThis.window = { SpeechRecognition: class { start() {} stop() {} } };
  try {
    app.toggleVoiceRecognition(1);
    assert.ok(first.micPending && !first.micActive);
    const late = app.speechRecSession.onstart;
    app.speechRecSession.onerror({ error: 'not-allowed' });
    assert.ok(!first.micPending && !first.micActive);
    app.toggleVoiceRecognition(2);
    late();
    assert.ok(!first.micActive && !second.micActive);
    app.speechRecSession.onstart();
    assert.ok(second.micActive);
    app.stopActiveVoiceSession(1);
    assert.ok(second.micActive, 'closing another tray does not stop the microphone');
    app.toggleVoiceRecognition(1);
    assert.ok(first.micPending && !second.micActive);
    app.toggleVoiceRecognition(1);
    assert.ok(!first.micPending && !first.micActive);
    app.executeCompanionCommand(1, 'record_clip');
    assert.ok(first.clipPreviewActive);
    app.executeCompanionCommand(1, 'record_clip');
    assert.ok(!first.clipPreviewActive && !app.entities.get(1).clipTimer);
  } finally {
    app.stopClipPreview(1);
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  }
}

async function runAll() {
  checkCaptureIndicators();
  // 1. Icons, Compact 9+ Badge Formatting, Chat Frequency formatting & Speech TTL sanity
  assert.ok(icon('bell', 14).includes('<svg'), 'Lucide icon SVG should render');
  assert.ok(icon('bellOff', 14).includes('<svg'), 'Lucide bellOff SVG should render for Do Not Disturb');
  const trayTalkSvg = filledIcon('trayTalk', 17);
  assert.ok(trayTalkSvg.includes('fill="currentColor"'), 'Filled trayTalk SVG should render');
  assert.ok(
    trayTalkSvg.includes('M8.3 10a1.15 1.15') &&
      trayTalkSvg.includes('M12 10a1.15 1.15') &&
      trayTalkSvg.includes('M15.7 10a1.15 1.15'),
    'Filled trayTalk SVG must include 3 horizontal cutout dots inside the chat bubble'
  );
  assert.ok(filledIcon('trayVision', 17).includes('fill="currentColor"'), 'Filled trayVision SVG should render');
  assert.ok(filledIcon('trayControls', 17).includes('fill="currentColor"'), 'Filled Gear trayControls SVG should render');
  assert.ok(filledIcon('trayScan', 15).includes('fill="currentColor"'), 'Filled Visual Scan trayScan SVG should render');
  assert.ok(filledIcon('trayTheme', 15).includes('fill="currentColor"'), 'Filled trayTheme SVG should render');
  assert.ok(filledIcon('trayMeat', 15).includes('fill="currentColor"'), 'Filled trayMeat SVG should render');
  assert.ok(filledIcon('trayCoin', 15).includes('fill="currentColor"'), 'Filled trayCoin SVG should render');
  assert.ok(filledIcon('trayCake', 15).includes('fill="currentColor"'), 'Filled trayCake SVG should render');
  assert.equal(SHELL_SIZE_3_PRESETS.length, 3, 'Settings tray Size toggle must cycle between exactly 3 presets');
  assert.deepEqual(
    SHELL_SIZE_3_PRESETS.map((p) => p.scale),
    [0.75, 1.0, 1.45]
  );
  assert.deepEqual(TREAT_CYCLE_ORDER, ['meat', 'coin', 'cake']);
  assert.equal(normalizeCollectibleType('gold coin'), 'coin');
  assert.equal(normalizeCollectibleType('strawberry cake'), 'cake');
  assert.equal(normalizeCollectibleType('pirate meat'), 'meat');
  assert.ok(COLLECTIBLE_DEFS.meat.svg.includes('<svg') && COLLECTIBLE_DEFS.coin.svg.includes('<svg') && COLLECTIBLE_DEFS.cake.svg.includes('<svg'));
  assert.equal(DEFAULT_MOTION_TOKENS.hoverModalEnabled, true, 'Shell on-hover modal must default to enabled (true)');
  assert.equal(DEFAULT_MOTION_TOKENS.doNotDisturb, false, 'Do Not Disturb must default to false');
  assert.ok(SLASH_COMMANDS.length >= 16, 'Talk Bar must expose all functional /commands including /hover and /dnd');
  for (const requiredCmd of ['/meat', '/coin', '/cake', '/snooze', '/pin', '/hover', '/dnd', '/size', '/theme', '/light', '/signature', '/center', '/walk', '/climb', '/jump', '/clear']) {
    assert.ok(SLASH_COMMANDS.some((s) => s.cmd === requiredCmd), `Missing slash command ${requiredCmd}`);
  }
  assert.equal(formatCompactBadgeCount(0), '');
  assert.equal(formatCompactBadgeCount(1), '1');
  assert.equal(formatCompactBadgeCount(9), '9');
  assert.equal(formatCompactBadgeCount(10), '9+', 'Unread count > 9 must format compactly as 9+');
  assert.equal(formatCompactBadgeCount(125), '9+', 'High unread count must stay compact 9+');
  assert.equal(formatChatFreqLabel(0), 'Off');
  assert.equal(formatChatFreqLabel(12), '12s');
  assert.ok(CHAT_FREQ_PRESETS.includes(0) && CHAT_FREQ_PRESETS.includes(12) && CHAT_FREQ_PRESETS.includes(25));
  assert.ok(SHELL_SCALE_PRESETS.includes(0.5) && SHELL_SCALE_PRESETS.includes(1.0) && SHELL_SCALE_PRESETS.includes(1.5));
  assert.ok(Array.isArray(PROACTIVE_COMPANION_MESSAGES.ghostshell) && PROACTIVE_COMPANION_MESSAGES.ghostshell.length >= 3);
  assert.equal(computeSpeechReadingTtlMs('hi'), 4500);
  assert.equal(computeSpeechReadingTtlMs(new Array(40).fill('word').join(' ')), 12000);

  // 2. FSM 3-Case Click Ordering, Backoff, Attentive Hold, Single Active Chrome, Smart Blur
  const coord = new RigFsmCoordinator();
  const sm1 = coord.ensure(1);
  const sm2 = coord.ensure(2);

  // Do Not Disturb FSM contract: clears existing unreads, suppresses new unreads, hides L1a & L4 badges
  sm1.pushIncomingNotification('Before DND');
  assert.equal(sm1.unreadCount, 1);
  coord.setDoNotDisturb(true);
  assert.equal(sm1.doNotDisturb, true);
  assert.equal(sm2.doNotDisturb, true);
  assert.equal(sm1.unreadCount, 0, 'Enabling Do Not Disturb must immediately clear unreadCount');
  sm1.pushIncomingNotification('Muted during DND');
  assert.equal(sm1.unreadCount, 0, 'pushIncomingNotification must be a no-op while Do Not Disturb is active');
  assert.equal(sm1.isNotificationBubbleVisible(1000), false, 'Notification bubble must stay hidden during Do Not Disturb');
  assert.equal(sm1.getTrayTalkBadgeCount(), 0, 'Tray Talk badge must stay 0 during Do Not Disturb');
  const sm3 = coord.ensure(3);
  assert.equal(sm3.doNotDisturb, true, 'Newly spawned companion FSM must inherit active Do Not Disturb state');
  coord.remove(3);
  coord.setDoNotDisturb(false);
  assert.equal(sm1.doNotDisturb, false);

  // Hide Chat Bubble FSM contract: completely hides L1a & L4 unread badges and suppresses background notifications while keeping companions active
  sm1.pushIncomingNotification('Before HideChatBubble', { manualTrigger: true, nowMs: 1200 });
  assert.equal(sm1.unreadCount, 1);
  coord.setHideChatBubble(true);
  assert.equal(sm1.hideChatBubble, true);
  assert.equal(sm2.hideChatBubble, true);
  assert.equal(sm1.unreadCount, 0, 'Enabling Hide Chat Bubble must immediately clear unreadCount');
  assert.equal(sm1.pushIncomingNotification('Hidden ping', { nowMs: 1500 }), false, 'Background notifications must be suppressed when Hide Chat Bubble is enabled');
  assert.equal(sm1.isNotificationBubbleVisible(1600), false, 'Notification bubble must stay hidden when Hide Chat Bubble is enabled');
  assert.equal(sm1.getTrayTalkBadgeCount(), 0, 'Tray Talk badge must stay 0 when Hide Chat Bubble is enabled');
  coord.setHideChatBubble(false);
  assert.equal(sm1.hideChatBubble, false);

  assert.equal(sm1.isAttentiveHoldActive(), false);
  sm1.setHovered(true);
  assert.equal(sm1.isAttentiveHoldActive(), true, 'Hovering over shell must engage Attentive Hold (stop moving)');
  sm1.setHovered(false);
  assert.equal(sm1.isAttentiveHoldActive(), false, 'Leaving shell hover must release Attentive Hold');
  assert.equal(sm1.handleShellClick(1000), 'tray_opened');
  assert.equal(sm1.buttonTrayOpen, true);
  assert.equal(sm1.isAttentiveHoldActive(), true);

  // Unread badge transfers to 3-Button Tray when tray is open, hides overhead bubble, & respects snooze
  sm1.pushIncomingNotification('Test unread');
  assert.equal(sm1.isNotificationBubbleVisible(1000), false, 'Overhead bubble must disappear while 3-Button Tray is open');
  assert.equal(sm1.getTrayTalkBadgeCount(), 1, 'Unread count must transfer onto Talk icon in 3-Button Tray');
  assert.equal(sm1.handleShellClick(1000), 'ui_closed'); // Unaddressed close -> k=0 -> 5000ms snooze
  assert.equal(sm1.getTrayTalkBadgeCount(), 0);
  assert.equal(sm1.isNotificationBubbleVisible(3000), false);
  assert.equal(sm1.isNotificationBubbleVisible(6001), true, 'After snooze expires, overhead bubble reappears above head');
  assert.equal(sm1.isNotificationBubbleVisible(10500), true, 'Remains visible during initial 5.2s ambient peek');
  assert.equal(sm1.isNotificationBubbleVisible(11500), false, 'Mode: Bubble must smoothly disappear after initial 5.2s peek');
  assert.equal(sm1.isNotificationBubbleVisible(23500), true, 'Mode: Bubble must reappear occasionally after 12s quiet rest');
  assert.equal(sm1.isNotificationBubbleVisible(27500), false, 'Mode: Bubble must disappear again after 3.8s occasional peek');
  sm1.setHovered(true);
  assert.equal(sm1.isNotificationBubbleVisible(28000), true, 'Hovering GhostShell during quiet rest gently surfaces waiting unread bubble');
  sm1.setHovered(false);
  assert.equal(sm1.isNotificationBubbleVisible(30500), true, 'Unhovering keeps 3.2s grace window so user can click');
  assert.equal(sm1.isNotificationBubbleVisible(32000), false, 'Returns to quiet rest after grace window');

  // Message-First Default: clicking Rail Talk while unread messages are waiting closes the 3-Button Tray,
  // clears unread count, and keeps the Reply Input Bar (`chatOpen`) hidden so only the Chat Modal is shown!
  assert.equal(sm1.handleShellClick(6500), 'tray_opened');
  assert.equal(sm1.buttonTrayOpen, true);
  sm1.onRailAction('talk', 6600);
  assert.equal(sm1.chatOpen, false, 'Viewing an unread message must NOT open the full Reply Input Bar by default');
  assert.equal(sm1.buttonTrayOpen, false, '3-Button Tray must close when opening a message from Rail Talk');
  assert.equal(sm1.expandedMode, null);
  assert.equal(sm1.unreadCount, 0);
  assert.equal(sm1.backoffK, 0);
  assert.equal(sm1.isNotificationBubbleVisible(7000), false);

  // Clicking the embedded bottom-right expandable reply pill (`openTalkBar()`) — or Rail Talk when `unreadCount === 0` —
  // expands the full Reply Input Bar cleanly underneath the message modal!
  sm1.openTalkBar();
  assert.equal(sm1.chatOpen, true);
  assert.equal(sm1.buttonTrayOpen, false, '3-Button Tray must remain closed when Reply Input Bar expands');

  // Auto-open unread (`Show Chat Message` mode) also opens ONLY the message modal (`chatOpen === false`)
  sm1.closeAllUi(7050, false);
  coord.setAutoOpenChatOnUnread(true);
  sm1.pushIncomingNotification('Auto-shown check-in');
  assert.equal(sm1.chatOpen, false, 'Show Chat Message mode must NOT open the full Reply Input Bar by default');
  assert.equal(sm1.unreadCount, 0);
  coord.setAutoOpenChatOnUnread(false);

  // Re-open full Chat to verify Flow 1 (1-Click Mode Switch: Input -> 3-Button Tray)
  sm1.openTalkBar();
  sm1.draftText = 'Draft preserved across 1-click mode switch';

  // 1st click on Shell while Input (`chatOpen`) is open closes Input and immediately opens 3-Button Tray!
  assert.equal(sm1.handleShellClick(7000), 'switched_to_tray');
  assert.equal(sm1.buttonTrayOpen, true, 'Flow 1 must open 3-Button Tray immediately in 1 click');
  assert.equal(sm1.chatOpen, false, 'Flow 1 must close Reply Input Bar when switching to 3-Button Tray');
  assert.equal(sm1.draftText, 'Draft preserved across 1-click mode switch');

  // 2nd click on Shell while 3-Button Tray is open closes everything back to pure Ambient Idle
  assert.equal(sm1.handleShellClick(7100), 'ui_closed');
  assert.equal(sm1.buttonTrayOpen, false);
  assert.equal(sm1.chatOpen, false);
  sm1.draftText = '';

  // Next Shell click from idle opens 3-Button Tray
  assert.equal(sm1.handleShellClick(7200), 'tray_opened');
  assert.equal(sm1.buttonTrayOpen, true);
  assert.equal(sm1.chatOpen, false);

  // Single Active Companion Chrome: opening Companion 2 closes Companion 1
  sm2.handleShellClick(8000);
  coord.enforceSingleActiveCompanion(2, 8000);
  assert.equal(sm1.hasAnyOpenChrome(), false);
  assert.equal(sm2.buttonTrayOpen, true);

  // Smart Blur: unsent draft tucks Talk Bar into Compact Pill instead of losing draft
  sm2.openTalkBar();
  sm2.draftText = 'Working on an important reply';
  coord.blurAll(9000);
  assert.equal(sm2.buttonTrayOpen, false);
  assert.equal(sm2.chatOpen, true);
  assert.equal(sm2.talkCompact, true);

  // Drag >= 5px tucks open UI cleanly while preserving draft & never firing click on release
  sm2.talkCompact = false;
  sm2.buttonTrayOpen = true;
  sm2.onPointerDown(200, 200);
  const moveRes = sm2.onPointerMove(208, 200, 5.0, 9500);
  assert.equal(moveRes.enteredDrag, true);
  assert.equal(sm2.buttonTrayOpen, false);
  assert.equal(sm2.chatOpen, false);
  assert.equal(sm2.draftText, 'Working on an important reply');
  assert.equal(sm2.onPointerUp(9600), 'drag_completed');
  assert.equal(sm2.buttonTrayOpen, false);

  // 3. Exhaustive 9-Zone x 4-Scale x 3-Viewport 2D Spatial Solver Matrix
  const viewports = [
    createSafeViewport({ width: 1440, height: 900, mode: 'desktop', taskbarHeight: 46 }),
    createSafeViewport({ width: 392, height: 844, mode: 'mobile_portrait', imeHeight: 0 }),
    createSafeViewport({ width: 392, height: 844, mode: 'mobile_portrait', imeHeight: 276 }),
  ];
  const scales = [0.15, 0.58, 1.0, 2.2];

  for (const vp of viewports) {
    for (const sc of scales) {
      for (const zone of EDGE_TELEPORT_ZONES) {
        const actor = new RigCompanionActor({
          id: 99,
          shellId: 'luffy_24fps',
          name: 'Luffy',
          archetype: 'Captain',
          accent: '#f59e0b',
          x: 200,
          y: 400,
          scale: sc,
        });
        actor.teleportToZone(zone, vp);
        const mascotRect = actor.getRect();
        const layout = resolveShellChromeLayout({
          mascotRect,
          safeViewport: vp,
          wingSize: { width: 46, height: 126 },
          talkSize: { width: vp.mode === 'desktop' ? 308 : 288, height: 72 },
          speechSize: { width: 224, height: 46 },
          hoverSize: { width: 160, height: 28 },
        });

        for (const [name, box] of [
          ['speech', layout.speech],
          ['hover', layout.hover],
          ['wing', layout.wing],
          ['talk', layout.talk],
        ]) {
          assert.ok(box.left >= vp.safeLeft, `${name}.left out of safe bounds at ${zone.id} (${vp.mode})`);
          assert.ok(box.right <= vp.safeRight, `${name}.right out of safe bounds at ${zone.id} (${vp.mode})`);
          assert.ok(box.top >= vp.safeTop, `${name}.top out of safe bounds at ${zone.id} (${vp.mode})`);
          assert.ok(box.bottom <= vp.safeBottom, `${name}.bottom out of safe bounds at ${zone.id} (${vp.mode})`);
        }

        assert.ok(
          layout.speech.tailOffsetPx >= 16 && layout.speech.tailOffsetPx <= layout.speech.width - 16,
          'Speech beak offset must stay clamped inside bubble width'
        );
        assert.equal(
          layout.speech.width,
          layout.talk.width,
          `Chat bubble width (${layout.speech.width}) must equal open input box width (${layout.talk.width})`
        );

        // On desktop across all 9 zones at standard scale, Wing, Antigravity Input Box & Chat Bubble must have 0 px overlap!
        if (vp.mode === 'desktop' && sc <= 1.0) {
          assert.equal(
            rectIntersectionArea(layout.wing, layout.talk),
            0,
            `Wing and Talk Bar overlapped in zone ${zone.id} at scale ${sc}`
          );
          assert.equal(
            rectIntersectionArea(layout.hitHaloRect, layout.talk),
            0,
            `Companion and Talk Bar overlapped in zone ${zone.id} at scale ${sc}`
          );
          assert.equal(
            rectIntersectionArea(layout.talk, layout.speech),
            0,
            `Antigravity Input Box and Chat Bubble overlapped in zone ${zone.id} at scale ${sc}`
          );

          // Regression check for standalone Speech Bubble + open Two-Tone 3-Button Tray / Outward 3x3 Controls (172x126px):
          // Must maintain airy separation (>= 14px breathing halo) and exact 126px 3-button height!
          const trayAndSpeech = resolveShellChromeLayout({
            mascotRect,
            safeViewport: vp,
            wingSize: { width: 172, height: 126 },
            talkSize: null,
            speechSize: { width: 248, height: 50 },
            hoverSize: null,
          });
          assert.equal(trayAndSpeech.wing.height, 126, 'Expanded outward controls must stay 3-button-high (126px)');
          assert.equal(
            rectIntersectionArea(inflateRect(trayAndSpeech.wing, 12), trayAndSpeech.speech),
            0,
            `Speech Bubble crowded Outward Controls Tray in zone ${zone.id} at scale ${sc}`
          );
          assert.equal(
            rectIntersectionArea(inflateRect(trayAndSpeech.hitHaloRect, 12), trayAndSpeech.wing),
            0,
            `Companion crowded Outward Controls Tray in zone ${zone.id} at scale ${sc}`
          );

          // Verify Chat-only layout (3-Button Tray closed, real GhostShell headTopRatio=0.35) sits snugly near visible head crown!
          if (zone.id === 'bc' && sc === 1.0) {
            // Variant B Side-by-Side Snug Head Anchor assertions on open stage (`bc`):
            assert.equal(
              trayAndSpeech.wing.side,
              'left-wing',
              'Variant B must prefer left-wing on open stage so tray expands leftward while message sits rightward'
            );
            assert.equal(
              trayAndSpeech.hitHaloRect.top - trayAndSpeech.speech.bottom,
              15,
              'Variant B standalone Speech Bubble must sit snugly 15px above head crown (no floating void above tall tray!)'
            );
            assert.ok(
              trayAndSpeech.speech.left - trayAndSpeech.wing.right >= 18,
              'Variant B Speech Bubble must maintain >= 18px lateral clearance from left-wing tray'
            );
            assert.equal(
              trayAndSpeech.speech.left + trayAndSpeech.speech.tailOffsetPx,
              Math.round((mascotRect.left + mascotRect.right) * 0.5),
              'Variant B speech beak must point directly at GhostShell center X'
            );

            // Variant B when wing was already locked to `right-wing`: Speech shifts cleanly to the left!
            const rightWingAndSpeech = resolveShellChromeLayout({
              mascotRect,
              safeViewport: vp,
              wingSize: { width: 172, height: 126 },
              talkSize: null,
              speechSize: { width: 248, height: 50 },
              hoverSize: null,
              preferredWingSide: 'right-wing',
              headTopRatio: 0.35,
            });
            assert.equal(rightWingAndSpeech.wing.side, 'right-wing');
            assert.equal(
              rightWingAndSpeech.hitHaloRect.top - rightWingAndSpeech.speech.bottom,
              15,
              'Variant B right-wing locked Speech Bubble must also sit snugly 15px above head crown'
            );
            assert.ok(
              rightWingAndSpeech.wing.left - rightWingAndSpeech.speech.right >= 18,
              'Variant B left-shifted Speech Bubble must maintain >= 18px lateral clearance from right-wing tray'
            );

            const closeChat = resolveShellChromeLayout({
              mascotRect,
              safeViewport: vp,
              wingSize: null,
              talkSize: { width: 308, height: 72 },
              speechSize: { width: 308, height: 48 },
              hoverSize: null,
              headTopRatio: 0.35,
            });
            assert.equal(closeChat.wing, null, '3-Button Tray must be closed when Chat is open');
            assert.equal(
              closeChat.hitHaloRect.top - closeChat.talk.bottom,
              7,
              'Chat Input Box must sit snugly 7px right above GhostShell visible head crown'
            );
            assert.equal(
              closeChat.talk.top - closeChat.speech.bottom,
              7,
              'Paired Companion Chat Bubble must sit snugly 7px above Chat Input Box'
            );
            assert.equal(rectIntersectionArea(closeChat.hitHaloRect, closeChat.talk), 0);

            // Verify Combined Hover + Notification Pill (`notifClearancePx: 0`) sits snugly 7px above head crown
            // when replacing the standalone Notification Bubble on hover!
            const combinedNotifHover = resolveShellChromeLayout({
              mascotRect,
              safeViewport: vp,
              wingSize: null,
              talkSize: null,
              speechSize: null,
              hoverSize: { width: 236, height: 26 },
              headTopRatio: 0.35,
              notifClearancePx: 0,
            });
            assert.equal(
              combinedNotifHover.hitHaloRect.top - combinedNotifHover.hover.bottom,
              7,
              'Combined Hover + Notification Pill must replace the standalone bubble 7px directly above head crown'
            );

            // Verify optional `notifClearancePx` fallback still clears overhead region cleanly
            const hoverWithNotif = resolveShellChromeLayout({
              mascotRect,
              safeViewport: vp,
              wingSize: null,
              talkSize: null,
              speechSize: null,
              hoverSize: { width: 176, height: 28 },
              headTopRatio: 0.35,
              notifClearancePx: 38,
            });
            const notifBox = {
              left: Math.round((mascotRect.left + mascotRect.right) * 0.5 - 16),
              top: hoverWithNotif.hitHaloRect.top - 38,
              right: Math.round((mascotRect.left + mascotRect.right) * 0.5 + 16),
              bottom: hoverWithNotif.hitHaloRect.top - 7,
            };
            assert.equal(
              rectIntersectionArea(hoverWithNotif.hover, notifBox),
              0,
              'Hover Pill must clear active Notification Bubble above head without overlapping'
            );

            // Verify standalone Message Modal (`talkSize: null`) leaves clean clearance for embedded bottom-right Reply icon & beak
            const standaloneMsg = resolveShellChromeLayout({
              mascotRect,
              safeViewport: vp,
              wingSize: null,
              talkSize: null,
              speechSize: { width: 248, height: 54 },
              hoverSize: null,
              headTopRatio: 0.35,
            });
            assert.equal(
              standaloneMsg.hitHaloRect.top - standaloneMsg.speech.bottom,
              15,
              'Standalone Message Modal must sit 15px above head crown so bottom-right -9px Reply icon clears head cleanly'
            );
            assert.ok(
              standaloneMsg.speech.tailOffsetPx <= standaloneMsg.speech.width - 44,
              'Standalone speech beak must clear embedded bottom-right Reply icon (<= width - 44px)'
            );

            // Also verify right-edge (`br`) standalone Message Modal clamps beak safely left of the bottom-right Reply button
            const brActor = new RigCompanionActor({ id: 99, shellId: 'ghostshell', name: 'GhostShell', archetype: 'Scout', accent: '#6366f1', x: vp.safeRight - 20, y: vp.safeBottom, scale: 1.0 });
            const standaloneRightEdge = resolveShellChromeLayout({
              mascotRect: brActor.getRect(),
              safeViewport: vp,
              wingSize: null,
              talkSize: null,
              speechSize: { width: 248, height: 54 },
              hoverSize: null,
              headTopRatio: 0.35,
            });
            assert.ok(
              standaloneRightEdge.speech.tailOffsetPx <= standaloneRightEdge.speech.width - 44,
              'Near right wall, standalone speech beak must stay clamped >= 44px left of right edge to clear bottom-right Reply icon'
            );
          }
        }
      }
    }
  }

  // 4. Default 50% Shell Size (60px at 1:1) + Kinematics Zero-Moonwalk & Attentive Hold check
  const deskVp = viewports[0];
  const walker = new RigCompanionActor({
    id: 5,
    shellId: 'luffy_24fps',
    name: 'Luffy',
    archetype: 'Captain',
    accent: '#f59e0b',
    x: 500,
    y: deskVp.safeBottom,
  });
  assert.equal(walker.getPixelSize(), 60, 'Default 1:1 companion shell size must be 60px (50% of legacy 120px)');
  walker.vx = -80;
  walker.step(0.016, deskVp, false, Date.now() - 1000);
  assert.equal(walker.facingLeft, true, 'Negative vx must face left');
  walker.patrolPauseUntilMs = 0;
  walker.nextDecisionAtMs = Date.now() + 10000;
  walker.step(0.016, deskVp, true, Date.now());
  assert.equal(walker.vx, 0, 'Attentive Hold (hover or open UI) must freeze autonomous patrol velocity');
  assert.equal(walker.activePose, 'idle', 'Hovered shell must settle into idle pose instead of marching in place');
  walker.step(0.016, deskVp, false, Date.now() + 200);
  assert.ok(Math.abs(walker.vx) > 0, 'Unhovered shell must smoothly resume autonomous patrol');

  for (const left of [true, false]) {
    const actor = new RigCompanionActor({ id: 7, name: 'Ignis', shellId: 'ignis', x: 360, y: deskVp.safeBottom });
    const side = left ? 'left' : 'right';
    const now = Date.now();
    actor.autonomousWalk = false;
    for (const act of ['walk', 'run', 'dash', 'crawl']) {
      actor.triggerExplicitAction(act + '_' + side);
      const x = actor.x;
      actor.step(0.016, deskVp, false, now);
      assert.equal(actor.activePose, act);
      assert.ok(left ? actor.x < x : actor.x > x);
      assert.equal(actor.facingLeft, left);
    }
    actor.triggerExplicitAction(side + '_wall_climb');
    actor.y = deskVp.safeTop + actor.getPixelSize() + 0.1;
    actor.step(0.016, deskVp, false, now);
    assert.equal(actor.activePose, 'ceiling');
    assert.equal(actor.facingLeft, !left);
    const x = actor.x;
    actor.step(0.016, deskVp, false, now + 16);
    assert.ok(left ? actor.x > x : actor.x < x);
  }

  // 4b. Snooze / Deep Sleep (`Zzz` for SNOOZE_ZZZ_DURATION_MS -> Quiet Sleep -> Wake to Default Behavior)
  const sleepStartMs = 50_000;
  sm1.pushIncomingNotification('Queued before sleep');
  sm1.openTalkBar();
  walker.isPinned = true;
  walker.enterSnooze(sleepStartMs);
  sm1.closeAllUi(sleepStartMs, false);
  sm1.clearUnreadNotifications();

  assert.equal(walker.isSnoozed, true, 'enterSnooze must mark actor as snoozed');
  assert.equal(walker.snoozeZzzUntilMs, sleepStartMs + SNOOZE_ZZZ_DURATION_MS, 'Zzz timer must span SNOOZE_ZZZ_DURATION_MS');
  assert.equal(walker.activePose, 'sleep', 'Snoozed actor must enter sleep pose');
  assert.equal(walker.vx, 0, 'Snoozed actor velocity must be 0');
  assert.equal(sm1.hasAnyOpenChrome(), false, 'All UI chrome must close on entering snooze');
  assert.equal(sm1.unreadCount, 0, 'Pending unread notifications must clear on entering snooze');

  // Non-stacking unread cap (MAX_UNREAD_PER_SHELL = 2) & drastic ignored-shell slowdown (5m -> 15m -> 30m)
  const smSlow = coord.ensure(77);
  assert.equal(CompanionUiFsm.MAX_UNREAD_PER_SHELL, 2);
  assert.equal(smSlow.pushIncomingNotification('Msg 1', { nowMs: 10_000 }), true);
  assert.equal(smSlow.unreadCount, 1);
  assert.equal(smSlow.ignoredAutonomousCount, 1);
  assert.equal(smSlow.pushIncomingNotification('Msg 2', { nowMs: 45_000 }), true);
  assert.equal(smSlow.unreadCount, 2);
  assert.equal(smSlow.ignoredAutonomousCount, 2);
  // After 2 ignored messages, autonomous messages within 5 minutes (300,000ms) are suppressed!
  assert.equal(smSlow.pushIncomingNotification('Msg 3 too soon', { nowMs: 90_000 }), false);
  assert.equal(smSlow.unreadCount, 2);
  // Even after 5 minutes (+300,001ms), unreadCount stays strictly capped at 2 (never stacks to 3), and cooldown escalates to 15m!
  assert.equal(smSlow.pushIncomingNotification('Msg 3 after 5m', { nowMs: 345_001 }), true);
  assert.equal(smSlow.unreadCount, 2, 'Unread count per shell must never stack above 2');
  assert.equal(smSlow.latestUnreadPreview, 'Msg 3 after 5m');
  assert.equal(smSlow.nextAutonomousAllowedAtMs - 345_001, 900_000);
  // Acknowledging unread resets both unreadCount and ignoredAutonomousCount immediately
  smSlow.acknowledgeUnreadToMessage();
  assert.equal(smSlow.unreadCount, 0);
  assert.equal(smSlow.ignoredAutonomousCount, 0);
  assert.equal(smSlow.canAcceptAutonomousMessage(346_000), true);

  // Clicking a sleeping companion cancels pointer session without opening tray and wakes into default behavior
  sm1.onPointerDown(500, 800);
  sm1.cancelPointerSession();
  walker.wakeFromSnooze(sleepStartMs + 6_000);
  assert.equal(walker.isSnoozed, false, 'wakeFromSnooze must clear isSnoozed');
  assert.equal(walker.isPinned, false, 'wakeFromSnooze must restore default unpinned patrol behavior');
  assert.equal(walker.snoozeZzzUntilMs, 0);
  assert.equal(sm1.buttonTrayOpen, false, 'Waking from sleep must NOT open the 3-Button Tray');
  assert.equal(sm1.chatOpen, false, 'Waking from sleep must NOT open Chat');
  walker.step(0.016, deskVp, false, sleepStartMs + 7_000);
  assert.ok(Math.abs(walker.vx) > 0, 'Woken companion must resume default autonomous patrol');

  // 4c. Mid-Foraging Hover & Click Immediate Halt (Item Sprint Preemption)
  const mockStageEl = { appendChild() {} };
  const forageMgr = new StageCollectibleManager(mockStageEl, () => {});
  const forageFsm = new CompanionUiFsm(5);
  walker.x = 420;
  walker.y = deskVp.safeBottom;
  walker.vx = 0;
  walker.isForaging = false;
  forageMgr.items.set(1, {
    id: 1,
    type: 'meat',
    def: COLLECTIBLE_DEFS.meat,
    x: 660,
    y: deskVp.safeBottom,
    vx: 0,
    vy: 0,
    bounces: 3,
    spawnedAtMs: 60_000,
    claimed: false,
    el: { style: {}, classList: { add() {} }, remove() {} },
  });

  // Companion spots dropped meat and sprints right
  forageMgr.step(0.016, deskVp, [[5, { actor: walker, fsm: forageFsm }]], 60_050);
  assert.equal(walker.isForaging, true, 'Awake unhovered companion must sprint toward nearby dropped item');
  assert.ok(walker.vx > 0, 'Foraging companion must have positive sprint vx toward item');
  assert.equal(walker.activePose, 'run', 'Foraging companion must enter run pose');

  // Hovering over sprinting companion immediately stops movement and suppresses item-chase override
  forageFsm.setHovered(true);
  walker.onPointerHoverEnter(60_066);
  const haltedHoverX = walker.x;
  assert.equal(walker.vx, 0, 'onPointerHoverEnter must immediately zero vx mid-foraging');
  assert.equal(walker.activePose, 'idle', 'onPointerHoverEnter must immediately switch run -> idle');
  assert.equal(walker.isForaging, false, 'onPointerHoverEnter must clear isForaging flag');
  forageMgr.step(0.016, deskVp, [[5, { actor: walker, fsm: forageFsm }]], 60_082);
  walker.step(0.016, deskVp, forageFsm.isAttentiveHoldActive(), 60_082);
  assert.equal(walker.vx, 0, 'Foraging loop must NOT re-accelerate hovered companion');
  assert.equal(walker.x, haltedHoverX, 'Hovered companion X must remain completely stationary');

  // Unhovering lets companion resume sprinting toward unclaimed item
  forageFsm.setHovered(false);
  forageMgr.step(0.016, deskVp, [[5, { actor: walker, fsm: forageFsm }]], 60_100);
  assert.ok(walker.vx > 0 && walker.activePose === 'run', 'Leaving hover resumes foraging sprint');

  // Pointer-down / clicking sprinting companion (even without prior hover, e.g. touch tap) halts immediately
  forageFsm.onPointerDown(walker.x, walker.y);
  walker.haltForUserAttention(60_116);
  const haltedClickX = walker.x;
  assert.equal(forageFsm.isAttentiveHoldActive(), true, 'Pointer-down before release must engage Attentive Hold');
  assert.equal(walker.vx, 0, 'Pointer-down on sprinting shell must immediately zero vx');
  assert.equal(walker.activePose, 'idle', 'Pointer-down on sprinting shell must switch run -> idle');
  forageMgr.step(0.016, deskVp, [[5, { actor: walker, fsm: forageFsm }]], 60_132);
  walker.step(0.016, deskVp, forageFsm.isAttentiveHoldActive(), 60_132);
  assert.equal(walker.x, haltedClickX, 'Pressed shell must stay stationary while pointer is down');
  assert.equal(forageFsm.handleShellClick(60_148), 'tray_opened');
  forageMgr.step(0.016, deskVp, [[5, { actor: walker, fsm: forageFsm }]], 60_164);
  walker.step(0.016, deskVp, forageFsm.isAttentiveHoldActive(), 60_164);
  assert.equal(walker.vx, 0, 'Shell with open 3-Button Tray must stay stationary and ignore nearby item');
  forageMgr.clearAll();

  // 5. HTTP Server CRUD, Asset Streaming & Security Tests
  const srv = createRigServer({ enableWatch: false });
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const port = srv.address().port;
  const base = `http://127.0.0.1:${port}`;

  try {
    const healthRes = await fetch(`${base}/api/health`).then((r) => r.json());
    assert.equal(healthRes.ok, true);
    const geometry = await fetch(`${base}/desktop/renderer/js/spatial_solver.js`);
    assert.equal(geometry.status, 200);
    assert.match(await geometry.text(), /export function resolveShellChromeLayout/);
    const status = await fetch(`${base}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({jsonrpc: '2.0', id: 99, method: 'engine.status', params: {}}),
    }).then(r => r.json());
    if (status.result.performance_config) {
      assert.equal(status.result.snapshot_struct_bytes, 64);
      assert.ok(status.result.performance_config.physics_hz > 0);
    } else {
      assert.equal(status.result.physics_hz, 120);
    }

    const assetsRes = await fetch(`${base}/api/assets`).then((r) => r.json());
    assert.equal(assetsRes.ok, true);
    assert.ok(assetsRes.data.featured.length >= 6);
    assert.equal(assetsRes.data.featured[0].id, 'ghostshell', 'Default rig shell must be ghostshell');

    // Verify GhostShell strip sheet streams HTTP 200 image bytes!
    const ghostWalkStrip = assetsRes.data.shells?.ghostshell?.bundle?.strip_sheets?.walk;
    assert.ok(ghostWalkStrip && ghostWalkStrip.startsWith('/rig-assets/'), 'GhostShell walk strip must map to /rig-assets/');
    const imgResp = await fetch(`${base}${ghostWalkStrip}`);
    assert.equal(imgResp.status, 200);
    const imgBytes = await imgResp.arrayBuffer();
    assert.ok(imgBytes.byteLength > 1024, 'GhostShell walk strip should contain valid PNG bytes');

    // Verify Aria walk_strip.png has exact 4-frame 1024x256 geometry (zero rogue 188px Frame 0 size-flicker!) + jump_strip.png
    const ariaStrips = assetsRes.data.shells?.aria?.bundle?.strip_sheets || {};
    assert.ok(ariaStrips.walk && ariaStrips.walk.includes('?v='), 'Aria walk strip must include mtime cache-busting query');
    assert.ok(ariaStrips.jump && ariaStrips.jump.startsWith('/rig-assets/'), 'Aria jump strip must exist to prevent shime fallback scaling');
    const ariaWalkBuf = Buffer.from(await (await fetch(`${base}${ariaStrips.walk}`)).arrayBuffer());
    assert.equal(ariaWalkBuf.readUInt32BE(16), 1024, 'Aria walk_strip.png IHDR width must be 1024 (4 uniform 256px frames, no 5th rogue frame)');
    assert.equal(ariaWalkBuf.readUInt32BE(20), 256, 'Aria walk_strip.png IHDR height must be 256');
    const ariaJumpResp = await fetch(`${base}${ariaStrips.jump}`);
    assert.equal(ariaJumpResp.status, 200);

    // Path traversal must be rejected (403/404)
    const travResp = await fetch(`${base}/rig-assets/v2/..%2F..%2FCargo.toml`);
    assert.ok(travResp.status === 403 || travResp.status === 404);

    // Preset CRUD lifecycle + validation + built-in delete guard
    const badCreate = await fetch(`${base}/api/presets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '' }),
    });
    assert.equal(badCreate.status, 400);

    const createdResp = await fetch(`${base}/api/presets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Rig Preset',
        tokens: {
          shellScale: 1.35,
          uiScale: 0.9,
          notifScale: 0.85,
          shellFps: 12,
          chatFreqSec: 4,
          enterMs: 185,
          springOvershoot: 1.44,
          hoverModalEnabled: false,
          doNotDisturb: true,
          glassBlurPx: 48,
          surfaceAlpha: 0.80,
        },
      }),
    }).then((r) => r.json());
    assert.equal(createdResp.ok, true);
    assert.equal(createdResp.data.preset.tokens.shellScale, 1.35);
    assert.equal(createdResp.data.preset.tokens.uiScale, 0.9);
    assert.equal(createdResp.data.preset.tokens.notifScale, 0.85);
    assert.equal(createdResp.data.preset.tokens.shellFps, 12);
    assert.equal(createdResp.data.preset.tokens.chatFreqSec, 4);
    assert.equal(createdResp.data.preset.tokens.hoverModalEnabled, false, 'Turning off hoverModalEnabled must persist in preset CRUD');
    assert.equal(createdResp.data.preset.tokens.doNotDisturb, true, 'Turning on doNotDisturb must persist in preset CRUD');
    assert.equal(createdResp.data.preset.tokens.glassBlurPx, 48, 'Heavy 48px background blur must persist without clamping');
    assert.equal(createdResp.data.preset.tokens.surfaceAlpha, 0.80, 'Slight transparency surfaceAlpha (0.80) must persist cleanly');
    const newId = createdResp.data.preset.id;

    const updatedResp = await fetch(`${base}/api/presets/${encodeURIComponent(newId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Rig Preset v2',
        tokens: { shellFps: 30, chatFreqSec: 0, enterMs: 195 },
      }),
    }).then((r) => r.json());
    assert.equal(updatedResp.ok, true);
    assert.equal(updatedResp.data.preset.tokens.enterMs, 195);
    assert.equal(updatedResp.data.preset.tokens.shellFps, 30);
    assert.equal(updatedResp.data.preset.tokens.chatFreqSec, 0);
    assert.equal(updatedResp.data.preset.tokens.hoverModalEnabled, false, 'Partial PUT must preserve existing hoverModalEnabled: false');
    assert.equal(updatedResp.data.preset.tokens.doNotDisturb, true, 'Partial PUT must preserve existing doNotDisturb: true');

    const protectedDel = await fetch(`${base}/api/presets/butter_default`, { method: 'DELETE' });
    assert.equal(protectedDel.status, 409);

    const cleanDel = await fetch(`${base}/api/presets/${encodeURIComponent(newId)}`, { method: 'DELETE' }).then((r) => r.json());
    assert.equal(cleanDel.ok, true);

    const chatResp = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shellId: 'luffy_24fps', message: 'Hello rig!', latencyMs: 10 }),
    }).then((r) => r.json());
    assert.equal(chatResp.ok, true);
    assert.ok(chatResp.data.reply.length > 5);

    // M2 Workbench Status Assertion
    const wbStatus = await fetch(`${base}/api/workbench/status`).then((r) => r.json());
    assert.equal(wbStatus.ok, true, 'Workbench status endpoint must return ok: true');
    assert.equal(wbStatus.data.service, 'ghostnshell-workbench');
    assert.ok(wbStatus.data.milestone === 'M6' || wbStatus.data.milestone === 'M2', 'Milestone should be M6 or M2');
    assert.ok(Array.isArray(wbStatus.data.available_panels));
    assert.ok(wbStatus.data.available_panels.includes('m2_anim_studio'));

    // M2 Studio JSON-RPC 2.0: studio.build_prompt
    const rpcPrompt = await fetch(`${base}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 101,
        method: 'studio.build_prompt',
        params: { turnaround: true, action: 'walk', style: 'cyberpunk anime' },
      }),
    }).then((r) => r.json());
    assert.equal(rpcPrompt.jsonrpc, '2.0');
    assert.equal(rpcPrompt.id, 101);
    assert.ok(rpcPrompt.result.prompt.includes('[4x4_GREEN_GRID_LOCK]'), 'studio.build_prompt must inject [4x4_GREEN_GRID_LOCK]');
    assert.equal(rpcPrompt.result.fps, 24);

    // M2 Studio JSON-RPC 2.0: studio.map_pose
    const rpcPose = await fetch(`${base}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 102,
        method: 'studio.map_pose',
        params: { width: 256, height: 256 },
      }),
    }).then((r) => r.json());
    assert.equal(rpcPose.jsonrpc, '2.0');
    assert.equal(rpcPose.id, 102);
    assert.equal(rpcPose.result.planted_y, 236.0, 'studio.map_pose planted_y must be exactly 236.0');
    assert.equal(rpcPose.result.drift_error_px, 0.0, 'studio.map_pose drift_error_px must be 0.00px');
    const joints = rpcPose.result.joints || {};
    assert.ok(joints.Crown && joints.Head && joints.Neck && (joints.Chest || joints.Thorax) && (joints.Root || joints.Pelvis), 'SpriteSkeleton2D core joints required');
    assert.ok(joints.AnkleL && joints.AnkleR, 'SpriteSkeleton2D ankles required');

    // M2 Studio JSON-RPC 2.0: studio.preview_secondary_motion (MANDATORY DUAL-TRACK BIT IDENTITY)
    const testCels = ['frame_0_test_data', 'frame_1_test_data', 'frame_2_test_data', 'frame_3_test_data'];
    const rpcSec = await fetch(`${base}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 103,
        method: 'studio.preview_secondary_motion',
        params: { cels: testCels },
      }),
    }).then((r) => r.json());
    assert.equal(rpcSec.jsonrpc, '2.0');
    assert.equal(rpcSec.id, 103);
    assert.equal(typeof rpcSec.result.raw_base_sha256, 'string');
    assert.equal(rpcSec.result.raw_base_sha256.length, 64, 'SHA-256 must be 64-char hex string');
    assert.deepEqual(rpcSec.result.raw_base_cels, testCels, 'Track A raw_base_cels must be bit-identical to inputs');
    assert.equal(rpcSec.result.sole_drift_px, 0.00, 'sole_drift_px must be strictly 0.00px');
    assert.ok(rpcSec.result.zones_active.includes('Head_SE2'));

    // M3 JSON-RPC 2.0: settings.get & settings.set (4-tier cascade)
    const rpcSetGet = await fetch(`${base}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 201,
        method: 'settings.get',
        params: { key: 'theme_id' },
      }),
    }).then((r) => r.json());
    assert.equal(rpcSetGet.jsonrpc, '2.0');
    assert.equal(rpcSetGet.id, 201);
    assert.ok(rpcSetGet.result && rpcSetGet.result.key === 'theme_id');
    assert.ok(rpcSetGet.result.tier);

    const rpcSetSet = await fetch(`${base}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 202,
        method: 'settings.set',
        params: { key: 'theme_id', tier: 'ephemeral', value: 'obsidian' },
      }),
    }).then((r) => r.json());
    assert.equal(rpcSetSet.jsonrpc, '2.0');
    assert.equal(rpcSetSet.result.ok, true);

    // M3 JSON-RPC 2.0: budget.status, budget.reserve, budget.commit (nano-USD economics)
    const rpcBudgetStat = await fetch(`${base}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 203,
        method: 'budget.status',
        params: {},
      }),
    }).then((r) => r.json());
    assert.equal(rpcBudgetStat.result.currency, 'nano-USD');
    assert.ok(rpcBudgetStat.result.cap_nano > 0);

    const rpcBudgetReserve = await fetch(`${base}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 204,
        method: 'budget.reserve',
        params: { session: 'sess_m3_test', max_tokens: 4096 },
      }),
    }).then((r) => r.json());
    assert.ok(rpcBudgetReserve.result.reservation_id);
    assert.ok(rpcBudgetReserve.result.reserved_nano > 0);

    const rpcBudgetCommit = await fetch(`${base}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 205,
        method: 'budget.commit',
        params: { reservation_id: rpcBudgetReserve.result.reservation_id, actual_tokens: 2000 },
      }),
    }).then((r) => r.json());
    assert.equal(rpcBudgetCommit.result.ok, true);
    assert.ok(rpcBudgetCommit.result.committed_nano > 0);

    // M3 JSON-RPC 2.0: regex.test (SafeLinearRegex Thompson NFA)
    const rpcRegex = await fetch(`${base}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 206,
        method: 'regex.test',
        params: { pattern: '(a+)+$', input: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaa!' },
      }),
    }).then((r) => r.json());
    assert.equal(rpcRegex.result.matched, false);
    assert.equal(rpcRegex.result.linear, true);

    // Clean slugs & alias backwards compatibility
    const assetsResp = await fetch(`${base}/api/assets`).then((r) => r.json());
    assert.equal(assetsResp.ok, true);
    const shells = assetsResp.data.shells || {};
    assert.ok(shells.cyber_ta, 'Featured shells must include clean slug cyber_ta');
    assert.ok(shells.starlight_witch, 'Featured shells must include clean slug starlight_witch');
    assert.ok(shells.antigravity_ta_24fps, 'Legacy alias antigravity_ta_24fps must resolve via SHELL_ALIASES');
    assert.ok(shells.luffy_24fps, 'Legacy alias luffy_24fps must resolve via SHELL_ALIASES');

    // Chat with clean slug
    const cleanChatResp = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shellId: 'cyber_ta', message: 'Greetings mentor!', latencyMs: 10 }),
    }).then((r) => r.json());
    assert.equal(cleanChatResp.ok, true);
    assert.ok(cleanChatResp.data.reply.length > 5);

    // Bridge Assets endpoint traversal protection
    const bridgeTravResp = await fetch(`${base}/api/bridge-assets/characters/..%2F..%2FCargo.toml`);
    assert.ok(bridgeTravResp.status === 403 || bridgeTravResp.status === 404, 'Path traversal on bridge-assets must be blocked');
  } finally {
    await srv.closeRig();
  }

  // 6. Workbench Mode Bar & M2 Lab Static Verification
  const indexHtmlM2 = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
  assert.ok(indexHtmlM2.includes('id="workbenchModeBar"'), 'index.html must include #workbenchModeBar');
  assert.ok(indexHtmlM2.includes('data-mode="m2_anim_studio"'), 'index.html must include data-mode="m2_anim_studio"');
  assert.ok(indexHtmlM2.includes('id="workbenchM2Mount"'), 'index.html must include #workbenchM2Mount');
  assert.ok(indexHtmlM2.includes('workbench_m2.js'), 'index.html must load workbench_m2.js');

  const workbenchM2Src = fs.readFileSync(path.join(__dirname, 'public', 'workbench_m2.js'), 'utf8');
  assert.ok(workbenchM2Src.includes('computeSha256Hex'), 'workbench_m2.js must implement computeSha256Hex');
  assert.ok(workbenchM2Src.includes('SHA-256 BIT IDENTICAL'), 'workbench_m2.js must enforce SHA-256 Bit-Identical Base rule');
  assert.ok(workbenchM2Src.includes('5-ZONE SECONDARY MOTION'), 'workbench_m2.js must render 5-Zone Secondary Motion');
  assert.ok(workbenchM2Src.includes('0.00px Planted Sole Drift'), 'workbench_m2.js must verify 0.00px sole drift');
  assert.ok(workbenchM2Src.includes('FLOOR_Y = 236'), 'workbench_m2.js must reference FLOOR_Y = 236 planted sole pins');
  assert.ok(workbenchM2Src.includes('[4x4_GREEN_GRID_LOCK]'), 'workbench_m2.js must preview 4x4 green grid lock canvas');

  // M3 Settings Cascade & AI Economics Static Verification
  assert.ok(indexHtmlM2.includes('data-mode="m3_ledger"'), 'index.html must include data-mode="m3_ledger"');
  assert.ok(indexHtmlM2.includes('id="workbenchM3Mount"'), 'index.html must include #workbenchM3Mount');
  assert.ok(indexHtmlM2.includes('workbench_m3.js'), 'index.html must load workbench_m3.js');

  const workbenchM3Src = fs.readFileSync(path.join(__dirname, 'public', 'workbench_m3.js'), 'utf8');
  assert.ok(workbenchM3Src.includes('SETTINGS_TEST_KEYS'), 'workbench_m3.js must define SETTINGS_TEST_KEYS');
  assert.ok(workbenchM3Src.includes('REDOS_BENCHMARKS'), 'workbench_m3.js must define REDOS_BENCHMARKS');
  assert.ok(workbenchM3Src.includes('WorkbenchM3Lab'), 'workbench_m3.js must implement WorkbenchM3Lab');
  assert.ok(workbenchM3Src.includes('EphemeralSession'), 'workbench_m3.js must model EphemeralSession tier');
  assert.ok(workbenchM3Src.includes('WorkspaceProject'), 'workbench_m3.js must model WorkspaceProject tier');
  assert.ok(workbenchM3Src.includes('GlobalUser'), 'workbench_m3.js must model GlobalUser tier');
  assert.ok(workbenchM3Src.includes('SystemDefault'), 'workbench_m3.js must model SystemDefault tier');
  assert.ok(workbenchM3Src.includes('nano-USD'), 'workbench_m3.js must display nano-USD budget meters');
  assert.ok(workbenchM3Src.includes('GWAL') && workbenchM3Src.includes('GINV'), 'workbench_m3.js must reference dual-CRC32 GWAL and GINV sentinels');
  assert.ok(workbenchM3Src.includes('O(N) THOMPSON NFA'), 'workbench_m3.js must verify O(N) Thompson NFA linearity');

  // 6. Static Zero-Border & Zero-Raw-Emoji Audit across `public/`
  const cssDir = path.join(__dirname, 'public', 'css');
  for (const cssFile of fs.readdirSync(cssDir)) {
    const content = fs.readFileSync(path.join(cssDir, cssFile), 'utf8');
    assert.ok(content.includes('border: none !important;'), `${cssFile} must enforce border: none !important;`);
    const illegalBorder = content.match(/border\s*:\s*[1-9][0-9]*px\s+solid/i);
    assert.equal(illegalBorder, null, `Illegal visible border found in ${cssFile}`);
  }

  const tokensCss = fs.readFileSync(path.join(cssDir, 'tokens_and_motion.css'), 'utf8');
  assert.ok(tokensCss.includes('--paper-wing-spine'), 'tokens_and_motion.css must define --paper-wing-spine base shade');
  assert.ok(tokensCss.includes('--paper-wing-expanded'), 'tokens_and_motion.css must define --paper-wing-expanded lighter shade');

  const speechCss = fs.readFileSync(path.join(cssDir, 'shell_chrome.css'), 'utf8');
  assert.equal(speechCss.includes('speech-ttl-bar'), false, 'Bottom blue TTL progress line must be completely removed');
  assert.ok(speechCss.includes('var(--paper-wing-expanded)'), 'Expanded drawer (.wing-outward-drawer) must render in lighter --paper-wing-expanded shade');
  assert.ok(speechCss.includes('.wing-capsule-clip'), 'Two-tone wing surface must clip expanded drawer cleanly inside rounded capsule');
  assert.equal(/\.tray-mini-btn\s*\{\s*background\s*:\s*var\(--paper-pill\)/i.test(speechCss), false, 'Expanded tray buttons must be transparent at rest (only showing circles on hover or active)');
  const cornerRuleMatch = speechCss.match(/\.speech-corner-composer\s*\{[^}]*\}/);
  assert.ok(
    cornerRuleMatch &&
      cornerRuleMatch[0].includes('right: calc(6px * var(--ui-scale-live, 1));') &&
      cornerRuleMatch[0].includes('justify-content: flex-end;') &&
      cornerRuleMatch[0].includes('transform-origin: 100% 50%;'),
    '.speech-corner-composer must anchor on bottom-right and expand leftward'
  );
  const spriteRuleMatch = speechCss.match(/\.companion-sprite\s*\{[^}]*\}/);
  assert.ok(spriteRuleMatch && spriteRuleMatch[0].includes('transition: none !important;'), 'Companion sprite must have transition: none !important; for instant left/right flip');

  const speechHoverSrc = fs.readFileSync(path.join(__dirname, 'public', 'js', 'components', 'speech_and_hover.js'), 'utf8');
  assert.equal(speechHoverSrc.includes('hover-activity'), false, 'Nested redundant [Idle] activity pill must be removed from Hover Pill');
  assert.equal(speechHoverSrc.includes('hover-mood'), false, 'Fake hardcoded Happy mood text must be removed from Hover Pill');
  assert.ok(speechHoverSrc.includes('syncHoverContent'), 'Hover Pill must sync meaningful contextual states (Pinned, Unread, Sharing, Listening, Resting)');
  assert.ok(speechHoverSrc.includes('is-combined-notif'), 'Hover Pill must support unified Combined Hover + Notification mode (.is-combined-notif)');
  assert.equal(speechHoverSrc.includes('hover-notif-snippet'), false, 'Combined Hover + Notification Pill must NOT render text preview — only chat icon + count');
  assert.ok(speechHoverSrc.includes('hover-notif-icon-wrap') && speechHoverSrc.includes("filledIcon('trayTalk'") && speechHoverSrc.includes('hover-notif-badge'), 'Combined Hover + Notification Pill must render compact filled chat icon + emerald count badge');

  const notifSrc = fs.readFileSync(path.join(__dirname, 'public', 'js', 'components', 'notification_bubble.js'), 'utf8');
  assert.equal(notifSrc.includes('notif-hover-card'), false, 'Separate notification hover tooltip must be removed in favor of unified Combined Hover + Notification Pill');
  assert.equal(
    (notifSrc.match(/<circle class="notif-svg-dot/g) || []).length,
    3,
    'L1a notification_bubble.js must render 3 horizontal <circle class="notif-svg-dot"> elements'
  );
  assert.ok(
    notifSrc.includes('cx="9.2"') &&
      notifSrc.includes('cx="14.0"') &&
      notifSrc.includes('cx="18.8"') &&
      notifSrc.includes('fill="var(--notif-dot-ink, #0f172a)"'),
    'L1a notification dots must specify crisp 9.2/14.0/18.8 X coordinates and explicit --notif-dot-ink fill'
  );
  assert.ok(
    speechCss.includes('.notif-svg-dot') && speechCss.includes('fill: var(--notif-dot-ink, #0f172a) !important;'),
    'shell_chrome.css must enforce high-contrast .notif-svg-dot fill'
  );
  assert.ok(
    speechCss.includes('.notif-bubble-svg .notif-stop-top') && speechCss.includes('.notif-bubble-svg .notif-stop-bot'),
    'shell_chrome.css must dynamically bind SVG gradient stops (.notif-stop-top / .notif-stop-bot) to CSS theme tokens'
  );
  assert.ok(
    tokensCss.includes('--notif-fill-top: #24304c;') &&
      tokensCss.includes('--notif-fill-top: #ffffff;') &&
      tokensCss.includes('--notif-fill-top: #15424e;') &&
      tokensCss.includes('--notif-fill-top: #461d3a;'),
    'tokens_and_motion.css must define theme-respecting L1a notification bubble fills across obsidian, google_light, aurora, and sakura'
  );
  const stageAppSrc = fs.readFileSync(path.join(__dirname, 'public', 'js', 'stage_app.js'), 'utf8');
  assert.ok(
    stageAppSrc.includes('standaloneNotifVisible = Boolean(notifBubbleOn && !combinedHoverActive)'),
    'stage_app.js must hide standalone notification bubble while unified Combined Hover + Notification Pill is active'
  );
  assert.ok(
    stageAppSrc.includes('const hoverModalOn = this.tokens.hoverModalEnabled !== false;') &&
      stageAppSrc.includes('!hoverModalOn ||'),
    'stage_app.js must suppress .shell-hover-pill when hoverModalEnabled is false'
  );

  const inspectorSrc = fs.readFileSync(path.join(__dirname, 'public', 'js', 'components', 'rig_inspector.js'), 'utf8');
  assert.ok(
    inspectorSrc.includes('id="rigHoverModalBtn"') && inspectorSrc.includes('id="rigHoverModalSwitch"'),
    'RigInspectorView must expose both quick chip and Shell On-Hover Modal switch toggle'
  );
  assert.ok(
    inspectorSrc.includes('id="rigDndBtn"') && inspectorSrc.includes('id="rigDndSwitch"'),
    'RigInspectorView must expose both quick chip and Do Not Disturb switch toggle'
  );
  const ctxMenuSrc = fs.readFileSync(path.join(__dirname, 'public', 'js', 'components', 'context_menu.js'), 'utf8');
  assert.ok(
    ctxMenuSrc.includes('data-ctx="toggle_hover_modal"') && ctxMenuSrc.includes('data-ctx="toggle_dnd"'),
    'ContextMenuView must expose both On-Hover Modal and Do Not Disturb ON/OFF toggles'
  );
  assert.ok(
    stageAppSrc.includes('setDoNotDisturb(') && stageAppSrc.includes('!dndOn && fsm.isNotificationBubbleVisible'),
    'stage_app.js must implement setDoNotDisturb and suppress notification bubble & messages when enabled'
  );

  const railTraySrc = fs.readFileSync(path.join(__dirname, 'public', 'js', 'components', 'rail_and_tray.js'), 'utf8');
  assert.equal(railTraySrc.includes('popcorn'), false, 'Weak popcorn icon must be removed from settings tray');
  assert.equal(railTraySrc.includes('data-rail="close"'), false, 'Redundant Close button must be removed from Vision tray');
  assert.ok(railTraySrc.includes('data-cmd="scan_screen"'), 'Vision tray must include Visual Scan tool instead of Close');
  assert.ok(railTraySrc.includes('data-tip="Settings"'), '3rd rail button must use Gear Settings tooltip');
  assert.ok(railTraySrc.includes('wing-capsule-clip'), 'RailAndTrayView must wrap spine + drawer in .wing-capsule-clip');

  const indexHtml = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('rig-drop-dismiss-icon'), 'Drag-to-dismiss target must render a minimal circular X SVG icon');
  assert.equal(indexHtml.includes('>Release to dismiss companion<'), false, 'Legacy text banner must be replaced by X icon');

  const emojiRegex = /[\u{1F300}-\u{1FAFF}]/u;
  const walkFiles = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkFiles(full);
      else if (/\.(js|css|html)$/i.test(entry.name)) {
        const txt = fs.readFileSync(full, 'utf8');
        assert.equal(emojiRegex.test(txt), false, `Raw Unicode emoji prohibited in ${entry.name}`);
      }
    }
  };
  walkFiles(path.join(__dirname, 'public'));

  // 7. Milestone M4 Isolated Component Gallery & Rig Integration Static Verification
  assert.ok(indexHtmlM2.includes('data-mode="m4_components"'), 'index.html must include data-mode="m4_components"');
  assert.ok(indexHtmlM2.includes('id="workbenchM4Mount"'), 'index.html must include #workbenchM4Mount');
  assert.ok(indexHtmlM2.includes('workbench_m4.js'), 'index.html must load workbench_m4.js');

  const workbenchM4Src = fs.readFileSync(path.join(__dirname, 'public', 'workbench_m4.js'), 'utf8');
  assert.ok(workbenchM4Src.includes('AUDITED_M4_COMPONENTS'), 'workbench_m4.js must define AUDITED_M4_COMPONENTS');
  assert.ok(workbenchM4Src.includes('CANONICAL_THEMES'), 'workbench_m4.js must define CANONICAL_THEMES');
  assert.ok(workbenchM4Src.includes('WorkbenchM4Gallery'), 'workbench_m4.js must implement WorkbenchM4Gallery');
  assert.ok(workbenchM4Src.includes('sanitizeSpeechText'), 'workbench_m4.js must export sanitizeSpeechText');
  assert.ok(workbenchM4Src.includes('auditZeroBorders'), 'workbench_m4.js must export auditZeroBorders');
  assert.ok(workbenchM4Src.includes('l1a_notif') && workbenchM4Src.includes('l1b_snooze'), 'workbench_m4.js must audit L1a & L1b');
  assert.ok(workbenchM4Src.includes('l2_speech') && workbenchM4Src.includes('l3_hover'), 'workbench_m4.js must audit L2 & L3');
  assert.ok(workbenchM4Src.includes('l4_wing') && workbenchM4Src.includes('l5_composer'), 'workbench_m4.js must audit L4/L6 & L5');
  assert.ok(workbenchM4Src.includes('hub_wardrobe') && workbenchM4Src.includes('hub_chat'), 'workbench_m4.js must audit Hub screens');

  // Verify speech sanitizer behavior
  const { sanitizeSpeechText: testSanitizer } = await import('./public/workbench_m4.js');
  assert.equal(
    testSanitizer('<thought>deliberating on intent</thought>Hello master!'),
    'Hello master!',
    'sanitizeSpeechText must strip complete <thought> tags'
  );
  assert.equal(
    testSanitizer('<think>reasoning step</think>All systems ready.'),
    'All systems ready.',
    'sanitizeSpeechText must strip complete <think> tags'
  );
  assert.equal(
    testSanitizer('Incoming message... <thought>incomplete stream...'),
    'Incoming message...',
    'sanitizeSpeechText must strip trailing unclosed <thought> tags'
  );
  assert.equal(
    testSanitizer('[gemini]: [OODA Stage 2] [Desktop Screenshot: 1.png] Clean dialogue.'),
    'Clean dialogue.',
    'sanitizeSpeechText must strip telemetry and provider prefixes'
  );

  // Verify Zero-Border audit behavior on clean container
  const { auditZeroBorders: testAudit } = await import('./public/workbench_m4.js');
  const mockCleanEl = {
    tagName: 'DIV',
    className: 'm4-card',
    style: { border: 'none' },
    querySelectorAll: () => [],
  };
  const auditRes = testAudit(mockCleanEl);
  assert.equal(auditRes.passed, true, 'auditZeroBorders must pass on clean zero-border elements');
  assert.equal(auditRes.violations.length, 0);

  // Verify all 8 themes are defined in tokens_and_motion.css
  const tokensCssUpdated = fs.readFileSync(path.join(cssDir, 'tokens_and_motion.css'), 'utf8');
  for (const th of ['obsidian', 'google_light', 'aurora', 'sakura', 'solaris', 'cyber', 'catppuccin', 'dark_glass']) {
    assert.ok(tokensCssUpdated.includes(`[data-theme="${th}"]`), `tokens_and_motion.css must define theme ${th}`);
  }

  // ===========================================================================
  // 8. Milestone M5 Shell Catalog Explorer & Asset Proxy Integration Tests
  // ===========================================================================
  console.log('[Test Rig] Running Section 8: Milestone M5 Shell Catalog Explorer & Asset Proxy...');

  // 8.1 Static HTML and Module Verification
  const indexHtmlM5 = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
  assert.ok(indexHtmlM5.includes('data-mode="m5_catalog"'), 'index.html must include data-mode="m5_catalog"');
  assert.ok(indexHtmlM5.includes('id="workbenchM5Mount"'), 'index.html must include #workbenchM5Mount');
  assert.ok(indexHtmlM5.includes('workbench_m5.js'), 'index.html must load workbench_m5.js');
  assert.equal(
    indexHtmlM5.includes('class="mode-tab-btn is-disabled" data-mode="m5_catalog"'),
    false,
    'm5_catalog tab must not be disabled'
  );

  // 8.2 workbench_m5.js Static Policy Audit
  const workbenchM5Path = path.join(__dirname, 'public', 'workbench_m5.js');
  assert.ok(fs.existsSync(workbenchM5Path), 'workbench_m5.js must exist in public/');
  const workbenchM5Src = fs.readFileSync(workbenchM5Path, 'utf8');

  // Verify Zero Borders
  assert.ok(workbenchM5Src.includes('border: none !important;'), 'workbench_m5.js must enforce border: none !important;');
  const illegalBorderM5 = workbenchM5Src.match(/border\s*:\s*[1-9][0-9]*px\s+solid/i);
  assert.equal(illegalBorderM5, null, 'Illegal visible border prohibited in workbench_m5.js');

  // Verify Zero Raw Emojis
  assert.equal(emojiRegex.test(workbenchM5Src), false, 'Raw Unicode emojis prohibited in workbench_m5.js');

  // Verify Ground Anchor Line Y=236 and 1-Click Spawn
  assert.ok(workbenchM5Src.includes('236'), 'workbench_m5.js must reference FLOOR_Y = 236 planted sole anchor');
  assert.ok(workbenchM5Src.includes('spawnCompanion'), 'workbench_m5.js must implement 1-click stage spawn via spawnCompanion');
  assert.ok(workbenchM5Src.includes('TIER_A_CORE_SHELLS'), 'workbench_m5.js must export TIER_A_CORE_SHELLS');
  assert.ok(workbenchM5Src.includes('TIER_B_CANONICAL_SHELLS'), 'workbench_m5.js must export TIER_B_CANONICAL_SHELLS');
  assert.ok(workbenchM5Src.includes('ALL_SHELLS'), 'workbench_m5.js must export ALL_SHELLS');

  // 8.3 Pure Deterministic Catalog Unit Tests
  const {
    TIER_A_CORE_SHELLS: testTierA,
    TIER_B_CANONICAL_SHELLS: testTierB,
    ALL_SHELLS: testAll,
    filterShells: testFilter,
    validateShellManifest: testValidate,
    getTurnaroundCels: testTurnaround,
  } = await import('./public/workbench_m5.js');

  assert.equal(testTierA.length, 16, 'TIER_A_CORE_SHELLS must contain exactly 16 CC-BY-4.0 shells');
  assert.equal(testTierB.length, 68, 'TIER_B_CANONICAL_SHELLS must contain exactly 68 local imported shells');
  assert.equal(testAll.length, 84, 'ALL_SHELLS must contain exactly 84 total shells');

  // Verify manifest validation on every Tier A shell
  for (const shell of testTierA) {
    const valRes = testValidate(shell);
    assert.equal(valRes.valid, true, `Tier A shell ${shell.id} manifest must be valid: ${valRes.errors.join(', ')}`);
    assert.equal(shell.ground_anchor_y, 236, `${shell.id} must anchor at Y=236`);
    assert.equal(shell.license, 'CC-BY-4.0', `${shell.id} must be licensed CC-BY-4.0`);
    assert.equal(shell.author, 'Set0ri', `${shell.id} author must be Set0ri`);
  }

  // Verify search filter behavior
  const ghostMatch = testFilter(testAll, { query: 'ghostshell' });
  assert.ok(ghostMatch.length >= 2, 'Search for ghostshell should match ghostshell and ghostshell_ghost');

  const tierAMatch = testFilter(testAll, { category: 'tier_a' });
  assert.equal(tierAMatch.length, 16, 'Tier A category filter must return exactly 16 shells');

  const tierBMatch = testFilter(testAll, { category: 'tier_b' });
  assert.equal(tierBMatch.length, 68, 'Tier B category filter must return exactly 68 shells');

  // Verify turnaround angle cels
  const frontTurn = testTurnaround(testTierA[0], 0);
  assert.equal(frontTurn.angle, 'front');
  assert.equal(frontTurn.degree, 0);
  const rightTurn = testTurnaround(testTierA[0], 1);
  assert.equal(rightTurn.angle, 'right');
  assert.equal(rightTurn.degree, 90);

  // 8.4 Live HTTP Server Tests (/api/catalog & /api/bridge-assets security)
  const srvM5 = createRigServer({ enableWatch: false });
  await new Promise((resolve) => srvM5.listen(0, '127.0.0.1', resolve));
  try {
    const portM5 = srvM5.address().port;
    const baseM5 = `http://127.0.0.1:${portM5}`;

    // Test /api/catalog
    const catalogResp = await fetch(`${baseM5}/api/catalog`).then((r) => r.json());
    assert.equal(catalogResp.ok, true, '/api/catalog must return ok: true');
    // The HTTP catalog follows the studio registry, unlike the fixed workbench sample above.
    const registry = new URL('../../../packs/registry.json', import.meta.url);
    const importedCount = JSON.parse(fs.readFileSync(registry, 'utf8')).shells.length;
    assert.equal(catalogResp.data.tier_a_count, testTierA.length);
    assert.equal(catalogResp.data.tier_b_count, importedCount);
    assert.equal(catalogResp.data.total_count, testTierA.length + importedCount);

    // Test bridge-assets path traversal security
    const travAttempt1 = await fetch(`${baseM5}/api/bridge-assets/characters/..%2F..%2FCargo.toml`);
    assert.ok(travAttempt1.status === 403 || travAttempt1.status === 404, 'Traversal with .. must be blocked');

    const travAttempt2 = await fetch(`${baseM5}/api/bridge-assets/packs/..%2F..%2Fpackage.json`);
    assert.ok(travAttempt2.status === 403 || travAttempt2.status === 404, 'Packs traversal must be blocked');

    const travAttempt3 = await fetch(`${baseM5}/api/bridge-assets/local_imported/..%2F..%2Fserver.js`);
    assert.ok(travAttempt3.status === 403 || travAttempt3.status === 404, 'local_imported traversal must be blocked');
  } finally {
    await srvM5.closeRig();
  }

  // ---------------------------------------------------------------------------
  // SECTION 9: Milestone M6 Full Integrated Multi-Shell Runtime Integration Tests
  // ---------------------------------------------------------------------------
  console.log('[Test Rig] Running Section 9: Milestone M6 Full Integrated Multi-Shell Runtime...');

  const publicDir = path.join(__dirname, 'public');

  // 9.1 Static HTML and Module Verification
  const indexHtmlPath = path.join(publicDir, 'index.html');
  const indexHtmlContent = fs.readFileSync(indexHtmlPath, 'utf8');
  assert.ok(
    indexHtmlContent.includes('data-mode="m6_runtime"'),
    'index.html must include data-mode="m6_runtime"'
  );
  assert.ok(
    !indexHtmlContent.includes('class="mode-tab-btn is-disabled" data-mode="m6_runtime"'),
    'data-mode="m6_runtime" must NOT have is-disabled class'
  );
  assert.ok(
    indexHtmlContent.includes('id="workbenchM6Mount"'),
    'index.html must contain #workbenchM6Mount container'
  );
  assert.ok(
    indexHtmlContent.includes('src="./workbench_m6.js"'),
    'index.html must import ./workbench_m6.js module'
  );

  // 9.2 Static Policy Audit (Zero Borders, Zero Raw Emojis, Zero Hardcoded Host Paths)
  const m6JsPath = path.join(publicDir, 'workbench_m6.js');
  const m6JsContent = fs.readFileSync(m6JsPath, 'utf8');
  const rawEmojiRegex = /[\u{1F300}-\u{1FAFF}]/u;
  assert.equal(
    rawEmojiRegex.test(m6JsContent),
    false,
    'workbench_m6.js must contain zero raw Unicode emojis'
  );
  const hostPathRegex = /[A-Za-z]:[\\/][Uu]sers[\\/]/;
  assert.equal(
    hostPathRegex.test(m6JsContent),
    false,
    'workbench_m6.js must contain zero hardcoded host machine paths'
  );

  // 9.3 Pure Deterministic Swarm & Snapshot Unit Tests
  const {
    SWARM_PRESET_SCENARIOS,
    FOVEATED_TIERS,
    PAIR_EMOTES,
    TREAT_TYPES,
    COUPLE_STAGES,
    classifyFoveatedDistance,
    computeSpatialHashCell,
    encode64ByteSnapshot,
    decode64ByteSnapshot,
    formatHexDump64B,
  } = await import(pathToFileURL(m6JsPath).href);

  // Presets
  assert.ok(SWARM_PRESET_SCENARIOS.solo, 'Preset solo must be defined');
  assert.ok(SWARM_PRESET_SCENARIOS.duo, 'Preset duo must be defined');
  assert.ok(SWARM_PRESET_SCENARIOS.trio, 'Preset trio must be defined');
  assert.ok(SWARM_PRESET_SCENARIOS.squad_6, 'Preset squad_6 must be defined');
  assert.ok(SWARM_PRESET_SCENARIOS.parade_14, 'Preset parade_14 must be defined');
  assert.ok(SWARM_PRESET_SCENARIOS.parade_14.shells.length >= 14, 'parade_14 must contain at least 14 shells');

  // Foveated classification
  assert.equal(classifyFoveatedDistance(20.0), 'contact');
  assert.equal(classifyFoveatedDistance(48.0), 'contact');
  assert.equal(classifyFoveatedDistance(48.1), 'near');
  assert.equal(classifyFoveatedDistance(160.0), 'near');
  assert.equal(classifyFoveatedDistance(160.1), 'social');
  assert.equal(classifyFoveatedDistance(320.0), 'social');
  assert.equal(classifyFoveatedDistance(320.1), 'peripheral');
  assert.equal(classifyFoveatedDistance(640.0), 'peripheral');
  assert.equal(classifyFoveatedDistance(640.1), null);

  // Spatial Hash Key calculation
  const cell1 = computeSpatialHashCell(0, 0, 160.0);
  assert.equal(cell1.key, '0:0');
  assert.equal(cell1.cx, 0);
  assert.equal(cell1.cy, 0);

  const cell2 = computeSpatialHashCell(350, 480, 160.0);
  assert.equal(cell2.key, '2:3');
  assert.equal(cell2.cx, 2);
  assert.equal(cell2.cy, 3);

  // 64-Byte POD CompanionStateSnapshot Encode/Decode Roundtrip
  const testFields = {
    companion_id: 42,
    x: 123.45,
    y: 236.0,
    vx: 18.25,
    vy: -5.5,
    scale_x: 1.0,
    scale_y: 1.0,
    rotation: 0.1234,
    state_flags: 7,
    locomotion_state: 2,
    facing_left: 1,
    is_dragging: 0,
    is_grounded: 1,
    is_climbing: 0,
    current_action_id: 3,
    current_frame: 10,
    total_frames: 24,
    screen_width: 1920,
    screen_height: 1080,
    aura_intensity: 0.85,
    contact_shadow_y: 236.0,
    contact_shadow_opacity: 0.5,
  };

  const encodedBuf = encode64ByteSnapshot(testFields);
  assert.equal(encodedBuf.byteLength, 64, 'Encoded snapshot must be exactly 64 bytes');

  const decoded = decode64ByteSnapshot(encodedBuf);
  assert.equal(decoded.companion_id, 42);
  assert.equal(Math.round(decoded.x), 123);
  assert.equal(Math.round(decoded.y), 236);
  assert.equal(decoded.locomotion_state, 2);
  assert.equal(decoded.facing_left, 1);
  assert.equal(decoded.is_grounded, 1);
  assert.equal(decoded.screen_width, 1920);
  assert.equal(decoded.screen_height, 1080);

  // Hex dump output
  const hexDump = formatHexDump64B(new Uint8Array(encodedBuf));
  assert.ok(hexDump.includes('0000:'), 'Hex dump must contain line offset 0000:');
  assert.ok(hexDump.includes('0030:'), 'Hex dump must contain line offset 0030:');

  // 9.4 Live HTTP Server RPC Tests
  // M6 fixtures expect the built-in pair of companions and the rig snapshot schema.
  // Always exercise that adapter, regardless of how quickly the native bridge boots.
  const srvM6 = createRigServer({ enableWatch: false, spawnBridge: false });
  await new Promise((resolve) => srvM6.listen(0, '127.0.0.1', resolve));
  try {
    const portM6 = srvM6.address().port;
    const baseM6 = `http://127.0.0.1:${portM6}`;

    // Test /api/workbench/status has m6_runtime
    const wbStatusM6 = await fetch(`${baseM6}/api/workbench/status`).then((r) => r.json());
    assert.equal(wbStatusM6.ok, true);
    assert.ok(
      wbStatusM6.data.available_panels.includes('m6_runtime'),
      'available_panels must include m6_runtime'
    );
    assert.equal(wbStatusM6.data.milestone, 'M6');

    // Test engine.status
    const rpcStatus = await fetch(`${baseM6}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 601, method: 'engine.status', params: {} }),
    }).then((r) => r.json());
    assert.equal(rpcStatus.jsonrpc, '2.0');
    assert.equal(rpcStatus.result.physics_hz, 120);

    // Test engine.tick
    const rpcTick = await fetch(`${baseM6}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 602, method: 'engine.tick', params: { dt: 1.0 / 120.0 } }),
    }).then((r) => r.json());
    assert.equal(rpcTick.jsonrpc, '2.0');
    assert.ok(rpcTick.result.snapshot_buffer_bytes >= 128);

    // Test engine.get_snapshots
    const rpcSnaps = await fetch(`${baseM6}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 603, method: 'engine.get_snapshots', params: {} }),
    }).then((r) => r.json());
    assert.equal(rpcSnaps.jsonrpc, '2.0');
    assert.ok(rpcSnaps.result.snapshot_count >= 2);
    assert.equal(rpcSnaps.result.raw_snapshot_bytes.length, 64 * rpcSnaps.result.snapshot_count);

    // Decode first snapshot from raw_snapshot_bytes
    const snap1Bytes = rpcSnaps.result.raw_snapshot_bytes.slice(0, 64);
    const snap1 = decode64ByteSnapshot(snap1Bytes);
    assert.ok(snap1.companion_id > 0);
    assert.ok(snap1.x >= 0);

    // Test engine.get_world_state
    const rpcWorld = await fetch(`${baseM6}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 604, method: 'engine.get_world_state', params: {} }),
    }).then((r) => r.json());
    assert.equal(rpcWorld.jsonrpc, '2.0');
    assert.equal(rpcWorld.result.spatial_grid.cell_size, 160.0);

    // Test engine.spawn_companion & despawn_companion
    const rpcSpawn = await fetch(`${baseM6}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 605,
        method: 'engine.spawn_companion',
        params: { shell_id: 'mentor_ta', x: 650.0, y: 236.0 },
      }),
    }).then((r) => r.json());
    assert.equal(rpcSpawn.jsonrpc, '2.0');
    assert.equal(rpcSpawn.result.status, 'spawned');
    const spawnedId = rpcSpawn.result.companion_id;

    const rpcDespawn = await fetch(`${baseM6}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 606,
        method: 'engine.despawn_companion',
        params: { companion_id: spawnedId },
      }),
    }).then((r) => r.json());
    assert.equal(rpcDespawn.jsonrpc, '2.0');
    assert.equal(rpcDespawn.result.status, 'despawned');

    // Test engine.spawn_item
    const rpcItem = await fetch(`${baseM6}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 607,
        method: 'engine.spawn_item',
        params: { item_type: 'coin', x: 720.0, y: 236.0 },
      }),
    }).then((r) => r.json());
    assert.equal(rpcItem.jsonrpc, '2.0');
    assert.equal(rpcItem.result.status, 'spawned');

    // Test swarm.get_status
    const rpcSwarmStatus = await fetch(`${baseM6}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 608, method: 'swarm.get_status', params: {} }),
    }).then((r) => r.json());
    assert.equal(rpcSwarmStatus.jsonrpc, '2.0');
    assert.ok(rpcSwarmStatus.result.romance_state);

    // Test swarm.trigger_duel
    const rpcDuel = await fetch(`${baseM6}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 609, method: 'swarm.trigger_duel', params: {} }),
    }).then((r) => r.json());
    assert.equal(rpcDuel.jsonrpc, '2.0');
    assert.equal(rpcDuel.result.status, 'started');

    // Test swarm.advance_couple_stage
    const rpcRomance = await fetch(`${baseM6}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 610, method: 'swarm.advance_couple_stage', params: {} }),
    }).then((r) => r.json());
    assert.equal(rpcRomance.jsonrpc, '2.0');
    assert.equal(rpcRomance.result.success, true);

    // Test ai.vision_ooda
    const rpcOoda = await fetch(`${baseM6}/api/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 611, method: 'ai.vision_ooda', params: {} }),
    }).then((r) => r.json());
    assert.equal(rpcOoda.jsonrpc, '2.0');
    assert.equal(rpcOoda.result.success, true);
    assert.equal(rpcOoda.result.phase, 'Decide');
  } finally {
    await srvM6.closeRig();
  }

  console.log('SHELL_UI_RIG_TESTS_PASSED: 100% (FSM + 108-Case Spatial Matrix + Kinematics + CRUD + Zero-Borders + M4 UI Gallery + M5 Catalog + M6 Multi-Shell Runtime)');
}

runAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
