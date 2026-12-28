'use strict';

// The desktop host owns the ledger. XP unlocks the next form, and the
// companion keeps its current form until the player accepts the evolution.
const ShellGrowth = (() => {
  const names = new Map([
    ['nightlight_pastoral_hd_shimeji', 'Oden'],
    ['milk_pastoral_hd_shimeji', 'Milk']
  ]);
  // These local eggs have their own reveal cels and keep stable save IDs.
  const eggs = [
    { id: 'nightbud', name: 'Nightbud', islandArt: 'moonwood', art: 'nightbud', scene: 'grove', accent: '#92D7F4',
      hatchShellId: 'nightlight_pastoral_hd_shimeji', greeting: 'I heard you through the shell.' },
    { id: 'snowdrop', name: 'Snowdrop', islandArt: 'featherfield', art: 'snowdrop', scene: 'blossom', accent: '#FFCE89',
      hatchShellId: 'milk_pastoral_hd_shimeji', greeting: 'Did I sleep through breakfast?' },
  ];
  const stages = [
    { form: 'baby',       level: 1,  name: 'Baby',       rarity: 'Uncommon' },
    { form: 'adolescent', level: 4,  name: 'Adolescent', rarity: 'Rare' },
    { form: 'adult',      level: 9,  name: 'Adult',      rarity: 'Epic' },
    { form: 'ancient',    level: 14, name: 'Ancient',    rarity: 'Legendary' },
    { form: 'legendary',  level: 20, name: 'Legendary',  rarity: 'Mythic' }
  ];
  const levels = [0, 8, 22, 44, 76, 120, 180, 260, 360, 490, 650, 840, 1060, 1320, 1620, 1960, 2350, 2790, 3290, 3850];
  const rewards = {
    tap:    { xp: 5, seconds: 35 },
    typing: { xp: 3, seconds: 55 },
    chat:   { xp: 7, seconds: 60 },
    find:   { xp: 6, seconds: 65 },
    play:   { xp: 4, seconds: 45 }
  };

  function eligible(shell) {
    const forms = shell?.capabilities?.motion?.forms;
    return names.has(shell?.id) && stages.every(s => s.form === 'adolescent' || forms?.[s.form]?.['idle.gif']);
  }

  function progress(entry, savedForm) {
    const initial = stages.find(s => s.form === savedForm) || stages[0];
    const total = Number.isSafeInteger(entry?.xp)
      ? Math.max(0, Math.min(entry.xp, levels.at(-1))) : levels[initial.level - 1];
    const level = levels.filter(n => n <= total).length;
    const unlocked = stages.filter(s => level >= s.level).length - 1;
    // XP-only saves already saw their transformation in earlier releases.
    const saved = stages.findIndex(s => s.form === entry?.form);
    const index = saved < 0 ? unlocked : Math.min(saved, unlocked);
    const ready = index < unlocked;
    const earned = total - levels[level - 1];
    const needed = (levels[level] ?? total) - levels[level - 1];
    return { ...stages[index], index, level, total, earned, needed, ready,
      percent: ready || !needed ? 100 : Math.min(99, Math.round(earned * 100 / needed)), next: stages[index + 1] };
  }

  // A tap in the hub and a tap on the desktop share the same cooldown.
  // The optional typing signal carries no keys, strings or input contents.
  function grant(settings, activity, now = Date.now(), random = Math.random) {
    const { id, kind, savedForm } = activity || {};
    if (settings.evolution_enabled === false || !names.has(id) || !Object.hasOwn(rewards, kind)) return null;
    const reward = rewards[kind];
    const current = settings.shell_growth?.[id];
    const before = progress(current, savedForm);
    const recent = stamp => Number.isFinite(stamp) && stamp <= now ? now - stamp : Infinity;
    if (before.ready || !before.needed || recent(current?.last) < 3000 || recent(current?.times?.[kind]) < reward.seconds * 1000) return null;
    const bonus = random() < .125 ? 2 : 0;
    const xp = Math.min(levels.at(-1), before.total + reward.xp + bonus);
    const entry = { xp, form: before.form, last: now, times: { ...current?.times, [kind]: now } };
    const after = progress(entry);
    return { id, entry, gain: xp - before.total, lucky: bonus > 0 && xp - before.total > reward.xp,
      levelUp: before.level !== after.level, ready: after.ready };
  }

  function evolve(settings, id) {
    if (settings.evolution_enabled === false || !names.has(id)) return null;
    const current = settings.shell_growth?.[id];
    const p = progress(current);
    if (!p.ready) return null;
    return { id, entry: { ...current, form: p.next.form }, evolved: true, gain: 0 };
  }
  return { names, eggs, stages, levels, rewards, eligible, progress, grant, evolve };
})();
if (typeof module !== 'undefined') module.exports = ShellGrowth;
