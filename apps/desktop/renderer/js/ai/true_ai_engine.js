/**
 * True AI Mode Engine (OODA Vision & Companion Swarm Engine)
 * Robust, performant background loop that observes the screen, detects user context,
 * autonomously selects companion actions/dialogue, coordinates multi-companion swarms,
 * suppresses peripheral clock/cursor jitter, and enforces strict financial budget circuit breakers.
 */

const SwarmPlay = typeof CompanionPlay !== 'undefined' ? CompanionPlay : require('../companion_play');

class TrueAiEngine {
  constructor(overlayApp, options = {}) {
    this.overlayApp = overlayApp;
    this.generation = 0;
    this.isRunning = false;
    this.cadenceSeconds = Math.max(5, Math.min(60, Number(options.cadenceSeconds) || 10));
    this.isAdaptiveCadence = options.isAdaptiveCadence !== undefined ? Boolean(options.isAdaptiveCadence) : true;
    this.loopTimer = null;
    this.hourlyResetTimer = null;

    // Budget gates & safeguards to prevent API runaway
    this.maxRequestsPerHour = options.maxRequestsPerHour || 20;
    this.requestsThisHour = 0;
    this.maxTokensPerDay = options.maxTokensPerDay || 200000;
    this.tokensUsedToday = 0;
    this.estimatedCostUsd = 0.0;
    this.consecutiveErrors = 0;
    this.maxConsecutiveErrors = 3;

    // Latency and telemetry tracking
    this.latencyMs = 0;
    this.lastCycleTimestamp = 0;
    this.cycleCount = 0;

    // Idle Dormancy Gate: pause observations if AFK > 3 minutes (180,000 ms)
    this.dormancyTimeoutMs = options.dormancyTimeoutMs || 180000;
    this.lastUserInteractionTime = Date.now();

    // Multi-Region Perceptual Frame Diffing State
    this.lastFrameDigest = null;
    this.lastDecision = null;
    this.lastCaptureTime = 0;
    this.status = 'Idle';
    this.isCycleBusy = false;

    // Saliency & Activity Classification State
    this.lastSaliency = 0.0;
    this.lastChangeType = 'none';
    this.currentActivity = 'coding';
    this.activityConfidence = 0.85;

    // Swarm Coordination
    this.swarmCoordinationEnabled = options.swarmCoordinationEnabled !== undefined ? Boolean(options.swarmCoordinationEnabled) : true;
    this.swarmTimers = [];

    this._setupHourlyReset();
    this._bindActivityListeners();
  }

  _clearSwarmTimers() {
    if (this.swarmTimers && this.swarmTimers.length > 0) {
      this.swarmTimers.forEach(t => clearTimeout(t));
      this.swarmTimers = [];
    }
  }

  _setupHourlyReset() {
    if (typeof setInterval !== 'undefined') {
      this.hourlyResetTimer = setInterval(() => {
        this.requestsThisHour = 0;
      }, 3600000); // 1 hour
      if (this.hourlyResetTimer && typeof this.hourlyResetTimer.unref === 'function') {
        this.hourlyResetTimer.unref();
      }
    }
  }

  _bindActivityListeners() {
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      const markActive = () => this.recordUserActivity();
      window.addEventListener('mousemove', markActive, { passive: true });
      window.addEventListener('keydown', markActive, { passive: true });
      window.addEventListener('mousedown', markActive, { passive: true });
    }
  }

  recordUserActivity() {
    this.lastUserInteractionTime = Date.now();
  }

  isUserDormant() {
    return (Date.now() - this.lastUserInteractionTime) > this.dormancyTimeoutMs;
  }

  isUserNearIdle() {
    return (Date.now() - this.lastUserInteractionTime) > 60000; // 1 minute without input
  }

  setAdaptiveMode(enabled) {
    this.isAdaptiveCadence = Boolean(enabled);
    if (this.isRunning) {
      this._armLoopTimer();
    }
  }

  getEffectiveCadence() {
    let baseSec = this.cadenceSeconds;
    if (this.isAdaptiveCadence) {
      // If user is resting/near-idle (no input for 60s), relax cadence
      if (this.isUserNearIdle()) {
        baseSec = Math.max(this.cadenceSeconds, 25);
      } else {
        // Dynamic cadence modulation based on activity taxonomy
        switch (this.currentActivity) {
          case 'coding':
            baseSec = Math.max(5, Math.min(15, this.cadenceSeconds));
            break;
          case 'browsing':
            baseSec = Math.max(10, Math.min(22, Math.round(this.cadenceSeconds * 1.4)));
            break;
          case 'reading':
            baseSec = Math.max(15, Math.min(30, Math.round(this.cadenceSeconds * 2.2)));
            break;
          case 'gaming':
            baseSec = Math.max(20, Math.min(45, Math.round(this.cadenceSeconds * 3.0)));
            break;
          case 'media':
            baseSec = Math.max(15, Math.min(35, Math.round(this.cadenceSeconds * 2.5)));
            break;
          case 'communication':
            baseSec = Math.max(8, Math.min(18, Math.round(this.cadenceSeconds * 1.2)));
            break;
          case 'idle':
          default:
            baseSec = Math.max(15, Math.min(35, Math.round(this.cadenceSeconds * 2.5)));
            break;
        }
      }
    }

    // Drastic per-shell slowdown when user has ignored >= 2 messages on the active shell
    const activeComp = this.overlayApp && this.overlayApp.companionManager
      ? this.overlayApp.companionManager.getActiveCompanion()
      : null;
    const ignoredCount = activeComp ? Math.max(0, Number(activeComp.ignoredAutonomousCount) || 0) : 0;
    if (ignoredCount >= 4) {
      return Math.max(1800, Math.round(baseSec * 72));
    }
    if (ignoredCount === 3) {
      return Math.max(900, Math.round(baseSec * 36));
    }
    if (ignoredCount === 2) {
      return Math.max(300, Math.round(baseSec * 12));
    }
    return baseSec;
  }

  _armLoopTimer() {
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    if (!this.isRunning) return;
    const intervalMs = Math.max(5000, this.getEffectiveCadence() * 1000);
    this.loopTimer = setInterval(() => {
      this.executeOodaCycle();
    }, intervalMs);
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.status = 'Running';
    this.consecutiveErrors = 0;

    // Trigger initial observation immediately, then follow adaptive interval
    this.executeOodaCycle();
    this._armLoopTimer();
  }

  stop(newStatus = 'Stopped') {
    this.generation++;
    this.isRunning = false;
    this.overlayApp?.stopLiveShare?.();
    this.status = newStatus;
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    this._clearSwarmTimers();
    if (this.overlayApp && this.overlayApp.actionDock && typeof this.overlayApp.actionDock.setTrueAiTelemetry === 'function') {
      this.overlayApp.actionDock.setTrueAiTelemetry(this.getTelemetry());
    }
  }

  toggle() {
    if (this.isRunning) {
      this.stop();
    } else {
      this.start();
    }
    return this.isRunning;
  }

  setCadence(seconds) {
    this.cadenceSeconds = Math.max(5, Math.min(60, Number(seconds) || 10));
    if (this.isRunning) {
      this._armLoopTimer();
    }
  }

  /**
   * Fast, multi-region perceptual digest of frame data.
   * Partitions the frame payload into sectors (Center Focal, Top, Bottom-Left, and Tray/Clock zone)
   * to distinguish active window edits from peripheral system tray/clock blinks.
   */
  _computeFrameDigest(base64Data) {
    if (!base64Data || typeof base64Data !== 'string') {
      return { hash: 0, length: 0, focalHash: 0, topHash: 0, bottomLeftHash: 0, trayClockHash: 0 };
    }
    const cleanStr = base64Data.replace(/^data:image\/\w+;base64,/, '');
    const len = cleanStr.length;
    if (len === 0) {
      return { hash: 0, length: 0, focalHash: 0, topHash: 0, bottomLeftHash: 0, trayClockHash: 0 };
    }

    // Helper: compute 32-bit hash on a slice with specified sample stride
    const hashSlice = (startIdx, endIdx, stride) => {
      let h = (endIdx - startIdx);
      for (let i = startIdx; i < endIdx; i += stride) {
        h = ((h << 5) - h) + cleanStr.charCodeAt(i);
        h |= 0;
      }
      return h;
    };

    // 1. Global hash (32-sample stride across whole frame)
    const globalStep = Math.max(1, Math.floor(len / 32));
    const globalHash = hashSlice(0, len, globalStep);

    // 2. Focal sector (Center 25% to 75% of payload - main window content)
    const focalStart = Math.floor(len * 0.25);
    const focalEnd = Math.floor(len * 0.75);
    const focalStep = Math.max(1, Math.floor((focalEnd - focalStart) / 48));
    const focalHash = hashSlice(focalStart, focalEnd, focalStep);

    // Focal sub-quadrants for localized cursor jitter discrimination
    const focalSpan = focalEnd - focalStart;
    const qSize = Math.floor(focalSpan / 4);
    const qStep = Math.max(1, Math.floor(qSize / 32));
    const focalQ1 = hashSlice(focalStart, focalStart + qSize, qStep);
    const focalQ2 = hashSlice(focalStart + qSize, focalStart + 2 * qSize, qStep);
    const focalQ3 = hashSlice(focalStart + 2 * qSize, focalStart + 3 * qSize, qStep);
    const focalQ4 = hashSlice(focalStart + 3 * qSize, focalEnd, qStep);

    // 3. Top sector (0% to 20% - titlebars, browser tabs, menus)
    const topEnd = Math.floor(len * 0.20);
    const topStep = Math.max(1, Math.floor(topEnd / 12));
    const topHash = hashSlice(0, topEnd, topStep);

    // 4. Bottom-Left sector (75% to 90% - taskbar app icons / start menu)
    const blStart = Math.floor(len * 0.75);
    const blEnd = Math.floor(len * 0.90);
    const blStep = Math.max(1, Math.floor((blEnd - blStart) / 12));
    const bottomLeftHash = hashSlice(blStart, blEnd, blStep);

    // 5. Tray/Clock sector (Bottom-Right 90% to 100% - Windows clock, notification icons)
    const trayStart = Math.floor(len * 0.90);
    const trayStep = Math.max(1, Math.floor((len - trayStart) / 12));
    const trayClockHash = hashSlice(trayStart, len, trayStep);

    return {
      hash: globalHash,
      length: len,
      focalHash,
      focalQ1,
      focalQ2,
      focalQ3,
      focalQ4,
      topHash,
      bottomLeftHash,
      trayClockHash
    };
  }

  /**
   * Evaluates frame saliency and detects transient peripheral jitter (e.g. clock ticks, cursor blinks).
   * Suppresses redundant LLM vision calls when the focal workspace has not changed.
   */
  _analyzeFrameSaliency(newDigest, oldDigest) {
    if (!oldDigest) {
      return { isStatic: false, saliencyScore: 1.0, changeType: 'initial' };
    }

    const lenDelta = Math.abs(newDigest.length - oldDigest.length) / Math.max(1, oldDigest.length);
    const focalMatch = newDigest.focalHash === oldDigest.focalHash;
    const topMatch = newDigest.topHash === oldDigest.topHash;
    const blMatch = newDigest.bottomLeftHash === oldDigest.bottomLeftHash;
    const trayMatch = newDigest.trayClockHash === oldDigest.trayClockHash;
    const globalMatch = newDigest.hash === oldDigest.hash;

    const focalMismatches = (newDigest.focalQ1 !== undefined && oldDigest.focalQ1 !== undefined)
      ? [
          newDigest.focalQ1 === oldDigest.focalQ1,
          newDigest.focalQ2 === oldDigest.focalQ2,
          newDigest.focalQ3 === oldDigest.focalQ3,
          newDigest.focalQ4 === oldDigest.focalQ4
        ].filter(m => !m).length
      : (focalMatch ? 0 : 2);

    // Case 1: Identical frame (0% change across all sectors)
    if (globalMatch && (focalMatch || focalMismatches === 0) && topMatch && blMatch && trayMatch && focalMismatches === 0 && lenDelta < 0.015) {
      return { isStatic: true, saliencyScore: 0.0, changeType: 'none' };
    }

    // Case 2a: Peripheral Jitter Suppression (Clock ticking in tray, subtle status bar update)
    // If the focal area, top bar, and bottom-left are identical and lenDelta < 2.5%,
    // but the tray/clock sector changed, it is transient clock/tray noise!
    if (focalMatch && topMatch && blMatch && !trayMatch && lenDelta < 0.025) {
      return { isStatic: true, saliencyScore: 0.03, changeType: 'peripheral_jitter' };
    }

    // Case 2b: Blinking Cursor Jitter Suppression (1px text cursor in editor/terminal on static screen)
    // If window layout is identical (top bar, bottom-left, tray match), lenDelta is tiny (< 0.8%),
    // and at most a single focal sub-quadrant fluctuated, suppress as localized cursor blink!
    if (focalMismatches <= 1 && topMatch && blMatch && trayMatch && lenDelta < 0.008) {
      return { isStatic: true, saliencyScore: 0.04, changeType: 'cursor_jitter' };
    }

    // Case 2c: Combined Clock & Cursor Jitter (Both clock and single-cursor changed on otherwise static screen)
    if (focalMismatches <= 1 && topMatch && blMatch && !trayMatch && lenDelta < 0.010) {
      return { isStatic: true, saliencyScore: 0.05, changeType: 'cursor_jitter' };
    }

    // Case 3: Focal Area Change (User typing, scrolling, active editing)
    if (!focalMatch || focalMismatches >= 2) {
      const saliency = Math.min(1.0, 0.35 + (lenDelta * 6.0));
      return { isStatic: false, saliencyScore: Number(saliency.toFixed(2)), changeType: 'focal' };
    }

    // Case 4: Top or Taskbar navigation (Tab switch or window minimizing)
    if (!topMatch || !blMatch) {
      const saliency = Math.min(1.0, 0.25 + (lenDelta * 4.0));
      return { isStatic: false, saliencyScore: Number(saliency.toFixed(2)), changeType: 'navigation' };
    }

    // Fallback comparison
    const isStatic = globalMatch && lenDelta < 0.02;
    return {
      isStatic,
      saliencyScore: isStatic ? 0.0 : 0.20,
      changeType: isStatic ? 'none' : 'minor'
    };
  }

  _isFrameStatic(newDigest) {
    const analysis = this._analyzeFrameSaliency(newDigest, this.lastFrameDigest);
    this.lastSaliency = analysis.saliencyScore;
    this.lastChangeType = analysis.changeType;
    return analysis.isStatic;
  }

  /**
   * Standardizes activity into core taxonomy:
   * 'coding' | 'browsing' | 'reading' | 'gaming' | 'media' | 'communication' | 'idle'
   */
  _normalizeActivity(rawActivity = '') {
    const text = String(rawActivity).toLowerCase();
    if (/\b(browse|browser|browsing|web|search|tab|tabs|chrome|firefox|edge|safari|surf)\b/.test(text) && !/\b(vscode|editor|debug)\b/.test(text)) {
      return { activityClass: 'browsing', label: 'Web Research & Browsing', confidence: 0.88 };
    }
    if (/\b(code|coding|develop|development|terminal|git|python|javascript|editor|debug|compile|rust|java|html|css|ide|vscode)\b/.test(text)) {
      return { activityClass: 'coding', label: 'Coding & Development', confidence: 0.92 };
    }
    if (/\b(read|reading|doc|docs|pdf|book|manual|spec|specs|tutorial|study)\b/.test(text)) {
      return { activityClass: 'reading', label: 'Reading & Documentation', confidence: 0.86 };
    }
    if (/\b(game|gaming|gameplay|steam|epic|rpg|arcade|play|quest)\b/.test(text)) {
      return { activityClass: 'gaming', label: 'Gaming & Interactive', confidence: 0.94 };
    }
    if (/\b(video|youtube|netflix|movie|stream|music|spotify|audio|player)\b/.test(text)) {
      return { activityClass: 'media', label: 'Media Playback', confidence: 0.90 };
    }
    if (/\b(chat|slack|discord|teams|mail|message|zoom|meet|email)\b/.test(text)) {
      return { activityClass: 'communication', label: 'Team Communication', confidence: 0.89 };
    }
    if (/\b(idle|dormant|afk|sleep|lock|screen saver|wallpaper|calm)\b/.test(text)) {
      return { activityClass: 'idle', label: 'Desktop Resting', confidence: 0.85 };
    }
    return { activityClass: 'coding', label: 'Active Workspace Session', confidence: 0.80 };
  }

  /**
   * Generates persona-infused proactive suggestions and reactions for offline fallback.
   */
  _generateLocalDecision(shellId = 'luffy_shimeji', context = {}) {
    const hour = new Date().getHours();
    const isNight = hour >= 22 || hour < 6;
    const isMorning = hour >= 6 && hour < 12;

    const normalizedShell = String(shellId).toLowerCase();

    // Context-aware activity deduction
    let targetActivity = (context && context.currentActivity) ? context.currentActivity : null;
    if (!targetActivity || targetActivity === 'idle') {
      if (context && context.isZenMode) {
        targetActivity = 'reading';
      } else if (context && context.saliencyScore !== undefined && context.saliencyScore < 0.15 && this.isUserNearIdle()) {
        targetActivity = 'idle';
      } else {
        targetActivity = targetActivity || 'coding';
      }
    }

    // Persona-specific templates
    if (normalizedShell.includes('luffy_gear5') || normalizedShell.includes('gear5_luffy')) {
      const explicitAct = context && context.currentActivity;
      const useIdle = (!explicitAct && isNight) || targetActivity === 'idle';
      const actionChoice = useIdle
        ? 'pirate_banquet_toast'
        : (targetActivity === 'reading'
          ? 'straw_hat_tip'
          : (targetActivity === 'browsing'
            ? 'drums_of_liberation'
            : (targetActivity === 'gaming'
              ? 'bajrang_dawn_punch'
              : 'conquerors_haki')));
      const dialogue = useIdle
        ? "AHYAHYAHYA!! Late-night Pirate Banquet Toast—laughing under the moon in Gear 5! 🍺🍖☀️"
        : (targetActivity === 'reading'
          ? "Tipping my straw hat on my back while you read—Sun God Nika loves a great adventure story! 👒☁️📖"
          : (targetActivity === 'browsing'
            ? "Doom-dut-da-da! Bouncing across your browser tabs to the Drums of Liberation! 🥁☁️⚡"
            : (targetActivity === 'gaming'
              ? "BAJRANG DAWN PUNCH!! Giant Haki fist at 24fps—knock that boss into orbit! 👊⚡☀️"
              : "AHYAHYAHYA!! Conqueror's Haki & pure rubbery freedom—this codebase is at its PEAK! ☀️☁️⚡")));
      const tip = targetActivity === 'reading'
        ? "Relax your jaw and shoulders—even Joyboy takes a breather between chapters!"
        : "Keep modules fearless, borderless, and well-tested—pure liberation in code!";
      return {
        activity_detected: targetActivity === 'gaming' ? "Sun God Nika Peak Battle" : "Gear 5 Drums of Liberation Workspace",
        activity_class: targetActivity,
        confidence: 0.96,
        companion_action: actionChoice,
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["star_eyes", "cheer", "jump"]
      };
    }

    if (normalizedShell.includes('rei_ayanami') || normalizedShell === 'rei' || normalizedShell === 'rei_shimeji') {
      const explicitAct = context && context.currentActivity;
      const useIdle = (!explicitAct && isNight) || targetActivity === 'idle';
      const actionChoice = useIdle
        ? 'rei_warm_smile'
        : (targetActivity === 'reading'
          ? 'gendos_glasses_memory'
          : (targetActivity === 'browsing'
            ? 'eva_entry_plug_boarding'
            : (targetActivity === 'gaming'
              ? 'eva_unit00_launch'
              : 'lcl_synchro_calibration')));
      const dialogue = useIdle
        ? "...Just smile? Like this... I'm glad I can watch over your quiet workspace tonight. 🌸💠🌙"
        : (targetActivity === 'reading'
          ? "Holding these glasses gently... every specification you read strengthens our synchro rate. 👓💠📖"
          : (targetActivity === 'browsing'
            ? "Boarding Evangelion Unit-00's Entry Plug... LCL ionization clear across all tabs. 🤖💠✨"
            : (targetActivity === 'gaming'
              ? "EVANGELION UNIT-00, LAUNCH!! A.T. Field at maximum—I will protect your run! 🤖🔶⚡"
              : "A10 neural clips calibrated at 24fps... LCL harmonics synchronized with your code. 💠🧬✨")));
      const tip = targetActivity === 'reading'
        ? "Breathe calmly like still LCL—clarity comes when noise is filtered out."
        : "Keep interfaces clean and deterministic—an A.T. Field against regressions.";
      return {
        activity_detected: targetActivity === 'gaming' ? "NERV Unit-00 Sortie" : "Central Dogma Synchro Session",
        activity_class: targetActivity,
        confidence: 0.96,
        companion_action: actionChoice,
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["star_eyes", "sit", "cheer"]
      };
    }

    if (normalizedShell.includes('luffy_24fps')) {
      const explicitAct = context && context.currentActivity;
      const useIdle = (!explicitAct && isNight) || targetActivity === 'idle';
      const actionChoice = useIdle
        ? 'pirate_banquet_toast'
        : (targetActivity === 'reading'
          ? 'straw_hat_tip'
          : (targetActivity === 'browsing'
            ? 'gomu_gomu_pistol'
            : (targetActivity === 'gaming'
              ? 'gomu_gomu_gatling'
              : 'conquerors_haki')));
      const dialogue = useIdle
        ? "KANPAI!! Midnight Pirate Banquet Toast—Sanji brought out giant bone-in meat! 🍖🍺👒"
        : (targetActivity === 'reading'
          ? "Holding down my straw hat while you chart the Log Pose—smart thinking, navigator! 👒📖✨"
          : (targetActivity === 'browsing'
            ? "Gomu Gomu no Pistol!! Stretching straight to the best tab on the Grand Line! 👊👒⛵"
            : (targetActivity === 'gaming'
              ? "GOMU GOMU NO JET GATLING!! 24fps barrage—nobody can keep up with us!! 👊🔥⚡"
              : "Conqueror's Haki unleashed at 24fps! Ready to awaken Gear 5 whenever you say the word! 👒⚡☀️")));
      const tip = targetActivity === 'reading'
        ? "Bookmark key Grand Line waypoints so your crew never loses the route."
        : "Ship clean atomic milestones—then celebrate like a true Straw Hat banquet!";
      return {
        activity_detected: targetActivity === 'reading' ? "Grand Line Logbook Study" : "Straw Hat 24fps Captain Focus",
        activity_class: targetActivity,
        confidence: 0.95,
        companion_action: actionChoice,
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["star_eyes", "jump", "cheer"]
      };
    }

    if (normalizedShell.includes('luffy')) {
      const dialogue = targetActivity === 'reading'
        ? "Woah, lots of words! You're reading so fast, Captain! 📖✨"
        : (targetActivity === 'browsing'
          ? "Sailing the open web! Let's find what we're searching for! ⛵"
          : (targetActivity === 'gaming'
            ? "SUGOI! That looks like so much fun! Go for the high score! 🎮✨"
            : (isNight
              ? "Midnight coding adventure! Don't forget to eat some meat and stay fueled! 🍖"
              : "Gomu Gomu no Productivity! Let's conquer this workspace, Captain! 🚀")));
      const tip = targetActivity === 'reading'
        ? "Bookmark key documentation sections for fast reference."
        : (targetActivity === 'browsing'
          ? "Use Ctrl+F to jump directly to keywords on long pages."
          : (targetActivity === 'gaming'
            ? "Stay hydrated and stretch your hands between game rounds."
            : "Hydrate and commit your latest clean code chunk."));
      return {
        activity_detected: targetActivity === 'reading' ? "Reading & Research" : (targetActivity === 'browsing' ? "Web Navigation" : "Active Development Workspace"),
        activity_class: targetActivity,
        confidence: 0.90,
        companion_action: targetActivity === 'reading' ? "sit" : "cheer",
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["star_eyes", "jump", "walk"]
      };
    }

    if (normalizedShell.includes('ignis')) {
      const dialogue = targetActivity === 'reading'
        ? "Glowing softly so you can read in peace! Those pages are heating up! 🔥📖"
        : (targetActivity === 'browsing'
          ? "Blazing across the web! Let's spark some bright ideas! 🔥✨"
          : (targetActivity === 'gaming'
            ? "SOLAR FLARE! Turn up the heat and go for the win! 🔥🎮"
            : (isNight
              ? "Keeping your hearth warm through the late-night coding session! 🔥🍖"
              : "Fired up and ready! Let's forge some blazing-fast code today! 🔥🚀")));
      const tip = targetActivity === 'reading'
        ? "Keep key notes close while your focus is burning bright."
        : "Commit your latest milestone while your momentum is red-hot.";
      return {
        activity_detected: targetActivity === 'reading' ? "Reading & Research" : (targetActivity === 'browsing' ? "Web Navigation" : "Active Development Workspace"),
        activity_class: targetActivity,
        confidence: 0.90,
        companion_action: targetActivity === 'reading' ? "sit" : "cheer",
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["star_eyes", "jump", "walk"]
      };
    }

    if (normalizedShell.includes('draco') || normalizedShell.includes('malfoy')) {
      const is24FpsDraco = normalizedShell.includes('24fps') || normalizedShell.includes('24f');
      const cm = this.overlayApp && this.overlayApp.companionManager ? this.overlayApp.companionManager : null;
      const duoActive = Boolean(cm && typeof cm.hasDracoAndHarry === 'function' && cm.hasDracoAndHarry());
      const duoStage = duoActive && typeof cm.dracoHarryStageIndex === 'number' ? cm.dracoHarryStageIndex : 0;
      let dialogue;
      if (duoActive) {
        const romanticStage = duoStage >= 4;
        dialogue = targetActivity === 'reading'
          ? (romanticStage
            ? "Sharing my enchanted spellbook notes with Harry while you read... don't tell anyone how sweet he is! 🐍📖💕"
            : "Studying advanced Charms right next to Potter—try to keep up with my 24fps wandwork, Scarhead! 🐍📖✨")
          : (targetActivity === 'browsing'
            ? (romanticStage
              ? "Sipping Earl Grey tea while Harry watches the tabs with me~ Everything feels warmer together! ☕💚⚡"
              : "Lumos Maxima! Lighting up these tabs before Potter's Marauder's Map takes all the credit! 🪄✨")
            : (targetActivity === 'gaming'
              ? "Protego Maxima & Incendio! Harry and I have your flanks covered—nobody breaks through our duo shield! 🛡️🔥💚"
              : (romanticStage
                ? "Casting a shimmering Protego ward around your code while Harry cheers us on~ Best duo at Hogwarts! 🐍💖⚡"
                : "Immaculate architecture! Even Potter had to stop flying his Firebolt to admire how clean your code is! 🐍💎⚡")));
      } else {
        dialogue = targetActivity === 'reading'
          ? (is24FpsDraco
            ? "Inscribing glowing runes into my floating spellbook—Slytherin scholarship in silky 24fps! 🐍📖✨"
            : "Hmph. At least you're studying proper magical theory instead of wasting time like Potter. 🐍📖")
          : (targetActivity === 'browsing'
            ? (is24FpsDraco
              ? "Lumos Maxima! Illuminating the muggle network with pure Slytherin starlight! 🪄✨💚"
              : "Browsing the muggle network? Make sure your standards remain worthy of Slytherin House. 🐍✨")
            : (targetActivity === 'gaming'
              ? (is24FpsDraco
                ? "Protego & Rictusempra! 24-frame Dueling Club precision—outmaneuver them effortlessly! 🛡️⚡🐍"
                : "Serpensortia! Outmaneuver them with pure Slytherin cunning! 🐍💚")
              : "Impressive architecture... My father will hear about how clean this codebase is. 🐍💎"));
      }
      const tip = targetActivity === 'reading'
        ? "Keep your notes organized with Slytherin precision."
        : "Refactor messy logic before it embarrasses your house.";
      const actionChoice = is24FpsDraco
        ? (targetActivity === 'reading' ? "spellbook_study" : (targetActivity === 'browsing' ? "slytherin_tea_sip" : "protego_shield"))
        : (targetActivity === 'reading' ? "sit" : "cheer");
      return {
        activity_detected: targetActivity === 'reading' ? "Reading & Research" : (targetActivity === 'browsing' ? "Web Navigation" : "Active Development Workspace"),
        activity_class: targetActivity,
        confidence: 0.93,
        companion_action: actionChoice,
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["star_eyes", "jump", "walk"]
      };
    }

    if (normalizedShell.includes('harry') || normalizedShell.includes('potter')) {
      const cm = this.overlayApp && this.overlayApp.companionManager ? this.overlayApp.companionManager : null;
      const duoActive = Boolean(cm && typeof cm.hasDracoAndHarry === 'function' && cm.hasDracoAndHarry());
      const duoStage = duoActive && typeof cm.dracoHarryStageIndex === 'number' ? cm.dracoHarryStageIndex : 0;
      const dialogue = duoActive
        ? (targetActivity === 'reading'
          ? (duoStage >= 4
            ? "Reading shoulder-to-shoulder with Draco—her floating spellbook runes are actually brilliant! ⚡📖💕"
            : "Checking the Marauder's Map... Draco's footsteps are right beside mine while we study! 📜⚡💚")
          : (targetActivity === 'browsing'
            ? "Flying wingman beside Draco's Nimbus 2001 as we zip through these browser tabs! 🧹⚡💚"
            : (targetActivity === 'gaming'
              ? "Expelliarmus! Backing up Draco's Protego shield—Gryffindor and Slytherin unstoppable together! ⚡🛡️🐍"
              : (duoStage >= 4
                ? "Saved warm treacle tart for Draco while we guard your workspace together! ⚡🥧💖"
                : "Holly wand ready—Draco and I are warding every bug right out of your codebase! ⚡🪄💚"))))
        : (targetActivity === 'reading'
          ? "Checking the Marauder's Map and Hermione's notes... I solemnly swear we're learning fast! ⚡📖"
          : (targetActivity === 'browsing'
            ? "Eyes on the Golden Snitch! Navigating through these tabs at Firebolt speed! ⚡🧹"
            : (targetActivity === 'gaming'
              ? "Expelliarmus! Hold your ground and aim for the winning play! ⚡🪄"
              : "Holly wand at the ready—let's debug those dark arts out of your code! ⚡🦁")));
      const tip = targetActivity === 'reading'
        ? "Bookmark key documentation like a spell in the Half-Blood Prince's textbook."
        : "Run your test suite to ward off regressions like a Patronus.";
      return {
        activity_detected: targetActivity === 'reading' ? "Reading & Research" : (targetActivity === 'browsing' ? "Web Navigation" : "Active Development Workspace"),
        activity_class: targetActivity,
        confidence: 0.92,
        companion_action: targetActivity === 'reading' ? "sit" : "cheer",
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["star_eyes", "jump", "walk"]
      };
    }

    if (normalizedShell.includes('kaori')) {
      const dialogue = targetActivity === 'reading'
        ? "Still waters carry deep focus... Take your time absorbing every detail. 🐟📖"
        : (targetActivity === 'browsing'
          ? "Swimming smoothly through the stream of tabs—keep your flow effortless. 🐟✨"
          : (targetActivity === 'gaming'
            ? "Koi Blaze ignited! Let the embers guide your reflexes! 🔥🐟"
            : "Embers steady, mind clear—your architecture flows like a golden koi! 🔥💜"));
      const tip = targetActivity === 'reading'
        ? "Pause for a calm breath so complex ideas settle clearly."
        : "Keep functions modular and sleek—let data flow without friction.";
      return {
        activity_detected: targetActivity === 'reading' ? "Reading & Research" : (targetActivity === 'browsing' ? "Web Navigation" : "Active Development Workspace"),
        activity_class: targetActivity,
        confidence: 0.92,
        companion_action: targetActivity === 'reading' ? "sit" : "cheer",
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["star_eyes", "jump", "walk"]
      };
    }

    if (normalizedShell.includes('korra')) {
      const dialogue = targetActivity === 'reading'
        ? "Meditating with Tenzin's scrolls? Balance comes from mastering both focus and patience! 🌊✨"
        : (targetActivity === 'browsing'
          ? "Gliding across tabs like a Southern Water Tribe wave surfer! 🌊💨"
          : (targetActivity === 'gaming'
            ? "Pro-bending arena reflexes! Hit 'em with Water, Earth, Fire, and Air! 🔥🪨🌊💨"
            : "I'm the Avatar, and we're bending this codebase into pure harmony! 🌊🔥🪨💨"));
      const tip = targetActivity === 'reading'
        ? "Breathe like an Airbender—relax your shoulders while reading long docs."
        : "Channel all four elements: modular logic, clean state, smooth flow, and solid error handling.";
      return {
        activity_detected: targetActivity === 'reading' ? "Spirit World Study" : (targetActivity === 'browsing' ? "Water-Wave Navigation" : "Avatar Pro-Bending Focus"),
        activity_class: targetActivity,
        confidence: 0.94,
        companion_action: targetActivity === 'reading' ? "sit" : "cheer",
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["star_eyes", "jump", "cheer"]
      };
    }

    if (normalizedShell.includes('knight')) {
      const dialogue = targetActivity === 'reading'
        ? "Kindled a cozy hearth bonfire while you study the royal scrolls—every tome sharpens the mind! 🔥🛡️📖"
        : (targetActivity === 'browsing'
          ? "Royal salute! Scouting ahead across your open tabs with golden visor vigilance! 🛡️👑✨"
          : (targetActivity === 'gaming'
            ? "En garde! Gleaming golden halberd thrusting at crisp 24fps battle precision! ⚔️💠🛡️"
            : "Aegis Shield raised! Neither bugs nor lag shall breach this sovereign codebase! 🛡️⚔️✨"));
      const tip = targetActivity === 'reading'
        ? "Rest your eyes briefly by the hearth—steady pacing wins long campaigns."
        : "Fortify every boundary with clean types and regression guards like tempered steel.";
      const actionChoice = targetActivity === 'reading'
        ? "campfire_rest"
        : (targetActivity === 'browsing'
          ? "royal_salute"
          : (targetActivity === 'gaming' ? "halberd_thrust" : "shield_guard"));
      return {
        activity_detected: targetActivity === 'reading' ? "Royal Archives Study" : (targetActivity === 'browsing' ? "Vanguard Reconnaissance" : "Sovereign Sentinel Guard"),
        activity_class: targetActivity,
        confidence: 0.94,
        companion_action: actionChoice,
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["star_eyes", "cheer", "jump"]
      };
    }

    if (normalizedShell.includes('zoro')) {
      const dialogue = targetActivity === 'reading'
        ? "Studying the manual... Patience is also part of training. 🧭"
        : (targetActivity === 'browsing'
          ? "Navigating the web. Don't lose your heading in open tabs. ⚔️"
          : (targetActivity === 'gaming'
            ? "Good battle reflexes. Keep your focus sharp. ⚔️"
            : "Keep your syntax sharp as a blade. Don't lose your way in the logic. ⚔️"));
      const tip = targetActivity === 'reading'
        ? "Dim screen brightness slightly to reduce eye strain."
        : "Sharpen your focus: toggle Full Screen (F11) to eliminate clutter.";
      return {
        activity_detected: "High Focus Session",
        activity_class: targetActivity,
        confidence: 0.92,
        companion_action: "sit",
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["sit", "snooze", "climb"]
      };
    }

    if (normalizedShell.includes('nami')) {
      const dialogue = targetActivity === 'coding'
        ? "High-efficiency coding! Time is money, let's keep the velocity high! 🍊"
        : (targetActivity === 'reading'
          ? "Reviewing documentation charts! Smart planning saves Berry! 📜"
          : "Navigation charts look clear! Navigating through tasks smoothly! 🍊");
      return {
        activity_detected: "Workspace Navigation",
        activity_class: targetActivity,
        confidence: 0.88,
        companion_action: "walk",
        direction: "right",
        speech: dialogue,
        proactive_tip: "Organize open tabs into groups to conserve memory and mental clarity.",
        swarm_reactions: ["walk", "star_eyes", "sit"]
      };
    }

    if (normalizedShell.includes('chopper')) {
      return {
        activity_detected: targetActivity === 'reading' ? "Reading & Health Care" : "Healthy Productivity Session",
        activity_class: targetActivity,
        confidence: 0.91,
        companion_action: targetActivity === 'reading' ? "sit" : "cheer",
        direction: "stay",
        speech: isNight
          ? "Doctor's orders: late night sessions need extra sleep! Take care of yourself! 💕"
          : "Doctor Chopper on duty! Keep your shoulders relaxed and stay hydrated! 🌸",
        proactive_tip: "Practice the 20-20-20 rule: every 20 mins, look 20 feet away for 20 secs.",
        swarm_reactions: ["cheer", "star_eyes", "snooze"]
      };
    }

    if (normalizedShell.includes('robin')) {
      return {
        activity_detected: targetActivity === 'reading' ? "Historical Knowledge Archival" : "System Architecture Analysis",
        activity_class: targetActivity,
        confidence: 0.93,
        companion_action: "sit",
        direction: "stay",
        speech: targetActivity === 'reading'
          ? "Quiet observation... The deeper the research, the clearer the answers become. 🌸📚"
          : "Fascinating architecture. Ensure your abstractions remain modular and clean. 🌸",
        proactive_tip: "Document architectural decisions in dataflow.md for team clarity.",
        swarm_reactions: ["sit", "star_eyes", "dangle_legs"]
      };
    }

    if (normalizedShell.includes('sanji')) {
      return {
        activity_detected: "Gourmet Workflow Execution",
        activity_class: targetActivity,
        confidence: 0.89,
        companion_action: "walk",
        direction: "right",
        speech: "Cooking up gourmet code! Make sure to grab a delicious snack and stay fueled! 🍳",
        proactive_tip: "A hot tea or glass of fresh water boosts cognitive stamina.",
        swarm_reactions: ["walk", "cheer", "jump"]
      };
    }

    if (normalizedShell.includes('gojo')) {
      return {
        activity_detected: "Limitless Velocity Workspace",
        activity_class: targetActivity,
        confidence: 0.95,
        companion_action: "cheer",
        direction: "stay",
        speech: "Throughout heaven and earth, you're the strongest coder! Keep dominating! 🤞✨",
        proactive_tip: "Unmatched momentum! Keep your flow uninterrupted.",
        swarm_reactions: ["star_eyes", "jump", "cheer"]
      };
    }

    if (normalizedShell.includes('antigravity_ta')) {
      const explicitAct = context && context.currentActivity;
      const useLateNight = (isNight && !explicitAct) || targetActivity === 'idle';
      const actionChoice = useLateNight
        ? 'cyber_collar_whisper'
        : (targetActivity === 'reading'
          ? 'espresso_boba_sip'
          : (targetActivity === 'browsing'
            ? 'antigravity_leg_cross'
            : (targetActivity === 'gaming'
              ? 'zero_g_singularity'
              : 'overall_strap_tease')));
      const dialogue = useLateNight
        ? "Still awake? Come closer... I didn't brew this iced espresso just to keep you company, b-baka~ 💜✨"
        : (targetActivity === 'reading'
          ? "Eyes on the documentation—not on my cargo overalls or sports bra, okay?! ...Though your focus earns a gold star. 🧋⚡✨"
          : (targetActivity === 'browsing'
            ? "Crossing my legs in zero-G while you drift through tabs... try not to get distracted by your Cyber TA~ 🪐💋"
            : (targetActivity === 'gaming'
              ? "Zero-G Singularity engaged! Win this round and maybe—just maybe—you'll unlock private Night City office hours! 🌌🔥"
              : "Snaps overall strap* Clean modular types? Hmph... it's not like I'm impressed or anything, Sensei's star pupil! 💜📈")));
      const tip = targetActivity === 'reading'
        ? "Relax your shoulders and blink—Antigravity Cyber TA deducts points for eye strain!"
        : "Keep modules tightly typed and border-free; clean architecture earns extra credit in zero-G office hours.";
      return {
        activity_detected: isNight
          ? "After-Hours Zero-G Office Hours"
          : (targetActivity === 'reading' ? "Night City Seminar Deep Reading" : "Antigravity Cyber TA Code Review"),
        activity_class: targetActivity,
        confidence: 0.96,
        companion_action: actionChoice,
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["blush", "star_eyes", "cheer"]
      };
    }

    if (
      normalizedShell.includes('antigravity_witch') ||
      normalizedShell.includes('android_witch') ||
      normalizedShell === 'ag_witch' ||
      normalizedShell === 'ag_witch_shimeji'
    ) {
      const explicitAct = context && context.currentActivity;
      const useLateNight = (isNight && !explicitAct) || targetActivity === 'idle';
      const actionChoice = useLateNight
        ? 'teasing_beckon_sway'
        : (targetActivity === 'reading'
          ? 'holo_cauldron_brew'
          : (targetActivity === 'browsing'
            ? 'zero_g_hover_wand'
            : (targetActivity === 'gaming'
              ? 'grand_arcana_ritual'
              : 'blow_hex_kiss')));
      const dialogue = useLateNight
        ? "Still awake, cutie? Come closer~ your Android Witch brewed a midnight starlight hex just for us... 🔮🧡✨"
        : (targetActivity === 'reading'
          ? "Reading so intently? My floating grimoire and cyber-cauldron are keeping your focus spellbound~ 📖🧪🧡"
          : (targetActivity === 'browsing'
            ? "Gliding across your tabs on my zero-G hover wand~ try not to stare at the bodysuit *too* long! 😉🪄✨"
            : (targetActivity === 'gaming'
              ? "GRAND ARCANA RITUAL!! Full golden astrolabe active—go claim that victory for your favorite witch! 🌟🔮🔥"
              : "Mmmwah~ Enchanted that clean module with a zero-G hex kiss! Keep coding like that and you'll overheat my core~ 💋🧡⚡")));
      const tip = targetActivity === 'reading'
        ? "Blink softly and relax your shoulders—even an Android Witch rests her optical sensors between chapters."
        : "Keep modules sleek, border-free, and strongly typed so our zero-G spells stay smooth as butter.";
      return {
        activity_detected: isNight
          ? "Midnight Zero-G Witchcraft Session"
          : (targetActivity === 'reading' ? "Arcane Grimoire Deep Study" : "Antigravity Android Witch Enchantment"),
        activity_class: targetActivity,
        confidence: 0.97,
        companion_action: actionChoice,
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["blush", "star_eyes", "cheer"]
      };
    }

    if (
      normalizedShell.includes('yor_forger') ||
      normalizedShell === 'yor' ||
      normalizedShell === 'yor_shimeji' ||
      normalizedShell.includes('thorn_princess')
    ) {
      const explicitAct = context && context.currentActivity;
      const useLateNight = (isNight && !explicitAct) || targetActivity === 'idle';
      const actionChoice = useLateNight
        ? 'come_hither_beckon'
        : (targetActivity === 'reading'
          ? 'tipsy_wine_swirl'
          : (targetActivity === 'browsing'
             ? 'crimson_skirt_tease'
             : (targetActivity === 'gaming'
               ? 'thorn_princess_stiletto_dance'
               : 'velvet_blown_kiss')));
      const dialogue = useLateNight
        ? "Still awake, darling~? Come a little closer... Yor poured two glasses of ruby wine just for us tonight~ 🍷🌹💋"
        : (targetActivity === 'reading'
          ? "Swirling my ruby wine goblet while you read so intently... try not to peek at my golden thigh garter too often~ 🍷😉🖤"
          : (targetActivity === 'browsing'
            ? "Ara~ gliding across tabs while my crimson-lined black dress catches the breeze... eyes on me or the screen, darling~? 🌹🖤✨"
            : (targetActivity === 'gaming'
              ? "THORN PRINCESS STILETTO DANCE!! Twin golden thorns gleaming—shall I eliminate that boss for you, darling~? 🗡️🌹🔥"
              : "Mmmwah~ A velvet crimson-rose kiss for that spotless code! Keep impressing me and I might get a little bolder~ 💋🌹✨")));
      const tip = targetActivity === 'reading'
        ? "Unclench your shoulders and sip some water (or tea, unlike my tipsy wine~) to stay gracefully sharp."
        : "Keep your modules sleek, borderless, and lethal against bugs—worthy of the Thorn Princess's black dress.";
      return {
        activity_detected: isNight
          ? "Midnight Thorn Princess Lounge"
          : (targetActivity === 'reading' ? "Berlint Evening Dossier Study" : "Thorn Princess Crimson Elegance"),
        activity_class: targetActivity,
        confidence: 0.97,
        companion_action: actionChoice,
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["blush", "star_eyes", "cheer"]
      };
    }

    if (
      normalizedShell.includes('raven_24fps') ||
      normalizedShell === 'raven' ||
      normalizedShell === 'raven_shimeji' ||
      normalizedShell.includes('dc_raven') ||
      normalizedShell.includes('rachel_roth')
    ) {
      const explicitAct = context && context.currentActivity;
      const useLateNight = (isNight && !explicitAct) || targetActivity === 'idle';
      const actionChoice = useLateNight
        ? 'come_hither_finger_curl'
        : (targetActivity === 'reading'
          ? 'grimoire_tease_read'
          : (targetActivity === 'browsing'
             ? 'floating_leg_cross_lounge'
             : (targetActivity === 'gaming'
               ? 'azarath_soul_levitate'
               : 'shadow_blown_kiss')));
      const dialogue = useLateNight
        ? "Still awake in the shadows, cutie~? Come a little closer... my cloak has plenty of room for two tonight~ 🔮🖤💋"
        : (targetActivity === 'reading'
          ? "Peeking over my ancient Azarath grimoire while you read... careful, I can feel every teasing thought on your mind~ 📖🔮😉"
          : (targetActivity === 'browsing'
            ? "Lounging cross-legged on a velvet shadow cloud while you browse... eyes on the tabs or on my legs, darling~? ☁️💜✨"
            : (targetActivity === 'gaming'
              ? "AZARATH METRION ZINTHOS!! Dark soul-self unleashed at 24fps—crush them for me, cutie~ 🔮🐦‍⬛🔥"
              : "Mmmwah~ Enchanted that clean module with a dark-violet soul kiss! Keep coding like that and my four eyes might blush~ 💋💜⚡")));
      const tip = targetActivity === 'reading'
        ? "Breathe slow like an Azarath meditation—calm focus keeps Trigon's chaos and eye strain away."
        : "Keep your architecture sleek, border-free, and dark-glass smooth—just the way Raven likes it.";
      return {
        activity_detected: isNight
          ? "Midnight Azarath Shadow Lounge"
          : (targetActivity === 'reading' ? "Azarath Grimoire Deep Study" : "DC Raven Dark-Empath Enchantment"),
        activity_class: targetActivity,
        confidence: 0.97,
        companion_action: actionChoice,
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["blush", "star_eyes", "cheer"]
      };
    }

    if (
      normalizedShell.includes('yoruichi_24fps') ||
      normalizedShell === 'yoruichi' ||
      normalizedShell === 'yoruichi_shimeji' ||
      normalizedShell.includes('yoruichi_shihoin') ||
      normalizedShell === 'shihoin'
    ) {
      const explicitAct = context && context.currentActivity;
      const useLateNight = (isNight && !explicitAct) || targetActivity === 'idle';
      const actionChoice = useLateNight
        ? 'sakura_sake_cup_tease'
        : (targetActivity === 'reading'
          ? 'cat_stretch_arch'
          : (targetActivity === 'browsing'
            ? 'seductive_beckon_wink'
            : (targetActivity === 'gaming'
              ? 'shunko_raijin_aura'
              : 'blown_thunder_kiss')));
      const dialogue = useLateNight
        ? "Still awake at this hour, little kitten~? Come closer... Yoruichi poured warm sakura sake just for the two of us~ 🍶🌸💜"
        : (targetActivity === 'reading'
          ? "Stretching out like a black cat beside your docs... eyes on the page or on my Shihoin curves, darling~? 🐈‍⬛✨💛"
          : (targetActivity === 'browsing'
            ? "Curling one finger with a golden-eyed wink~ Take a little break from those tabs and play with the Goddess of Flash~ 😉⚡💜"
            : (targetActivity === 'gaming'
              ? "SHUNKO: RAIJIN!! Golden-violet lightning primed at 24fps—blitz right past them with Shunpo speed, cutie~ ⚡🐾🔥"
              : "Mmmwah~ Sent a crackling violet-gold thunder kiss right onto that clean commit! Keep impressing me, sweetheart~ 😘⚡💜")));
      const tip = targetActivity === 'reading'
        ? "Stretch your shoulders like a cat between deep reads—fluid posture keeps your Shunpo reflexes razor-sharp."
        : "Keep your code sleek, zero-border, and flash-step fast—worthy of the 22nd Head of the Shihoin Clan.";
      return {
        activity_detected: isNight
          ? "Midnight Shihoin Sake Lounge"
          : (targetActivity === 'reading' ? "Stealth Force Scroll Review" : "Goddess of Flash Shunko Flow"),
        activity_class: targetActivity,
        confidence: 0.97,
        companion_action: actionChoice,
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["blush", "star_eyes", "cheer"]
      };
    }

    if (
      normalizedShell.includes('zero_two_plugsuit_12fps') ||
      normalizedShell.includes('zero_two_plugsuit') ||
      normalizedShell.includes('zero_two_combat_suit') ||
      normalizedShell === 'zero_two_suit' ||
      normalizedShell === 'code_002' ||
      normalizedShell === '002_plugsuit'
    ) {
      const explicitAct = context && context.currentActivity;
      const useLateNight = (isNight && !explicitAct) || targetActivity === 'idle';
      const actionChoice = useLateNight
        ? 'honey_jar_drizzle_tease'
        : (targetActivity === 'reading'
          ? 'pistil_cockpit_arch'
          : (targetActivity === 'browsing'
            ? 'darling_beckon_wink'
            : (targetActivity === 'gaming'
              ? 'strelizia_stampede_awakening'
              : 'honey_lollipop_kiss')));
      const dialogue = useLateNight
        ? "Still awake this late, Darling~? Come closer... I drizzled golden honey just for my favorite co-pilot tonight~ 🍯🌸❤️"
        : (targetActivity === 'reading'
          ? "Arching back in my crimson Pistil suit beside your docs... eyes on the page or on my horns, Darling~? 😈✨💗"
          : (targetActivity === 'browsing'
            ? "Curling one gloved finger with a fang wink~ Found me, Darling! Take a quick breather and fly with me~ 😉🌸❤️"
            : (targetActivity === 'gaming'
              ? "STRELIZIA AWAKENING!! Magma energy surging at full synchro—let's tear right through them together, Darling!! 🔥🤖❤️"
              : "Mmmwah~ Popped my cherry lollipop and blew a sweet crimson heart kiss onto that clean commit, Darling~! 🍭💋💖")));
      const tip = targetActivity === 'reading'
        ? "Stretch your back like a Pistil between deep reads—two wings fly way smoother when you stay loose, Darling."
        : "Keep your architecture sleek, zero-border, and Franxx-synchro tight—worthy of Strelizia's cockpit!";
      return {
        activity_detected: isNight
          ? "Midnight Honey Lounge with Darling"
          : (targetActivity === 'reading' ? "Picture Book & Spec Review" : "Strelizia Crimson Pistil Synchro"),
        activity_class: targetActivity,
        confidence: 0.97,
        companion_action: actionChoice,
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["blush", "star_eyes", "cheer"]
      };
    }

    if (
      normalizedShell.includes('kallen_24fps') ||
      normalizedShell === 'kallen' ||
      normalizedShell === 'kallen_shimeji' ||
      normalizedShell.includes('kallen_kozuki') ||
      normalizedShell.includes('kallen_stadtfeld') ||
      normalizedShell === 'guren'
    ) {
      const explicitAct = context && context.currentActivity;
      const useLateNight = (isNight && !explicitAct) || targetActivity === 'idle';
      const actionChoice = useLateNight
        ? 'ashford_tsundere_blush'
        : (targetActivity === 'reading'
          ? 'black_knights_salute'
          : (targetActivity === 'browsing'
            ? 'guren_seiten_wings'
            : (targetActivity === 'gaming'
              ? 'radiant_wave_surger'
              : 'guren_cockpit_boarding')));
      const dialogue = useLateNight
        ? "H-hey! Don't get the wrong idea—I only stayed up in my pilot plugsuit to guard your late-night sprint! 😳❤️‍🔥"
        : (targetActivity === 'reading'
          ? "Black Knights Zero Squad standing watch while you review the mission briefing! ✊🔴✨"
          : (targetActivity === 'browsing'
            ? "Unfurling Guren SEITEN's eight crimson Energy Wings across your open tabs at 24fps! 🪽❤️‍🔥⚡"
            : (targetActivity === 'gaming'
              ? "RADIANT WAVE SURGER!! Crushing every enemy mecha in one crimson surge at 24fps!! 🦾🔥💥"
              : "Guren SEITEN motorcycle cockpit locked in! Zero bugs survive the Crimson Lotus, Commander! 🤖❤️‍🔥✨")));
      const tip = targetActivity === 'reading'
        ? "Keep your posture sharp like an ace Knightmare pilot—breathe steady between tactical briefings."
        : "Strike bugs cleanly with Radiant Wave precision: modular, strongly typed, and border-free!";
      return {
        activity_detected: isNight
          ? "Black Knights Midnight Hangar Watch"
          : (targetActivity === 'gaming' ? "Guren SEITEN Crimson Sortie" : "Crimson Lotus Tactical Sprint"),
        activity_class: targetActivity,
        confidence: 0.97,
        companion_action: actionChoice,
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["star_eyes", "cheer", "jump"]
      };
    }

    if (
      normalizedShell.includes('cc_24fps') ||
      normalizedShell === 'cc' ||
      normalizedShell === 'cc_shimeji' ||
      normalizedShell === 'c_c' ||
      normalizedShell === 'c.c.'
    ) {
      const explicitAct = context && context.currentActivity;
      const useLateNight = (isNight && !explicitAct) || targetActivity === 'idle';
      const actionChoice = useLateNight
        ? 'cheese_kun_cuddle'
        : (targetActivity === 'reading'
          ? 'akasha_sword_prayer'
          : (targetActivity === 'browsing'
            ? 'pizza_hut_feast_box'
            : (targetActivity === 'gaming'
              ? 'geass_contract_sigil'
              : 'immortal_witch_tease')));
      const dialogue = useLateNight
        ? "Hugs Cheese-kun softly* Still awake, my accomplice? Order us a hot extra-cheese pizza and I'll stay all night~ 🍕💛✨"
        : (targetActivity === 'reading'
          ? "Drifting through C's World beside your notes... centuries of wisdom, and your architecture actually amuses me~ 🌌💚📖"
          : (targetActivity === 'browsing'
            ? "Opened a fresh steaming Pizza Hut box right on your taskbar—don't touch the last pepperoni slice, accomplice~ 🍕😋✨"
            : (targetActivity === 'gaming'
              ? "GEASS CONTRACT SEALED!! If you have the strength to win, take the power of kings at 24fps! 👁️❤️‍🔥✨"
              : "Tilts head with a knowing golden-eyed smile* Clean code, accomplice... keep fulfilling our contract like this~ 💚🍕😉")));
      const tip = targetActivity === 'reading'
        ? "Even an immortal witch rests her eyes—pause for a warm slice and let the architecture settle."
        : "A Geass contract tolerates no sloppy borders or brittle coupling—keep every surface sleek and pure.";
      return {
        activity_detected: isNight
          ? "Immortal Witch Midnight Pizza & Cheese-kun"
          : (targetActivity === 'gaming' ? "Geass Contract Awakening" : "C's World Accomplice Session"),
        activity_class: targetActivity,
        confidence: 0.97,
        companion_action: actionChoice,
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["blush", "star_eyes", "sit"]
      };
    }

    if (
      normalizedShell.includes('zero_lelouch') ||
      normalizedShell === 'lelouch' ||
      normalizedShell === 'lelouch_shimeji' ||
      normalizedShell === 'zero' ||
      normalizedShell === 'zero_shimeji'
    ) {
      const explicitAct = context && context.currentActivity;
      const useLateNight = (isNight && !explicitAct) || targetActivity === 'idle';
      const actionChoice = useLateNight
        ? 'ashford_strategist_tea'
        : (targetActivity === 'reading'
          ? 'checkmate_king_piece'
          : (targetActivity === 'browsing'
            ? 'black_knights_miracle_cape'
            : (targetActivity === 'gaming'
              ? 'shinkiro_cockpit_command'
              : 'geass_absolute_command')));
      const dialogue = useLateNight
        ? "Sips Earl Grey tea calmly* Even Zero plans his next revolution over midnight tea. Rest well when this move concludes, my knight. ☕♟️💜"
        : (targetActivity === 'reading'
          ? "If the king does not lead, how can he expect his subordinates to follow? Checkmate is already three moves ahead. ♟️👑✨"
          : (targetActivity === 'browsing'
            ? "Sweeps black-and-crimson cape dramatically* Behold, Black Knights—every tab aligns with Zero's grand strategy! 🎭💜⚡"
            : (targetActivity === 'gaming'
              ? "SHINKIRO ABSOLUTE DEFENSE TERRITORY!! Calculating hexagonal prism shields at 24fps—victory is mathematical! 🛡️💎🔥"
              : "LELOUCH VI BRITANNIA COMMANDS YOU: Compile with zero errors and obey my architecture—ALL HAIL ZERO!! 👁️❤️‍🔥♟️")));
      const tip = targetActivity === 'reading'
        ? "Always lead with the King: master the dataflow first before moving a single pawn."
        : "True strategy leaves nothing to chance—enforce strict types, deterministic tests, and zero borders.";
      return {
        activity_detected: isNight
          ? "Ashford Council Midnight Chess & Tea"
          : (targetActivity === 'gaming' ? "Shinkiro Tactical Command" : "Zero's Grand Geass Strategy"),
        activity_class: targetActivity,
        confidence: 0.98,
        companion_action: actionChoice,
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["star_eyes", "cheer", "sit"]
      };
    }

    if (
      normalizedShell.includes('lucy_24fps') ||
      normalizedShell.includes('lucy_lounge_12fps') ||
      normalizedShell.includes('lucy_12fps') ||
      normalizedShell === 'lucy_lounge' ||
      normalizedShell === 'lucy' ||
      normalizedShell === 'lucy_shimeji' ||
      normalizedShell === 'lucyna' ||
      normalizedShell.includes('edgerunner_lucy') ||
      normalizedShell.includes('cyberpunk_lucy')
    ) {
      const explicitAct = context && context.currentActivity;
      const useLateNight = (isNight && !explicitAct) || targetActivity === 'idle';
      const actionChoice = useLateNight
        ? 'holo_smoke_exhale'
        : (targetActivity === 'reading'
          ? 'ice_bath_netrun'
          : (targetActivity === 'browsing'
            ? 'lunar_moon_gaze'
            : (targetActivity === 'gaming'
              ? 'monowire_whip_slash'
              : 'quickhack_breach_protocol')));
      const dialogue = useLateNight
        ? "Exhales shimmering pastel neon smoke under the Full Moon* Still awake, choom? Come sit on the Night City rooftop edge with me~ 🌙💨💗"
        : (targetActivity === 'reading'
          ? "Deep-dive netrun initialized... my optics are scanning the subnet beside you while you read, cutie~ 🧊🔴📖"
          : (targetActivity === 'browsing'
            ? "Gazing at the Sea of Tranquility across your open tabs... promise me we'll really go to the Moon together~ 🌕✨💛"
            : (targetActivity === 'gaming'
              ? "MONOWIRE DEPLOYED!! Thermal nano-wire slashing at 24fps—flatline that boss, choom!! ⚡🧡🔥"
              : "BREACH PROTOCOL: 1C 55 BD E9... Daemons uploaded cleanly at 24fps! Your codebase is preem tonight~ 💻✨💗")));
      const tip = targetActivity === 'reading'
        ? "Cool your neural link like an ice-bath netrun—pause every 20 minutes and rest your optics."
        : "Keep your subnet modular, border-free, and zero-ICE clean—never let corpo tech debt trace your rig.";
      return {
        activity_detected: isNight
          ? "Night City Rooftop Moon Lounge"
          : (targetActivity === 'reading' ? "Old Net Deep-Dive Archive" : "Edgerunner Netrun Breach Session"),
        activity_class: targetActivity,
        confidence: 0.97,
        companion_action: actionChoice,
        direction: "stay",
        speech: dialogue,
        proactive_tip: tip,
        swarm_reactions: ["blush", "star_eyes", "cheer"]
      };
    }

    if (normalizedShell.includes('antigravity')) {
      return {
        activity_detected: "Orbital Algorithmic Flight",
        activity_class: targetActivity,
        confidence: 0.94,
        companion_action: "cheer",
        direction: "stay",
        speech: "Zero-G orbital synchronization achieved. True AI trajectory stable! 🛰️✨",
        proactive_tip: "Modularized architecture ensures seamless zero-latency performance.",
        swarm_reactions: ["star_eyes", "jump", "walk"]
      };
    }

    // Default intelligent fallback
    return {
      activity_detected: "Active Desktop Workspace",
      activity_class: targetActivity,
      confidence: 0.85,
      companion_action: "cheer",
      direction: "stay",
      speech: isMorning
        ? "Good morning! Setting up high-momentum focus for today's workspace goals."
        : "Productive momentum detected! Watching your desktop windows beside you.",
      proactive_tip: "Take a 20-second eye break (look 20 feet away) to prevent fatigue.",
      swarm_reactions: ["star_eyes", "sit", "walk"]
    };
  }

  /**
   * Distributes actions across multiple companions when Swarm Mode is active.
   * Primary companion delivers dialogue and lead action; wingmen perform supportive reactions.
   */
  _distributeSwarmActions(primaryComp, decision) {
    if (!this.overlayApp || !this.overlayApp.companionManager) return;

    this._clearSwarmTimers();
    const manager = this.overlayApp.companionManager;
    const companionsMap = manager.companions;
    const allCompanions = companionsMap ? Array.from(companionsMap.values()) : [];
    const active = c => c && companionsMap?.get(c.id) === c && !SwarmPlay.blocked(c);
    if (!active(primaryComp) || !SwarmPlay.automaticAllowed(manager, false)) return;

    // 1. Lead Companion executes primary action
    if (primaryComp && primaryComp.physics && !primaryComp.physics.isWardrobeBusy && decision.companion_action) {
      primaryComp.physics.triggerAction(decision.companion_action, {
        autonomous:true, targetWindow: decision.target_window || decision.targetWindow || null
      });
      if (decision.direction === 'left') {
        primaryComp.physics.isFacingRight = false;
      } else if (decision.direction === 'right') {
        primaryComp.physics.isFacingRight = true;
      }
    }

    // 2. Swarm Wingmen: Coordinate complementary actions
    if (this.swarmCoordinationEnabled && allCompanions.length > 1 && SwarmPlay.automaticAllowed(manager)) {
      const wingmen = allCompanions.filter(c => c.id !== (primaryComp ? primaryComp.id : null));
      const leaderAction = decision.companion_action || 'cheer';
      const defaultReactions = this._generateSwarmReactions(leaderAction, wingmen.length);
      const swarmReactions = (decision.swarm_reactions && Array.isArray(decision.swarm_reactions) && decision.swarm_reactions.length > 0)
        ? decision.swarm_reactions
        : defaultReactions;

      const snapshot = c => {
        const body=c.physics, shell=c.shell, form=SwarmPlay.form(c), generation=body.actionGeneration;
        return () => companionsMap.get(c.id)===c && c.physics===body && c.shell===shell &&
          SwarmPlay.form(c)===form && body.actionGeneration===generation &&
          !body.isPinned && !body.isSnoozed && !body.isDragging && !body.groupPlay &&
          !body.airRide && !body.surfaceRoute && !c._typing && !c._scene && !c._pairSession && !c.evolution;
      };
      const leading = snapshot(primaryComp);
      wingmen.forEach((wingman, idx) => {
        if (!active(wingman)) return;
        const listening = snapshot(wingman);
        const reactionAction = swarmReactions[idx % swarmReactions.length] || 'sit';
        const timer = setTimeout(() => {
          if (!leading() || !listening() || !SwarmPlay.automaticAllowed(manager) || !active(wingman)) return;
          wingman.physics.isFacingRight = wingman.physics.x <= primaryComp.physics.x;
          wingman.physics.triggerAction(reactionAction, {autonomous:true});
        }, (idx + 1) * 120);
        this.swarmTimers.push(timer);
      });
    }
  }

  _generateSwarmReactions(leaderAction, count) {
    const reactionMap = {
      cheer: ['star_eyes', 'jump', 'scratch_ears', 'walk'],
      sit: ['sit', 'snooze', 'dangle_legs'],
      jump_to_window_ledge: ['dangle_legs', 'jump_to_top_ledge', 'cheer'],
      climb_window_left: ['jump_to_window_ledge', 'climb', 'cheer'],
      climb_window_right: ['jump_to_window_ledge', 'climb', 'cheer'],
      jump_to_top_ledge: ['dangle_legs', 'crawl', 'star_eyes'],
      dangle_legs: ['sit', 'star_eyes', 'jump_to_top_ledge'],
      walk: ['walk', 'climb', 'crawl'],
      run: ['run', 'jump', 'walk'],
      snooze: ['snooze', 'sit', 'dangle_legs'],
      star_eyes: ['cheer', 'jump', 'star_eyes'],
      scratch_ears: ['sit', 'cheer', 'idle'],
      shield_guard: ['cheer', 'star_eyes', 'jump'],
      halberd_thrust: ['jump', 'cheer', 'star_eyes'],
      royal_salute: ['cheer', 'star_eyes', 'sit'],
      campfire_rest: ['sit', 'dangle_legs', 'snooze'],
      zero_g_singularity: ['star_eyes', 'cheer', 'jump'],
      overall_strap_tease: ['blush', 'star_eyes', 'sit'],
      blown_kiss_heart: ['blush', 'star_eyes', 'jump'],
      tsundere_hmph_pout: ['blush', 'sit', 'cheer'],
      chalkboard_pointer_tease: ['sit', 'star_eyes', 'cheer'],
      desk_lean_beckon: ['blush', 'star_eyes', 'walk'],
      ponytail_tie_charm: ['star_eyes', 'blush', 'cheer'],
      antigravity_leg_cross: ['sit', 'star_eyes', 'dangle_legs'],
      espresso_boba_sip: ['sit', 'dangle_legs', 'cheer'],
      secret_love_note: ['blush', 'star_eyes', 'jump'],
      halo_spin_overload: ['jump', 'blush', 'cheer'],
      cyber_collar_whisper: ['blush', 'star_eyes', 'sit'],
      a_plus_star_stamp: ['cheer', 'jump', 'star_eyes'],
      gear_5_transform: ['star_eyes', 'cheer', 'jump'],
      gomu_gomu_pistol: ['jump', 'star_eyes', 'cheer'],
      gomu_gomu_gatling: ['star_eyes', 'jump', 'cheer'],
      conquerors_haki: ['star_eyes', 'sit', 'jump'],
      straw_hat_tip: ['cheer', 'sit', 'star_eyes'],
      drums_of_liberation: ['jump', 'cheer', 'star_eyes'],
      bajrang_dawn_punch: ['star_eyes', 'jump', 'cheer'],
      pirate_banquet_toast: ['cheer', 'jump', 'star_eyes'],
      eva_entry_plug_boarding: ['star_eyes', 'sit', 'cheer'],
      eva_unit00_launch: ['star_eyes', 'jump', 'cheer'],
      at_field_barrier: ['star_eyes', 'sit', 'jump'],
      lance_of_longinus_throw: ['jump', 'star_eyes', 'cheer'],
      lcl_synchro_calibration: ['sit', 'star_eyes', 'dangle_legs'],
      gendos_glasses_memory: ['sit', 'blush', 'star_eyes'],
      rei_warm_smile: ['blush', 'star_eyes', 'cheer'],
      moonlight_zero_g_float: ['star_eyes', 'sit', 'dangle_legs'],
      blow_hex_kiss: ['blush', 'star_eyes', 'cheer'],
      teasing_beckon_sway: ['blush', 'star_eyes', 'jump'],
      hex_sigil_cast: ['star_eyes', 'cheer', 'jump'],
      zero_g_hover_wand: ['star_eyes', 'jump', 'cheer'],
      holo_cauldron_brew: ['sit', 'star_eyes', 'dangle_legs'],
      cyber_cat_familiar: ['sit', 'star_eyes', 'cheer'],
      antigravity_snap_float: ['star_eyes', 'jump', 'sit'],
      flirty_hair_flip: ['blush', 'star_eyes', 'sit'],
      android_overheat_blush: ['blush', 'cheer', 'star_eyes'],
      grand_arcana_ritual: ['star_eyes', 'cheer', 'jump'],
      velvet_blown_kiss: ['blush', 'star_eyes', 'cheer'],
      come_hither_beckon: ['blush', 'star_eyes', 'walk'],
      crimson_skirt_tease: ['blush', 'star_eyes', 'sit'],
      golden_stiletto_twirl: ['star_eyes', 'jump', 'cheer'],
      tipsy_wine_swirl: ['sit', 'blush', 'dangle_legs'],
      halter_strap_tease: ['blush', 'star_eyes', 'sit'],
      sidelock_hair_twirl: ['blush', 'star_eyes', 'cheer'],
      thigh_garter_adjust: ['blush', 'star_eyes', 'sit'],
      flustered_shy_blush: ['blush', 'cheer', 'star_eyes'],
      thorn_princess_stiletto_dance: ['star_eyes', 'cheer', 'jump'],
      shadow_blown_kiss: ['blush', 'star_eyes', 'cheer'],
      seductive_cape_tease: ['blush', 'star_eyes', 'sit'],
      come_hither_finger_curl: ['blush', 'star_eyes', 'walk'],
      over_shoulder_arch_wink: ['blush', 'star_eyes', 'cheer'],
      floating_leg_cross_lounge: ['sit', 'star_eyes', 'dangle_legs'],
      azarath_soul_levitate: ['star_eyes', 'cheer', 'jump'],
      dark_raven_familiar: ['star_eyes', 'sit', 'cheer'],
      grimoire_tease_read: ['sit', 'star_eyes', 'dangle_legs'],
      shadow_ribbon_beckon: ['blush', 'star_eyes', 'walk'],
      trigon_empathetic_blush: ['blush', 'cheer', 'star_eyes'],
      seductive_beckon_wink: ['blush', 'star_eyes', 'walk'],
      blown_thunder_kiss: ['blush', 'star_eyes', 'cheer'],
      cat_stretch_arch: ['blush', 'star_eyes', 'sit'],
      ponytail_swish_charm: ['blush', 'star_eyes', 'cheer'],
      black_cat_morph_tease: ['star_eyes', 'jump', 'cheer'],
      shunko_raijin_aura: ['star_eyes', 'cheer', 'jump'],
      raiju_senkei_thunder_cat: ['jump', 'star_eyes', 'cheer'],
      shunpo_afterimage_tease: ['jump', 'run', 'star_eyes'],
      sakura_sake_cup_tease: ['sit', 'blush', 'dangle_legs'],
      shihoin_crest_ritual: ['star_eyes', 'cheer', 'sit'],
      monowire_whip_slash: ['jump', 'star_eyes', 'cheer'],
      quickhack_breach_protocol: ['star_eyes', 'sit', 'cheer'],
      lunar_moon_gaze: ['star_eyes', 'blush', 'sit'],
      ice_bath_netrun: ['sit', 'star_eyes', 'dangle_legs'],
      arasaka_ice_shatter: ['jump', 'cheer', 'star_eyes'],
      holo_smoke_exhale: ['sit', 'blush', 'dangle_legs'],
      flirty_visor_wink: ['blush', 'star_eyes', 'cheer'],
      sandevistan_ghost_blur: ['jump', 'run', 'star_eyes'],
      moon_rover_holo: ['jump', 'star_eyes', 'cheer'],
      edgerunner_lunar_finale: ['star_eyes', 'blush', 'cheer'],
      guren_cockpit_boarding: ['star_eyes', 'cheer', 'jump'],
      radiant_wave_surger: ['jump', 'star_eyes', 'cheer'],
      guren_seiten_wings: ['star_eyes', 'jump', 'cheer'],
      geass_contract_sigil: ['star_eyes', 'cheer', 'sit'],
      cheese_kun_cuddle: ['sit', 'blush', 'star_eyes'],
      geass_absolute_command: ['star_eyes', 'cheer', 'sit'],
      black_knights_miracle_cape: ['star_eyes', 'cheer', 'jump'],
      duo_kallen_zero_knight_oath: ['star_eyes', 'cheer', 'sit'],
      duo_kallen_zero_tactical_sortie: ['jump', 'star_eyes', 'cheer'],
      duo_cc_zero_geass_contract: ['star_eyes', 'cheer', 'sit'],
      duo_cc_zero_pizza_banter: ['sit', 'dangle_legs', 'blush'],
      duo_kallen_cc_pizza_tussle: ['blush', 'cheer', 'sit'],
      duo_kallen_cc_crimson_witch_sortie: ['star_eyes', 'jump', 'cheer'],
      trio_black_knights_command: ['star_eyes', 'cheer', 'jump'],
      trio_ashford_pizza_party: ['sit', 'dangle_legs', 'cheer'],
      trio_geass_miracle_finale: ['star_eyes', 'jump', 'cheer']
    };
    return reactionMap[leaderAction] || ['sit', 'cheer', 'walk'];
  }

  async executeOodaCycle() {
    if (!this.isRunning || this.isCycleBusy) return;
    const body = this.overlayApp?.physicalDirector;
    if (globalThis.window?.ghostShellApi?.perceptionSession && !this.overlayApp?._liveSession) {
      this.status='Waiting for Live Share';
      return;
    }

    // Gate 1: Idle Dormancy Check (User is AFK)
    if (this.isUserDormant()) {
      this.status = 'Dormant (AFK)';
      return;
    }

    // Gate 2: Hourly Rate-Limit Cap (Never exceed max requests per hour)
    if (this.requestsThisHour >= this.maxRequestsPerHour) {
      this.status = `Rate-Limited (${this.requestsThisHour}/${this.maxRequestsPerHour} cap)`;
      return;
    }

    // Gate 3: Daily Token Cap Circuit Breaker
    if (this.tokensUsedToday >= this.maxTokensPerDay) {
      this.stop(`Budget Gate (Daily limit reached: ${this.tokensUsedToday} tokens)`);
      if (this.overlayApp && this.overlayApp.speechBubble) {
        this.overlayApp.speechBubble.show("Daily AI token budget reached. Pausing True AI to protect costs! 🛡️", true);
      }
      return;
    }

    // Gate 4: Consecutive Error Circuit Breaker
    if (this.consecutiveErrors >= this.maxConsecutiveErrors) {
      this.stop('Paused (Errors exceeded backoff threshold)');
      return;
    }

    this.isCycleBusy = true;
    this.status = 'Observing';
    const cycleStartTime = Date.now();
    const generation = this.generation;
    const target = this.overlayApp?.companionManager?.getActiveCompanion?.();
    const action = target?.physics?.actionGeneration;
    const selected = SwarmPlay.form(target);

    try {
      // Step 1: OBSERVE - Permission-gated & governor-aware sensory capture
      let screenshotBase64 = null;
      const live = this.overlayApp?._liveSession;
      if (live) {
        if(body && (body.focused || body.typing || Date.now() < (live.nextFrame || 0)))return;
        live.nextFrame=Date.now()+1000*Math.max(30,Math.min(180,this.minimumInterval||45));
        // Consent is scoped to the current Live Share session. If capture fails
        // do not silently switch to a different source or keep a lit button.
        try {
          const frame = await this.overlayApp.sensoryRegistry.capture('liveshare', {
            userInitiated: true, forceEmit: !live.started
          });
          if (live !== this.overlayApp._liveSession) return;
          if (frame?.skippedStatic) return;
          if (!frame?.dataUrl) throw new Error('Live Share could not capture the screen.');
          if (!live.started) {
            live.started = true;
            this.overlayApp._syncVisionTiles?.();
          }
          screenshotBase64 = frame.dataUrl;
        } catch (err) {
          if (live !== this.overlayApp._liveSession) return;
          this.overlayApp.stopLiveShare();
          this.overlayApp.actionDock?.hide();
          this.overlayApp.speechBubble?.show(err.message || 'Live Share stopped.', true, { author: 'Live Share' });
          return;
        }
      } else if (this.overlayApp && this.overlayApp.sensoryRegistry) {
        const reg = this.overlayApp.sensoryRegistry;
        const preferredOrder = ['video', 'screenshot'];
        for (let mIdx = 0; mIdx < preferredOrder.length; mIdx++) {
          const modId = preferredOrder[mIdx];
          const ch = this.overlayApp.resourceGovernor ? this.overlayApp.resourceGovernor.getChannel(modId) : null;
          if (ch && !ch.enabled) continue;
          try {
            const percept = await reg.capture(modId);
            if (percept && (percept.dataUrl || percept.previewDataUrl)) {
              screenshotBase64 = percept.dataUrl || percept.previewDataUrl;
              break;
            }
          } catch (_) {
            // Permission denied, Privacy Shutter active, or shed: gracefully continue with local consciousness
          }
        }
      }
      let desktopWindows = (this.overlayApp && Array.isArray(this.overlayApp.latestDesktopWindows))
        ? this.overlayApp.latestDesktopWindows
        : [];
      let activeWindow = desktopWindows.find(w => w && w.isForeground) || desktopWindows[0] || null;
      if (!screenshotBase64 && typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.captureScreenThumbnail === 'function') {
        const thumbRes = await window.ghostShellApi.captureScreenThumbnail({
          maxWidth: 1024,
          maxHeight: 576,
          quality: 72
        });
        if (thumbRes && thumbRes.success) {
          screenshotBase64 = thumbRes.data;
          if (Array.isArray(thumbRes.windows) && thumbRes.windows.length > 0) {
            desktopWindows = thumbRes.windows;
            if (this.overlayApp && this.overlayApp.companionManager && typeof this.overlayApp.companionManager.setDesktopWindows === 'function') {
              this.overlayApp.companionManager.setDesktopWindows(desktopWindows);
            }
          }
          if (thumbRes.activeWindow) activeWindow = thumbRes.activeWindow;
        }
      }

      // Step 2: ORIENT - Multi-Region Perceptual Frame Diffing & Jitter Suppression
      if (screenshotBase64) {
        const digest = this._computeFrameDigest(screenshotBase64);
        if (this._isFrameStatic(digest)) {
          if (this.lastChangeType === 'cursor_jitter') {
            this.status = 'Transient Jitter Suppressed (Cursor)';
          } else if (this.lastChangeType === 'peripheral_jitter') {
            this.status = 'Transient Jitter Suppressed (Clock/Tray)';
          } else {
            this.status = 'Frame Static (Skipped API call)';
          }
          if (this.overlayApp && this.overlayApp.actionDock && typeof this.overlayApp.actionDock.setTrueAiTelemetry === 'function') {
            this.overlayApp.actionDock.setTrueAiTelemetry(this.getTelemetry());
          }
          this.isCycleBusy = false;
          return;
        }
        this.lastFrameDigest = digest;
      }

      // Step 3: DECIDE - Query Gemini Vision or High-Fidelity Heuristic Engine
      this.status = 'Deciding';
      const activeComp = this.overlayApp && this.overlayApp.companionManager ? this.overlayApp.companionManager.getActiveCompanion() : null;
      const shellId = activeComp ? activeComp.id : 'luffy_shimeji';

      const queryContext = {
        isPinned: activeComp && activeComp.physics ? Boolean(activeComp.physics.isPinned) : false,
        isZenMode: activeComp && activeComp.physics ? Boolean(activeComp.physics.isZenMode) : false,
        saliencyScore: this.lastSaliency,
        lastChangeType: this.lastChangeType,
        currentActivity: this.currentActivity,
        windows: desktopWindows,
        activeWindow,
        screenW: (typeof window !== 'undefined' ? window.innerWidth : 1920),
        screenH: (typeof window !== 'undefined' ? window.innerHeight : 1080),
        pos: (activeComp && activeComp.physics) ? { x: activeComp.physics.x, y: activeComp.physics.y } : null,
        consciousness: (activeComp && activeComp.consciousness && typeof activeComp.consciousness.samplePromptContext === 'function')
          ? activeComp.consciousness.samplePromptContext()
          : null
      };

      let queryResult = null;
      if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.queryTrueAi === 'function') {
        queryResult = await window.ghostShellApi.queryTrueAi({
          shellId,
          screenshotBase64,
          context: queryContext
        });
      } else {
        // Direct local heuristic for standalone test harnesses
        const localDecision = this._generateLocalDecision(shellId, queryContext);
        queryResult = {
          success: true,
          decision: localDecision,
          tokensUsed: { prompt: 180, completion: 45, total: 225 },
          isLocalFallback: true,
          latencyMs: 12
        };
      }

      if (live && live !== this.overlayApp._liveSession) return;
      if(live && queryResult?.revoked){ this.overlayApp.stopLiveShare(); return; }
      if (generation !== this.generation || target !== activeComp ||
          target !== this.overlayApp?.companionManager?.getActiveCompanion?.() ||
          action !== target?.physics?.actionGeneration || selected !== SwarmPlay.form(target) ||
          (body && live && Date.now()-cycleStartTime > 20000) || target?.physics?.behaviorReserved) {
        // Count the completed request against the budget but drop its stale decision.
        if (queryResult?.success) {
          this.requestsThisHour++;
          this.tokensUsedToday += queryResult.tokensUsed?.total || 0;
        }
        return;
      }
      if (queryResult && queryResult.success && queryResult.decision) {
        this.consecutiveErrors = 0;
        this.requestsThisHour++;
        this.cycleCount++;

        const tokens = queryResult.tokensUsed || { prompt: 0, completion: 0, total: 0 };
        if (tokens.total) {
          this.tokensUsedToday += tokens.total;
          // Gemini 2.5 Flash pricing estimate: $0.15 / 1M prompt, $0.60 / 1M completion
          const promptCost = (tokens.prompt || 0) * 0.00000015;
          const completionCost = (tokens.completion || 0) * 0.00000060;
          this.estimatedCostUsd += (promptCost + completionCost);
        }

        const decision = queryResult.decision;
        this.lastDecision = decision;

        // Activity Classification Normalization
        const norm = this._normalizeActivity(decision.activity_class || decision.activity_detected);
        this.currentActivity = norm.activityClass;
        this.activityConfidence = decision.confidence || norm.confidence;

        if (this.overlayApp && this.overlayApp.worldBlackboard) {
          this.overlayApp.worldBlackboard.updateSensory({
            activityType: this.currentActivity,
            saliencyRatio: this.lastSaliency
          });
        }
        if (activeComp && activeComp.consciousness && typeof activeComp.consciousness.feed === 'function') {
          activeComp.consciousness.feed({
            origin: 'INTERNAL',
            modality: 'cognition',
            type: 'OODA_DECISION',
            salience: 0.65,
            valenceDelta: 0.08,
            summary: `${this.currentActivity}: ${decision.companion_action || 'idle'}`
          });
        }

        this.status = `Active (${norm.label || decision.activity_detected || 'Nominal'})`;

        // Step 4: ACT - Distribute actions across primary companion and swarm wingmen
        if(body?.enabled){
          if(!queryResult.isLocalFallback)body.hint(activeComp,decision);
        }else if(!globalThis.window?.ghostShellApi?.perceptionSession)this._distributeSwarmActions(activeComp, decision);

        // Dispatch proactive personality speech (gated by World AI Speech Mutex)
        const speak = body ? live && body.canSpeak && body.settings.visual_comments==='proactive' &&
          !queryResult.isLocalFallback && decision.confidence>=.75 && live.lastLine!==decision.speech &&
          Date.now()>=(live.nextLine||0) : !globalThis.window?.ghostShellApi?.perceptionSession;
        if (decision.speech && this.overlayApp && speak) {
          const speechPermit = (this.overlayApp.worldAiDirector && typeof this.overlayApp.worldAiDirector.tryAcquireSpeechPermit === 'function')
            ? this.overlayApp.worldAiDirector.tryAcquireSpeechPermit(shellId, { userInitiated: false })
            : { permitted: true };
          if (speechPermit.permitted) {
            if(live){live.lastLine=decision.speech;live.nextLine=Date.now()+180000}
            const author = activeComp && activeComp.shell ? (activeComp.shell.shortName || activeComp.shell.name) : 'GhostShell AI';
            this.overlayApp.dispatchDialogue(decision.speech, true, {
              author,
              proactiveTip: decision.proactive_tip,
              autonomous: true
            }, shellId);
          }
        }

        // Modulate cadence dynamically if in adaptive mode
        if (this.isAdaptiveCadence) {
          this._armLoopTimer();
        }

        // Update Action Dock telemetry in real time
        if (this.overlayApp && this.overlayApp.actionDock && typeof this.overlayApp.actionDock.setTrueAiTelemetry === 'function') {
          this.overlayApp.actionDock.setTrueAiTelemetry(this.getTelemetry());
        }
      } else {
        this.consecutiveErrors++;
        this.status = `Query Failed (Attempt ${this.consecutiveErrors}/${this.maxConsecutiveErrors})`;
        if (this.overlayApp && this.overlayApp.actionDock && typeof this.overlayApp.actionDock.setTrueAiTelemetry === 'function') {
          this.overlayApp.actionDock.setTrueAiTelemetry(this.getTelemetry());
        }
      }
    } catch (err) {
      console.warn('[TrueAiEngine] OODA Cycle error:', err);
      this.consecutiveErrors++;
      this.status = `Error: ${err.message || 'Unknown'}`;
      if (this.overlayApp && this.overlayApp.actionDock && typeof this.overlayApp.actionDock.setTrueAiTelemetry === 'function') {
        this.overlayApp.actionDock.setTrueAiTelemetry(this.getTelemetry());
      }
    } finally {
      this.latencyMs = Date.now() - cycleStartTime;
      this.isCycleBusy = false;
      this.lastCaptureTime = Date.now();
    }
  }

  getTelemetry() {
    const swarmSize = (this.overlayApp && this.overlayApp.companionManager && this.overlayApp.companionManager.companions)
      ? this.overlayApp.companionManager.companions.size
      : 1;

    return {
      isRunning: this.isRunning,
      cadenceSeconds: this.cadenceSeconds,
      isAdaptiveCadence: this.isAdaptiveCadence,
      effectiveCadenceSeconds: this.getEffectiveCadence(),
      activityClass: this.currentActivity,
      activityConfidence: this.activityConfidence,
      saliencyScore: this.lastSaliency,
      requestsThisHour: this.requestsThisHour,
      maxRequestsPerHour: this.maxRequestsPerHour,
      tokensUsedToday: this.tokensUsedToday,
      maxTokensPerDay: this.maxTokensPerDay,
      estimatedCostUsd: Number(this.estimatedCostUsd.toFixed(6)),
      latencyMs: this.latencyMs,
      consecutiveErrors: this.consecutiveErrors,
      swarmSize,
      status: this.status,
      lastDecision: this.lastDecision
    };
  }
}

if (typeof module !== 'undefined') {
  module.exports = { TrueAiEngine };
}

