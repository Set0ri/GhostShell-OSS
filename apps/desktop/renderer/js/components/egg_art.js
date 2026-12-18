// The card, island and tutorial share the same painted shells and reflected light.
// Coordinates are relative to the hatch canvas pivot (128, 141).
const EggArt = (() => {
  const mobile = typeof document !== 'undefined' && document.currentScript?.hasAttribute?.('data-mobile');
  const url = key => `assets/shelldex/hatch/${key}.${mobile ? 'png' : 'webp'}`;
  // Each line follows a join in the shell. Paths use the same coordinates
  // as the shards, so the reflection stays aligned from card to canvas.
  const inlays = {
    nightbud: 'M-19 5 C-17 23 17 23 19 5',
    snowdrop: 'M-9 -6 Q-1 -8 0 -16 Q2 -8 10 -6 Q1 -4 0 4 Q-2 -4 -9 -6',
    'north-star': 'M-45 24 C-35 31 -15 31 -2 39 C0 23 17 12 26 3 S39 -10 40 -19',
    moonwell: 'M-35 -29 C-33 -7 -6 5 11 22 S29 48 30 54',
    'aurora-fold': 'M-2 -56 C-11 -41 -35 -36 -35 -6 C-35 14 -11 27 -7 55',
    'first-light': 'M-44 0 C-26 -12 9 -14 30 -30',
    'tidal-gold': 'M-33 42 L-26 30 -14 20 -3 9 Q5 0 6 -12 T16 -33 Q23 -40 19 -49',
  };
  // Keep the top and bottom of the visible shell near y = ±71.
  const frame = [-75, -76, 150, 150];
  const [x, y, width, height] = frame;
  const placement = `left:${(128 + x) / 2.56}%;top:${(141 + y) / 2.56}%;width:${width / 2.56}%;height:${height / 2.56}%`;
  const texture = `<image id="tourEgg" href="${url('north-star')}" x="${x}" y="${y}" width="${width}" height="${height}"/>`;

  // Adjacent fragments share the start of a crack before it forks.
  // The last point extends past the silhouette to close the clipping polygon.
  const cuts = [
    [[-13, -6], [-9, -19], [-17, -24], [-11, -43], [-14, -51], [-11, -67], [-20, -140]],
    [[-13, -6], [-9, -19], [8, -25], [14, -37], [24, -34], [98, -103]],
    [[8, 1], [14, 5], [25, -6], [39, -4], [48, -11], [140, -36]],
    [[8, 1], [14, 5], [21, 19], [32, 20], [37, 36], [120, 87]],
    [[0, 18], [-3, 27], [9, 37], [7, 52], [16, 65], [35, 140]],
    [[0, 18], [-3, 27], [-18, 32], [-24, 46], [-36, 50], [-85, 110]],
    [[-19, 13], [-29, 7], [-41, 17], [-51, 14], [-136, 37]],
    [[-19, 13], [-29, 7], [-27, -8], [-37, -14], [-41, -27], [-112, -82]],
  ].map(points => [[-6, 6], ...points]);
  const rays = cuts.filter((_, i) => i % 2 === 0);
  const quarters = rays.map((ray, i) => [...ray, ...rays[(i + 1) % 4].slice().reverse()].join(' '));
  function light(key) {
    return `<path class="egg-inlay" d="${inlays[key]}" pathLength="100" fill="none" stroke="#ffffeb"
      stroke-width="1.55" stroke-linecap="round" stroke-dasharray="14 110" opacity="0"/>`;
  }

  // The reflection and star chart over the painted horizon move
  // separately, so they can also be cued by the tutorial's playback clock.
  const stars = Array.from({length: 34}, (_, i) =>
    `<circle cx="${(i * 31) % 187 - 93}" cy="${(i * i * 17) % 183 - 111}" r="${i % 4 ? .58 : 1.2}"/>`).join('');
  const horizon = `<image class="egg-horizon" href="${url('twilight-sea')}" x="-100" y="-120" width="200" height="300"/>`;
  const pool = `
    ${horizon}
    <g fill="#fffad5" opacity=".72" class="egg-motes">${stars}</g>
    <g class="egg-orbit">
      <g stroke="#ffda82" fill="none">
        <path d="M-55 -55A78 78 0 0 0 -67 40M62 47A78 78 0 0 0 67 -40" stroke-width=".65" opacity=".73"/>
        <circle r="82" stroke-width=".6" stroke-dasharray="19 57 3 8" opacity=".42"/>
      </g>
      <g fill="#fff0bb">
        <circle cx="-55" cy="-55" r="2.4"/><circle cx="62" cy="47" r="1.8"/>
        <circle cx="78" r="2"/><circle cx="-78" r="1.6"/>
        <circle cy="-83" r="1.4"/>
      </g>
    </g>
    <g transform="translate(0 96)">
      <g class="egg-water" stroke="#fffbdc" fill="none">
        <ellipse rx="69" ry="10" opacity=".21"/>
        <ellipse rx="53" ry="7" opacity=".45"/>
        <ellipse rx="34" ry="4" opacity=".84"/>
      </g>
      <path d="M-29 0Q0-3 29 0Q0 3-29 0M-16 4l31 .6-20 1ZM-2 8l17 1-22 .4ZM-11 12l19 .4-13 1ZM-5 16h12l-6 1Z" fill="#fffdec"/>
    </g>`;

  function render(key, className, alt = '') {
    return `<span class="egg-stone" data-stone="${key}">
      <img class="${className}" src="${url(key)}" alt="${alt}" style="${placement}" draggable="false" />
      <span class="egg-sheen" style="${placement};mask-image:url('${url(key)}')" aria-hidden="true"></span>
      <svg class="egg-light" viewBox="-128 -141 256 256" aria-hidden="true">${light(key)}</svg>
    </span>`;
  }

  // The island's feathered mask clips anything outside its clearing. Fly
  // above that mask, leaving the real button available for an early hatch.
  function land(container, from) {
    const egg = container.querySelector('#shelldexActiveVessel .egg-stone');
    if (!from?.width || !egg) return;
    const to = egg.getBoundingClientRect();
    if (!to.width) return;
    const host = container.getBoundingClientRect();
    const dx = from.left - to.left + (from.width - to.width) / 2;
    const dy = from.top - to.top + (from.height - to.height) * .55;
    const flight = egg.cloneNode(true);
    flight.classList.add('egg-flight');
    flight.setAttribute('aria-hidden', 'true');
    flight.style.left = (to.left - host.left) + 'px';
    flight.style.top = (to.top - host.top) + 'px';
    flight.style.width = to.width + 'px';
    container.append(flight);
    const frames = Array.from({ length: 25 }, (_, i) => {
      const u = i / 24;
      const arc = 4 * u * (1 - u);
      const x = dx * (1 - u);
      const y = dy * (1 - u) - arc * Math.min(118, 42 + .12 * Math.abs(dx));
      const size = 1 + (from.width / to.width - 1) * (1 - u) + .23 * arc;
      return { transform: `translate(${x}px,${y}px) rotate(${arc * 12}deg) scale(${size})`, offset: .8 * u };
    });
    frames.push({ transform: 'translateY(3px) scale(1.06,.91)', offset: .85 },
      { transform: 'translateY(-4px) scale(.98,1.04)', offset: .93 }, { transform: 'none' });
    const animation = flight.animate(frames, { duration: 690, easing: 'cubic-bezier(.33,.03,.33,1)' });
    animation.oncancel = animation.onfinish = () => flight.remove();
  }

  return { url, frame, texture, cuts, quarters, rays, light, horizon, pool, render, land };
})();
if (typeof module !== 'undefined') module.exports = EggArt;
