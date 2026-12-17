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

// Learn one palette for the complete action before WebP compression. Keep
// transparency out of the histogram and give it a dedicated disposal index.
function encodeGif(frames, size, delays, once) {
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

module.exports = {finishCels, encodeGif, version};
