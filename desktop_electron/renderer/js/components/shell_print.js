'use strict';

// Shared by both desktop hosts. Each host resolves its own catalog, sprite URLs and actions.
const printIcons = globalThis.HudIcons || require('./hud_icons.js');
class ShellPrintView {
  static backDesigns = ['Eclipse', 'Riemann', 'Pearl'];

  bindBackSettings(host) {
    if (!host) return;
    host.innerHTML = `
      <div class="back-prefs-heading">
        <span class="settings-input-label" id="cardBackLabel">Card back</span>
        <label>Catch the light<input type="checkbox" role="switch" id="catchLight"></label>
      </div>
      <div class="back-prefs-options" role="radiogroup" aria-labelledby="cardBackLabel">
        ${ShellPrintView.backDesigns.map(name => `
          <label>
            <input type="radio" name="cardBack" value="${name}" id="cardBack${name}">
            <span class="back-prefs-art" data-plate="Rare" data-back="${name}" aria-hidden="true"></span>
            ${name}
          </label>`).join('')}
      </div>`;
    const light = host.querySelector('#catchLight');
    const choices = host.querySelectorAll('input[type=radio]');
    const sync = () => {
      light.checked = this.state.catchLight !== false;
      for (const choice of choices) choice.checked = choice.value === this.state.cardBack;
    };
    host.onchange = ({target}) => {
      if (target === light) this.state.catchLight = light.checked;
      else if (target.name === 'cardBack') this.state.cardBack = target.value;
      else return;
      this._saveState();
    };
    sync();
    return sync;
  }

  static infoIcon = `<svg viewBox="0 0 20 20" width="15" height="15" fill="currentColor" aria-hidden="true" data-shell-icon="info">
                <path fill-rule="evenodd" d="M10 1a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 1.7a7.3 7.3 0 1 1 0 14.6 7.3 7.3 0 0 1 0-14.6ZM9 9a1 1 0 0 1 2 0v5a1 1 0 0 1-2 0Zm1-4.5a1.18 1.18 0 1 1 0 2.36 1.18 1.18 0 0 1 0-2.36Z"/>
              </svg>`;

  static escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  static drawCollectionFrame(img, canvas) {
    if (!img.naturalWidth || !img.naturalHeight || !canvas?.getContext) return false;
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0);
    return true;
  }

  // CSS URLs resolve from the stylesheet. Image elements use the document root.
  _artUrl(file, css = false) {
    return `${css ? '../assets' : this.assetRoot || 'assets'}/shelldex/still-worlds/${file}.webp`;
  }

  _renderPrint(shell, number, island, edition, rest, title = shell.shortName || shell.name, fallback = rest.url) {
    const escapeHtml = ShellPrintView.escapeHtml;
    const name = escapeHtml(title);
    const scene = edition ? this._artUrl(edition.art, true) : '../' + island.scapeUrl;
    const layer = edition ? `--isle: url('${this._artUrl('islands/' + edition.art, true)}'); --light: ${edition.glow};` : '';
    const finish = edition && edition.slot == null ? edition.rarity : '';
    const icon = edition?.icon ? printIcons.renderHudIcon(edition.icon, 13) : '';
    const showRank = edition?.growth || edition?.icon || (finish && !['Mythic', 'Masterpiece'].includes(finish));
    return `
      <span class="dex-print"${edition?.growth ? ' data-growth="' + edition.growth.index + '"' : ''} data-art="${edition?.art || 'classic'}"
            ${edition ? `data-motion="${edition.motion}"` : ''} ${finish ? `data-finish="${finish}"` : ''}
            style="--scene: url('${scene}'); ${layer} --tint: ${island.accent}; --floor: ${edition?.floor || island.stageFloor}%">
        <span class="dex-sky"></span>
        <span class="dex-space" aria-hidden="true">
          <span class="dex-float">
            <span class="dex-land"></span>
            <span class="dex-card-sprite-box">
              ${rest.needsCanvasFreeze ? '<canvas class="dex-rest-canvas"></canvas>' : ''}
              <img class="dex-rest-img" src="${escapeHtml(rest.url)}" alt="" draggable="false" loading="lazy"
                   data-needs-freeze="${Boolean(rest.needsCanvasFreeze)}"
                   data-fallback-src="${escapeHtml(fallback)}" />
            </span>
          </span>
        </span>
        <span class="dex-card-num"><span>#</span>${number}</span>
        <span class="dex-card-foot">
          ${showRank ? `<span class="dex-rank">${icon}${edition.rarity}</span>` : ''}
          <span class="dex-card-name">${name}</span>
          ${edition?.art === 'ink' ? '<span class="dex-seal" lang="ja">神話</span>' : ''}
          ${edition?.growth ? globalThis.Growth.face(shell) : !edition || ['Rare', 'Epic'].includes(edition.rarity)
            ? `<span class="dex-caption">${edition?.title || island.name}</span>` : ''}
        </span>
        ${edition?.art === 'tide' ? '<span class="dex-series">SW · 01</span>' : ''}
      </span>`;
  }

  _freezeGifCanvas(rootEl) {
    if (!rootEl || typeof rootEl.querySelectorAll !== 'function' || typeof document === 'undefined') return;
    rootEl.querySelectorAll('img.dex-rest-img[data-needs-freeze="true"]').forEach((img) => {
      const freezeOnce = () => {
        try {
          if (!img.naturalWidth || !img.naturalHeight) return;
          const canvas = img.parentElement ? img.parentElement.querySelector('canvas.dex-rest-canvas') : null;
          if (!canvas || typeof canvas.getContext !== 'function') return;
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
          canvas.classList.add('ready');
          img.classList.add('frozen-hidden');
        } catch (_) {}
      };
      if (img.complete && img.naturalWidth > 0) freezeOnce();
      else img.addEventListener('load', freezeOnce, { once: true });
    });
  }

  // Keep the painted print visible while the optional cutouts decode. Commit
  // a whole scene at once, and only if it still belongs to the active card.
  async _mountDiorama(print, planes) {
    const space = print.querySelector('.dex-space');
    const island = space.querySelector('.dex-float');
    const art = print.dataset.art;
    const images = new Map();
    // Don't retire the original painting until the island itself is ready.
    const textures = planes.includes('plinth') ? planes : ['island', ...planes];
    try {
      await Promise.all(textures.map(name => {
        if (name === 'sun' || name === 'ring') return;
        const image = new Image();
        const file = name === 'island' ? `islands/${art}` : `depth/${art}-${name}`;
        image.src = this._artUrl(file);
        images.set(name, image);
        return image.decode();
      }));
    } catch (error) {
      console.warn('Using the original Shelldex print for', art, error);
      return;
    }
    if (!print.isConnected || this.motionPreference?.matches || print.classList.contains('has-depth')) return;

    for (const name of planes) {
      const image = images.get(name);
      const texture = image ? `url("${image.src}")` : 'var(--scene)';
      if (name === 'plinth') {
        island.style.setProperty('--isle', texture);
        continue;
      }
      const layer = document.createElement('span');
      layer.className = 'dex-plane';
      layer.dataset.plane = name;
      layer.style.setProperty('--texture', texture);
      if (name === 'colonnade' || name === 'wisteria') island.append(layer);
      else space.append(layer);
    }
    print.classList.add('has-depth');
  }

  _preparePrintScene(print, edition) {
    if (this.motionPreference?.matches) return;
    this._dressPrint(print);
    const planes = edition?.planes;
    if (planes) this._mountDiorama(print, planes);
  }

  // Only the enlarged card gets moving foreground particles. The phase offsets
  // are deterministic so revisiting a scene never produces a flash of new lights.
  _dressPrint(print) {
    const { art, motion } = print.dataset;
    if (!motion) return;
    const dust = document.createElement('span');
    dust.className = 'dex-dust';
    dust.setAttribute('aria-hidden', 'true');
    const count = art === 'void' || art === 'ink' ? 5 : (motion === 'ember' ? 19 : 13);
    for (let i = 0; i < count; i++) {
      const mote = document.createElement('i');
      const phase = i * 17 + art.length;
      const x = ((i * 23 + art.length) % 36) + (i % 2 ? 61 : 3);
      const y = motion === 'ember' ? 34 + phase % 42 : 12 + (phase * 7) % 57;
      mote.style.cssText = `left: ${x}%; top: ${y}%; --size: ${1 + i % 4 * .48}px;
        --phase: -${phase * 127}ms; --drift: ${3.4 + i % 5 * .87}s`;
      dust.append(mote);
    }
    print.querySelector('.dex-space').append(dust);
  }

  // Read the fixed stage, not the animated hit target. Use the most recent
  // sample once per frame and let the last few pixels outside the card ease
  // back to neutral, so a moving edge can't toggle its own hover state.
  _bindPrintTilt(dialog, stage, surface) {
    let x = 0, y = 0, targetX = 0, targetY = 0;
    let frame = 0, last = 0;
    const center = () => {
      dialog.classList.remove('is-inspecting');
      cancelAnimationFrame(frame);
      frame = last = 0;
      x = targetX = 0;
      y = targetY = 0;
      surface.style.removeProperty('--dx');
      surface.style.removeProperty('--dy');
    };
    const step = now => {
      if (!dialog.open || !dialog.isConnected || this.motionPreference?.matches) return center();
      const dt = last ? Math.min(now - last, 34) : 16;
      const gain = 1 - Math.exp(-dt / 78);
      x += (targetX - x) * gain;
      y += (targetY - y) * gain;
      const settled = Math.max(Math.abs(targetX - x), Math.abs(targetY - y)) < .001;
      if (settled) {
        x = targetX;
        y = targetY;
      }
      surface.style.setProperty('--dx', x.toFixed(4));
      surface.style.setProperty('--dy', y.toFixed(4));
      last = settled ? 0 : now;
      frame = settled ? 0 : requestAnimationFrame(step);
    };
    const aim = (nextX, nextY) => {
      if (targetX === nextX && targetY === nextY) return;
      targetX = nextX;
      targetY = nextY;
      if (!frame) frame = requestAnimationFrame(step);
    };
    dialog.addEventListener('pointermove', event => {
      if (dialog.classList.contains('is-collecting')) return;
      if (event.pointerType === 'touch' || this.motionPreference?.matches) {
        return center();
      }
      const r = stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const { clientX, clientY } = event;
      const exploring = clientX > r.left + 32 && clientX < r.right - 32 &&
        clientY > r.top + 24 && clientY < r.bottom - 50;
      dialog.classList.toggle('is-inspecting', exploring && !dialog.classList.contains('is-flipped'));
      const outside = Math.max(0, r.left - clientX, clientX - r.right, r.top - clientY, clientY - r.bottom);
      const weight = Math.max(0, 1 - outside / 56);
      const axis = n => weight * Math.max(-1, Math.min(1, 2 * n - 1));
      aim(axis((clientX - r.left) / r.width), axis((clientY - r.top) / r.height));
    });
    const leave = () => {
      dialog.classList.remove('is-inspecting');
      aim(0, 0);
    };
    dialog.addEventListener('pointerleave', leave);
    dialog.addEventListener('pointercancel', leave);
    dialog.addEventListener('close', center);
    return center;
  }
}

if (typeof module !== 'undefined') module.exports = ShellPrintView;
