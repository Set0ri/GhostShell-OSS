'use strict';

// The store borrows Deploy's presentation, never its active shell or deployment controls.
async function openPackCollection(app, opener = document.activeElement) {
  if (document.querySelector('.dex-packs[open]')) return;
  const icon = WardrobeIcons.renderHudIcon;
  const delivery = globalThis.ShellDownloads;
  let height = delivery.preferred();
  const sizes = delivery.heights.map(n => `<option value="${n}">${n}p</option>`).join('');
  const dialog = document.createElement('dialog');
  const size = app.wardrobe?.previewSize === 'large' ? 'large' : 'compact';
  const casings = [...CASING_VARIANTS, {id:'adaptive', label:'Adaptive', svg:icon('sparkles', 16)}];
  let casing = casings.find(c => c.id === (app.wardrobe?.activeCasingId || app.activeCasingId)) || casings[0];
  dialog.className = 'dex-packs';
  dialog.setAttribute('aria-labelledby', 'packHeading');
  dialog.innerHTML = `
    <header class="wardrobe-header">
      <div class="wardrobe-title-row">
        <h2 class="wardrobe-title" id="packHeading">Browse community shells</h2>
        <span class="wardrobe-count-badge" id="packCount" aria-live="polite"></span>
      </div>
      <div class="wardrobe-header-actions">
        <label class="pack-quality" title="Default resolution for GIF and WebP downloads">
          <span>Downloads</span>
          <select data-default-resolution aria-label="Default download resolution">${sizes}</select>
        </label>
        <button class="single-icon-sort-btn" data-refresh title="Refresh catalog" aria-label="Refresh catalog">${icon('refresh')}</button>
        <button class="single-icon-sort-btn" data-close title="Close (Esc)" aria-label="Close community shells">${icon('close')}</button>
      </div>
    </header>
    <div class="wardrobe-unified-sheet" id="packSheet" data-preview-size="${size}">
      <div class="wardrobe-controls single-line-toolbar">
        <div class="wardrobe-search-wrap">
          ${icon('search', 14, 'wardrobe-search-icon')}
          <input type="search" class="search-input-box compact-search" placeholder="Search shells" aria-label="Search shells" autofocus>
        </div>
        <div class="category-chips compact-single-row" role="group" aria-label="Availability">
          ${['All','Available','Installed'].map(label => `<button type="button" class="category-chip" data-filter="${label}" aria-pressed="false">${label}</button>`).join('')}
        </div>
        <div class="pack-tools">
          <label class="pack-category">
            <select aria-label="Category"></select>${icon('chevronDown', 13)}
          </label>
          <button type="button" class="single-icon-sort-btn casing-selector-btn" data-casing-button></button>
          <label class="single-icon-sort-btn pack-sort" title="Sort shells · Featured first">
            ${icon('sortPopDesc')}
            <select aria-label="Sort shells">
              <option value="featured">Featured first</option>
              <option value="name">Name A–Z</option>
              <option value="small">Smallest first</option>
              <option value="big">Largest first</option>
            </select>
          </label>
          ${collectionSizeButtons(size, 'packPreviewSize', 'packGrid')}
        </div>
      </div>
      <div class="mist-scroll" id="packResults">
        <div class="wardrobe-grid" id="packGrid" aria-label="Community shells"></div>
        <div class="collection-empty" hidden>
          <strong>No matching shells</strong>
          <button class="hud-pill-button" data-reset>Clear filters</button>
        </div>
      </div>
    </div>
    <footer><span role="status">Opening ShellDex…</span><span title="Set0ri / Shelldex">ShellDex · Community shells</span></footer>`;
  const find = sel => dialog.querySelector(sel);
  const grid = find('#packGrid');
  const results = find('#packResults');
  const search = find('input');
  const category = find('.pack-category select');
  const sort = find('.pack-sort select');
  const status = find('[role=status]');
  const refresh = find('[data-refresh]');
  const resolution = find('[data-default-resolution]');
  resolution.value = String(height);
  const frame = find('[data-casing-button]');
  const chips = dialog.querySelectorAll('[data-filter]');
  let filter = 'All';
  let packs = [];
  let visible = [];
  let offline = false;
  // Transfers survive closing the browser, switching editions and filtering the grid.
  const installing = app.packTransfers ??= new Map();
  const installed = new Set();
  const cards = new WeakMap();
  const details = document.createElement('dialog');
  details.className = 'dex-pack-detail pack-download';
  document.body.append(dialog, details);
  const stopProgress = window.ghostShellApi.onDashboardMessage?.(msg => {
    if (msg.type !== 'shell-resolution-progress' || !installing.has(msg.slug)) return;
    const transfer = installing.get(msg.slug);
    Object.assign(transfer, msg);
    paintProgress(transfer);
  });
  function paintProgress({slug, phase, done, total, name}) {
    const stages = {download:'Downloading', verify:'Verifying', unpack:'Unpacking', prepare:'Preparing', ready:'Installed'};
    const label = stages[phase] || 'Starting';
    const value = total > 0 ? Math.min(100, Math.floor(100 * done / total)) : null;
    const caption = name + ' · ' + label;
    if (status.textContent !== caption) status.textContent = caption;
    const progress = dialog.querySelector('[data-transfer="' + slug + '"]');
    if (!progress) return;
    const meter = progress.querySelector('[role=progressbar]');
    if (value == null) meter.removeAttribute('aria-valuenow');
    else meter.setAttribute('aria-valuenow', value);
    const units = phase === 'prepare' ? done + ' / ' + total + ' actions'
      : (done / 1e6).toFixed(1) + ' / ' + (total / 1e6).toFixed(1) + ' MB';
    const detail = value == null || phase === 'ready' ? label : label + ' · ' + units;
    progress.title = detail;
    progress.dataset.phase = phase;
    meter.setAttribute('aria-valuetext', detail);
    meter.style.setProperty('--fraction', (value ?? 0) / 100);
    progress.querySelector('span').textContent = value == null || phase === 'ready' ? label : value + '%';
  }
  const refreshTransfers = () => load(false);
  window.addEventListener('shell-transfer-finished', refreshTransfers);
  dialog.addEventListener('close', () => {
    stopProgress?.();
    window.removeEventListener('shell-transfer-finished', refreshTransfers);
    inspector.dispose();
    details.remove();
    dialog.remove();
    // Installing can redraw the Shelldex header while the dialog is open.
    // Compact Atelier collapses its tools menu as soon as a command is chosen.
    const trigger = opener?.id === 'browseCommunity' && !opener.getClientRects().length
      ? opener.ownerDocument.getElementById('moreActions')
      : opener?.isConnected ? opener : document.getElementById('browseShellDex');
    trigger?.focus({preventScroll:true});
  }, {once:true});
  find('[data-close]').onclick = () => dialog.close();
  function applyCasing() {
    grid.dataset.casing = casing.id;
    frame.innerHTML = casing.svg;
    frame.title = 'Casing · ' + casing.label;
    frame.setAttribute('aria-label', frame.title);
  }
  frame.onclick = () => {
    casing = casings[(casings.indexOf(casing) + 1) % casings.length];
    applyCasing();
  };
  applyCasing();
  for (const button of dialog.querySelectorAll('[data-size]')) {
    button.onclick = () => {
      find('#packSheet').dataset.previewSize = button.dataset.size;
      for (const other of dialog.querySelectorAll('[data-size]')) other.setAttribute('aria-pressed', other === button);
    };
  }
  function localArt(pack) {
    if (pack.included) return '../../../assets/characters/' + pack.slug;
    if (pack.localOnly) return WardrobeDataModule.getShellAssetBasePath?.(pack.slug) || '../../../packs/installed/' + pack.slug;
    return ready(pack) && WardrobeDataModule.getShellAssetBasePath?.(pack.slug);
  }
  function portraitSource(pack) {
    // Keep portrait URLs on the two known repositories. Missing art keeps the initial.
    const raw = 'https://raw.githubusercontent.com/Set0ri/';
    const legacy = pack.localPreview ? '../../../assets/store_previews/' :
      raw + 'GhostShell-OSS/6e49f770d22c21f901739352cdc21de124e72af1/assets/store_previews/';
    const remote = !(offline && pack.localPreview) && /^[a-f0-9]{40}$/.test(pack.previewRef)
      ? raw + 'Shelldex/' + pack.previewRef + '/previews/' + pack.slug + '.png'
      : legacy + pack.slug + '/preview.png';
    const local = localArt(pack);
    if (pack.included) return local + '/idle.png';
    if (!local && pack.classicPreview) return pack.classicPreview === 'source'
      ? '../../../assets/characters/' + pack.slug + '/idle.png'
      : '../../../assets/store_previews/' + pack.slug + '/preview.png';
    return local ? local + (pack.installedPreview ? '/preview.png' : '/idle.gif') : remote;
  }
  function portrait(pack, loading = 'eager') {
    const src = portraitSource(pack);
    return `<span class="pack-fallback" aria-hidden="true">${escapeHtml(pack.name.slice(0,1))}</span>
      <img class="card-avatar-img pack-portrait" src="${escapeHtml(src)}" referrerpolicy="no-referrer" loading="${loading}" alt="">`;
  }
  function bindPortrait(root, pack) {
    const img = root.querySelector('.pack-portrait');
    const still = img.getAttribute('src');
    const layer = img.parentNode;
    img.onload = () => {
      if (!img.parentNode) return;
      img.previousElementSibling.hidden = true;
      if (still.endsWith('/idle.gif')) {
        const canvas = document.createElement('canvas');
        canvas.className = img.className;
        canvas.setAttribute('aria-hidden', 'true');
        if (drawCollectionFrame(img, canvas)) img.replaceWith(canvas);
      }
    };
    img.onerror = () => img.remove();
    if (img.complete && img.naturalWidth) img.onload();
    // Load idle playback only on intent. A failed GIF must leave the still visible.
    // No full pack is fetched to play a preview.
    const local = localArt(pack);
    const idle = local ? local + '/idle.gif' : /^[a-f0-9]{40}$/.test(pack.classicRef)
      ? 'https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/' + pack.classicRef + '/assets/characters/' + pack.slug + '/idle.gif'
      : still.replace(/\/preview\.png$/, '/idle.gif');
    if (!local && idle === still) return;
    let hover;
    const play = () => {
      if (hover || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      hover = new Image();
      hover.className = 'card-avatar-img pack-idle';
      hover.referrerPolicy = 'no-referrer';
      hover.alt = '';
      hover.onload = () => layer.append(hover);
      hover.src = idle;
    };
    root.addEventListener('pointerenter', play);
    root.addEventListener('focusin', play);
  }
  const bytes = (pack, h = height) => delivery.archiveFor(pack, h).sizeBytes || 0;
  const formatSize = (pack, h = height) => pack.included ? 'Included' : pack.localOnly ? 'Local' :
    (bytes(pack,h) / 1e6).toFixed(1) + ' MB';
  const shellId = pack => pack.id || pack.slug + '_shimeji';
  const style = pack => globalThis.ShellVariants.lookup(pack.slug) ||
    (pack.family && pack.variation ? {name:pack.family, style:pack.variation} : null);
  const variations = pack => {
    const family = style(pack)?.name;
    return family ? packs.filter(p => !p.archived && style(p)?.name === family)
      .sort((a,b) => (style(a).order ?? 100) - (style(b).order ?? 100)) : [];
  };
  const aura = pack => resolveShellSignatureAura({id:shellId(pack), aura:pack.aura});
  const ready = pack => pack.installed || installed.has(pack.slug);
  function action(pack, detail = false) {
    const busy = installing.has(pack.slug) || app.installingShells?.has(shellId(pack));
    if (pack.archived) return '<span class="card-shell-stat">Archived</span>';
    if (!detail && installing.has(pack.slug)) {
      return `<div class="pack-transfer" data-transfer="${pack.slug}">
        ${icon('download', 14)}<span>Starting</span>
        <div role="progressbar" aria-label="Installing ${escapeHtml(pack.name)}" aria-valuemin="0" aria-valuemax="100"></div>
      </div>`;
    }
    if (detail && ready(pack) && window.ghostShellApi.saveShellCopy) {
      return `<button type="button" class="card-deploy-btn" data-save="${pack.slug}" ${busy?'disabled':''}>
        ${icon('download',13)}${busy ? 'Preparing…' : 'Save copy'}</button>`;
    }
    const label = pack.included ? 'Included' : ready(pack) ? 'Installed' : busy ? 'Installing…' : 'Install shell';
    return `<button class="card-deploy-btn" data-install="${pack.slug}" aria-label="${label} ${escapeHtml(pack.name)}"
      ${busy || ready(pack) ? 'disabled' : ''}>${icon(ready(pack) ? 'check' : busy ? 'refresh' : 'download', 13)}${label}</button>`;
  }
  function drawPackPortrait(pack, canvas) {
    drawStylePortrait({id:shellId(pack), aura:pack.aura, style:style(pack).style}, canvas, portraitSource(pack));
  }
  function renderCard(group, index) {
    const {pack} = group.current;
    const portraits = WardrobeVariants.portraits(group);
    if (!portraits && cards.has(pack)) return cards.get(pack);
    const name = escapeHtml(pack.name);
    const title = style(pack)?.name || pack.name.split(' · ', 1)[0];
    const license = pack.included ? 'GhostShell' : pack.license === 'Custom / Local BYO' ? 'BYO' : pack.license === 'CC-BY-4.0' ? 'CC BY 4.0' : 'Terms';
    const template = document.createElement('template');
    template.innerHTML = collectionCard({
      id: shellId(pack), aura:aura(pack),
      title: `<button type="button" class="card-shell-name" aria-haspopup="dialog" aria-label="${name}" title="${name}">
        <span>${escapeHtml(title)}</span>
      </button>`,
      badge: (ready(pack) ? `<span class="card-deployed-pill" title="Installed" aria-label="Installed">${icon('check',13)}</span>` : '') + portraits,
      art: portrait(pack, index < 6 ? 'eager' : 'lazy'),
      action: ready(pack) ? '' : action(pack),
      footer: `<span class="card-shell-stat" title="Download size">${DOWNLOAD_ICON_SVG} ${formatSize(pack)}</span>
        <span class="pack-terms" title="${escapeHtml(pack.license || 'Terms unspecified')}">${license}</span>
        <button class="card-info-btn" aria-haspopup="dialog" aria-label="Details for ${name}">${COLLECTION_INFO_ICON}</button>`
    });
    const card = template.content.firstElementChild;
    bindPortrait(card, pack);
    if (portraits) {
      WardrobeVariants.bind(card, group, (next, keyboard, direction) => {
        group.current = next;
        const fresh = renderCard(group, index);
        card.replaceWith(fresh);
        if (installing.has(next.pack.slug)) paintProgress(installing.get(next.pack.slug));
        WardrobeVariants.reveal(fresh, keyboard, direction);
      }, ({pack}, canvas) => drawPackPortrait(pack, canvas));
    } else cards.set(pack, card);
    return card;
  }
  const compare = {
    featured: (a,b) => WardrobeRoster.featuredFirst({id:shellId(a)}, {id:shellId(b)}) ||
      Number(b.status === 'Approved') - Number(a.status === 'Approved'),
    name: (a,b) => a.name.localeCompare(b.name),
    small: (a,b) => bytes(a) - bytes(b),
    big: (a,b) => bytes(b) - bytes(a)
  };
  function render(reset = false) {
    const focused = document.activeElement;
    const previous = focused.closest('.pastel-shell-card')?.dataset.shellId;
    const top = reset ? 0 : results.scrollTop;
    const terms = search.value.toLowerCase().split(/[\s·]+/).filter(Boolean);
    const matches = packs.filter(pack => {
      if (filter !== 'All' && (pack.archived || (filter === 'Installed') !== ready(pack))) return false;
      if (category.value && pack.category !== category.value) return false;
      const text = [pack.slug, pack.name, style(pack)?.name, style(pack)?.style, pack.category, pack.author, pack.license, pack.status,
        pack.archetype, pack.specialActionName, ...(pack.tags || []), ...(pack.actions?.length ? pack.actions : pack.localActions || []),
        ...Object.values(pack.generation || {})].join(' ').toLowerCase();
      return terms.every(term => text.includes(term));
    }).sort(compare[sort.value]);
    visible = matches;
    for (const chip of chips) {
      chip.classList.toggle('active', chip.dataset.filter === filter);
      chip.setAttribute('aria-pressed', chip.dataset.filter === filter);
    }
    // Filter editions first so an installed style can't mask a matching download.
    const groups = WardrobeVariants.group(matches.map(pack => ({
      id: pack.archived ? 'archive:' + pack.slug : shellId(pack), pack
    })));
    find('#packCount').textContent = groups.length;
    find('.collection-empty').hidden = matches.length > 0;
    grid.replaceChildren(...groups.map(renderCard));
    for (const transfer of installing.values()) paintProgress(transfer);
    if (previous) {
      const row = grid.querySelector('[data-shell-id="' + previous + '"]');
      const target = row?.querySelector(focused.matches('.card-info-btn') ? '.card-info-btn' : '.card-shell-name');
      (target || search).focus({preventScroll:true});
    }
    results.scrollTop = top;
  }
  const note = () => offline ? 'Offline · Showing the saved catalog' : 'Select a shell to see its creator and terms.';
  async function load(online) {
    refresh.disabled = true;
    try {
      const response = await window.ghostShellApi.browseShellDex(online);
      if (!dialog.open) return;
      if (!Array.isArray(response?.packs)) throw Error();
      const next = response.packs.filter(p => /^[a-z0-9_]+$/.test(p.slug));
      app.wardrobe?.updateDownloadCounts(next);
      const switched = offline !== response.offline;
      offline = response.offline;
      if (switched || !packs.length || JSON.stringify(packs) !== JSON.stringify(next)) {
        packs = next;
        const chosen = category.value;
        const tags = [...new Set(packs.map(p => p.category).filter(Boolean))].sort();
        category.replaceChildren(new Option('All categories',''), ...tags.map(tag => new Option(tag,tag)));
        if (tags.includes(chosen)) category.value = chosen;
        render();
      }
      if (!installing.size && (!installed.size || !online)) status.textContent = note();
    } catch {
      status.textContent = 'Couldn’t load the catalog. Try refreshing.';
    } finally {
      refresh.disabled = false;
    }
  }
  resolution.onchange = () => {
    height = delivery.check(Number(resolution.value));
    delivery.remember(height);
    for (const pack of packs) cards.delete(pack);
    render();
    status.textContent = `New downloads use ${height}p GIF and WebP. Installed shells stay unchanged.`;
  };
  let selectedHeight = height;
  function configure(root, pack, selectPack) {
    root.replaceChildren();
    const group = pack.archived ? null : {members:variations(pack), current:pack};
    setCardPortraits(details, group, selectPack, drawPackPortrait, style);
    if (pack.archived) return;
    if (pack.originalSizes && !ready(pack)) {
      const hint = document.createElement('small');
      hint.textContent = 'Original GIF + WebP sizes · ' + formatSize(pack) + ' download';
      root.append(hint);
      return;
    }
    const sizeLabel = document.createElement('label');
    sizeLabel.innerHTML = `Resolution<select data-resolution>${sizes}</select>`;
    const picker = sizeLabel.querySelector('select');
    picker.value = String(selectedHeight);
    const hint = document.createElement('small');
    hint.setAttribute('aria-live','polite');
    function describe() {
      selectedHeight = delivery.check(Number(picker.value));
      const exact = delivery.archiveFor(pack,selectedHeight) !== pack;
      const source = ready(pack) ? (pack.installedHeight ? `${pack.installedHeight}p installed${pack.upscaled ? ' (upscaled)' : ''}` : 'Local artwork')
        : formatSize(pack, selectedHeight) + ' download';
      const note = !ready(pack) && exact ? 'Supplied size' : ready(pack) && pack.installedHeight === selectedHeight
        ? 'Same size' : 'Resized locally if needed';
      hint.textContent = `GIF + WebP · ${source} · ${note}`;
    }
    picker.onchange = describe;
    root.append(sizeLabel, hint);
    describe();
  }
  const inspector = createPackCard({app, dialog:details, shellId, action:p => action(p,true), localArt, portraitSource, configure});
  async function install(pack, h = height, copy = false) {
    if (pack.archived || ready(pack) !== copy || installing.has(pack.slug)) return;
    if (details.open) details.close();
    installing.set(pack.slug, {slug:pack.slug, name:pack.name, phase:copy ? 'prepare' : 'start', done:0, total:0});
    const quality = !copy && pack.originalSizes ? 'Original sizes' : h + 'p GIF + WebP';
    status.textContent = `${copy ? 'Saving' : 'Installing'} ${pack.name} · ${quality}…`;
    cards.delete(pack);
    render();
    let result;
    try {
      result = copy ? await window.ghostShellApi.saveShellCopy(pack.slug,h)
        : await app.downloadAndInstallShell({id:shellId(pack), assetDir:pack.slug},h);
    } catch {
      result = {error:'Couldn’t install ' + pack.name + '. Please try again.'};
    } finally {
      installing.delete(pack.slug);
    }
    if (!dialog.open) {
      window.dispatchEvent(new Event('shell-transfer-finished'));
      return;
    }
    cards.delete(pack);
    // Refresh can replace the catalog while a download is in flight.
    const current = packs.find(p => p.slug === pack.slug);
    if (current) cards.delete(current);
    if (result?.canceled) {
      status.textContent = note();
    } else if (result?.ok || result?.success) {
      if (!copy) {
        installed.add(pack.slug);
        await load(false);
      }
      const size = quality + (result.resolution?.upscaled ? ' (upscaled)' : '');
      status.textContent = copy ? `Saved ${pack.slug}-${h}p · ${size}` : `${pack.name} is ready · ${size}`;
    } else {
      status.textContent = result?.error || 'Installation is already in progress.';
    }
    render();
  }
  grid.onclick = event => {
    const id = event.target.closest('.pastel-shell-card')?.dataset.shellId;
    const pack = packs.find(p => shellId(p) === id);
    if (!pack) return;
    if (event.target.closest('[data-install]')) install(pack);
    else {
      selectedHeight = height;
      inspector.open(pack, visible, packs);
    }
  };
  details.onclick = event => {
    const button = event.target.closest('[data-install], [data-save]');
    if (!button) return;
    const slug = button.dataset.install || button.dataset.save;
    const pack = packs.find(p => p.slug === slug);
    if (pack) install(pack, selectedHeight, button.hasAttribute('data-save'));
  };
  for (const chip of chips) chip.onclick = () => { filter = chip.dataset.filter; render(true); };
  search.oninput = category.onchange = () => render(true);
  sort.onchange = () => {
    sort.parentNode.title = sort.selectedOptions[0].textContent;
    sort.parentNode.classList.toggle('sorted', sort.value !== 'featured');
    render(true);
  };
  find('[data-reset]').onclick = () => {
    filter = 'All';
    category.value = search.value = '';
    render(true);
    search.focus();
  };
  refresh.onclick = () => load(true);
  dialog.showModal();
  await load(false);
  if (dialog.open) await load(true);
}
