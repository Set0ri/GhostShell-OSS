/**
 * GhostShell 2.0 — Custom Shell "Build" Studio Modal Component & 4-View Designer
 * Milestone 2: 4-View Base Candidate Designer & Turnaround Review / Greenlight Workflow
 *
 * Strict Compliance:
 *  - Zero Borders Policy: border: none !important; across all cards, modals, buttons, inputs.
 *  - Liquid-Glass Surfaces: backdrop-filter: blur(24px) with soft ambient drop shadows.
 *  - Dual Bespoke Materiality: #1 Thermoptic Weave & #4 Satin Damascus Titanium.
 *  - 4 Canonical Views: perspective (3/4), front, side, back.
 *  - Formal State Machine: IDLE -> DRAFTING -> VALIDATING -> REVIEWED -> GREENLIT -> ACTIONS_GENERATED -> REGISTERED.
 */

const studioIcons = (typeof window !== 'undefined' && window.HudIcons)
  ? window.HudIcons : (typeof require !== 'undefined' ? require('./hud_icons.js') : null);

const CANONICAL_VIEWS = ['perspective', 'front', 'side', 'back'];
const CANONICAL_ACTIONS = ['idle', 'walk', 'jump', 'special'];

const ARCHETYPE_CHASSIS_OPTIONS = [
  { id: 'CYBER_SHINOBI', label: 'Cyber Shinobi', icon: 'zap', desc: 'Agile stealth chassis with holographic cowl and speed thrusters' },
  { id: 'CHIBI_SPIRIT', label: 'Chibi Spirit', icon: 'ghost', desc: 'Cute spherical floating wisp with gentle trailing bob' },
  { id: 'MECHA_COWL', label: 'Mecha Cowl', icon: 'shield', desc: 'Angular titanium armored plating with mechanical cowl' },
  { id: 'KAWAII_FAMILIAR', label: 'Kawaii Familiar', icon: 'cat', desc: 'Playful spirit familiar with feline ears and kinetic tail' },
  { id: 'HOODED_EXO', label: 'Hooded Exo', icon: 'cpu', desc: 'Sleek hooded stealth chassis with translucent particle mist' }
];

const SIGNATURE_AURA_PRESETS = [
  { hex: '#2DD4BF', label: 'Quantum Mint', name: 'teal' },
  { hex: '#A855F7', label: 'Arcane Violet', name: 'purple' },
  { hex: '#EF4444', label: 'Crimson Pulse', name: 'red' },
  { hex: '#38BDF8', label: 'Cyber Cyan', name: 'cyan' },
  { hex: '#F59E0B', label: 'Solar Amber', name: 'amber' },
  { hex: '#10B981', label: 'Emerald Core', name: 'emerald' }
];

const ACCESSORY_HEADWEAR_OPTIONS = [
  { id: 'none', label: 'None (Streamlined)' },
  { id: 'holo_visor', label: 'Holo-Visor' },
  { id: 'demon_horns', label: 'Energy Horns' },
  { id: 'straw_hat', label: 'Straw Hat' },
  { id: 'halo_disc', label: 'Aura Halo' },
  { id: 'cat_ears', label: 'Cyber Ears' },
  { id: 'headband', label: 'Flowing Band' }
];

const MATERIAL_FINISH_OPTIONS = [
  { id: 'SATIN_DAMASCUS', label: '#4 Satin Damascus', texture: '../../../assets/textures/satin_damascus.jpg' },
  { id: 'THERMOPTIC_TWILL', label: '#1 Thermoptic Twill', texture: '../../../assets/textures/thermoptic_weave.jpg' },
  { id: 'LIQUID_GLASS', label: 'Liquid Glass Core', texture: null },
  { id: 'MATTE_CERAMIC', label: 'Matte Ceramic', texture: null }
];

const OPTICS_EXPRESSIONS = [
  { id: 'SERENE_PURE_WHITE', label: 'Serene Glint (GhostShell)' },
  { id: 'CYBER_VISOR_LINE', label: 'Cyber Visor Slit' },
  { id: 'SPARKLE_STAR', label: 'Kawaii Sparkle' },
  { id: 'STOIC_SLIT', label: 'Stoic Focus' }
];

let _buildStudioTimestampSeq = 0;

class BuildStudioModalComponent {
  constructor(app = null, options = {}) {
    this.app = app;
    this.options = options;
    this.status = 'IDLE'; // IDLE, DRAFTING, VALIDATING, REVIEWED, GREENLIT, ACTIONS_GENERATED, REGISTERED
    this.activeStep = 1; // 1 = Base Designer, 2 = Turnaround Review, 3 = Actions & Register
    this.activeView = 'perspective'; // perspective, front, side, back
    this.candidate = null;
    this.actions = null;
    this.views = { perspective: null, front: null, side: null, back: null };
    this.isTurntableActive = false;
    this.turntableTimer = null;
    this.validationError = null;
    this.container = null;

    this._initDomContainer();
  }

  _initDomContainer() {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return;
    let overlay = document.getElementById('studioModalOverlay') || document.getElementById('customShellStudioOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'studioModalOverlay';
      overlay.className = 'studio-modal-overlay custom-shell-studio-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-labelledby', 'studioTitle');
      overlay.style.display = 'none';
      if (document.body && typeof document.body.appendChild === 'function') {
        document.body.appendChild(overlay);
      }
    }
    this.container = overlay;
  }

  initDraft(initialParams = {}) {
    this.status = 'DRAFTING';
    this.activeStep = 1;
    this.activeView = 'perspective';
    this.validationError = null;

    const baseName = initialParams.name !== undefined ? initialParams.name : 'Nova Phantom';
    this.candidate = {
      name: baseName,
      shortName: initialParams.shortName || (baseName ? String(baseName).trim().split(/\s+/)[0] : 'Nova'),
      category: initialParams.category || 'Procedural Vector',
      movementArchetype: initialParams.movementArchetype || 'energetic',
      quote: initialParams.quote || 'Calibrating quantum core. Let us explore the desktop!',
      bio: initialParams.bio || 'Custom bespoke shell synthesized in GhostShell Build Studio.',
      archetype: initialParams.archetype || 'CYBER_SHINOBI',
      aura: initialParams.aura || '#2DD4BF',
      baseColor: initialParams.baseColor || '#38BDF8',
      accentColor: initialParams.accentColor || '#818CF8',
      hairStyle: initialParams.hairStyle || 'spiky_cyber',
      outfit: initialParams.outfit || 'stealth_nanoweave',
      accessories: initialParams.accessories || 'holo_visor',
      materialFinish: initialParams.materialFinish || 'SATIN_DAMASCUS',
      optics: initialParams.optics || 'SERENE_PURE_WHITE',
      scale: initialParams.scale || 1.0,
      views: {
        perspective: initialParams.views?.perspective || null,
        front: initialParams.views?.front || null,
        side: initialParams.views?.side || null,
        back: initialParams.views?.back || null
      }
    };

    // If initial views not provided, generate procedural SVGs
    this._recomputeAllViews();
    this.views = this.candidate.views;
    return this.candidate;
  }

  setActiveView(view) {
    if (!CANONICAL_VIEWS.includes(view)) {
      throw new Error(`Invalid view: ${view}. Must be one of: ${CANONICAL_VIEWS.join(', ')}`);
    }
    this.activeView = view;
    this._updateActiveViewUi();
  }

  setStep(stepNumber) {
    if (stepNumber === 2) {
      const val = this.validateCandidate();
      if (!val.valid) {
        this.validationError = val.error;
        this._renderValidationError();
        return;
      }
    }
    this.activeStep = stepNumber;
    this.render();
  }

  updateParam(key, value) {
    if (!this.candidate) this.initDraft();
    this.candidate[key] = value;
    if (key === 'name' && !this.candidate.shortName) {
      this.candidate.shortName = String(value).trim().split(/\s+/)[0];
    }
    // Any mutation resets state to DRAFTING
    this.status = 'DRAFTING';
    this._recomputeAllViews();
    this._updateActiveViewUi();
  }

  updateLayer(key, value) {
    this.updateParam(key, value);
  }

  _recomputeAllViews() {
    if (!this.candidate) return;
    for (const v of CANONICAL_VIEWS) {
      this.candidate.views[v] = this.renderCandidateSvg(this.candidate, v, { width: 256, height: 256 });
    }
    this.views = this.candidate.views;
  }

  validateCandidate() {
    this.status = 'VALIDATING';
    if (!this.candidate) {
      this.status = 'DRAFTING';
      return { valid: false, error: 'Candidate has not been initialized' };
    }
    const name = String(this.candidate.name || '').trim();
    if (!name || name.length < 2) {
      this.status = 'DRAFTING';
      return { valid: false, error: 'Candidate name must be at least 2 non-whitespace characters' };
    }
    if (name.length > 40) {
      this.status = 'DRAFTING';
      return { valid: false, error: 'Candidate name cannot exceed 40 characters' };
    }
    for (const v of CANONICAL_VIEWS) {
      if (!this.candidate.views || !this.candidate.views[v]) {
        this.status = 'DRAFTING';
        return { valid: false, error: `Missing required canonical view: ${v}` };
      }
    }
    this.status = 'REVIEWED'; // maps to REVIEW_READY
    this.validationError = null;
    return { valid: true };
  }

  greenlightCandidate() {
    const val = this.validateCandidate();
    if (!val.valid) {
      throw new Error(`Cannot greenlight invalid candidate: ${val.error}`);
    }
    this.status = 'GREENLIT';
    if (this.candidate) {
      this.candidate.isGreenlit = true;
    }
    this._updateStatusBadge();
    return { status: 'GREENLIT', candidate: this.candidate };
  }

  generateActions(generatorFn = null) {
    if (this.status !== 'GREENLIT') {
      throw new Error(`Action generation requires status GREENLIT (current: ${this.status})`);
    }
    if (typeof generatorFn === 'function') {
      this.actions = generatorFn(this.candidate);
    } else {
      // Default procedural minimal GIF89a fallback for tests & instant preview
      const fallbackGif = 'data:image/gif;base64,R0lGODlhIAAgAPAAAAAAAAAAACH5BAEAAAAALAAAAAAgACAAAAJPhI+py+0Po5y02ouz3rz7D4biSJbmiabqyrbuC8fyTNf2jef6zvf+DwwKh8Si8YhMKpfMpvOJTKpMzqp1yux2vd9wV2wum8/otHrNbrvf8Lg8LgAAOw==';
      this.actions = {
        idle: fallbackGif,
        walk: fallbackGif,
        jump: fallbackGif,
        special: fallbackGif
      };
    }
    this.status = 'ACTIONS_GENERATED';
    this._updateStatusBadge();
    return this.actions;
  }

  registerShell(registryTarget = null, persistFn = null) {
    if (this.status !== 'ACTIONS_GENERATED') {
      throw new Error(`Registration requires ACTIONS_GENERATED status (current: ${this.status})`);
    }
    const ts = Date.now() + (++_buildStudioTimestampSeq);
    const id = `custom_${ts}_shimeji`;
    const newShell = {
      id,
      name: this.candidate.name,
      shortName: this.candidate.shortName || this.candidate.name.split(/\s+/)[0],
      series: 'Custom Builds',
      category: this.candidate.category || 'Procedural Vector',
      aura: this.candidate.aura,
      views: this.candidate.views,
      actions: this.actions,
      isCustom: true,
      created_at: new Date(ts).toISOString()
    };

    if (Array.isArray(registryTarget)) {
      registryTarget.push(newShell);
    } else if (this.app && Array.isArray(this.app.companions)) {
      this.app.companions.push(newShell);
    }

    if (typeof persistFn === 'function') {
      persistFn(newShell);
    } else if (this.app && typeof this.app.saveSetting === 'function') {
      const existing = (this.app.settings && Array.isArray(this.app.settings.custom_shells))
        ? this.app.settings.custom_shells
        : [];
      existing.push(newShell);
      this.app.saveSetting('custom_shells', existing);
    }

    this.status = 'REGISTERED';
    this._updateStatusBadge();
    return newShell;
  }

  show(initialParams = {}) {
    if (!this.candidate) {
      this.initDraft(initialParams);
    }
    this._initDomContainer();
    if (this.container) {
      this.container.style.display = 'flex';
      this.render();
    }
  }

  open(initialParams = {}) {
    this.show(initialParams);
  }

  hide() {
    this.stopTurntable();
    if (this.container) {
      this.container.style.display = 'none';
    }
  }

  close() {
    this.hide();
  }

  toggle() {
    if (!this.container || this.container.style.display === 'none') {
      this.show();
    } else {
      this.hide();
    }
  }

  startTurntable() {
    this.isTurntableActive = true;
    let idx = CANONICAL_VIEWS.indexOf(this.activeView);
    if (idx < 0) idx = 0;
    this.turntableTimer = setInterval(() => {
      idx = (idx + 1) % CANONICAL_VIEWS.length;
      this.setActiveView(CANONICAL_VIEWS[idx]);
    }, 1200);
  }

  stopTurntable() {
    this.isTurntableActive = false;
    if (this.turntableTimer) {
      clearInterval(this.turntableTimer);
      this.turntableTimer = null;
    }
  }

  toggleTurntable() {
    if (this.isTurntableActive) this.stopTurntable();
    else this.startTurntable();
  }

  renderCandidateSvg(c, view = 'perspective', opts = { width: 256, height: 256 }) {
    const aura = c.aura || '#2DD4BF';
    const baseCol = c.baseColor || '#1E293B';
    const accentCol = c.accentColor || '#38BDF8';
    const arch = c.archetype || 'CYBER_SHINOBI';
    const acc = c.accessories || 'holo_visor';
    const finish = c.materialFinish || 'SATIN_DAMASCUS';
    const optics = c.optics || 'SERENE_PURE_WHITE';

    let eyeLeftX = 114, eyeRightX = 142, eyeY = 96, eyeVisible = true;
    let headShiftX = 0, visorShiftX = 0;
    let showBackLayers = false;

    if (view === 'perspective') {
      headShiftX = 6;
      visorShiftX = 8;
      eyeLeftX = 118;
      eyeRightX = 146;
    } else if (view === 'front') {
      headShiftX = 0;
      visorShiftX = 0;
      eyeLeftX = 114;
      eyeRightX = 142;
    } else if (view === 'side') {
      headShiftX = 14;
      visorShiftX = 20;
      eyeLeftX = 146;
      eyeRightX = -999;
    } else if (view === 'back') {
      headShiftX = 0;
      visorShiftX = 0;
      eyeVisible = false;
      showBackLayers = true;
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="${opts.width}" height="${opts.height}">
  <defs>
    <filter id="auraGlow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="8" result="blur"/>
      <feComposite in="SourceGraphic" in2="blur" operator="over"/>
    </filter>
    <radialGradient id="auraDiscGrad" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${aura}" stop-opacity="0.85"/>
      <stop offset="60%" stop-color="${aura}" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="${aura}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="chassisGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${baseCol}"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </linearGradient>
    <linearGradient id="accentGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${accentCol}"/>
      <stop offset="100%" stop-color="${aura}"/>
    </linearGradient>
    <pattern id="twillPattern" width="16" height="16" patternUnits="userSpaceOnUse">
      <path d="M0 8 L8 0 M8 16 L16 8 M0 16 L16 0" stroke="rgba(255,255,255,0.12)" stroke-width="1.2"/>
    </pattern>
    <pattern id="damascusPattern" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M0 16 Q8 4 16 16 T32 16" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
      <path d="M0 24 Q8 12 16 24 T32 24" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="1"/>
    </pattern>
  </defs>

  <!-- 1. Ground Contact Shadow & Aura Dais -->
  <ellipse cx="128" cy="226" rx="54" ry="12" fill="url(#auraDiscGrad)"/>
  <ellipse cx="128" cy="227" rx="36" ry="7" fill="rgba(0,0,0,0.55)"/>

  <!-- 2. Rear Elements (Cape / Wings / Flow) -->
  ${(showBackLayers || view === 'perspective') ? `
    <path d="M88 140 C80 190 70 215 96 220 C128 225 128 215 160 220 C186 215 176 190 168 140 Z" fill="${baseCol}" opacity="0.95"/>
    <path d="M128 140 L128 215" stroke="${aura}" stroke-width="2" opacity="0.6"/>
  ` : ''}

  <!-- 3. Chassis Torso & Limbs -->
  <g class="chassis-body">
    ${arch === 'CHIBI_SPIRIT' ? `
      <path d="M84 150 C70 195 86 222 128 222 C170 222 186 195 172 150 C160 135 96 135 84 150 Z" fill="url(#chassisGrad)"/>
      <ellipse cx="${128 + headShiftX * 0.5}" cy="175" rx="14" ry="14" fill="${aura}" opacity="0.85" filter="url(#auraGlow)"/>
    ` : arch === 'MECHA_COWL' ? `
      <polygon points="${90 + headShiftX * 0.4},145 ${166 + headShiftX * 0.4},145 156,215 100,215" fill="url(#chassisGrad)"/>
      <path d="M102 155 L154 155 L144 205 L112 205 Z" fill="${accentCol}" opacity="0.3"/>
      <polygon points="76,142 94,136 96,165 74,160" fill="url(#accentGrad)"/>
      <polygon points="180,142 162,136 160,165 182,160" fill="url(#accentGrad)"/>
    ` : arch === 'KAWAII_FAMILIAR' ? `
      <ellipse cx="${128 + headShiftX * 0.3}" cy="180" rx="36" ry="34" fill="url(#chassisGrad)"/>
      <path d="M96 190 C60 180 50 140 70 125 C80 115 85 130 75 145 C65 160 85 180 102 185 Z" fill="url(#accentGrad)"/>
    ` : arch === 'HOODED_EXO' ? `
      <polygon points="${92 + headShiftX * 0.5},140 ${164 + headShiftX * 0.5},140 152,216 104,216" fill="url(#chassisGrad)"/>
      <polygon points="128,146 148,168 128,210 108,168" fill="url(#accentGrad)" opacity="0.6"/>
    ` : `
      <!-- Cyber Shinobi / Default Silhouette -->
      <path d="M88 142 C78 185 86 218 128 218 C170 218 178 185 168 142 Z" fill="url(#chassisGrad)"/>
      <path d="M106 142 L128 206 L150 142" stroke="${aura}" stroke-width="2.5" fill="none" opacity="0.8"/>
    `}
  </g>

  <!-- 4. Head & Mask Unit -->
  <g class="chassis-head" transform="translate(${headShiftX}, 0)">
    <ellipse cx="128" cy="96" rx="44" ry="40" fill="url(#chassisGrad)"/>
    ${finish === 'SATIN_DAMASCUS' ? `<ellipse cx="128" cy="96" rx="44" ry="40" fill="url(#damascusPattern)"/>` : ''}
    ${finish === 'THERMOPTIC_TWILL' ? `<ellipse cx="128" cy="96" rx="44" ry="40" fill="url(#twillPattern)"/>` : ''}
    <path d="M98 72 Q128 62 158 72" stroke="rgba(255,255,255,0.45)" stroke-width="2" stroke-linecap="round" fill="none"/>

    <!-- 5. Optics / Eyes Layer -->
    ${eyeVisible ? `
      <g class="optics-eyes">
        ${optics === 'CYBER_VISOR_LINE' ? `
          <rect x="${102 + visorShiftX}" y="92" width="${view === 'side' ? 36 : 52}" height="8" rx="4" fill="${aura}" filter="url(#auraGlow)"/>
          <line x1="${104 + visorShiftX}" y1="96" x2="${(view === 'side' ? 136 : 152) + visorShiftX}" y2="96" stroke="#FFFFFF" stroke-width="1.5"/>
        ` : optics === 'SPARKLE_STAR' ? `
          <circle cx="${eyeLeftX}" cy="${eyeY}" r="6" fill="${aura}"/>
          <polygon points="${eyeLeftX},${eyeY - 4} ${eyeLeftX + 1.5},${eyeY} ${eyeLeftX},${eyeY + 4} ${eyeLeftX - 1.5},${eyeY}" fill="#FFFFFF"/>
          ${eyeRightX > 0 ? `
            <circle cx="${eyeRightX}" cy="${eyeY}" r="6" fill="${aura}"/>
            <polygon points="${eyeRightX},${eyeY - 4} ${eyeRightX + 1.5},${eyeY} ${eyeRightX},${eyeY + 4} ${eyeRightX - 1.5},${eyeY}" fill="#FFFFFF"/>
          ` : ''}
        ` : optics === 'STOIC_SLIT' ? `
          <polygon points="${eyeLeftX - 7},${eyeY - 2} ${eyeLeftX + 7},${eyeY + 1} ${eyeLeftX + 5},${eyeY + 3} ${eyeLeftX - 7},${eyeY}" fill="${aura}"/>
          ${eyeRightX > 0 ? `
            <polygon points="${eyeRightX - 7},${eyeY + 1} ${eyeRightX + 7},${eyeY - 2} ${eyeRightX + 7},${eyeY} ${eyeRightX - 5},${eyeY + 3}" fill="${aura}"/>
          ` : ''}
        ` : `
          <ellipse cx="${eyeLeftX}" cy="${eyeY}" rx="4.5" ry="6" fill="#FFFFFF" filter="url(#auraGlow)"/>
          ${eyeRightX > 0 ? `
            <ellipse cx="${eyeRightX}" cy="${eyeY}" rx="${view === 'perspective' ? 3.5 : 4.5}" ry="6" fill="#FFFFFF" filter="url(#auraGlow)"/>
          ` : ''}
        `}
      </g>
    ` : `
      <rect x="116" y="88" width="24" height="12" rx="3" fill="#0A0F1D" stroke="${aura}" stroke-width="1.5"/>
      <line x1="122" y1="91" x2="122" y2="97" stroke="${aura}" stroke-width="1.5"/>
      <line x1="128" y1="91" x2="128" y2="97" stroke="${aura}" stroke-width="1.5"/>
      <line x1="134" y1="91" x2="134" y2="97" stroke="${aura}" stroke-width="1.5"/>
    `}

    <!-- 6. Accessories / Headwear Layer -->
    ${acc === 'holo_visor' ? `
      <path d="M88 90 Q128 82 168 90 L164 104 Q128 98 92 104 Z" fill="${aura}" fill-opacity="0.38" stroke="${aura}" stroke-width="1.5"/>
    ` : acc === 'demon_horns' ? `
      <path d="M100 66 C90 40 76 30 82 22 C92 34 104 48 106 64 Z" fill="url(#accentGrad)"/>
      <path d="M156 66 C166 40 180 30 174 22 C164 34 152 48 150 64 Z" fill="url(#accentGrad)"/>
    ` : acc === 'straw_hat' ? `
      <ellipse cx="128" cy="64" rx="58" ry="14" fill="#D97706"/>
      <path d="M102 62 Q128 36 154 62 Z" fill="#F59E0B"/>
      <line x1="102" y1="62" x2="154" y2="62" stroke="#DC2626" stroke-width="3"/>
    ` : acc === 'halo_disc' ? `
      <ellipse cx="128" cy="40" rx="34" ry="9" fill="none" stroke="${aura}" stroke-width="3" filter="url(#auraGlow)"/>
    ` : acc === 'cat_ears' ? `
      <polygon points="94,68 84,36 112,54" fill="url(#accentGrad)"/>
      <polygon points="162,68 172,36 144,54" fill="url(#accentGrad)"/>
    ` : acc === 'headband' ? `
      <rect x="86" y="70" width="84" height="8" rx="2" fill="${accentCol}"/>
      <circle cx="128" cy="74" r="5" fill="${aura}"/>
    ` : ''}
  </g>
</svg>`;

    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }

  render() {
    if (!this.container) return;
    if (!this.candidate) this.initDraft();

    const c = this.candidate;
    const isStep1 = this.activeStep === 1;
    const isGreenlit = this.status === 'GREENLIT' || this.status === 'ACTIONS_GENERATED' || this.status === 'REGISTERED';

    this.container.innerHTML = `
      <div class="custom-shell-studio-card studio-container-card" id="studioContainerCard">
        <!-- Header -->
        <div class="studio-header">
          <div class="studio-title-group">
            <h2 class="studio-title" id="studioTitle">GhostShell Build Studio</h2>
            <div class="studio-step-indicators">
              <button type="button" class="studio-step-pill ${isStep1 ? 'active' : ''}" id="btnStep1Pill">1. Base Views</button>
              <button type="button" class="studio-step-pill ${!isStep1 ? 'active' : ''}" id="btnStep2Pill">2. Turnaround Review</button>
            </div>
            <span class="studio-status-badge" id="studioStatusBadge" data-studio-status="${this.status}">${this.status}</span>
          </div>
          <button type="button" class="studio-close-btn" id="btnCloseStudio" aria-label="Close Studio" title="Close Studio">
            <svg class="hud-svg-icon" data-shell-icon="close" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
            </svg>
          </button>
        </div>

        <!-- Diagnostic error box if present -->
        <div class="studio-diagnostic-box" id="studioDiagnosticBox" style="${this.validationError ? 'display: block;' : 'display: none;'}">
          ${this.validationError || ''}
        </div>

        <!-- Body Split -->
        <div class="studio-body">
          ${isStep1 ? `
            <!-- Left Deck: Viewport & Canonical Switcher -->
            <div class="studio-viewport-deck studio-left-deck">
              <!-- Canonical Views Tab Bar -->
              <div class="studio-view-tabs" id="studioViewTabs" role="tablist" aria-label="Canonical Views">
                <button type="button" class="studio-view-tab ${this.activeView === 'perspective' ? 'active' : ''}" id="tabViewPerspective" data-view="perspective" role="tab" aria-selected="${this.activeView === 'perspective'}">3/4 View</button>
                <button type="button" class="studio-view-tab ${this.activeView === 'front' ? 'active' : ''}" id="tabViewFront" data-view="front" role="tab" aria-selected="${this.activeView === 'front'}">Front</button>
                <button type="button" class="studio-view-tab ${this.activeView === 'side' ? 'active' : ''}" id="tabViewSide" data-view="side" role="tab" aria-selected="${this.activeView === 'side'}">Side</button>
                <button type="button" class="studio-view-tab ${this.activeView === 'back' ? 'active' : ''}" id="tabViewBack" data-view="back" role="tab" aria-selected="${this.activeView === 'back'}">Back</button>
              </div>

              <!-- Hero Viewport -->
              <div class="studio-hero-viewport" id="studioHeroViewport">
                <img src="${this.views[this.activeView]}" class="studio-hero-img" id="heroViewportImg" alt="Candidate View ${this.activeView}" />
                <div class="studio-turntable-indicator" id="turntableIndicator">
                  <button type="button" class="studio-step-pill" id="btnToggleTurntable">
                    ${this.isTurntableActive ? '↻ Turntable: ON' : '↻ Turntable: OFF'}
                  </button>
                </div>
              </div>

              <!-- Synced Thumbnail Row -->
              <div class="synced-views-thumbnail-row">
                ${CANONICAL_VIEWS.map(v => `
                  <div class="view-thumb-card ${this.activeView === v ? 'active' : ''}" data-view="${v}">
                    <span class="view-thumb-badge">${v === 'perspective' ? '3/4' : v}</span>
                    <img src="${this.views[v]}" class="view-thumb-img" alt="${v} thumb" />
                  </div>
                `).join('')}
              </div>
            </div>

            <!-- Right Deck: Parametric Customization Stack -->
            <div class="studio-controls-deck studio-right-deck">
              <div class="studio-form-group">
                <label class="studio-form-label" for="inputShellName">Shell Designation Name</label>
                <input type="text" class="studio-glass-input meta-input" id="inputShellName" value="${c.name}" maxlength="40" placeholder="e.g. Nova Shinobi" />
                <span class="studio-validation-hint" id="nameValidationHint">2 to 40 characters</span>
              </div>

              <div class="studio-form-group">
                <label class="studio-form-label" for="selectArchetype">Chassis Archetype</label>
                <select class="studio-glass-select meta-select" id="selectArchetype">
                  ${ARCHETYPE_CHASSIS_OPTIONS.map(opt => `
                    <option value="${opt.id}" ${c.archetype === opt.id ? 'selected' : ''}>${opt.label} — ${opt.desc}</option>
                  `).join('')}
                </select>
              </div>

              <div class="studio-form-row" style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                <div class="studio-form-group">
                  <label class="studio-form-label" for="inputBaseColor">Base Color</label>
                  <input type="color" class="studio-color-picker meta-input" id="inputBaseColor" value="${c.baseColor}" style="height: 36px; padding: 2px;" />
                </div>
                <div class="studio-form-group">
                  <label class="studio-form-label" for="inputAccentColor">Accent Color</label>
                  <input type="color" class="studio-color-picker meta-input" id="inputAccentColor" value="${c.accentColor}" style="height: 36px; padding: 2px;" />
                </div>
              </div>

              <div class="studio-form-group">
                <label class="studio-form-label" for="inputSignatureAura">Signature Aura</label>
                <div class="color-pills-row" style="margin-bottom: 6px;">
                  ${SIGNATURE_AURA_PRESETS.map(p => `
                    <button type="button" class="color-dot-btn ${c.aura === p.hex ? 'active' : ''}" data-aura="${p.hex}" style="background-color: ${p.hex}; --dot-color: ${p.hex};" title="${p.label}"></button>
                  `).join('')}
                </div>
                <input type="color" class="studio-color-picker meta-input" id="inputSignatureAura" value="${c.aura}" style="height: 32px; padding: 2px; width: 100%;" />
              </div>

              <div class="studio-form-group">
                <label class="studio-form-label" for="selectAccessories">Accessory / Headwear</label>
                <select class="studio-glass-select meta-select" id="selectAccessories">
                  ${ACCESSORY_HEADWEAR_OPTIONS.map(opt => `
                    <option value="${opt.id}" ${c.accessories === opt.id ? 'selected' : ''}>${opt.label}</option>
                  `).join('')}
                </select>
              </div>

              <div class="studio-form-group">
                <label class="studio-form-label" for="selectFinish">Material Finish</label>
                <select class="studio-glass-select meta-select" id="selectFinish">
                  ${MATERIAL_FINISH_OPTIONS.map(opt => `
                    <option value="${opt.id}" ${c.materialFinish === opt.id ? 'selected' : ''}>${opt.label}</option>
                  `).join('')}
                </select>
              </div>
            </div>
          ` : `
            <!-- Step 2: Turnaround Review Gallery & Greenlight Gate -->
            <div class="turnaround-review-stage" id="turnaroundReviewStage" style="grid-column: 1 / -1; display: flex; flex-direction: column; gap: 16px;">
              <div class="studio-turnaround-card turnaround-card turnaround-grid-4view" id="studioTurnaroundDeck">
                <div class="turnaround-slot" id="viewSlotPerspective" data-slot="perspective" data-view="perspective">
                  <span class="slot-label turnaround-slot-badge">3/4 Hero</span>
                  <div class="slot-preview" id="previewPerspective">
                    <img src="${this.views.perspective}" class="turnaround-thumb-img" alt="3/4 Hero" />
                  </div>
                </div>
                <div class="turnaround-slot" id="viewSlotFront" data-slot="front" data-view="front">
                  <span class="slot-label turnaround-slot-badge">Front</span>
                  <div class="slot-preview" id="previewFront">
                    <img src="${this.views.front}" class="turnaround-thumb-img" alt="Front View" />
                  </div>
                </div>
                <div class="turnaround-slot" id="viewSlotSide" data-slot="side" data-view="side">
                  <span class="slot-label turnaround-slot-badge">Side</span>
                  <div class="slot-preview" id="previewSide">
                    <img src="${this.views.side}" class="turnaround-thumb-img" alt="Side View" />
                  </div>
                </div>
                <div class="turnaround-slot" id="viewSlotBack" data-slot="back" data-view="back">
                  <span class="slot-label turnaround-slot-badge">Back</span>
                  <div class="slot-preview" id="previewBack">
                    <img src="${this.views.back}" class="turnaround-thumb-img" alt="Back View" />
                  </div>
                </div>
              </div>

              <div class="candidate-meta-card">
                <div class="meta-row-duo">
                  <div class="meta-col">
                    <label class="meta-label">Designation Name</label>
                    <div style="font-weight: 800; font-size: 14px; color: var(--text-primary);">${c.name}</div>
                  </div>
                  <div class="meta-col">
                    <label class="meta-label">Chassis Archetype</label>
                    <div style="font-weight: 700; font-size: 13px; color: var(--accent);">${c.archetype}</div>
                  </div>
                </div>
                <div class="meta-row-duo" style="margin-top: 8px;">
                  <div class="meta-col">
                    <label class="meta-label">Bespoke Material Finish</label>
                    <div style="font-size: 12px; color: var(--text-secondary);">${c.materialFinish}</div>
                  </div>
                  <div class="meta-col">
                    <label class="meta-label">Signature Aura</label>
                    <div style="font-size: 12px; color: ${c.aura}; font-weight: 700;">● ${c.aura}</div>
                  </div>
                </div>
              </div>

              <!-- Action GIF Preview Strip if actions generated -->
              <div class="studio-gif-preview-strip" id="studioGifPreviewStrip" style="${this.actions ? 'display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px;' : 'display: none;'}">
                ${this.actions ? CANONICAL_ACTIONS.map(act => `
                  <div class="gif-preview-cell" id="previewAction${act.charAt(0).toUpperCase() + act.slice(1)}" style="background: rgba(255,255,255,0.05); padding: 8px; border-radius: 12px; text-align: center;">
                    <span style="font-size: 10px; font-weight: 800; text-transform: uppercase;">${act}</span>
                    <img src="${this.actions[act]}" class="gif-thumb" alt="${act} GIF" style="max-width: 64px; max-height: 64px; display: block; margin: 4px auto;" />
                  </div>
                `).join('') : ''}
              </div>
            </div>
          `}
        </div>

        <!-- Footer -->
        <div class="studio-footer">
          ${isStep1 ? `
            <div></div>
            <button type="button" class="btn-greenlight-action studio-action-btn" id="btnNextStepReview">
              Review & Greenlight 4 Canonical Views ${studioIcons?.renderHudIcon('arrowRight', 15) || ''}
            </button>
          ` : `
            <button type="button" class="studio-step-pill" id="btnBackToDesigner">
              ${studioIcons?.renderHudIcon('arrowLeft', 15) || ''} Revise Design
            </button>
            <div class="studio-actions-deck" style="display: flex; gap: 8px;">
              <button type="button" class="studio-action-btn btn-secondary" id="btnValidateCandidate" style="padding: 8px 16px; border-radius: 10px; background: rgba(255,255,255,0.08); color: var(--text-primary);">
                Validate
              </button>
              ${!isGreenlit ? `
                <button type="button" class="btn-greenlight-action studio-action-btn" id="btnGreenlightCandidate" role="button" aria-label="Greenlight Design">
                  ✨ Greenlight Candidate
                </button>
              ` : `
                <button type="button" class="btn-greenlight-action studio-action-btn" id="btnGenerateActions" style="background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%);">
                  ⚡ Generate Action GIFs
                </button>
                <button type="button" class="btn-greenlight-action studio-action-btn" id="btnRegisterShell" style="background: linear-gradient(135deg, #10B981 0%, #059669 100%);">
                  Register Shell
                </button>
              `}
            </div>
          `}
        </div>
      </div>
    `;

    this._bindEvents();
  }

  _updateActiveViewUi() {
    if (!this.container) return;
    const heroImg = this.container.querySelector('#heroViewportImg');
    if (heroImg && this.views && this.views[this.activeView]) {
      heroImg.src = this.views[this.activeView];
    }
    const tabs = this.container.querySelectorAll('.studio-view-tab');
    tabs.forEach(tab => {
      const v = tab.getAttribute('data-view');
      if (v === this.activeView) {
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');
      } else {
        tab.classList.remove('active');
        tab.setAttribute('aria-selected', 'false');
      }
    });
    const thumbs = this.container.querySelectorAll('.view-thumb-card');
    thumbs.forEach(thumb => {
      const v = thumb.getAttribute('data-view');
      if (v === this.activeView) thumb.classList.add('active');
      else thumb.classList.remove('active');
      const img = thumb.querySelector('.view-thumb-img');
      if (img && this.views[v]) img.src = this.views[v];
    });
  }

  _updateStatusBadge() {
    if (!this.container) return;
    const badge = this.container.querySelector('#studioStatusBadge');
    if (badge) {
      badge.textContent = this.status;
      badge.setAttribute('data-studio-status', this.status);
    }
  }

  _renderValidationError() {
    if (!this.container) return;
    const box = this.container.querySelector('#studioDiagnosticBox');
    if (box) {
      box.textContent = this.validationError || '';
      box.style.display = this.validationError ? 'block' : 'none';
    }
  }

  _bindEvents() {
    if (!this.container) return;

    const btnClose = this.container.querySelector('#btnCloseStudio');
    if (btnClose) btnClose.addEventListener('click', () => this.hide());

    const btnStep1 = this.container.querySelector('#btnStep1Pill');
    if (btnStep1) btnStep1.addEventListener('click', () => this.setStep(1));

    const btnStep2 = this.container.querySelector('#btnStep2Pill');
    if (btnStep2) btnStep2.addEventListener('click', () => this.setStep(2));

    const btnNextReview = this.container.querySelector('#btnNextStepReview');
    if (btnNextReview) btnNextReview.addEventListener('click', () => this.setStep(2));

    const btnBack = this.container.querySelector('#btnBackToDesigner');
    if (btnBack) btnBack.addEventListener('click', () => this.setStep(1));

    const btnTurntable = this.container.querySelector('#btnToggleTurntable');
    if (btnTurntable) {
      btnTurntable.addEventListener('click', () => {
        this.toggleTurntable();
        btnTurntable.textContent = this.isTurntableActive ? '↻ Turntable: ON' : '↻ Turntable: OFF';
      });
    }

    // Tab buttons
    this.container.querySelectorAll('.studio-view-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const v = tab.getAttribute('data-view');
        if (v) this.setActiveView(v);
      });
    });

    // Thumbnails
    this.container.querySelectorAll('.view-thumb-card').forEach(thumb => {
      thumb.addEventListener('click', () => {
        const v = thumb.getAttribute('data-view');
        if (v) this.setActiveView(v);
      });
    });

    // Inputs
    const inputName = this.container.querySelector('#inputShellName');
    if (inputName) {
      inputName.addEventListener('input', (e) => {
        this.updateParam('name', e.target.value);
      });
    }

    const selectArchetype = this.container.querySelector('#selectArchetype');
    if (selectArchetype) {
      selectArchetype.addEventListener('change', (e) => {
        this.updateParam('archetype', e.target.value);
      });
    }

    const inputBaseColor = this.container.querySelector('#inputBaseColor');
    if (inputBaseColor) {
      inputBaseColor.addEventListener('input', (e) => {
        this.updateParam('baseColor', e.target.value);
      });
    }

    const inputAccentColor = this.container.querySelector('#inputAccentColor');
    if (inputAccentColor) {
      inputAccentColor.addEventListener('input', (e) => {
        this.updateParam('accentColor', e.target.value);
      });
    }

    const inputAura = this.container.querySelector('#inputSignatureAura');
    if (inputAura) {
      inputAura.addEventListener('input', (e) => {
        this.updateParam('aura', e.target.value);
      });
    }

    this.container.querySelectorAll('.color-dot-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const aura = btn.getAttribute('data-aura');
        if (aura) {
          this.updateParam('aura', aura);
          if (inputAura) inputAura.value = aura;
          this.container.querySelectorAll('.color-dot-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
        }
      });
    });

    const selectAccessories = this.container.querySelector('#selectAccessories');
    if (selectAccessories) {
      selectAccessories.addEventListener('change', (e) => {
        this.updateParam('accessories', e.target.value);
      });
    }

    const selectFinish = this.container.querySelector('#selectFinish');
    if (selectFinish) {
      selectFinish.addEventListener('change', (e) => {
        this.updateParam('materialFinish', e.target.value);
      });
    }

    // Step 2 Actions
    const btnValidate = this.container.querySelector('#btnValidateCandidate');
    if (btnValidate) {
      btnValidate.addEventListener('click', () => {
        const val = this.validateCandidate();
        this._updateStatusBadge();
        this.validationError = val.valid ? null : val.error;
        this._renderValidationError();
      });
    }

    const btnGreenlight = this.container.querySelector('#btnGreenlightCandidate');
    if (btnGreenlight) {
      btnGreenlight.addEventListener('click', () => {
        try {
          this.greenlightCandidate();
          this.render();
        } catch (err) {
          this.validationError = err.message;
          this._renderValidationError();
        }
      });
    }

    const btnGenerate = this.container.querySelector('#btnGenerateActions');
    if (btnGenerate) {
      btnGenerate.addEventListener('click', () => {
        try {
          this.generateActions();
          this.render();
        } catch (err) {
          this.validationError = err.message;
          this._renderValidationError();
        }
      });
    }

    const btnRegister = this.container.querySelector('#btnRegisterShell');
    if (btnRegister) {
      btnRegister.addEventListener('click', () => {
        try {
          const newShell = this.registerShell();
          if (this.app && this.app.wardrobe && typeof this.app.wardrobe.render === 'function') {
            this.app.wardrobe.render();
          }
          this.render();
        } catch (err) {
          this.validationError = err.message;
          this._renderValidationError();
        }
      });
    }
  }
}

// Aliases for parity across test callers
const BuildStudioComponent = BuildStudioModalComponent;
const GhostShellBuildStudioContract = BuildStudioModalComponent;

if (typeof window !== 'undefined') {
  window.BuildStudioModalComponent = BuildStudioModalComponent;
  window.BuildStudioComponent = BuildStudioComponent;
  window.GhostShellBuildStudioContract = GhostShellBuildStudioContract;
  window.CANONICAL_VIEWS = CANONICAL_VIEWS;
  window.CANONICAL_ACTIONS = CANONICAL_ACTIONS;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    BuildStudioModalComponent,
    BuildStudioComponent,
    GhostShellBuildStudioContract,
    CANONICAL_VIEWS,
    CANONICAL_ACTIONS,
    ARCHETYPE_CHASSIS_OPTIONS,
    SIGNATURE_AURA_PRESETS,
    ACCESSORY_HEADWEAR_OPTIONS,
    MATERIAL_FINISH_OPTIONS
  };
}
