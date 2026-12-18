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

  return {layout, highlights, previews};
})();

if (typeof module !== 'undefined') module.exports = ShellPanorama;
