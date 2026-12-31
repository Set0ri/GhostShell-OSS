// Stable ShellLoom slots describe intent. Rendering always uses the pack's own files.
const ShellLibrary = (() => {
  const { shells, roles, variants, scores } = typeof ShellInventory === 'undefined'
    ? require('./shell_inventory.js') : ShellInventory;
  const own = (obj, key) => obj && Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : undefined;
  const aliases = { antigravity_ta_24fps: 'cyber_ta', antigravity_witch_24fps: 'starlight_witch' };
  const id = shell => {
    const raw = String(shell?.storeSlug || shell?.assetDir || shell?.id || shell || '').replace(/_shimeji$/, '');
    return own(aliases, raw) || raw;
  };
  // Deploy shows the family name. Full card names and edition labels remain intact.
  function shortTitle(shell, card) {
    const title = card?.isCustomized ? card.displayName : globalThis.ShellVariants?.lookup(shell.id)?.name || shell.shortName;
    const clean = text => String(text || '').replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
      .split(/[·|]|\s+[—–-]\s+/)[0].replace(/\s+\d+\s*f(?:ps)?\b/gi, '')
      .replace(/_/g, ' ').trim().split(/\s+/).slice(0, 2).join(' ');
    return clean(title) || clean(shell.shortName) || clean(shell.name || card?.displayName) || 'GhostShell';
  }

  // A timed installation replaces the bundled action list under the same ID.
  // Use its manifest for motion, poses and Labs. Keep the original index for
  // plain IDs, fallback shells and catalog ranking.
  const overlays = new WeakMap();
  const record = shell => {
    const base = own(shells, id(shell));
    const caps = shell?.capabilities;
    if (!base || shell?.packSource !== 'installed' || !caps?.clips?.idle || !caps.motion?.alternates) return base;
    if (!overlays.has(caps.clips)) {
      // Retain native command mappings but never request legacy rig or strip files.
      const names = typeof getPackActionNames === 'function'
        ? getPackActionNames : require('./data.js').getPackActionNames;
      overlays.set(caps.clips, { files: caps.clips, strips: [], actions: names(shell) });
    }
    return overlays.get(caps.clips);
  };
  const score = shell => own(scores, id(shell));
  const compare = (a, b) => (score(a)?.order ?? Infinity) - (score(b)?.order ?? Infinity)
    || String(a.name || a.id).localeCompare(String(b.name || b.id));
  const role = key => own(variants, key) || (own(roles, key) ? key : 'custom');
  const describe = key => {
    const family = role(key);
    const [slot, priority, playback] = roles[family];
    return { key, family, slot, priority, playback };
  };
  const keys = shell => {
    const entry = record(shell);
    return entry?.actions || Object.keys(entry?.files || {});
  };
  const social = key => /^(couple|duo|trio)_/.test(key);

  function pick(shell, ...choices) {
    const files = record(shell)?.files;
    return choices.find(key => own(files, key));
  }

  function file(shell, key, strip = false) {
    const entry = record(shell);
    if (!entry || !own(entry.files, key)) return null;
    // Classic Toko's strips have 1–6 tiles, outside the strip player's
    // supported counts. Use the timed GIFs everywhere, including Labs.
    // The jump strip simply repeats the same numbered pose twice.
    if (shell?.assetDir === 'aria' && usesClassicClips(shell)) {
      return key === 'jump' ? 'shime22.png' : entry.files[key];
    }
    return strip && entry.strips.includes(key) ? 'sheets/' + key + '_strip.png' : entry.files[key];
  }

  // These packs use ledge_dangle for a front-facing seat and ledge_sit
  // for the side view. Other packs may use ledge_dangle for a hang.
  const frontSeats = new Set([
    'ruby_pastoral_hd', 'zero_two_mesh_hd_v2', 'luffy_reed_hd_v2', 'chopper_lit_hd_v2', 'ino_yamanaka'
  ]);
  function edgeSeatKey(shell) {
    const files = shell?.capabilities?.clips || record(shell)?.files;
    // Before installation, the full catalog action list distinguishes a hang
    // from a front-facing seat even if only one pose has a preview.
    const has = key => files ? own(files, key) : Array.isArray(shell?.actions) && shell.actions.includes(key);
    if (frontSeats.has(id(shell)) && has('ledge_dangle')) return 'ledge_dangle';
    return ['ledge_sit', 'sit_and_dangle_legs', 'ledge_dangle', 'sitdanglelegs', 'sitanddanglelegs',
      'dangle_legs', 'sit', 'idle'].find(has);
  }

  // These original imports mix running frames into sit.gif. The full local
  // sets have a seated drawing. Compact GIF-only editions can rest on their
  // feet. Keep the file and its support line together for both render paths.
  const legacySeats = {
    cola_cyborg: { file: 'shime13.png', contact: .923 },
    flame_chef: { file: 'shime16.png', contact: .775 },
    flora_archaeologist: { file: 'shime16.png', contact: .916 },
    ocean_paladin: { file: 'shime6.png', contact: .9 },
    slingshot_inventor: { file: 'shime24.png', contact: .91 },
    soul_bard: { file: 'shime25.png', contact: .928 },
    weather_navigator: { file: 'shime17.png', contact: .86 }
  };
  const standing = { file: 'idle.gif', contact: .946 };
  function legacyEdgeSeat(shell) {
    if (shell?.capabilities?.clips) return null;
    const pose = own(legacySeats, id(shell));
    if (!pose) return null;
    return shell?.capabilities?.hasShime1 ? pose : standing;
  }

  // These editions have a separate dangle drawing with lower hands
  // or a seated pose. Their ceiling loop matches the travelling grip.
  const ceilingHolds = new Set(['goku', 'korra_stormglass_4x', 'orbi_navy_3x', 'orbi_pink_3x']);

  // Use the artwork for the actual contact. Both Apricot editions plant
  // their feet at the start of climb_ceiling, but stay airborne in ceiling.
  function edgeGrip(shell, wardrobeOff = false, requested = true) {
    const files = shell?.capabilities?.clips || record(shell)?.files;
    if (!files) return null;
    const key = id(shell);
    const apricot = key === 'ino_apricot_bloom' || key === 'ino_apricot_silk';
    const dedicated = (requested || apricot) && files.ledge_dangle && files.ledge_dangle !== files.sit &&
      files.ledge_sit && !frontSeats.has(key) && !ceilingHolds.has(key) && !shell?.capabilities?.motion?.overheadGrip;
    const hold = dedicated ? 'ledge_dangle' :
      ['ceiling', 'grab_ceiling', 'climb_ceiling'].find(k => files[k]);
    if (!hold || wardrobeOff) {
      // The early shells without any overhead drawings can ride a suspended
      // seat. Leave their own animated seated artwork and outfit intact.
      return requested && files.sit ? { hold: 'sit', move: 'sit', sling: true, contact: 0 } : null;
    }
    const move = apricot ? 'ceiling' : files.climb_ceiling ? 'climb_ceiling' : 'ceiling';
    const contact = key === 'orbi_navy_3x' || key === 'orbi_pink_3x' ? .23 :
      key === 'ghostshell' || key === 'ghostshell_ghost' ? .19 : .06;
    return { hold, move: files[move] ? move : hold, contact };
  }

  // These originals have both numbered XML poses and complete local GIFs.
  // Installed editions with their own manifest must keep using that manifest.
  const usesClassicClips = shell => !shell?.capabilities?.clips &&
    ['aria', 'orbi_pink', 'orbi_navy'].includes(shell?.assetDir);

  // Ordered candidates protect surface semantics. Ceiling crawl and floor crawl
  // are different engine states even when only one crawl drawing is available.
  const motion = {
    idle: ['idle'], walk: ['walk'], run: ['run', 'walk'], dash: ['dash', 'run', 'walk'],
    jump: ['jump', 'jumping', 'fall', 'run', 'walk'], fall: ['fall', 'falling', 'jump'],
    land: ['landing', 'land', 'sit'], dragged: ['dragged', 'pinched', 'fall'],
    climb: ['climb', 'climb_wall', 'grab_wall', 'walk'], crawl: ['ceiling', 'climb_ceiling', 'grab_ceiling', 'crawl', 'climb'],
    floor_crawl: ['crawl', 'creep', 'walk'],
    sit: ['sit'], sleep: ['sleep', 'sit'], balloon: ['balloon', 'fall'],
    cheer: ['cheer', 'wave'], meat_feast: ['meat_feast', 'meat', 'eat_popcorn', 'cheer']
  };

  function fromState(shell, state, physics, strip = false) {
    if (!record(shell)) return null;
    const fallback = String(physics?.currentFallbackGif || '').replace(/\.gif$/, '');
    if (physics?.isDragging) state = 'dragged';
    else if (state === 'jump' && physics?.surfaceRoute?.phase === 'mantle' && physics.surfaceRoute.pullUpSeconds) return file(shell,'pull_up',strip);
    else if (['climb','ledge_dangle'].includes(state) && physics?.surfaceRoute?.gesture) return file(shell, physics.surfaceRoute.gesture, strip);
    else if (state === 'ledge_dangle' && physics?.surfaceRoute?.goal?.hang) {
      const route = physics.surfaceRoute;
      const grip = route.goal.grip || edgeGrip(shell);
      return file(shell, route.direction ? grip?.move : grip?.hold, strip);
    }
    else if (state === 'ledge_dangle') {
      return legacyEdgeSeat(shell)?.file ?? file(shell, edgeSeatKey(shell), strip);
    }
    else if (state === 'run' && fallback === 'dash') state = 'dash';
    if (usesClassicClips(shell) && !physics?.isDragging && !physics?.surfaceRoute) {
      // Keep the full XML performances for gestures without an authored GIF.
      if (physics?.currentPoseFrame && /^(SitAnd|SitWith|Sprawl|Divide|Grab|Hold|PullUp|Trip|Bounc)/.test(physics.currentActionName)) {
        return physics.currentPoseFrame;
      }
    }
    if (state === 'cheer' || state === 'meat_feast') {
      const key = pick(shell, physics?.currentActionName, fallback === 'idle' ? null : fallback);
      if (key) return file(shell, key, strip);
    }
    const choices = own(motion, state);
    if (!choices) return null;
    return file(shell, pick(shell, ...choices, 'idle'), strip);
  }

  // Alternate controller vocabulary used by the 37-action bench plus its six extras.
  const reactions = {
    SitLookUp: ['sit_and_look_up', 'sit'], Sprawl: ['sprawl', 'sleep', 'sit'],
    Yawn: ['yawn', 'sit'], Wave: ['wave', 'cheer'], Cheer: ['cheer', 'wave'],
    Dance: ['dance', 'cheer'], Spin: ['twirl', 'dance', 'dash'], Flip: ['flip', 'jump'],
    Meditate: ['meditate', 'sit'], Read: ['read', 'sit'],
    eat_popcorn: ['eat_popcorn', 'meat', 'sit'], DrinkTea: ['drink_tea', 'drink', 'sit'],
    CastSpell: ['heart_spell', 'special', 'cheer'], wand_duel: ['duel', 'special', 'cheer'],
    SplitClone: ['split_clone', 'divide', 'cheer'], PullWindow: ['pull_window', 'climb'],
    PeekEdge: ['peek', 'climb'], Blush: ['blush', 'cheer'], PoseVictory: ['ready', 'cheer'],
    Trip: ['tripping', 'trip', 'crawl'], dragged: ['dragged', 'pinched', 'fall'],
    gear_5_transform: ['gear_5_transform', 'gear5_transform', 'special', 'cheer'],
    eva_entry_plug_boarding: ['eva_entry_plug_boarding', 'special', 'cheer']
  };
  const nativeCommands = {
    Jump: 'jump', Bounce: 'Bouncing', Sleep: 'sleep', CeilingHang: 'hang_ceiling',
    floor_crawl: 'crawl_floor', crawl_left: 'crawl_floor_left', crawl_right: 'crawl_floor_right'
  };
  function command(shell, action, right) {
    if (typeof action !== 'string' || !record(shell)) return action;
    if (usesClassicClips(shell)) {
      if (action === 'resting') return 'Stand';
      if (action === 'sit_down') return 'sit';
      if (action === 'falling') return 'fall';
      if (action === 'crawl') return 'crawl_floor';
      if (action === 'dragged') return 'clip_dragged';
    }
    if (action === 'SitDangleLegs') return 'clip_' + edgeSeatKey(shell);
    const side = right ? 'right' : 'left';
    if (['Dash','dash','foraging_dash'].includes(action)) return 'dash_' + side;
    if (action === 'CeilingCrawl' || action === 'ceiling') return 'ceiling_crawl_' + side;
    const choices = own(reactions, action);
    if (choices) return 'clip_' + pick(shell, ...choices, 'idle');
    return own(nativeCommands, action) || action;
  }

  function rigAction(p) {
    if (p.isDragging) return 'dragged';
    if (p.state === 'ledge_dangle') return p.surfaceRoute?.goal?.hang ? 'ceiling' : 'sitdanglelegs';
    if (p.state === 'crawl') return 'ceiling';
    if (p.state === 'cheer' && p.customActionHoldRemainingMs > 0) {
      return own({ wand_duel:'duel', castspell:'special', eva_entry_plug_boarding:'special',
        gear_5_transform:'special', posevictory:'cheer', sprawl:'sleep', spin:'dance' }, p._rigRequest)
        || p._rigRequest || p.state;
    }
    return p.state;
  }

  return { id, shortTitle, usesClassicClips, record, score, compare, describe, keys, social, pick, file, edgeSeatKey, legacyEdgeSeat, edgeGrip, fromState, role, command, rigAction };
})();
if (typeof module !== 'undefined') module.exports = ShellLibrary;
