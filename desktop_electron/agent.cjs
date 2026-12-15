#!/usr/bin/env node
'use strict';

// The agent owns a single child window over a private IPC channel. No HTTP
// server, provider credentials, shared settings or access to other sessions.
const fs = require('node:fs');
const path = require('node:path');
const {fork} = require('node:child_process');
const {createInterface} = require('node:readline');
const {pathToFileURL} = require('node:url');
const root = path.resolve(__dirname, '..');
const safe = /^[a-z0-9][a-z0-9_-]{0,95}$/;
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

const str = {type:'string', minLength:1, maxLength:96, pattern:safe.source};
const corner = {type:'string', enum:['bottom-right','bottom-left','top-right','top-left']};
const specs = [
  ['shell_list', 'List installed IDs. Pass an ID to see its playable GIF actions.', {id:str}],
  ['shell_deploy', 'Show one personal desktop companion for this connection. Defaults to ghostshell.', {id:str, corner}],
  ['shell_status', 'Check this connection’s companion and current action.', {}],
  ['shell_act', 'Play one installed clip. Returns to idle after the requested duration.', {action:str, seconds:{type:'integer',minimum:1, maximum:30}}, ['action']],
  ['shell_say', 'Display your own short plain-text message in a bubble for eight seconds.', {text:{type:'string',minLength:1,maxLength:240}}, ['text']],
  ['shell_move', 'Move this companion to a corner of the primary work area.', {corner}, ['corner']],
  ['shell_recall', 'Close your companion and leave other apps and sessions running.', {}]
].map(([name,description,properties,required=[]])=>({name,description,inputSchema:{type:'object',properties,required,additionalProperties:false}}));

function validate(name, args) {
  const spec = specs.find(t => t.name === name);
  if (!spec || !args || typeof args !== 'object' || Array.isArray(args)) throw Error('Unknown tool or invalid arguments.');
  const {properties, required} = spec.inputSchema;
  if (required.some(key=>!Object.hasOwn(args,key))) throw Error('Required: '+required.join(', '));
  for (const [key,v] of Object.entries(args)) {
    const def = properties[key];
    if (!Object.hasOwn(properties,key) || (def.type === 'integer'
      ? !Number.isInteger(v) || v<def.minimum || v>def.maximum
      : typeof v !== 'string' || !v.trim() || v.length>def.maxLength || (def.pattern && !safe.test(v)) ||
        (def.enum && !def.enum.includes(v)))) throw Error('Invalid argument: '+key);
  }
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

async function rpc(client, msg) {
  const {id,method,params} = msg || {};
  const error=(code,message)=>({jsonrpc:'2.0',id:id??null,error:{code,message}});
  if (msg?.jsonrpc!=='2.0' || typeof method!=='string') return error(-32600,'Invalid request');
  if (id===undefined) return;
  let result;
  switch (method) {
    case 'initialize': {
      const versions=['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
      result={protocolVersion:versions.includes(params?.protocolVersion)?params.protocolVersion:versions[0],
        serverInfo:{name:'ghostshell',version:'1.0.0'},capabilities:{tools:{}}};
      break;
    }
    case 'ping': result={};break;
    case 'tools/list':result={tools:specs};break;
    case 'tools/call':
      try {
        const value=await client.call(params?.name,params?.arguments);
        result={content:[{type:'text',text:JSON.stringify(value)}]};
      } catch (e) { result={isError:true,content:[{type:'text',text:e.message}]}; }
      break;
    default:return error(-32601,'Method not found');
  }
  return {jsonrpc:'2.0',id,result};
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
module.exports={library,session,rpc};
if (require.main===module) main().catch(e=>{console.error(e.message);process.exitCode=1;});
