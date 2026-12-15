'use strict';

const StoryNeighbors = typeof Encounters !== 'undefined' ? Encounters : require('./encounters.js').Encounters;
const pairStory = ['glances','hands','kiss','embrace'];
const trioStory = ['invitation','together'];
const storyNames = {
  glances:'First glance', hands:'Take hands', kiss:'First kiss', embrace:'Fall in love',
  waist:'Hold me close', recline:'Reclining kiss', surprise:'Surprise from Zero Two',
  return:'Surprise from Lucy', satin:'Satin and lace',
  closer:'Lingering kiss', jackets:'Help with jackets', floor:'A kiss on the floor',
  cuddle:'Cuddle to sleep', invitation:'Invite Yor', together:'Three together',
  trio_nap:'Under the covers', moon:'Bedtime · Moonlight', dawn:'Bedtime · Daybreak'
};
// The first performer leads. The letters encode casting, never screen direction.
const players = {z:'Zero Two',l:'Lucy',y:'Yor'};
const pairActions = {
  spa:'Onsen', cue:'The hand signal', change:'Evening change', sway:'Close dance', lap:'Lap dance',
  choker:'The velvet collar', fasten:'Tie the bow', promenade:'Ribbon promenade', bow:'A royal bow', hair:'A gentle tug', pat:'Playful pat'
};
const castRoles = {
  zero_two_mesh_hd_v2:'z', lucy_netrunner_hd:'l',
  yor_plugsuit:'y', yor_plugsuit_hd:'y', yor_thorn_dress_hd:'y'
};
const roleFor = c => castRoles[c?.shell?.assetDir || c?.id?.replace(/_shimeji$/, '')];
const groupScenes = [...trioStory,'trio_nap','moon','dawn'];
const pairScenes = [...pairStory,'closer','waist','recline','surprise','return','jackets','satin','floor','cuddle'];

// The left-to-right order in the drawings can differ from the billing order.
const screenRoles = {waist:'lz',return:'lz',sway_zl:'lz',sway_yz:'zy'};
const seatedEnd = new Set(['trio_nap','moon','dawn','cuddle','recline','floor']);
const clampStory = (v,min,max) => Math.max(min,Math.min(max,v));
// Reserve the entire width traversed by the clip. Keep bystanders in place.
function openStorySpace(actors,companions,preferred,width,work) {
  const bound=x=>clampStory(x,work.x,work.x+work.width-width);
  const zones=[];
  for(const c of companions) {
    if (actors.includes(c) || !c.physics || !StoryNeighbors.sameFloor(actors[0].physics,c.physics)) continue;
    const center=StoryNeighbors.center(c.physics);
    const radius=c.physics.width*.31;
    zones.push([center-radius,center+radius]);
  }
  const initial=bound(preferred);
  const free=x=>zones.every(([a,b])=>x>=b || x+width<=a);
  if (free(initial)) return initial;
  const options=zones.flatMap(([a,b])=>[a-width,b]).map(bound).filter(free);
  return options.sort((a,b)=>Math.abs(a-initial)-Math.abs(b-initial))[0] ?? initial;
}

function storyLayout(actors,roles,id,clip,root,companions) {
  const center = StoryNeighbors.center;
  const people = actors.map(c=>c.physics);
  const work = people[0].activeMonitorWorkArea || {
    x:0,y:0,width:root.clientWidth || window.innerWidth,height:root.clientHeight || window.innerHeight
  };
  const mid=people.reduce((v,p)=>v+center(p),0)/people.length;
  const average=people.reduce((v,p)=>v+p.height,0)/people.length;
  const aspect=clip.aspect || 1;
  const h=Math.min(work.height,work.width/aspect,Math.round(average*(clip.scale || 1)));
  const w=h*aspect;
  const baseline=Math.max(...people.map(p=>p.y+p.height));
  const top=clampStory(baseline-h,work.y,work.y+work.height-h);
  const left=openStorySpace(actors,companions,mid-w*(clip.enter ?? .5),w,work);
  const order=screenRoles[id] || (roles.length===3 ? 'zyl' : roles);
  const spots=people.map((p,i)=>{
    const index=order.indexOf(roles[i])-(people.length-1)/2;
    const offset=index*average*(people.length===3 ? .39 : .5);
    const position=f=>clampStory(left+w*f+offset-p.width/2,p.leftWallX,p.rightWallX);
    return {start:position(clip.enter ?? .5),end:position(clip.exit ?? .5),faceRight:index<0};
  });
  return {left,top,w,h,spots};
}

// Blend only at the boundary. The GIF runs once on its original timing.
// An interrupted scene always releases its actors and hit target immediately.
function blend(el, from, to) {
  if (!el.animate || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  return el.animate([{opacity:from}, {opacity:to}], {duration:110, easing:'ease-in-out'});
}

function storyPose(p,action,right) {
  p.triggerAction(action);
  p.isFacingRight=right;
  p._emitTick?.();
}

// Formation travel uses the same heartbeat as the active clip. A GIF is only
// loaded after everyone arrives so time spent walking never cuts off its start.
function approach(s) {
  let duration=0;
  s.actors.forEach((c,i)=>{
    const p=c.physics, prev=s.previous[i];
    const dx=s.spots[i].start-p.x;
    if (Math.abs(dx)<p.width*.29) return;
    const running=Math.abs(dx)>3*p.width;
    storyPose(p,running ? 'Run' : 'Walk',dx>0);
    prev.action=p.currentActionName;
    prev.trip={from:p.x,dx,seconds:Math.abs(dx)/Math.max(p.travelSpeed?.()||0,p.width*(running?4:1.9))};
    duration=Math.max(duration,prev.trip.seconds);
  });
  s.approachTime=duration;
}

function advanceApproach(s) {
  s.actors.forEach((c,i)=>{
    const p=c.physics,prev=s.previous[i],trip=prev.trip;
    if (!trip || trip.arrived) return;
    const fraction=Math.min(1,s.age/trip.seconds);
    p.x=trip.from+trip.dx*fraction;
    if (fraction===1) {
      trip.arrived=true;
      storyPose(p,'Stand',s.spots[i].faceRight);
      prev.action=p.currentActionName;
    } else p._emitTick?.();
  });
}

class ShellStories {
  constructor(manager, clips) {
    this.manager = manager;
    this.clips = clips;
    this.duets = new Map();
    for (const id of Object.keys(clips)) {
      const [kind,roles] = id.split('_');
      if (Object.hasOwn(pairActions,kind) && /^[zly]{2}$/.test(roles) && roles[0]!==roles[1]) {
        this.duets.set(id,{kind,roles});
      }
    }
    this.enabled = true;
    this.progress = {pair:0,trio:0};
    this.nextAt = 0;
    this.plays = new Map();
  }

  configure(settings) {
    if (settings.shared_story_enabled !== undefined) this.enabled = !!settings.shared_story_enabled;
    const saved = settings.shell_story;
    if (saved && !this.session) {
      for (const [kind,path] of [['pair',pairStory],['trio',trioStory]]) {
        if (Number.isInteger(saved[kind])) this.progress[kind] = Math.min(path.length,Math.max(0,saved[kind]));
      }
    }
    if ((!this.enabled || settings.proximity_interactions_enabled === false) && this.session?.automatic) this.finish(false);
  }

  cast(origin, requested = 'zl', automatic = false) {
    const roles = {};
    for (const member of this.manager.companions.values()) {
      const role = roleFor(member);
      if (!role || !requested.includes(role)) continue;
      if (role===roleFor(origin) && member!==origin) continue;
      // A busy duplicate of a character must not block an available partner.
      if (automatic && (!StoryNeighbors.free(member) || member.physics.isPinned ||
          this.manager.encounters?.cooling(member))) continue;
      const base=origin?.physics;
      const rank=c=>{
        const p=c.physics;
        if (!base) return 0;
        if (!StoryNeighbors.sameFloor(base,p)) return Infinity;
        return Math.abs(StoryNeighbors.center(base)-StoryNeighbors.center(p))+
          (StoryNeighbors.free(c,true) && !p.isPinned ? 0 : 1e6);
      };
      if (!roles[role] || rank(member)<rank(roles[role])) roles[role]=member;
    }
    const actors = Array.from(requested,role => roles[role]);
    return actors.every(Boolean) ? actors : [];
  }

  menu(c) {
    const role = roleFor(c);
    if (!role) return [];
    if (this.session?.actors.includes(c)) return [{id:'story_stop',label:'End scene'}];
    if (this.session) return [];
    const list = [];
    if (role!=='y' && this.cast(c).length) list.push(...pairScenes);
    if (this.cast(c,'zly').length) list.push(...groupScenes);
    const {pair,trio} = this.progress;
    const next = pairStory[pair] || trioStory[trio];
    const entries=list.filter(id=>this.clips[id]).map(id => ({
      id:'story_'+id, label:(id===next ? 'Next · ' : '')+storyNames[id],
      category:groupScenes.includes(id) ? 'ALL THREE' : 'WITH '+players[role==='z'?'l':'z'].toUpperCase(),
      sub:groupScenes.includes(id) ? 'Zero Two, Yor & Lucy' : 'Zero Two & Lucy'
    }));
    for (const [id,{kind,roles}] of this.duets) {
      if (!roles.includes(role) || !this.cast(c,roles).length) continue;
      const partner = roles[0]===role ? roles[1] : roles[0];
      entries.push({
        id:'story_'+id, label:pairActions[kind],
        category:'WITH '+players[partner].toUpperCase(),
        sub:kind==='spa' ? 'Soak together · 24 fps' : kind==='change' ? 'Evening wardrobe' :
            kind==='promenade' ? players[roles[0]]+' leads · Full sequence' : players[roles[0]]+' leads'
      });
    }
    const rank = row => row.category==='ALL THREE' ? 'Z' : row.category;
    return entries.sort((a,b)=>rank(a).localeCompare(rank(b)));
  }

  check() {
    const m = this.manager;
    if (!this.enabled || m.isZenMode || this.session || !m.proximityInteractionsEnabled ||
        performance.now()<this.nextAt || m.overlayApp?.doNotDisturb || m.overlayApp?.isTalkBarVisible) return false;
    const id = pairStory[this.progress.pair] || trioStory[this.progress.trio];
    if (!id) return false;
    const zero = this.cast(null, 'z', true)[0];
    return !!zero && this.play(zero,id,true);
  }

  play(origin,id,automatic=false) {
    this.reason='Wait for free, unpinned partners';
    if (id==='stop' && !automatic && this.session?.actors.includes(origin)) {
      this.finish(false);
      return true;
    }
    const m=this.manager;
    const duet = this.duets.get(id);
    if (this.session || (!duet && !Object.hasOwn(storyNames,id)) || !this.clips[id]) return false;
    if (automatic && (!this.enabled || !m.proximityInteractionsEnabled || m.isZenMode ||
        m.overlayApp?.doNotDisturb || m.overlayApp?.isTalkBarVisible || performance.now()<this.nextAt ||
        id!==(pairStory[this.progress.pair] || trioStory[this.progress.trio]))) return false;
    const roles = duet?.roles || (groupScenes.includes(id) ? 'zly' : 'zl');
    const actors = this.cast(origin,roles,automatic);
    if (!actors.includes(origin)) return false;
    const base=actors[0].physics;
    if (!actors.every(c=>StoryNeighbors.sameFloor(base,c.physics))) {
      this.reason='Bring everyone to the same floor and display';
      return false;
    }
    if (!actors.every(c => {
      const p=c.physics;
      return StoryNeighbors.free(c, !automatic) && !p.isPinned && c.mascotEl &&
        (!automatic || (Math.abs(StoryNeighbors.center(base)-StoryNeighbors.center(p)) < (p.width+base.width)*.83 &&
          !m.encounters?.cooling(c)));
    })) return false;
    const dress = actors[2]?.shell?.assetDir==='yor_thorn_dress_hd';
    const variant = dress && this.clips[id+'_dress'] ? id+'_dress' : id;
    const clip = this.clips[variant];
    const root=document.getElementById('overlayRoot');
    if (!root) return false;
    const art=document.createElement('img');
    art.alt=duet ? pairActions[duet.kind] : storyNames[id];
    art.title='Click to end scene';
    art.onclick=()=>{ if (this.session===session && session.ready) this.finish(false); };
    art.oncontextmenu=event=>{
      event.preventDefault();
      event.stopPropagation();
      m.overlayApp?.contextMenu?.show?.(event.clientX,event.clientY,origin);
    };
    art.draggable=false;
    const {left,top,w,h,spots}=storyLayout(actors,roles,id,clip,root,m.companions.values());
    art.className='shared-story-art';
    Object.assign(art.style,{left:left+'px',top:top+'px',width:w+'px',height:h+'px'});
    const session={id,actors,art,clip,spots,automatic,age:0,elapsed:0,
      lights:actors.flatMap(c=>[c.lightRig?.shadowEl,c.lightRig?.poolEl]).filter(Boolean)
        .map(el=>({el,visibility:el.style.visibility})),
      previous:actors.map(c=>({opacity:c.mascotEl.style.opacity,pointer:c.mascotEl.style.pointerEvents,
        action:c.physics.currentActionName,width:c.physics.width,monitor:c.physics.activeMonitorId}))};
    this.outgoing?.remove();
    this.outgoing=null;
    this.session=session;
    m.activeInteraction='STORY_'+id;
    for (const c of actors) c._scene=session;
    art.onload=()=>{
      if (this.session!==session) return;
      session.ready=true;
      for (const c of actors) {
        const el=c.mascotEl;
        blend(el,el.style.opacity || 1,0);
        Object.assign(el.style,{opacity:'0',pointerEvents:'none'});
      }
      for (const {el} of session.lights) el.style.visibility='hidden';
      art.style.opacity='1';
      art.style.pointerEvents='auto';
      blend(art,0,1);
    };
    art.onerror=()=>{ if(this.session===session) this.finish(false); };
    session.load=()=>{
      session.age=0;
      session.approachTime=0;
      root.appendChild(art);
      // Chromium shares a decoded timeline between images with the same URL.
      // Replaying a one-shot while its last frame is fading can otherwise
      // display only that final frame for the entire next performance.
      const count=this.plays.get(variant) || 0;
      this.plays.set(variant,count+1);
      const file=variant+(clip.format==='webp' ? '.webp' : '.gif');
      art.src='assets/encounters/'+file+(count ? '?play='+count : '');
    };
    approach(session);
    if (!session.approachTime) session.load();
    return true;
  }

  tick(dt) {
    const s=this.session;
    if (!s) return;
    if (!Number.isFinite(dt) || dt<=0) return;
    s.age+=dt;
    if (s.actors.some((c,i)=>this.manager.companions.get(c.id)!==c || c.physics.isDragging ||
        c.physics.isPinned || c.physics.isSnoozed || c.physics.width!==s.previous[i].width ||
        c.physics.activeMonitorId!==s.previous[i].monitor || c.physics.surfaceRoute || c._pairSession ||
        c.physics.currentActionName!==s.previous[i].action) ||
        (s.automatic && (!this.enabled || !this.manager.proximityInteractionsEnabled ||
          this.manager.isZenMode || this.manager.overlayApp?.doNotDisturb || this.manager.overlayApp?.isTalkBarVisible)) ||
        (!s.approachTime && !s.ready && s.age>5)) return this.finish(false);
    if (s.approachTime) {
      advanceApproach(s);
      if (s.age>=s.approachTime) s.load();
      return;
    }
    if (s.ready) {
      s.elapsed+=1000*dt;
      if (s.elapsed>=s.clip.ms) this.finish(true);
    }
  }

  finish(completed) {
    const s=this.session;
    if (!s) return;
    this.session=null;
    if (this.manager.activeInteraction==='STORY_'+s.id) this.manager.activeInteraction=null;
    // Keep the last painted frame through the handoff, outside the interactive
    // scene. A new request can remove it without affecting its replacement.
    s.art.onclick=s.art.oncontextmenu=s.art.onload=s.art.onerror=null;
    const exit=completed && s.ready && blend(s.art,1,0);
    if (exit) {
      const art=this.outgoing=s.art;
      art.className='shared-story-exit';
      art.style.pointerEvents='none';
      exit.onfinish=exit.oncancel=()=>{
        art.remove();
        if (this.outgoing===art) this.outgoing=null;
      };
    } else s.art.remove();
    for (const {el,visibility} of s.lights) el.style.visibility=visibility;
    this.manager.overlayApp?.restorePassThroughAfterMenuClose?.();
    const now=performance.now();
    this.nextAt=now+(completed?24000:10000);
    s.actors.forEach((c,i)=>{
      delete c._scene;
      if(c.mascotEl) Object.assign(c.mascotEl.style,{opacity:s.previous[i].opacity,pointerEvents:s.previous[i].pointer});
      const p=c.physics;
      if (completed) {
        const spot=s.spots[i];
        p.x=spot.end;
        const sit=seatedEnd.has(s.id) || s.id.startsWith('spa_');
        storyPose(p,sit?'Sit':'Stand',spot.faceRight);
        p.behaviorCountdown=Math.max(p.behaviorCountdown||0,sit ? 3200 : 850);
        if (exit && c.mascotEl) blend(c.mascotEl,0,s.previous[i].opacity || 1);
      } else if (s.previous[i].trip && p.currentActionName===s.previous[i].action &&
          !p.isDragging && !p.isSnoozed && !p.isPinned && !p.surfaceRoute && !c._pairSession) {
        storyPose(p,'Stand',p.isFacingRight);
      }
      c.syncAttentiveHold?.();
      c.lastBanterTime=now;
    });
    if (!completed) return;
    const {pair,trio}=this.progress;
    if (s.id===pairStory[pair]) this.progress.pair++;
    else if (pair===pairStory.length && s.id===trioStory[trio]) this.progress.trio++;
    else return;
    globalThis.window?.ghostShellApi?.saveSettings?.({shell_story:{...this.progress}});
  }
}
if (typeof module!=='undefined') module.exports={ShellStories};
