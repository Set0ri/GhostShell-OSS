#!/usr/bin/env node
'use strict';
// A portable setup entry point. Never edits another client's configuration.
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const desktop = path.resolve(__dirname, '../../apps/desktop');
const server = path.join(desktop,'agent.cjs');
if (Number(process.versions.node.split('.')[0]) < 20) throw Error('Install Node.js 22 or 24 LTS and run setup again.');
if (!fs.existsSync(path.join(desktop, 'node_modules/electron/path.txt'))) {
  const win = process.platform === 'win32';
  const command = fs.existsSync(path.join(desktop,'node_modules')) ? 'install' : 'ci';
  const install = spawnSync(win ? 'npm.cmd' : 'npm', [command,'--include=dev','--no-audit','--no-fund'], {
    cwd:desktop,stdio:['ignore',2,2],shell:win
  });
  if (install.status !== 0) throw Error('Install failed. Check npm, network access and the Electron download.');
}
const electron = require(path.join(desktop, 'node_modules/electron'));
if (!fs.existsSync(electron)) throw Error('Electron is missing. Repair the desktop installation first.');
// Standalone agent setup does not run the desktop build.
const starters = spawnSync(process.platform === 'win32' ? 'python' : 'python3',
  [path.resolve(__dirname, '../release/prepare_starters.py')], {stdio:['ignore', 2, 2]});
if (starters.status !== 0) throw Error('Could not prepare the offline starters. See packs/README.md.');
const lines = [
  {method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'setup',version:'1'}}},
  {method:'tools/list'},
  {method:'tools/call',params:{name:'shell_list',arguments:{id:'ghostshell'}}}
].map((request,i)=>JSON.stringify({...request,jsonrpc:'2.0',id:i+1})).join('\n');
const probe = spawnSync(process.execPath,[server],{input:lines+'\n',encoding:'utf8',timeout:15000});
if (probe.status !== 0) throw Error(probe.stderr || 'MCP probe failed.');
const [init,tools,list] = probe.stdout.trim().split('\n').map(s=>JSON.parse(s));
if (!init.result?.capabilities?.tools || !tools.result.tools.some(t=>t.name==='shell_deploy')
    || list.result.isError || !JSON.parse(list.result.content[0].text).actions.includes('idle')) {
  throw Error('MCP server or default companion is incomplete.');
}
console.error('GhostShell is ready. Merge this entry into your local MCP configuration.');
console.log(JSON.stringify({mcpServers:{ghostshell:{command:process.execPath,args:[server]}}},null,2));
