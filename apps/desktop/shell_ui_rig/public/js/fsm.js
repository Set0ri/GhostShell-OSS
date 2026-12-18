/**
 * GhostNShell 2.0 — Deterministic 8-Layer Shell UI State Machine & Coordinator (`fsm.js`)
 *
 * Pure state machine (zero DOM dependencies) governing:
 * - 3-Case Click Ordering (`RailOnly`, `RailAndTalk`, `CloseAllWithExponentialSnooze`)
 * - `< dragThresholdPx` Click vs `>= dragThresholdPx` Physical Grab/Tuck
 * - Exponential Unread Notification Snooze ($T_k = \min(300\text{s}, 5\text{s} \cdot 2^k)$)
 * - Attentive Hold (`isAttentiveHoldActive`) pausing autonomous patrol while UI is open
 * - Single Active Companion Chrome exclusivity across multi-companion swarms
 * - Smart Focus-Loss (`window.blur` / outside click) preserving unsent drafts in Compact Pill mode
 */

export class CompanionUiFsm {
  static MAX_UNREAD_PER_SHELL = 2;

  /**
   * Per-shell autonomous message cooldown after ignored messages:
   * - 0 ignored: 0 ms
   * - 1 ignored: normal spacing (>= 15s)
   * - 2 ignored: drastic slowdown -> 12x base, min 300,000 ms (5m)
   * - 3 ignored: 36x base, min 900,000 ms (15m)
   * - 4+ ignored: 72x base, min 1,800,000 ms (30m)
   * @param {number} ignoredCount
   * @param {number} [baseCadenceMs=25000]
   * @returns {number}
   */
  static computeIgnoredCooldownMs(ignoredCount, baseCadenceMs = 25_000) {
    const n = Math.max(0, Math.floor(Number(ignoredCount) || 0));
    const base = Math.max(5_000, Number(baseCadenceMs) || 25_000);
    if (n <= 0) return 0;
    if (n === 1) return Math.max(15_000, Math.round(base * 1.2));
    if (n === 2) return Math.max(300_000, Math.round(base * 12));
    if (n === 3) return Math.max(900_000, Math.round(base * 36));
    return Math.max(1_800_000, Math.round(base * 72));
  }

  /**
   * @param {number} companionId
   * @param {{ autoOpenChatOnUnread?: boolean, doNotDisturb?: boolean }} [opts]
   */
  constructor(companionId, opts = {}) {
    this.companionId = companionId;
    this.buttonTrayOpen = false;
    /** @type {null | 'controls' | 'vision'} */
    this.expandedMode = null;
    this.chatOpen = false;
    this.talkCompact = false;
    this.autoOpenChatOnUnread = Boolean(opts.autoOpenChatOnUnread);
    this.doNotDisturb = Boolean(opts.doNotDisturb);
    this.hideChatBubble = Boolean(opts.hideChatBubble);

    this.unreadCount = 0;
    this.latestUnreadPreview = '';
    this.backoffK = 0;
    this.snoozeUntilMs = 0;
    this.ignoredAutonomousCount = 0;
    this.nextAutonomousAllowedAtMs = 0;
    this.ambientPeekStartMs = 0;
    this.ambientPeekEndMs = 0;
    this.ambientCycleIdx = 0;
    this.ambientNeedsAnchor = false;

    this.isDragging = false;
    this.isHovered = false;
    this.pointerDownPos = null;
    this.dragStartedAtMs = 0;

    this.draftText = '';
    this.micActive = false;
    this.micPending = false;
    this.clipPreviewActive = false;
    this.screenShareActive = false;
    /** @type {null | 'right-wing' | 'left-wing'} */
    this.wingSideLock = null;
  }

  /**
   * Exponential snooze backoff: $T_k = \min(300000, 5000 \cdot 2^k)\text{ ms}$
   * @param {number} k
   * @returns {number}
   */
  static calculateSnoozeDurationMs(k) {
    const safeK = Math.max(0, Math.floor(Number(k) || 0));
    if (safeK >= 6) return 300_000;
    return Math.min(300_000, 5_000 * Math.pow(2, safeK));
  }

  /**
   * Progressive quiet-rest interval between occasional ambient notification bubble peeks
   * (`12s` -> `20s` -> `33s` -> `45s` cap) so `Mode: Bubble` never nags permanently.
   * @param {number} cycleIdx
   * @returns {number}
   */
  static calculateAmbientRestMs(cycleIdx) {
    const idx = Math.max(0, Math.floor(Number(cycleIdx) || 0));
    return Math.min(45_000, Math.round(12_000 * Math.pow(1.65, idx)));
  }

  /**
   * Updates hover state on the companion (or its attached notification/speech bubble)
   * so hovering the shell immediately pauses autonomous movement.
   * @param {boolean} hovered
   */
  setHovered(hovered) {
    this.isHovered = Boolean(hovered && !this.isDragging);
  }

  /**
   * True when pointer is hovering the shell OR any interactive chrome is open (excluding drag).
   * Used by kinematics to engage **Attentive Hold** (`vx = 0`) so the shell stops moving under the cursor.
   * @returns {boolean}
   */
  isAttentiveHoldActive() {
    if (this.isDragging) return false;
    return Boolean(
      this.isHovered ||
      this.pointerDownPos !== null ||
      this.buttonTrayOpen ||
      this.expandedMode !== null ||
      (this.chatOpen && !this.talkCompact)
    );
  }

  hasAnyOpenChrome() {
    return Boolean(this.buttonTrayOpen || this.expandedMode !== null || this.chatOpen);
  }

  /**
   * Overhead unread notification bubble (`L1a`) visibility (`Mode: Bubble` Best-Practice Cadence):
   * - Hidden when `unreadCount === 0`, `chatOpen`, `buttonTrayOpen`, `expandedMode !== null`, or `isDragging`
   * - Hidden during explicit exponential snooze (`nowMs < snoozeUntilMs`)
   * - Intermittent Ambient Peek & Quiet Rest lifecycle (never permanently stuck on):
   *   1. Appears for `5.2s` when a fresh notification arrives (or snooze wakes), then smoothly disappears.
   *   2. Rests quietly (`12s` -> `20s` -> `33s` -> `45s` cap), reappearing occasionally for a `3.8s` gentle
   *      reminder peek before disappearing again.
   *   3. Hover protection: hovering GhostShell or the bubble holds visibility (`+3.2s` grace) so it never
   *      vanishes under the cursor, and hovering GhostShell during quiet rest gently surfaces waiting badges.
   * @param {number} nowMs
   * @returns {boolean}
   */
  isNotificationBubbleVisible(nowMs) {
    if (this.doNotDisturb || this.hideChatBubble || this.unreadCount <= 0) return false;
    if (this.chatOpen || this.buttonTrayOpen || this.expandedMode !== null || this.isDragging) {
      return false;
    }
    if (nowMs < this.snoozeUntilMs) return false;

    if (this.ambientNeedsAnchor || nowMs < this.ambientPeekStartMs) {
      this.ambientNeedsAnchor = false;
      const start = Math.max(this.snoozeUntilMs || 0, nowMs);
      this.ambientPeekStartMs = start;
      this.ambientPeekEndMs = start + 5_200;
      this.ambientCycleIdx = 0;
    }

    while (nowMs >= this.ambientPeekEndMs) {
      const restMs = CompanionUiFsm.calculateAmbientRestMs(this.ambientCycleIdx);
      const nextStart = this.ambientPeekEndMs + restMs;
      const nextEnd = nextStart + 3_800;
      if (nowMs < nextStart) {
        if (this.isHovered) {
          this.ambientPeekStartMs = nowMs;
          this.ambientPeekEndMs = nowMs + 3_200;
          return true;
        }
        return false;
      }
      this.ambientCycleIdx += 1;
      this.ambientPeekStartMs = nextStart;
      this.ambientPeekEndMs = nextEnd;
    }

    if (this.isHovered && this.ambientPeekEndMs - nowMs < 3_200) {
      this.ambientPeekEndMs = nowMs + 3_200;
    }

    return nowMs >= this.ambientPeekStartMs && nowMs < this.ambientPeekEndMs;
  }

  /**
   * Unread count transferred onto the `Talk` chat-bubble button inside the 3-Button Tray / Expanded Header
   * whenever the tray is open and the Talk input box is not yet open.
   * @returns {number}
   */
  getTrayTalkBadgeCount() {
    if (this.doNotDisturb || this.hideChatBubble || this.unreadCount <= 0 || this.chatOpen || this.isDragging) return 0;
    if (this.buttonTrayOpen || this.expandedMode !== null) {
      return this.unreadCount;
    }
    return 0;
  }

  /**
   * Remaining snooze countdown in seconds (`0` if not snoozed).
   * @param {number} nowMs
   * @returns {number}
   */
  getRemainingSnoozeSec(nowMs) {
    if (this.unreadCount <= 0 || nowMs >= this.snoozeUntilMs) return 0;
    return Number(((this.snoozeUntilMs - nowMs) / 1000).toFixed(1));
  }

  canAcceptAutonomousMessage(nowMs = Date.now()) {
    const t = Number.isFinite(nowMs) ? nowMs : Date.now();
    return !(this.nextAutonomousAllowedAtMs > 0 && t < this.nextAutonomousAllowedAtMs);
  }

  resetIgnoredAutonomousBackoff() {
    this.ignoredAutonomousCount = 0;
    this.nextAutonomousAllowedAtMs = 0;
  }

  /**
   * Pushes an incoming unread message (non-stacking cap of `MAX_UNREAD_PER_SHELL = 2`,
   * plus drastic per-shell autonomous slowdown once 2 messages are ignored).
   * In `autoOpenChatOnUnread` (`Show Chat Message`) mode, acknowledges into the standalone
   * Companion Chat Modal (`chatOpen = false`) rather than opening the Reply Input Bar by default.
   * @param {string} [previewText]
   * @param {{ manualTrigger?: boolean, nowMs?: number, baseCadenceMs?: number, allowStackOverflow?: boolean }} [options]
   */
  pushIncomingNotification(previewText = '', options = {}) {
    if (this.doNotDisturb) return false;
    if (this.hideChatBubble && !(this.chatOpen && !this.talkCompact)) {
      this.unreadCount = 0;
      return false;
    }
    const nowMs = (options && Number.isFinite(options.nowMs)) ? options.nowMs : Date.now();
    const isManual = Boolean(options && options.manualTrigger);
    if (!isManual && !this.canAcceptAutonomousMessage(nowMs)) {
      return false;
    }

    const maxStack = (options && options.allowStackOverflow) ? 99 : CompanionUiFsm.MAX_UNREAD_PER_SHELL;
    const wasAlreadyAtCap = this.unreadCount >= maxStack;
    this.unreadCount = Math.min(maxStack, this.unreadCount + 1);
    if (previewText) {
      this.latestUnreadPreview = String(previewText).trim();
    }

    if (!isManual && !(this.chatOpen && !this.talkCompact)) {
      this.ignoredAutonomousCount += 1;
      const cd = CompanionUiFsm.computeIgnoredCooldownMs(
        this.ignoredAutonomousCount,
        options && options.baseCadenceMs ? options.baseCadenceMs : 25_000
      );
      this.nextAutonomousAllowedAtMs = nowMs + cd;
    }

    if (this.chatOpen && !this.talkCompact) {
      this.unreadCount = 0;
      this.backoffK = 0;
      this.snoozeUntilMs = 0;
      this.resetIgnoredAutonomousBackoff();
      this.ambientPeekStartMs = 0;
      this.ambientPeekEndMs = 0;
      this.ambientCycleIdx = 0;
      this.ambientNeedsAnchor = false;
    } else if (this.autoOpenChatOnUnread && !this.isDragging) {
      this.acknowledgeUnreadToMessage({ resetIgnoredBackoff: isManual });
    } else if (!wasAlreadyAtCap) {
      this.ambientNeedsAnchor = true;
      this.ambientCycleIdx = 0;
    }
    return true;
  }

  triggerUnaddressedSnooze(nowMs) {
    if (this.unreadCount > 0) {
      const durationMs = CompanionUiFsm.calculateSnoozeDurationMs(this.backoffK);
      this.snoozeUntilMs = nowMs + durationMs;
      this.backoffK += 1;
      this.ambientNeedsAnchor = true;
      this.ambientCycleIdx = 0;
      return durationMs;
    }
    return 0;
  }

  /**
   * Acknowledges unread notifications into the standalone Companion Chat Modal (`L2`)
   * WITHOUT opening the full Reply Input Bar (`L5`) by default:
   * closes any open 3-Button Tray / Expanded Tray, keeps `chatOpen = false`,
   * and clears unread count + resets exponential backoff (`k = 0`) and ignored slowdown.
   * @param {{ resetIgnoredBackoff?: boolean }} [options]
   */
  acknowledgeUnreadToMessage(options = {}) {
    this.buttonTrayOpen = false;
    this.expandedMode = null;
    this.wingSideLock = null;
    this.chatOpen = false;
    this.talkCompact = false;
    this.unreadCount = 0;
    this.backoffK = 0;
    this.snoozeUntilMs = 0;
    if (!options || options.resetIgnoredBackoff !== false) {
      this.resetIgnoredAutonomousBackoff();
    }
    this.ambientPeekStartMs = 0;
    this.ambientPeekEndMs = 0;
    this.ambientCycleIdx = 0;
    this.ambientNeedsAnchor = false;
  }

  /**
   * Opens Talk Bar from an explicit reply/compose trigger (embedded bottom-right corner Reply pill,
   * Rail `Talk` when `unreadCount === 0`, or Context Menu `Open Talk Bar`),
   * closes the 3-Button Tray / Expanded Tray so Chat is the sole active chrome,
   * and clears unread count + resets exponential backoff (`k = 0`).
   */
  openTalkBar() {
    this.buttonTrayOpen = false;
    this.expandedMode = null;
    this.wingSideLock = null;
    this.chatOpen = true;
    this.talkCompact = false;
    this.unreadCount = 0;
    this.backoffK = 0;
    this.snoozeUntilMs = 0;
    this.resetIgnoredAutonomousBackoff();
    this.ambientPeekStartMs = 0;
    this.ambientPeekEndMs = 0;
    this.ambientCycleIdx = 0;
    this.ambientNeedsAnchor = false;
  }

  /**
   * Clears all pending unread notifications and resets backoff/ambient timers
   * (used when entering Deep Sleep / Snooze so no stale badges linger).
   */
  clearUnreadNotifications() {
    this.unreadCount = 0;
    this.backoffK = 0;
    this.snoozeUntilMs = 0;
    this.resetIgnoredAutonomousBackoff();
    this.ambientPeekStartMs = 0;
    this.ambientPeekEndMs = 0;
    this.ambientCycleIdx = 0;
    this.ambientNeedsAnchor = false;
  }

  /**
   * Enables or disables Do Not Disturb on this companion FSM, clearing queued unread notifications when enabled.
   * @param {boolean} enabled
   */
  setDoNotDisturb(enabled) {
    this.doNotDisturb = Boolean(enabled);
    if (this.doNotDisturb) {
      this.clearUnreadNotifications();
    }
  }

  /**
   * Enables or disables Hide Chat Bubble on this companion FSM, clearing queued unread notifications when enabled.
   * @param {boolean} enabled
   */
  setHideChatBubble(enabled) {
    this.hideChatBubble = Boolean(enabled);
    if (this.hideChatBubble) {
      this.clearUnreadNotifications();
    }
  }

  /**
   * Resets active pointer tracking without firing `handleShellClick`
   * (used when clicking a sleeping companion wakes it into default ambient behavior).
   */
  cancelPointerSession() {
    this.isDragging = false;
    this.pointerDownPos = null;
    this.dragStartedAtMs = 0;
  }

  /**
   * Pointer down on companion body.
   * @param {number} x
   * @param {number} y
   */
  onPointerDown(x, y) {
    this.pointerDownPos = { x, y };
    this.isDragging = false;
  }

  /**
   * Pointer move while pressed on companion body.
   * Crossing `dragThresholdPx` transitions into physical grab and tucks open UI cleanly
   * (preserving `draftText` and without penalizing unread snooze).
   * @param {number} x
   * @param {number} y
   * @param {number} dragThresholdPx
   * @param {number} nowMs
   * @returns {{ enteredDrag: boolean, isDragging: boolean }}
   */
  onPointerMove(x, y, dragThresholdPx = 5.0, nowMs = Date.now()) {
    if (!this.pointerDownPos) {
      return { enteredDrag: false, isDragging: false };
    }
    if (this.isDragging) {
      return { enteredDrag: false, isDragging: true };
    }
    const dist = Math.hypot(x - this.pointerDownPos.x, y - this.pointerDownPos.y);
    if (dist >= dragThresholdPx) {
      this.isDragging = true;
      this.isHovered = false;
      this.dragStartedAtMs = nowMs;
      // Tuck all open panels during grab while preserving drafts & unread count
      this.buttonTrayOpen = false;
      this.expandedMode = null;
      this.chatOpen = false;
      this.talkCompact = false;
      this.wingSideLock = null;
      return { enteredDrag: true, isDragging: true };
    }
    return { enteredDrag: false, isDragging: false };
  }

  /**
   * Pointer release on companion body: resolves either `drag_completed` or `shell_click`.
   * @param {number} nowMs
   * @returns {'drag_completed' | 'tray_opened' | 'switched_to_tray' | 'chat_opened' | 'message_opened' | 'ui_closed'}
   */
  onPointerUp(nowMs = Date.now()) {
    const wasDrag = this.isDragging;
    this.isDragging = false;
    this.pointerDownPos = null;
    this.dragStartedAtMs = 0;
    if (wasDrag) {
      this.isHovered = false;
      return 'drag_completed';
    }
    return this.handleShellClick(nowMs);
  }

  /**
   * Exclusive Shell Click Specification (`!(chatOpen && buttonTrayOpen)` invariant, Flow 1):
   * 1. If `buttonTrayOpen` or `expandedMode` is open:
   *    closes open chrome (`closeAllUi`); if unread notification went unaddressed,
   *    triggers exponential snooze $T_k = \min(300\text{s}, 5\text{s} \cdot 2^k)$.
   * 2. Flow 1 — 1-Click Mode Switch (`chatOpen` -> `3-Button Tray`):
   *    If `chatOpen` (full Reply Input Bar OR tucked 1-line `talkCompact` draft pill) is open:
   *    closes `chatOpen` / `talkCompact` (preserving unsent `draftText` in memory; stage layer also
   *    clears any paired Speech Bubble) and immediately opens the `3-Button Tray` (`buttonTrayOpen = true`).
   * 3. If all chrome is closed (ambient idle or standalone Speech Message showing):
   *    - if `autoOpenChatOnUnread && unreadCount > 0`: opens the standalone Companion Chat Modal
   *      (`acknowledgeUnreadToMessage()`, keeping both 3-Button Tray and Reply Input Bar closed).
   *    - otherwise: opens collapsed `buttonTrayOpen = true` (coexisting in Variant B if a standalone
   *      Speech Message is currently visible).
   * @param {number} nowMs
   * @returns {'tray_opened' | 'switched_to_tray' | 'chat_opened' | 'message_opened' | 'ui_closed'}
   */
  handleShellClick(nowMs = Date.now()) {
    if (this.buttonTrayOpen || this.expandedMode !== null) {
      this.closeAllUi(nowMs, true);
      return 'ui_closed';
    }
    if (this.chatOpen) {
      this.chatOpen = false;
      this.talkCompact = false;
      this.buttonTrayOpen = true;
      this.expandedMode = null;
      this.wingSideLock = null;
      return 'switched_to_tray';
    }
    if (this.autoOpenChatOnUnread && this.unreadCount > 0) {
      this.acknowledgeUnreadToMessage();
      return 'message_opened';
    }
    this.buttonTrayOpen = true;
    this.expandedMode = null;
    this.chatOpen = false;
    this.talkCompact = false;
    return 'tray_opened';
  }

  /**
   * Handles clicks on the 3-Button Tray (`talk`, `vision`, `controls`) or Expanded Header.
   * - Clicking `talk` when unread notifications are waiting (`unreadCount > 0`) closes the 3-Button Tray
   *   and acknowledges into the standalone Companion Chat Modal (`chatOpen = false`, reply bar hidden by default).
   * - Clicking `talk` when `unreadCount === 0` opens the Reply Input Bar (`openTalkBar()`).
   * @param {'talk' | 'vision' | 'controls' | 'close'} action
   * @param {number} [nowMs]
   */
  onRailAction(action, nowMs = Date.now()) {
    if (action === 'close') {
      this.closeAllUi(nowMs, true);
      return;
    }
    if (action === 'talk') {
      if (this.chatOpen && !this.talkCompact) {
        this.closeAllUi(nowMs, false);
      } else if (this.unreadCount > 0) {
        this.acknowledgeUnreadToMessage();
      } else {
        this.openTalkBar();
      }
      return;
    }
    if (action === 'controls' || action === 'vision') {
      if (this.expandedMode === action) {
        // Clicking the active expanded mode collapses cleanly back to the 3-Button Tray
        this.expandedMode = null;
        this.buttonTrayOpen = true;
      } else {
        this.expandedMode = action;
        this.buttonTrayOpen = true;
        // Close Talk Bar so L5 & L6 never crowd simultaneously (unsent draftText stays safe!)
        this.chatOpen = false;
        this.talkCompact = false;
      }
    }
  }

  /**
   * Triggered when user clicks a locomotion command (`Walk`, `Climb`, `Center`, `Drop treat`):
   * releases Attentive Hold and collapses open Control Centre so user immediately sees motion.
   * @param {number} [nowMs]
   */
  onLocomotionTriggered(nowMs = Date.now()) {
    this.expandedMode = null;
    this.buttonTrayOpen = false;
    this.wingSideLock = null;
    if (this.chatOpen && !this.hasProtectedTalkState()) {
      this.chatOpen = false;
      this.talkCompact = false;
    }
    void nowMs;
  }

  hasProtectedTalkState() {
    return Boolean(
      String(this.draftText || '').trim().length > 0 ||
      this.micActive || this.micPending ||
      this.screenShareActive
    );
  }

  /**
   * Smart Focus-Loss (`window.blur` or clicking empty background):
   * - Auto-closes 3-Button Tray and Expanded Control Centre immediately.
   * - Auto-closes Talk Bar if empty & idle, OR tucks it into a 1-line Compact Pill
   *   if the user has an unsent message draft or active Mic / Live Screen Share.
   * @param {number} [nowMs]
   */
  onFocusLossOrOutsideClick(nowMs = Date.now()) {
    const hadTrayOrExpanded = this.buttonTrayOpen || this.expandedMode !== null;
    this.buttonTrayOpen = false;
    this.expandedMode = null;
    this.wingSideLock = null;

    if (this.chatOpen) {
      if (this.hasProtectedTalkState()) {
        this.talkCompact = true;
      } else {
        this.chatOpen = false;
        this.talkCompact = false;
      }
    } else if (hadTrayOrExpanded) {
      this.triggerUnaddressedSnooze(nowMs);
    }
  }

  /**
   * Explicit close (`Escape` or multi-companion switch).
   * @param {number} [nowMs]
   * @param {boolean} [triggerSnooze=false]
   */
  closeAllUi(nowMs = Date.now(), triggerSnooze = false) {
    const hadOpen = this.hasAnyOpenChrome();
    this.buttonTrayOpen = false;
    this.expandedMode = null;
    this.chatOpen = false;
    this.talkCompact = false;
    this.wingSideLock = null;
    if (triggerSnooze && hadOpen && this.unreadCount > 0) {
      this.triggerUnaddressedSnooze(nowMs);
    }
  }
}

/**
 * Multi-Companion Chrome Coordinator enforcing the **Single Active Companion Chrome** invariant:
 * opening chrome on Companion B cleanly closes open chrome on all other companions A != B.
 */
export class RigFsmCoordinator {
  constructor() {
    /** @type {Map<number, CompanionUiFsm>} */
    this.machines = new Map();
    this.autoOpenChatOnUnread = false;
    this.doNotDisturb = false;
    this.hideChatBubble = false;
  }

  /**
   * @param {number} companionId
   * @returns {CompanionUiFsm}
   */
  ensure(companionId) {
    let sm = this.machines.get(companionId);
    if (!sm) {
      sm = new CompanionUiFsm(companionId, {
        autoOpenChatOnUnread: this.autoOpenChatOnUnread,
        doNotDisturb: this.doNotDisturb,
        hideChatBubble: this.hideChatBubble,
      });
      this.machines.set(companionId, sm);
    }
    return sm;
  }

  remove(companionId) {
    this.machines.delete(companionId);
  }

  setAutoOpenChatOnUnread(enabled) {
    this.autoOpenChatOnUnread = Boolean(enabled);
    for (const sm of this.machines.values()) {
      sm.autoOpenChatOnUnread = this.autoOpenChatOnUnread;
    }
  }

  setDoNotDisturb(enabled) {
    this.doNotDisturb = Boolean(enabled);
    for (const sm of this.machines.values()) {
      sm.setDoNotDisturb(this.doNotDisturb);
    }
  }

  setHideChatBubble(enabled) {
    this.hideChatBubble = Boolean(enabled);
    for (const sm of this.machines.values()) {
      sm.setHideChatBubble(this.hideChatBubble);
    }
  }

  /**
   * Closes chrome on every companion except `activeCompanionId`.
   * @param {number} activeCompanionId
   * @param {number} [nowMs]
   */
  enforceSingleActiveCompanion(activeCompanionId, nowMs = Date.now()) {
    for (const [id, sm] of this.machines.entries()) {
      if (id !== activeCompanionId && sm.hasAnyOpenChrome()) {
        sm.closeAllUi(nowMs, false);
      }
    }
  }

  blurAll(nowMs = Date.now()) {
    for (const sm of this.machines.values()) {
      sm.onFocusLossOrOutsideClick(nowMs);
    }
  }

  escapeAll(nowMs = Date.now()) {
    for (const sm of this.machines.values()) {
      sm.closeAllUi(nowMs, true);
    }
  }
}
