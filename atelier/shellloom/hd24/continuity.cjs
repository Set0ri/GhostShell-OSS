'use strict'
// A diagnostic for planted standing idles, at a common 512 px reference scale.
// These are silhouette bands, not joint positions. Measure the cyclic seam too.
const assert = require('node:assert/strict')
const round = x => +x.toFixed(4)
const mean = v => v.reduce((s,x)=>s+x,0)/v.length

// Use the center of each shoe print independently of the width of the hem.
// Require two well separated contact patches in the last 1% of body height.
function contacts(frame,width,bottom,height) {
  const spans=[]
  let start=-1
  for(let x=0;x<=width;x++){
    let ink=false
    if(x<width)for(let y=bottom;y>bottom-Math.round(.01*height);y--){
      if(frame[(y*width+x)*4+3]>=128){ink=true;break}
    }
    if(ink&&start<0)start=x
    if(!ink&&start>=0){
      if(x-start>=height*.016)spans.push({x:(x+start)/2,w:x-start})
      start=-1
    }
  }
  const [a,b]=spans.sort((a,b)=>b.w-a.w)
  assert(b&&Math.abs(a.x-b.x)>.10*height,'Check both shoe contacts')
  return {left:Math.min(a.x,b.x),right:Math.max(a.x,b.x)}
}

function sample(frame, side=512, shoes=false) {
  assert.equal(frame.length,side*side*4)
  const rows=[]
  for(let y=0;y<side;y++){
    let l=side,r=-1,count=0
    for(let x=0,p=y*side*4+3;x<side;x++,p+=4){
      if(frame[p]<128)continue
      l=Math.min(l,x); r=x; count++
    }
    if(count>=5)rows.push({y,center:(l+r)/2,width:r-l+1})
  }
  assert(rows.length,'Empty cel')
  const top=rows[0].y, bottom=rows.at(-1).y, height=bottom-top+1, scale=512/side
  function band(lo,hi,k='center'){
    const sel=rows.filter(v=>v.y>=top+height*lo&&v.y<top+height*hi)
    assert(sel.length,'Incomplete standing pose')
    return round(mean(sel.map(v=>v[k]))*scale)
  }
  // Measure both soles over the same band, including the toe caps.
  const feet=rows.filter(v=>v.y>=bottom-.02*height)
  const {left,right}=shoes?contacts(frame,side,bottom,height):{
    left:Math.min(...feet.map(v=>v.center-v.width/2)),
    right:Math.max(...feet.map(v=>v.center+v.width/2))}
  return {head:band(.025,.095),shoulders:band(.15,.24),headWidth:band(.025,.095,'width'),
    skirtWidth:band(.58,.85,'width'),height:round(height*scale),floor:round(bottom*scale),
    left:round(left*scale),right:round(right*scale)}
}

function audit(trace) {
  assert(trace.length>=3)
  const stats={},flags=[]
  for(const key of Object.keys(trace[0])){
    const x=trace.map(f=>f[key])
    assert(x.every(Number.isFinite))
    const step=x.map((v,i)=>Math.abs(v-x.at(i-1)))
    const error=x.map((v,i)=>Math.abs(v-(x.at(i-1)+x[(i+1)%x.length])/2))
    const sorted=error.toSorted((a,b)=>a-b)
    const over=error.flatMap((e,i)=>e>1?[i+1]:[])
    stats[key]={median:round(sorted[x.length>>1]),p95:round(sorted[Math.floor(x.length*.95)]),
      over1:over.length,frames:over,range:round(Math.max(...x)-Math.min(...x)),
      maxStep:round(Math.max(...step)),seam:round(step[0])}
  }
  for(const k of ['head','shoulders','headWidth','skirtWidth']){
    const s=stats[k]
    if(s.over1>Math.floor(trace.length*.025)||s.maxStep>2)flags.push(k+' jumps')
  }
  if(stats.floor.range>1||stats.height.range>3)flags.push('Vertical drift')
  if(stats.left.range>4||stats.right.range>4)flags.push('Foot drift')
  return {stats,flags,trace}
}

function checkKeys(trace,chart) {
  const limits={head:6,shoulders:6,headWidth:3,skirtWidth:7,left:4,right:4,height:3,floor:1}
  for(const [i,f] of trace.entries())for(const [key,limit] of Object.entries(limits)){
    // A deliberate return can cross more pixels if it has enough exposures.
    // The delivered frame-by-frame audit remains the same for both modes.
    const ticks=chart?.filter(t=>t.next===i).length
    const cap=ticks&&['head','shoulders'].includes(key)?Math.min(18,ticks*1.4):limit
    assert(Math.abs(f[key]-trace.at(i-1)[key])<=cap,
      'Check '+key+' between poses '+(i||trace.length)+' and '+(i+1)+' before in-betweening')
  }
}
module.exports={sample,audit,checkKeys,contacts}
