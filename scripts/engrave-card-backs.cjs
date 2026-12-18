#!/usr/bin/env node
// Procedural stock, etched metal and foil for the Shelldex. No type or controls
// are baked in. Rebuild with node scripts/engrave-card-backs.cjs.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const sharp = require(require.resolve('sharp', {paths:[path.join(root, 'desktop_electron')]}));
const output = path.join(root,'assets/textures/card-backs');
fs.mkdirSync(output,{recursive:true});
const width=960, height=1440;
const {sin,cos,exp,abs,atan2,hypot,max,min,pow,PI} = Math;
const tau=2*PI;
const sq = x => x*x;
const clamp = v => max(0,min(1,v));
const fade = (v,w) => exp(-sq(v/w));
const byte = v => min(255,max(0,Math.round(v)));
const metallic = [
  ['classic',[10,14,21],[128,142,163],[222,234,243],[152,187,209],.14],
  ['rare',[10,12,16],[227,139,49],[255,236,174],[251,196,98],.36],
  ['epic',[6,12,27],[34,102,255],[149,251,255],[134,132,255],.52],
  ['legendary',[3,18,24],[7,152,119],[254,245,171],[77,255,209],.67],
  ['mythic',[16,7,30],[142,65,251],[255,174,230],[156,177,255],.82],
  ['masterpiece',[9,11,27],[105,108,215],[230,255,255],[255,174,215],1]
];
function random(seed) {
  return () => (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
}
const rng = random(9841);
const phase = Float64Array.from({length:300},()=>rng()*tau);
const dust = Array.from({length:340},() => {
  const angle=rng()*tau, radius=102+pow(rng(),1.7)*96;
  return {x:cos(angle)*radius,y:sin(angle)*radius,r:.15+pow(rng(),4)*.83,a:rng()};
});

// One shared die. The brightest point is fixed to the rim at four o'clock.
function eclipse([name,paper,base,metal,glaze,level], pearl=false) {
  // Pearl uses the identical engraving. The grooves cast coloured shadows on
  // ivory and the raised metal catches white light along its inside edge.
  const ink = {
    classic:[110,106,96], rare:[86,140,188], epic:[164,120,59],
    legendary:[163,80,105], mythic:[108,163,72], masterpiece:[121,115,98]
  }[name];
  const grain = random(442), rgb=Buffer.alloc(width*height*3), mask=Buffer.alloc(width*height*4,255);
  const R=101, angle=.73, sx=R*cos(angle), sy=R*sin(angle);
  for(let i=0;i<width*height;i++){
    const x=(i%width+.5)*360/width-180, y=(Math.floor(i/width)+.5)*360/width-264;
    const r=hypot(x,y), d=r-R, a=atan2(y,x);
    const glint=hypot(x-sx,y-sy);
    const bright=pow((1+cos(a-angle))*.5,4);
    const side=pow((1+cos(a-angle+PI))*.5,8);
    const lobe=.18+.86*bright+.5*side;
    const outside=clamp(d*1.6+.5);
    const slow=sin(a*5+phase[4])+.44*sin(a*13+.2)+.32*sin(a*21+1.6);
    const hair=(.44*sin(a*93+1.9*slow)+.32*sin(a*137+5.4*slow)+.24*sin(a*325))*.5+.5;
    const rays=pow(hair,2);
    const variance=clamp(.65+.17*slow+.37*rays);
    const light=outside*lobe*(.35*fade(d,12*variance)+.11*fade(d,40)+.045*fade(d,85))*(.5+level);
    const filament=outside*fade(d,17+43*variance)*rays*(.05+level*.24);
    const rim=(fade(d,.53)+.48*fade(d,1.35)+.28*fade(d,3.8))*lobe;
    // Slender, intersecting lathe cuts. They disappear into the dark side of the rim.
    const curl=cos(7*a+.5)+.57*sin(11*a-.6);
    const u=d/(16+7*curl);
    const weave=pow(.5+.5*cos(u*18*PI+2.9*sin(a*8-u*3)),5);
    const crossing=pow(.5+.5*cos(u*15*PI-3.1*sin(a*8+u*5)),5);
    const etch=(weave+crossing)*fade(u-.83,.48)*outside*(.08+level*.64)*(.55+.35*slow);
    const thread=fade(d-31-10*sin(a*3+1),.29)*(.2+.17*sin(a*4))+
      fade(d-38-8*cos(a*3+1),.26)*(.17+.16*sin(a*3))*level;
    const flare=fade(glint,2.4)+.8*fade(glint,7)+.4*fade(glint,24)+
      .72*fade(x-sx,.34)*fade(y-sy,27)+.86*fade(y-sy,.28)*fade(x-sx,39)+
      .68*exp(-abs((x-sx)*(y-sy))*.19)*fade(glint,9);
    const core=clamp(1-outside)*(.11+.42*level)*fade(d,21)*
      (.05+.12*sq(sin(a+.2))+.06*pow(.5+.5*sin(r*4+a*7),3));
    const velvet=clamp(.87-.4*sq(y/270)+.12*sin(.014*y+.013*x)+.12*side);
    const noise=(grain()+grain()-1)*8;
    if(pearl) {
      const relief=fade(d,1.15)*(.72+.5*lobe)+.28*fade(d-1.6,3.8);
      const shadow=outside*(.28*fade(d,6)+.09*fade(d,34))*(.45+.7*bright);
      const linen=4*sin(.022*y+.014*x)+.024*y+.019*x+sq(r/440)*26;
      const mica=fade(d,65)*(.6+level);
      const catchlight=fade(d+1.6,.7)+outside*filament*3;
      for(let k=0;k<3;k++){
        const hue=cos(3*a+.018*r-k*2.094);
        const nacre=(.5+.5*level)*hue+level*.35*cos(9*a-.055*d+k*2.094);
        const paperTone=[245,240,234][k]-linen+(1-outside)*7;
        const pigment=ink[k]*(1+nacre*level*.39);
        const cut=relief+shadow+etch*.92+thread+filament*1.1+light*.37;
        const rimShadow=fade(glint,18)*(.39+.45*fade(d,4));
        rgb[3*i+k]=byte(paperTone+mica*(nacre*11-6)-pigment*(cut+rimShadow)
          +catchlight*84+flare*174+noise);
      }
    } else for(let k=0;k<3;k++){
      const iridescence=level===1?.43+.57*sq(cos(2*a+k*1.03+.16*d)):1;
      const bevel=metal[k]*(rim+thread*.75+etch*.8)*iridescence;
      const field=base[k]*(light+filament)+glaze[k]*(filament+core)*iridescence;
      rgb[3*i+k]=byte(paper[k]*velvet*(.54+.62*outside)+field+bevel+metal[k]*flare+noise);
    }
    mask[4*i+3]=byte(255*(max(0,etch)+.56*thread+rim*.68+filament+core+.13*light));
  }
  for(const p of dust){
    if (p.a>level+.16) continue;
    const X=Math.round((p.x+180)*width/360),Y=Math.round((p.y+264)*width/360);
    if(X<9||X>=width-9) continue;
    for(let dy=-6;dy<=6;dy++)for(let dx=-6;dx<=6;dx++){
      const i=(Y+dy)*width+X+dx;
      const amount=fade(hypot(dx,dy),p.r*width/360)*(.28+p.a*.76);
      for(let k=0;k<3;k++) rgb[i*3+k]=byte(rgb[i*3+k]+(pearl?-ink[k]:metal[k])*amount);
      mask[i*4+3]=byte(mask[i*4+3]+255*amount);
    }
  }
  // The Pearl relief uses the same foil mask as the corresponding Eclipse.
  return {name:pearl ? "pearl-"+name : name,rgb,mask:pearl ? null : mask};
}

// ζ(σ + it) in the card's sampling range. Euler–Maclaurin at N = 64,
// with corrections through B12. The plotted thread uses σ = 1/2.
// https://dlmf.nist.gov/25.2 and https://dlmf.nist.gov/25.10
const logs = Array.from({length:65},(_,n)=>Math.log(n));
function zeta(t,sigma=.5) {
  let re=0, im=0;
  for(let n=1;n<64;n++){
    const r=exp(-sigma*logs[n]), theta=t*logs[n];
    re+=r*cos(theta);
    im-=r*sin(theta);
  }
  const scale=64/(sq(sigma-1)+sq(t));
  let a=.5+scale*(sigma-1), b=-scale*t;
  let u=sigma/64, v=t/64, j=1;
  for(const c of [1/12,-1/720,1/30240,-1/1209600,1/47900160,-691/1307674368000]){
    a+=c*u;
    b+=c*v;
    for(let n=0;n<2;n++,j++) {
      const d=(u*(sigma+j)-v*t)/64;
      v=(u*t+v*(sigma+j))/64;
      u=d;
    }
  }
  const r=exp(-sigma*logs[64]), theta=t*logs[64];
  return [re+r*(a*cos(theta)+b*sin(theta)),im+r*(b*cos(theta)-a*sin(theta))];
}


// Separate the engraving from its optical bloom. Three box passes approximate
// diffusion in the stock, leaving the fine threads sharp in the foil layer.
function bloom(input,radius) {
  let a=input.slice(), b=new Float32Array(input.length);
  for(let pass=0;pass<3;pass++){
    for(const stride of [1,width]){
      const row=stride===1?width:height, span=stride===1?height:width;
      for(let j=0;j<span;j++){
        const start=stride===1?j*width:j;
        let sum=0;
        for(let i=-radius;i<row;i++){
          if(i+radius<row)sum+=a[start+stride*(i+radius)];
          if(i>radius)sum-=a[start+stride*(i-radius-1)];
          if(i>=0)b[start+stride*i]=sum/(2*radius+1);
        }
      }
      [a,b]=[b,a];
    }
  }
  return a;
}

// From the first through the twelfth positive-height zero on the critical line.
const firstZero=14.134725141734695, lastZero=56.446247697063394;
function weaveZeta(study) {
  const scale=width/360, rotation=-.61;
  const line=new Float32Array(width*height), fibres=new Float32Array(line.length);
  function project([x,y],t) {
    // The alternate studies lift the curve in t or reflect the two wings.
    if(study==='veil') {
      const z=(t-37.58617815882567)*.115;
      const a=.68*z+.23*sin(2*z);
      return [.72*(x*cos(a)-y*sin(a))+.32*z, .4*(y*cos(a)+x*sin(a))+z];
    }
    if(study==='echo') {
      const r=hypot(x,y);
      return [.98*Math.sqrt(max(0,(r+x)/2)),2.05*Math.sign(y)*Math.sqrt(max(0,(r-x)/2))];
    }
    return [x*cos(rotation)+y*sin(rotation),y*cos(rotation)-x*sin(rotation)];
  }
  const range=lastZero-firstZero;
  // Fit the trace to the stock without changing its aspect ratio.
  const path=Array.from({length:5001},(_,i)=>{
    const t=firstZero+range*i/5000;
    return project(zeta(t),t);
  });
  const xs=path.map(p=>p[0]), ys=path.map(p=>p[1]);
  const w=study==='echo'?2*max(...xs):max(...xs)-min(...xs);
  const unit=min((study==='riemann'?237:269)/w,(study==='veil'?341:287)/(max(...ys)-min(...ys)));
  const cx=study==='echo'?180:180-unit*(min(...xs)+max(...xs))*.5;
  const cy=264+unit*(min(...ys)+max(...ys))*.5;
  const steps=Math.ceil(range*510);
  // Narrow bands of nearby vertical lines in the s-plane form a ribbon
  // on either side of the critical line. Only the centreline is σ = 1/2.
  for(let lane=-15;lane<=15;lane++){
    const layer=lane===0?line:fibres;
    const s=lane/15;
    let lastX,lastY;
    for(let i=0;i<=steps;i++){
      const t=firstZero+range*i/steps;
      const [u,v]=project(zeta(t,.5+s*(study==='veil'?.235:.129)),t);
      const x=(cx+unit*u)*scale-.5, y=(cy-unit*v)*scale-.5;
      if(i && x>=0 && x<width-1 && y>=0 && y<height-1){
        const dist=hypot(lastX-x,lastY-y);
        const sheen=.54+.46*sq(sin(.67*t+2.3*s));
        const reflection=lane===0?1:pow(1-abs(s),.7)*sheen*(.34+.28*cos(.38*t+.7));
        let light=reflection*dist;
        if(study==='veil')light*=pow(sin(PI*i/steps),.5)*(lane===0?1.06:2.07);
        if(study==='echo')light*=dist>9?0:.65;
        const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
        const p=iy*width+ix;
        layer[p]+=light*(1-fx)*(1-fy);
        layer[p+1]+=light*fx*(1-fy);
        layer[p+width]+=light*(1-fx)*fy;
        layer[p+width+1]+=light*fx*fy;
      }
      lastX=x;lastY=y;
    }
  }
  if(study==='echo'){
    for(let i=0;i<line.length;i++){
      const x=i%width;
      if(x>=width/2)continue;
      const j=i+width-1-2*x;
      line[i]=line[j]=line[i]+line[j];
      fibres[i]=fibres[j]=fibres[i]+fibres[j];
    }
  }
  const combined=line.map((v,i)=>min(3,v+fibres[i]));
  const edge=bloom(line,1);
  for(let i=0;i<line.length;i++)line[i]=.82*line[i]+edge[i]*.54;
  return {line,fibres,cx,cy,near:bloom(combined,4),haze:bloom(combined,30)};
}

let woven, lastStudy;
function riemann([name,paper,base,metal,glaze,level],study='riemann'){
  if(lastStudy!==study){
    woven=weaveZeta(study);
    lastStudy=study;
  }
  const {line,fibres,cx,cy,near,haze}=woven;
  const rgb=Buffer.alloc(width*height*3), mask=Buffer.alloc(width*height*4,255);
  const grain=random(125), sparks=random(425);
  const [left,right]={
    classic:[[85,118,153],[190,215,236]],
    rare:study==='veil'?[[58,79,255],[255,123,208]]:study==='echo'?[[171,65,57],[253,227,155]]:[[52,107,255],[59,255,190]],
    epic:[[94,85,255],[62,219,255]], legendary:[[30,176,154],[240,231,96]],
    mythic:[[104,68,251],[250,89,181]], masterpiece:[[81,140,255],[234,145,255]]
  }[name];
  for(let i=0;i<line.length;i++){
    const x=(i%width+.5)*360/width, y=(Math.floor(i/width)+.5)*360/width;
    const dx=x-cx,dy=y-cy,d=hypot(dx,dy);
    const r=hypot(x-180,y-264),angle=atan2(y-264,x-180);
    const light=1-exp(-line[i]*2.55), thread=1-exp(-fibres[i]*1.8);
    const glow=(.45*near[i]+.58*haze[i])*(.7+level*.6);
    const flare=fade(d,2)+.62*fade(d,6)+.21*fade(d,17)+
      .85*fade(dx,.28)*fade(dy,29)+.81*fade(dy,.28)*fade(dx,37)+
      .56*exp(-abs(dx*dy)*.17)*fade(d,8);
    const mix=study==='echo'?.52+.45*cos(.028*r):clamp(.54+(.45*sin(angle-1.6+r*.018)+.09*sin(3*angle))*clamp(r/32));
    const noise=(grain()+grain()-1)*6;
    for(let k=0;k<3;k++){
      let ink=left[k]*(1-mix)+right[k]*mix;
      if(level===1)ink=160+87*cos(2*angle+.026*r+2.08*k)*clamp(r/34);
      const field=thread*(.9+.44*level)+light*.85+glow;
      const colour=[2,7,15][k]+paper[k]*.22+ink*field+light*109+flare*[255,214,155][k];
      rgb[3*i+k]=byte(colour+noise);
    }
    mask[4*i+3]=byte(255*(thread*.8+.88*light+.35*glow));
  }
  // Scatter the metallic dust outside the centre.
  for(let n=0;n<365;n++){
    const a=sparks()*tau,r=110+sparks()*95,opacity=sparks();
    const x=Math.round((180+cos(a)*r*.86)*width/360),y=Math.round((264+sin(a)*r)*width/360);
    if(opacity>level+.16)continue;
    const size=.49+1.79*pow(sparks(),3);
    for(let dy=-6;dy<=6;dy++)for(let dx=-6;dx<=6;dx++){
      const i=(y+dy)*width+x+dx;
      const amount=fade(hypot(dx,dy),size)*(.23+.6*opacity);
      for(let k=0;k<3;k++)rgb[3*i+k]=byte(rgb[3*i+k]+metal[k]*amount);
      mask[i*4+3]=byte(mask[i*4+3]+255*amount);
    }
  }
  return {name:study+'-'+name,rgb,mask};
}

async function save({name,rgb,mask},folder) {
  // Supersample the fine lines, then ship 2x prints. Only the moving highlight
  // needs the lower-resolution alpha stencil. Keep full-size studio exports.
  const shipped = folder === output;
  await sharp(rgb,{raw:{width,height,channels:3}}).resize(shipped ? 640 : width)
    .webp({quality:shipped ? 70 : 94,effort:5,smartSubsample:true}).toFile(path.join(folder,name+'.webp'));
  if (mask) await sharp(mask,{raw:{width,height,channels:4}}).resize(shipped ? 320 : 720)
    .png({palette:true,colours:shipped ? 8 : 48,dither:0,compressionLevel:9}).toFile(path.join(folder,name+'-foil.png'));
}

async function stamp() {
  const source=fs.readFileSync(path.join(root,'assets/brand/svg/ghostshell-mark.svg'),'utf8');
  const paths=Object.fromEntries([...source.matchAll(/<path id="([^"]+)" fill="[^"]+" d="([^"]+)"/g)].map(m=>[m[1],m[2]]));
  const chassis=['legs','arms','shoulder-pads','body-band','body'].map(p=>`<path d="${paths[p]}"/>`).join('');
  // A cutout around the pilot keeps the original mark legible in one ink.
  for (const full of [false,true]) {
    const pilot = full ? `<path fill="black" stroke="black" stroke-width="54" d="${paths['ghost-body']}"/>
      <path fill="white" d="${paths['ghost-body']}"/>
      <path fill="black" stroke="black" stroke-width="10" d="${paths['ghost-eyes']}"/>` : '';
    const mark=`<svg xmlns="http://www.w3.org/2000/svg" width="288" height="288" viewBox="0 -19 1038.69 1038.69">
      <mask id="die"><g fill="white">${chassis}</g>${pilot}</mask>
      <rect width="1039" height="1000" fill="white" mask="url(#die)"/></svg>`;
    await sharp(Buffer.from(mark)).resize(144).png({palette:true}).toFile(path.join(output,full?'logo.png':'stamp.png'));
  }
}
// Register only the artwork shipped by this generator, never preview studies.
async function updateInventory() {
  const file = path.join(root, 'assets/PROVENANCE.json');
  const inventory = JSON.parse(fs.readFileSync(file, 'utf8'));
  const plates = metallic.flatMap(([tier]) => [
    tier + '.webp', tier + '-foil.png', 'pearl-' + tier + '.webp',
    'riemann-' + tier + '.webp', 'riemann-' + tier + '-foil.png'
  ]);
  for (const name of [...plates, 'logo.png', 'stamp.png'].sort()) {
    const bytes = fs.readFileSync(path.join(output, name));
    const {width, height, format} = await sharp(bytes).metadata();
    inventory.assets['textures/card-backs/' + name] = {
      sha256: createHash('sha256').update(bytes).digest('hex'),
      size_bytes: bytes.length, width, height, mime_type: 'image/' + format,
      author: inventory.default_author, license: inventory.license
    };
  }
  inventory.total_assets = Object.keys(inventory.assets).length;
  fs.writeFileSync(file, JSON.stringify(inventory, null, 2) + '\n');
}

async function build(){
  // Preview-only studies stay outside the application bundle.
  if(process.argv.includes('--studies')) {
    const studies=path.join(root,'output/Shell-collection/Studies/Riemann');
    fs.mkdirSync(studies,{recursive:true});
    for(const variant of ['veil','echo']){
      for(const palette of metallic)await save(riemann(palette,variant),studies);
    }
    return;
  }
  if (process.argv.includes('--inventory-only')) return updateInventory();
  await stamp();
  for(const palette of metallic) {
    await save(eclipse(palette),output);
    await save(eclipse(palette,true),output);
    await save(riemann(palette),output);
  }
  await updateInventory();
}
if(require.main===module)build().catch(err=>{console.error(err);process.exitCode=1;});
module.exports={zeta,riemann,metallic,save};
