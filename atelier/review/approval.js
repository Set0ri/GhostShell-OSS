'use strict';
const AtelierReview = (() => {
  const {safeKey,locked} = typeof module === 'undefined' ? AtelierDesign : require('../design/turnaround');
  const {hdAction,walkLock,gaitError} = typeof module === 'undefined' ? AtelierLoom : require('../shellloom/gates');
  function sequences(raw,actions) {
    const allowed=new Set(actions.map(a=>a.key));
    const rows=[];
    for(const line of raw.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)){
      const match=/^([^=]{1,60})=(.+)$/.exec(line);
      if(!match)throw Error('Use one sequence per line, such as Morning = idle, walk, idle.');
      const name=match[1].trim();
      if(!name||rows.some(r=>r.name===name))throw Error('Each sequence needs a unique name.');
      const steps=match[2].split(',').map(s=>s.trim());
      if(steps.length>128)throw Error('Keep a sequence to 128 steps.');
      for(const key of steps)if(!allowed.has(key))throw Error('Outside this export — '+(key||'empty step'));
      rows.push({name,steps});
    }
    return rows;
  }
  function metadataError(p,plan){
    const m=p.metadata;
    if(!m.name.trim()||m.name.length>120)return 'Add a shell name.';
    if(!safeKey(m.slug))return 'Choose a lowercase ID with letters, numbers, dashes or underscores.';
    if(!m.author.trim()||m.author.length>120)return 'Credit the creator.';
    if(!m.license.trim()||m.license.length>64)return 'Add the license or local use terms.';
    if(m.bio.length>2000)return 'Shorten the description.';
    if(plan.actions.length===1)return ''; // Sequences and idle variants belong to full packs.
    if(m.idleVariants!==undefined){
      const variants=m.idleVariants;
      const loops=new Set(plan.actions.filter(a=>!a.once).map(a=>a.key));
      if(!Array.isArray(variants)||variants.length>16||new Set(variants).size!==variants.length||
          variants.some(k=>k==='idle'||!loops.has('idle')||!loops.has(k)))
        return 'Choose distinct looping idle variants from this action plan.';
    }
    try{sequences(m.sequences,plan.actions);}catch(err){return err.message;}
    return '';
  }
  function matches(p,r,a){
    const t=p.takes[a.key];
    return locked(p,r)&&t?.approved===r.sha256&&t.frames===hdAction(a).count&&t.ms===a.ms&&
      t.flip===a.flip&&t.once===a.once&&t.finish===(p.finish[a.key]||'original')&&
      (t.finish!=='stride'||!!walkLock(p,a.key)&&t.walkKeys===walkLock(p,a.key));
  }
  const reviewed=(p,r,a)=>matches(p,r,a)&&p.signoffs[a.key]?.signature===p.takes[a.key].signature&&
    !gaitError(a,p.signoffs[a.key].contacts,p.signoffs[a.key].heading,p.takes[a.key].frames,p.takes[a.key].finish);
  function status(p,r,plan) {
    const passed=plan.actions.filter(a=>matches(p,r,a));
    const done=passed.filter(a=>reviewed(p,r,a));
    const issue=metadataError(p,plan);
    const ready=!issue&&locked(p,r)&&done.length===plan.actions.length;
    const identity=ready?JSON.stringify([p.design,p.metadata,plan.profile,...done.map(a=>[p.takes[a.key],p.signoffs[a.key]])]):null;
    return {passed:passed.length,done:done.length,total:plan.actions.length,issue,ready,identity,
      graduated:ready&&identity===p.graduation?.identity};
  }
  return {sequences,metadataError,matches,reviewed,status};
})();
if (typeof module !== 'undefined') module.exports = AtelierReview;
