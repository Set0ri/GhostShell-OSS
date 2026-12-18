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

function session(open = windowChannel, base = root) {
  let channel, active;
  function close() {
    channel?.close();
    channel = active = null;
    return {deployed:false};
  }
  async function call(name, args={}) {
    validate(name,args);
    if (name==='shell_recall') return close();
    if (name==='shell_list') {
      const all=library(base);
      if (!args.id) return {installed:[...all.keys()]};
      if (!all.has(args.id)) throw Error('Unknown shell. Use shell_list.');
      return {id:args.id, actions:all.get(args.id).clips};
    }
    if (name==='shell_status' && !channel) return {deployed:false};
    const command = {name,...args};
    if (name==='shell_deploy' || name==='shell_act') {
      const id = name==='shell_deploy' ? args.id || 'ghostshell' : active;
      if (!id) throw Error('Use shell_deploy first.');
      const pack=library(base).get(id);
      const action = args.action || 'idle';
      if (!pack?.clips.includes(action)) throw Error('Unavailable shell or action. Check shell_list.');
      command.id=id;
      command.action=action;
      command.url=pathToFileURL(path.join(pack.home,action+'.gif')).href;
      if (!channel) {
        const next=open(()=>{if (channel===next) channel=active=null;});
        channel=next;
      }
    }
    if (!channel) throw Error('Use shell_deploy first.');
    const result=await channel.send(command);
    if (name==='shell_deploy') active=command.id;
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
