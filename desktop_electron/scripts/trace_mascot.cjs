'use strict';
// Offline vectorization of complete, registered GhostShell brand cels.
// All geometry comes from coverage in the source image. No pose synthesis.
const assert = require('node:assert/strict');

const clamp = x => Math.min(1, Math.max(0, x));
const point = (x, y) => Math.round(x * 100) / 100 + ' ' + Math.round(y * 100) / 100;

// Small symmetric filter, including the fractional coverage of antialiased edges.
function smooth(field, w) {
  const temp = new Float32Array(field.length);
  for (const [a, b, s] of [[field, temp, 1], [temp, field, w]]) {
    for (let i = 2 * s; i < field.length - 2 * s; i++) {
      b[i] = (a[i-2*s] + 4*a[i-s] + 6*a[i] + 4*a[i+s] + a[i+2*s]) / 16;
    }
  }
}

// Trace a level set at subpixel precision. Shared edge IDs join neighboring
// marching squares exactly, including holes and disconnected islands.
function contours(field, w, threshold) {
  const nodes = new Map();
  function edge(i, s) {
    const key = 2*i + Number(s === w);
    let node = nodes.get(key);
    if (!node) {
      const t = (threshold - field[i]) / (field[i+s] - field[i]);
      node = {x: i%w - 3.5 + (s === 1 ? t : 0), y: Math.floor(i/w) - 3.5 + (s === w ? t : 0), adj: []};
      nodes.set(key, node);
    }
    return node;
  }
  function connect(a, b) { a.adj.push(b); b.adj.push(a); }
  for (let y = 0; y < w-1; y++) {
    for (let x = 0; x < w-1; x++) {
      const i = y*w+x;
      const a = field[i] >= threshold, b = field[i+1] >= threshold;
      const c = field[i+w+1] >= threshold, d = field[i+w] >= threshold;
      if (a === b && b === c && c === d) continue;
      const e = [];
      if (a !== b) e.push(edge(i,1));
      if (b !== c) e.push(edge(i+1,w));
      if (c !== d) e.push(edge(i+w,1));
      if (d !== a) e.push(edge(i,w));
      if (e.length === 4) {
        const solid = field[i]+field[i+1]+field[i+w]+field[i+w+1] >= 4*threshold;
        if (a !== solid) e.push(e.shift());
        connect(e[2],e[3]);
      }
      connect(e[0],e[1]);
    }
  }
  const loops = [];
  for (const start of nodes.values()) {
    if (start.visited) continue;
    let cur = start, area = 0;
    const poly = [];
    do {
      assert.equal(cur.adj.length, 2, 'Open contour');
      cur.visited = true;
      poly.push(cur);
      const next = cur.adj.find(p => !p.visited) || start;
      area += cur.x*next.y - next.x*cur.y;
      cur = next;
    } while (!cur.visited);
    if (Math.abs(area) > 3) loops.push(poly);
  }
  return loops;
}

function regularize(loop, width) {
  // Resample by arc length before filtering so diagonal edges receive the
  // same treatment as horizontal ones. A narrow positive and a broader
  // negative lobe suppress quantization ripples without shrinking the cel.
  const distances = [0];
  for (const [i,p] of loop.entries()) {
    const q = loop[(i+1)%loop.length];
    distances.push(distances[i]+Math.hypot(p.x-q.x,p.y-q.y));
  }
  const len = distances.at(-1);
  if (len < 15) return loop;
  width = Math.min(width, len/32);
  const n = Math.round(len);
  const pts = [];
  for (let i=0,j=0; i<n; i++) {
    const d = i*len/n;
    while (distances[j+1] <= d) j++;
    const t = (d-distances[j])/(distances[j+1]-distances[j]);
    const p = loop[j], q = loop[(j+1)%loop.length];
    pts.push({x:p.x+t*(q.x-p.x), y:p.y+t*(q.y-p.y)});
  }
  const radius = Math.min(Math.floor(n/4), Math.ceil(5*width));
  const weights = [];
  let sum = 0;
  for (let j=-radius; j<=radius; j++) {
    const f = j*j/(width*width);
    const k = Math.exp(-.5*f) - .125*Math.exp(-.125*f);
    sum += k;
    weights.push(k);
  }
  return pts.map((p,i)=>{
    let x=0, y=0;
    for (let j=0; j<weights.length; j++) {
      const q = pts[(i+n+j-radius)%n];
      x += weights[j]*q.x; y += weights[j]*q.y;
    }
    const dx = x/sum-p.x, dy = y/sum-p.y;
    const scale = Math.min(1, .7/Math.max(.001, Math.hypot(dx,dy)));
    return {x:p.x+scale*dx, y:p.y+scale*dy};
  });
}

// Least-squares cubic fit with shared tangents. Split at the worst residual
// instead of following the stair steps in a magnified low resolution bitmap.
function curve(points, tolerance) {
  const n = points.length;
  const lengths = [0];
  for (let i = 0; i < n; i++) {
    const p = points[i], q = points[(i+1)%n];
    lengths.push(lengths[i] + Math.hypot(p.x-q.x, p.y-q.y));
    const a = points[(i+n-2)%n], b = points[(i+2)%n];
    const norm = Math.hypot(b.x-a.x,b.y-a.y) || 1;
    p.tx = (b.x-a.x)/norm;
    p.ty = (b.y-a.y)/norm;
  }
  points.push(points[0]);
  function fit(from, to) {
    const p = points[from], q = points[to];
    const len = lengths[to] - lengths[from];
    if (to-from < 3 || len < 1) return 'L'+point(q.x,q.y);
    let aa = 0, bb = 0, ab = 0, ax = 0, bx = 0;
    for (let i = from+1; i < to; i++) {
      const t = (lengths[i]-lengths[from])/len, u = 1-t;
      const a = 3*u*u*t, b = 3*u*t*t;
      const dx = points[i].x-(u*u*u+a)*p.x-(t*t*t+b)*q.x;
      const dy = points[i].y-(u*u*u+a)*p.y-(t*t*t+b)*q.y;
      aa += a*a; bb += b*b; ab -= a*b*(p.tx*q.tx+p.ty*q.ty);
      ax += a*(p.tx*dx+p.ty*dy); bx -= b*(q.tx*dx+q.ty*dy);
    }
    const det = aa*bb-ab*ab;
    const l = det > 1e-8 ? (ax*bb-bx*ab)/det : 0;
    const r = det > 1e-8 ? (bx*aa-ax*ab)/det : 0;
    const h1 = l>0 && l<len*.75 ? l : len/3;
    const h2 = r>0 && r<len*.75 ? r : len/3;
    const x1 = p.x+h1*p.tx, y1 = p.y+h1*p.ty, x2 = q.x-h2*q.tx, y2 = q.y-h2*q.ty;
    let worst = tolerance*tolerance, split = -1;
    for (let i = from+1; i < to; i++) {
      const t = (lengths[i]-lengths[from])/len, u = 1-t;
      const a = u*u*u, b = 3*u*u*t, c = 3*u*t*t, d = t*t*t;
      const dx = a*p.x+b*x1+c*x2+d*q.x-points[i].x;
      const dy = a*p.y+b*y1+c*y2+d*q.y-points[i].y;
      if (dx*dx+dy*dy > worst) { worst = dx*dx+dy*dy; split = i; }
    }
    if (split > 0) return fit(from,split) + fit(split,to);
    return 'C'+point(x1,y1)+' '+point(x2,y2)+' '+point(q.x,q.y);
  }
  return 'M'+point(points[0].x,points[0].y)+fit(0,n)+'Z';
}

function path(field, w, level, tolerance) {
  return contours(field,w,level).map(poly=>curve(regularize(poly,w>200?2.9:1.45),tolerance)).join('');
}

function trace(rgba, size) {
  const w = size+8;
  const empty = () => new Float32Array(w*w);
  const alpha = empty(), weight = empty(), light = empty(), jade = empty(), shade = empty();
  let muted = 0, teal = 0, halo = 0, glow = 0, shadowPixels = 0;
  const isShadow = (r,g,b,a) => a > 5 && a < 125 && r < 24 && g < 60 && b < 60;
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i], g = rgba[i+1], b = rgba[i+2];
    if (rgba[i+3] > 8 && rgba[i+3] < 128 && r < 100 && g > 130 && b > 100) glow++;
    if (isShadow(r,g,b,rgba[i+3])) shadowPixels++;
    if (rgba[i+3] < 230) continue;
    if (g > 90 && g < 112 && r >= 74 && r < 96) muted++;
    if (g-r > 85) teal++;
    if (g >= 49 && g <= 60 && b >= 48 && r >= 36 && r <= 46) halo++;
  }
  const gray = muted > teal && muted > 200;
  const ring = halo > 700;
  const shadow = !teal && shadowPixels > size*size*.006 ? empty() : null;
  const layers = [[light,'FEFEFE']];
  if (teal > 20 || gray) {
    layers.unshift([shade, gray?'546561':'37B396']);
    layers.unshift([jade, gray?'495854':'338F78']);
  }
  const aura = ring ? empty() : null;
  if (ring) layers.unshift([aura,'2D4744']);
  for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
    const p = (y*size+x)*4, k = (y+4)*w+x+4;
    const a = rgba[p+3]/255;
    if (shadow && isShadow(rgba[p],rgba[p+1],rgba[p+2],rgba[p+3])) {
      shadow[k] = a;
      continue;
    }
    alpha[k] = a;
    if (a < 0.25) continue;
    // Palette-quantized strips have darkened translucent edge pixels.
    // Weight solid neighbors more strongly, and use the separate alpha
    // contour for the outer edge rather than retaining the dark fringe.
    const m = a*a*a;
    weight[k] = m;
    const scale = size===256 ? 1/Math.max(.7,a) : 1;
    const r=rgba[p]*scale, g=rgba[p+1]*scale;
    light[k] = m*clamp((r-56)/185);
    const color = gray ? clamp((g-49)/40)*(1-clamp((r-102)/64)) : clamp((g-r-18)/75);
    jade[k] = m*color;
    shade[k] = m*color*(gray ? clamp((g-88)/13) : clamp((g-143)/36));
    if (aura) aura[k] = m*clamp((g-55)/26);
  }
  smooth(alpha,w);
  // The transformation poses have a translucent glow outside the silhouette.
  // Trace nested opacity bands below the ink. Each band contributes only
  // the remaining opacity required to reach the source coverage.
  let backdrop = '';
  if (shadow) {
    smooth(shadow,w);
    const d = path(shadow,w,size===128 ? .105 : .024,.38);
    if (d) backdrop += '<path fill="#000" fill-opacity="'+(size===128 ? .215 : .048)+'" fill-rule="evenodd" d="'+d+'"/>';
  }
  const glowing = glow > size*size*.07;
  if (glowing) {
    for (let i=0; i<14; i++) {
      const d = path(alpha,w,(i+.5)/40,.55);
      if (d) backdrop += '<path fill="#37B396" fill-opacity="'+(1/(40-i)).toFixed(4)+'" fill-rule="evenodd" d="'+d+'"/>';
    }
  }
  const tolerance = size===128 ? .20 : .32;
  const edge = path(alpha,w,glowing ? .58 : .5,tolerance);
  assert(edge,'Empty cel');
  smooth(weight,w);
  let fills = '<rect width="'+size+'" height="'+size+'" fill="#'+(ring?'283536':'28292D')+'"/>';
  for (const [mask,fill] of layers) {
    const original = mask === light ? mask.slice() : null;
    smooth(mask,w);
    for (let k=0;k<mask.length;k++) mask[k] = weight[k]>.01 ? mask[k]/weight[k] : 0;
    // Protect very thin ink features such as the blink. Only reinforce
    // transitions well inside the opaque drawing, away from alpha edges.
    if (original) for (let k=0;k<mask.length;k++) {
      if (weight[k]>.91) mask[k] = Math.min(mask[k], original[k] * 1.1 - .14);
    }
    const d = path(mask,w,original ? .62 : .5,tolerance);
    if (d) fills += '<path fill="#'+fill+'" d="'+d+'"/>';
  }
  return {edge,fills,backdrop};
}

module.exports={trace};
