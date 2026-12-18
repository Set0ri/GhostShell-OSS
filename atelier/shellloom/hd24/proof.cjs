'use strict'
const assert = require('node:assert/strict')
const sharp = require('sharp')

// Inspect every decoded pose on alternating light and dark backgrounds.
// The end-to-start column is the actual seam for a looping action.
async function proof(bytes, action) {
  const size = 144, stride = size * size * 4, cols = 6
  const stack = await sharp(bytes, {animated:true,limitInputPixels:1440*1440*action.count}).resize(size).ensureAlpha().raw().toBuffer()
  assert.equal(stack.length, stride * action.count)
  const rows = Math.ceil(action.count / cols), width = size * cols, height = size * rows
  const raw = {width, height, channels: 3}
  const board = Buffer.alloc(width * height * 3, 40)
  const deltas = []
  const lights = [[244, 234, 216], [33, 42, 60]]
  for (let f = 0; f < action.count; f++) {
    const row = Math.floor(f / cols), col = f % cols
    const bg = lights[(col + row) % 2]
    let src = f * stride, previous = ((f - 1 + action.count) % action.count) * stride
    let change = 0
    for (let y = 0; y < size; y++) {
      let dst = ((row * size + y) * width + col * size) * 3
      for (let x = 0; x < size; x++, src += 4, previous += 4) {
        const a = stack[src + 3], b = stack[previous + 3]
        change += Math.abs(a - b)
        for (let c = 0; c < 3; c++) {
          const v = stack[src + c] * a
          board[dst++] = (v + bg[c] * (255-a) + 127) / 255
          change += Math.abs(v - stack[previous + c] * b) / 255
        }
      }
    }
    deltas.push(Number((change / stride).toFixed(4)))
  }
  const edges = action.once ? deltas.slice(1) : deltas.slice()
  const median = edges.toSorted((a, b) => a - b)[Math.floor(edges.length / 2)]
  const issues = []
  for (const [index, change] of deltas.entries()) {
    if (!index && action.once) continue
    if (change < .08 || change > Math.max(8, 4 * median)) issues.push({index, change})
  }
  const png = await sharp(board, {raw}).png({compressionLevel: 2}).toBuffer()
  return {png, motion: {median, seam: action.once ? null : deltas[0], issues}}
}

function gallery(records) {
  // This is the local inspection view. The Packager owns the full player.
  const links = records.map(r => '<option>' + r.key + '</option>').join('')
  const counts = Object.fromEntries(records.map(r => [r.key, r.frames + ' drawings · ' + r.ms + ' ms']))
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ShellLoom · Playback inspection</title>
<style>
*{box-sizing:border-box}body{margin:24px auto;padding:0 16px;max-width:940px;background:#192233;color:#fff;font:15px/1.5 system-ui}
header,section{display:flex;align-items:center;gap:12px;flex-wrap:wrap}section{justify-content:space-evenly;margin:18px auto}
select,button{font:inherit;background:#303e51;border:1px solid #8192a5;color:white;border-radius:8px;padding:6px}
figure{margin:0;display:grid;text-align:center;gap:5px}figure img{width:144px;height:144px;border-radius:8px;background:#f4ead8}
figure:nth-child(even) img{background:#212a3c;border:1px solid #38445f;transform:scaleX(-1)}
#poses{display:block;max-width:100%;margin:auto}h1{font-size:20px}
</style>
<h1>ShellLoom · Playback inspection</h1>
<header><select aria-label="Action">${links}</select><button>Replay</button><span></span></header>
<section>
<figure><img alt=""><figcaption>WebP</figcaption></figure>
<figure><img alt=""><figcaption>WebP mirrored</figcaption></figure>
<figure><img alt=""><figcaption>GIF</figcaption></figure>
<figure><img alt=""><figcaption>GIF mirrored</figcaption></figure>
</section>
<img id="poses" alt="All decoded frames, six per row">
<script>
const labels=${JSON.stringify(counts)}
const menu=document.querySelector('select')
function play(){
  const key=menu.value, run=Date.now()
  document.querySelector('span').textContent=labels[key]
  document.querySelectorAll('figure img').forEach((im,i)=>im.src='../pack/'+key+(i<2?'.webp':'.gif')+'?take='+run)
  document.getElementById('poses').src=key+'.png'
}
document.querySelector('button').onclick=menu.onchange=play
if(Object.hasOwn(labels,location.hash.slice(1)))menu.value=location.hash.slice(1)
if(menu.value)play()
</script></html>\n`
}
module.exports = {proof, gallery}
