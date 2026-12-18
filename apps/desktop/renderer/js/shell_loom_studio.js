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
    if (finish === 'stride') {
      if (!['walk','run'].includes(key)) throw Error('The two-step cycle is for walk and run only.');
      return [key+'-keys',key+'-breakdowns'].map(sheet=>({sheet,cols:4,rows:2,count:8,start:0}));
    }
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
  function job(options,subject,refs,notes='',finish={}) {
    const result = plan(options);
    return {
      format:'ghostshell/loom-draft-1', pipeline:'ShellLoom', status:'draft', subject, refs, notes,
      views:{wardrobe:{rows:1,columns:5,view:'front'},structure:['front','back'],styled:['front','three-quarter','right profile','back']},
      ...result, actions:result.actions.map(a=>({...a,sheets:sheets(a.key,a.count,finish[a.key]),
        ...(finish[a.key]?{finish:finish[a.key]}:{})}))
    };
  }
  const structureRefs = Object.freeze(['BM07','D09']);
  const lighting = 'Use a pure white background. Bake highlights, reflected light and shadows into the figures. Leave the ground and background clear.';
  const studyStyle = 'Default to BM07 · The Legend of Hei 2 (80%) for tapered ink contours, simple shapes and clean cel shadows. Use D09 · Pastoral Ruby (20%) for warm reflected light and softly painted shadow edges. Favor softly rounded silhouettes, faces and joints with gentle transitions between curves.';
  const wardrobe = [
    'Draw one wide brainstorm sheet with exactly 5 distinct full-length front views of the same character. Use one row of five equal columns, 01–05 from left to right. Center one complete design in each column with clear margins. Leave the artwork free of text.',
    'Explore distinct outfits, hairstyles and builds. Vary the silhouette, cut, materials and accessories. Keep identity, age, signature colors, stance and camera consistent. Include the whole head and feet with space between figures.',
    studyStyle, lighting, 'Pause for selection of one favorite before the front and back study.'
  ].join(' ');
  const variations = [
    'Draw exactly 5 new variations of one selected design. Use one wide sheet, one row of five equal columns. Center a complete full-length front view in each column with clear gutters. No text or labels.',
    'Keep the defining features, proportions and palette of this one design unless the feedback changes them. Explore five distinct solutions to the feedback. Vary the details intentionally without repeating the original or borrowing traits from other designs.',
    'Keep camera, pose and scale constant. Show the whole head and feet. Stay in the brainstorm stage. No back views, profiles or turnaround.',
    studyStyle,lighting
  ].join(' ');
  const structure = [
    'Draw one detailed neutral two-view turnaround, front and back. Show exactly two full figures side by side with matching construction, seams, fasteners and markings. Set the proportions, outfit construction, accessories and left/right details. Align the head and foot lines.',
    studyStyle, 'Preserve the chosen identity, proportions, outfit and palette.',
    lighting,
    'Show both full silhouettes and pause for design review.'
  ].join(' ');
  const styled = 'Apply the selected technique to the accepted design. Draw four aligned full-length views on one sheet, front, three-quarter, right profile and back. '+lighting+' Keep face, age, proportions, colors, seams and handed details consistent. Save separately for approval before motion.';
  const motion = 'Use the approved turnaround for this exact form. Generate new whole drawings for anticipation, contact, passing poses, follow-through and recovery. Keep clear gutters. No rigs, cutouts, puppeteering, warps or frame padding. Preserve duration and check registration, flicker, both directions and loop seams at desktop size.';
  const walk = [
    'For a two-legged walk, establish eight full poses first. Draw contact, down, passing and up, then repeat with the opposite foot leading. Keep the camera on the same side.',
    'Plant one foot throughout the transfer. Show the other foot crossing in front on one pass and behind on the other. Swing each arm opposite its own leg, low and close through passing. Keep the bounce small, with no flight phase.',
    'Match the approved footwear palette on both feet. Show depth through angle and overlap. Never recolor a foot to mark the lead. Preserve intentional asymmetry.',
    'Compare the two contacts and both passes at desktop size before drawing the transitions. Keep the head size, eye line, lighting and floor steady. Carry the last step into the first.'
  ].join(' ');
  const run = [
    'For a two-legged run, draw a complete stride in profile with a forward lean. Alternate the leading leg and pump the opposite arm. Preserve the approved shoe colors and distinguish front from rear by overlap.',
    'Show contact, compression under the body, drive with the free knee passing forward and the support toe pushing off, then flight with both feet clearly above the baseline. Repeat on the opposite leg. Keep the floor and camera fixed.',
    'Check the two landings, the trailing heel recovery and the flight into the next contact, including the loop seam.'
  ].join(' ');
  // The three existing clip IDs rotate at runtime. Keep their drawing
  // instructions in one place for the desk, the generator and Shell Review.
  const typingLayouts = new Map([
    ['typing', [2, 'Alternate left and right presses. Lift one hand clear as the other key sinks.']],
    ['typing_3', [3, 'Tap left, center, right, center. Alternate hands on the center key.']],
    ['typing_4', [4, 'Press the outer pair together, release, then press the inner pair together and release.']]
  ]);
  function typingBrief(key) {
    const layout = typingLayouts.get(key);
    if (!layout) return '';
    const [count, rhythm] = layout;
    return [
      'Draw exactly '+count+' giant blank keycaps in one row on a fixed base. These are the entire keyboard. No extra keys, letters, numbers, symbols, logos or markings.',
      'Design the shapes, colors and materials around this character’s approved silhouette, palette and signature details. Keep every top plain and large enough for a hand, paw or flipper.',
      'Draw the character and keys together in every pose. '+rhythm,
      'Show approach, contact, compression and release. Only the pressed keys sink under the hands. Let them rebound as the hands lift. Keep all other keys raised.',
      'Lock the base, key order, spacing and camera across all sheets. Return to the opening pose at the loop seam.'
    ].join(' ');
  }
  function typingReview(key) {
    const layout = typingLayouts.get(key);
    return layout ? 'Check all '+layout[0]+' giant, unmarked keys at desktop size. The base stays still. '+layout[1]+' Check every contact and rebound.' : '';
  }
  // Bind directions to a named source sheet and cell. A drawing can move
  // on the exposure chart without changing its acting instructions.
  function poseDirections(p,a){
    const notes=p.poseNotes?.[a.key];
    if(!notes)return [];
    return a.sheets.flatMap(({sheet,count})=>Array.from({length:count},(_,i)=>({
      sheet,cell:i+1,note:notes[sheet+'#'+(i+1)]?.trim()
    })).filter(d=>d.note));
  }
  function summary(p) {
    const label = p.actions.length===1 ? p.actions[0].key : p.actions.length+' actions';
    const source=p.actions.reduce((sum,a)=>sum+(a.sheets?.reduce((n,s)=>n+s.count,0)??a.count),0);
    return label+' · '+source.toLocaleString('en-US')+' drawings · '+p.multiplier+'× base';
  }
  function brief(stage,subject,reference,p) {
    if (!['wardrobe','structure','style','motion'].includes(stage)) throw Error('Unknown drawing stage.');
    const intro = 'GhostShell · '+subject;
    if (stage==='wardrobe') return [intro,p?.variation?variations:wardrobe].join('\n');
    if (stage==='structure') return [intro,structure].join('\n');
    const treatment = reference ? 'Rendering only — '+reference+'. Preserve the subject’s outfit and identity.' : 'Keep the approved rendering.';
    if (stage==='style') return [intro,treatment,styled].join('\n');
    const lines = [intro,treatment,'ShellLoom · '+summary(p),motion,
      'Draw at the highest available resolution. Leave clear gutters so each whole pose can be isolated for a 1440 × 1440 transparent frame.'];
    if (p.actions.some(a=>a.key==='walk')) lines.push(walk);
    if (p.actions.some(a=>a.key==='run')) lines.push(run);
    for (const a of p.actions) {
      const typing = typingBrief(a.key);
      if (typing) lines.push(a.key+' · '+typing);
    }
    if (p.actions.length===1) {
      const a=p.actions[0];
      if(a.notes)lines.push(a.notes);
      for(const d of a.directions||[])lines.push(d.sheet+' · Cell '+d.cell+' — '+d.note);
      lines.push(a.ms+' ms · '+(a.once?'one shot':'loop')+' · anchor '+a.anchor+(a.flip?' · draw right-facing and mirror once for playback':''));
      if(a.finish==='stride')lines.push('Review the eight keys before drawing any breakdowns. Each breakdown follows the key in the matching cell. The last leads back to key one.');
      for (const s of a.sheets||sheets(a.key,a.count,a.finish)) lines.push(s.sheet+'.png · '+s.cols+' columns × '+s.rows+' rows, read left to right.');
    }
    if (p.timingReview.length) lines.push('Review short exposures before desktop export — '+p.timingReview.join(', ')+'. Keep the authored timing.');
    return lines.join('\n');
  }
  return {styles,chapters:catalog.chapters,structureRefs,structure,styled,motion,walk,run,typingBrief,typingReview,plan,sheets,poseDirections,job,summary,brief};
})();
if (typeof module !== 'undefined') module.exports = ShellLoomStudio;
