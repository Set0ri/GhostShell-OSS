// Most packs are drawn looking left. Exceptions belong to the actual art,
// since a forage, a dash and a missing pose may all resolve to the same file.
const RIGHT_FACING = new Map([
  ['cyber_ta', new Set(['climb', 'jump', 'fall', 'landing', 'land', 'balloon'])],
  ['cyra', new Set(['dash', 'fall'])],
  ['viper', new Set(['dash', 'fall'])],
  ['chronobreak_scout', new Set(['dash', 'fall'])],
  ['cola_cyborg', new Set(['dash'])],
  ['loose_cannon', new Set(['dash'])],
  ['key_wanderer', new Set(['dash'])],
  ['impact_brawler', new Set(['dash'])],
  ['skate_cadet', new Set(['dash'])],
  ['live_skater', new Set(['fall'])],
  ['bamboo_guardian', new Set(['climb'])],
]);

export function spriteTransform(shellId, pose, url, facingLeft, sx = 1, sy = 1, degrees = 0) {
  const id = String(shellId || '').toLowerCase().replace(/_shimeji$/, '');
  const pack = id === 'antigravity_ta_24fps' ? 'cyber_ta' : id;
  const source = String(url || '').split(/[?#]/, 1)[0].split('/').pop();
  const art = source?.replace(/(?:_strip)?\.[^.]+$/, '') || pose;
  const nativeRight = RIGHT_FACING.get(pack)?.has(art) ?? false;
  const flip = Boolean(facingLeft) !== nativeRight ? 1 : -1;
  let origin = '';
  // When only walk art exists, put its feet on the requested surface.
  if (art === 'walk' && (pose === 'ceiling' || pose === 'climb')) {
    origin = 'center';
    if (pose === 'ceiling') sy = -sy;
    else degrees += facingLeft ? 90 : -90;
  }
  const rotation = Math.abs(degrees) > 0.05 ? 'rotate(' + degrees.toFixed(2) + 'deg) ' : '';
  return { transform: rotation + 'scale(' + (sx * flip).toFixed(3) + ', ' + sy.toFixed(3) + ')', transformOrigin: origin };
}
