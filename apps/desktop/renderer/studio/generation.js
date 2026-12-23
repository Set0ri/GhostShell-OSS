/* Shared drawing requests for the desktop app and standalone Atelier. */
const AtelierGeneration=(()=>{
  'use strict';
  function endpoint(value){
    let url;
    try {url=new URL(value);} catch {throw Error('Enter a complete image API URL.');}
    const local=['localhost','127.0.0.1'].includes(url.hostname);
    if((url.protocol!=='https:'&&!(local&&url.protocol==='http:'))||url.username||url.password||url.search||url.hash)
      throw Error('Use HTTPS or local HTTP without credentials, query or fragment.');
    return url.href;
  }
  function desktop(ua,api){
    return /Electron\//i.test(ua)&&!/Android|iPhone|iPad|Mobile/i.test(ua)&&typeof api==='function';
  }
  function pages(plan,notes,loom){
    const a=plan.actions[0];
    let start=1;
    const running=a.key==='run';
    const keys=running?
      'Top row, far foot lands and near arm leads, compress over far foot, drive off the far toe with near knee passing, flight reaching for near-foot contact. Bottom row, land near foot with near arm trailing, compress, drive off near toe, flight reaching into the far-foot landing. Keys 4 and 8 must show daylight below both feet.':
      'Top row, far foot lands forward and near arm leads, weight settles onto far foot, near foot passes in front, near knee rises for the next step. Bottom row, near foot lands and near arm trails, settle onto near foot, far foot passes behind, far knee rises into the loop.';
    const transition=running?
      'Draw load, heel recovery, toe release and airborne reach. Allow both feet to leave the floor after each drive.':
      'Draw the weight transfer, toe release, crossing and reach. Keep the support foot on the floor.';
    return a.sheets.map((page,index)=>{
      const stride=a.finish==='stride';
      const poised=a.finish==='poised', keyed=a.finish==='keyed', detail=poised||keyed||a.finish==='steady';
      const centers=Array.from({length:page.cols},(_,i)=>+(100*(i+.5)/page.cols).toFixed(1));
      const brief=[plan.name+' · '+a.key.replaceAll('_',' '),a.notes,notes,loom.motion,
        a.ms+' ms · '+(a.once?'one shot':'loop')+' · '+a.anchor+' anchor',
        a.flip?'Draw the complete cycle facing right. The builder will mirror it once.':'Keep the original facing.',
        a.key==='walk'&&loom.walk,running&&loom.run,loom.typingBrief(a.key),
        stride&&'Use a transparent 2:1 sheet with eight equal square cells. Center the body in each cell with a common floor and generous clear gutters. Match the scale and ground line across both rows.',
        stride?'Draw only the eight '+(index===0?
          'keys. '+keys:
          'breakdowns. Use the approved key sheet as the pose reference. Cell i goes between key i and the following key, including 4 to 5 and 8 to 1. '+transition):
        poised?'Twenty-four complete consecutive key poses, in order. Inhale and shift weight through one hip, one hand settles gently at the waist, exhale and release back to the opening pose. No turn. Keep the shoes stationary. Make the final pose one small step from the first.':
        keyed?'Eight complete consecutive key poses, row by row. Rest, start inhaling, lift shoulders, settle slightly over one foot, peak, exhale, release over the other foot, return. Check each drawing against its neighbors, including the last against the first. Keep the gaze, hands and shoe spacing steady. No turns or occlusions.':
          `Draw poses ${start}–${start+page.count-1} of ${a.count} in order, row by row.`,
        ...(a.directions||[]).filter(d=>d.sheet===page.sheet).map(d=>'Cell '+d.cell+' — '+d.note),
        `Use ${page.cols} columns and ${page.rows} rows. One full silhouette in each cell. Transparent PNG.`,
        'Use the highest available source resolution with crisp edges. ShellLoom scales each isolated full drawing to a 1440 × 1440 transparent canvas. Keep the specified grid and clear gutters.',
        'Keep the camera, palette, highlight placement, shadow colors and line weight consistent with the approved design.',
        poised&&'High resolution, portrait 3:4 page. Invisible grid, 6 columns by 4 rows, one figure centered in each cell. Clear gutters. Same height from crown to soles. Keep both shoe soles distinct and visible below the hem.',
        detail&&!poised&&`High resolution, near-square 9:10 page. Invisible grid with column centers at ${centers.join('%, ')}% across. Leave 4% clear above and below each figure in its cell. Preserve head size and heel spacing. Keep both feet planted and the same height from crown to soles.`,
        detail&&!poised&&'Subtle resting breath. Shift weight gently between heels and back. Redraw each whole pose. Only the shoulders, ribcage, expression and settling folds should change appreciably.',
        detail&&'Reuse the first drawing’s exact base colors, shadow tones and highlight colors on every page. Lock exposure, light direction, white balance and material finish. No animated grain, dither, tint changes or flickering glints.',
        detail&&index>0&&'Match image 2 (first page) for size, color and lighting. Use the last image for motion continuity.',
        detail&&index===a.sheets.length-1&&'Ease back to the starting stance so the next drawing is frame one.',
        'No grid lines, text or labels.',!stride&&'Continue from any previous page without repeating its last pose.'].filter(Boolean).join('\n');
      start+=page.count;
      return {name:page.sheet+'.png',brief};
    });
  }
  function request(p,r,model,prod,loom,stage){
    if(stage==='motion'){
      const plan=prod.buildPlan(p,r,model.plan({...p,single:true}),loom);
      return {stage,plan,pages:pages(plan,p.notes,loom),subject:r.id,styles:[]};
    }
    if(stage==='structure'&&model.isBoard(r)&&!model.concept?.(r))throw Error('Choose a favorite first.');
    if(!['wardrobe','structure','style'].includes(stage))throw Error('Select a drawing stage.');
    if(stage==='style'&&!p.style)throw Error('Choose a Look Book style first.');
    if(stage==='style'&&!prod.canApprove(r)&&!(r?.kind==='Two-view study'&&p.structure?.id===r.id&&p.structure?.sha256===r.sha256))throw Error('Approve your front and back study first.');
    const draft=model.exportDraft({...p,stage},{isolateFavorite:true});
    const favorite=draft.variation?.favorite??draft.concept?.favorite;
    return {stage,favorite,variation:draft.variation,subject:draft.variation?.id||r?.id||draft.reference?.id,styles:draft.refs,pages:[{
      name:stage==='wardrobe'?'brainstorm.png':stage==='structure'?'study.png':'turnaround.png',
      brief:draft.brief+'\nOutput a single wide PNG. No captions or borders.'
    }]};
  }
  function pngFile(data,name){
    if(data.length>32*1024*1024||![137,80,78,71,13,10,26,10].every((n,i)=>data[i]===n))
      throw Error('Expected a PNG up to 32 MB.');
    return new File([data],name,{type:'image/png'});
  }
  async function send(config,{prompt,stage,refs},signal) {
    const url=endpoint(config.url);
    let body=new FormData();
    body.append('prompt',prompt);
    body.append('model',config.model);
    if(stage==='motion')body.append('background','transparent');
    for(const [i,{role,blob}] of refs.entries()){
      body.append('image[]',blob,role+'-'+i+'.'+blob.type.split('/')[1]);
    }
    const headers=config.token?{Authorization:'Bearer '+config.token}:{};
    // Image edits require a reference. For a text-only first study, use
    // the matching generations route on the same service.
    let target=url;
    if(!refs.length&&url.endsWith('/images/edits')){
      target=url.slice(0,-5)+'generations';
      headers['Content-Type']='application/json';
      body=JSON.stringify({model:config.model,prompt});
    }
    const response=await fetch(target,{method:'POST',body,headers,signal:AbortSignal.any([signal,AbortSignal.timeout(15*60*1000)]),
      credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
    if(!response.ok)throw Error('Image service returned HTTP '+response.status+'. Check the endpoint, model and access.');
    const reader=response.body.getReader(),parts=[];
    let size=0;
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.length;
      if(size>46*1024*1024){await reader.cancel();throw Error('Image response is too large.');}
      parts.push(value);
    }
    const result=new Blob(parts);
    if(response.headers.get('content-type')?.startsWith('image/png'))return new Uint8Array(await result.arrayBuffer());
    const base64=JSON.parse(await result.text()).data?.[0]?.b64_json;
    if(typeof base64!=='string')throw Error('Expected a PNG or data[0].b64_json.');
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(base64);
    const binary=atob(base64),data=new Uint8Array(binary.length);
    for(let i=0;i<data.length;i++)data[i]=binary.charCodeAt(i);
    return data;
  }
  async function install(bridge,p,r,images,starter,report,signal){
    const {metadata,design,profile,multiplier,overrides,takes,signoffs,graduation,single}=p;
    const project={metadata,design,profile,multiplier,overrides,takes,signoffs,graduation,single,finish:p.finish,walkLock:p.walkLock,runLock:p.runLock};
    const actions=ShellLoomStudio.plan({profile,multiplier,overrides}).actions;
    const {token}=await bridge({op:'install-start',project,reference:r,starter});
    async function load(sha){
      const blob=await images.get(sha);
      if(!blob)throw Error('One of the reviewed files is missing. Import the take again.');
      return new Uint8Array(await blob.arrayBuffer());
    }
    try{
      for(const [i,{key}] of actions.entries()){
        signal.throwIfAborted();
        report('Verifying '+key,i,actions.length);
        const t=takes[key];
        await bridge({op:'install-action',token,key,report:await load(t.report),gif:await load(t.gifSha256),webp:await load(t.sha256)});
      }
      signal.throwIfAborted();
      report('Adding to ShellDex',actions.length,actions.length);
      return await bridge({op:'install-finish',token});
    }catch(err){
      await bridge({op:'install-cancel',token}).catch(()=>{});
      throw err;
    }
  }
  return {request,pages,pngFile,send,install,desktop,endpoint};
})();
if(typeof module!=='undefined')module.exports=AtelierGeneration;
