'use strict';

const prints = require('./prints');
const serials = require('./serials.json');

// A catalog reorder or a newly installed pack must never renumber a printed card.
function projectCatalog({included, shells}, growth) {
  const index = {}, community = {};
  const numbers = new Set();
  function reserve(slug) {
    const number = serials[slug];
    if (!Number.isSafeInteger(number) || number < 1 || numbers.has(number)) {
      throw Error('Assign a unique card number in shared/shelldex/card/serials.json for ' + slug);
    }
    numbers.add(number);
    return number;
  }
  // Offline editions with a public HD upgrade still own just one card number.
  const bundledUpgrades = new Set(['mother', 'kaajal']);
  const starters = [...included, ...shells.filter(s => bundledUpgrades.has(s.slug))];
  for (const {slug, id} of starters.sort((a, b) => a.slug.localeCompare(b.slug, 'en'))) {
    const entry = prints.get(id);
    if (!entry) throw Error('Missing starter print for ' + id);
    const {art, title, floor, rarity, glow, story, affinity, nature, peak} = entry;
    index[slug] = {number:reserve(slug), art, title, floor, rarity, glow, story, affinity, nature, peak};
  }
  for (const pack of shells) {
    if (bundledUpgrades.has(pack.slug)) continue;
    const {art, title, floor, rarity, glow, story, affinity, nature, peak} = prints.get(pack.id) || {
      art:'ghostshell', title:pack.name, floor:index.ghostshell.floor, rarity:'Classic', glow:'#b3e5df'
    };
    const card = {number:reserve(pack.slug), art, title, floor, rarity, glow, story};
    // Publish milestones without exposing artwork for future forms.
    if (growth.names.has(pack.id)) {
      Object.assign(card, {affinity, nature, peak});
      card.evolutionLevels = growth.stages.map(stage => stage.level);
    }
    community[pack.slug] = card;
  }
  return {index, community};
}

module.exports = {projectCatalog};
