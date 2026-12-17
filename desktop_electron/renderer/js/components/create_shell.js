/* global ShellLoomPlan, ShellLoomDesk, _labsIcon */
'use strict';

// Keep the dialog outside the Labs tree. Telemetry and category changes can
// refresh the panel while a creator is reviewing a drawing.
class ShellCreator {
  constructor(app) {
    this.app = app;
    this.actions = Object.keys(ShellLoomPlan.actions);
    this.dialog = document.createElement('dialog');
    this.dialog.className = 'loom';
    this.dialog.setAttribute('aria-labelledby', 'loomTitle');
    this.dialog.addEventListener('cancel', event => { if (this.busy) event.preventDefault(); });
    this.dialog.addEventListener('keydown', event => event.stopPropagation());
    document.body.append(this.dialog);
    this.reset();
  }

  reset() {
    this.step = 0;
    this.name = '';
    this.clips = {};
    this.done = false;
    this.reference = '';
    this.design = {};
  }

  open() {
    if (this.done) this.reset();
    this.dialog.showModal();
    this.paint();
  }

  find(selector) { return this.dialog.querySelector(selector); }

  plan(mode) {
    this.dialog.classList.add('loom-wide');
    this.dialog.innerHTML = `<form>
      <div class="loom-top"><button type="button" id="loomBack">← Create shell</button>
        <button type="button" aria-label="Close" id="loomClose">${_labsIcon('close',20)}</button></div>
      <h2 id="loomTitle" tabindex="-1">ShellLoom</h2>
      <div class="loom-desk"></div>
    </form>`;
    const state = this.design[mode] ||= {};
    if (mode==='structure') state.name = this.name || state.name;
    ShellLoomDesk.mount(this.find('.loom-desk'), {app:this.app,name:this.name,mode,state});
    this.find('form').onsubmit = event => event.preventDefault();
    const leave = () => {
      if (mode==='structure' && state.name) this.name = state.name;
      this.paint();
    };
    this.find('#loomBack').onclick = leave;
    this.find('#loomClose').onclick = () => { leave(); this.dialog.close(); };
    this.dialog.scrollTop = 0;
    this.find('#loomTitle').focus({preventScroll:true});
  }

  paint() {
    this.dialog.classList.remove('loom-wide');
    const {step, done} = this;
    const action = this.actions[step - 1];
    const spec = ShellLoomPlan.actions[action];
    const clip = this.clips[action];
    const title = done ? 'On your desktop' : !step ? 'Name your shell' :
      spec ? spec.label : 'Ready to deploy?';
    const next = done ? 'Done' : ['Start with idle', 'Next · Walk', 'Next · Run', 'Review shell', 'Create and deploy'][step];
    const picker = `<input hidden type="file" id="loomFile" accept="image/png${step ? ',image/gif' : ''}">
      <button type="button" id="loomPick">${_labsIcon('plus', 15)} ${step ? clip ? 'Replace artwork' : 'Choose artwork' : this.reference ? 'Change reference' : 'Add reference PNG'}</button>`;

    let content;
    if (!step) {
      content = `<p>Use your own drawings for idle, walk and run.</p>
        <label for="loomName">Shell name</label>
        <input type="text" id="loomName" maxlength="48" autocomplete="off" placeholder="e.g. Clover" required>
        <div class="loom-entry"><button type="button" id="loomBook">Look Book &amp; plan</button>
          <button type="button" id="loomAnimate">New animation</button></div>
        <details ${this.reference ? 'open' : ''}><summary>Character reference · optional</summary>
          <p>${ShellLoomPlan.turnaround}</p>
          ${this.reference ? '<img class="loom-reference" alt="Character reference">' : ''}
          ${picker}
        </details>`;
    } else if (spec) {
      content = `<p>${clip ? spec.check : 'Choose a PNG sheet with ' + spec.columns + ' columns and 2 rows, or a finished animated GIF.'}</p>
        <div class="loom-stage">
          ${clip ? '<img class="loom-motion" alt="Motion preview">' :
            `<div class="loom-grid" aria-hidden="true" style="--columns:${spec.columns}">${spec.holds.map((_,i) => '<span>' + (i+1) + '</span>').join('')}</div>`}
          ${this.reference ? '<img class="loom-reference" alt="Character reference">' : ''}
        </div>
        <div class="loom-tools">${picker}${clip ? `<span>${clip.frames} frames</span>` : ''}</div>
        <details><summary>Drawing guide</summary><p>${ShellLoomPlan.brief(action)}</p></details>`;
    } else {
      content = `<p id="loomSummary"></p>
        <div class="loom-stage loom-lineup">${this.actions.map(key =>
          `<button type="button" data-motion="${key}" ${done ? 'disabled' : ''}><img alt="">${ShellLoomPlan.actions[key].label}</button>`
        ).join('')}</div>
        ${done ? '' : '<p class="loom-note">Select a loop to edit it. Your shell stays on this computer.</p>'}`;
    }

    this.dialog.innerHTML = `<form>
      <div class="loom-top"><span>ShellLoom</span><button type="button" aria-label="Close" id="loomClose">${_labsIcon('close', 20)}</button></div>
      <div class="loom-progress" role="progressbar" aria-label="Create shell" aria-valuenow="${step+1}" aria-valuemin="1" aria-valuemax="5">
        ${Array.from({length:5}, (_,i) => `<span class="${i <= step ? 'filled' : ''}"></span>`).join('')}
      </div>
      <h2 id="loomTitle" tabindex="-1">${title}</h2>
      ${content}
      <p class="loom-status" role="status"></p>
      <footer>
        ${done ? '' : step ? '<button id="loomBack" type="button">Back</button>' :
          '<button type="button" id="loomDemo">Try a sample</button>'}
        <button id="loomNext" type="submit" ${spec && !clip ? 'disabled' : ''}>${next} ${_labsIcon(done ? 'check' : 'arrowRight', 16)}</button>
      </footer>
    </form>`;
    const name = this.find('#loomName');
    if (name) {
      name.value = this.name;
      name.oninput = () => { this.name = name.value; };
      this.find('#loomDemo').onclick = () => this.example();
      this.find('#loomBook').onclick = () => this.plan('structure');
      this.find('#loomAnimate').onclick = () => this.plan('motion');
    }
    if (this.reference && this.find('.loom-reference')) this.find('.loom-reference').src = this.reference;
    if (clip) this.find('.loom-motion').src = clip.src;
    this.dialog.querySelectorAll('[data-motion]').forEach(btn => {
      const key = btn.dataset.motion;
      const img = btn.querySelector('img');
      img.src = this.clips[key].src;
      const size = Math.round(120 * (this.app.shellSizes?.defaultScale ?? .5));
      img.style.width = img.style.height = Math.min(size, 86) + 'px';
      btn.onclick = () => this.go(this.actions.indexOf(key) + 1);
    });
    const summary = this.find('#loomSummary');
    if (summary) summary.textContent = done ? this.name + ' is in your collection under All.' :
      this.name + ((this.app.shellSizes?.defaultScale ?? .5) * 120 > 86 ? ' · scaled to fit' : ' at desktop size');
    const pick = this.find('#loomPick');
    if (pick) {
      const file = this.find('#loomFile');
      pick.onclick = () => file.click();
      file.onchange = () => { if (file.files[0]) this.load(file.files[0], action); };
    }
    this.find('#loomClose').onclick = () => this.dialog.close();
    if (this.find('#loomBack')) this.find('#loomBack').onclick = () => this.go(step - 1);
    this.find('form').onsubmit = event => { event.preventDefault(); this.advance(); };
    this.dialog.scrollTop = 0;
    (name || this.find('#loomTitle')).focus({preventScroll:true});
  }

  async task(message, work) {
    if (this.busy) return;
    this.busy = true;
    this.find('.loom-status').textContent = message;
    const buttons = this.dialog.querySelectorAll('button:enabled,input:enabled');
    buttons.forEach(button => { button.disabled = true; });
    try {
      await work();
      this.paint();
    } catch (error) {
      this.find('.loom-status').textContent = error.message;
      buttons.forEach(button => { button.disabled = false; });
      const file = this.find('#loomFile');
      if (file) file.value = '';
    } finally {
      this.busy = false;
    }
  }

  async preview(action, input) {
    const clip = await window.ghostShellApi.previewShellMotion(action, input);
    if (clip.error) throw Error(clip.error);
    this.clips[action] = clip;
  }

  load(file, action) {
    this.task('Checking artwork…', async () => {
      if (file.size > ShellLoomPlan.limit) throw Error('Choose artwork under 24 MB.');
      if (action) {
        await this.preview(action, new Uint8Array(await file.arrayBuffer()));
      } else {
        if (file.type !== 'image/png') throw Error('Choose a PNG for the reference.');
        const reader = new FileReader();
        const image = new Image();
        image.src = await new Promise((resolve, reject) => {
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        });
        await image.decode();
        this.reference = image.src;
      }
    });
  }

  example() {
    this.task('Loading the GhostShell sample…', async () => {
      const clips = {};
      for (const key of this.actions) {
        const result = await window.ghostShellApi.previewShellMotion(key, 'sample');
        if (result.error) throw Error(result.error);
        clips[key] = result;
      }
      this.clips = clips;
      this.reference = '';
      this.name = 'GhostShell sample';
      this.step = 1;
    });
  }

  go(step) {
    this.step = step;
    this.paint();
  }

  advance() {
    if (this.busy) return;
    if (this.done) return this.dialog.close();
    if (!this.step) {
      this.name = this.name.trim();
      if (!ShellLoomPlan.validName(this.name)) {
        this.find('.loom-status').textContent = 'Start with a letter or number. Use spaces, dots, dashes or underscores.';
        return;
      }
    }
    if (this.step < 4) return this.go(this.step + 1);
    this.task('Adding your shell…', async () => {
      const tokens = Object.fromEntries(this.actions.map(key => [key, this.clips[key].token]));
      const response = await window.ghostShellApi.createShell(this.name, tokens);
      if (!response.deployed) {
        this.step = 0;
        this.paint();
        throw Error(response.error || 'Could not create this shell.');
      }
      this.done = true;
    });
  }
}
