const assert=require('node:assert/strict')
const repo=require('node:path').resolve(__dirname,'../../..'), app=repo+'/apps/desktop/', assetDir='ino_apricot_bloom',dir=repo+'/packs/installed/'+assetDir
if (!require("node:fs").existsSync(dir+"/manifest.json")) {console.log("Apricot Bloom integration skipped, installed pack absent");process.exit(0)}
const a=require(app+'pack_clips.js'),m=a.readPackManifest(dir),clips=a.readPackClips(dir,m),motion=a.readPackMotion(dir,m,clips)
const {resolvePackClip}=require(app+'renderer/js/data.js'), {ShellTyping}=require(app+'renderer/js/typing.js'), {ShimejiPhysicsEngine}=require(app+'renderer/js/physics/shimeji_engine.js')
const shell={id:assetDir+'_shimeji',assetDir,capabilities:{clips,motion,hasLandingGif:true}}
const physics=new ShimejiPhysicsEngine({shell,x:300,y:-80,width:60,height:60,windowWidth:1200,windowHeight:800,isDeploymentDrop:true,initialCountdown:60000,speedJitter:1})
physics.isExternallyDriven=true
const comp={id:shell.id,shell,physics}, typing=new ShellTyping({companions:new Map([[shell.id,comp]])})
const view=()=>resolvePackClip(shell,physics.state,physics)
let clock=0
Object.defineProperty(global,'performance',{value:{now:()=>clock}})
const tick=()=>{clock+=1000/60;physics.tick(1/60);typing.tick()}
typing.configure(false);typing.activity({active:true});typing.tick();assert(!comp._typing)
typing.configure(true);typing.activity({active:true});typing.tick();assert(!comp._typing)
for(let i=0;i<300&&!comp._typing;i++){tick(); if(physics.isDeploymentDrop)assert(!comp._typing)}
assert.equal(view(),"typing.webp");assert.equal(physics.y,physics.floorY)
let transition=[view()]
for(let i=0;i<700;i++){tick();if(view()!==transition.at(-1))transition.push(view())}
console.log('Sustained typing',transition)
assert.deepEqual(transition,["typing.webp","typing_3.webp","typing_4.webp","typing.webp"])
typing.activity({active:false});typing.tick();assert.equal(view(),"idle.webp")
typing.activity({local:true});typing.tick();assert.equal(view(),"typing_3.webp")
for(let i=0;i<100;i++)tick()
assert(!comp._typing);assert.equal(view(),"idle.webp")
physics.triggerAction('read');typing.activity({active:true});typing.tick();assert(!comp._typing)
console.log('PASS disabled, landing, auto, pause, local, manual protection')
physics.triggerAction('Stand')
physics.triggerAction('read',{autonomous:true});typing.tick()
assert.equal(view(),'typing_4.webp')
assert(comp._typing)
typing.activity({active:false});typing.tick()
physics.triggerAction('outfit_change',{autonomous:true});typing.activity({active:true});typing.tick()
assert(!comp._typing)
physics.triggerAction('Stand')
physics.setAttentiveHold(true);typing.tick();assert(comp._typing)
typing.activity({active:false});typing.tick();physics.setAttentiveHold(false)
physics.state='ledge_dangle';physics.surfaceRoute={phase:'perch',goal:{hang:false}}
typing.activity({active:true});typing.tick()
assert(comp._typing);assert.match(view(),/^typing.*\.webp$/)
typing.activity({active:false});typing.tick();assert(!physics.perchTypingClip)
assert.equal(physics.surfaceRoute.phase,'perch')
console.log('PASS auto read, wardrobe protection, attentive, perch and release')
