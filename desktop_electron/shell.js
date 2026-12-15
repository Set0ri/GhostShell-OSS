#!/usr/bin/env node
'use strict';

const path = require('node:path');
const {parseArgs} = require('node:util');
const {spawn} = require('node:child_process');
const loom = require('./shell_loom');

const help = `ShellLoom HD for GhostShell desktop

  node desktop_electron/shell.js plan
  node desktop_electron/shell.js create "Shell name" --from <art-folder> [--deploy]
  node desktop_electron/shell.js deploy <shell-id>

Supply idle, walk and run as PNG sheets or finished animated GIFs.
Create installs a local pack. Deploy opens it on this desktop.`;

function launch(slug) {
  const child = spawn(require('electron'), [__dirname, '--loom-deploy=' + slug],
    {detached:true, stdio:'ignore', windowsHide:true});
  child.on('error', error => { console.error(error.message); process.exitCode = 1; });
  child.unref();
}

async function run(argv, {packs, deploy = launch} = {}) {
  const {positionals:[command, name, ...extra], values} = parseArgs({
    args:argv, allowPositionals:true, options:{
      from:{type:'string'}, deploy:{type:'boolean'}, help:{type:'boolean', short:'h'}
    }
  });
  if (values.help || !command) return help;
  if (command === 'plan' && !name) {
    return [loom.plan.turnaround, ...loom.keys.map(k => k + '.png\n' + loom.plan.brief(k))].join('\n\n');
  }
  if (!name || extra.length) throw Error(help);
  if (command === 'deploy' && !values.from && !values.deploy) {
    const {slug} = loom.installed(name, packs);
    deploy(slug);
    return 'Requested desktop deployment of ' + slug;
  }
  if (command !== 'create' || !values.from) throw Error(help);
  loom.identity(name);
  const clips = {};
  for (const action of loom.keys) {
    clips[action] = await loom.render(action, loom.readSource(values.from, action));
  }
  const {slug, target} = loom.install(name, clips, packs);
  if (values.deploy) deploy(slug);
  return 'Created ' + slug + ' in ' + target + '\n' +
    (values.deploy ? 'Requested desktop deployment.' : 'Run node desktop_electron/shell.js deploy ' + slug);
}

if (require.main === module) run(process.argv.slice(2)).then(console.log).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
module.exports = {run};
