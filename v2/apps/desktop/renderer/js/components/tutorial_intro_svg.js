/**
 * GhostNShell 2.0 — Interactive Tutorial / Intro Animated SVG & Pop-Out Demo (`tutorial_intro_svg.js`)
 *
 * 5-Beat Vector Choreography:
 * 1. Dormant Shell: Desaturated mech shell resting inside miniature mock screen frame
 * 2. Ghost Drift & Double-Take: Unbound spirit floats in, pauses with widened eyes
 * 3. Cockpit Dive & Radial Sync Pulse: Ghost dives into cockpit, #37B396 teal sync wave powers shell
 * 4. Screen Breakout ("Pop Out!"): Leaps outside the mock frame bezel (1.38x scale + parallax shadow)
 * 5. Scrubber Pills & Live "Pop Out Live!" CTA deploying GhostShell onto the desktop
 *
 * Strictly adheres to Zero Borders Policy (`border: none !important;`), Liquid-Glass surfaces, and Zero Emojis.
 */

import { icon } from '../icons.js';
import { callRpc, showToast } from '../rpc_client.js';

export function createTutorialIntroSvgMarkup(options = {}) {
  const isHero = options.isHero || false;

  return `
    <div class="tutorial-svg-container ${isHero ? 'tutorial-hero-mode' : 'tutorial-modal-mode'}" id="${options.id || 'tutorialIntroContainer'}">
      <div class="tutorial-card">
        ${!isHero ? `
          <div class="tutorial-header-bar">
            <div class="tutorial-brand-badge">
              <span class="tutorial-spark-icon">${icon('sparkles', 14)}</span>
              <span class="tutorial-badge-title">GhostShell · Pop-Out Hologram Tutorial</span>
            </div>
            <button class="tutorial-close-btn" id="tutorialBtnClose" title="Close tutorial">${icon('close', 14)}</button>
          </div>
        ` : `
          <div class="tutorial-hero-header">
            <div class="tutorial-brand-badge">
              <span class="tutorial-spark-icon">${icon('sparkles', 14)}</span>
              <span class="tutorial-badge-title">Digital Embodiment · Pop-Out Vector Architecture</span>
            </div>
          </div>
        `}

        <div class="tutorial-hero-description">
          <p class="tutorial-desc-text">
            Watch the spirit pilot deploy into the mech cockpit and <strong>break straight through the screen bezel</strong> into your live workspace!
          </p>
        </div>

        <!-- Outer Breakout Stage (overflow: visible ensures pop-out leaps over screen bezel) -->
        <div class="tutorial-breakout-stage" id="tutorialStageViewport">
          <!-- Mock Screen Frame Card -->
          <div class="mock-device-frame" id="mockDeviceFrame">
            <div class="mock-device-status-bar">
              <span class="mock-dot mock-dot-red"></span>
              <span class="mock-dot mock-dot-yellow"></span>
              <span class="mock-dot mock-dot-green"></span>
              <span class="mock-screen-title">GhostShell Studio v2.0.0</span>
            </div>

            <!-- Mock Inner Screen Content -->
            <div class="mock-screen-workspace">
              <div class="mock-content-row">
                <span class="mock-skeleton-pill" style="width: 34%;"></span>
                <span class="mock-skeleton-pill" style="width: 20%;"></span>
              </div>
              <div class="mock-content-row">
                <span class="mock-skeleton-pill" style="width: 48%;"></span>
              </div>
            </div>

            <!-- Miniature Pedestal Dock -->
            <div class="mock-pedestal-dock">
              <div class="mock-dock-glow"></div>
            </div>
          </div>

          <!-- Dynamic 5-Beat Animated SVG Entity Layer -->
          <div class="tutorial-svg-actor-root" id="tutorialActorRoot">
            <svg class="tutorial-actor-svg" viewBox="0 0 1038.69 1000" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="GhostShell Pop-Out Animation">
              <defs>
                <radialGradient id="v2RadialSyncPulseGrad" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stop-color="#7CE8D2" stop-opacity="0.95" />
                  <stop offset="60%" stop-color="#37B396" stop-opacity="0.65" />
                  <stop offset="100%" stop-color="#338F78" stop-opacity="0" />
                </radialGradient>
              </defs>

              <!-- Radial Teal Energy Sync Shockwave -->
              <circle class="radial-sync-ring" cx="519.34" cy="360" r="80" fill="url(#v2RadialSyncPulseGrad)" />

              <!-- Mech Shell Entity -->
              <g id="shell" class="shell-vector-group">
                <path id="cockpit" class="shell-cockpit-path" fill="#28292D" d="M764.68 293.69C764.68 337.97 710.37 376.35 631.03 395.24L631.03 428.69C631.03 490.38 581.03 540.38 519.34 540.38C457.66 540.38 407.66 490.38 407.66 428.69L407.66 395.24C328.31 376.35 274.01 337.97 274.01 293.69C274.01 262.69 300.64 234.58 343.84 214.02L343.84 219.75C387.62 198.49 450.05 185.2 519.34 185.2C588.64 185.2 651.07 198.49 694.85 219.75L694.85 214.02C738.05 234.58 764.68 262.69 764.68 293.69Z"/>
                <path id="body-band" class="shell-band-path" fill="#338F78" d="M837.72 591.03C847.48 699.67 791.76 805.11 691.82 864.46C586.72 926.87 451.97 926.87 346.87 864.46C246.93 805.11 191.21 699.67 200.97 591.03C214.49 742.86 351.87 862.17 519.34 862.17C686.82 862.17 824.2 742.86 837.72 591.03Z"/>
                <path id="body" class="shell-body-path" fill="#37B396" d="M792.44 290.3L835.68 574.19C836.69 580.83 837.45 587.46 837.97 594.08C826.05 747.37 687.95 868.31 519.34 868.31C350.74 868.31 212.63 747.37 200.71 594.08C201.23 587.46 202 580.83 203.01 574.19L246.25 290.3C252.59 248.62 289.33 212.08 343.84 187.05L343.84 219.75C303.94 239.13 279.53 265.12 279.53 293.69C279.53 333.9 327.87 368.99 399.68 387.73L399.68 388.15C400.54 388.15 401.38 388.23 402.2 388.38Q402.98 388.58 403.76 388.78C409.23 390.51 413.18 395.61 413.18 401.65L413.18 428.69C413.18 487.33 460.71 534.86 519.34 534.86C577.98 534.86 625.51 487.33 625.51 428.69L625.51 401.65C625.51 395.61 629.46 390.51 634.92 388.78Q635.71 388.58 636.49 388.38C637.31 388.23 638.15 388.15 639.01 388.15L639.01 387.73C710.82 368.99 759.16 333.9 759.16 293.69C759.16 265.12 734.75 239.13 694.85 219.75L694.85 187.05C749.36 212.08 786.09 248.62 792.44 290.3Z"/>
                <path id="shoulder-pads" class="shell-shoulders-path" fill="#37B396" d="M206.23 360.12C163.61 353.63 123.8 382.92 117.31 425.53C110.82 468.15 140.11 507.96 182.73 514.45ZM832.46 360.12C875.07 353.63 914.88 382.92 921.38 425.53C927.87 468.15 898.58 507.96 855.96 514.45Z"/>
                <path id="arms" class="shell-arms-path" fill="#37B396" d="M179.95 541.96L140.08 674.27C134.25 673.41 128.15 673.67 122.07 675.22C97.51 681.47 82.67 706.45 88.93 731.01L96.98 762.63C97.98 766.57 99.47 770.26 101.36 773.65C96.34 796.7 75.82 813.97 51.26 813.97C22.95 813.97 0 791.01 0 762.7C0 760.4 0.15 758.13 0.45 755.9C11.89 659.79 46.98 568.16 102.39 489.15C118.26 517.26 146.62 537.38 179.95 541.96ZM112.71 724.95C109.81 713.53 116.71 701.91 128.13 699C139.55 696.09 151.17 703 154.08 714.42L162.13 746.03C165.04 757.46 158.14 769.07 146.71 771.98C135.29 774.89 123.67 767.99 120.77 756.57ZM858.74 541.96L898.61 674.27C904.44 673.41 910.54 673.67 916.62 675.22C941.18 681.47 956.02 706.45 949.76 731.01L941.71 762.63C940.71 766.57 939.22 770.26 937.33 773.65C942.35 796.7 962.87 813.97 987.42 813.97C1015.74 813.97 1038.69 791.01 1038.69 762.7C1038.69 760.4 1038.54 758.13 1038.24 755.9C1026.8 659.79 991.71 568.16 936.3 489.15C920.43 517.26 892.06 537.38 858.74 541.96ZM925.97 724.95C928.88 713.53 921.98 701.91 910.56 699C899.14 696.09 887.52 703 884.61 714.42L876.56 746.03C873.65 757.46 880.55 769.07 891.97 771.98C903.4 774.89 915.01 767.99 917.92 756.57Z"/>
                <path id="legs" class="shell-legs-path" fill="#37B396" d="M286.77 855.55C300.7 867.26 315.76 878.01 331.88 887.65C360.93 905.02 392.07 917.98 424.23 926.51L424.23 927.83L411.08 966.13C403.98 986.78 384.34 1000.47 362.51 999.99C340.68 999.5 321.67 984.95 315.5 964L286.77 866.47L286.77 855.55ZM751.92 855.55C737.99 867.26 722.93 878.01 706.81 887.65C677.76 905.02 646.62 917.98 614.46 926.51L614.46 927.83L627.61 966.13C634.71 986.78 654.35 1000.47 676.18 999.99C698.01 999.5 717.02 984.95 723.19 964L751.92 866.47L751.92 855.55Z"/>
              </g>

              <!-- Unbound Spirit Pilot Entity -->
              <g id="ghost" class="ghost-vector-group">
                <path id="ghost-body" fill="#FEFEFE" d="M371.46 147.89C371.46 66.21 437.67 0 519.34 0C601.02 0 667.23 66.21 667.23 147.89L667.23 322.78C667.23 337.69 656.52 349.78 643.3 349.78C615.07 349.78 615.07 312.96 586.85 312.96C553.09 312.96 553.09 374.32 519.34 374.32C485.59 374.32 485.59 312.96 451.84 312.96C423.62 312.96 423.62 349.78 395.39 349.78C382.17 349.78 371.46 337.69 371.46 322.78Z"/>
                <path id="ghost-eyes" class="ghost-eyes-path" fill="#28292D" d="M444.11 134.7C444.11 122.83 453.73 113.22 465.59 113.22C477.45 113.22 487.07 122.83 487.07 134.7L487.07 163.78C487.07 175.64 477.45 185.26 465.59 185.26C453.73 185.26 444.11 175.64 444.11 163.78ZM551.62 134.7C551.62 122.83 561.24 113.22 573.1 113.22C584.96 113.22 594.58 122.83 594.58 134.7L594.58 163.78C594.58 175.64 584.96 185.26 573.1 185.26C561.24 185.26 551.62 175.64 551.62 163.78Z"/>
              </g>
            </svg>

            <!-- Holographic Breakout Speech Pill -->
            <div class="tutorial-breakout-badge" id="breakoutBadge">
              <span>Pop Out! Active Desktop Overlay</span>
            </div>
          </div>
        </div>

        <!-- Scrubber Bar & Live Overlay CTA Action -->
        <div class="tutorial-control-bar">
          <div class="tutorial-scrubber-group">
            <button class="tutorial-scrubber-pill active" data-beat="0" id="btnScrubLoop" title="Play Full 5-Beat Storyboard">
              ${icon('play', 12)} Auto Storyboard
            </button>
            <button class="tutorial-scrubber-pill" data-beat="1" id="btnScrubDrift" title="Beat 1: Unbound Ghost Drift & Double-Take">
              1. Drift In
            </button>
            <button class="tutorial-scrubber-pill" data-beat="2" id="btnScrubSuit" title="Beat 2: Cockpit Dive & Radial Sync">
              2. Suit Up
            </button>
            <button class="tutorial-scrubber-pill" data-beat="3" id="btnScrubPop" title="Beat 3: Physical Screen Breakout">
              3. Pop Out!
            </button>
          </div>

          <div class="tutorial-cta-group">
            <button class="tutorial-cta-popout" id="btnPopOutLive" title="Immediately deploy GhostShell onto OS screen overlay">
              ${icon('zap', 14)} Pop Out Live!
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

export class TutorialIntroController {
  constructor(rootElement, options = {}) {
    this.root = rootElement;
    this.options = options || {};
    this.currentBeat = 0;
    this.loopInterval = null;
    this._bindEvents();
    this.setBeat(0);
  }

  setBeat(beat) {
    this.currentBeat = beat;
    this.clearTimers();

    const stageEl = this.root ? this.root.querySelector('#tutorialStageViewport') : null;
    const scrubberBtns = this.root ? this.root.querySelectorAll('.tutorial-scrubber-pill') : [];

    scrubberBtns.forEach((btn) => {
      const b = parseInt(btn.dataset.beat, 10);
      if (b === beat) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    if (!stageEl) return;

    stageEl.classList.remove('beat-1', 'beat-2', 'beat-3', 'beat-loop');

    if (beat === 1) {
      stageEl.classList.add('beat-1');
    } else if (beat === 2) {
      stageEl.classList.add('beat-2');
    } else if (beat === 3) {
      stageEl.classList.add('beat-3');
    } else {
      stageEl.classList.add('beat-loop');
      this.loopInterval = setInterval(() => {
        stageEl.classList.remove('beat-loop');
        void stageEl.offsetWidth;
        stageEl.classList.add('beat-loop');
      }, 7200);
    }
  }

  clearTimers() {
    if (this.loopInterval) {
      clearInterval(this.loopInterval);
      this.loopInterval = null;
    }
  }

  async popOutLive() {
    try {
      // 1. Ensure live desktop overlay window is active and visible
      if (typeof window !== 'undefined' && window.ghostHost?.toggleOverlay) {
        try {
          const st = await window.ghostHost.getOverlayState?.();
          if (!st?.visible) {
            await window.ghostHost.toggleOverlay(true);
          }
        } catch (overlayErr) {
          console.warn('[TutorialIntro] Overlay activation error:', overlayErr);
        }
      }

      // 2. Inspect active companions to avoid duplicate spawning
      const snaps = await callRpc('engine.get_snapshots', {}).catch(() => ({ companions: [] }));
      const companions = snaps?.companions || [];
      const activeGhostShell = companions.find((c) => c.shell_id === 'ghostshell');
      const activeGhost = companions.find((c) => c.shell_id === 'ghostshell_ghost');

      if (activeGhostShell) {
        // Trigger deploy_into_shell action on existing mech
        await callRpc('ui.companion_control', {
          companion_id: activeGhostShell.id,
          command: 'set_action',
          action: 'deploy_into_shell',
          duration_secs: 4.5,
        });
        showToast('GhostShell: Radial deploy sync active!');
      } else if (activeGhost) {
        // Metamorphose existing unbound ghost into ghostshell
        await callRpc('ui.companion_control', {
          companion_id: activeGhost.id,
          command: 'set_action',
          action: 'deploy_into_shell',
          duration_secs: 4.5,
        });
        showToast('Ghost hopped into cockpit: GhostShell deployed!');
      } else {
        // Spawn new ghostshell companion
        const spawned = await callRpc('engine.spawn_companion', {
          shell_id: 'ghostshell',
          action: 'deploy_into_shell',
        });
        if (spawned?.companion_id != null) {
          await callRpc('ui.companion_control', {
            companion_id: spawned.companion_id,
            command: 'set_action',
            action: 'deploy_into_shell',
            duration_secs: 4.5,
          }).catch(() => {});
        }
        showToast('GhostShell popped out onto desktop overlay!');
      }
    } catch (err) {
      console.warn('[TutorialIntro] Live pop out error:', err);
      showToast(err.message || 'Pop out failed');
    }

    // 3. Dismiss modal if open
    if (typeof this.options?.onDismiss === 'function') {
      try {
        this.options.onDismiss();
      } catch (_) {}
    }
    const modalEl = this.root?.closest?.('.tutorial-modal-overlay') || (typeof document !== 'undefined' ? document.getElementById('tutorialIntroModalOverlayV2') : null);
    if (modalEl && modalEl.style.display !== 'none') {
      modalEl.style.display = 'none';
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('tutorial:dismiss', { bubbles: true }));
    }
  }

  _bindEvents() {
    if (!this.root) return;

    const scrubberBtns = this.root.querySelectorAll('.tutorial-scrubber-pill');
    scrubberBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const beat = parseInt(btn.dataset.beat, 10);
        this.setBeat(beat);
      });
    });

    const ctaBtn = this.root.querySelector('#btnPopOutLive');
    if (ctaBtn) {
      ctaBtn.addEventListener('click', () => this.popOutLive());
    }
  }

  destroy() {
    this.clearTimers();
  }
}

/**
 * Modal wrapper for replaying the tutorial intro anytime from the top bar.
 */
export class TutorialIntroSvgModal {
  constructor() {
    this.container = null;
    this.controller = null;
    this.isOpen = false;

    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      this.container = document.createElement('div');
      this.container.id = 'tutorialIntroModalOverlayV2';
      this.container.className = 'tutorial-modal-overlay';
      this.container.style.display = 'none';
      if (document.body && typeof document.body.appendChild === 'function') {
        document.body.appendChild(this.container);
      }
    }
  }

  show() {
    if (!this.container) return;
    this.isOpen = true;
    this.container.style.display = 'flex';
    this.container.innerHTML = createTutorialIntroSvgMarkup({ isHero: false, id: 'tutorialModalBody' });
    this.controller = new TutorialIntroController(this.container, {
      onDismiss: () => this.hide(),
    });

    const closeBtn = this.container.querySelector('#tutorialBtnClose');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.hide());
    }

    this.container.addEventListener('click', (e) => {
      if (e.target === this.container) {
        this.hide();
      }
    });
  }

  hide() {
    if (!this.container) return;
    this.isOpen = false;
    this.container.style.display = 'none';
    if (this.controller) {
      this.controller.destroy();
      this.controller = null;
    }
  }

  toggle() {
    if (this.isOpen) this.hide();
    else this.show();
  }
}
