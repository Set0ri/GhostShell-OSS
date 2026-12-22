#!/usr/bin/env node
'use strict';

// Optional motion studies beside an exported kit. Nothing here writes to HD/Sources.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {parseArgs} = require('node:util');
const {execFileSync} = require('node:child_process');
const sharp = require('sharp');
const {verify} = require('./verify-source.cjs');
const {makeJobs} = require('../../apps/desktop/atelier_jobs');
const loom = require('../../apps/desktop/renderer/js/shell_loom_studio');
const gates = require('../../apps/desktop/renderer/studio/production');
const {track} = require('../../atelier/shellloom/hd24/frames.cjs');

const views = ['front', 'three-quarter', 'right', 'back'];
const sha = data => createHash('sha256').update(data).digest('hex');
const check = (ok, message) => { if (!ok) throw Error(message); };
const save = (dir, file, bytes) => fs.writeFileSync(path.join(dir, file), bytes, {flag:'wx'});
const json = value => JSON.stringify(value, null, 2) + '\n';
function read(dir, file, limit = 32 * 1024 * 1024) {
  const name = path.join(dir, file);
  const stat = fs.lstatSync(name);
  check(stat.isFile() && stat.size > 0 && stat.size <= limit, 'Invalid file ' + file);
  return fs.readFileSync(name);
}

function timeline(action) {
  const {ms, once} = action;
  check(Number.isInteger(ms) && ms >= 2000 && ms <= 7000,
    'Use the regular ShellLoom workflow outside 2–7 seconds. Preserve action timing.');
  const fps = 24;
  const frames = Math.round(ms * fps / 1000);
  check(Math.round(frames * 1000 / fps) === ms, 'Action does not fit the 24 fps preview clock.');
  // Put the recovery on the last visible frame for a one-shot. Close a loop
  // just after the last frame so frame zero is never exposed twice.
  const keys = Array.from({length:8}, (_, i) => {
    const frame = Math.round(i * (once ? frames - 1 : frames) / (once ? 7 : 8));
    return {file:'key-0' + (i+1) + '.png', frame, ms:Math.round(frame * 1000 / fps)};
  });
  return {ms, fps, frames, loop:!once, keys};
}

async function inputs(kit, action, view, crop) {
  const plan = JSON.parse(read(kit, 'plan.json'));
  check(plan.format === 'ghostshell/atelier-hd24-1' && plan.pipeline === 'ShellLoom' &&
    plan.fps === 24 && Array.isArray(plan.actions), 'Export a ShellLoom HD24 drawing kit.');
  const matches = plan.actions.filter(a => a.key === action);
  check(action && matches.length === 1, 'Select one action in this kit.');
  const [a] = matches;
  const clock = timeline(a);
  const base = loom.plan({profile:plan.profile, action}).actions[0];
  check(['ms','once','anchor','flip','base'].every(field => a[field] === base[field]) &&
    [1,2,3,4,5].some(n => gates.hdAction({...base,count:base.base*n}).count === a.count),
    'Timing or drawing budget differs from ShellLoom. Export a fresh kit.');
  const sheet = read(kit, 'Sources/approved.png');
  check(sha(sheet) === plan.approved, 'The turnaround does not match approval.');
  const {width,height,format,pages} = await sharp(sheet).metadata();
  check(format === 'png' && (!pages || pages === 1), 'Use the approved single PNG sheet.');
  const index = views.indexOf(view);
  check(index >= 0, 'Choose --view front, three-quarter, right or back.');
  const edge = i => Math.round(i * width / 4);
  const rect = crop ?? [edge(index), 0, edge(index+1)-edge(index), height];
  const [x,y,w,h] = rect;
  check(rect.length === 4 && rect.every(Number.isInteger) && x >= 0 && y >= 0 &&
    w > 0 && h > 0 && x+w <= width && y+h <= height, 'Invalid whole-view crop.');
  const subject = await sharp(sheet).extract({left:x,top:y,width:w,height:h}).png().toBuffer();
  const prompt = [
    'Draw eight distinct complete poses for ' + plan.name + ' performing ' + action.replaceAll('_',' ') + '.',
    'Image 1 is the whole ' + view + ' subject. Image 2 is the approved turnaround for continuity.',
    'Return one transparent PNG, 4 columns by 2 rows of equal square cells. Read across each row.',
    'Keep all figures inside their cells with clear margins. No labels, lines, scenery or camera changes.',
    loom.motion, 'Lock the ' + a.anchor + ' anchor, silhouette details, handedness, lighting and palette.',
    a.flip ? 'Face right for the entire cycle.' : 'Match the selected view.',
    'Key times in ms: ' + clock.keys.map(k => k.ms).join(', ') + '. Total ' + a.ms + ' ms.',
    a.once ? 'Open, anticipate, commit, reach the accent, follow through and settle on the final key.'
           : 'Build a continuous loop. Key eight leads into key one without repeating it.',
    action === 'idle' && 'Keep both feet planted. Use subtle breathing, a blink and settling fabric.',
    a.notes, ...(a.directions || []).map(d => d.sheet + ' cell ' + d.cell + ' — ' + d.note)
  ].filter(Boolean).join('\n');
  const request = {stage:'motion', files:['view.png','turnaround.png'], output:'keys.png', prompt,
    action, notes:a.notes || '', view, crop:rect, approved:plan.approved, viewSHA256:sha(subject), profile:plan.profile,
    planActionSHA256:sha(json(a)), exposuresMs:track(a), clock};
  return {request, subject, sheet};
}

async function keys(kit, action, {view, crop, provider = 'manual', model = ''}) {
  const {request, subject, sheet} = await inputs(kit, action, view, crop);
  const dir = fs.mkdtempSync(path.join(kit,'motion-study-'));
  save(dir, 'view.png', subject);
  save(dir, 'turnaround.png', sheet);
  save(dir, 'request.json', json({...request, provider, model}));
  if (provider !== 'manual') {
    const jobs = makeJobs({root:path.join(dir, 'jobs')});
    const refs = [subject,sheet].map(data => ({role:'subject',type:'image/png',data}));
    const {image} = await jobs.handle({op:'generate',stage:'motion',provider,model,refs,prompt:request.prompt});
    save(dir, 'keys.png', image);
  }
  return dir;
}

async function review(dir) {
  const record = read(dir, 'request.json');
  const {action,view,crop,provider,model} = JSON.parse(record);
  const {request,subject,sheet} = await inputs(path.dirname(dir), action, view, crop);
  check(json({...request,provider,model}) === record.toString() &&
    subject.equals(read(dir,'view.png')) && sheet.equals(read(dir,'turnaround.png')),
    'Study inputs changed. Start a new study for the current kit.');
  const page = read(dir, 'keys.png');
  const {format,width,height,hasAlpha,pages} = await sharp(page).metadata();
  check(format === 'png' && (!pages || pages === 1) && hasAlpha && width === height*2 && width%4 === 0,
    'Use one transparent 4 × 2 PNG with square cells.');
  const size = width/4;
  const cells = [];
  const seen = new Set();
  for (let i=0; i<8; i++) {
    const cell = sharp(page).extract({left:i%4*size,top:Math.floor(i/4)*size,width:size,height:size});
    const alpha = await cell.clone().extractChannel('alpha').raw().toBuffer();
    check(alpha.some(v => v >= 128) && !alpha.some((v,j) =>
      v >= 16 && (j < size || j >= size*(size-1) || j%size === 0 || j%size === size-1)),
      'Empty or clipped key ' + (i+1) + '. Redraw the whole pose with a clear margin.');
    const png = await cell.png().toBuffer();
    check(!seen.has(sha(png)), 'Repeated drawing at key ' + (i+1) + '.');
    seen.add(sha(png));
    cells.push(png);
  }
  const approval = {requestSHA256:sha(record), pageSHA256:sha(page)};
  return {request,subject,sheet,cells,approval,reviewSHA256:sha(json(approval))};
}

async function video(dir, approve, run = false) {
  const {request,subject,sheet,cells,approval,reviewSHA256} = await review(dir);
  check(approve === reviewSHA256, 'Review this exact key sheet and pass its review SHA-256 with --approve.');
  const exe = process.env.GHOSTSHELL_ATELIER_VIDEO_HARNESS;
  if (run) {
    check(exe && path.isAbsolute(exe), 'Set GHOSTSHELL_ATELIER_VIDEO_HARNESS to a trusted absolute executable.');
    fs.accessSync(exe,fs.constants.X_OK);
    execFileSync(process.env.PYTHON || 'python3',['-c','import cv2'],{timeout:15000});
  }
  const out = fs.mkdtempSync(path.join(dir,'video-'));
  const {clock,action,profile,view,approved,viewSHA256,exposuresMs} = request;
  const keys = clock.keys.map((key,i) => {
    save(out, key.file, cells[i]);
    return {...key, sha256:sha(cells[i])};
  });
  save(out, 'view.png', subject);
  save(out, 'turnaround.png', sheet);
  const packet = {format:'ghostshell/keyframe-video-1',status:'draft', action, profile, view,
    approval:{...approval,reviewSHA256,at:new Date().toISOString()},
    references:[{file:'view.png',sha256:viewSHA256},{file:'turnaround.png',sha256:approved}],
    exposuresMs, ...clock, keys, ...(clock.loop ? {loopTarget:{file:keys[0].file,ms:clock.ms}} : {}),
    prompt:[
      'Animate ' + action.replaceAll('_',' ') + ' from the ordered key images at their specified times.',
      request.notes,
      'Use both reference images for identity only. Keep the framing, palette, light and contact points fixed.',
      'Generate new whole drawings between keys. No rigs, camera moves, crossfades, warped stills or text.',
      'Use a plain uniform background, a fixed square camera and no audio.',
      clock.loop ? 'Return to key one at the loop boundary. Do not append it.' : 'Settle on the last key.'
    ].filter(Boolean).join('\n'), output:'preview.mp4'};
  save(out, 'video-request.json', json(packet));
  // Keep an independent copy of the expected packet digest with the reviewed keys.
  save(dir, path.basename(out) + '.sha256', sha(json(packet)));
  if (run) {
    try {
      execFileSync(exe, ['video-request.json'], {cwd:out,timeout:16*60*1000,stdio:'inherit'});
      checkPreview(out);
    } catch (error) {
      throw Error('Study retained in ' + out + '\n' + error.message);
    }
  }
  return out;
}

function checkPreview(dir) {
  const record = read(dir,'video-request.json');
  const expected = read(path.dirname(dir),path.basename(dir)+'.sha256');
  check(sha(record) === expected.toString(), 'Video request changed after approval.');
  const packet = JSON.parse(record);
  check(packet.format === 'ghostshell/keyframe-video-1' && packet.status === 'draft', 'Expected a video draft.');
  for (const ref of [...packet.references,...packet.keys]) {
    check(/^(view|turnaround|key-0[1-8])\.png$/.test(ref.file) &&
      sha(read(dir,ref.file)) === ref.sha256, 'Reference changed. Rebuild the packet.');
  }
  const digest = sha(read(dir,'preview.mp4',256*1024*1024));
  const inspected = execFileSync(process.env.PYTHON || 'python3',
    [path.join(__dirname,'check-motion-video.py'),path.join(dir,'preview.mp4')],{timeout:60000});
  const {frames,fps,width,height} = JSON.parse(inspected);
  check(width === height && frames === packet.frames && Math.abs(fps - packet.fps) < 0.01,
    'Preview must be square and match the requested frame count and frame rate.');
  const report = {status:'needs-playback-review',frames,fps,width,height,
    sha256:digest, requestSHA256:sha(record)};
  const proof = 'preview-check.json';
  if (fs.existsSync(path.join(dir,proof))) {
    check(read(dir,proof).toString() === json(report), 'Preview was replaced. Keep each take in a new video folder.');
  } else save(dir, proof, json(report));
  return report;
}

async function main(args) {
  const {positionals:[op,folder,action,...extra],values} = parseArgs({args,allowPositionals:true,options:{
    view:{type:'string'},crop:{type:'string'},provider:{type:'string'},model:{type:'string'},
    approve:{type:'string'},run:{type:'boolean'}
  }});
  check(folder && !extra.length && (op === 'keys' ? !!action : !action),
    'Usage: keys KIT ACTION --view VIEW | review STUDY | video STUDY --approve SHA [--run] | check VIDEO_DIR');
  const options = {keys:['view','crop','provider','model'],review:[],video:['approve','run'],check:[]};
  check(Object.hasOwn(options,op) && Object.keys(values).every(k => options[op].includes(k)),
    'Unexpected command or option. Use --run only with video.');
  verify();
  const dir = fs.realpathSync(folder);
  if (op === 'keys') return keys(dir,action,{...values,crop:values.crop?.split(',').map(Number)});
  if (op === 'review') {
    const r = await review(dir);
    return {action:r.request.action,view:r.request.view,keys:path.join(dir,'keys.png'),
      ...r.approval,reviewSHA256:r.reviewSHA256};
  }
  if (op === 'video') return video(dir,values.approve,values.run);
  if (op === 'check') return checkPreview(dir);
  throw Error('Unknown operation.');
}
if (require.main === module) main(process.argv.slice(2)).then(console.log).catch(err => {
  console.error(err.message);
  process.exitCode = 1;
});
module.exports = {timeline,keys,review,video,checkPreview};
