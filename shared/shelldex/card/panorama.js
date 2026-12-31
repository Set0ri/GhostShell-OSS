'use strict';

// Native bundles receive this same ordering in shelldex/panorama.json.
// Each column takes its first available value. A real zero is a valid release count.
const ShellPanorama = (() => {
  const layout = {
    version: 1,
    preview: ['idle', 'wave', 'walk', 'jump', 'special', 'cheer'],
    tray: [['downloads'], ['actions', 'clips'], ['forms', 'nature', 'signature', 'review']]
  };

  function highlights({downloads, actions, clips, forms, nature, signature, review}) {
    const values = {
      downloads: Number.isSafeInteger(downloads) && downloads >= 0 ? downloads : null,
      actions: actions > 0 ? actions : null,
      clips: clips > 0 ? clips : null,
      forms: forms > 1 ? forms : null,
      nature, signature, review: review !== 'Unspecified' ? review : null
    };
    return layout.tray.flatMap(column => {
      const key = column.find(name => values[name] != null && values[name] !== '');
      return key ? [[key, values[key]]] : [];
    });
  }

  function previews(clips) {
    const available = new Set(clips);
    return [...new Set([...layout.preview, ...available])].filter(key => key === 'idle' || available.has(key));
  }

  // Keep stable clip IDs in the pack. The hero and card share names and ordering.
  function boaPerformance(gown) {
    return {
      signature: 'theme_attack',
      featured: ['theme_attack', 'theme_ultimate', 'theme_transform', 'theme_power', 'theme_combo',
        'theme_interact', 'theme_move', 'alternate_idle', 'outfit_change', 'dress_again'],
      labels: {
        theme_attack: 'Perfume Femur', theme_ultimate: 'Slave Arrow', theme_power: 'Love beam',
        theme_transform: 'Petrify petals', theme_combo: 'Double kick', theme_move: 'Ride Salome',
        theme_interact: 'Greet Salome', theme_habit: 'Imperial dismissal', theme_eat: 'Tropical fruit',
        theme_feast: 'Feast with Salome', alternate_idle: 'Catch her breath',
        outfit_change: gown + ' to white', dress_again: 'White to ' + gown
      }
    };
  }

  const packPerformances = new Map([
    ['boa_hancock_ink_pond', boaPerformance('Ink Pond')],
    ['boa_hancock_amber_dream', boaPerformance('Amber Dream')],
    ['goku', {
      signature: 'spirit_bomb',
      featured: ['theme_transform', 'spirit_bomb', 'theme_ultimate', 'theme_move', 'theme_attack', 'theme_combo'],
      labels: { theme_transform: 'Transform', theme_move: 'Flight', theme_attack: 'Attack',
        theme_ultimate: 'Kamehameha', spirit_bomb: 'Spirit Bomb' }
    }],
    ['ino_yamanaka', {
      signature: 'theme_habit',
      featured: ['ledge_dangle', 'ledge_sit', 'theme_habit', 'theme_move', 'theme_attack'],
      labels: { theme_habit: 'Iris', ledge_dangle: 'Sit on an edge', ledge_sit: 'Sit on an edge · side' }
    }],
    ['kaajal', {
      signature: 'theme_transform',
      opening: { key: 'avatar_opening', title: 'Avatar Opening', file: 'kaajal.mp4' },
      featured: ['theme_transform', 'theme_ultimate', 'earthbending', 'waterbending', 'firebending', 'airbending',
        'theme_attack', 'theme_combo', 'theme_power', 'theme_move', 'typing', 'typing_3', 'typing_4'],
      labels: {
        theme_transform: 'Avatar State', theme_ultimate: 'Four Elements',
        theme_attack: 'Earth · Stone fist', theme_combo: 'Earth · Stone kick',
        theme_power: 'Earth · Stone bracers', theme_move: 'Earth · Rock surfing',
        theme_interact: 'Earth · Pebble', theme_habit: 'Caught!',
        typing: 'Typing · Jade keys', typing_3: 'Typing · Focus', typing_4: 'Typing · Chords'
      }
    }]
  ]);

  function packPerformance(shell) {
    return packPerformances.get(shell?.assetDir || shell?.slug || shell?.id?.replace(/_shimeji$/, ''));
  }

  function featuredPackActions(actions, shell) {
    const first = packPerformance(shell)?.featured;
    if (!first) return actions;
    const available = new Set(actions);
    return [...new Set(['idle', ...first, ...actions])].filter(key => available.has(key));
  }

  return {layout, highlights, previews, packPerformance, featuredPackActions};
})();

if (typeof module !== 'undefined') module.exports = ShellPanorama;
