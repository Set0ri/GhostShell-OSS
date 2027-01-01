'use strict';

// Relative to the profile size. Explicit slider and tray values stay absolute.
const SHELL_SIZE_FACTORS = new Map([
  ['ghostshell', .75],
  ['orbi_navy', .75], ['orbi_pink', .75],
  ['orbi_navy_3x', .5], ['orbi_pink_3x', .5],
  ['nightlight_pastoral_hd', .5], ['milk_pastoral_hd', 1.45],
  ['chopper', .65], ['chopper_lit_hd_v2', .65], ['candy_reindeer', .65]
]);

// The profile-wide scale is a fallback. Each writer sends only the IDs it
// edited, so simultaneous changes in Settings and the tray cannot erase peers.
class ShellSizes {
  constructor(scale = .5, overrides) {
    this.defaultScale = ShellSizes.clamp(scale);
    this.overrides = {};
    this.merge(overrides);
  }

  static clamp(scale) {
    return Number.isFinite(Number(scale)) ? Math.max(.01, Math.min(2.5, Number(scale))) : .5;
  }

  defaultFor(id) {
    const slug = String(id).replace(/_shimeji$/, '');
    return ShellSizes.clamp(this.defaultScale * (SHELL_SIZE_FACTORS.get(slug) ?? 1));
  }

  get(id) {
    return Object.hasOwn(this.overrides, id) ? this.overrides[id] : this.defaultFor(id);
  }

  merge(patch) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return;
    for (const [id, value] of Object.entries(patch)) {
      if (!/^[a-z0-9][a-z0-9_-]{0,159}$/i.test(id)) continue;
      if (value === null) delete this.overrides[id];
      else if (Number.isFinite(value)) this.overrides[id] = ShellSizes.clamp(value);
    }
  }
}
if (typeof module !== 'undefined') module.exports = { ShellSizes };
