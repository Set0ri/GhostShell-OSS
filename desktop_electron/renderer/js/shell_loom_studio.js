// Shared by Labs, the offline Atelier and the local HD drawing desk.
const ShellLoomStudio = (() => {
  'use strict';
  const catalog = typeof ShellLoomCatalog !== 'undefined' ? ShellLoomCatalog : require('./shell_loom_catalog');
  const styles = catalog.styles.map(([id,name,label,group,pack,cue,tags]) => ({
    id,name,label,group,pack,tags,cue:cue || catalog.chapters.find(c => c.name === group).tip
  }));
  const profiles = {general:0, adult_stage:6, male:7};
  function density(value) {
    if (!Number.isInteger(value) || value < 1 || value > 5) throw Error('Choose a drawing multiplier from 1 to 5.');
    return value;
  }
  function anchor(n) {
    if ([4,5,7,8,10,31,32,41,42,43,44,73,114].includes(n)) return 'center';
    if ([12,25,26,27].includes(n)) return 'wall';
    if ([13,14,30].includes(n)) return 'ceiling';
    if ([11,17,29,64,65,70,74,75,76,77].includes(n)) return 'ground';
    return 'feet';
  }
  // Lay out whole, newly drawn cels. Page boundaries never create extra exposures.
  function sheets(key,count,finish) {
    if (finish === 'keyed' || finish === 'poised') {
      if (key !== 'idle') throw Error('Key poses require a standing idle.');
      if (finish === 'poised') return [{sheet:'idle-poise',cols:6,rows:4,count:24,start:0}];
      return [{sheet:'idle-keys',cols:4,rows:2,count:8,start:0}];
    }
    const pages = [];
    const steady = finish === 'steady';
    if (steady && key !== 'idle') throw Error('Steady finish requires a standing idle.');
    while (count) {
      const size = Math.min(count,steady ? 8 : 24);
      const cols = (steady ? [4,3,2,1] : [6,5,4,3,2,1]).find(n => size % n === 0);
      const prefix = steady ? 'idle-detail-' : key+'-';
      pages.push({sheet:prefix+String(pages.length+1).padStart(2,'0'),cols,rows:size/cols,count:size,start:0});
      count -= size;
    }
    return pages;
  }
  function plan({profile='general', multiplier=1, overrides={}, action=''}={}) {
    if (!Object.hasOwn(profiles,profile)) throw Error('Unknown action profile.');
    density(multiplier);
    const actions = catalog.actions.map((row,i) => {
      const [,base,ms,cat,once,flip] = row;
      const key = row[profiles[profile]] || row[0];
      const factor = Object.hasOwn(overrides,key) ? density(overrides[key]) : multiplier;
      return {n:i+1,key,base,ms,count:base*factor,cat,once:!!once,flip:!!flip,anchor:anchor(i+1)};
    }).filter(a => !action || a.key === action);
    if (!actions.length || Object.keys(overrides).some(k=>!actions.some(a=>a.key===k))) throw Error('Unknown action in the drawing plan.');
    const total = actions.reduce((n,a)=>n+a.count,0);
    const timingReview = actions.filter(a=>a.ms < 20*a.count).map(a=>a.key);
    return {profile,multiplier,total,timingReview,actions};
  }
  function job(options,subject,refs,notes='') {
    const result = plan(options);
    return {
      format:'ghostshell/loom-draft-1', pipeline:'ShellLoom', status:'draft', subject, refs, notes,
      views:{wardrobe:{rows:2,columns:5,view:'front'},structure:['front','back'],styled:['front','three-quarter','right profile','back']},
      ...result, actions:result.actions.map(a=>({...a,sheets:sheets(a.key,a.count)}))
    };
  }
  const structureRefs = Object.freeze(['BM07','D09']);
  const lighting = 'Use a pure white background. Bake highlights, reflected light and shadows into the figures. Leave the ground and background clear.';
  const studyStyle = 'Default to BM07 · The Legend of Hei 2 (80%) for tapered ink contours, simple shapes and clean cel shadows. Use D09 · Pastoral Ruby (20%) for warm reflected light and softly painted shadow edges. Favor softly rounded silhouettes, faces and joints with gentle transitions between curves.';
  const wardrobe = [
    'Draw one wardrobe sheet with exactly 10 full-length front views of the same character. Arrange two rows of five. Read 01–05 across the top and 06–10 below. Leave the artwork free of text.',
    'Explore distinct outfits, hairstyles and builds. Vary the silhouette, cut, materials and accessories. Keep identity, age, signature colors, stance and camera consistent. Include the whole head and feet with space between figures.',
    studyStyle, lighting, 'Pause for selection of outfit, hair and build before the front and back study.'
  ].join(' ');
  const structure = [
    'Draw one neutral two-view turnaround, front and back. Set the proportions, outfit construction, accessories and left/right details. Align the head and foot lines.',
    studyStyle, 'Preserve the chosen identity, proportions, outfit and palette.',
    lighting,
    'Show both full silhouettes and pause for design review.'
  ].join(' ');
  const styled = 'Apply the selected technique to the accepted design. Draw four aligned full-length views on one sheet, front, three-quarter, right profile and back. '+lighting+' Keep face, age, proportions, colors, seams and handed details consistent. Save separately for approval before motion.';
  const motion = 'Use the approved turnaround for this exact form. Generate new whole drawings for anticipation, contact, passing poses, follow-through and recovery. Keep clear gutters. No rigs, cutouts, puppeteering, warps or frame padding. Preserve duration and check registration, flicker, both directions and loop seams at desktop size.';
  function summary(p) {
    const label = p.actions.length===1 ? p.actions[0].key : p.actions.length+' actions';
    return label+' · '+p.total.toLocaleString('en-US')+' drawings · '+p.multiplier+'× base';
  }
  function brief(stage,subject,reference,p) {
    if (!['wardrobe','structure','style','motion'].includes(stage)) throw Error('Unknown drawing stage.');
    const intro = 'GhostShell · '+subject;
    if (stage==='wardrobe') return [intro,wardrobe].join('\n');
    if (stage==='structure') return [intro,structure].join('\n');
    const treatment = reference ? 'Rendering only — '+reference+'. Preserve the subject’s outfit and identity.' : 'Keep the approved rendering.';
    if (stage==='style') return [intro,treatment,styled].join('\n');
    const lines = [intro,treatment,'ShellLoom · '+summary(p),motion];
    if (p.actions.length===1) {
      const a=p.actions[0];
      lines.push(a.ms+' ms · '+(a.once?'one shot':'loop')+' · anchor '+a.anchor+(a.flip?' · draw right-facing and mirror once for playback':''));
      for (const s of sheets(a.key,a.count)) lines.push(s.sheet+'.png · '+s.cols+' columns × '+s.rows+' rows, read left to right.');
    }
    if (p.timingReview.length) lines.push('Review short exposures before desktop export — '+p.timingReview.join(', ')+'. Keep the authored timing.');
    return lines.join('\n');
  }
  return {styles,chapters:catalog.chapters,structureRefs,structure,styled,motion,plan,sheets,job,summary,brief};
})();
if (typeof module !== 'undefined') module.exports = ShellLoomStudio;
