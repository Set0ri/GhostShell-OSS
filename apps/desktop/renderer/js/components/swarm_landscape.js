// A continuous panorama. Sky, far shore and meadow have separate depth planes.
// Seed the small details once so changing the crew never rearranges the world.
function swarmLandscape() {
  let seed = 783;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const n = limit => Math.floor(random() * limit);
  const repeat = (count, build) => Array.from({ length: count }, (_, i) => build(i)).join('');
  const svg = (layer, body) => `<svg class="swarm-${layer}" viewBox="0 0 1200 260" preserveAspectRatio="none">${body}</svg>`;
  const trees = (count, x, spread, base, rise, size) => repeat(count, () => {
    const u = random();
    const height = (size * (.28 + .72 * random()) * (1 - .55 * u)).toFixed(1);
    return `<use href="#swPine" x="${Math.round(x + u * spread)}" y="${Math.round(base + rise * u - height)}" width="${height * .51}" height="${height}"/>`;
  });
  const sparks = repeat(54, i => `<circle cx="${n(1180)}" cy="${n(105)}" r="${i % 3 ? .7 : 1.3}" opacity="${(.32 + random() * .65).toFixed(2)}"/>`);
  const flecks = repeat(105, () => {
    const u = random();
    return `<path d="M${Math.round(738 + (random() - .5) * (38 + u * 265))} ${Math.round(150 + 56 * u)}h${n(34) + 3}" stroke-opacity="${random().toFixed(2)}"/>`;
  });
  const flowers = repeat(64, i => `<circle cx="${n(1200)}" cy="${223 + n(37)}" r="${i % 4 ? 1 : 1.9}" fill="${i % 2 ? 'var(--petal)' : 'var(--shine)'}" opacity="${(.3 + random() * .7).toFixed(2)}"/>`);
  const sky = svg('sky', `
    <defs>
      <linearGradient id="swSky" x2="0" y2="1">
        <stop stop-color="var(--zenith)"/><stop offset=".32" stop-color="var(--sky)"/>
        <stop offset=".57" stop-color="var(--horizon)"/>
      </linearGradient>
      <radialGradient id="swGlow">
        <stop stop-color="var(--shine)" stop-opacity=".65"/><stop offset="1" stop-color="var(--shine)" stop-opacity="0"/>
      </radialGradient>
      <symbol id="swPine" viewBox="0 0 32 66">
        <path d="M15 66V56L0 60L8 48L3 49L12 36L5 38L12 27L8 29L14 17L11 19L16 0L21 19L18 17L24 29L20 27L27 38L21 36L30 49L24 48L32 60L17 56V66Z"/>
      </symbol>
      <path id="swStar" d="M0-5Q.3-.5 4 0Q.3.5 0 5Q-.3.5-4 0Q-.3-.5 0-5Z"/>
    </defs>
    <path fill="url(#swSky)" d="M0 0H1200V260H0z"/>
    <ellipse fill="url(#swGlow)" cx="750" cy="102" rx="395" ry="144"/>
    <g fill="white" class="sky-specks">${sparks}
      <g class="sky-wink">${repeat(10, () => `<use href="#swStar" x="${n(1170)}" y="${10 + n(75)}"/>`)}</g>
    </g>
    <g fill="var(--shine)" opacity=".4" class="sky-mist">
      <path d="M-45 41L92 34L152 42L215 45L241 51L356 59L246 58L189 52L102 54L48 48H-45ZM239 67L291 65L371 69L448 76L366 73L315 74Z"/>
      <path d="M1190 21L1113 27L1008 26L942 38L866 41L822 49L906 47L972 44L1093 41L1131 35L1231 38V24ZM747 77L820 69L930 65L882 72L825 73Z"/>
    </g>`);
  const valley = svg('valley', `
    <defs>
      <linearGradient id="swLake" x2="0" y2="1">
        <stop stop-color="var(--mist)"/><stop offset="1" stop-color="var(--water)"/>
      </linearGradient>
    </defs>
    <g fill="var(--far)">
      <path opacity=".55" d="M-30 95L170 77L210 96L352 58L400 85L447 75L523 117L560 109L639 138L771 120L820 102L851 110L936 66L1020 85L1230 54V165H-30Z"/>
      <path d="M-30 49L87 70L142 100L196 88L242 102L338 76L375 98L406 99L474 127L535 119L600 140L668 146L742 151L844 130L891 106L913 109L993 62L1054 92L1152 53L1230 74V163H-30Z"/>
    </g>
    <g fill="var(--shine)" opacity=".6">
      <path d="M270 94L338 76L375 98L406 99L450 118L383 104L359 103L347 92L324 90L337 84ZM925 102L993 62L1054 92L1001 77L985 80L963 93L980 76Z"/>
      <path d="M312 81L352 58L400 85L356 68L348 72L354 64ZM865 103L936 66L983 77L938 73L926 84L925 79Z"/>
    </g>
    <path fill="var(--ridge)" d="M-30 77L122 112L211 104L292 139L390 125L520 149L700 155L913 134L1010 102L1052 111L1230 82V160H-30Z"/>
    <path fill="url(#swLake)" d="M-30 152H1230V229H-30Z"/>
    <g stroke="var(--shine)" stroke-width="1.6" stroke-linecap="round">
      ${flecks}
      <path opacity=".42" d="M429 161h143m-57 9h114m-39 20h45m240-31h72m-131 15h137m-59 9h30"/>
    </g>
    <g fill="var(--ridge)">
      <path d="M-30 100L140 129L230 142L373 158L520 173H-30ZM1230 111L1077 123L982 150L894 165H1230Z"/>
      ${trees(42, 210, 208, 146, 21, 26)}${trees(43, 1091, -158, 130, 32, 25)}
    </g>
    <g fill="var(--forest)">
      <path d="M-30 96Q170 126 243 167L460 193H-30ZM1230 104L1148 129L1105 162L1042 168L960 181H1230Z"/>
      ${trees(51, 0, 245, 119, 55, 76)}${trees(48, 1176, -154, 135, 42, 56)}
      <path d="M136 131V107H131L150 90L166 103L185 103L199 117H192V143Z"/>
      <path d="M151 98V85H155V103Z"/>
    </g>
    <g fill="var(--shine)">
      <path d="M145 110h4v7h-4zm7 0h4v7h-4zm19 9h7v6h-7zm11 0h5v6h-5z"/>
      <ellipse cx="153" cy="115" rx="39" ry="29" fill="url(#swGlow)"/>
    </g>
    <path d="M156 80q16-5 3-10t13-9" stroke="var(--shine)" fill="none" stroke-linecap="round" stroke-width="3" opacity=".35"/>
    <path d="M449 61q6-2 11 4q3-6 10-6M488 51q4-1 7 3q3-4 7-4M473 75q3-1 6 2q3-4 6-4" stroke="var(--forest)" fill="none" stroke-linecap="round" stroke-width="2" opacity=".7"/>`);
  const ground = svg('ground', `
    <g fill="var(--forest)">
      <path d="M-30 136L80 172Q176 178 290 201L640 205L961 194Q1120 181 1230 141V235H-30Z"/>
      ${trees(14, 3, 86, 169, 16, 125)}${trees(16, 1175, -99, 166, 31, 114)}
    </g>
    <path fill="var(--grass)" d="M-20 163Q101 185 249 200T595 203Q829 198 935 196Q1125 188 1220 149V260H-20Z"/>
    <path fill="var(--trail)" d="M-20 216Q264 205 489 211T928 208L1220 216V237H-20Z"/>
    <path fill="var(--earth)" d="M-20 209Q82 239 299 231T609 236Q765 244 969 229Q1122 221 1220 206V260H-20Z"/>
    <path d="M76 223l59-2m184-5h38m157 8h91m128-5h80m68-4h29m87 7l53-3" stroke="var(--shine)" opacity=".32" stroke-width="2"/>
    <g fill="var(--earth)">${repeat(117, () => `<path d="M${n(1200)} 241l-5 -${7 + n(17)}l6 7l5 -8l-4 19Z"/>`)}</g>
    ${flowers}
    <g fill="var(--shine)" class="sky-wink">${repeat(16, () => `<use href="#swStar" x="${n(1200)}" y="${151 + n(60)}"/>`)}</g>`);
  return `<div class="swarm-landscape" aria-hidden="true">${sky}<div class="swarm-sun"></div>${valley}${ground}</div>`;
}
