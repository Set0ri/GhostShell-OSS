// Package the approved desktop deliveries byte-for-byte. No new drawings or timing.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'../..');
const source = path.join(root, 'desktop_electron/renderer');
const out = path.join(root, 'shared/shelldex/growth');
const {levels, stages, rewards, names} = require(path.join(source, 'js/shell_growth'));
const { scenes } = require(path.join(source, 'js/components/shelldex_hatch'));
const actions = ['idle','wave','walk','jump','cheer','sleep','run','fall','dragged'];
const eggs = ['nightbud','snowdrop'];
const shells = {};
const refresh = process.argv.includes('--refresh');
for (const [id,name] of names) {
  const slug = id.replace(/_shimeji$/, '');
  const pack = path.join(root, 'packs/local_imported',slug);
  const milk = name === 'Milk';
  const egg = eggs[Number(milk)];
  shells[slug] = {name, egg, scene:milk ? 'blossom':'grove', art:milk ? 'orbi_pink':'ghostshell',
    greeting:milk ? 'Did I sleep through breakfast?' : 'I heard you through the shell.'};
  const scene = scenes.find(s => s.id === shells[slug].scene);
  shells[slug].beat = scene.beat;
  assert.ok(fs.statSync(path.join(out,scene.id+'.m4a')).size > 10000, 'Missing reveal score');
  const aliases = milk ? ['baby_', '', 'cloud_falcon_', 'hush_owl_', 'moon_moth_']
    : ['baby_', '', 'whitefoot_', 'briar_', 'forest_keeper_'];
  function deliver(src, dest) {
    const file = path.join(out,dest);
    if (refresh) {
      fs.mkdirSync(path.dirname(file), {recursive:true});
      fs.copyFileSync(src,file);
    }
    assert.ok(fs.statSync(file).size > 256, dest);
    if (fs.existsSync(src)) assert.ok(fs.readFileSync(src).equals(fs.readFileSync(file)), dest);
  }
  deliver(path.join(source,'assets/shelldex/hatch',egg+'.png'), 'assets/shelldex/hatch/'+egg+'.png');
  deliver(path.join(pack,'hatch.gif'), slug+'/hatch.gif');
  deliver(path.join(pack,'baby_yawn.gif'), slug+'/yawn.gif');
  stages.forEach(({form},i) => {
    const prefix = i === 1 ? '' : form+'--';
    if (refresh) assert.ok(fs.readFileSync(path.join(pack,prefix+'idle.webp')).equals(
      fs.readFileSync(path.join(pack,aliases[i]+'idle.webp'))), 'Verify legacy idle for '+name+' '+form);
    for (const action of actions) {
      const clip = action === 'idle' ? aliases[i]+'idle.gif' : prefix+action+'.webp';
      deliver(path.join(pack,clip), slug+'/'+form+'/'+action+path.extname(clip));
    }
  });
}
const rules = JSON.stringify({levels,stages,rewards,actions,shells},null,2)+'\n';
const file = path.join(out,'rules.json');
if (refresh) fs.writeFileSync(file,rules);
assert.equal(fs.readFileSync(file,'utf8'),rules);
const sceneRules = 'const MobileGrowth = ' + JSON.stringify({shells, stages}) + ';\n';
if (refresh) fs.writeFileSync(path.join(out,'rules.js'),sceneRules);
assert.equal(fs.readFileSync(path.join(out,'rules.js'),'utf8'),sceneRules);
