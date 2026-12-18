'use strict'
const Graph=(()=>{
  const types=['reference','guide','pose','sheet','extract','align','check','rife','finish','export','custom']
  const ids=['E','A','B','C','D','Baseline']
  const titles={E:'16 → 3 refinement', A:'Individual poses',B:'Connected pairs',C:'Hybrid',D:'Four per sheet',Baseline:'Original Take B'}
  const descriptions={E:'16 guides · 3 per sheet',A:'128 single drawings',B:'16 singles · 56 pairs',C:'48 singles · 40 pairs',D:'4 guides · 2 per sheet',Baseline:'Previous render'}
  const W=196,H=126,dx=248,dy=178
  function create(run='E'){
    const nodes=[],edges=[]
    const triple=run==='E',guide=triple||run==='D',base=run==='Baseline'
    function step(id,kind,label,note,settings){
      nodes.push({id,kind,label,note,settings,x:0,y:0})
      if(nodes.length>1)edges.push([nodes.at(-2).id,id])
    }
    step('ref','reference','Design reference','Match the approved turnaround, camera, light and costume throughout. Keep the blossom on the same side.',{'View':'Front','Lighting':'Baked'})
    if(guide)step('plan','guide',triple?'16-pose sheets':'Four-pose sheets','Plan complete poses in chronological order. Specify gaze, shoulders, hands, weight, garment state and the delayed movement of hair and tassels.',{'Poses per sheet':triple?'16':'4','Drawings':'128','Duration (s)':'8','Major poses':'16'})
    else if(base)step('plan','pose','Source pairs','Check the previous source order against the final arrangement.',{'Poses per sheet':'2','Drawings':'128'})
    else step('plan','pose',run==='C'?'Individual keys':'Major poses','Draw the major expressions and contact poses from the approved design.'+(run==='C'?' Include difficult wrist changes, releases and crossings.':''),{'Major poses':'16','Individual details':run==='C'?'32':'0'})
    const batch=triple?3:run==='A'?1:2
    const text={A:'Fill smaller gaps individually, referencing accepted neighbors on both sides.',B:'Draw adjacent pairs using the previous drawing and the next major pose.',C:'Connect the difficult poses with pairs for breathing, slower movement and settling.',D:'Redraw each half of a guide as a full-height pair.',E:'Refine three consecutive whole poses from the guide. Keep a flat green background. Place alignment ticks in the margins. Check hands and fabric against the previous and next poses.',Baseline:'Inspect the order of the recorded pairs and their exposures.'}
    step('sheets','sheet',triple?'Refine triples':base?'Drawing order':run==='A'?'Breakdowns':run==='C'?'Fill with pairs':'Connected pairs',text[run],
      {'Poses per sheet':String(batch),'Background':triple?'#00ff00':'Transparent','Guide marks':triple?'Gutters only':'None','Keep full poses':'Yes'})
    step('slice','extract',triple?'Slice & key':'Extract poses','Discard detached margin ticks before measuring. Preserve hair and mesh, remove green spill and reject clipped or joined silhouettes.',{'Matte':triple?'Green + alpha':'Alpha','Trim marks':'Yes','Check clipping':'Yes'})
    step('align','align','Align & balance','Set a common crown height, measure both shoes and translate only the entire drawing. Balance colors in shadows, midtones and highlights.',{'Anchor':'Both soles','Shoe target (px)':'4','Color balance':'On','Working size':triple?'Largest shared':'1440'})
    step('review','check','Review keys','Check neighboring drawings at actual exposures before interpolation. Flag disconnected poses for a complete redraw. Preserve grips, sleeve contact and changes in direction.',{'Review':'Every sheet join','Hold contacts':'Yes','Loop':'Off'})
    step('flow','rife','In-betweens','Use compatible poses only. Preserve the timing of hand contact and draw difficult crossings directly.',{'Model':'RIFE 4.6','In-betweens':'128','Playback fps':'32','Duration (s)':'8'})
    step('grade','finish',triple?'Finish at 1440p':'Temporal finish','Clean color variation in similar opaque areas. Preserve subtle follow-through. '+(triple?'Resize the complete sequence once after interpolation.':'Keep the native canvas.'),{'Output size':'1440','Temporal color':'On','Resample':triple?'Lanczos3':'Native','Sharpen':triple?'Light':'None'})
    step('deliver','export','GIF & MP4','Use one GIF palette and preserve the eight-second timing. Inspect the complete take in both orientations before human playback approval.',{'Formats':'GIF, MP4','Palette':'Shared','Approval':'Pending'})
    if(!base)edges.push(['ref','review'])
    if(!guide&&!base)edges.push(['ref','sheets'])
    if(run==='C')edges.push(['plan','slice'])
    if(triple)edges.push(['align','grade'])
    const doc={version:1,run,name:titles[run],nodes,edges,marks:{}}
    layout(doc)
    return doc
  }
  function order(g){
    const incoming=new Map(g.nodes.map(n=>[n.id,0]))
    for(const [a,b] of g.edges){
      if(!incoming.has(a)||!incoming.has(b))throw Error('Unknown step')
      incoming.set(b,incoming.get(b)+1)
    }
    const list=[...incoming.keys()].filter(id=>!incoming.get(id))
    for(let i=0;i<list.length;i++)for(const [a,b] of g.edges)if(a===list[i]){
      incoming.set(b,incoming.get(b)-1)
      if(!incoming.get(b))list.push(b)
    }
    if(list.length!==g.nodes.length)throw Error('That connection would create a cycle.')
    return list
  }
  function layout(g){
    order(g).forEach((id,i)=>{
      const n=g.nodes.find(n=>n.id===id)
      const row=Math.floor(i/3)
      n.x=(row%2?2-i%3:i%3)*dx
      n.y=row*dy
    })
  }
  function validate(g){
    const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)
    const str=(x,max)=>typeof x==='string'&&x.length<=max
    if(!obj(g)||g.version!==1||!ids.includes(g.run)||!str(g.name,80)||!g.name.trim()||!Array.isArray(g.nodes)||!g.nodes.length||g.nodes.length>80||!Array.isArray(g.edges)||g.edges.length>400||!obj(g.marks))throw Error('Choose a valid ShellLoom workflow JSON.')
    const unique=new Set()
    for(const n of g.nodes){
      if(!obj(n)||!str(n.id,48)||!(/^[a-z][a-z0-9_-]*$/.test(n.id))||unique.has(n.id)||!types.includes(n.kind)||!str(n.label,64)||!n.label.trim()||!str(n.note,5000)||![n.x,n.y].every(v=>Number.isFinite(v)&&Math.abs(v)<100000)||!obj(n.settings)||Object.keys(n.settings).length>32)throw Error('Invalid step or duplicate ID.')
      unique.add(n.id)
      for(const [k,v] of Object.entries(n.settings))if(!str(k,64)||!str(v,500)||!k.trim()||['__proto__','prototype','constructor'].includes(k))throw Error('Invalid parameter.')
    }
    const pairs=new Set()
    for(const e of g.edges){
      if(!Array.isArray(e)||e.length!==2||!e.every(id=>unique.has(id)))throw Error('A connection needs two valid steps.')
      const key=e.join('>')
      if(pairs.has(key))throw Error('Those steps are already connected.')
      pairs.add(key)
    }
    for(const [key,v] of Object.entries(g.marks))if(!/^(0|[1-9]\d{0,2})$/.test(key)||Number(key)>=128||!str(v,2000))throw Error('Invalid redraw note.')
    order(g)
    batches(g)
    return g
  }
  function link(g,a,b){
    if(a===b)throw Error('Select a different step.')
    const test={...g,edges:[...g.edges,[a,b]]}
    validate(test)
    g.edges=test.edges
  }
  function dirty(g){
    const original=create(g.run)
    const fingerprint=(graph,n)=>JSON.stringify([n.kind,n.label,n.note,n.settings,graph.edges.filter(e=>e[1]===n.id).map(e=>e[0]).sort()])
    const changed=new Set()
    for(const id of order(g)){
      const node=g.nodes.find(n=>n.id===id),old=original.nodes.find(n=>n.id===id)
      if(!old||fingerprint(g,node)!==fingerprint(original,old)||g.edges.some(([a,b])=>b===id&&changed.has(a)))changed.add(id)
    }
    return changed
  }
  // A plan counts complete poses, including the last partial batch. It never re-indexes recorded media.
  function batches(g){
    const plan=g.nodes.find(n=>n.kind==='guide'&&n.id==='plan')
    if(!plan)return null
    const sheet=g.nodes.find(n=>n.kind==='sheet'&&n.id==='sheets')
    const positive=(v,key)=>{
      const count=Number(v)
      if(!Number.isSafeInteger(count)||count<=0)throw Error(key+' must be a positive integer.')
      return count
    }
    const drawings=positive(plan.settings.Drawings,'Drawings')
    const guide=positive(plan.settings['Poses per sheet'],'Guide size')
    const refine=sheet?positive(sheet.settings['Poses per sheet'],'Refinement size'):null
    return {drawings,guide,refine,guides:Math.ceil(drawings/guide),sheets:refine?Math.ceil(drawings/refine):null}
  }
  return {create,order,layout,validate,link,dirty,batches,titles,descriptions,ids,W,H,types}
})()
if(typeof module!=='undefined'&&module.exports)module.exports=Graph
