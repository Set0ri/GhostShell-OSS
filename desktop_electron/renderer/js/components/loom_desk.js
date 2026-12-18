/* global ShellLookBook, ShellLoomStudio, ShellRoster */
// Pure planning UI. Nothing in this module grants approval, deploys a pack or
// writes to a shell. Both the standalone OSS page and Labs mount this component.
const ShellLoomDesk = (() => {
  'use strict';
  const studio = ShellLoomStudio;
  function mount(host, {app, name, mode='wardrobe', state={}}={}) {
    const current = app?.getCurrentShell?.();
    const roster = typeof ShellRoster === 'undefined' ? null : ShellRoster;
    const installed = new Map((app?.companions?.length ? app.companions : window.ALL_COMPANIONS || [])
      .filter(s => !roster?.isArchived(s.id) && (!window.isCompanionAssetAvailable || window.isCompanionAssetAvailable(s)))
      .map(s => [s.id,s]));
    if (current) installed.set(current.id,current);
    const standalone = !app;
    host.innerHTML = `
      <div class="loom-options">
        <label>Drawing stage<select data-field="stage">
          <option value="wardrobe">1 · Wardrobe · 10 looks</option>
          <option value="structure">2 · Two-view study</option>
          <option value="style">3 · Four-view turnaround</option>
          <option value="motion">4 · New animation</option>
        </select></label>
        <label data-existing>Existing shell<select data-field="shell"></select></label>
        <label data-project>Shell name<input type="text" data-field="name" maxlength="60" placeholder="Character name"></label>
      </div>
      <button type="button" class="loom-browse" data-browse aria-haspopup="dialog">Browse Look Book</button>
      <div data-treatment>
        <div class="loom-options">
          <label>Technique<select data-field="technique"></select></label>
          <label>Find a reference<input type="search" placeholder="Name, style or code" data-field="search"></label>
        </div>
        <label>Four-view rendering reference<select data-field="ref"></select></label>
        <div class="loom-swatch"><img alt="" hidden><p data-cue></p></div>
      </div>
      <div class="loom-options">
        <label>Profile<select data-field="profile"><option value="general">General</option><option value="male">Male</option><option value="adult_stage">Adult stage</option></select></label>
        <label>Action<select data-field="action"></select></label>
        <label>Drawings<select data-field="multiplier"><option value="1">Default · 1×</option><option value="2">2×</option><option value="3">3×</option><option value="4">4×</option><option value="5">5×</option></select></label>
      </div>
      <p class="loom-cost" aria-live="polite"></p>
      <label>Direction<input data-field="notes" type="text" maxlength="700" placeholder="Outfit details or beats of the motion"></label>
      <label>Drawing brief<textarea data-brief readonly rows="6"></textarea></label>
      <div class="loom-export"><button type="button" data-copy>Copy brief</button><button type="button" data-export>Save HD plan</button></div>
      <p role="status" data-message></p>
    `;
    const find = selector => host.querySelector(selector);
    const controls = Object.fromEntries(Array.from(host.querySelectorAll('[data-field]'),e=>[e.dataset.field,e]));
    const {stage,shell,technique,search,ref,profile,action,multiplier,notes} = controls;
    const brief = find('[data-brief]'), save = find('[data-export]'), copy = find('[data-copy]');
    const message = find('[data-message]'), preview = find('img');
    const entries = [...installed.values()].sort((a,b)=>a.name.localeCompare(b.name));
    for (const s of entries) shell.add(new Option(s.name,s.id));
    for (const {name} of studio.chapters) technique.add(new Option(name,name));
    technique.insertBefore(new Option('All techniques',''),technique.firstChild);
    if (installed.size) technique.add(new Option('Installed only','installed'));
    stage.value = state.stage || mode;
    controls.name.value = state.name || name || '';
    shell.value = installed.has(state.shell) ? state.shell : current?.id || entries[0]?.id || '';
    technique.value = state.technique || '';
    search.value = state.search || '';
    multiplier.value = state.multiplier || '1';
    notes.value = state.notes || '';
    const normalize = str => str.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    function populateRefs() {
      const words = normalize(search.value).split(' ');
      const list = studio.styles.filter(r => (!technique.value || (technique.value==='installed'
        ? installed.has(r.pack) : r.group===technique.value)) &&
        words.every(q => normalize([r.id,r.name,r.label,r.group,r.tags].join(' ')).includes(q)));
      const keep = ref.value || state.ref || 'R05';
      ref.replaceChildren(...list.map(r=>new Option(r.id+' · '+r.name+' · '+r.label,r.id)));
      if (list.some(r=>r.id===keep)) ref.value = keep;
      if (!list.length) ref.add(new Option('No matching styles',''));
    }
    function populateActions() {
      const motions = studio.plan({profile:profile.value}).actions;
      const keep = action.value || state.action;
      action.replaceChildren(new Option('All '+motions.length,''),
        ...motions.map(a=>new Option(a.key.replaceAll('_',' '),a.key)));
      if (motions.some(a=>a.key===keep)) action.value = keep;
      if (stage.value==='motion' && !action.value) action.value = 'idle';
    }
    function useProfile() {
      const entry = roster?.firstRelease.find(r=>r.id===shell.value);
      const key = entry?.profile?.replace(/_hd$/,'');
      profile.value = stage.value==='motion' && ['male','adult_stage'].includes(key) ? key : 'general';
      populateActions();
    }
    function update() {
      const motion = stage.value==='motion';
      const wardrobe = stage.value==='wardrobe';
      const existing = motion && installed.has(shell.value);
      find('[data-existing]').hidden = !existing;
      find('[data-project]').hidden = existing;
      find('[data-browse]').hidden=motion;
      find('[data-treatment]').hidden = stage.value!=='style';
      profile.closest('.loom-options').hidden=wardrobe;
      const selected = studio.styles.find(r=>r.id===ref.value);
      const source = installed.get(selected?.pack);
      const sprite = source && window.getStaticRestSpriteInfo?.(source)?.url;
      const previewURL = stage.value==='style' && selected && 'studio/media/'+encodeURIComponent(selected.id)+'.webp';
      preview.hidden = !previewURL;
      if (previewURL) {
        preview.alt = selected.name+' · '+selected.label;
        preview.onerror = ()=>{
          if(sprite && preview.getAttribute('src')!==sprite)preview.src=sprite;
          else preview.hidden=true;
        };
        if (preview.getAttribute('src')!==previewURL) preview.src = previewURL;
      } else preview.removeAttribute('src');
      find('[data-cue]').textContent = selected ? selected.cue : 'Try a different code or clear the search.';
      const options = {profile:profile.value, multiplier:Number(multiplier.value), action:action.value};
      const plan = studio.plan(options);
      const first = plan.actions[0];
      const pages=studio.sheets(first.key,first.count).length;
      const budget = action.value ? first.ms+' ms · '+pages+(pages===1?' sheet':' sheets')
        : 'Idle '+first.count+' · Walk '+plan.actions[1].count;
      find('.loom-cost').textContent = wardrobe?'One sheet · 2 rows × 5 front views · BM07 80% + D09 20%':studio.summary(plan)+'  /  '+budget+
        (plan.timingReview.length?' · Check delays below 20 ms for '+plan.timingReview.join(', '):'');
      const subject = existing ? installed.get(shell.value).name+' ('+shell.value+')' : controls.name.value.trim();
      const study = ['wardrobe','structure'].includes(stage.value);
      const refs = study ? [...studio.structureRefs] : motion || !selected ? [] : [selected.id];
      const treatment = !motion && selected ? selected.id+' · '+selected.label+' · '+selected.cue : '';
      brief.value = studio.brief(stage.value,subject || 'Your character',treatment,plan) +
        (notes.value.trim()?'\n'+notes.value.trim():'');
      save.disabled = copy.disabled = !subject || (stage.value==='style' && !selected);
      message.textContent = !subject?'Name the character to save a draft.':wardrobe
        ? 'Choose the outfit, hair and build in Shell Atelier before the two-view study.':motion
        ? 'Use the exact approved form. A draft cannot install or replace a clip.'
        : 'Review each design before drawing its actions. The starter importer uses its own three grids.';
      for (const [key,field] of Object.entries(controls)) state[key] = field.value;
      save.onclick = () => {
        const draft = studio.job(options,subject,refs,notes.value.trim());
        draft.stage = stage.value;
        draft.brief = brief.value;
        if (existing) draft.shellId = shell.value;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)+'\n'],{type:'application/json'}));
        a.download = wardrobe?'ShellLoom-wardrobe.json':'ShellLoom-'+(action.value||'all')+'-'+multiplier.value+'x.json';
        host.append(a);
        a.click();
        a.remove();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      };
    }
    populateRefs();
    useProfile();
    if (state.profile) { profile.value = state.profile; populateActions(); }
    host.oninput = event => {
      const field=event.target;
      if (field===technique || field===search) populateRefs();
      if (field===stage || field===shell) useProfile();
      if (field===profile) populateActions();
      update();
    };
    const bookState={};
    find('[data-browse]').onclick = () => {
      const dialog=document.createElement('dialog');
      dialog.className='lb-planner';
      dialog.setAttribute('aria-label','Look Book');
      dialog.onclose=()=>dialog.remove();
      document.body.append(dialog);
      ShellLookBook.mount(dialog,{
        selected:ref.value,subject:controls.name.value.trim(),state:bookState,
        onClose:()=>dialog.close(),
        onPick(id){
          stage.value='style';
          technique.value=search.value='';
          populateRefs();
          ref.value=id;
          update();
          dialog.close();
        }
      });
      dialog.showModal();
    };
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(brief.value); message.textContent='Copied drawing brief.'; }
      catch { brief.focus(); brief.select(); message.textContent='Copy the selected brief.'; }
    };
    if (standalone) controls.name.placeholder='Character or existing shell';
    update();
  }
  return {mount};
})();
const loomStandalone = document.getElementById('loomStandalone');
if (loomStandalone) ShellLoomDesk.mount(loomStandalone);
