'use strict';
const AtelierDesign = (() => {
  const digest = async data => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),
    b=>b.toString(16).padStart(2,'0')).join('');
  const safeKey = s => typeof s==='string' && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(s);
  const hash = s => typeof s==='string' && /^[a-f0-9]{64}$/.test(s);
  function metadata(p){
    return {slug:p.name.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,64),
      name:p.name,author:'',license:'Custom / Local BYO',bio:'',sequences:'',...p.metadata};
  }
  function setup(p) {
    p.metadata=metadata(p);
    p.takes||={};
    p.signoffs||={};
    p.finish||={};
    p.notesByAction||={};
  }
  function canApprove(r){return !!r && ['Turnaround','Styled turnaround'].includes(r.kind)&&hash(r.sha256);}
  function locked(p,r){return canApprove(r)&&p.design?.sha256===r.sha256&&p.design?.id===r.id;}
  return {digest,safeKey,hash,setup,canApprove,locked};
})();
if (typeof module !== 'undefined') module.exports = AtelierDesign;
