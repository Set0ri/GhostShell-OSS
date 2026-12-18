'use strict';

const packFilmBase = new URL('../../../../packs/openings/', document.currentScript.src);

// The film is a local companion to the sprite pack. Keep its sound and
// landscape framing intact, and play it only on an explicit request.
function openPackFilm(film) {
  const dialog = document.createElement('dialog');
  dialog.className = 'pack-opening';
  dialog.setAttribute('aria-label', film.title);
  dialog.innerHTML = `<video controls playsinline></video>
    <button type="button" aria-label="Close opening">${globalThis.HudIcons.renderHudIcon('close', 18)}</button>`;
  const player = dialog.querySelector('video');
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
  dialog.onclose = () => {
    player.pause();
    player.removeAttribute('src');
    player.load();
    dialog.remove();
  };
  player.onerror = () => {
    const error = document.createElement('p');
    error.textContent = 'This opening is unavailable in this installation.';
    player.replaceWith(error);
  };
  document.body.append(dialog);
  player.src = new URL(film.file, packFilmBase).href;
  dialog.showModal();
  player.play().catch(() => {}); // Native play control remains available.
}

function panoramaFace() {
  return `<section class="pack-meta" tabindex="0" aria-label="Shell details. Press Enter to show card back." inert>
          <div class="pack-stage"></div>
          <header class="pack-identity"></header>
          <div class="pack-actions" role="group" aria-label="Action preview"></div>
          <div class="pack-info"></div>
        </section>`;
}

function shellCardViews() {
  const icon = globalThis.HudIcons.renderHudIcon;
  return `<nav aria-label="Card views">
        <button data-side="0" aria-label="Front" title="Front">${icon('photo',19)}</button>
        <button data-side="1" aria-label="Details" title="Details">${ShellPrintView.infoIcon}</button>
        <button data-side="2" aria-label="Back" title="Back">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-shell-icon="shelldex">
            <path fill-rule="evenodd" d="M6 1.5h12a2.5 2.5 0 0 1 2.5 2.5v16a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 20V4A2.5 2.5 0 0 1 6 1.5ZM12 5c-.9 4.7-1.6 5.7-5.8 7 4.2 1.3 4.9 2.3 5.8 7 .9-4.7 1.6-5.7 5.8-7-4.2-1.3-4.9-2.3-5.8-7Z"/>
          </svg>
        </button>
      </nav>`;
}

// The active Back tab doubles as the style picker. Keep every control off the foil.
function bindBackDesign(dialog, dex, back, tab) {
  const menu = document.createElement('div');
  menu.className = 'pack-back-menu';
  menu.popover = 'auto';
  menu.setAttribute('role', 'group');
  menu.setAttribute('aria-label', 'Card back');
  const check = globalThis.HudIcons.renderHudIcon('check',16);
  menu.innerHTML = ShellPrintView.backDesigns.map(name =>
    `<button type="button" data-back="${name}" aria-pressed="false"><span aria-hidden="true"></span>${name}${check}</button>`
  ).join('') + `<button type="button" role="switch">Catch the light ${check}</button>`;
  dialog.append(menu);
  const light = menu.querySelector('[role=switch]');
  const sync = () => {
    back.dataset.back = dex.state.cardBack;
    back.toggleAttribute('data-no-sweep', dex.state.catchLight === false);
    light.setAttribute('aria-checked', String(dex.state.catchLight !== false));
    for (const option of menu.querySelectorAll('[data-back]')) {
      option.setAttribute('aria-pressed', String(option.dataset.back === dex.state.cardBack));
      option.dataset.plate = back.dataset.plate || 'Classic';
    }
  };
  menu.addEventListener('keydown', event => event.stopPropagation());
  menu.addEventListener('beforetoggle', event => {
    if (event.newState === 'open') sync();
  });
  menu.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button === light) dex.state.catchLight = dex.state.catchLight === false;
    else dex.state.cardBack = button.dataset.back;
    dex._saveState?.();
    sync();
    if (button !== light) {
      for (const animation of back.getAnimations({subtree:true})) {
        if (animation.animationName === 'dex-catch-light') animation.currentTime = 0;
      }
      menu.hidePopover();
      tab.focus({preventScroll:true});
    }
  };
  return active => {
    if (menu.matches(':popover-open')) menu.hidePopover();
    tab.popoverTargetElement = active ? menu : null;
    tab.title = active ? 'Choose card back' : 'Back';
    tab.setAttribute('aria-label', tab.title);
    sync();
  };
}

function bindShellFaces(dialog, dex, front, back, onTurn) {
  const find = selector => dialog.querySelector(selector);
  const meta = find('.pack-meta');
  const info = find('.pack-info');
  const faces = [front, meta, back];
  const buttons = [...dialog.querySelectorAll('button[data-side]')];

  const setBackTab = bindBackDesign(dialog, dex, back, buttons[2]);
  let side;

  function turn(next, animate = true) {
    const previous = side;
    const inside = faces[side]?.contains(document.activeElement);
    side = next;
    // Return to Panorama on a fresh turn, retaining the last tab for re-expansion.
    if (side === 1 && previous !== side) info.querySelector('details')?.removeAttribute('open');
    setBackTab(side === 2);
    onTurn(side);
    dialog.dataset.side = side;
    dialog.classList.toggle('is-flipped', side !== 0);
    faces.forEach((face, i) => {
      face.getAnimations().forEach(motion => motion.cancel());
      face.inert = i !== side;
      buttons[i].setAttribute('aria-pressed', i === side);
    });
    if (inside) faces[side].focus({preventScroll:true});

    if (previous == null || !animate || previous === side || dex.motionPreference?.matches) return;
    // A half-turn per face, including back to front. Cancel mid-turn cleanly
    // when the user clicks through several views in quick succession.
    const direction = (side - previous + 3) % 3 === 1 ? 1 : -1;
    const timing = {duration:390, easing:'cubic-bezier(.27,.08,.14,1)'};
    faces[previous].animate([{visibility:'visible',transform:'rotateY(0)'}, {
      visibility:'visible', transform:`rotateY(${direction * 180}deg)`}], timing);
    faces[side].animate([{transform:`rotateY(${-direction * 180}deg)`}, {transform:'rotateY(0)'}], timing);
  }
  buttons.forEach((button, i) => {
    button.onclick = event => {
      if (i === 2 && side === 2) return;
      event.preventDefault();
      turn(i);
    };
  });
  front.onclick = () => turn(1);
  meta.onclick = event => {
    if (!event.target.closest('button,.pack-actions,.pack-info,.growth-lineage') && !window.getSelection()?.toString()) turn(2);
  };
  meta.onkeydown = event => {
    if (event.target === meta && ['Enter',' '].includes(event.key)) {
      event.preventDefault();
      turn(2);
    }
  };
  back.onclick = event => {
    if (event.target === back || !event.target.closest('button,a,.growth-lineage') && !window.getSelection()?.toString()) turn(0);
  };
  back.onkeydown = event => {
    if (event.target === back && ['Enter',' '].includes(event.key)) {
      event.preventDefault();
      turn(0);
    }
  };
  return turn;
}

function preparePortrait(dex, root, pack, thumbnail) {
  const rest = root.querySelector('.dex-rest-img');
  if (thumbnail) {
    // Keep small catalog thumbnails crisp until a full-size clip is requested.
    const fit = () => rest.parentElement?.classList.toggle('is-thumbnail', rest.naturalWidth < 100);
    if (rest.complete && rest.naturalWidth) fit();
    else rest.addEventListener('load', fit, {once:true});
  }
  rest.removeAttribute('data-fallback-src');
  rest.referrerPolicy = 'no-referrer';
  rest.onerror = () => {
    const initial = document.createElement('span');
    initial.className = 'pack-initial';
    initial.textContent = pack.name.slice(0, 1);
    rest.replaceWith(initial);
  };
  rest.loading = 'eager';
  if (rest.complete && !rest.naturalWidth) rest.onerror();
  dex._freezeGifCanvas(root);
}

function formatPackSize(pack) {
  return pack.included ? 'Included' : pack.localOnly ? 'Local'
    : pack.sizeBytes ? (pack.sizeBytes / 1e6).toFixed(1) + ' MB' : '—';
}

// Each section shows its values in place, including selectable IDs and credits.
function renderPackInfo(info, pack, shell, island, edition, local, review, evolving) {
  const icon = globalThis.HudIcons.renderHudIcon;
  const escape = ShellPrintView.escapeHtml;
  const keys = pack.actions?.length ? pack.actions : local ? pack.localActions || [] : [];
  const credits = pack.localOnly ? {...shell.capabilities?.generation, ...pack.generation} : pack.generation || {};
  const author = ['Local Migration','Local Studio','Community Creator'].includes(pack.author) ? '' : pack.author;
  const generator = credits.generated_by || (author === 'OpenAI Codex' && author);
  const creator = author || (!generator && pack.included && 'GhostShell');
  const terms = pack.license || (pack.included ? 'CC-BY-4.0' : 'Unspecified');
  const size = formatPackSize(pack).replace('.0 MB', ' MB');
  const actions = pack.actionCount || keys.length;
  const performance = ShellPanorama.packPerformance(shell);
  const signature = performance?.labels[performance.signature] || pack.specialActionName || shell.special_action_name;
  const tags = [pack.category || shell.category, edition?.rarity,
    pack.archetype || shell.archetype, ...(pack.tags || [])].filter(Boolean).map(tag =>
      /^[a-z0-9_]+$/i.test(tag) ? panoramaActionLabel(tag.toLowerCase()) : tag);
  // Use the printed name. The installed family may have a different alias.
  const title = typeof ShellLibrary === 'undefined'
    ? shell.shortName || pack.name.split(' · ')[0]
    : ShellLibrary.shortTitle({name:pack.name});
  const date = credits.generated_on || (pack.date !== '2026-01-01' && pack.date);
  const calendar = /^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(date + 'T00:00:00Z');
  const shortDate = calendar && Number.isFinite(calendar.getTime())
    ? calendar.toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric', timeZone:'UTC'}) : date;
  const pipeline = credits.animation_pipeline;
  const pages = [
    ['Credits', 'pencil', [
      ['user', 'Creator', creator !== generator && creator],
      ['cpu', 'Generated by', generator && generator !== credits.image_model && generator],
      ['cpu', 'Image model', credits.image_model],
      ['photo', 'Image tool', credits.image_tool !== credits.image_model && credits.image_tool !== generator && credits.image_tool],
      ['layers', 'Pipeline', pipeline],
      ['calendar', credits.generated_on ? 'Generated' : 'Pack date', shortDate]
    ]],
    ['Pack', 'box', [
      ['box', pack.included || pack.localOnly ? 'Source' : 'ZIP size', size !== '—' && size],
      ['shieldCheck', 'Terms', terms],
      ['gauge', 'Frame rate', pack.fps && pack.fps + ' fps'],
      ['activity', 'Review', review],
      ['commandLine', 'Pack ID', pack.slug],
      ['hash', 'ZIP SHA-256', pack.sha256]
    ]],
    ['Edition', 'shelldex', evolving ? [
      [null, 'Title', edition?.title],
      [null, 'Story', edition?.story],
      ['globe', 'Affinity', edition?.affinity],
      ['sparkles', 'Nature', edition?.nature],
      ['moonStar', 'Peak hour', edition?.peak]
    ] : [
      ['shelldex', 'Full name', title !== pack.name && pack.name],
      ['sparkles', 'Signature', signature],
      ['island', 'Island', island.name],
      ['tag', 'Tags', [...new Set(tags)].join(' · ')]
    ]]
  ].map(([name,glyph,rows]) => ({name,glyph,rows:rows.filter(([, ,value]) => value)}));
  // A missing release counter tells us nothing about popularity. Use a trait
  // of the shell instead, without substituting views, file size or seeded data.
  const highlights = ShellPanorama.highlights({
    downloads: pack.downloads, actions, clips: pack.clipFiles, forms: pack.formCount,
    nature: edition?.nature, signature, review
  }).map(([key, value]) => {
    if (key === 'downloads') {
      const label = value === 1 ? 'Download' : 'Downloads';
      const detail = value.toLocaleString('en-US') + ' GitHub ' + label.toLowerCase() +
        (pack.downloadsAsOf ? ' · ' + pack.downloadsAsOf : '');
      return ['receive', label, value, detail];
    }
    if (key === 'actions' || key === 'clips') {
      const unit = key === 'actions' ? 'Action' : 'Clip';
      return ['motion', unit + (value === 1 ? '' : 's'), value];
    }
    const glyph = key === 'forms' ? 'layers' : key === 'review' ? 'checkCircle' : 'sparkles';
    return [glyph, key[0].toUpperCase() + key.slice(1), value];
  });
  const caption = highlights.map(([,label,value,full]) => full || label + ' · ' + value).join(' · ');
  const stat = ([glyph,label,value]) => {
    const text = typeof value === 'number'
      ? value.toLocaleString('en-US', {notation:value >= 10000 ? 'compact' : 'standard', maximumFractionDigits:1})
      : value;
    return `<span class="pack-stat" data-stat="${glyph}">
      <b class="${text.length > 12 ? 'long' : ''}">${packGlyph(glyph)}<span>${escape(text)}</span></b>
      <small aria-hidden="true">${label}</small>
    </span>`;
  };
  const start = evolving || !pages[0].rows.length ? 2 : 0;
  info.parentElement.querySelector('.pack-identity').innerHTML = `
    <h2 id="packName" data-length="${title.length > 11 ? 'long' : title.length > 7 ? 'medium' : 'short'}"
        title="${escape(pack.name)}">${escape(title)}</h2>`;
  info.innerHTML = `
    <details class="pack-more">
      <summary aria-label="${escape(caption ? caption + ' · ' : '')}Credits and specifications">
        ${highlights.map(stat).join('') || '<span class="pack-stat">Details</span>'}
        ${icon('chevronUp',16)}
      </summary>
      <div class="pack-credits">
        <div class="pack-pages" role="group" aria-label="Edition information">
          ${pages.map(({name,glyph},i) => `<button title="${name}" aria-label="${name}" aria-pressed="${i === start}">
            ${packGlyph(glyph)}<span>${name}</span></button>`).join('')}
        </div>
        <div class="pack-sheet">
          ${pages.map(({name,rows},i) => `<div class="pack-facts${evolving && name === 'Edition' ? ' pack-story' : ''}" role="group" aria-label="${name}" ${i === start ? '' : 'hidden'}>
            ${rows.map(([glyph,label,value]) => `
              <div class="pack-fact" role="group" aria-label="${label}">
                ${glyph ? `<span title="${label}" aria-hidden="true">${packGlyph(glyph)}</span>` : ''}
                ${glyph === 'hash' || glyph === 'commandLine' ? `<code>${escape(value)}</code>` : `<span>${escape(value)}</span>`}
              </div>`).join('') || '<span class="pack-empty">No credits recorded</span>'}
          </div>`).join('')}
        </div>
      </div>
    </details>`;
  const buttons = [...info.querySelectorAll('.pack-pages button')];
  const panels = info.querySelectorAll('.pack-facts');
  function activate(index) {
    panels.forEach((panel,i) => {
      panel.hidden = i !== index;
      buttons[i].setAttribute('aria-pressed', i === index);
    });
  }
  buttons.forEach((button,i) => {
    button.onclick = () => activate(i);
    button.onkeydown = event => {
      const next = {ArrowLeft:(i + buttons.length - 1) % buttons.length, ArrowRight:(i + 1) % buttons.length,
        Home:0, End:buttons.length - 1}[event.key];
      if (next == null || event.metaKey || event.altKey || event.ctrlKey) return;
      event.preventDefault();
      event.stopPropagation();
      activate(next);
      buttons[next].focus({preventScroll:true});
    };
  });
}

// Additional line icons for print metadata, on the same 24px grid as the HUD.
function packGlyph(name) {
  // Two frames trail a cutout play mark. Each catches up in turn on hover.
  if (name === 'motion') return `<svg viewBox="0 0 28 24" width="22" height="19" fill="currentColor" aria-hidden="true">
    <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.2">
      <path d="M3.5 7.5 2 16.5" opacity=".45"/>
      <path d="M9 5 6.7 19" opacity=".75"/>
    </g>
    <path fill-rule="evenodd" d="M15.6 2.5H24a3.1 3.1 0 0 1 3.06 3.63l-2.22 12.8a3.1 3.1 0 0 1-3.06 2.57h-8.4a3.1 3.1 0 0 1-3.06-3.63l2.22-12.8a3.1 3.1 0 0 1 3.06-2.57Zm1.25 5.92v7.16a.65.65 0 0 0 1 .55l5.3-3.58a.66.66 0 0 0 0-1.1l-5.3-3.58a.65.65 0 0 0-1 .55Z"/>
  </svg>`;
  const paths = {
    receive:'M12 3v12m-5-5 5 5 5-5M3 15v3a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3v-3',
    box:'M12 2 3 7v10l9 5 9-5V7L12 2Zm-9 5 9 5 9-5M12 12v10M7.5 4.5l9 5V13',
    layers:'m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
    calendar:'M6 5h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3ZM7 3v4m10-4v4M3 10h18M8 14h1m3 0h1m-5 3h1',
    hash:'M10 3 6 21M18 3l-4 18M4 9h17M3 15h17',
    tag:'M4 3h8l9 9-9 9-9-9V4a1 1 0 0 1 1-1ZM9 8a1 1 0 1 0-2 0 1 1 0 1 0 2 0Z'
  };
  return paths[name] ? `<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none"
    stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`
    : globalThis.HudIcons.renderHudIcon(name,17);
}

// Browsing without a local ledger shows the five milestones, with no player XP.
function hasEvolutionPrint(id) {
  return globalThis.Growth?.enabled !== false && typeof ShellGrowth !== 'undefined' && ShellGrowth.names.has(id);
}

function firstFormPortrait(dex, id) {
  return (dex.assetRoot || 'assets') + '/../../../shared/shelldex/portraits/' + id.replace(/_shimeji$/, '') + '.png';
}

function renderPanorama(dialog, dex, print, shell, pack, number, island, edition, local, url) {
  const icon = globalThis.HudIcons.renderHudIcon;
  const find = selector => dialog.querySelector(selector);
  const escapeHtml = ShellPrintView.escapeHtml;
  const info = find('.pack-info');
  const meta = find('.pack-meta');
  const identity = find('.pack-identity');
  const growth = local && globalThis.Growth?.get(shell);
  const catalog = !growth && hasEvolutionPrint(shell.id);
  meta.classList.toggle('is-growing', !!growth);
  meta.classList.toggle('has-milestones', catalog);
  dialog.style.setProperty('--pack-tint', edition?.glow || island.accent);
  const stage = find('.pack-stage');
  const review = pack.status || 'Unspecified';
  const stamp = review === 'Approved' ? 'checkCircle' : review === 'Needs work' ? 'pencil' : 'activity';
  meta.style.setProperty('--scene', print.style.getPropertyValue('--scene'));
  stage.style.setProperty('--horizon', edition?.floor || island.stageFloor);
  stage.innerHTML = `
    <span class="pack-index">#${number}</span>
    <span class="pack-review" role="img" aria-label="Review stage · ${escapeHtml(review)}" title="${escapeHtml(review)}">${icon(stamp,18)}</span>`;
  stage.append(print.querySelector('.dex-card-sprite-box').cloneNode(true));
  preparePortrait(dex, stage, pack, true);
  // Keep the full pack counts, but never preview a later age's idle, hatch
  // or transformation in the action carousel. Adolescence uses the base clips.
  let source = local;
  let previews = pack;
  if (growth || catalog) pack = {...pack, formCount: pack.formCount || ShellGrowth.stages.length};
  if (growth) {
    const forms = Object.values(shell.capabilities.motion.forms);
    const shared = Object.keys(forms[0]).filter(file => file.endsWith('.gif') && forms.every(form => form[file]));
    previews = {...pack, localActions: shared.map(file => file.slice(0, -4))};
    source = key => getShellAssetBasePath(shell) + '/' + packArtwork(shell, key + '.gif');
  }
  renderPackInfo(info, pack, shell, island, edition, local, review, !!growth || catalog);
  const player = bindPackActions(find('.pack-actions'), stage, previews, source, url);
  if (catalog) {
    const egg = ShellGrowth.eggs.find(item => item.hatchShellId === shell.id);
    const baby = firstFormPortrait(dex, shell.id);
    identity.insertAdjacentHTML('beforeend', `
      <span class="pack-evolving">Evolving</span>
      <span class="pack-subtitle">${escapeHtml(edition.title)}</span>
      <ol class="pack-levels" aria-label="Evolution milestones">
        <li><span><img alt="" src="${dex.assetRoot || 'assets'}/shelldex/hatch/${egg.art}.png"></span>Egg</li>
        ${ShellGrowth.stages.map(({level}, i) => `<li>
          <span>${i ? icon('sparkles',16) : `<img alt="" src="${baby}">`}</span>Lv ${level}</li>`).join('')}
      </ol>`);
  }
  if (growth) {
    identity.insertAdjacentHTML('beforeend', Growth.lineage(shell));
    Growth.paintLineage(identity, shell, dex.app);
    stage.querySelector('.pack-review').remove();
  }
  function updateForm() {
    const rest = dex._resolveRestSprite(shell);
    for (const face of [stage, front.closest('.dex-print')]) {
      const img = face.querySelector('.dex-rest-img');
      if (img) {
        img.src = rest.url;
        dex._freezeGifCanvas(face);
      }
    }
    player.refresh();
  }
  if (growth) identity.addEventListener('growth-form-change', updateForm);
  // Use the painting on this card, independent of the user's Deploy override.
  // One live layer follows the visible face, underneath its sprite and type.
  const scene = edition
    ? {id:edition.art, motion:edition.motion, accent:edition.glow, cardFloor:edition.floor}
    : island;
  stage.classList.toggle('is-landscape', !scene.cardFloor);
  const front = find(edition ? '.dex-print .dex-land' : '.dex-print .dex-sky');
  const layer = document.createElement('span');
  layer.className = 'pack-weather';
  layer.setAttribute('aria-hidden','true');
  layer.dataset.painting = scene.id;
  if (scene.motion) layer.dataset.weather = scene.motion;
  layer.innerHTML = scene.cardFloor
    ? '<canvas width="576" height="864"></canvas>'
    : '<canvas width="960" height="540"></canvas>';
  const weather = StageIslandEffects.mount(layer);
  function setSide(side) {
    player.setVisible(side === 1);
    if (side === 2) {
      weather.show(null);
      layer.remove();
    } else {
      (side === 1 ? stage : front).prepend(layer);
      weather.show(scene);
    }
  }
  setSide(Number(dialog.dataset.side));
  meta.scrollTop = 0;
  return {
    setSide,
    dispose() {
      identity.removeEventListener('growth-form-change', updateForm);
      weather.destroy();
      layer.remove();
      player.dispose();
    }
  };
}

// Use the collection's print and tilt without changing the user's selection,
// form, or deployed companion. Exactly one surface is interactive at a time.
function createPackCard({app, dialog, shellId, action, localArt, portraitSource}) {
  const dex = app.shelldex;
  const icon = globalThis.HudIcons.renderHudIcon;
  const find = selector => dialog.querySelector(selector);
  dialog.innerHTML = `
    <div class="dex-detail-stage">
      <button class="dex-round" aria-label="Close details" title="Close (Esc)" autofocus data-close>${icon('close',18)}</button>
      <button class="dex-round" data-previous aria-label="Previous shell" title="Previous shell (←)">${icon('chevronLeft',19)}</button>
      <div class="dex-zoom"><div class="dex-tilt">
        <button class="dex-detail-face pack-face" aria-label="Show shell details"></button>
        ${panoramaFace()}
        <button class="pack-back hatch-back" aria-label="Show card front" inert></button>
      </div></div>
      <button class="dex-round" data-next aria-label="Next shell" title="Next shell (→)">${icon('chevronRight',19)}</button>
    </div>
    <footer class="pack-card-controls">
      ${shellCardViews()}
      <div class="pack-install"></div>
    </footer>`;
  const front = find('.pack-face');
  const back = find('.pack-back');
  const info = find('.pack-info');
  const center = dex._bindPrintTilt(dialog, find('.dex-detail-stage'), find('.dex-zoom'));
  let matches, catalog, index, player;
  const turn = bindShellFaces(dialog, dex, front, back, side => {
    center();
    player?.setSide(side);
  });
  find('[data-close]').onclick = () => dialog.close();
  find('[data-previous]').onclick = () => step(-1);
  find('[data-next]').onclick = () => step(1);
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.onkeydown = event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('.pack-actions,input,select,textarea')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(event.key === 'ArrowRight' ? 1 : -1);
    }
  };
  function step(delta) {
    if (matches.length < 2) return;
    index = (index + delta + matches.length) % matches.length;
    show(matches[index], Number(dialog.dataset.side));
  }
  function show(pack, initial = 0) {
    player?.dispose();
    player = null;
    turn(initial, false);
    const id = shellId(pack);
    const local = dex._getAllShells().find(shell => shell.id === id);
    const shell = local || {id, assetDir:pack.slug, name:pack.name, shortName:pack.name.split(' · ')[0], isModularPack:true};
    // Browse shows the edition as printed, independently of personal XP or level.
    const edition = SHELLDEX_PRINTS.get(id);
    const home = dex.getHabitat(id);
    const {number, island} = home.number ? home : dex.getHabitat(id, catalog);
    const localSource = localArt(pack);
    const rest = localSource && globalThis.Growth?.get(shell) && dex._resolveRestSprite(shell);
    const url = rest ? rest.url : !localSource && hasEvolutionPrint(id) ? firstFormPortrait(dex, id) : portraitSource(pack);
    front.innerHTML = dex._renderPrint(shell, number, island, edition, rest || {url, needsCanvasFreeze:url.endsWith('/idle.gif')});
    const print = find('.dex-print');
    player = renderPanorama(dialog, dex, print, shell, pack, number, island, edition, localSource, url);
    preparePortrait(dex, print, pack, false);
    dex._preparePrintScene(print, edition);
    dialog.dataset.art = print.dataset.art;
    dialog.setAttribute('aria-label', `${pack.name}, ${index + 1} of ${matches.length}`);
    back.dataset.plate = edition?.rarity || 'Classic';
    back.setAttribute('aria-label', 'Show card front');
    back.textContent = '';
    find('[data-previous]').hidden = find('[data-next]').hidden = matches.length === 1;
    find('.pack-install').innerHTML = action(pack);
  }
  function dispose() {
    player?.dispose();
    player = null;
    center();
    front.replaceChildren();
    find('.pack-stage').replaceChildren();
    find('.pack-actions').replaceChildren();
    info.replaceChildren();
    matches = catalog = [];
  }
  dialog.onclose = () => { if (!dialog.open) dispose(); };
  return {
    open(pack, visible, packs, initial = 0) {
      matches = visible;
      catalog = packs.map(p => ({id:shellId(p)}));
      index = matches.indexOf(pack);
      show(pack, initial);
      dialog.showModal();
    },
    dispose
  };
}

function panoramaActionLabel(name) {
  return name.replace(/[_-]+/g, ' ').replace(/^./, c => c.toUpperCase());
}

// Read the installed catalog once per viewer, with no online refresh. An
// imported shell can be opened even if it has no community registry entry.
async function localCardCatalog() {
  try { return (await window.ghostShellApi?.browseShellDex?.(false))?.packs || []; }
  catch { return []; }
}

function localCardPack(shell, packs) {
  const slug = shell.storeSlug || shell.assetDir || shell.id.replace(/_shimeji$/, '');
  const entry = packs.find(p => p.id === shell.id) || packs.find(p => p.slug === slug);
  const installed = WardrobeDataModule.isCompanionAssetAvailable?.(shell) ?? entry?.installed ?? true;
  const files = shell.capabilities?.clips || ShellLibrary.record(shell)?.files || {};
  const localActions = [...new Set([...(entry?.localActions || []), ...Object.values(files)
    .filter(file => typeof file === 'string' && /^[a-z0-9][a-z0-9_-]{0,79}\.gif$/.test(file))
    .map(file => file.slice(0, -4))])];
  return {
    slug, included: !shell.isModularPack, localOnly: !!shell.isModularPack,
    ...entry, id:shell.id, shell, installed, localActions, name:entry?.name || shell.name.split(' (')[0],
    generation:entry?.generation || shell.capabilities?.generation
  };
}

async function openLocalCard(app, shell, roster = [shell], initial = 0) {
  if (!shell || document.querySelector('.dex-local-card')) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'dex-pack-detail dex-local-card';
  const origin = app.currentTab;
  const opener = document.activeElement;
  document.body.append(dialog);
  const entries = await localCardCatalog();
  if (origin !== app.currentTab || !dialog.isConnected) return dialog.remove();
  const packs = roster.map(item => localCardPack(item, entries));
  const selected = packs.find(pack => pack.id === shell.id);
  if (!selected) return dialog.remove();
  let current;
  const inspector = createPackCard({
    app, dialog, shellId: pack => pack.id,
    localArt: pack => pack.installed && getShellAssetBasePath(pack.shell),
    portraitSource: pack => app.shelldex._resolveRestSprite(pack.shell).url,
    action(pack) {
      current = pack;
      const label = globalThis.HudIcons.renderDeployLabel(app.isShellDeployed?.(pack.id), { download: !pack.installed });
      return `<button type="button" class="shell-deploy" data-use>${label}</button>
        <button class="card-deploy-btn" data-edit aria-label="Edit character card" title="Edit character card">${globalThis.HudIcons.renderHudIcon('pencil',16)}</button>`;
    }
  });
  dialog.querySelector('.pack-install').onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    dialog.close();
    if (button.hasAttribute('data-edit')) app.openCharacterCard(current.id, origin);
    else if (current.installed) app.toggleShellDeployment(current.id);
    else app.downloadAndInstallShell(current.shell);
  };
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (origin === app.currentTab && opener?.isConnected) opener.focus({preventScroll:true});
  }, {once:true});
  inspector.open(selected, packs, packs, initial);
}

// Keep focus in the filter while navigating. Only a committed choice changes
// the animation, so scrolling a large pack never launches preview downloads.
let actionListSerial = 0;
function bindActionPicker(root, actions, labels, select, film) {
  const icon = globalThis.HudIcons.renderHudIcon;
  const trigger = root.querySelector('[data-choose-action]');
  const panel = root.querySelector('.pack-action-menu');
  const filter = panel.querySelector('input');
  const list = panel.querySelector('[role="listbox"]');
  const empty = panel.querySelector('[role="status"]');
  const check = document.createElement('span');
  check.innerHTML = icon('check', 15);
  list.id = 'pack-options-' + ++actionListSerial;
  filter.setAttribute('aria-controls', list.id);
  trigger.setAttribute('aria-controls', list.id);
  let matches, cursor;
  // The optional widescreen film has its own player. Keep it out of the
  // clip stepper, so cycling actions never opens a modal or starts audio.
  const items = actions.map((key, index) => ({key, label: labels[index], index}));
  if (film) items.splice(2, 0, {key: film.key, label: film.title});
  const options = items.map(({key, label, index}, i) => {
    const row = document.createElement('div');
    row.setAttribute('role', 'option');
    row.id = list.id + '-' + i;
    row.dataset.action = key;
    row.textContent = label;
    if (index == null) {
      row.setAttribute('aria-haspopup', 'dialog');
      row.setAttribute('aria-label', label + ', film');
      row.insertAdjacentHTML('beforeend', icon('play', 13));
    }
    row.onpointermove = event => {
      if (event.pointerType === 'mouse' && matches[cursor] !== row) point(matches.indexOf(row), false);
    };
    row.onclick = () => {
      close(true);
      if (index == null) openPackFilm(film);
      else select(index);
    };
    list.append(row);
    return row;
  });
  function point(at, scroll = true) {
    cursor = Math.min(matches.length - 1, Math.max(0, at));
    const row = matches[cursor];
    list.querySelector('.active')?.classList.remove('active');
    if (!row) return filter.removeAttribute('aria-activedescendant');
    filter.setAttribute('aria-activedescendant', row.id);
    row.classList.add('active');
    if (scroll) row.scrollIntoView({block:'nearest'});
  }
  function search(selected) {
    const query = filter.value.toLowerCase().trim();
    matches = options.filter((row, i) => {
      row.hidden = !items[i].label.toLowerCase().includes(query) && !items[i].key.includes(query);
      return !row.hidden;
    });
    empty.hidden = !!matches.length;
    point(selected);
  }
  function outside(event) {
    if (root.contains(event.target)) return;
    // Dismissing over the illustration shouldn't also flip the card.
    if (event.target.closest('.pack-meta') && !event.target.closest('.pack-info,button')) {
      if (event.type === 'focusin') return;
      event.stopPropagation();
    }
    close(false);
  }
  function close(restore) {
    if (panel.hidden) return;
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    document.removeEventListener('click', outside, true);
    document.removeEventListener('focusin', outside);
    if (restore) trigger.focus({preventScroll:true});
  }
  function open(index) {
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    filter.value = '';
    options.forEach((row, i) => row.setAttribute('aria-selected', String(items[i].index === index)));
    filter.focus({preventScroll:true});
    const selected = items.findIndex(item => item.index === index);
    options[selected].append(check);
    search(selected);
    document.addEventListener('click', outside, true);
    document.addEventListener('focusin', outside);
  }
  filter.oninput = () => search(0);
  panel.querySelector('[data-collapse-action]').onclick = () => close(true);
  panel.onwheel = event => event.stopPropagation();
  panel.onmousedown = event => { if (event.target !== filter) event.preventDefault(); };
  panel.onkeydown = event => {
    event.stopPropagation();
    if (event.isComposing) return;
    switch (event.key) {
      case 'ArrowDown': point(cursor + 1); break;
      case 'ArrowUp': point(cursor - 1); break;
      case 'Home': point(0); break;
      case 'End': point(matches.length - 1); break;
      case 'Enter': matches[cursor]?.click(); break;
      case 'Escape': close(true); break;
      case 'Tab': close(true); return;
      default: return;
    }
    event.preventDefault();
  };
  return {open, close};
}

// Only the visible Panorama owns a playing clip. The portrait stays underneath
// while it decodes, and doubles as the fallback for packs without Idle.
function bindPackActions(root, stage, pack, local, portrait) {
  const icon = globalThis.HudIcons.renderHudIcon;
  const find = selector => root.querySelector(selector);
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let base, available, useRanges = false;
  const pending = new Map();
  if (local) {
    base = local;
    available = pack.localActions || [];
  } else if (pack.previewRef && pack.previewActions?.length) {
    base = portrait.replace(/\.png$/, '');
    available = pack.previewActions;
  } else if (pack.rangeActions?.length && window.ghostShellApi?.previewShellAction) {
    useRanges = true;
    available = pack.rangeActions;
  } else if (!pack.previewRef && /\/preview\.png$/.test(portrait)) {
    base = portrait.replace(/\/preview\.png$/, '');
    available = pack.localActions || [];
  } else available = [];
  const clips = new Set(available.filter(key => /^[a-z0-9][a-z0-9_-]{0,79}$/.test(key)));
  // A community pack can ship a small idle sample separately from its other
  // previews. Only use the known preview directory or an existing idle URL.
  let idleSample;
  if (!local) {
    if (pack.localPreview && pack.localActions?.includes('idle') && /^[a-z0-9_]+$/.test(pack.slug)) {
      idleSample = '../../assets/store_previews/' + pack.slug + '/idle.gif';
    } else if (!pack.previewRef && /\/preview\.png$/.test(portrait)) {
      idleSample = portrait.replace(/preview\.png$/, 'idle.gif');
    } else if (/\/idle\.gif$/.test(portrait)) idleSample = portrait;
  }
  const shell = pack.shell || pack;
  const performance = ShellPanorama.packPerformance(shell);
  const actions = ShellPanorama.featuredPackActions(ShellPanorama.previews(clips), shell);
  const labels = actions.map(key => typeof packActionLabel === 'function'
    ? packActionLabel(key, shell) : performance?.labels[key] || panoramaActionLabel(key));
  const box = stage.querySelector('.dex-card-sprite-box');
  root.hidden = actions.length < 2;
  root.innerHTML = `
    <button data-prev-action title="Previous action" aria-label="Previous action">${icon('chevronLeft',18)}</button>
    <button type="button" data-choose-action aria-expanded="false" aria-haspopup="listbox" title="Choose action">
      <span class="pack-action-name" aria-live="polite"></span>${icon('chevronDown',14)}
    </button>
    <div class="pack-action-menu" hidden>
      <div class="pack-action-filter">
        ${icon('search',15)}
        <input type="text" role="combobox" aria-label="Find an action" aria-expanded="true" aria-autocomplete="list" autocomplete="off" placeholder="Search actions">
        <button type="button" data-collapse-action tabindex="-1" aria-label="Close actions">${icon('chevronDown',13)}</button>
      </div>
      <div role="listbox" aria-label="Actions"></div>
      <div role="status" hidden>No matching actions</div>
    </div>
    <button data-next-action title="Next action" aria-label="Next action">${icon('chevronRight',18)}</button>`;
  const name = find('.pack-action-name');
  let index = 0, actor, visible;
  const film = local && clips.has(performance?.signature) && performance.opening;
  const picker = bindActionPicker(root, actions, labels, show, film);
  const trigger = find('[data-choose-action]');
  trigger.onclick = () => trigger.getAttribute('aria-expanded') === 'true' ? picker.close(true) : picker.open(index);
  let prefix = '', lastKey = 0;
  function clear() {
    actor?.remove();
    actor = null;
    box.classList.remove('is-playing');
  }
  async function show(at) {
    picker.close(false);
    clear();
    index = (at + actions.length) % actions.length;
    const key = actions[index];
    const label = labels[index];
    name.textContent = label;
    name.title = label;
    trigger.setAttribute('aria-label', 'Choose action, ' + label);
    name.removeAttribute('aria-busy');
    const idle = key === 'idle';
    if (!visible || (idle && preference.matches)) return;
    const sample = idle && idleSample;
    if (!local && !sample && !clips.has(key)) return;
    const range = useRanges && !sample;
    if (range) name.setAttribute('aria-busy','true');
    const current = actor = document.createElement('span');
    current.className = 'dex-actor';
    try {
      let url;
      if (range) {
        if (!pending.has(key)) {
          pending.set(key, window.ghostShellApi.previewShellAction(pack.slug, pack.sha256, key).catch(() => null));
        }
        url = await pending.get(key);
        if (actor !== current) return;
      } else if (sample) url = sample;
      else if (typeof base === 'function') url = base(key);
      else {
        const gif = key + '.gif';
        url = base + '/' + (local && typeof packArtwork === 'function' ? packArtwork(shell, gif) : gif);
      }
      if (!url) throw Error('Preview unavailable');
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.alt = '';
      img.src = url;
      await img.decode();
      if (actor !== current) return;
      if (preference.matches) {
        const canvas = document.createElement('canvas');
        if (!ShellPrintView.drawCollectionFrame(img, canvas)) throw Error('No frame');
        current.append(canvas);
      } else current.append(img);
      name.removeAttribute('aria-busy');
      box.append(current);
      box.classList.add('is-playing');
    } catch {
      if (actor !== current) return;
      pending.delete(key);
      clear();
      name.removeAttribute('aria-busy');
      if (idle) return;
      name.textContent = 'Unavailable';
      name.title = label + ' unavailable. Step away and back to retry.';
    }
  }
  find('[data-prev-action]').onclick = () => show(index - 1);
  find('[data-next-action]').onclick = () => show(index + 1);
  root.onkeydown = event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      picker.open(index);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(index + (event.key === 'ArrowLeft' ? -1 : 1));
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      show(event.key === 'Home' ? 0 : actions.length - 1);
    } else if (local && /^[a-z]$/i.test(event.key)) {
      prefix = (event.timeStamp - lastKey < 750 ? prefix : '') + event.key.toLowerCase();
      lastKey = event.timeStamp;
      const match = actions.findIndex((key, i) => key.startsWith(prefix) || labels[i].toLowerCase().startsWith(prefix));
      if (match >= 0) show(match);
    }
  };
  const motionChanged = () => { if (visible) show(index); };
  preference.addEventListener('change', motionChanged);
  function setVisible(next) {
    if (visible === next) return;
    visible = next;
    if (!visible) pending.clear();
    show(0);
  }
  return {
    setVisible,
    refresh() { if (visible) show(index); },
    dispose() {
      picker.close(false);
      root.onkeydown = null;
      preference.removeEventListener('change', motionChanged);
      setVisible(false);
    }
  };
}
