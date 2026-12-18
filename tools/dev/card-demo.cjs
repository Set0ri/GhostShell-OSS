// Build an offline, one-card demo from the real renderer and an installed Oden pack.
// node scripts/visual/card-demo.cjs /path/to/demo.html [path/to/nightlight_pastoral_hd]
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const renderer = path.join(root, 'apps/desktop/renderer');
const slug = 'nightlight_pastoral_hd';
const packRoot = process.argv[3] || path.join(root, 'packs/local_imported', slug);
const output = process.argv[2];
if (!output) throw Error('Provide an output HTML path');
const entry = require('../../shared/shelldex/registry.json').shells.find(p => p.slug === slug);
const manifest = JSON.parse(fs.readFileSync(path.join(packRoot, 'manifest.json'), 'utf8'));
const read = file => fs.readFileSync(path.join(renderer, file), 'utf8');
const embed = file => 'data:image/' + path.extname(file).slice(1) + ';base64,' + fs.readFileSync(file, 'base64');
const json = value => JSON.stringify(value).replace(/</g, '\\u003c');
const clips = {};
for (const key of ['idle', 'wave', 'walk', 'jump', 'cheer', 'run', 'wink', 'flip', 'balloon', 'sleep']) {
  const file = manifest.sprites[key];
  if (file && /^[a-z0-9_-]+\.gif$/.test(file)) clips[key] = embed(path.join(packRoot, file));
}
const {cardMetadata} = require('../../apps/desktop/shelldex_registry');
const pack = {...entry, ...cardMetadata(entry), actions:Object.keys(manifest.sprites), localActions:Object.keys(clips), generation:manifest.generation};
const art = Object.fromEntries(['ghostshell', 'islands/ghostshell', 'depth/ghostshell-sky'].map(key =>
  [key, embed(path.join(renderer, '../../../shared/scenes/still-worlds', key + '.webp'))]));
const css = ['shelldex', 'shelldex-depth', 'pack_card', 'shelldex-hatch', 'card-backs'].map(name =>
  read('css/' + name + '.css').replace(/url\(['"]?([^'")]+)['"]?\)/g, (_, url) => {
    if (!url.includes('cards/card-backs/')) return 'none';
    return 'url("' + embed(path.resolve(renderer, 'css', url)) + '")';
  })).join('\n');
const js = ['hud_icons','shell_print','prints','panorama','shell_light','stage_island_effects','pack_card'].map(name =>
  read((['prints','panorama'].includes(name) ? '../../../shared/shelldex/card/' : name === 'shell_light' ? '../../../shared/scenes/' : 'js/components/') + name + '.js').replace(/<\/script/gi,'<\\/script')).join('\n;\n');

fs.writeFileSync(output, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0a121e">
<title>Oden · GhostShell</title>
<style>
* { box-sizing:border-box; }
body { margin:0; background:#0b1320; color:white; font:14px/1.35 -apple-system,BlinkMacSystemFont,system-ui,sans-serif; }
button { background:transparent; border:0; font:inherit; color:inherit; padding:0; cursor:pointer; }
button:focus-visible, summary:focus-visible { outline:2px solid #a2ead6; outline-offset:3px; }
${css}
#demo { border:0; margin:auto; width:min(416px, 100vw - 36px, (100dvh - 136px) / 1.5); bottom:76px; color-scheme:dark; }
#demo::backdrop { background:radial-gradient(ellipse 700px 550px at 50% 20%, #233a45 0%, transparent 87%),linear-gradient(#121d2c,#090f19); }
#demo .dex-round, #demo .pack-install { display:none; }
#demo .pack-card-controls { top:calc(100% + 18px); }
#demo .pack-card-controls nav { gap:3px; background:#ffffff0b; }
#demo .pack-card-controls nav button { width:48px; height:38px; }
#demo .pack-card-controls nav [aria-pressed=true] { background:#ffffff24; }
#demo .hint { pointer-events:none; position:absolute; left:50%; top:calc(100% + 75px); translate:-50% 0; width:max-content;
  max-width:96vw; color:#a7b8c8; font-size:12px; letter-spacing:.01em; text-align:center; }
#demo .pack-back-menu button { line-height:1.3; }
#demo .dex-detail-face:focus:not(:focus-visible), #demo .pack-meta:focus:not(:focus-visible), #demo .pack-back:focus:not(:focus-visible) { outline:none; }
@media(max-height:520px) {
  #demo { bottom:32px; width:min(100vw - 30px,(100dvh - 78px) / 1.5); }
  #demo .pack-card-controls { top:calc(100% + 8px); }
  #demo .hint { display:none; }
}
</style>
</head>
<body>
<dialog id="demo" class="dex-pack-detail"></dialog>
<script>
${js}
</script>
<script>
const pack = ${json(pack)};
const art = ${json(art)};
const clips = ${json(clips)};
const portrait = ${json(embed(path.join(packRoot, 'preview.png')))};
const dex = new ShellPrintView();
dex._artUrl = key => art[key];
dex._getAllShells = () => [pack];
dex.getHabitat = () => ({number:'001',island:{name:'Yggdrasil Nocturne',accent:'#94f4d0',stageFloor:54}});
dex.motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
dex.state = {cardBack:'Eclipse',catchLight:true};
const dialog = document.querySelector('#demo');
const viewer = createPackCard({
  app:{shelldex:dex}, dialog, shellId:p=>p.id, action:()=>'', localArt:()=>key=>clips[key], portraitSource:()=>portrait
});
const faces = Array.from(dialog.querySelectorAll('button[data-side]'));
const hint = document.createElement('div');
hint.className = 'hint';
hint.setAttribute('aria-live','polite');
dialog.append(hint);
function promptForFace() {
  hint.textContent = ['Tap the artwork to turn the card', 'Tap the bottom row for credits and specs', 'Tap the selected icon again to change the back'][dialog.dataset.side];
}
new MutationObserver(promptForFace).observe(dialog,{attributes:true,attributeFilter:['data-side']});
dialog.addEventListener('click', event => { if (event.target === dialog) event.stopImmediatePropagation(); }, true);
dialog.addEventListener('cancel', event => { event.preventDefault(); faces[0].click(); });
dialog.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.target.closest('.pack-back-menu,.pack-actions,.pack-info')) return;
  const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
  if (delta) {
    event.preventDefault();
    faces[(Number(dialog.dataset.side) + delta + 3) % 3].click();
  }
},true);
const initial = {front:0,panorama:1,back:2};
viewer.open(pack,[pack],[pack],initial[location.hash.slice(1)] || 0);
promptForFace();
</script>
</body>
</html>`);
console.log('Saved', output, 'with', Object.keys(clips).length, 'sample clips.');
