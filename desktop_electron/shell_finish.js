'use strict';

// Shared by desktop sheet import and the offline HD renderer. The input is
// the registered, uncompressed RGBA stack, in the approved exposure order.
const assert = require('node:assert/strict');
const version = 'shell-finish-1';
const unit = x => Math.max(0, Math.min(1, x));
const clamp = (x, max) => Math.max(-max, Math.min(max, x));

// Look for a horizontal registration error common to the body AND the feet.
// A sleeve, head turn or loose hem alone must not drag the whole drawing.
// Compare alpha as well as ink so dark clothing works on transparent pages.
function costs(frame, other, size, range) {
  const step = Math.max(1, Math.floor(size / 240));
  const result = [];
  for (let dx = -range; dx <= range; dx++) {
    let body = 0, base = 0;
    for (let y = Math.floor(size * .24); y < size; y += step) {
      const start = y * size;
      for (let x = range; x < size - range; x += step) {
        const p = (start + x) * 4, q = p + 4 * dx;
        const a = frame[p+3], b = other[q+3];
        if (a < 64 && b < 64) continue;
        const delta = Math.abs(a - b) / 3 +
          (Math.min(a, b) > 180 ? Math.abs(frame[p+1] - other[q+1]) : 0);
        if (y < size * .77) body += Math.min(70, delta);
        else base += Math.min(70, delta);
      }
    }
    result.push({body, base});
  }
  return result;
}

function align(action, frames, size) {
  const shifts = frames.map(() => 0);
  if (frames.length < 5 || action.once || action.offsets || action.contacts || action.sequence ||
      !['ground', 'feet'].includes(action.anchor) ||
      !['idle', 'typing', 'read', 'check_phone'].includes(action.key)) return shifts;
  const limit = Math.max(1, Math.round(size / 170));
  const pairs = frames.map((f, i) => costs(f, frames[(i+1) % frames.length], size, 2*limit));
  // When two adjacent corrections compete, take the stronger one. This
  // prevents an alternating wobble from simply swapping sides.
  const proposals = [];
  for (let i = 0; i < frames.length; i++) {
    const left = pairs.at(i-1), right = pairs[i], mid = 2*limit;
    let gain = 0, shift = 0;
    for (let dx = -limit; dx <= limit; dx++) {
      if (!dx) continue;
      const improvement = (pair, d, band) =>
        (pair[mid][band] - pair[mid+d][band]) / (1 + pair[mid][band]);
      const score = Math.min(improvement(left, -dx, 'body'), improvement(left, -dx, 'base'),
        improvement(right, dx, 'body'), improvement(right, dx, 'base')) - .01*Math.abs(dx);
      if (score > gain) { shift = dx; gain = score; }
    }
    if (gain <= .035) continue;
    // Both neighbors should want the same shift. If the approach or
    // recovery already moves that way, this may be the apex of a sway.
    const d = Math.sign(shift);
    const continues = (pair, start, step) =>
      pair[mid+start+step].body < .9*pair[mid+start].body &&
      pair[mid+start+step].base < .9*pair[mid+start].base;
    if (continues(left, -shift, -d) || continues(right, shift, d) ||
        continues(pairs.at(i-2), 0, -d) || continues(pairs[(i+1)%frames.length], 0, d)) continue;
    proposals.push({i, shift, gain});
  }
  for (const {i, shift} of proposals.sort((a,b) => b.gain - a.gain)) {
    if (shifts.at(i-1) || shifts[(i+1) % frames.length]) continue;
    // Keep a clear margin. Only invisible gutter pixels may leave the page.
    const f = frames[i], start = shift > 0 ? size - shift - 2 : 0;
    let clear = true;
    for (let y = 0; y < size && clear; y++) {
      for (let x = start; x < start + Math.abs(shift) + 2; x++) {
        if (f[4*(y*size+x)+3]) { clear = false; break; }
      }
    }
    if (clear) shifts[i] = shift;
  }
  return shifts;
}

function translate(frame, size, dx) {
  if (!dx) return frame;
  const out = Buffer.alloc(frame.length);
  for (let y = 0; y < size; y++) {
    const p = 4*(y*size + Math.max(0, -dx));
    frame.copy(out, p+4*dx, p, p+4*(size-Math.abs(dx)));
  }
  return out;
}

// Combine the immediate excursion and a wider surface estimate from the
// SAME source. No recursive averaging, frame blending or alpha filtering.
function finishCels(action, input, size = 512) {
  const {once, key} = action, count = input.length;
  assert(Number.isInteger(size) && size >= 8 && count >= 2 && count === action.count);
  assert(input.every(f => Buffer.isBuffer(f) && f.length === size*size*4));
  const idle = key === 'idle';
  const radius = Math.min(idle ? 6 : 2, Math.floor((count-1)/2));
  const shifts = radius ? align(action, input, size) : input.map(() => 0);
  const source = input.map((f,i) => translate(f, size, shifts[i]));
  let corrected = 0;
  const row = size*4;
  const frames = source.map((f,i) => {
    const out = Buffer.from(f);
    if (!radius || (once && (i === 0 || i === count-1))) return out;
    const prev = source.at(i-1), next = source[(i+1)%count];
    if (f.equals(prev) || f.equals(next)) return out;
    const alternating = count >= 4 && (!once || (i >= 2 && i+2 < count));
    const left = source.at(i-2), right = source[(i+2)%count];
    const near = [];
    for (let d = -radius; d <= radius; d++) {
      if (d && (!once || (i+d >= 0 && i+d < count))) near.push(source[(i+d+count)%count]);
    }
    for (let p = row+4; p < f.length-row-4; p += 4) {
      if (f[p+3] < 216 || p%row === 0 || p%row === row-4) continue;
      if (Math.min(prev[p+3], next[p+3]) < 216) continue;
      const r = f[p], g = f[p+1], b = f[p+2];
      if (Math.max(r,g,b) > 235) continue;
      const interior = Math.min(f[p-1], f[p+7], f[p-row+3], f[p+row+3]);
      if (interior < 196) continue;
      let edge = 0;
      for (let j = p; j < p+3; j++) {
        edge = Math.max(edge, Math.abs(f[j]-f[j-4]), Math.abs(f[j]-f[j+4]),
          Math.abs(f[j]-f[j-row]), Math.abs(f[j]-f[j+row]));
      }
      const strength = unit((f[p+3]-216)/28) * unit((interior-196)/32) * unit((78-edge)/36);
      if (!strength) continue;
      let motion = 0, change = 0, dot = 0, span = 0;
      for (let c = p; c < p+3; c++) {
        const d = next[c]-prev[c];
        span += d*d;
        dot += (f[c]-prev[c])*d;
        motion = Math.max(motion, Math.abs(d));
        change = Math.max(change, Math.abs(prev[c]-f[c]), Math.abs(next[c]-f[c]));
      }
      if (change > 80 || motion > 80) continue;
      const flash = Math.min(prev[p+3], next[p+3]) >= 235 ?
        .72 * unit(Math.min((72-change)/40, (42-motion)/25)) : 0;
      let nr = 0, ng = 0, nb = 0, weight = 0;
      for (const ref of near) {
        if (ref[p+3] < 222) continue;
        const dr = ref[p]-r, dg = ref[p+1]-g, db = ref[p+2]-b;
        const luma = Math.abs(dr+2*dg+db)/4;
        const chroma = Math.max(Math.abs(dr-dg), Math.abs(db-dg));
        const k = unit(1.65*(1-luma/(idle ? 38 : 30))) * unit(1.5*(1-chroma/(idle ? 36 : 28)));
        nr += k*dr; ng += k*dg; nb += k*db; weight += k;
      }
      // Require corroboration across drawings. Do not turn an intentional
      // change in lighting into a sequence of plateaus.
      const consensus = weight >= 1.25 ? unit(weight/(.48*near.length))/(weight+1) : 0;
      if (!flash && !consensus) continue;
      // Project onto the segment between neighboring colors. Independent
      // RGB clipping can shift hue, especially in near-neutral paper.
      const mix = span ? unit(dot/span) : 0;
      for (let c = 0; c < 3; c++) {
        const j = p+c;
        const peak = prev[j] + mix*(next[j]-prev[j]) - f[j];
        const drift = (c === 0 ? nr : c === 1 ? ng : nb)*consensus;
        if (span && Math.abs(peak) < .5) continue;
        let delta = flash*peak + (1-flash)*drift;
        // In an A/B/A/B pattern both colors move toward each other.
        // Stop at their midpoint instead of exchanging the two flashes.
        if (alternating && left[p+3] >= 235 && right[p+3] >= 235 &&
            Math.max(Math.abs(left[j]-f[j]),Math.abs(right[j]-f[j])) < .45*Math.abs(peak)) {
          delta = clamp(delta, Math.abs(peak)/2);
        }
        out[j] = Math.round(f[j] + strength*clamp(delta, idle ? 19 : 15));
      }
      if (out[p] !== r || out[p+1] !== g || out[p+2] !== b) corrected++;
    }
    return out;
  });
  return {frames, post:{version, radius, shifts, corrected}};
}

// At fallback size tiny hue shifts can jump between palette entries. Keep
// luma and alpha, take a local chroma average only on opaque, similar ink.
// Edges and highlights are excluded so outlines and glints stay sharp.
function prepareGif(frame, size, dest) {
  const row = 4*size;
  dest.set(frame);
  for (let p = row+4; p < frame.length-row-4; p += 4) {
    if (frame[p+3] < 245 || p%row === 0 || p%row === row-4) continue;
    const r = frame[p], g = frame[p+1], b = frame[p+2];
    if (Math.max(r,g,b) > 235) continue;
    let red = 0, blue = 0, weight = 2;
    for (let y = p-row; y <= p+row; y += row) {
      for (let j = y-4; j <= y+4; j += 4) {
        if (p === j || frame[j+3] < 245) continue;
        const dr = frame[j]-r, dg = frame[j+1]-g, db = frame[j+2]-b;
        const k = unit(1.5-Math.max(Math.abs(dr),Math.abs(dg),Math.abs(db))/48);
        red += k*(dr-dg); blue += k*(db-dg); weight += k;
      }
    }
    const green = -(red+blue)/4;
    dest[p]   = r + clamp((red+green)/weight, 6);
    dest[p+1] = g + clamp(green/weight, 6);
    dest[p+2] = b + clamp((blue+green)/weight, 6);
  }
}

// Sample all poses into a bounded histogram, then keep the same palette
// and RGB565 lookup for every exposure. Only one index plane is live.
function animationGif(size, delays, once) {
  const {GIFEncoder, quantize, applyPalette} = require('gifenc');
  assert(delays.length && delays.every(ms => Number.isInteger(ms) && ms >= 20 && ms%10 === 0));
  const stride=size*size, step=Math.max(1,Math.ceil(Math.sqrt(stride*delays.length/2_000_000)));
  const samples=new Uint8Array(4*delays.length*Math.ceil(size/step)**2);
  const gif=GIFEncoder();
  let used=0, sampled=0, index=0, colors, lookup;
  function sample(frame) {
    assert(sampled<delays.length && frame.length===4*stride);
    const phase=sampled++%step;
    for(let y=phase;y<size;y+=step)for(let x=phase;x<size;x+=step){
      const p=(y*size+x)*4;
      if(frame[p+3]<128)continue;
      samples[used++]=frame[p];samples[used++]=frame[p+1];samples[used++]=frame[p+2];samples[used++]=255;
    }
  }
  function write(frame) {
    assert(sampled===delays.length && index<sampled && frame.length===4*stride);
    if(!lookup){
      assert(used,'empty clip');
      colors=quantize(samples.slice(0,used),255);
      const bins=new Uint8Array(65536*4);
      for(let i=0;i<65536;i++){
        bins[4*i]=((i>>11)*255+15)/31;
        bins[4*i+1]=(((i>>5)&63)*255+31)/63;
        bins[4*i+2]=((i&31)*255+15)/31;
        bins[4*i+3]=255;
      }
      lookup=applyPalette(bins,colors);
    }
    const indices=new Uint8Array(stride);
    for(let i=0,p=0;i<stride;i++,p+=4){
      if(frame[p+3]<128)continue;
      indices[i]=1+lookup[((frame[p]>>3)<<11)|((frame[p+1]>>2)<<5)|(frame[p+2]>>3)];
    }
    gif.writeFrame(indices,size,size,{palette:index?undefined:[[0,0,0],...colors],
      transparent:true,dispose:2,delay:delays[index++],repeat:once?-1:0});
  }
  function finish(){
    assert.equal(index,delays.length);
    gif.finish();
    return Buffer.from(gif.bytesView());
  }
  return {sample,write,finish};
}

// Learn one palette for the complete action before WebP compression. Keep
// transparency out of the histogram and give it a dedicated disposal index.
function encodeGif(frames, size, delays, once) {
  if(size>=1440){
    const encoder=animationGif(size,delays,once);
    frames.forEach(encoder.sample);
    frames.forEach(encoder.write);
    return encoder.finish();
  }
  const {GIFEncoder, quantize, applyPalette} = require('gifenc');
  const stride = size*size;
  assert(frames.length === delays.length && frames.every(f => f.length === stride*4));
  assert(delays.every(ms => Number.isInteger(ms) && ms >= 20 && ms%10 === 0));
  // gifenc reads the whole backing ArrayBuffer, including any pool padding.
  const stack = new Uint8Array(stride*4*frames.length);
  frames.forEach((f,i) => prepareGif(f, size, new Uint8ClampedArray(stack.buffer, i*stride*4, stride*4)));
  let count = 0;
  for (let i = 3; i < stack.length; i += 4) if (stack[i] >= 128) count++;
  const pixels = new Uint32Array(stack.buffer), ink = new Uint32Array(count);
  let at = 0;
  for (let i = 0; i < pixels.length; i++) if (stack[4*i+3] >= 128) ink[at++] = pixels[i];
  assert(ink.length, 'empty clip');
  const colors = quantize(new Uint8Array(ink.buffer), 255);
  const indices = applyPalette(stack, colors);
  for (let i = 0; i < indices.length; i++) indices[i] = stack[4*i+3] < 128 ? 0 : indices[i]+1;
  const gif = GIFEncoder();
  delays.forEach((delay,i) => gif.writeFrame(indices.subarray(i*stride, (i+1)*stride), size, size, {
    palette: i ? undefined : [[0,0,0], ...colors], transparent:true, dispose:2, delay, repeat:once ? -1 : 0
  }));
  gif.finish();
  return Buffer.from(gif.bytes());
}

// A similar light level alone is not evidence of a matching material.
// Find a local consensus in two opponent-color channels, never copying
// brightness, silhouette or position. Work on the original stack, including
// the loop boundary. No frame depends on a previously filtered result.
function cleanChroma(input){
  const n=input.length
  assert(n>=3 && input.every(f=>Buffer.isBuffer(f) && f.length===input[0].length && f.length%4===0))
  const radius=Math.min(5,Math.floor((n-1)/2))
  const around=Array.from({length:2*radius},(_,i)=>i<radius?i-radius:i-radius+1)
  let corrected=0
  const frames=input.map((f,i)=>{
    const out=Buffer.from(f)
    const refs=around.map(d=>input[(i+d+n)%n])
    for(let p=0;p<f.length;p+=4){
      if(f[p+3]<245)continue
      const r=f[p],g=f[p+1],b=f[p+2],y=r+2*g+b
      if(y<32 || y>992)continue
      let u=0,v=0,weight=0,prior=0
      for(let j=0;j<refs.length;j++){
        const other=refs[j]
        if(other[p+3]<245)continue
        const dr=other[p]-r,dg=other[p+1]-g,db=other[p+2]-b
        const du=dr-dg,dv=db-dg
        const light=Math.abs(dr+2*dg+db)/4
        const color=Math.max(Math.abs(du),Math.abs(dv),Math.abs(du-dv))
        if(light>=22 || color>=36)continue
        const k=Math.min(1,(22-light)/12)*Math.min(1,(36-color)/21)
        weight+=k
        if(j<radius)prior+=k
        u+=k*du
        v+=k*dv
      }
      // Require support on both sides. Do not carry a flash, accessory
      // or new shadow over a cut. Limit corrections at gamut boundaries.
      if(prior<.75 || weight-prior<.75 || weight<Math.min(3,2*radius))continue
      const factor=Math.min(1/(1+weight),12/Math.max(1,Math.abs(u),Math.abs(v)))
      const dg=Math.round(-(u+v)*factor/4)
      const dr=Math.round((3*u-v)*factor/4)
      const db=-dr-2*dg
      if(!(dr||dg||db) || Math.min(r+dr,g+dg,b+db)<0 || Math.max(r+dr,g+dg,b+db)>255)continue
      out[p]=r+dr;out[p+1]=g+dg;out[p+2]=b+db
      corrected++
    }
    return out
  })
  return {frames,radius,corrected}
}

// Compare the same low-motion samples on either side of the color pass.
// Report broader motion separately with the standard decoded export checks.
function colorNoise(input,output){
  let before=0,after=0,samples=0
  function error(a,b,c,p){
    const green=2*b[p+1]-a[p+1]-c[p+1]
    return (Math.abs(2*b[p]-a[p]-c[p]-green)+Math.abs(2*b[p+2]-a[p+2]-c[p+2]-green))/4
  }
  for(let i=0;i<input.length;i++){
    const j=(i+1)%input.length,a=input.at(i-1),b=input[i],c=input[j]
    const left=output.at(i-1),right=output[j],current=output[i]
    for(let p=0;p<b.length;p+=4){
      if(Math.min(a[p+3],b[p+3],c[p+3])<245)continue
      let steady=true
      for(let q=p;q<p+3;q++){
        if(Math.max(a[q],b[q],c[q])-Math.min(a[q],b[q],c[q])>12){steady=false;break}
      }
      if(!steady)continue
      before+=error(a,b,c,p)
      after+=error(left,current,right,p)
      samples++
    }
  }
  return {samples,before:+(before/(samples||1)).toFixed(5),after:+(after/(samples||1)).toFixed(5)}
}

module.exports = {finishCels, cleanChroma, colorNoise, encodeGif, animationGif, version};
