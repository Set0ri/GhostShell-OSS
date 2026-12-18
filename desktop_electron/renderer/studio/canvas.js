// The cards stay mounted while zooming. Only the common transform moves.
// Positions are in logical pixels, independent of device scale and scroll.
function studioCanvas(stage, onMove, open) {
  'use strict';
  const world = stage.querySelector('#world');
  const edges = stage.querySelector('#edges');
  const ratio = document.getElementById('ratio');
  const cards = stage.querySelector('#cards');
  const pointers = new Map();
  const svg = 'http://www.w3.org/2000/svg';
  const libraryWires = [
    ['outfits','sheet',.5,.32], ['book','sheet',.5,.68],
    ['sheet','loom',.5,.5], ['loom','review',.5,.87,true], ['review','binder',.5,.5]
  ];
  function wire(spec){
    const path = document.createElementNS(svg,'path');
    const dots = [0,1].map(()=>{
      const el = document.createElementNS(svg,'circle');
      el.setAttribute('r',4.3);
      return el;
    });
    const arrow=document.createElementNS(svg,'path');
    arrow.setAttribute('d','M-3 -5L2 0 -3 5');
    const group=document.createElementNS(svg,'g');
    group.append(path,...dots);
    if(creating)group.append(arrow);
    edges.append(group);
    return {spec,path,dots,arrow,group};
  }
  const landscape = {
    outfits:[0,0,238,216], book:[0,274,238,202], sheet:[322,0,416,332],
    loom:[822,0,264,332], review:[322,378,416,98], binder:[822,378,264,98]
  };
  const portrait = {
    outfits:[0,0,224,184], book:[248,0,224,184], sheet:[14,224,444,278],
    loom:[0,546,224,260], review:[248,546,224,112], binder:[248,694,224,112]
  };
  // Snake the same path across four columns on a desk or two on a phone.
  // Keep these positions separate from any custom layout of the library.
  const route=['outfits','wardrobe','structure','book','sheet','loom','review','binder'];
  function pathLayout(cols){
    return Object.fromEntries(route.map((id,i)=>{
      const row=Math.floor(i/cols),col=row%2?cols-1-i%cols:i%cols;
      return [id,[col*262,row*194,218,154]];
    }));
  }
  const wide=pathLayout(4),tall=pathLayout(2);
  let creating=false,nodes=landscape,wires=libraryWires.map(wire);
  let positions={}, x=0, y=0, zoom=1, frame=0, drag, pinch, skipClick=false, pan=false, drawer=false;
  const width = ()=>stage.clientWidth - (drawer && stage.clientWidth>=920 ? 400 : 0);
  const height = ()=>stage.clientHeight;
  const clamp = z => Math.max(.18, Math.min(2.6,z));
  const slot = id => (nodes===tall?'flow-tall-':nodes===wide?'flow-wide-':nodes===portrait?'mobile-':'')+id;
  const rect = id => [...(positions[slot(id)]||nodes[id].slice(0,2)),...nodes[id].slice(2)];
  function paint() {
    frame=0;
    world.style.transform='translate('+x+'px,'+y+'px) scale('+zoom+')';
    const level=zoom<.63?'overview':zoom>1.28?'detail':'normal';
    if(stage.dataset.level!==level) stage.dataset.level=level;
    ratio.textContent=Math.round(zoom*100)+'%';
    stage.style.backgroundPosition=(x%22)+'px '+(y%22)+'px';
  }
  function render(){if(!frame)frame=requestAnimationFrame(paint);}
  function layout(flow=creating) {
    if(creating!==flow){
      creating=flow;
      stage.classList.toggle('creating',flow);
      edges.replaceChildren();
      wires=(flow?route.slice(1).map((id,i)=>[route[i],id]):libraryWires).map(wire);
    }
    nodes=creating?(width()<height()*1.1?tall:wide):
      stage.clientWidth<680&&stage.clientHeight>stage.clientWidth?portrait:landscape;
    for(const card of cards.children) {
      const [l,t,w,h]=rect(card.id);
      Object.assign(card.style,{left:l+'px',top:t+'px',width:w+'px',height:h+'px'});
    }
    const mobileWires=[['outfits','sheet',.5,.22,true],['book','sheet',.5,.78,true],
      ['sheet','loom',.22,.5,true],['loom','review',.23,.5],['review','binder',.5,.5,true]];
    for(const [index,{spec,path,dots,arrow,group}] of wires.entries()) {
      const [a,b,from=.5,to=.5,down]=nodes===portrait?mobileWires[index]:spec;
      const [i,j,w,h]=rect(a),[k,l,r,s]=rect(b);
      const vertical=creating?Math.abs(l-j)>Math.abs(k-i):down;
      const dx=creating&&i>k?-1:1,dy=creating&&j>l?-1:1;
      const [u,v,m,n]=vertical ? [i+w*from,j+(dy>0?h:0),k+r*to,l+(dy>0?0:s)] :
        [i+(dx>0?w:0),j+h*from,k+(dx>0?0:r),l+s*to];
      const d=vertical?0:dx*Math.max(12,(m-u)*dx*.53);
      const e=vertical?dy*Math.max(18,(n-v)*dy*.55):0;
      if(creating){
        group.dataset.state=document.getElementById(b).dataset.state;
        arrow.setAttribute('transform','translate('+((m+u)/2)+' '+((n+v)/2)+') rotate('+(vertical?90*dy:dx>0?0:180)+')');
      }
      if(index===3&&nodes===landscape&&n-v>=30&&u-m>30){
        const mid=(v+n)/2;
        path.setAttribute('d','M'+u+' '+v+' V'+(mid-10)+' q0 10 -10 10 H'+(m+10)+' q-10 0 -10 10 V'+n);
      }else path.setAttribute('d','M'+u+' '+v+' C'+[u+d,v+e,m-d,n-e,m,n].join(' '));
      dots.forEach((dot,t)=>{
        dot.setAttribute('cx',t?m:u);
        dot.setAttribute('cy',t?n:v);
      });
    }
  }
  function fit(id) {
    if(!width() || !height())return;
    const bounds=(id?[id]:Object.keys(nodes)).map(rect);
    const l=Math.min(...bounds.map(r=>r[0])), t=Math.min(...bounds.map(r=>r[1]));
    const w=Math.max(...bounds.map(r=>r[0]+r[2]))-l, h=Math.max(...bounds.map(r=>r[1]+r[3]))-t;
    zoom=clamp(Math.min((width()-(width()<680?30:82))/w,(height()-156)/h,id?1.65:1.18));
    x=(width()-w*zoom)/2-l*zoom;
    y=(height()-h*zoom)/2-t*zoom+3;
    render();
  }
  function scale(z,px=width()/2,py=height()/2) {
    const next=clamp(z);
    x=px-(px-x)*next/zoom;
    y=py-(py-y)*next/zoom;
    zoom=next;
    render();
  }
  function pair(){
    const [a,b]=[...pointers.values()];
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)||1};
  }
  stage.addEventListener('wheel',e=>{
    e.preventDefault();
    const delta=e.deltaMode?e.deltaY*16:e.deltaY;
    if(e.shiftKey || (!e.ctrlKey && Math.abs(e.deltaX)>1)) {
      x-=e.deltaX||delta;
      if(!e.shiftKey)y-=e.deltaY;
      render();
    }else scale(zoom*Math.exp(-delta*(e.ctrlKey?.008:.002)),e.clientX,e.clientY);
  },{passive:false});
  stage.addEventListener('pointerdown',e=>{
    if(e.button!==0 && e.button!==1)return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    skipClick=false;
    const id=!pan && e.button!==1 && e.target.closest('.handle')?.closest('article')?.id;
    drag={x:e.clientX,y:e.clientY,id,origin:id?rect(id):[x,y]};
    if(pointers.size===2){pinch=pair();drag=null;}
  });
  stage.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch && pointers.size===2){
      const next=pair();
      x+=next.x-pinch.x;
      y+=next.y-pinch.y;
      scale(zoom*next.d/pinch.d,next.x,next.y);
      pinch=next;
      skipClick=true;
      return;
    }
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!skipClick && Math.hypot(dx,dy)<5)return;
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('dragging');
    skipClick=true;
    const [a,b]=drag.origin;
    if(drag.id){
      positions[slot(drag.id)]=[a+dx/zoom,b+dy/zoom];
      layout();
    }else{x=a+dx;y=b+dy;render();}
  });
  function release(e){
    if(!pointers.delete(e.pointerId))return;
    if(skipClick && drag?.id)onMove(positions);
    pinch=drag=null;
    stage.classList.remove('dragging');
  }
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',release);
  stage.addEventListener('click',e=>{
    if(skipClick && e.detail){e.stopPropagation();skipClick=false;return;}
    const card=e.target.closest('article');
    if(pan && e.detail){e.stopPropagation();return;}
    if(card && !creating && zoom<.63 && e.detail){e.stopPropagation();fit(card.id);return;}
    if(!e.target.closest('[data-do]')){
      if(card&&creating)card.querySelector('.handle').click();
      else open(card?.id||'');
    }
  },true);
  new ResizeObserver(()=>{
    if(!stage.clientWidth)return;
    layout();fit();
  }).observe(stage);
  return {
    fit,layout,load(saved){positions=saved||{};layout();fit();},
    reset(){positions={};onMove(positions);layout();fit();},
    panel(show){if(drawer!==show){drawer=show;if(stage.clientWidth>=920){layout();fit();}}},
    toggle(){pan=!pan;stage.classList.toggle('pan',pan);return pan;},
    step(dir){scale(dir?zoom*(dir>0?1.22:1/1.22):1);}
  };
}
