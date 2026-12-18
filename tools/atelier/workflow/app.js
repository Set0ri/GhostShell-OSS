;(()=>{
const $=id=>document.getElementById(id)
const S=JSON.parse($('data').textContent)
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const paths={
 plus:'M12 5v14M5 12h14',minus:'M5 12h14',close:'M6 6l12 12M6 18 18 6',menu:'M3 6h18M3 12h18M3 18h18',
 copy:'M8 8h12v13H8z M16 5V3H4v13h1',undo:'M4 10h10a6 6 0 0 1 0 12M4 10l6-6m-6 6 6 6',redo:'M20 10H10a6 6 0 0 0 0 12M20 10l-6-6m6 6-6 6',
 upload:'M4 15v5h16v-5M12 16V3m-5 5 5-5 5 5',download:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
 pencil:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',layout:'M3 4h7v6H3zM14 4h7v6h-7zM3 14h7v6H3zM14 14h7v6h-7z',
 fit:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',more:'M5 12h.1m6.9 0h.1m6.9 0h.1',
 left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',prev:'M6 5v14M18 5 9 12l9 7z',next:'M18 5v14M6 5l9 7-9 7z',play:'M7 4v16l13-8z',pause:'M7 5v14M17 5v14',
 peak:'M2 17h4l3-12 5 15 3-9 2 6h3',help:'M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
 compare:'M3 5h18v14H3zM12 5v14',check:'M4 12l5 5L20 6',flag:'M5 21V4c6-4 9 4 15 0v10c-6 4-9-4-15 0',
 layers:'m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5',alert:'m12 3 10 18H2zM12 9v5m0 3h.01',
 image:'M3 4h18v16H3zM4 16l5-5 5 5 2-2 5 5M15 9h.1',link:'m10 14 4-4m-4-2 3-3a4 4 0 0 1 6 6l-3 3m-6-4-5 4a4 4 0 0 0 6 6l3-3',
 eye:'M2 12Q12-4 22 12 12 28 2 12M12 9a3 3 0 1 1 0 6 3 3 0 1 1 0-6',
 erase:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
 overlay:'M4 4h12v12H4zM8 16v4h12V8h-4',sun:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 3v18',
 clock:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 7v5l4 2',
 graph:'M3 4h6v5H3zM15 15h6v5h-6zM6 9v8h9'
}
const icon=name=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="'+(name==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(name==='more'?3.7:1.7)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(x=>x.insertAdjacentHTML('afterbegin',icon(x.dataset.icon)))
const pad=n=>String(n).padStart(3,'0')
const clone=x=>JSON.parse(JSON.stringify(x))
const blank=()=>Graph.ids.map(i=>({id:i,doc:Graph.create(i)}))
const storeKey='shellloom-dag-v1-'+S.E.reference
let library=blank(),active='E',selected='review',tab='inspect',frame=0,mode='keys',overlay=false,dark=false,wire=null,edge=null,scale=1,ox=0,oy=0,toastID,modified=new Set(),playing=false,drag=null
let hist={},timeToken=0,local=true
const doc=()=>library.find(l=>l.id===active).doc, take=()=>S[doc().run],item=()=>take().frames[frame],key=()=>item().key,step=id=>doc().nodes.find(n=>n.id===id),node=()=>step(selected)
const historyFor=()=>hist[active]??={past:[],future:[]}
const btn=(action,title,ic='',style='subtle',value='')=>'<button type="button" class="'+style+'" data-act="'+action+'" data-val="'+esc(value)+'" title="'+esc(title)+'">'+(ic?icon(ic):'')+(style.includes('icon')?'':esc(title))+'</button>'
const link=(url,label,style='')=>'<a class="'+style+'" href="'+esc(url)+'" target="_blank" rel="noopener">'+esc(label)+' ↗</a>'
const field=(label,value,attr='',multi=false)=>'<label class="field">'+esc(label)+(multi?'<textarea rows="4" '+attr+'>'+esc(value)+'</textarea>':'<input '+attr+' value="'+esc(value)+'">')+'</label>'
const sprite=(k,c='')=>'<i class="sprite '+c+'" style="--pos:'+((k%16)*100/15)+'% '+((k>>4)*100/7)+'%"></i>'
const keyURL=k=>take().dir+'Keys/'+k+'.png',frameURL=i=>take().dir+'Frames/'+i+'.png'
const savedUrl=()=>doc().run+'/'
function msg(s){
 clearTimeout(toastID);$('toast').hidden=false;$('toast').textContent=s;toastID=setTimeout(()=>$('toast').hidden=true,3200)
}
function storageStatus(){
 $('save').innerHTML=local?icon('check')+'Saved locally':'Export to save'
 $('save').classList.toggle('warn',!local)
}
try{
 const saved=JSON.parse(localStorage.getItem(storeKey))
 if(saved){
  if(!Array.isArray(saved)||!Graph.ids.every((id,i)=>saved[i].id===id&&saved[i].doc.run===id)||new Set(saved.map(s=>s.id)).size!==saved.length)throw Error()
  for(const s of saved){if(!/^[a-zA-Z0-9-]+$/.test(s.id))throw Error();Graph.validate(s.doc)}
  library=saved
 }
}catch{local=false;msg('Local storage unavailable or invalid. Export edits as JSON.')}
function save(){
 if(local)try{localStorage.setItem(storeKey,JSON.stringify(library))}catch{local=false}
 storageStatus()
}
function controls(){
 const h=historyFor()
 $('undo').disabled=!h.past.length;$('redo').disabled=!h.future.length
}
function change(fn,redraw=true){
 const g=clone(doc())
 try{fn(g);Graph.validate(g)}catch(e){msg(e.message);return false}
 if(JSON.stringify(g)===JSON.stringify(doc()))return true
 const h=historyFor()
 h.past.push(doc());if(h.past.length>80)h.past.shift();h.future=[]
 library.find(l=>l.id===active).doc=g
 save();if(redraw)paint();else controls()
 return true
}
function undo(redo=false){
 const h=historyFor(),from=redo?h.future:h.past
 if(!from.length)return
 ;(redo?h.past:h.future).push(doc())
 library.find(l=>l.id===active).doc=from.pop()
 wire=edge=null;save();paint();fit()
}
function newDraft(g){
 Graph.validate(g)
 const id='d-'+Date.now().toString(36)
 library.push({id,doc:g});save();switchTo(id,false)
}
function renderList(){
 $('runs').innerHTML=library.map(({id,doc:g},i)=>{
   const custom=i>=6,src=g.run
   const batch=Graph.batches(g)
   const summary=batch?.refine?batch.guide+' → '+batch.refine:null
   const sub=custom?'Draft from '+(src==='Baseline'?'Take B':src):Graph.descriptions[src]
   return (i===1?'<div class="subheading">Other workflows</div>':i===6?'<div class="subheading">Saved drafts</div>':'')+
   '<button data-run="'+id+'" class="'+(active===id?'active':'')+'" title="'+esc(g.name)+'"><span class="runBadge">'+(custom?icon('graph'):src==='Baseline'?icon('clock'):src)+'</span><span class="runText"><b>'+esc(g.name)+'</b><small>'+esc(i===0?'Default'+(summary?' · '+summary:''):sub)+'</small></span>'+(Graph.dirty(g).size?'<span class="changed">●</span>':'')+'</button>'
 }).join('')
 $('name').innerHTML='<b>'+esc(doc().name)+'</b>'+(active==='E'?'<span class="tag mint">Default</span>':'')+(modified.size?'<span class="tag warn">Draft</span>':'')
 $('numMarks').textContent=Object.keys(doc().marks).length
}
const tag=(text,style='')=>'<span class="tag '+style+'">'+esc(text)+'</span>'
const range=(n,r=2)=>Array.from({length:2*r+1},(_,i)=>Math.min(127,Math.max(0,n-r)+i)).map(v=>n>127-r?v-(n+r-127):v)
function thumbnails(n){
 const t=take(),k=key(),a=t.items[k],c=n.kind
 let image='',label='',ic='layers',sty=''
 const img=(u,cls='')=>'<img draggable="false" alt="" src="'+esc(u)+'" class="'+cls+'">'
 const sequence=(indices)=>indices.map(i=>sprite(i,i===k?'pick':'')).join('')
 switch(c){
  case 'reference':image=img('Reference/approved.png');sty='source';label='Approved turnaround';ic='image';break
  case 'guide':image=t.id==='E'?'<div class="miniGrid">'+Array.from({length:16},(_,j)=>sprite(16*Math.floor(k/16)+j)).join('')+'</div>':img(a.guide);label=t.id==='E'?'8 sheets · 16 poses':'32 sheets · 4 poses';break
  case 'pose':image=sequence(t.id==='Baseline'?[0,35,81,125]:t.items.map((z,i)=>z.major?i:-1).filter(v=>v>=0).filter((_,i)=>i%4===0));label=Graph.descriptions[t.id];break
  case 'sheet':image=img(a.green||a.src);if(a.count===1)image=sequence(range(k,1));label=t.id==='E'?'43 sheets · Green grid':a.id+' · '+a.count+' per sheet';break
  case 'extract':image=[-1,0,1].map(v=>img(t.items[Math.min(127,Math.max(0,k+v))].cell)).join('');label='128 isolated poses';break
  case 'align':image=sequence(range(k,1))+'<i style="position:absolute;bottom:2px;left:7%;width:86%;border-top:1px dashed #8fdaca"></i>';label=t.side+' px · Both soles';break
  case 'check':image=sequence(range(k,1));label='K'+pad(k+1)+' · '+(k&&a.id!==t.items[k-1].id?'Sheet join':'Timed drawing');ic='eye';sty='check';break
  case 'rife':image=[-1,0,1].map(v=>img(frameURL(Math.max(0,Math.min(255,frame+v))))).join('');sty='motion';label='128 frames · RIFE 4.6';break
  case 'finish':image=img(frameURL(frame));label=t.id==='E'?'1.25× · Color pass':'1440 px · Color pass';sty='grade';ic='sun';break
  case 'export':image=img(frameURL(frame))+'<span class="typeIcon">'+icon('play')+'</span>';sty='film';label='8 seconds · 32 fps';ic='play';break
  default:image=icon('graph');label='Draft · No render';ic='pencil'
 }
 if(modified.has(n.id)){
   const b=Graph.batches(doc())
   if(b&&n.id==='plan')label=b.guides+' sheets · '+b.guide+' poses'
   if(b?.refine&&n.id==='sheets')label=b.sheets+' sheets · '+b.refine+' poses'
   if(b&&n.id==='slice')label=b.drawings+' isolated poses'
   if(c==='rife')label=n.settings['In-betweens']+' frames · '+n.settings.Model
   if(c==='finish')label=n.settings['Output size']+' px · '+n.settings.Resample
   if(c==='export'&&step('flow'))label=step('flow').settings['Duration (s)']+' seconds · '+step('flow').settings['Playback fps']+' fps'
 }
 return '<div class="visual '+sty+'">'+image+'</div><div class="nodeFooter">'+icon(ic)+esc(label)+'</div>'
}
function port(n,output){
 const rows=Graph.order(doc()),idx=rows.indexOf(n.id)
 const flip=Math.floor(idx/3)%2
 return {x:n.x+(output!==!!flip?Graph.W:0),y:n.y+Graph.H/2}
}
function edgePath(a,b){
 const ax=a.x+Graph.W/2,bx=b.x+Graph.W/2,ay=a.y+Graph.H/2,by=b.y+Graph.H/2
 if(Math.abs(by-ay)<Graph.H*.8){
   const d=Math.sign(bx-ax)||1,x=ax+d*Graph.W/2,y=bx-d*(Graph.W/2+10)
   if(Math.abs(bx-ax)>Graph.W*2.3){
     const up=Math.min(a.y,b.y)-19
     return 'M'+ax+' '+a.y+' Q'+ax+' '+up+' '+(ax+d*15)+' '+up+' H'+(bx-d*15)+' Q'+bx+' '+up+' '+bx+' '+b.y
   }
   const mid=(x+y)/2
   return 'M'+x+' '+ay+' C'+mid+' '+ay+' '+mid+' '+by+' '+y+' '+by
 }
 const sign=Math.sign(by-ay),start=ay+sign*Graph.H/2,end=by-sign*Graph.H/2,mid=(start+end)/2
 if(Math.abs(by-ay)>Graph.H*2.25&&Math.abs(ax-bx)<Graph.W){
  const x=Math.min(a.x,b.x)-20
  return 'M'+a.x+' '+ay+' Q'+x+' '+ay+' '+x+' '+(ay+sign*15)+' V'+(by-sign*15)+' Q'+x+' '+by+' '+b.x+' '+by
 }
 return 'M'+ax+' '+start+' C'+ax+' '+mid+' '+bx+' '+mid+' '+bx+' '+end
}
function drawEdges(preview){
 let svg='<defs>'+['#788499','#7ce6ca','#ffba78'].map((fill,i)=>'<marker id="ar'+i+'" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path fill="'+fill+'" d="M0 0 10 5 0 10Z"/></marker>').join('')+'</defs>'
 for(const [i,[from,to]] of doc().edges.entries()){
   const a=step(from),b=step(to),d=edgePath(a,b)
   const active=from===selected||to===selected,hot=edge===i
   svg+='<path class="hit" data-edge="'+i+'" d="'+d+'"/><path class="wire '+(hot?'hot':active?'active':'')+'" d="'+d+'" marker-end="url(#ar'+(hot?2:active?1:0)+')"/>'
 }
 if(wire&&preview){
  const p=port(step(wire),true)
  svg+='<path class="wire active" stroke-dasharray="5 4" d="M'+p.x+' '+p.y+' L'+preview.x+' '+preview.y+'"/>'
 }
 $('edges').innerHTML=svg
}
function showGraph(){
 const order=Graph.order(doc())
 $('cards').innerHTML=doc().nodes.map(n=>{
  const x=port(n,true).x-n.x
  return '<div class="node '+(selected===n.id?'selected':'')+(wire?' target':'')+'" tabindex="0" role="group" aria-label="'+esc(n.label)+'" data-node="'+n.id+'" style="left:'+n.x+'px;top:'+n.y+'px"><div class="nodeHeader"><small>'+String(order.indexOf(n.id)+1).padStart(2,'0')+'</small><b title="'+esc(n.label)+'">'+esc(n.label)+'</b>'+(modified.has(n.id)?'<i title="Draft change">'+icon('pencil')+'</i>':n.kind==='check'&&item().flags.length?'<i>'+icon('alert')+'</i>':'')+'</div><div class="content">'+thumbnails(n)+'</div>'+
  '<button class="port inlet" aria-label="Input to '+esc(n.label)+'" title="Input · choose an output first" style="left:'+(Graph.W-x-1)+'px;top:62px"></button><button class="port outlet '+(wire===n.id?'start':'')+'" title="Connect to another step" aria-label="Connect from '+esc(n.label)+'" style="left:'+(x-1)+'px;top:62px"></button></div>'
 }).join('')
 $('hint').hidden=!wire
 $('hint').textContent='Choose a destination step · Esc cancels'
 $('summary').textContent=doc().nodes.length+' steps  ·  '+doc().edges.length+' links'
 drawEdges()
}
function transform(){
 $('world').style.transform='translate('+ox+'px,'+oy+'px) scale('+scale+')'
 $('scale').textContent=Math.round(scale*100)+'%'
 $('surface').style.backgroundPosition=ox+'px '+oy+'px'
}
function fit(){
 const s=$('surface'),nodes=doc().nodes,x=Math.min(...nodes.map(n=>n.x)),y=Math.min(...nodes.map(n=>n.y))
 const w=Math.max(...nodes.map(n=>n.x))-x+Graph.W,h=Math.max(...nodes.map(n=>n.y))-y+Graph.H
 scale=Math.min(1.42,(s.clientWidth-56)/w,(s.clientHeight-84)/h)
 scale=Math.max(.12,scale);ox=(s.clientWidth-w*scale)/2-x*scale;oy=(s.clientHeight-h*scale)/2-y*scale-10;transform()
}
function zoom(next,x=$('surface').clientWidth/2,y=$('surface').clientHeight/2){
 const z=Math.max(.12,Math.min(2.4,next))
 ox=x-(x-ox)*z/scale;oy=y-(y-oy)*z/scale;scale=z;transform()
}
const metricNames={head:'Head jitter',hand:'Hand step',feet:'Foot drift',color:'Color change',outline:'Silhouette'}
const warn={head:4,hand:28,feet:4,outline:7,color:3}
const measure=(name,f)=>'<div class="stat"><span>'+metricNames[name]+'</span><b class="'+(f[name]>warn[name]?'warn':'')+'">'+f[name].toFixed(1)+'</b><small>'+(name==='outline'?'%':name==='head'?' px/f²':name==='color'?' RGB':' px')+'</small></div>'
const pairs=rows=>'<dl class="detailList">'+rows.map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>'
function attachment(n){
 const t=take(),k=key(),a=t.items[k],p=savedUrl(),e=t.id==='E',z=t.dir
 const common=[[a.src,'Raw sheet'],[a.prompt,'Prompt'],[a.cell,'Extracted pose']]
 switch(n.kind){
 case 'reference':return {url:'Reference/approved.png',caption:'Approved turnaround',links:[['Reference/index.html','Reference details']],meta:[['Reference',t.reference.slice(0,16)+'…'],['Profile',t.profile]]}
 case 'guide':return {url:a.guide,caption:t.id==='E'?'Guide '+(Math.floor(k/16)+1)+' / 8  ·  Cell '+(k%16+1):'Guide '+(Math.floor(k/4)+1)+' / 32  ·  Cell '+(k%4+1),links:[[p+'guides.html','All guides'],[a.guide.replace('.png','.txt'),'Prompt'],[p+'story.html','Storyboard']]}
 case 'pose':{
  const major=t.items.filter(z=>z.major)
  const pose=major.length?major.reduce((b,j)=>Math.abs(j.at-frame)<Math.abs(b.at-frame)?j:b):a
  return {url:pose.src,caption:(major.length?'Closest major pose · ':'Source · ')+pose.id,links:[[pose.prompt,'Prompt'],[pose.cell,'Drawing'],...(major.length?[[p+'story.html','Storyboard']]:[])]}
 }
 case 'sheet':return {url:a.green||a.src,caption:e?'Registered trio '+(Math.floor(k/3)+1)+' / 43':a.id+'  ·  Cell '+(a.index+1),links:[...common,...(e?[[a.green.replace('.png','-alpha.png'),'Alpha'],[a.green.replace('.png','.json'),'Cut map'],['E/Green/index.html','43 trios'],['E/Templates.zip','Templates']]:[]),[p+'sources.zip','Sources ZIP']],meta:[['Raw source',a.id+' · '+a.matte],['Raw height',a.rawH+' px'],['Source cell',(a.index+1)+' of '+a.count]]}
 case 'extract':return {url:a.cell,caption:'Isolated K'+pad(k+1),links:[[a.src,'Raw sheet'],[keyURL(k),'Registered key'],...(e?[['E/GreenTrial/index.html','Green test'],['E/Green.zip','Trio plates']]:[])],meta:[['Source',a.id+' · '+a.matte],['Height',a.rawH+' px']]}
 case 'align':return {url:e?'E/Work/Keys/'+k+'.png':keyURL(k),caption:'Registered K'+pad(k+1),links:[[a.cell,'Before alignment'],[z+'keys.png','All keys'],[z+'keys.json','Registration']],meta:[['Working size',t.side+' × '+t.side],['Shoe drift',item().feet+' px']]}
 case 'check':return {url:keyURL(k),caption:'K'+pad(k+1),links:[[a.src,'Source'],[a.prompt,'Prompt'],[z+'exposures.json','Exposures'],...(e?[[a.green,'Green trio'],['E/keys-work.mp4','1152p keys']]:[]),...(t.id!=='Baseline'?[[p+'review.html','Key groups']]:[])]}
 case 'rife':return {url:e?'E/Work/Frames/'+frame+'.png':frameURL(frame),caption:item().t?'In-between · '+Math.round(100*item().t)+'%':'Original key · K'+pad(k+1),links:[[keyURL(k),'Left key'],[keyURL(Math.min(k+1,127)),'Right key'],[z+'exposures.json','Timing']],meta:[['Interval',a.protect?'Protected contact or jump':item().t?'Interpolated':'Drawing'],['Source keys','K'+pad(k+1)+' → K'+pad(Math.min(128,k+2))],['Working size',t.side+' px']]}
 case 'finish':return {url:frameURL(frame),caption:'F'+pad(frame+1)+' · 1440 px',links:[...(e?[[p+'Work/Frames/'+frame+'.png','Before resize'],[p+'resolution.json','Resolution']]:[]),[p+'measurements.csv','Motion CSV'],[z+'plan.json','Plan']],meta:[['Source',t.side+' px'],['Output','1440 × 1440'],['Scale',e?'1.25×':'1×']]}
 case 'export':return {url:frameURL(frame),caption:'F'+pad(frame+1)+' · 8 seconds',links:[[p+'full.mp4','MP4'],[p+'keys.mp4','Keys only'],[z+'outfit_change-1440.gif','GIF'],[z+'exposures.json','Exposures'],[p+'sources.zip','Source ZIP'],['index.html','Compare all']],meta:[['Playback','256 frames at 32 fps'],['Approval','Pending']]}
 default:return null
 }
}
function viewHTML(n){
 const k=key(),t=take(),f=item(),a=t.items[k],prev=t.items[Math.max(k-1,0)],join=k>0&&a.id!==prev.id
 const info=attachment(n),isCheck=n.kind==='check',isFull=['rife','finish','export'].includes(n.kind)
 const sub=modified.has(n.id)?'<div class="attention">Draft changed. The preview shows the recorded '+esc(t.id==='Baseline'?'Take B':'take '+t.id)+' output.</div>':''
 const header='<div class="row end"><h2>'+esc(n.label)+'</h2>'+tag(isCheck?(join?'Sheet join':'Same sheet'):n.kind==='custom'?'Draft':'Recorded',isCheck&&join?'warn':'')+'</div>'+sub
 if(!info)return header+'<p class="desc">'+esc(n.note||'No output yet. Define this step in Edit step.')+'</p>'+btn('edit','Edit step','pencil','subtle block')
 const compare=isCheck&&k>0
 const from=compare?keyURL(k-1):frameURL(Math.max(0,frame-1))
 const pane=(url,caption,side,addGhost=false)=>'<button class="pane '+(side?'':'wide')+'" title="Enlarge '+esc(caption)+'" data-act="open" data-val="'+esc(url)+'"><img alt="'+esc(caption)+'" src="'+esc(url)+'">'+(addGhost?'<img alt="" class="ghost" src="'+from+'">':'')+'<span class="cap">'+esc(caption)+'</span></button>'
 const view=compare&&!overlay?pane(from,'K'+pad(k),'left')+pane(info.url,info.caption,'right'):pane(info.url,info.caption,false,overlay&&(compare||isFull))
 const controls='<div class="controls">'+btn('prevK','Previous key','left','icon')+
  (isCheck||isFull?btn('overlay','Overlay','overlay',overlay?'active':''):btn('open','Enlarge','fit','',info.url))+
  btn('dark','Change background','sun','icon')+btn('clip',isCheck?'Play keys':'Play take','play','',isCheck?'keys':'full')+btn('nextK','Next key','right','icon')+'</div>'
 const note=doc().marks[k],marked=note!==undefined
 const metrics='<div class="stats">'+['hand','head','feet'].map(s=>measure(s,f)).join('')+'</div>'
 const issue=join?'Sheet '+prev.id+' → '+a.id:'Sheet '+a.id+' · Cell '+(a.index+1)
 const extra=isCheck?'<div class="row end"><span class="mono">'+esc(issue)+'</span><span class="muted">F'+pad(frame+1)+'</span></div>'+metrics+
   (f.hand>28||f.feet>4||f.head>4?'<div class="attention">'+(f.hand>28?'Inspect the hands and sleeve. ':f.head>4?'Inspect the head movement. ':'')+(f.feet>4?'Shoe drift exceeds 4 px.':'')+'</div>':''):''
 const action=btn('mark',marked?'Edit redraw note':'Flag K'+pad(k+1)+' for redraw','flag',(marked?'flag':'subtle')+' block')
 const links='<div class="links">'+(isCheck||n.kind==='sheet'||n.kind==='guide'?btn('compareSheets','Compare sheets','compare','chip mint'):'')+info.links.map(([url,title])=>link(url,title)).join('')+'</div>'
 return header+(isCheck?'':'<p class="desc">'+esc(n.note)+'</p>')+'<div class="panes '+(dark?'dark':'')+'">'+view+'</div>'+controls+extra+action+links+
 (info.meta?pairs(info.meta):'')+
 (isCheck?'<div class="section"><h3>Direction for K'+pad(k+1)+'</h3><p class="desc">'+esc(a.brief.join(' · ')||n.note)+'</p><p class="muted">Metrics use F'+pad(frame+1)+' of the recorded render. The hand estimate follows the bracers and may include fabric.</p></div>':'')+
 (n.kind==='sheet'&&t.id==='E'?'<p class="muted">The 43 plates use a fixed grid. The recorded run started with 40 transparent sheets and three green ones. The final trio overlaps by one drawing.</p>':'')+
 (n.kind==='rife'?'<p class="muted">Use Interpolated in the timeline to inspect individual generated frames. The saved work images include temporal cleanup.</p>':'')
}
function editHTML(n){
 const g=doc(),incoming=g.edges.filter(([,b])=>b===n.id).map(e=>e[0])
 const all=g.nodes.filter(x=>x.id!==n.id&&!incoming.includes(x.id))
 return '<div class="row end"><h2>Edit step</h2>'+tag('Design only')+'</div><p class="desc">Saving updates this workflow. Recorded media stays unchanged.</p><form id="editForm">'+field('Step name',n.label,'name="label" required maxlength="64"')+
 field('Instructions',n.note,'name="note" maxlength="5000"',true)+'<div class="fields">'+Object.entries(n.settings).map(([k,v],i)=>field(k,v,'name="param'+i+'" maxlength="500"')).join('')+'</div>'+
 '<button type="submit" class="primary block" style="margin-top:15px">Save changes</button></form>'+
 '<div class="section"><div class="row end"><h3>Inputs</h3>'+tag(incoming.length)+'</div>'+
 incoming.map(a=>'<div class="linkrow"><span class="grow">'+esc(step(a).label)+'</span>'+btn('unlink','Disconnect','close','icon',a)+'</div>').join('')+
 (all.length?'<div class="row" style="margin-top:10px"><select class="grow" id="newInput" aria-label="New input">'+all.map(x=>'<option value="'+x.id+'">'+esc(x.label)+'</option>').join('')+'</select>'+btn('connect','Connect','plus')+'</div>':'')+'</div>'+
 '<div class="section">'+btn('insert','Insert step after this','plus','subtle block')+btn('delete','Delete step','erase','red block')+'</div>'
}
function marksHTML(){
 const marks=doc().marks,entries=Object.entries(marks)
 return '<h2>Redraw list</h2><p class="desc">Flag original poses to redraw before another interpolation pass. Notes travel with exported JSON.</p>'+btn('mark',key() in marks?'Edit K'+pad(key()+1):'Flag K'+pad(key()+1),'flag','subtle block')+
 entries.map(([k,v])=>'<div class="markItem"><button data-act="jump" data-val="'+k+'">'+sprite(+k)+'<span><b>K'+pad(+k+1)+' · '+esc(take().items[k].id)+'</b><br>'+esc(v||'Review this pose')+'</span></button>'+btn('editMark','Edit note','pencil','icon',k)+btn('clearMark','Clear flag','close','icon',k)+'</div>').join('')+
 (entries.length?btn('list','Download redraw CSV','download','subtle block'):'<p class="muted section">No key poses flagged yet.</p>')
}
function inspect(reset=false){
 const top=reset?0:$('details').scrollTop
 document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab))
 if(edge!==null){
  const e=doc().edges[edge]
  $('details').innerHTML='<h2>Connection</h2>'+pairs([['Output',step(e[0]).label],['Input',step(e[1]).label]])+btn('split','Insert a step','plus','subtle block')+btn('break','Disconnect','link','red block')
 }else $('details').innerHTML=tab==='edit'?editHTML(node()):tab==='marks'?marksHTML():viewHTML(node())
 $('details').scrollTop=top
}
function pick(id,which='inspect'){
 pause();selected=id;tab=which;wire=edge=null;showGraph();inspect(true);$('sidebar').classList.add('open')
}
function paint(){
 pause()
 if(!node())selected=doc().nodes[0].id
 wire=edge=null;modified=Graph.dirty(doc())
 document.body.style.setProperty('--sprite','url("'+take().sprite+'")')
 renderList();showGraph();inspect();controls();trace();strip();cursor()
}
function trace(){
 const metric=$('metric').value,t=take(),limit=warn[metric],max=Math.max(...t.frames.map(f=>f[metric]),limit*1.2)
 $('trace').innerHTML=[0,1,2,3,4,5,6,7,8].map(i=>'<path stroke="#414450" stroke-width=".65" d="M'+i*128+' 0v35"/>').join('')+
 t.frames.map((f,i)=>{
  const h=Math.max(1,f[metric]/max*33)
  return '<rect x="'+(i*4+.4)+'" y="'+(35-h)+'" width="3.2" height="'+h+'" rx=".6" fill="'+(f[metric]>limit?'#ecad73':f.t?'#536075':'#8994ac')+'"/>'
 }).join('')
 $('times').innerHTML=Array.from({length:9},(_,i)=>'<span>'+i+'s</span>').join('')
}
function strip(){
 $('strip').innerHTML=take().items.map((a,i,arr)=>'<button data-k="'+i+'" title="K'+pad(i+1)+' · '+a.id+' · frame '+(a.at+1)+'" class="'+(i&&a.id!==arr[i-1].id?'boundary ':'')+(i in doc().marks?'marked':'')+'">'+sprite(i)+'<span class="id">'+pad(i+1)+'</span></button>').join('')
}
function cursor(){
 const f=item()
 $('scrub').value=frame;$('needle').style.left=(100*frame/255)+'%'
 $('clock').innerHTML='F'+pad(frame+1)+'<span> / 256 &nbsp; '+(frame/32).toFixed(2)+'s</span>'
 const s=$('strip'),cell=s.children[f.key]
 if(!cell.classList.contains('current')){
  s.querySelector('.current')?.classList.remove('current')
  cell.classList.add('current')
  const a=cell.getBoundingClientRect(),b=s.getBoundingClientRect()
  if(a.left<b.left||a.right>b.right)s.scrollLeft+=a.left-b.left-b.width*.5+a.width*.5
 }
}
function go(i,stop=true){
 if(stop)pause()
 const old=key()
 frame=Math.min(255,Math.max(0,Math.round(i)))
 const isKey=old!==key()
 cursor()
 if(isKey||mode==='full'||stop){
  if(!drag&&!wire)showGraph()
  if(tab==='inspect'&&edge===null)inspect()
 }
}
function toKey(k,stop=true){go(take().items[Math.max(0,Math.min(127,k))].at,stop)}
function advance(d){
 if(mode==='keys')toKey(key()+d)
 else go(frame+d)
}
let player
function pause(){
 timeToken++;playing=false;$('play').innerHTML=icon('play');$('play').setAttribute('aria-label','Play')
 if(player){
  player.pause();player.removeAttribute('src');player.load();player=null
  showGraph();inspect()
 }
}
function play(){
 if(playing){pause();return}
 if(frame===255)go(0)
 if(tab!=='inspect'||edge!==null||!['align','check','finish','rife','export'].includes(node().kind))pick(doc().nodes.find(x=>x.kind===(mode==='keys'?'check':'finish'))?.id||selected)
 playing=true
 $('sidebar').classList.add('open')
 const token=++timeToken,initial=frame
 $('play').innerHTML=icon('pause');$('play').setAttribute('aria-label','Pause')
 $('details').innerHTML='<div class="row end"><h2>'+(mode==='keys'?'Timed keys':'Interpolated')+'</h2>'+tag('Recorded · '+doc().run)+'</div>'+
   '<video muted playsinline class="live"></video><div class="row end"><span id="position" class="mono"></span>'+btn('pause','Pause','pause')+'</div><p class="desc">Pause for the exact PNG and adjacent key drawings. The orange peaks mark larger changes in the selected measurement.</p>'
 const v=player=$('details').querySelector('.live')
 v.muted=true
 function update(seconds){
   if(token!==timeToken)return
   frame=Math.min(255,Math.max(0,Math.floor(32*seconds+.0001)))
   cursor()
   $('position').textContent='K'+pad(key()+1)+'  /  F'+pad(frame+1)+'  ·  '+(frame/32).toFixed(2)+'s'
 }
 function tick(_,info){
   if(token!==timeToken)return
   update(info?info.mediaTime:v.currentTime)
   if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(tick)
   else requestAnimationFrame(tick)
 }
 v.onended=()=>{if(token===timeToken){update(255/32);pause()}}
 v.onerror=()=>{if(token===timeToken){pause();msg('The recorded video could not be loaded.')}}
 v.onloadedmetadata=async()=>{
   if(token!==timeToken)return
   v.currentTime=initial/32;v.playbackRate=Number($('speed').value)
   update(initial/32)
   try{await v.play()}catch(e){if(token===timeToken){pause();msg(e.message)}return}
   if(token===timeToken)tick(null,{mediaTime:initial/32})
 }
 v.src=savedUrl()+(mode==='keys'?'keys':'full')+'.mp4'
}
function worst(){
 const kind=$('metric').value
 return take().frames.reduce((b,f,i,arr)=>f[kind]>arr[b][kind]?i:b,0)
}
function join(d){
 const t=take(),list=t.items.filter((a,i)=>i&&a.id!==t.items[i-1].id)
 const found=d===1?(list.find(a=>a.at>frame)||list[0]):(list.findLast(a=>a.at<frame)||list.at(-1))
 if(found)go(found.at)
}
function switchTo(id,restart=false){
 pause();active=id;tab='inspect';wire=edge=null;selected=step('review')?'review':doc().nodes[0].id
 $('library').classList.remove('open');$('sidebar').classList.remove('open')
 if(restart)frame=worst()
 paint();fit()
}
function dialog(title,content,large=false){
 pause()
 $('dialogtitle').textContent=title
 $('dialogbody').innerHTML=content
 $('dialog').classList.toggle('large',large)
 if(!$('dialog').open)$('dialog').showModal()
}
function close(){if($('dialog').open)$('dialog').close()}
function ask(title,body,submit,run,destructive=false){
 dialog(title,'<form id="confirm">'+body+'<div class="actions">'+btn('cancel','Cancel','','')+'<button type="submit" class="'+(destructive?'flag':'primary')+'">'+esc(submit)+'</button></div></form>')
 $('confirm').onsubmit=e=>{e.preventDefault();if(run(new FormData(e.target))!==false)close()}
 $('confirm').querySelector('input,textarea')?.focus()
}
function compareSheets(k=key(),kind='source'){
 const t=take(),e=t.id==='E',guided=e||t.id==='D',green=kind==='green',guide=kind==='guide'
 const sheet=(j,title)=>{
  const a=t.items[j]
  const src=guide?a.guide:green?a.green:a.src
  const cols=green?3:guide?4:a.count,rows=guide&&e?4:1
  const count=rows*cols
  const index=guide?j%count:green?a.greenIndex:a.index
  const box=guide?[index%cols*100/cols,Math.floor(index/cols)*100/rows,100/cols,100/rows]:green?a.greenCrop:a.crop
  const location='left:'+box[0]+'%;top:'+box[1]+'%;width:'+box[2]+'%;height:'+box[3]+'%'
  return '<section><div class="row end"><b>'+title+' · K'+pad(j+1)+'</b><span class="tag">Cell '+(index+1)+' / '+count+'</span></div><a class="sheet-image" target="_blank" rel="noopener" href="'+esc(src)+'"><img alt="'+title+' drawing sheet" src="'+esc(src)+'"><i style="'+location+'"></i></a><div class="row end"><span class="mono">'+esc(src.split('/').pop())+'</span>'+link(a.cell,'Isolated pose')+'</div></section>'
 }
 const j=Math.max(0,k-1),isJoin=t.items[k].id!==t.items[j].id
 dialog((isJoin?'Across sheets':'Within sheet')+' · '+(t.items[k].at/32).toFixed(3)+'s',
 '<div class="row wrap">'+[['source','Raw sheets'],...(guided?[['guide','Planning sheets']]:[]),...(e?[['green','Green grid']]:[])].map(([id,label])=>btn('compareType',label,'',id===kind?'primary':'subtle',id)).join('')+
 '<div class="grow"></div>'+btn('comparePrev','Previous','left')+btn('compareNext','Next','right')+'</div>'+
 '<div class="sheetCompare">'+sheet(j,k?'Previous':'First')+sheet(k,'Current')+'</div>'+
 '<p class="muted">'+(green?'The border follows the exact registered crop.':guide?'The border shows the planned slot in the guide.':'The border shows the original crop recorded by ShellLoom.')+' Click a sheet for the full image.</p>'+
 '<div class="row wrap">'+btn('compareEarlier','Previous join','left')+btn('compareLater','Next join','right')+'<span class="grow"></span>'+btn('compareFlag','Flag K'+pad(k+1),'flag','flag')+'</div>',true)
 $('dialogbody').dataset.kind=kind
}
function imageModal(url){
 dialog('Recorded output · '+url.split('/').pop(),'<div class="media '+(dark?'dark':'')+'"><img src="'+esc(url)+'" alt="Recorded output"></div><div class="dialoglinks">'+link(url,'Open original','subtle')+btn('bg','Background','sun')+'<span class="muted">Click the image for full size.</span></div>',true)
 $('dialogbody').querySelector('img').onclick=()=>$('dialogbody').querySelector('.media').classList.toggle('native')
}
function clip(type){
 const u=savedUrl()+type+'.mp4'
 dialog(doc().name+' · '+(type==='keys'?'Keys only':'Interpolated'),'<div class="media"><video muted playsinline controls autoplay src="'+u+'"></video></div><div class="dialoglinks">'+btn('clip','Keys only','layers','subtle','keys')+btn('clip','Interpolated','play','subtle','full')+link(u,'Open movie','subtle')+'<span class="muted">Recorded take · 32 fps</span></div>',true)
 const v=$('dialogbody').querySelector('video')
 v.playbackRate=Number($('speed').value)
 v.onloadedmetadata=()=>{v.currentTime=frame>=254?0:frame/32}
}
function download(name,text,type='application/json'){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type}))
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
function mark(k){
 const a=take().items[k],exists=k in doc().marks
 ask((exists?'Edit':'Flag')+' K'+pad(k+1)+' · '+a.id,
 '<p>Frame '+(a.at+1)+' · '+(a.at/32).toFixed(3)+' seconds</p>'+field('What needs redrawing?',doc().marks[k]||'','name="reason" placeholder="Hand jumps from the belt to the hip…" maxlength="2000"',true),
 exists?'Save note':'Add to redraws',data=>change(g=>{g.marks[k]=String(data.get('reason')).trim()}))
}
function addStep(placement='free'){
 const index=edge
 ask(placement==='free'?'Add a step':'Insert a step',
  field('Name','','name="title" maxlength="64" placeholder="Check sleeve contact" required')+
  field('Instructions','','name="instructions" maxlength="5000"',true)+
  (placement==='free'?'<label class="field">Start from<select name="start" style="width:100%"><option value="">Unconnected</option>'+doc().nodes.map(n=>'<option value="'+n.id+'" '+(selected===n.id?'selected':'')+'>'+esc(n.label)+'</option>').join('')+'</select></label>':''),
  'Add step',data=>{
    const id='n'+Date.now().toString(36),from=placement==='split'?doc().edges[index][0]:placement==='after'?selected:data.get('start')
    if(!data.get('title').trim())return false
    const ok=change(g=>{
      const point=g.nodes.find(n=>n.id===from)||g.nodes.at(-1)
      const n={id,kind:'custom',label:data.get('title').trim(),note:data.get('instructions'),settings:{Output:''},x:point.x+Graph.W+54,y:point.y}
      while(g.nodes.some(t=>Math.abs(t.x-n.x)<Graph.W+10&&Math.abs(t.y-n.y)<Graph.H+10))n.y+=150
      g.nodes.push(n)
      if(placement==='split'){const b=g.edges[index][1];g.edges.splice(index,1,[from,id],[id,b])}
      else if(placement==='after'){g.edges=g.edges.map(([a,b])=>[a===from?id:a,b]);g.edges.push([from,id])}
      else if(from)g.edges.push([from,id])
      if(placement!=='free')Graph.layout(g)
    })
    if(ok){pick(id,'edit');fit()}
    return ok
  })
}
function connect(a,b){
 wire=null
 if(!change(g=>Graph.link(g,a,b)))showGraph()
}
function actions(a,v){
 switch(a){
   case 'cancel':close();break
   case 'pause':pause();break
   case 'compareSheets':compareSheets();break
   case 'compareType':compareSheets(key(),v);break
   case 'comparePrev':case 'compareNext':
     toKey(key()+(a==='comparePrev'?-1:1));compareSheets(key(),$('dialogbody').dataset.kind);break
   case 'compareEarlier':case 'compareLater':
     join(a==='compareEarlier'?-1:1);compareSheets(key(),$('dialogbody').dataset.kind);break
   case 'compareFlag':mark(key());break
   case 'open':imageModal(v);break
   case 'clip':clip(v);break
   case 'bg':$('dialogbody').querySelector('.media').classList.toggle('dark');break
   case 'overlay':overlay=!overlay;inspect();break
   case 'dark':dark=!dark;inspect();break
   case 'prevK':toKey(key()-1);break
   case 'nextK':toKey(key()+1);break
   case 'mark':mark(key());break
   case 'editMark':mark(+v);break
   case 'clearMark':change(g=>{delete g.marks[v]});break
   case 'jump':toKey(+v);pick(step('review')?'review':selected);break
   case 'list':{
     const rows=Object.entries(doc().marks).map(([k,text])=>{
       if(/^[=+@-]/.test(text.trim()))text="'"+text
       return [+k+1,take().items[k].at+1,take().items[k].id,'"'+text.replaceAll('"','""')+'"'].join(',')
     })
     download('redraws-'+doc().run+'.csv',['key,frame,sheet,note',...rows].join('\n'),'text/csv');break
   }
   case 'edit':pick(selected,'edit');break
   case 'connect':connect($('newInput').value,selected);break
   case 'unlink':change(g=>{g.edges=g.edges.filter(e=>e[1]!==selected||e[0]!==v)});break
   case 'insert':addStep('after');break
   case 'split':addStep('split');break
   case 'break':change(g=>{g.edges.splice(edge,1)});break
   case 'delete':{
     if(doc().nodes.length===1)return msg('Keep at least one step.')
     const id=selected
     ask('Delete '+node().label+'?','<p>This removes the step and its connections from the draft. Media stays on disk. Undo restores the step.</p>','Delete step',()=>change(g=>{g.nodes=g.nodes.filter(n=>n.id!==id);g.edges=g.edges.filter(e=>!e.includes(id))}),true)
     break
   }
   case 'reset':ask('Restore the original workflow?','<p>Reset the steps, connections and layout for this workflow. Keep all redraw notes. Undo is available.</p>','Restore',()=>{
     change(g=>Object.assign(g,Graph.create(g.run),{marks:g.marks}));fit()
   });break
   case 'remove':ask('Remove this draft?','<p>Only this local copy and its notes will be removed. Export JSON first to keep a backup.</p>','Remove draft',()=>{
     library=library.filter(l=>l.id!==active);delete hist[active];save();switchTo('E',true)
   },true);break
   case 'duplicate':duplicate();break
   case 'rename':rename();break
 }
}
function rename(){
 ask('Rename workflow',field('Name',doc().name,'name="title" required maxlength="80"'),'Rename',data=>change(g=>{g.name=data.get('title').trim()}))
}
function duplicate(){
 ask('Duplicate workflow',field('Draft name',(doc().name+' · Copy').slice(0,80),'name="title" required maxlength="80"'),'Create draft',data=>{
    const copy=clone(doc());copy.name=data.get('title').trim()
    if(!copy.name)return false
    newDraft(copy)
 })
}
function motion(p){
 const r=$('surface').getBoundingClientRect()
 return {x:(p.clientX-r.left-ox)/scale,y:(p.clientY-r.top-oy)/scale}
}
const surface=$('surface')
surface.addEventListener('pointerdown',e=>{
 if(e.button!==0||e.target.closest('#zoom')||drag)return
 pause()
 const card=e.target.closest('[data-node]'),path=e.target.closest('[data-edge]'),id=card?.dataset.node
 if(wire&&id){connect(wire,id);return}
 if(path){edge=+path.dataset.edge;wire=null;drawEdges();inspect(true);$('sidebar').classList.add('open');return}
 if(e.target.closest('.inlet')){pick(id,'edit');return}
 if(e.target.closest('.outlet')){
  wire=id
  drag={type:'wire',id,sx:e.clientX,sy:e.clientY,pid:e.pointerId}
  showGraph()
 }else if(id){
  const n=step(id)
  drag={type:'move',card,id,x:n.x,y:n.y,sx:e.clientX,sy:e.clientY,pid:e.pointerId}
 }else{
  wire=edge=null;showGraph();inspect()
  drag={type:'pan',sx:e.clientX,sy:e.clientY,x:ox,y:oy,pid:e.pointerId}
 }
 surface.setPointerCapture(e.pointerId)
})
surface.addEventListener('pointermove',e=>{
 if(wire&&!drag){drawEdges(motion(e));return}
 if(!drag||drag.pid!==e.pointerId)return
 const d=drag,dx=e.clientX-d.sx,dy=e.clientY-d.sy
 if(!d.moved&&Math.hypot(dx,dy)<4)return
 d.moved=true
 if(d.type==='pan'){ox=d.x+dx;oy=d.y+dy;transform()}
 else if(d.type==='wire')drawEdges(motion(e))
 else{
  const n=step(d.id)
  n.x=Math.round(d.x+dx/scale);n.y=Math.round(d.y+dy/scale)
  d.card.style.left=n.x+'px';d.card.style.top=n.y+'px'
  drawEdges()
 }
})
function finishDrag(e,cancel=false){
 if(!drag||drag.pid!==e.pointerId)return
 const d=drag
 drag=null
 if(surface.hasPointerCapture(e.pointerId))surface.releasePointerCapture(e.pointerId)
 if(d.type==='move'){
   const n=step(d.id),pos={x:n.x,y:n.y}
   n.x=d.x;n.y=d.y
   if(cancel){showGraph();return}
   if(d.moved)change(g=>Object.assign(g.nodes.find(x=>x.id===d.id),pos))
   else pick(d.id,selected===d.id&&tab==='edit'?'edit':'inspect')
 }else if(d.type==='wire'){
   const id=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-node]')?.dataset.node
   if(!cancel&&d.moved&&id)connect(d.id,id)
   else if(d.moved||cancel){wire=null;showGraph()}
 }
}
surface.onpointerup=e=>finishDrag(e)
surface.onpointercancel=e=>finishDrag(e,true)
surface.addEventListener('wheel',e=>{
 e.preventDefault();const r=surface.getBoundingClientRect()
 if(e.ctrlKey||e.metaKey||e.deltaMode!==0||Math.abs(e.deltaY)>=80)zoom(scale*Math.exp(-e.deltaY*.002),e.clientX-r.left,e.clientY-r.top)
 else{ox-=e.deltaX;oy-=e.deltaY;transform()}
},{passive:false})
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]'),r=e.target.closest('[data-run]'),t=e.target.closest('[data-tab]')
 if(b)actions(b.dataset.act,b.dataset.val)
 if(r)switchTo(r.dataset.run)
 if(t){pause();pick(selected,t.dataset.tab)}
 if(!e.target.closest('#menu,#library,#switcher'))$('library').classList.remove('open')
})
$('details').addEventListener('submit',e=>{
 if(e.target.id!=='editForm')return
 e.preventDefault()
 const values=new FormData(e.target)
 const ok=change(g=>{
  const n=g.nodes.find(x=>x.id===selected)
  const original=Graph.batches(g)
  n.label=values.get('label').trim();n.note=values.get('note')
  Object.keys(n.settings).forEach((k,i)=>n.settings[k]=values.get('param'+i).trim())
  const b=Graph.batches(g)
  if(original&&b&&(b.guide!==original.guide||b.refine!==original.refine)){
    if(n.id==='plan'&&[original.guide+'-pose sheets','Four-pose sheets'].includes(n.label))n.label=b.guide+'-pose sheets'
    if(n.id==='sheets'&&['Refine triples','Connected pairs','Refine '+original.refine+' poses'].includes(n.label))n.label=b.refine===3?'Refine triples':'Refine '+b.refine+' poses'
    if(g.run==='E'&&b.refine&&g.name===original.guide+' → '+original.refine+' refinement')g.name=b.guide+' → '+b.refine+' refinement'
  }
 })
 if(ok)msg(local?'Draft saved locally':'Changes in memory · Export JSON to save')
})
$('undo').onclick=()=>undo();$('redo').onclick=()=>undo(true)
$('in').onclick=()=>zoom(scale*1.18);$('out').onclick=()=>zoom(scale/1.18)
$('scale').onclick=()=>zoom(1);$('fit').onclick=fit
$('arrange').onclick=()=>{change(Graph.layout);fit()}
$('menu').onclick=$('switcher').onclick=()=>$('library').classList.toggle('open')
$('closeSide').onclick=()=>{pause();$('sidebar').classList.remove('open')}
$('duplicate').onclick=duplicate;$('rename').onclick=rename
$('options').onclick=()=>dialog('Workflow options',btn('rename','Rename workflow','pencil','subtle block')+btn('duplicate','Duplicate workflow','copy','subtle block')+btn('reset','Restore original steps','undo','subtle block')+(Graph.ids.includes(active)?'':btn('remove','Remove draft','erase','red block')))
$('add').onclick=()=>addStep()
$('export').onclick=()=>download('workflow-'+doc().run+'.json',JSON.stringify(doc(),null,2))
$('import').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 try{
  if(file.size>2000000)throw Error('Choose a workflow JSON smaller than 2 MB.')
  const g=Graph.validate(JSON.parse(await file.text()))
  newDraft(g);msg('Imported as a separate draft')
 }catch(e){msg(e.message.slice(0,130))}
 $('file').value=''
}
$('dismiss').onclick=close
$('dialog').onclose=()=>$('dialogbody').replaceChildren()
$('dialog').onclick=e=>{if(e.target===$('dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}}
$('help').onclick=()=>dialog('Working with motion graphs',
 '<p>Choose a workflow to see the same instant in another recorded take. E always opens first. Compare takes opens synchronized playback.</p>'+
 '<p><b>Inspect.</b> Select a card, click a key or scrub the graph. The bottom strip contains original drawings. The trace covers all 256 output frames. Amber bars exceed the review threshold. Largest jumps to the highest value. Hand step follows the bracers, which can overlap the cloth.</p>'+
 '<p><b>Edit.</b> Drag cards and pan the background. Select a filled port and then another card to connect them. Click a line to disconnect it or insert a step. Edit step also lists inputs. Use Save changes for fields.</p>'+
 '<p><b>Review.</b> The keys card shows adjacent drawings. Use Overlay to check alignment. Mark a pose to add it to Redraws. A step with an amber pencil or a changed upstream input needs a new render.</p>'+
 '<p><b>Save.</b> Graphs and flags save in this browser. Export JSON to move a draft. Import adds a copy. These are design edits only. They do not generate art, approve playback or install anything.</p>'+
 '<p>Space plays. Arrows step. F fits the graph. ⌘Z undoes an edit. Esc cancels a connection.</p>')
$('strip').onclick=e=>{const b=e.target.closest('[data-k]');if(b)toKey(+b.dataset.k)}
$('play').onclick=play;$('back').onclick=()=>advance(-1);$('next').onclick=()=>advance(1)
$('scrub').oninput=e=>go(+e.target.value)
$('mode').onchange=e=>{
 pause();mode=e.target.value
 if(['check','finish','rife','align','export'].includes(node().kind)){
  const target=doc().nodes.find(n=>n.kind===(mode==='keys'?'check':'finish'))
  if(target)pick(target.id)
 }
 go(frame)
}
$('speed').onchange=()=>{if(player)player.playbackRate=Number($('speed').value)}
$('metric').onchange=trace
$('worst').onclick=()=>{go(worst());pick(doc().nodes.find(n=>n.kind===(mode==='keys'?'check':'finish'))?.id||selected)}
$('joinPrev').onclick=()=>join(-1);$('joinNext').onclick=()=>join(1)
document.addEventListener('keydown',e=>{
 if($('dialog').open)return
 if(e.key==='Escape'){pause();wire=edge=null;$('sidebar').classList.remove('open');$('library').classList.remove('open');showGraph();inspect();return}
 if(/TEXTAREA|SELECT|INPUT/.test(e.target.tagName)&&e.target!==$('scrub'))return
 if((e.metaKey||e.ctrlKey)&&e.code==='KeyZ'){e.preventDefault();undo(e.shiftKey);return}
 if(e.metaKey||e.ctrlKey||e.altKey)return
 if(e.key==='Enter'&&e.target.dataset.node){pick(e.target.dataset.node);return}
 if(e.code==='KeyF'){fit();return}
 if(e.code==='Space'){e.preventDefault();play();return}
 if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();advance(e.code==='ArrowLeft'?-1:1)}
 if((e.key==='Delete'||e.key==='Backspace')&&edge!==null){e.preventDefault();actions('break')}
})
window.addEventListener('resize',fit)
matchMedia('(max-width:740px)').addEventListener('change',()=>{pause();$('sidebar').classList.remove('open')})
storageStatus()
switchTo('E',true)
})()
