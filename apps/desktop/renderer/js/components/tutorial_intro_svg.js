// One illustrated tour for first launch and Appearance → Quick tour.
// Demonstrations never change the user's collection, desktop or chat.
const tourIcons = typeof HudIcons !== 'undefined' ? HudIcons : require('./hud_icons.js');
const tourEggs = typeof EggArt !== 'undefined' ? EggArt : require('../../../../../shared/scenes/egg_art.js');
function getTutorialIconSvg(name, size = 16) {
  if (name === 'pause' && !tourIcons.HUD_ICON_PATHS.pause) {
    return `<svg data-shell-icon="pause" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M5 4h5v16H5zM14 4h5v16h-5z"/></svg>`;
  }
  return tourIcons.renderHudIcon(name, size);
}

const SHELL_TOUR = [
  {
    id: 'btnScrubDrift', label: 'Choose', title: 'Meet your shell', seconds: 6.4, poster: 4.12,
    text: 'A shell is a little companion for your desktop. Use the arrows on the <strong>Deploy</strong> screen to find one you like.',
  },
  {
    id: 'btnScrubSuit', label: 'Hatch', title: 'Hatch a surprise', seconds: 7.4, poster: 3.08,
    text: 'In <strong>Shelldex</strong>, choose <strong>New egg</strong> and pick an egg. Click it on its island to meet the shell inside.',
  },
  {
    id: 'btnScrubPop', label: 'Deploy', title: 'Onto your desktop', seconds: 5.4, poster: 1.5,
    text: 'Click <strong>Deploy</strong> in the top right. Your shell steps out of the app and moves around your desktop.',
  },
  {
    id: 'btnScrubTalk', label: 'Talk', title: 'Say hello', seconds: 7.6, poster: 4.15,
    text: 'Drag your shell to move it. Click it to open the dock, then choose <strong>Talk</strong> to type a message.',
  },
  {
    id: 'btnScrubHome', label: 'Recall', title: 'Bring your shell home', seconds: 6.6, poster: 1.78,
    text: 'Click <strong>Deployed</strong> in the top right to bring your shell back to its island. You can send it out again anytime.',
  },
];

// All coordinates are in the same 680 × 360 viewBox. Paint the valley once
// so the horizon, moon and shoreline stay put across chapter changes.
function tourLandscape() {
  const scatter = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');
  const stars = scatter(76, i => {
    const x = (i * 307 + 67) % 676, y = (i * i * 19 + i * 53 + 26) % 191;
    return `<circle cx="${x}" cy="${y}" r="${i % 4 === 0 ? 1 : .55}" opacity=".${3 + i % 7}"/>`;
  });
  const ripples = scatter(36, i => {
    const x = 127 + (i * 167) % 420, y = 223 + (i * 37) % 80;
    return `M${x} ${y}h${5 + (i * 7) % 38}`;
  });
  const trees = scatter(42, i => {
    const x = (i * 37) % 226;
    const h = (1 - x / 230) * (34 + (i * 31) % 87);
    return `<use href="#tourPine" transform="translate(${x} 0) scale(${h / 100})"/>`;
  });
  const lights = scatter(23, i => {
    const x = (i * 257 + 16) % 680, y = 181 + (i * 73) % 154;
    return `<circle cx="${x}" cy="${y}" r="${i % 4 === 1 ? 2.1 : 1}" opacity=".${4 + i % 6}"/>`;
  });
  return `
    <defs>
      <linearGradient id="tourSky" x2="0" y2="1">
        <stop stop-color="#0b1730"/><stop offset=".31" stop-color="#244565"/>
        <stop offset=".54" stop-color="#68a8ae"/><stop offset=".7" stop-color="#ffd4ac"/>
        <stop offset="1" stop-color="#102d44"/>
      </linearGradient>
      <radialGradient id="tourAura">
        <stop stop-color="#bfffea" stop-opacity=".74"/><stop offset="1" stop-color="#6fdaca" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="tourLake" x2="0" y2="1">
        <stop stop-color="#579796"/><stop offset=".44" stop-color="#163951"/><stop offset="1" stop-color="#0a1324"/>
      </linearGradient>
      <linearGradient id="tourShade" x2="0" y2="1">
        <stop stop-color="#0a1324" stop-opacity="0"/><stop offset="1" stop-color="#0a1324"/>
      </linearGradient>
      <path id="tourPine" d="M0-100L-5-77L-2-80L-10-61L-5-65L-14-43L-7-47L-17-27L-9-30L-22 0H20L9-30L15-26L7-49L14-43L5-65L9-61L2-81L5-76Z"/>
      <path id="tourStar" d="M0-8Q1-1 6 0Q1 1 0 8Q-1 1-6 0Q-1-1 0-8Z"/>
      <g id="tourForest">${trees}</g>
      <g id="tourHills">
        <path fill="#50798b" d="M0 92L69 133L96 126L116 139L132 135L202 175L266 157L305 177L373 186L402 181L434 192L527 129L551 143L614 114L680 90V225H0Z"/>
        <path fill="#325776" d="M0 118L72 144L105 139L176 175L212 178L242 187L264 184L307 196L381 203L435 185L475 187L500 169L540 163L632 106L680 102V227H0Z"/>
        <path fill="#213e5c" d="M0 117L43 166L98 171L164 194L226 200L300 219H397L441 207L483 200L554 180L599 182L680 150V228H0Z"/>
        <use href="#tourForest" transform="translate(-24 225) scale(1.45 .31)" fill="#183650"/>
        <use href="#tourForest" transform="translate(720 225) scale(-1.42 .43)" fill="#183650"/>
      </g>
    </defs>
    <path fill="url(#tourSky)" d="M0 0H680V336H0Z"/>
    <ellipse cx="325" cy="194" rx="293" ry="180" fill="url(#tourAura)" opacity=".55"/>
    <g fill="#fff3d3">${stars}</g>
    <g class="tour-twinkle" fill="#eaffff">
      <use href="#tourStar" x="157" y="92"/><use href="#tourStar" x="435" y="62"/>
      <use href="#tourStar" x="78" y="149"/><use href="#tourStar" x="595" y="142"/>
    </g>
    <circle cx="543" cy="99" r="85" fill="url(#tourAura)" opacity=".56"/>
    <path fill="#fff5d5" d="M554 70A30 30 0 1 0 574 112A34 34 0 0 1 554 70Z"/>
    <g class="tour-comet" fill="#ffffeb">
      <path d="M0 0L-91-1L-30 2Z" opacity=".5"/><use href="#tourStar"/>
    </g>
    <path class="tour-clouds" fill="#cee7ec" opacity=".23" d="M468 124l53-5 15 2 99-3-38 4-40 2zm-450-6 93-5 83 4-116 2zm88 12 102-5 41 2-64 3z"/>
    <use href="#tourHills"/>
    <path fill="url(#tourLake)" d="M0 222H680V360H0Z"/>
    <use href="#tourHills" transform="translate(0 336) scale(1 -.5)" opacity=".38"/>
    <path class="tour-ripples" stroke="#d5fffa" stroke-linecap="round" opacity=".48" d="${ripples}"/>
    <g class="tour-shore" fill="#0e233a">
      <use href="#tourForest" transform="translate(-32 253) scale(1.08 .94)"/>
      <use href="#tourForest" transform="translate(731 254) scale(-1.31 .88)"/>
      <path d="M0 211Q88 244 242 253H0ZM680 206Q620 240 430 254H680Z"/>
    </g>
    <g class="tour-pines" fill="#0a172b">
      <use href="#tourForest" transform="translate(-44 313) scale(1.19 1.95)"/>
      <use href="#tourForest" transform="translate(718 329) scale(-1.42 2.22)"/>
      <path d="M0 256Q145 300 300 317H0ZM680 250Q591 303 365 332H680Z"/>
    </g>
    <rect y="258" width="680" height="102" fill="url(#tourShade)"/>
    <g class="tour-fireflies" fill="#ffeb9c">${lights}</g>`;
}

// The original mark, rigged at its shoulder joints and cockpit. The
// outer group's anchor is the contact point between the feet.
function tourActor() {
  return `
    <defs>
      <linearGradient id="tourEnamel" x1=".2" x2=".65" y2="1">
        <stop stop-color="#79f3d0"/><stop offset=".42" stop-color="#43c9a7"/><stop offset="1" stop-color="#229a8c"/>
      </linearGradient>
      <linearGradient id="tourPilot" x2=".25" y2="1">
        <stop stop-color="white"/><stop offset="1" stop-color="#e4fcff"/>
      </linearGradient>
    </defs>
    <g id="tutorialActorRoot">
      <g class="tour-body">
        <g transform="scale(.1) translate(-519.34 -1000)">
          <g id="shell" fill="url(#tourEnamel)">
            <path id="cockpit" fill="#122139" d="M764.68 293.69C764.68 337.97 710.37 376.35 631.03 395.24L631.03 428.69C631.03 490.38 581.03 540.38 519.34 540.38C457.66 540.38 407.66 490.38 407.66 428.69L407.66 395.24C328.31 376.35 274.01 337.97 274.01 293.69C274.01 262.69 300.64 234.58 343.84 214.02L343.84 219.75C387.62 198.49 450.05 185.2 519.34 185.2C588.64 185.2 651.07 198.49 694.85 219.75L694.85 214.02C738.05 234.58 764.68 262.69 764.68 293.69Z"/>
            <path fill="#227e76" d="M837.72 591.03C847.48 699.67 791.76 805.11 691.82 864.46C586.72 926.87 451.97 926.87 346.87 864.46C246.93 805.11 191.21 699.67 200.97 591.03C214.49 742.86 351.87 862.17 519.34 862.17C686.82 862.17 824.2 742.86 837.72 591.03Z"/>
            <path d="M792.44 290.3L835.68 574.19C836.69 580.83 837.45 587.46 837.97 594.08C826.05 747.37 687.95 868.31 519.34 868.31C350.74 868.31 212.63 747.37 200.71 594.08C201.23 587.46 202 580.83 203.01 574.19L246.25 290.3C252.59 248.62 289.33 212.08 343.84 187.05L343.84 219.75C303.94 239.13 279.53 265.12 279.53 293.69C279.53 333.9 327.87 368.99 399.68 387.73L399.68 388.15C400.54 388.15 401.38 388.23 402.2 388.38Q402.98 388.58 403.76 388.78C409.23 390.51 413.18 395.61 413.18 401.65L413.18 428.69C413.18 487.33 460.71 534.86 519.34 534.86C577.98 534.86 625.51 487.33 625.51 428.69L625.51 401.65C625.51 395.61 629.46 390.51 634.92 388.78Q635.71 388.58 636.49 388.38C637.31 388.23 638.15 388.15 639.01 388.15L639.01 387.73C710.82 368.99 759.16 333.9 759.16 293.69C759.16 265.12 734.75 239.13 694.85 219.75L694.85 187.05C749.36 212.08 786.09 248.62 792.44 290.3Z"/>
            <path d="M206.23 360.12C163.61 353.63 123.8 382.92 117.31 425.53C110.82 468.15 140.11 507.96 182.73 514.45ZM832.46 360.12C875.07 353.63 914.88 382.92 921.38 425.53C927.87 468.15 898.58 507.96 855.96 514.45Z"/>
            <path class="tour-wave" d="M179.95 541.96L140.08 674.27C134.25 673.41 128.15 673.67 122.07 675.22C97.51 681.47 82.67 706.45 88.93 731.01L96.98 762.63C97.98 766.57 99.47 770.26 101.36 773.65C96.34 796.7 75.82 813.97 51.26 813.97C22.95 813.97 0 791.01 0 762.7C0 760.4 0.15 758.13 0.45 755.9C11.89 659.79 46.98 568.16 102.39 489.15C118.26 517.26 146.62 537.38 179.95 541.96ZM112.71 724.95C109.81 713.53 116.71 701.91 128.13 699C139.55 696.09 151.17 703 154.08 714.42L162.13 746.03C165.04 757.46 158.14 769.07 146.71 771.98C135.29 774.89 123.67 767.99 120.77 756.57Z"/>
            <path class="tour-arm" d="M858.74 541.96L898.61 674.27C904.44 673.41 910.54 673.67 916.62 675.22C941.18 681.47 956.02 706.45 949.76 731.01L941.71 762.63C940.71 766.57 939.22 770.26 937.33 773.65C942.35 796.7 962.87 813.97 987.42 813.97C1015.74 813.97 1038.69 791.01 1038.69 762.7C1038.69 760.4 1038.54 758.13 1038.24 755.9C1026.8 659.79 991.71 568.16 936.3 489.15C920.43 517.26 892.06 537.38 858.74 541.96ZM925.97 724.95C928.88 713.53 921.98 701.91 910.56 699C899.14 696.09 887.52 703 884.61 714.42L876.56 746.03C873.65 757.46 880.55 769.07 891.97 771.98C903.4 774.89 915.01 767.99 917.92 756.57Z"/>
            <path d="M286.77 855.55C300.7 867.26 315.76 878.01 331.88 887.65C360.93 905.02 392.07 917.98 424.23 926.51L424.23 927.83L411.08 966.13C403.98 986.78 384.34 1000.47 362.51 999.99C340.68 999.5 321.67 984.95 315.5 964L286.77 866.47L286.77 855.55ZM751.92 855.55C737.99 867.26 722.93 878.01 706.81 887.65C677.76 905.02 646.62 917.98 614.46 926.51L614.46 927.83L627.61 966.13C634.71 986.78 654.35 1000.47 676.18 999.99C698.01 999.5 717.02 984.95 723.19 964L751.92 866.47L751.92 855.55Z"/>
            <path fill="none" stroke="#b9ffe6" stroke-width="14" stroke-linecap="round" opacity=".6" d="M272 363l-15 101"/>
          </g>
          <g id="ghost">
            <path fill="url(#tourPilot)" d="M371.46 147.89C371.46 66.21 437.67 0 519.34 0C601.02 0 667.23 66.21 667.23 147.89L667.23 322.78C667.23 337.69 656.52 349.78 643.3 349.78C615.07 349.78 615.07 312.96 586.85 312.96C553.09 312.96 553.09 374.32 519.34 374.32C485.59 374.32 485.59 312.96 451.84 312.96C423.62 312.96 423.62 349.78 395.39 349.78C382.17 349.78 371.46 337.69 371.46 322.78Z"/>
            <g class="tour-gaze">
              <path id="ghost-eyes" fill="#142136" d="M444.11 134.7C444.11 122.83 453.73 113.22 465.59 113.22C477.45 113.22 487.07 122.83 487.07 134.7L487.07 163.78C487.07 175.64 477.45 185.26 465.59 185.26C453.73 185.26 444.11 175.64 444.11 163.78ZM551.62 134.7C551.62 122.83 561.24 113.22 573.1 113.22C584.96 113.22 594.58 122.83 594.58 134.7L594.58 163.78C594.58 175.64 584.96 185.26 573.1 185.26C561.24 185.26 551.62 175.64 551.62 163.78Z"/>
            </g>
            <path class="tour-smile" d="M433 163q31-55 62 0m48 0q31-55 62 0" stroke="#142136" stroke-width="24" stroke-linecap="round" fill="none" opacity="0"/>
          </g>
        </g>
      </g>
    </g>`;
}

function tourIllustration() {
  const card = (side, art, name) => `
    <g class="tour-${side}">
      <g clip-path="url(#tourPrint)">
        <g data-stone="${art}" transform="translate(0 -20) scale(.67)">${tourEggs.horizon}</g>
        <circle cy="-16" r="53" stroke="#ffdf96" stroke-opacity=".6" stroke-width=".65" fill="url(#tourAura)"/>
        <image href="${tourEggs.url(art)}" x="-55" y="-70" width="110" height="110"/>
        <text y="65" fill="#fffae7" font-size="14">${name}</text>
      </g>
      <rect x="-67" y="-100" width="134" height="200" rx="12" fill="none" stroke="#fff" stroke-opacity=".24"/>
    </g>`;
  const dock = ['trayTalk', 'trayVision', 'trayControls'].map((key, i) =>
    `<g transform="translate(-12 ${i * 40 - 12})" fill="currentColor">${tourIcons.FILLED_TRAY_PATHS[key]}</g>`).join('');
  return `
    <svg class="tutorial-actor-svg" viewBox="0 0 680 360" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      ${tourLandscape()}
      <defs>
        <clipPath id="tourPrint"><rect x="-67" y="-100" width="134" height="200" rx="12"/></clipPath>
        <linearGradient id="tourDusk" x2="0" y2="1">
          <stop stop-color="#233d60"/><stop offset=".67" stop-color="#407782"/><stop offset="1" stop-color="#192f4c"/>
        </linearGradient>
        <clipPath id="tourWindow"><rect x="106" y="110" width="376" height="160" rx="13"/></clipPath>
        <radialGradient id="tourContact">
          <stop stop-color="#09152a" stop-opacity=".65"/><stop offset="1" stop-color="#09152a" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="tourStone" x2="0" y2="1">
          <stop stop-color="#236064"/><stop offset="1" stop-color="#0d1e36"/>
        </linearGradient>
        <linearGradient id="tourMoss" x1=".1" x2=".9" y2=".4">
          <stop stop-color="#a4d68a"/><stop offset=".6" stop-color="#5db895"/><stop offset="1" stop-color="#207872"/>
        </linearGradient>
        ${tourEggs.texture}
        ${tourEggs.quarters.map((points, i) =>
          `<clipPath id="tourQuarter${i}"><polygon points="${points}"/></clipPath>`).join('')}
        <clipPath id="tourEggCard"><rect x="-79" y="-113" width="158" height="226" rx="16"/></clipPath>
        <g id="tourFern">
          <path fill="#57b9a1" d="M0 0q-1-23 11-32Q13-9 0 0M3 0Q-18-1-23-21Q-6-18 3 0"/>
          <path fill="#207872" d="M2 1Q4-17 26-18Q18 1 2 1M-2 0Q-21 6-29-4Q-13-11-2 0"/>
          <circle cx="-5" cy="-18" r="3" fill="#ffca92"/><circle cx="-13" cy="-27" r="3" fill="#ffeab4"/>
        </g>
        <g id="tourIsle">
          <ellipse cy="65" rx="103" ry="10" fill="url(#tourContact)" opacity=".55"/>
          <path fill="url(#tourStone)" d="M-132 0H132L118 19L92 21L65 35L44 32L18 52L-3 48L-23 59L-46 37L-65 38L-111 19Z"/>
          <path fill="#1c4656" d="M-88 12L-46 20L-23 59L-46 37L-65 38Z"/>
          <path fill="#102d46" d="M-13 19L43 16L18 52L-3 48L-23 59Z"/>
          <path fill="#256268" d="M53 13L97 8L65 35L44 32Z"/>
          <ellipse cy="1" rx="134" ry="22" fill="#145251"/>
          <ellipse cy="-3" rx="136" ry="19" fill="url(#tourMoss)"/>
          <ellipse cy="-3" rx="94" ry="10" fill="#a4edbb" opacity=".58"/>
          <use href="#tourFern" x="-98" y="-4"/><use href="#tourFern" transform="translate(103 -4) scale(-1.2 1.2)"/>
          <use href="#tourFern" transform="translate(81 13) scale(.64)"/><use href="#tourFern" transform="translate(-72 14) scale(-.52 .52)"/>
          <path d="M-52 14q7 9 3 18m10-18q-2 7 3 9m70-8q-9 11-4 25" fill="none" stroke="#4eab8a" stroke-width="3" stroke-linecap="round"/>
        </g>
      </defs>

      <g class="tour-foreground">
        <g class="tour-preview">
          <circle cx="340" cy="173" r="166" fill="url(#tourAura)" opacity=".72"/>
          <g fill="#081c34" fill-opacity=".44" stroke="#fff" stroke-opacity=".23">
            <circle cx="148" cy="190" r="21"/><circle cx="532" cy="190" r="21"/>
            <circle class="tour-hint" cx="532" cy="190" r="21" fill="#adfff2" fill-opacity=".44"/>
          </g>
          <path d="M151 182l-8 8 8 8m378-16 8 8-8 8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
        <g class="tour-hatch">
          ${card('left', 'moonwell', 'Iolite')}
          ${card('right', 'aurora-fold', 'Rose Opal')}
          <g class="tour-egg-print">
            <rect x="-79" y="-113" width="158" height="226" rx="16" fill="#102038" stroke="#fff" stroke-opacity=".32"/>
            <circle r="77" fill="url(#tourAura)" opacity=".5"/>
            <g class="tour-face">
              <path d="M-66 56V-34a66 66 0 1 1 132 0V56" fill="none" stroke="#96ead9" stroke-opacity=".35"/>
              <use href="#tourStar" y="-77" fill="#ffeaaf"/>
              <text y="84" fill="#effff9" font-size="15">GhostShell</text>
            </g>
            <g class="tour-new">
              <g clip-path="url(#tourEggCard)">
                <g transform="translate(0 -18) scale(.8)">${tourEggs.pool}</g>
              </g>
              <rect x="-79" y="-113" width="158" height="226" rx="16" fill="none" stroke="#ffeaba" stroke-opacity=".46"/>
              <rect x="-52" y="58" width="104" height="33" rx="16.5" fill="#f2f5ff"/>
              <text y="80" font-size="14" fill="#413bc2">+ New egg</text>
            </g>
          </g>
        </g>

        <g class="tour-home">
          <g id="mockDeviceFrame" class="mock-device-frame">
            <rect x="94" y="60" width="400" height="222" rx="20" fill="#e5edfc" stroke="#fff"/>
            <g transform="translate(114 85)">
              <circle r="4" fill="#fa807c"/><circle cx="13" r="4" fill="#ffbf55"/><circle cx="26" r="4" fill="#42c88b"/>
            </g>
            <text x="193" y="90" fill="#253657" font-size="14">Deploy</text>
            <g clip-path="url(#tourWindow)">
              <rect x="106" y="110" width="376" height="160" fill="url(#tourDusk)"/>
              <ellipse cx="294" cy="183" rx="156" ry="84" fill="url(#tourAura)" opacity=".53"/>
              <use href="#tourForest" transform="translate(98 270) scale(.64 .73)" fill="#152f46"/>
              <use href="#tourForest" transform="translate(486 270) scale(-.73 .66)" fill="#152f46"/>
              <g fill="#fcf5d9" opacity=".75">
                <use href="#tourStar" x="180" y="152"/><use href="#tourStar" x="386" y="133"/>
                <circle cx="215" cy="133" r="1.2"/><circle cx="429" cy="157" r="1.5"/>
              </g>
            </g>
            <path d="M144 180l-7 7 7 7m300-14 7 7-7 7" fill="none" stroke="#f2faff" stroke-linecap="round" stroke-width="2"/>
            <g class="tour-launch">
              <rect x="370" y="69" width="108" height="32" rx="16" fill="#4f46e5"/>
              <text x="424" y="90" font-size="15" fill="white">Deploy</text>
            </g>
            <g class="tour-live">
              <g class="tour-status">
                <rect x="370" y="69" width="108" height="32" rx="16" fill="#c4eddf"/>
                <circle cx="388" cy="85" r="4" fill="#128471"/>
                <text x="431" y="90" font-size="15" fill="#115848">Deployed</text>
              </g>
              <rect x="235" y="155" rx="16" width="118" height="32" fill="#d8e9f4"/>
              <g transform="translate(244 162) scale(.75)" fill="#27425b">${tourIcons.HUD_ICON_PATHS.recall}</g>
              <text x="304" y="176" font-size="14" fill="#27425b">Recall shell</text>
            </g>
          </g>
          <use class="tour-plinth" href="#tourIsle"/>
        </g>
        <ellipse class="tour-shadow" rx="47" ry="7" fill="url(#tourContact)"/>
        <g class="tour-egg">
          <circle class="tour-charge" r="106" fill="url(#tourAura)" opacity="0"/>
          <g transform="scale(.79)">
            ${tourEggs.quarters.map((_, i) =>
              `<g class="tour-shard-${i}"><use href="#tourEgg" clip-path="url(#tourQuarter${i})"/></g>`).join('')}
            <use class="tour-unbroken" href="#tourEgg"/>
            ${tourEggs.light('north-star')}
            <g class="tour-seam" fill="none" stroke="#fffde7" opacity="0"
              stroke-width="2" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="100 110">
              ${tourEggs.rays.map(points => `<polyline pathLength="100" points="${points.slice(0, -1).join(' ')}"/>`).join('')}
            </g>
          </g>
          <g class="tour-shower" fill="#fff3be" opacity="0">
            ${Array.from({ length: 10 }, (_, i) =>
              `<circle r="3.2" transform="rotate(${i * 36 + 7}) translate(0 ${54 + 13 * (i % 3)}) scale(${i % 2 ? .65 : 1})"/>`).join('')}
          </g>
        </g>
        <g class="tour-wake" fill="#fff6c7">
          ${Array.from({length: 9}, (_, i) => `<use class="tour-spark-${i}" href="#tourStar"/>`).join('')}
        </g>
        <g class="radial-sync-ring">
          <circle r="113" fill="url(#tourAura)"/>
          <circle r="88" fill="none" stroke="#ffeab8" stroke-width="1.4"/>
          ${Array.from({length: 14}, (_, i) =>
            `<use href="#tourStar" transform="rotate(${i * 360 / 14}) translate(0 ${105 + i % 3 * 11}) scale(${i % 2 ? 1 : .64})" fill="#fffae3"/>`).join('')}
        </g>
        ${tourActor()}
        <g class="tour-dock">
          <rect x="-23" y="-23" width="46" height="126" rx="23" fill="#fcfdff"/>
          <circle class="tour-talk" r="18" fill="#cdd9ff"/>
          <g color="#233253">${dock}</g>
        </g>
        <g class="tour-tip">
          <rect x="435" y="158" width="60" height="32" rx="16" fill="#0c182e"/>
          <text x="465" y="179" fill="white" font-size="15">Talk</text>
        </g>
        <g class="tour-message">
          <rect x="183" y="72" width="225" height="45" rx="22.5" fill="#fbfcff"/>
          <text x="205" y="100" font-size="17" text-anchor="start" fill="#162940">${[...'Hello!'].map((c, i) =>
            `<tspan class="tour-letter-${i}">${c}</tspan>`).join('')}</text>
          <path class="tour-caret" stroke="#504beb" stroke-width="1.6" d="M205 84v20"/>
          <circle cx="385" cy="94" r="15" fill="#504beb"/>
          <path d="M385 101V87m-6 6l6-6 6 6" fill="none" stroke="white" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/>
        </g>
        <g class="tour-heart" fill="#ff9eaf">
          <path d="M0 14C-32-5-10-23 0-10C10-23 32-5 0 14Z"/>
          <use href="#tourStar" fill="white" x="17" y="-13"/>
        </g>
        <circle class="tour-click" r="18" stroke-width="2" fill="none" stroke="white"/>
        <g class="tour-cursor">
          <path d="M0 0L3 30L11 22L17 34L23 31L17 19L29 18Z" fill="#16223c" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/>
        </g>
      </g>
    </svg>`;
}

function directTour(step, track, seeking) {
  // The scene is 680 × 360. The actor pivots at its feet. Only the pilot,
  // gaze and shoulder joints use the original 1000-unit drawing.
  function pose(time, x, y, size = 1, angle = 0, opacity = 1, width = size) {
    return [time, { transform: `translate(${x}px,${y}px) rotate(${angle}deg) scale(${width},${size})`, opacity }];
  }

  const island = time => pose(time, 294, 219, .62);
  const appSlot = [294, 217, .75];
  const desktop = [502, 309, 1.26];
  const dock = [294, 288, 1.22];
  const inApp = time => pose(time, ...appSlot);
  const onDesktop = time => pose(time, ...desktop);
  const atDock = time => pose(time, ...dock);
  const fan = (time, side) => pose(time, 340 + side * 125, 192, 1, side * 10);

  // Sample one continuous path, with linear interpolation between samples.
  // Re-easing each waypoint would brake the shell at the top of every jump.
  function pathFrames(start, end, draw) {
    const count = 32;
    return Array.from({ length: count + 1 }, (_, i) => {
      const u = i / count;
      return [...draw(start + (end - start) * u, u), 'linear'];
    });
  }

  function jump(start, end, from, to, height, sparkle = true) {
    const [x, y, size] = from;
    const [dx, dy, ds] = to.map((v, i) => v - from[i]);
    const point = u => [x + dx * u, y + dy * u - 4 * height * u * (1 - u), size + ds * u];
    // The wake follows the same arc, drifting down after the feet pass.
    if (sparkle) {
      for (let i = 0; i < 9; i++) {
        const u = (i + 1) / 11;
        const [sx, sy] = point(u);
        const t = start + (end - start) * u;
        const r = i % 2 ? .57 : .92;
        track('.tour-spark-' + i, [pose(t, sx, sy, .1, 0, 0), pose(t + .15, sx, sy + 4, r, 22),
          pose(t + .65, sx - Math.sign(dx) * 9, sy + 19 + i % 3 * 6, .2, 86, 0)]);
      }
    }
    return pathFrames(start, end, (t, u) => pose(t, ...point(u), Math.sign(dx) * 13 * Math.sin(Math.PI * u)));
  }

  function scenery() {
    // Each loop closes at its opening pose, including when seeking between steps.
    const d = SHELL_TOUR[step].seconds;
    track('.tour-twinkle', [0, .22, .49, .77, 1].map((u, i) => [u * d, { opacity: i % 2 ? 1 : .34 }]));
    track('.tour-clouds', [[0, {transform: 'translateX(0)'}], [d * .55, {transform: 'translateX(17px)'}],
      [d, {transform: 'translateX(0)'}]]);
    track('.tour-ripples', [pose(0, -7, 0, 1, 0, .3), pose(d * .5, 11, 0, 1, 0, .64), pose(d, -7, 0, 1, 0, .3)]);
    track('.tour-fireflies', [pose(0, -4, 5, 1, 0, 0), pose(d * .36, 4, -6, 1, 0, .96),
      pose(d * .68, -3, -14, 1, 0, .6), pose(d, 6, -23, 1, 0, 0)]);
    const pan = [0, 0, -1, 1, -1][step];
    track('.tour-shore', [pose(0, 0, 0), pose(d * .51, pan * 6, 0, 1.025), pose(d, 0, 0)]);
    track('.tour-pines', [pose(0, 0, 0), pose(d * .51, pan * 18, 2, 1.075), pose(d, 0, 0)]);
    if (step === 0 || step === 4) {
      const t = step === 0 ? .16 : 4.68;
      track('.tour-comet', [pose(t, 390, 6, .4, 17, 0), pose(t + .49, 484, 35, .8, 17, .9),
        pose(t + 1.21, 662, 90, .2, 17, 0)]);
    }
  }

  const fade = (selector, ...stops) => track(selector, stops.map(([t, opacity]) => [t, { opacity }]));
  const rotate = (selector, stops) => track(selector, stops.map(([t, angle]) => [t, { transform: `rotate(${angle}deg)` }]));
  const gaze = (...stops) => track('.tour-gaze', stops.map(([t, x, y]) => pose(t, x, y)));
  const smile = (start, end) => {
    fade('#ghost-eyes', [start, 1], [start + .06, 0], [end, 0], [end + .06, 1]);
    fade('.tour-smile', [start, 0], [start + .06, 1], [end, 1], [end + .06, 0]);
  };
  const squash = (...hits) => track('.tour-body', hits.flatMap(([t, amount]) => [
    pose(t - .12, 0, 0), pose(t, 0, 0, 1 - amount, 0, 1, 1 + amount * .65),
    pose(t + .16, 0, 0, 1 + amount * .55, 0, 1, 1 - amount * .3), pose(t + .41, 0, 0),
  ]));
  const wave = at => rotate('.tour-wave', [[at, 0], [at + .3, 116], [at + .53, 72],
    [at + .75, 114], [at + .96, 84], [at + 1.14, 102], [at + 1.48, 0]]);
  const pulse = (at, x, y) => track('.radial-sync-ring', [
    pose(at, x, y, .22, -16, 0), pose(at + .16, x, y, .68), pose(at + .89, x, y, 1.43, 15, 0),
  ]);
  const click = (...taps) => track('.tour-click', taps.flatMap(([t, x, y]) => [
    pose(t, x, y, .2, 0, 0), pose(t + .09, x, y, .65), pose(t + .48, x, y, 1.7, 0, 0),
  ]));
  const button = time => {
    const returning = step === 4;
    const active = Number(returning);
    track(returning ? '.tour-status' : '.tour-launch', [
      pose(time - .2, 0, 0), pose(time, 0, 0, .91), pose(time + .18, 0, 0, 1.05), pose(time + .34, 0, 0),
    ]);
    fade('.tour-live', [time, active], [time + .15, 1 - active]);
    fade('.tour-launch', [time, 1 - active], [time + .15, active]);
    track('.tour-cursor', [pose(time - 1.25, 552, 195, 1, 0, 0), pose(time - .86, 501, 127),
      pose(time - .26, 441, 89), pose(time, 441, 89, .8), pose(time + .17, 441, 89),
      pose(time + .63, 523, 119, 1, 0, 0)]);
    click([time, 439, 87]);
  };

  scenery();
  // Manual skips get a quick entrance. Automatic joins share a pose.
  if (seeking) track('.tour-foreground', [pose(0, 0, 9, 1, 0, .18), pose(.27, 0, 0)]);
  const blinks = [[.94, 2.21, 4.39], [5.08, 6.36], [1.67, 3.84], [1.14, 2.64, 4.88], [.88, 3.46]][step];
  track('#ghost-eyes', blinks.flatMap(t => [[t, {transform: 'scaleY(1)'}],
    [t + .08, {transform: 'scaleY(.06)'}], [t + .17, {transform: 'scaleY(1)'}]]));

  [meet, hatch, deploy, chat, recall][step]();

  function meet() {
    // The pilot spots the cockpit, banks above it and drops into the suit.
    track('#ghost', [
      ...pathFrames(0, .98, (t, u) => pose(t, -870 + 485 * (1 - (1 - u) ** 2), -84 - 197 * Math.sin(u * 2.05),
        1.04 + .07 * Math.sin(u * Math.PI), -21 + 39 * u)),
      pose(1.17, -377, -223, 1.04, 22), pose(1.82, 44, -418, 1.11, 7),
      pose(2.04, 0, -376), pose(2.32, 0, 39, .9), pose(2.63, 0, -12, 1.04), pose(2.99, 0, 0),
      pose(3.44, -16, -37, 1, -9), pose(3.9, 13, -16, 1, 7), pose(4.8, 0, 0),
    ]);
    gaze([0, 14, 0], [.82, 31, 23], [1.8, 0, 28], [2.49, 0, 0], [3.56, 0, 0], [3.84, 29, 4], [4.55, 0, 0]);
    track('#shell', [[2.18, {filter: 'saturate(.51) brightness(.84)'}],
      [2.46, {filter: 'saturate(1) brightness(1.45)'}], [3, {filter: 'none'}]]);
    pulse(2.2, 340, 192);
    squash([2.34, .14], [3.07, .07]);
    wave(2.88);
    fade('.tour-hint', [3.62, 0], [3.99, 1], [4.42, 0]);
    fade('.tour-preview', [4.36, 1], [4.94, 0]);

    // Frame the living island inside its own print. At the narrow edge of
    // the turn, swap the portrait for the egg on the back of the same card.
    const edge = 6.04;
    track('.tour-plinth', [pose(0, 340, 268, 1.1), pose(1.83, 340, 262, 1.1), pose(2.33, 340, 268, 1.1),
      pose(4.36, 340, 266, 1.1), pose(5.17, 340, 194, .43), pose(5.46, 340, 200, .47),
      pose(5.76, 340, 200, .47), pose(edge, 340, 193, .47, 0, 0, .01)]);
    track('.tour-shadow', [pose(0, 340, 265, 1.27), pose(1.83, 340, 259, 1.27), pose(2.33, 340, 265, 1.27),
      pose(4.36, 340, 263, 1.27), pose(5.17, 340, 193, .66), pose(5.46, 340, 199, .75),
      pose(5.76, 340, 199, .75), pose(edge, 340, 192, .75, 0, 0, .01)]);
    track('#tutorialActorRoot', [pose(0, 340, 264, 1.38), pose(1.83, 340, 258, 1.38), pose(2.33, 340, 264, 1.38),
      pose(2.65, 340, 235, 1.38, -6), pose(3.04, 340, 264, 1.38), pose(3.57, 340, 262, 1.38, 4),
      pose(4.36, 340, 262, 1.38), pose(5.17, 340, 192, .76, -4), pose(5.46, 340, 198, .82),
      pose(5.76, 340, 198, .82), pose(edge, 340, 191, .82, 0, 0, .015)]);
    for (const [name, side] of [['left', -1], ['right', 1]]) {
      const delay = side > 0 ? .12 : 0;
      track('.tour-' + name, [pose(4.61 + delay, 340, 218, .72, 0, 0),
        pose(5.29 + delay, 340 + side * 135, 195, 1, side * 14), fan(5.72 + delay, side)]);
    }
    track('.tour-egg-print', [pose(4.43, 340, 198, 1.28, 0, 0), pose(5.17, 340, 177, .96),
      pose(5.46, 340, 183), pose(5.76, 340, 183), pose(edge, 340, 176, 1, 0, 1, .026), pose(6.4, 340, 183)]);
    fade('.tour-face', [edge - .01, 1], [edge, 0]);
    fade('.tour-new', [edge, 0], [edge + .01, 1]);
    track('.tour-egg', [pose(edge, 340, 157, 1, 0, 0, .02), pose(6.4, 340, 164)]);
  }

  function hatch() {
    for (const [name, side] of [['left', -1], ['right', 1]]) {
      track('.tour-' + name, [fan(0, side), pose(1.37, 340 + side * 121, 188, 1, side * 8),
        pose(2.18, 340 + side * 217, 242, .82, side * 29, 0)]);
    }
    track('.tour-egg-print', [pose(0, 340, 183), pose(1.2, 340, 183), pose(1.4, 340, 183, .95),
      pose(2.13, 340, 206, 1.26, 0, 0)]);
    track('.tour-plinth', [pose(1.61, 340, 335, .58, 0, 0), pose(2.38, 340, 255), pose(2.79, 340, 267),
      pose(5.04, 340, 267), pose(6.19, 340, 259), island(7.16)]);
    track('.tour-shadow', [pose(2, 340, 260, .55, 0, 0), pose(2.79, 340, 265, .9),
      pose(3.95, 340, 265, .94), pose(4.58, 340, 265, .67, 0, .5), pose(5.04, 340, 265, 1.18),
      pose(6.19, 340, 257, 1.18), inApp(7.16)]);

    // Float out of the print, rock on contact, then go still before the break.
    rotate('.egg-orbit', [[0, 0], [1.41, 14], [2.13, 69]]);
    track('.egg-water', [pose(0, 0, 0), pose(1.33, 0, 0, .74, 0, .5), pose(1.94, 0, 0, 1.54, 0, 0)]);
    track('.tour-egg', [pose(0, 340, 164), pose(.87, 340, 157, 1, -4), pose(1.4, 340, 166, .94),
      ...pathFrames(1.53, 2.66, (t, u) => {
        const arc = 4 * u * (1 - u);
        return pose(t, 340 - 15 * arc, 164 + 47 * u - 70 * arc, .98 + .15 * arc, 14 * Math.sin(5 * u) * arc);
      }),
      pose(2.72, 340, 215, .9, -3, 1, 1.07), pose(2.88, 340, 196, 1.04, 4), pose(3.04, 340, 207),
      pose(3.17, 340, 211, .95, -5), pose(3.31, 340, 200, 1.01, 8), pose(3.49, 340, 207, 1, -4),
      pose(3.61, 340, 205, 1.02, 3), pose(3.78, 340, 210, .96, -1), pose(4.02, 340, 210, .96),
      pose(4.17, 340, 201, 1.06)]);
    track('.egg-inlay', [[.16, { strokeDashoffset: 15, opacity: 0 }],
      [.47, { strokeDashoffset: 2, opacity: 1 }], [1.15, { strokeDashoffset: -86, opacity: 1 }],
      [1.41, { strokeDashoffset: -101, opacity: 0 }], [2.73, { strokeDashoffset: -101, opacity: 0 }],
      [3.06, { strokeDashoffset: -46, opacity: 1 }], [3.42, { strokeDashoffset: 15, opacity: 0 }]]);

    // Light runs along the actual inlay, holds, then tears it apart.
    fade('.tour-charge', [0, 0], [1.38, .26], [1.92, .85], [2.84, 0], [3.28, .6], [3.49, .25],
      [3.72, 1], [3.95, .22], [4.14, 1], [4.67, 0]);
    fade('.tour-unbroken', [3.48, 1], [3.52, 0]);
    track('.tour-seam', [[3.08, { strokeDashoffset: 100, opacity: 0 }], [3.56, { strokeDashoffset: 0, opacity: 1 }],
      [3.95, { strokeDashoffset: 0, opacity: 1 }], [4.15, { strokeDashoffset: 0, opacity: 0 }]]);
    track('.tour-shower', [pose(4.02, 0, 0, .24, -22, 0), pose(4.21, 0, -33, 1.13),
      pose(4.89, 0, -38, 1.9, 28, 0)]);
    for (let i = 0; i < tourEggs.quarters.length; i++) {
      const side = i < 2 ? 1 : -1;
      const top = i === 0 || i === 3;
      const y = top ? -2 : 2;
      track('.tour-shard-' + i, [pose(3.52, 0, 0), pose(3.74, side * 2, y),
        ...pathFrames(4.02, 5, (t, u) => pose(t, side * (2 + (top ? 145 : 186) * u),
          y + 46 * u - (top ? 430 : 155) * u * (1 - u),
          1 - .64 * u, side * 147 * u, 1 - u * u, (1 - .64 * u) * Math.cos(u * 3.5)))]);
    }
    track('.tour-cursor', [pose(.1, 486, 294, 1, 0, 0), pose(1.12, 362, 262), pose(1.4, 362, 262, .78),
      pose(1.58, 362, 262), pose(2.18, 407, 202), pose(2.9, 353, 212), pose(3.11, 353, 212, .78),
      pose(3.31, 353, 212), pose(3.74, 432, 269, 1, 0, 0)]);
    click([1.4, 360, 259], [3.11, 353, 210]);
    pulse(4.07, 340, 208);
    track('#tutorialActorRoot', [pose(4.1, 340, 244, .52, 0, 0), pose(4.24, 340, 227, .71, -3),
      pose(4.58, 340, 185, 1.26, -9),
      pose(5.04, 340, 264, 1.14), pose(5.39, 340, 244, 1.14, 5), pose(5.7, 340, 260, 1.14),
      pose(6.19, 340, 256, 1.14), inApp(7.16)]);
    squash([5.05, .17], [5.69, .05]);
    rotate('.tour-wave', [[4.14, 0], [4.56, 108], [5.08, 5], [5.41, 38], [5.84, 0]]);
    rotate('.tour-arm', [[4.14, 0], [4.68, -116], [5.12, -4], [5.47, -29], [5.93, 0]]);
    smile(4.4, 4.95);
    gaze([5.35, 0, 0], [5.65, -24, 4], [6.12, 26, -8], [7.02, 0, 0]);
    track('#mockDeviceFrame', [pose(6.25, 46, 31, .42, 4, 0), pose(6.99, -3, -2, 1.025, -.5), pose(7.4, 0, 0)]);
  }

  function deploy() {
    track('.tour-plinth', [island(0)]);
    button(1.62);
    gaze([0, 0, 0], [.56, 26, -12], [1.63, 26, -12], [2.29, 21, 12], [3.16, 0, 0],
      [3.88, 0, 0], [4.16, -33, 0], [4.85, -33, 0], [5.35, 0, 0]);
    pulse(1.86, 304, 187);
    track('#tutorialActorRoot', [inApp(0), pose(.91, 294, 217, .75, 6), inApp(1.58),
      ...jump(1.95, 3.08, appSlot, desktop, 52),
      pose(3.37, 502, 285, 1.26, -5), onDesktop(3.68), pose(4.37, 502, 309, 1.26, -6), onDesktop(5.38)]);
    track('.tour-shadow', [inApp(1.95), pose(2.24, 324, 217, .4, 0, 0), pose(2.38, 442, 309, .5, 0, 0),
      onDesktop(3.08), pose(3.37, 502, 309, .92), onDesktop(3.68)]);
    squash([1.86, .16], [3.11, .17], [3.69, .06]);
    rotate('.tour-wave', [[1.77, 0], [2.41, 92], [3.18, 6], [3.44, 34], [3.89, 0]]);
    rotate('.tour-arm', [[1.9, 0], [2.56, -75], [3.05, -18], [3.36, -36], [3.9, 0]]);
    // The empty window slips off to the left while the pilot looks back.
    track('.tour-home', [pose(4.12, 0, 0), pose(4.42, 9, 1, 1.01, 1), pose(5.34, -405, 37, .65, -9, 0)]);
  }

  function chat() {
    // Drag by the same point on the suit throughout the swing. Rotate the
    // offset from the feet into scene coordinates for the pointer tip.
    const drag = (t, u) => {
      const p = u * u * (3 - 2 * u);
      const a = Math.sin(u * Math.PI);
      return [t, 502 - 208 * p, 309 - 33 * p - 77 * a, 1.26, 17 * a * Math.cos(u * Math.PI * 1.3)];
    };
    const grab = (t, x, y, size, angle) => {
      const rad = angle * Math.PI / 180;
      return pose(t, x + size * (6 * Math.cos(rad) + 59 * Math.sin(rad)),
        y + size * (6 * Math.sin(rad) - 59 * Math.cos(rad)), .8);
    };
    track('#tutorialActorRoot', [onDesktop(0), ...pathFrames(.81, 2.09, (t, u) => pose(...drag(t, u))),
      pose(2.2, 294, 288, 1.22), pose(2.43, 294, 278, 1.22, -3), atDock(2.66),
      pose(3.71, 294, 288, 1.22, 6), atDock(4.54), pose(5.49, 294, 288, 1.22, -4),
      atDock(5.93), pose(6.33, 294, 268, 1.22, 6), atDock(6.69), atDock(7.6)]);
    track('.tour-shadow', [onDesktop(.81), pose(1.45, 398, 298, .66, 0, .34), atDock(2.2),
      atDock(5.93), pose(6.33, 294, 288, .8, 0, .62), atDock(6.69)]);
    squash([2.21, .11], [3, .065], [5.95, .12], [6.71, .08]);
    rotate('.tour-wave', [[.8, 0], [1.6, 47], [2.29, 0], [5.93, 0], [6.41, 69], [6.98, 0]]);
    rotate('.tour-arm', [[.8, 0], [1.32, -50], [2.24, 0], [3.12, 0], [3.67, -86], [4.47, 0],
      [5.93, 0], [6.35, -62], [7.06, 0]]);
    gaze([0, 0, 0], [.39, 23, 18], [1.38, -21, 4], [2.3, 0, 0], [3, 0, 0], [3.46, 32, -7],
      [4.3, 32, -7], [4.67, -23, -27], [5.5, 0, -27], [5.75, 22, -21], [6.11, 0, 0]);
    smile(6.12, 7.04);

    track('.tour-cursor', [pose(0, 554, 276, 1, 0, 0), pose(.6, 510, 235),
      ...pathFrames(.81, 2.09, (t, u) => grab(...drag(t, u))),
      pose(2.39, 341, 177), pose(2.81, 305, 216), pose(3, 305, 216, .76), pose(3.19, 305, 216),
      pose(3.89, 406, 178), pose(4.26, 406, 178, .76), pose(4.44, 406, 178), pose(4.87, 444, 147),
      pose(5.55, 387, 96), pose(5.81, 387, 96, .75), pose(5.97, 387, 96), pose(6.38, 451, 139, 1, 0, 0)]);
    click([.81, 510, 235], [3, 305, 216], [4.26, 406, 178], [5.81, 387, 96]);
    track('.tour-dock', [pose(3, 358, 196, .32, -8, 0), pose(3.34, 405, 173, 1.08, 2), pose(3.62, 401, 175),
      pose(6.64, 401, 175), pose(7.26, 362, 199, .45, -5, 0)]);
    fade('.tour-talk', [3.59, 0], [3.96, 1]);
    track('.tour-tip', [pose(3.72, -6, 0, .7, 0, 0), pose(4.02, 0, 0), pose(4.36, 0, 0), pose(4.59, 0, 0, .85, 0, 0)]);
    track('.tour-message', [pose(4.26, 87, 65, .25, 4, 0), pose(4.59, 0, -3, 1.03), pose(4.76, 0, 0),
      pose(5.8, 0, 0), pose(6.12, 2, 52, .22, 0, 0)]);
    const typing = [[4.69, 14], [4.82, 24], [4.95, 29], [5.04, 34], [5.15, 44], [5.34, 50]];
    typing.forEach(([t], i) => fade('.tour-letter-' + i, [t, 0], [t + .04, 1]));
    track('.tour-caret', [pose(4.55, 0, 0), ...typing.map(([t, x]) => pose(t, x, 0)),
      pose(5.62, 50, 0), pose(5.7, 50, 0, 1, 0, 0)]);
    track('.tour-heart', [pose(5.94, 295, 149, .15, 0, 0), pose(6.33, 300, 108, 1.17, -9),
      pose(6.59, 307, 116, .95, 5), pose(6.78, 307, 112, 1.08, 8), pose(7.53, 311, 71, .52, -11, 0)]);
  }

  function recall() {
    // Make room for the returning window. After recall, push through the
    // frame to close on the same full-size island as the opening shot.
    track('.tour-home', [pose(0, -405, 37, .65, -9, 0), pose(.92, 6, 0, 1.01, 1), pose(1.28, 0, 0)]);
    track('#mockDeviceFrame', [pose(4.1, 0, 0), pose(4.98, 53, 30, 1.5, 0, 0)]);
    button(2.02);
    pulse(3.37, 294, 189);
    track('.tour-plinth', [island(4.11), pose(5.09, 340, 262, 1.14), pose(5.45, 340, 268, 1.1), pose(6.6, 340, 264, 1.1)]);
    track('#tutorialActorRoot', [atDock(0), ...jump(.22, .92, dock, desktop, 61, false),
      pose(1.25, 502, 309, 1.26, -5), onDesktop(1.98),
      ...jump(2.32, 3.47, desktop, appSlot, 52),
      pose(3.74, 294, 203, .75, 4), inApp(4.1), pose(5.09, 340, 258, 1.42, -5),
      pose(5.45, 340, 264, 1.38, 2), pose(6.6, 340, 260, 1.38)]);
    track('.tour-shadow', [atDock(.22), pose(.56, 397, 298, .62, 0, .4), onDesktop(.92), onDesktop(2.32),
      pose(2.61, 467, 309, .4, 0, 0), pose(3.06, 301, 217, .5, 0, 0), inApp(3.47), inApp(4.11),
      pose(5.09, 340, 259, 1.31), pose(5.45, 340, 265, 1.27), pose(6.6, 340, 261, 1.27)]);
    squash([.13, .11], [.94, .13], [2.23, .16], [3.49, .14], [4.05, .05]);
    gaze([0, 0, 0], [.41, 18, 2], [.99, -26, -19], [2.24, -26, -19], [2.97, -19, 18], [3.84, 0, 0]);
    rotate('.tour-arm', [[.21, 0], [.54, -38], [1.12, 0], [2.28, 0], [2.91, -96], [3.66, 0], [4.98, 0],
      [5.29, -120], [5.51, -76], [5.76, -113], [5.98, -82], [6.15, -99], [6.56, 0]]);
    rotate('.tour-wave', [[.18, 0], [.67, 50], [1.06, 0], [2.29, 0], [2.95, 63], [3.69, 0]]);
    track('#ghost', [pose(4.68, 0, 0), pose(5.26, 7, -34, 1, 9), pose(5.89, -12, -14, 1, -6), pose(6.56, 0, 0)]);
    smile(5.28, 6.11);
  }
}

class TutorialIntroSvgModal {
  constructor(app) {
    this.app = app;
    this.isOpen = false;
    this.tracks = [];
  }

  mount() {
    const dialog = this.container = document.createElement('dialog');
    dialog.id = 'tutorialIntroModalOverlay';
    dialog.className = 'tutorial-modal-overlay';
    dialog.setAttribute('aria-label', 'GhostShell quick tour');
    this.motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    document.body.append(dialog);
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      this.hide();
    });
    dialog.addEventListener('click', event => {
      if (event.target === dialog) this.hide();
    });
    dialog.addEventListener('keydown', event => {
      if (event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        this.go(this.step + (event.key === 'ArrowRight' ? 1 : -1));
      }
    });
    this.onVisibility = () => this.syncPlayback();
    this.onMotion = () => {
      this.playing = !this.motion.matches;
      this.go(this.step);
    };
  }

  show({ isFirstLaunch = false } = {}) {
    if (this.isOpen || typeof document === 'undefined') return;
    this.starterCrew = isFirstLaunch && this.app?.swarmMode &&
      this.app.getStarterSwarm?.().length === 3;
    if (!this.container) this.mount();
    this.isOpen = true;
    this.playing = !this.motion.matches;
    this.render();
    this.container.showModal();
    this.go(0);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.motion.addEventListener('change', this.onMotion);
  }

  hide() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.clearScene();
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.motion.removeEventListener('change', this.onMotion);
    this.container.close();
    this.container.replaceChildren();
    this.stage = this.title = this.copy = this.counter = this.pause = null;
    this.prev = this.next = this.done = this.segments = null;
  }

  toggle() {
    if (this.isOpen) this.hide();
    else this.show();
  }

  clearScene() {
    for (const animation of this.tracks) {
      animation.onfinish = null;
      animation.cancel();
    }
    this.tracks = [];
    this.container.querySelectorAll('[data-poster]').forEach(node => {
      node.removeAttribute('style');
      node.removeAttribute('data-poster');
    });
  }

  go(step, continuous = false) {
    const chapter = SHELL_TOUR[step];
    if (!chapter || !this.isOpen) return;
    const seeking = !continuous && this.tracks.length > 0;
    this.clearScene();
    this.step = step;
    this.ended = false;
    const last = step === SHELL_TOUR.length - 1;
    const reduced = this.motion.matches;
    this.stage.dataset.step = step;
    this.title.textContent = chapter.title;
    this.copy.innerHTML = chapter.text;
    this.counter.textContent = `${step + 1} / ${SHELL_TOUR.length}`;
    this.prev.disabled = step === 0;
    this.next.hidden = last;
    this.done.hidden = !last;
    this.offerDeploy = last && this.canDeploy();
    this.done.textContent = this.offerDeploy ? (this.starterCrew ? 'Deploy Crew' : 'Deploy GhostShell') : 'Done';
    this.pause.hidden = reduced;
    if (!this.container.contains(document.activeElement) || document.activeElement.hidden || document.activeElement.disabled) {
      this.segments[step].focus({ preventScroll: true });
    }
    this.segments.forEach((btn, i) => {
      if (i === step) btn.setAttribute('aria-current', 'step');
      else btn.removeAttribute('aria-current');
      btn.classList.toggle('is-past', i < step);
    });

    // The progress bar and all the SVG tracks share the document clock.
    // Reduced motion uses the drawing at the point of interaction, before the label changes.
    const duration = chapter.seconds * 1000;
    const track = (selector, cues) => {
      const node = this.stage.querySelector(selector);
      if (reduced) {
        node.dataset.poster = '';
        const cue = cues.findLast(([time]) => time <= chapter.poster) || cues[0];
        Object.assign(node.style, cue[1]);
        return;
      }
      const frames = cues.map(([time, properties, easing = 'ease-in-out']) => ({
        ...properties, offset: time / chapter.seconds, easing,
      }));
      if (frames[0].offset > 0) frames.unshift({ ...frames[0], offset: 0 });
      if (frames.at(-1).offset < 1) frames.push({ ...frames.at(-1), offset: 1 });
      this.tracks.push(node.animate(frames, { duration, fill: 'both' }));
    };
    directTour(step, track, seeking);
    if (!reduced) {
      const caption = [
        { opacity: 0, transform: 'translateY(8px)', offset: 0, easing: 'ease-out' },
        { opacity: 1, transform: 'none', offset: 340 / duration },
      ];
      if (!last) caption.push(
        { opacity: 1, transform: 'none', offset: 1 - 210 / duration, easing: 'ease-in' },
        { opacity: 0, transform: 'translateY(-6px)', offset: 1 }
      );
      this.tracks.push(this.title.parentElement.animate(caption, { duration, fill: 'both' }));
      const meter = this.segments[step].firstElementChild.animate(
        { transform: ['scaleX(0)', 'scaleX(1)'] }, { duration, fill: 'both' }
      );
      this.tracks.push(meter);
      meter.onfinish = () => {
        if (!last) return this.go(step + 1, true);
        this.ended = true;
        this.playing = false;
        this.syncPlayback();
      };
      if (!this.playing) {
        for (const animation of this.tracks) animation.currentTime = chapter.poster * 1000;
      }
    }
    this.syncPlayback();
  }

  syncPlayback() {
    const playing = this.playing && !document.hidden;
    if (!this.ended) {
      for (const animation of this.tracks) {
        if (!playing) animation.pause();
        else if (animation.currentTime < animation.effect.getComputedTiming().endTime) animation.play();
      }
    }
    const label = this.ended ? 'Replay tour' : this.playing ? 'Pause tour' : 'Play tour';
    if (this.pause.title === label) return;
    this.pause.title = label;
    this.pause.setAttribute('aria-label', label);
    this.pause.innerHTML = getTutorialIconSvg(this.ended ? 'refresh' : this.playing ? 'pause' : 'play');
  }

  canDeploy() {
    // Replaying the guide should never recall or replace a companion.
    const app = this.app;
    if (this.starterCrew) return app.swarmMode && !app.deployedShells?.size && typeof app.deployTopSwarm === 'function';
    return !!app && (!app.currentShellId || app.currentShellId === 'ghostshell_shimeji') &&
      !app.deployedShells?.size && !app.isShellDeployed?.('ghostshell_shimeji') &&
      !app.swarmMode && typeof app.toggleShellDeployment === 'function';
  }

  async popOutLive() {
    if (this.done.disabled) return;
    if (!this.offerDeploy || !this.canDeploy()) return this.hide();
    const button = this.done;
    button.disabled = true;
    try {
      if (this.starterCrew) await this.app.deployTopSwarm();
      else await this.app.toggleShellDeployment('ghostshell_shimeji');
      if (button === this.done) this.hide();
    } catch (error) {
      console.warn('[Tutorial] Unable to deploy GhostShell', error);
      if (button !== this.done) return;
      this.copy.textContent = 'Couldn’t deploy GhostShell. Close the tour and try Deploy again.';
      button.disabled = false;
    }
  }

  render() {
    const icon = getTutorialIconSvg;
    this.container.innerHTML = `
      <div class="tutorial-card" id="tutorialIntroCard">
        <header class="tour-header">
          <span class="tour-brand">${icon('sparkles')} Quick tour</span>
          <button type="button" id="tutorialBtnClose" aria-label="Close tour" title="Close tour (Esc)">${icon('close', 17)}</button>
        </header>
        <div id="tutorialStageViewport">${tourIllustration()}</div>
        <div class="tour-caption" aria-live="polite" aria-atomic="true">
          <h2 id="tourTitle"></h2>
          <p id="tourCopy"></p>
        </div>
        <footer class="tour-controls">
          <div class="tour-transport">
            <button type="button" id="tourPrevious" title="Previous step (←)" aria-label="Previous step">${icon('chevronLeft', 18)}</button>
            <button type="button" id="btnScrubLoop" aria-label="Pause tour">${icon('pause')}</button>
          </div>
          <nav aria-label="Tour steps" class="tour-progress">
            ${SHELL_TOUR.map(({id, label}, i) => `
              <button type="button" class="tutorial-scrubber-pill" id="${id}" title="${label}"
                aria-label="${i + 1} of ${SHELL_TOUR.length}, ${label}"><span></span></button>`).join('')}
            <span class="tour-count" aria-hidden="true"></span>
          </nav>
          <button type="button" class="tour-next" id="tourNext" autofocus>Next ${icon('arrowRight', 16)}</button>
          <button type="button" class="tour-next" id="btnPopOutLive" hidden>Deploy GhostShell</button>
        </footer>
      </div>`;

    const find = sel => this.container.querySelector(sel);
    this.stage = find('#tutorialStageViewport');
    this.title = find('#tourTitle');
    this.copy = find('#tourCopy');
    this.counter = find('.tour-count');
    this.pause = find('#btnScrubLoop');
    this.prev = find('#tourPrevious');
    this.next = find('#tourNext');
    this.done = find('#btnPopOutLive');
    this.segments = this.container.querySelectorAll('.tutorial-scrubber-pill');
    // The container can also be rendered as markup for a headless preview.
    if (!this.next) return;
    find('#tutorialBtnClose').addEventListener('click', () => this.hide());
    this.prev.addEventListener('click', () => this.go(this.step - 1));
    this.next.addEventListener('click', () => this.go(this.step + 1));
    this.segments.forEach((button, i) => button.addEventListener('click', () => this.go(i)));
    this.pause.addEventListener('click', () => {
      this.playing = !this.playing;
      if (this.ended) this.go(0);
      else this.syncPlayback();
    });
    this.done.addEventListener('click', () => this.popOutLive());
  }
}

if (typeof module !== 'undefined') module.exports = { TutorialIntroSvgModal, getTutorialIconSvg };
