'use strict';
// Each sheet is a group of five independent ports. A child always leaves
// the port recorded at generation time, even after a different design is picked.
function studioBranches({model,icon,image,selectedDesign,restoreArt,openDesign}){
  const dialog=document.getElementById('branches');
  const get=id=>dialog.querySelector('#branch'+id);
  const viewport=get('Viewport'),area=get('Area'),tree=get('Tree');
  const fit=get('Fit'),commit=get('Commit'),selection=get('Selection');
  const comparison=get('Comparison'),inspect=get('Inspect'),back=get('Back');
  const num=n=>String(n).padStart(2,'0');
  const label=node=>'Sheet '+num(node.number);
  let nodes=[],active,selected,choice,overview=false,drag;

  function card(node){
    const {art,number,parent,from,children}=node;
    const source=parent?(from?'From '+num(parent.number)+' · Design '+num(from):'From '+label(parent)):'';
    const variants=Array.from({length:5},(_,i)=>{
      const n=i+1,count=children.filter(c=>c.from===n).length;
      const title=label(node)+' · Design '+num(n)+(count?' · '+count+(count===1?' branch':' branches'):'');
      return `<button data-design="${n}" aria-label="${title}" title="${title}" aria-pressed="false" ${count?'data-source':''}>
        <span ${selectedDesign(n)}>${image(art.id,false,true,art)}</span><span>${num(n)}</span></button>`;
    }).join('');
    return `<section class="branchSheet" data-number="${number}" aria-label="${label(node)}">
      <div class="branchHeading">
        <button data-design="0" title="Select ${label(node)}">${icon('layers')}${label(node)}</button>
        ${node===active?'<span class="branchCurrent" title="Current sheet"></span>':''}
        ${parent?`<button data-source-link title="Go to source">${source}</button>`:''}
      </div><div class="branchVariants">${variants}</div>
    </section>`;
  }

  // On a phone, stack subtrees and reserve a left-hand lane for each
  // outstanding fork. A straight chain costs no extra horizontal space.
  function arrange(compact){
    const roots=nodes.filter(n=>!n.parent);
    const w=332,h=compact?128:140,dx=w+40,dy=h+60;
    const available=Math.min(viewport.clientWidth-40,380);
    let width=0,height=0;
    function place(node,x,y,lanes){
      node.y=y;
      node.h=h;
      if(compact){
        node.x=lanes*13;
        node.w=Math.max(254,available-node.x);
        node.lane=lanes;
        height=y+h;
        const count=node.children.length;
        const gap=44+Math.max(0,count-2)*8;
        // Higher-numbered designs turn last, so their wires stay inside.
        for(let i=count-1;i>=0;i--){
          const child=node.children[i];
          child.side=i!==count-1;
          place(child,0,height+(child.side?30:gap),lanes+i);
        }
      }else{
        const left=x;
        node.w=w;
        node.side=false;
        for(const child of node.children)x=place(child,x,y+dy,0);
        node.x=node.children.length?(left+x-dx)/2:left;
        height=Math.max(height,y+h);
      }
      width=Math.max(width,node.x+node.w);
      return Math.max(x,node.x+dx);
    }
    let left=0;
    for(const root of roots)left=place(root,left,compact&&height?height+46:0,0);
    return {width,height};
  }

  function wire(node){
    const a=node.parent;
    // The row has 10px padding and a 4px grid gap.
    const x=a.x+(node.from?8+(a.w-16)*(node.from-.5)/5:a.w/2),y=a.y+a.h;
    const tx=node.side?node.x:node.x+node.w/2,ty=node.side?node.y+22:node.y;
    let d;
    if(node.side){
      const rail=node.x-12,drop=14+(node.lane-a.lane)*8;
      d=`M${x} ${y} v${drop-7} q0 7 -7 7 H${rail+7} q-7 0 -7 7 V${ty-7} q0 7 7 7 H${tx}`;
    }else{
      const bend=(ty-y)*.6;
      d=`M${x} ${y} C${x} ${y+bend} ${tx} ${ty-bend} ${tx} ${ty}`;
    }
    return `<g data-target="${node.number}" ${node.from?'':'data-whole'}>
      <path d="${d}"/><circle cx="${x}" cy="${y}" r="3.5"/><circle cx="${tx}" cy="${ty}" r="3.5"/></g>`;
  }
  function locate(node){
    const box=node.el.getBoundingClientRect(),view=viewport.getBoundingClientRect();
    viewport.scrollBy({left:box.left+box.width/2-view.left-view.width/2,
      top:box.top+box.height/2-view.top-view.height/2});
  }
  function layout(){
    if(!dialog.open||!viewport.clientWidth)return;
    const compact=viewport.clientWidth<720&&!overview;
    const {width,height}=arrange(compact);
    const scale=Math.min(1,(viewport.clientWidth-28)/width,(viewport.clientHeight-40)/height);
    const zoom=overview?Math.max(.01,scale):1;
    fit.hidden=!overview&&scale===1&&(!compact||nodes.length===1);
    const aw=Math.max(viewport.clientWidth,width*zoom+28),ah=Math.max(viewport.clientHeight,height*zoom+40);
    Object.assign(area.style,{width:aw+'px',height:ah+'px'});
    Object.assign(tree.style,{width:width+'px',height:height+'px',
      transform:`translate(${(aw-width*zoom)/2}px,${(ah-height*zoom)/2}px) scale(${zoom})`});
    for(const node of nodes)Object.assign(node.el.style,{
      left:node.x+'px',top:node.y+'px',height:node.h+'px',width:node.w+'px'});
    tree.querySelector('svg.branchWires').innerHTML=nodes.filter(n=>n.parent).map(wire).join('');
    fit.setAttribute('aria-pressed',overview);
    fit.lastElementChild.textContent=overview?'Detail':'Overview';
    fit.title=overview?'Return to full-size designs':'Fit the entire tree';
    fit.setAttribute('aria-label',fit.title);
    highlight();
    locate(selected);
  }
  function highlight(){
    const path=new Set(),ports=new Set();
    for(let n=selected;n.parent;n=n.parent){
      path.add(n.number);
      ports.add(n.parent.number+'-'+n.from);
    }
    for(const node of nodes){
      node.el.toggleAttribute('data-selected',selected===node);
      for(const button of node.el.querySelectorAll('[data-design]')){
        const n=Number(button.dataset.design);
        button.setAttribute('aria-pressed',node===selected&&choice===n);
        button.toggleAttribute('data-path',ports.has(node.number+'-'+n));
      }
    }
    for(const edge of tree.querySelectorAll('[data-target]')){
      const n=nodes[Number(edge.dataset.target)-1];
      edge.toggleAttribute('data-path',path.has(n.number)||n.parent===selected&&n.from===choice);
    }
  }
  function choose(node,n){
    selected=node;choice=n;
    const count=node.children.filter(c=>c.from===n).length;
    const links=count?'<span class="branchTotal"> · '+count+(count===1?' branch':' branches')+'</span>':'';
    const info=choice?label(node)+links:'Pick a design to branch';
    selection.innerHTML=`<span class="branchPreview">${n?`<span ${selectedDesign(n)}>${image(node.art.id)}</span>`:image(node.art.id)}</span>
      <span><b>${n?'Design '+num(n):label(node)}</b><small>${info}</small></span>`;
    inspect.hidden=!(n&&node.parent);
    commit.innerHTML=n?icon('branches')+'Branch here':'Open sheet '+icon('forward');
    highlight();
    restoreArt();
  }
  function select(node,n,reveal){
    choose(node,n);
    if(overview){overview=false;layout();}
    else if(reveal)locate(node);
    if(reveal)node.el.querySelector('[data-design="'+n+'"]').focus({preventScroll:true});
  }
  tree.addEventListener('click',ev=>{
    const group=ev.target.closest('.branchSheet');
    if(!group)return;
    const node=nodes[Number(group.dataset.number)-1];
    if(ev.target.closest('[data-source-link]'))return select(node.parent,node.from,true);
    select(node,Number(ev.target.closest('[data-design]')?.dataset.design||0),false);
  });
  tree.addEventListener('keydown',ev=>{
    const button=ev.target.closest('[data-design]');
    if(!button||!['ArrowLeft','ArrowRight'].includes(ev.key))return;
    ev.preventDefault();
    const node=nodes[Number(button.closest('.branchSheet').dataset.number)-1];
    select(node,1+((Number(button.dataset.design)||1)+(ev.key==='ArrowRight'?0:3))%5,true);
  });
  function compare(show){
    comparison.hidden=!show;
    viewport.hidden=show;
    back.hidden=!show;
    get('Locate').hidden=inspect.hidden=fit.hidden=show;
    comparison.replaceChildren();
    if(!show){
      layout();
      inspect.focus();
      return;
    }
    const {parent,from,art}=selected;
    const panel=(node,n)=>`<div class="branchDrawing">
      <div ${selectedDesign(n)}>${image(node.art.id)}</div>
      <small>${label(node)}</small><b>${n?'Design '+num(n):'All five'}</b>
    </div>`;
    comparison.innerHTML=`<div class="branchPair">
      ${panel(parent,from)}${icon('forward')}${panel(selected,choice)}
    </div><p></p><button>${icon('back')}Go to source</button>`;
    const note=comparison.querySelector('p');
    note.textContent=art.generator?.feedback?.trim()||'';
    comparison.querySelector('button').onclick=()=>{
      compare(false);
      select(parent,from,true);
    };
    restoreArt();
    comparison.scrollTop=0;
    back.focus();
  }
  inspect.onclick=()=>compare(true);
  back.onclick=()=>compare(false);
  dialog.addEventListener('cancel',ev=>{
    if(!comparison.hidden){ev.preventDefault();compare(false);}
  });
  fit.onclick=()=>{overview=!overview;layout();};
  get('Locate').onclick=()=>select(active,active.art.favorite||0,true);
  get('Close').onclick=()=>dialog.close();
  commit.onclick=()=>{
    const sheet=selected.art;
    dialog.close();
    openDesign(sheet,choice);
  };
  // Native touch scrolling preserves vertical and horizontal momentum.
  // Allow mouse dragging from any part of the map without activating a tile.
  viewport.addEventListener('pointerdown',ev=>{
    if(ev.pointerType!=='mouse'||ev.button!==0)return;
    drag={x:ev.clientX,y:ev.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};
  });
  viewport.addEventListener('pointermove',ev=>{
    if(!drag||!ev.buttons)return;
    const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;
    if(Math.hypot(dx,dy)<5&&!viewport.hasPointerCapture(ev.pointerId))return;
    viewport.setPointerCapture(ev.pointerId);
    viewport.scrollTo(drag.left-dx,drag.top-dy);
  });
  viewport.addEventListener('pointerup',()=>{drag=null;});
  viewport.addEventListener('pointercancel',()=>{drag=null;});
  const resize=new ResizeObserver(layout);
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    resize.disconnect();
    tree.replaceChildren();selection.replaceChildren();comparison.replaceChildren();
    comparison.hidden=back.hidden=true;
    viewport.hidden=get('Locate').hidden=false;
    drag=selected=active=null;
    nodes=[];
  });
  function open(p){
    nodes=model.branchTree(p);
    if(!nodes.length)return;
    const id=model.sheets(p).wardrobe;
    active=nodes.find(n=>n.art.id===p.sheet)||nodes.find(n=>n.art.id===id)||nodes.at(-1);
    for(const n of nodes)n.children.sort((a,b)=>a.from-b.from||a.number-b.number);
    overview=false;
    tree.innerHTML=nodes.map(card).join('')+'<svg class="branchWires" aria-hidden="true"></svg>';
    for(const el of tree.querySelectorAll('.branchSheet'))nodes[Number(el.dataset.number)-1].el=el;
    get('Count').textContent=nodes.length+(nodes.length===1?' sheet':' sheets');
    choose(active,active.art.favorite||0);
    dialog.showModal();
    layout();
    resize.observe(viewport);
  }
  return {open};
}
