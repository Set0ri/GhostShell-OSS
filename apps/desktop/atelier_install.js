'use strict';
// One full, reviewed action at a time across IPC. A hidden staging directory
// becomes both the local registry entry and the installed pack in one rename.
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash,randomUUID} = require('node:crypto');
const gates = require('./renderer/studio/production');
const loom = require('./renderer/js/shell_loom_studio');
const roster = require('./renderer/js/shell_roster');
const check=(value,message)=>{if(!value)throw Error(message);};
const digest=data=>createHash('sha256').update(data).digest('hex');
const json=(file,value)=>fs.writeFile(file,JSON.stringify(value,null,2)+'\n',{flag:'wx'});
function installer(root, unavailable) {
  let active, busy=false;
  async function start({project:p,reference:r,starter}){
    check(!active,'Another installation is in progress.');
    const slug=p.metadata.slug;
    check(/^[a-z0-9][a-z0-9_]{0,63}$/.test(slug)&&!slug.endsWith('_shimeji')&&roster.resolve(slug)===slug &&
      !roster.releaseIds.includes(slug+'_shimeji')&&!unavailable(slug),'Use a new lowercase ShellDex ID with digits and underscores. Existing editions are preserved.');
    check(!p.single && typeof starter==='boolean','Only a full edition can be installed.');
    const plan=loom.plan({profile:p.profile,multiplier:p.multiplier,overrides:p.overrides});
    check(gates.status(p,r,plan).graduated,'Complete final review for the entire action chart.');
    const m=p.metadata;
    check([m.name,m.bio,m.author,m.license].every(s=>typeof s==='string'&&!/[<>]/.test(s)),'Use plain text metadata.');
    await fs.mkdir(root,{recursive:true});
    const dir=await fs.mkdtemp(path.join(root,'.atelier-'));
    await fs.mkdir(path.join(dir,'review'));
    active={token:randomUUID(),dir,p,r,plan,starter,index:0,seen:new Set(),sprites:{},checksums:{},durations:{}};
    return {token:active.token};
  }
  async function append(s,{key,report,webp,gif}){
    const a=s.plan.actions[s.index];
    check(a&&a.key===key,'Action order mismatch.');
    const t=s.p.takes[key];
    const parts=[[key+'.gif',gif,t.gifSha256],[key+'.webp',webp,t.sha256],['review/'+key+'.json',report,t.report]];
    for(const [file,data,expected] of parts){
      check(data instanceof Uint8Array&&data.length<=(data===report?4e6:gates.maxClipBytes)&&digest(data)===expected,'File changed — '+file);
    }
    const row=JSON.parse(Buffer.from(report).toString('utf8'));
    const verified=gates.inspectRecord({...a,walkKeys:gates.walkLock(s.p,a.key)},s.r,row,t.finish);
    for(const field of ['signature','sha256','gifSha256'])check(verified[field]===t[field],'Check report mismatch.');
    check(Buffer.from(gif.subarray(0,4)).toString()==='GIF8'&&Buffer.from(webp.subarray(8,12)).toString()==='WEBP','Invalid animation files.');
    for(const f of row.art.frames)for(const kind of ['gif','webp','ink']){
      const id=kind+f[kind];
      check(!s.seen.has(id),'Repeated '+kind+' drawing across actions at '+key+'.');
      s.seen.add(id);
    }
    for(const [file,data,expected] of parts){
      const dest=path.join(s.dir,file);
      await fs.writeFile(dest,data,{flag:'wx'});
      check(digest(await fs.readFile(dest))===expected,'Write verification failed for '+file);
      if(data!==report)s.checksums[file]=expected;
    }
    s.durations[key]=a.ms;
    s.sprites[key]=key+'.gif';
    s.index++;
    return {count:s.index};
  }
  async function finish(s){
    const {p,plan,dir}=s,{slug,name,bio,author,license}=p.metadata;
    check(s.index===plan.actions.length,'Missing actions.');
    await json(path.join(dir,'review','approval.json'),{design:p.design,date:p.graduation.date,profile:plan.profile,
      actions:plan.actions.map(({key})=>({key,...p.signoffs[key]}))});
    await json(path.join(dir,'sequences.json'),gates.sequences(p.metadata.sequences,plan.actions));
    const manifest={schema_version:1,pack:'local_atelier',slug,name,bio,author,license,
      sprites:s.sprites,checksums:s.checksums,motion:gates.packMotion(s.durations,p.metadata.idleVariants),
      generation:{animation_pipeline:'ShellLoom',profile:plan.profile}};
    await json(path.join(dir,'manifest.json'),manifest);
    // Only a local save can opt into Starters. Never trust a downloaded flag.
    if(s.starter)await json(path.join(dir,'.atelier-starter.json'),{slug,profile:plan.profile});
    const dest=path.join(root,slug);
    check(!unavailable(slug)&&!(await fs.lstat(dest).catch(err=>{if(err.code!=='ENOENT')throw err;})),'Shell ID is in use.');
    await fs.rename(dir,dest);
    active=null;
    return {slug,starter:s.starter};
  }
  async function handle(msg){
    check(!busy,'Installation busy.');
    busy=true;
    try{
      if(msg.op==='install-start')return await start(msg);
      check(active&&msg.token===active.token,'Expired installation.');
      if(msg.op==='install-action')return await append(active,msg);
      if(msg.op==='install-finish')return await finish(active);
      if(msg.op==='install-cancel'){await cancel();return {};}
      throw Error('Unknown installation request.');
    } finally {busy=false;}
  }
  async function cancel(){
    const s=active;
    active=null;
    // Only the temporary copy created by this installation is discarded.
    if(s)await fs.rm(s.dir,{recursive:true,force:true});
  }
  return {handle,cancel};
}
module.exports={installer};
