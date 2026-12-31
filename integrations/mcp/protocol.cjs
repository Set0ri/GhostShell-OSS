'use strict';

// The MCP contract is independent of Electron, the host filesystem and user credentials.
const safe = /^[a-z0-9][a-z0-9_-]{0,95}$/;
const str = {type:'string', minLength:1, maxLength:96, pattern:safe.source};
const corner = {type:'string', enum:['bottom-right','bottom-left','top-right','top-left']};
const specs = [
  ['shell_list', 'List installed IDs. Pass an ID for actions, transformations and their supported actions.', {id:str}],
  ['shell_deploy', 'Show one personal desktop companion for this connection. Defaults to ghostshell.', {id:str, corner}],
  ['shell_status', 'Check this connection’s companion and current action.', {}],
  ['shell_act', 'Play an action. Use theme_transform with a listed form ID to change form. Subsequent actions return to that form’s idle. Use idle with form "base" to reset.', {action:str, form:str, seconds:{type:'integer',minimum:1, maximum:30}}, ['action']],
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

module.exports = {safe, validate, rpc};
