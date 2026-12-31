#!/usr/bin/env node
'use strict';

// The agent owns a single child window over a private IPC channel. No HTTP
// server, provider credentials, shared settings or access to other sessions.
const fs = require('node:fs');
const path = require('node:path');
const {fork} = require('node:child_process');
const {createInterface} = require('node:readline');
const {pathToFileURL} = require('node:url');
const root = path.resolve(__dirname, '..', '..');
const {safe, validate, rpc} = require('../../integrations/mcp/protocol.cjs');
const {readPackManifest,readPackClips,readPackMotion} = require('./pack_clips');
const folders = ['assets/characters', 'packs/installed', 'packs/local_imported'];

function library(base = root) {
  const packs = new Map();
  for (const folder of folders) {
    const dir = path.join(base, folder);
    if (!fs.existsSync(dir) || fs.lstatSync(dir).isSymbolicLink()) continue;
    for (const d of fs.readdirSync(dir, {withFileTypes:true})) {
      if (!d.isDirectory() || !safe.test(d.name) || packs.has(d.name)) continue;
      const home = path.join(dir, d.name);
      const clips = fs.readdirSync(home, {withFileTypes:true})
        .filter(f => f.isFile() && f.name.endsWith('.gif') && safe.test(f.name.slice(0, -4)))
        .map(f => f.name.slice(0,-4)).sort();
      if (clips.includes('idle')) packs.set(d.name, {home, clips});
    }
  }
  return packs;
}

function windowChannel(onClosed) {
  const env = {...process.env};
  delete env.ELECTRON_RUN_AS_NODE;
  const child = fork(path.join(__dirname,'agent-window.cjs'), [], {
    execPath:require('electron'), env, stdio:['ignore','ignore','inherit','ipc']
  });
  let waiting;
  function closed() {
    if (waiting) waiting.reject(Error('Companion closed. Check that a graphical desktop is available.'));
    waiting = null;
    onClosed();
  }
  child.once('error', closed);
  child.once('exit', closed);
  child.on('message', response => {
    if (!waiting) return;
    if (response.error) waiting.reject(Error(response.error));
    else waiting.resolve(response);
    waiting = null;
  });
  return {
    close() { if (child.connected) child.disconnect(); },
    send(message) {
      return new Promise((resolve,reject)=>{
        const timer = setTimeout(()=>{
          waiting = null;
          if (child.connected) child.disconnect();
          reject(Error('Desktop did not acknowledge the request.'));
        },15000);
        waiting = {resolve: v=>{clearTimeout(timer);resolve(v);}, reject:e=>{clearTimeout(timer);reject(e);}};
        child.send(message, e=>{ if (e) closed(); });
      });
    }
  };
}

// Read only the installed pack's declared, complete transformations. The
// caller can request a public ID but never supply a file or an idle URL.
function variants(pack) {
  if (!fs.lstatSync(path.join(pack.home,'manifest.json'),{throwIfNoEntry:false})?.isFile()) return [];
  const manifest=readPackManifest(pack.home);
  if (!Array.isArray(manifest.motion?.transformations)) return [];
  const clips=readPackClips(pack.home,manifest);
  const motion=readPackMotion(pack.home,manifest,clips);
  return (motion?.transformations || []).map(entry=>{
    const artwork=motion.forms[entry.id];
    const actions=Object.keys(clips).filter(key=>artwork[clips[key]] && safe.test(key));
    return {info:{...entry,actions},artwork,clips,durations:motion.durations};
  });
}

function session(open = windowChannel, base = root) {
  let channel, active, activeForm;
  function close() {
    channel?.close();
    channel = active = activeForm = null;
    return {deployed:false};
  }
  async function call(name, args={}) {
    validate(name,args);
    if (name==='shell_recall') return close();
    if (name==='shell_list') {
      const all=library(base);
      if (!args.id) return {installed:[...all.keys()]};
      if (!all.has(args.id)) throw Error('Unknown shell. Use shell_list.');
      const pack=all.get(args.id);
      const forms=variants(pack).map(v=>v.info);
      return {id:args.id, actions:pack.clips, ...(forms.length ? {forms} : {})};
    }
    if (name==='shell_status' && !channel) return {deployed:false};
    const command = {name,...args};
    if (name==='shell_deploy' || name==='shell_act') {
      const id = name==='shell_deploy' ? args.id || 'ghostshell' : active;
      if (!id) throw Error('Use shell_deploy first.');
      const pack=library(base).get(id);
      const action = args.action || 'idle';
      if (!pack) throw Error('Unavailable shell. Check shell_list.');
      command.id=id;
      command.action=action;
      const url=file=>pathToFileURL(path.join(pack.home,file)).href;
      const form=name==='shell_act' && (args.form || activeForm);
      if (form && form!=='base') {
        const v=variants(pack).find(v=>v.info.id===form);
        if (!v || !v.info.actions.includes(action)) throw Error('Unavailable form or action. Check shell_list or return to base.');
        if (form!==activeForm && action!=='theme_transform') throw Error('Change form with theme_transform first.');
        command.form=form;
        command.url=url(v.artwork[v.clips[action]]);
        command.idleURL=url(v.artwork[v.clips.idle]);
        command.durationMs=v.durations[v.clips[action]];
      } else {
        if (!pack.clips.includes(action)) throw Error('Unavailable action. Check shell_list.');
        command.url=url(action+'.gif');
        command.idleURL=url('idle.gif');
      }
      if (!channel) {
        const next=open(()=>{if (channel===next) channel=active=activeForm=null;});
        channel=next;
      }
    }
    if (!channel) throw Error('Use shell_deploy first.');
    const result=await channel.send(command);
    if (name==='shell_deploy') active=command.id;
    if (command.url) activeForm=command.form==='base' ? null : command.form;
    return result;
  }
  return {call,close};
}

async function main() {
  const client=session();
  if (process.argv[2]==='config') {
    const entry={command:process.execPath,args:[__filename]};
    console.log(JSON.stringify({mcpServers:{ghostshell:entry}},null,2));
    return;
  }
  const write=obj=>process.stdout.write(JSON.stringify(obj)+'\n');
  for (const signal of ['SIGTERM','SIGINT']) process.once(signal,()=>{client.close();process.exit(0);});
  try {
    for await (const line of createInterface({input:process.stdin, crlfDelay:Infinity})) {
      let request;
      try {request=JSON.parse(line);} catch {
        write({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Invalid JSON'}});continue;
      }
      const answer=await rpc(client,request);
      if (answer) write(answer);
    }
  } finally {client.close();}
}
module.exports={library,session,rpc,main};
if (require.main===module) main().catch(e=>{console.error(e.message);process.exitCode=1;});
