'use strict';
const {session,rpc}=require('../agent.cjs');
const assert=require('node:assert/strict');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
async function run() {
  const sent=[];
  const fake=()=>({send:async m=>{sent.push(m);return {deployed:true,id:m.id}},close(){}});
  const a=session(fake), b=session(fake);
  assert.equal((await a.call('shell_status')).deployed,false);
  await assert.rejects(a.call('shell_say',{text:'hello'}));
  for(const input of [{id:'../x'},{id:'not_a_real_id'},{url:'file:///x'},{id:null},{constructor:'x'}]) {
    await assert.rejects(a.call('shell_deploy',input));
  }
  assert.equal(sent.length,0);
  assert((await a.call('shell_list')).installed.includes('ghostshell'));
  assert((await a.call('shell_list',{id:'ghostshell'})).actions.includes('cheer'));
  await a.call('shell_deploy');
  await b.call('shell_deploy',{id:'ghostshell_ghost'});
  await assert.rejects(a.call('shell_act',{action:'../../x'}));
  await assert.rejects(a.call('shell_act',{action:'idle',seconds:100}));
  await assert.rejects(a.call('shell_say',{text:'x'.repeat(241)}));
  await a.call('shell_act',{action:'cheer',seconds:2});
  assert(sent.at(-1).url.endsWith('/ghostshell/cheer.gif'));
  await a.call('shell_recall');
  await b.call('shell_act',{action:'idle'});
  assert(sent.at(-1).url.endsWith('/ghostshell_ghost/idle.gif'));
  const msg={method:'tools/call',jsonrpc:'2.0',params:{name:'shell_deploy'}};
  const n=sent.length;
  assert.equal(await rpc(a,msg),undefined);
  assert.equal(sent.length,n);
  const raw=['{',JSON.stringify({...msg,id:0,method:'initialize'}),JSON.stringify({...msg,method:'notifications/initialized'}),
    JSON.stringify({...msg,id:1,method:'tools/list'}),JSON.stringify({...msg,id:2,params:{name:'shell_status'}})];
  const r=spawnSync(process.execPath,[path.resolve(__dirname,'../agent.cjs')],{input:raw.join('\n'),encoding:'utf8',timeout:5000});
  assert.equal(r.status,0);
  const [bad,init,tools,status]=r.stdout.trim().split('\n').map(s=>JSON.parse(s));
  assert.equal(bad.error.code,-32700);
  assert.equal(init.id,0);
  assert.equal(tools.result.tools.length,7);
  assert.equal(JSON.parse(status.result.content[0].text).deployed,false);
}
run().catch(e=>{console.error(e);process.exitCode=1;});
