import { icon } from '../icons.js';
import { callRpc, escapeHtml as esc, showToast } from '../rpc_client.js';

const labels = { gemini: 'Gemini', claude: 'Claude', openrouter: 'OpenRouter', chatgpt: 'ChatGPT' };
function selectedModel(p) {
  return p.selected_model || (p.has_key && p.default_model) || p.models?.[0]?.id || '';
}
const money = (value, places = 2) => '$' + Number(value || 0).toFixed(places);
const requests = new WeakMap();
let lastReply = null;

function modelOptions(provider) {
  const models = [...(provider.models || [])];
  const selected = selectedModel(provider);
  if (selected && !models.some(m => m.id === selected)) models.unshift({ id: selected });
  if (!models.length) return '<option value="">Save a key to load models</option>';
  return models.map(m => {
    const rates = Number.isFinite(m.input_price_per_m)
      ? ` · ${money(m.input_price_per_m)} in / ${money(m.output_price_per_m)} out per 1M` : '';
    return `<option value="${esc(m.id)}" ${m.id === selected ? 'selected' : ''}>${esc(m.name || m.display_name || m.id)}${rates}</option>`;
  }).join('');
}

// Inline marks keep the provider picker available before any service connects.
const radial = (n, path) => Array.from({length:n}, (_, i) =>
  `<path transform="rotate(${i * 360 / n} 12 12)" d="${path}"/>`).join('');
const providerMarks = {
  gemini: '<defs><linearGradient id="ai-spark" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#13b2e5"/><stop offset=".45" stop-color="#4285f4"/><stop offset=".73" stop-color="#9166ef"/><stop offset="1" stop-color="#f37287"/></linearGradient></defs><path fill="url(#ai-spark)" d="M12 0C13.5 7.4 16.6 10.5 24 12 16.6 13.5 13.5 16.6 12 24 10.5 16.6 7.4 13.5 0 12 7.4 10.5 10.5 7.4 12 0"/>',
  claude: `<g fill="#e07149" transform="rotate(7 12 12)">${radial(14, 'M11.12 1Q12 0 13 1L12.74 12.6H11Z')}</g>`,
  openrouter: '<path d="M1 10.6h3.5c4 0 5.6-6.1 10.7-6.1h1.6V1.2L24 6l-7.2 4.8V7.5h-1.6c-2.4 0-4.3 2.7-6.1 4.5 1.8 1.8 3.7 4.5 6.1 4.5h1.6v-3.3L24 18l-7.2 4.8v-3.3h-1.6c-5.1 0-6.7-6.1-10.7-6.1H1Z"/>',
  chatgpt: `<g fill="none" stroke="currentColor" stroke-width="1.72" stroke-linejoin="round" stroke-linecap="round">${radial(6, 'M12 15.98 5.1 12V6.9A5.8 5.8 0 0 1 14.95 2.75')}</g>`,
};

function providerMark(id) {
  if (!Object.hasOwn(providerMarks, id)) return '';
  return `<svg data-shell-icon="${id}" width="25" height="25" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${providerMarks[id]}</svg>`;
}

function providerButton(p, current, active) {
  const status = p.has_key ? (p === active ? 'Chat default' : 'Configured') : 'Set up';
  return `<button type="button" class="ai-provider" data-provider="${esc(p.provider)}"
      aria-pressed="${p === current}" aria-controls="provider-fields">
    <span class="provider-mark">${providerMark(p.provider)}</span>
    <span class="provider-check">${icon('check', 12)}</span>
    <span class="provider-name">${esc(labels[p.provider] || p.provider)}</span>
    <small class="${p.has_key ? 'is-linked' : ''}">${status}</small>
  </button>`;
}

function providerFields(current, active) {
  const name = labels[current.provider] || current.provider;
  const connected = current.has_key;
  const live = connected && current === active;
  return `    <div class="ai-heading">
      <label for="model-key">${esc(name)} API key</label>
      ${connected ? '<button class="btn btn-subtle" id="remove-key">Remove key</button>' : ''}
    </div>
    <form class="ai-row" id="key-form" autocomplete="off">
      <input class="glass-input provider-key-input" id="model-key" type="password" required autocomplete="off" spellcheck="false"
        placeholder="${connected ? 'Replace saved key '+esc(current.masked_key || '') : 'Paste your API key'}" />
      <button class="btn btn-primary btn-save-key" type="submit">Save key</button>
    </form>
    <div class="ai-heading"><label for="model-list">Model</label>
      <button class="btn btn-subtle btn-refresh-models" id="refresh-models">${icon('refresh',14)} Refresh</button>
    </div>
    <div class="ai-row">
      <select class="glass-select provider-model-select" id="model-list">${modelOptions(current)}</select>
      ${connected && !live ? '<button class="btn btn-primary" id="use-model">Use for chat</button>' : ''}
    </div>
    <p class="ai-note">${live ? 'Applies to new requests unless a companion has its own model.' : connected ? 'Choose a model and select Use for chat to switch providers.' : 'Keep using the local model for free, or add a key to connect this provider.'}</p>`;
}

function spending(b) {
  const cap = Number(b.hard_cap_usd ?? 5);
  const used = Math.min(100, Math.max(0, Math.round((b.utilization_ratio || 0)*100)));
  const left = 100-used;
  return `<section class="glass-card ai-spend">
    <div class="ai-heading"><h2>Spending limit</h2><span class="pill-badge">${cap ? 'USD' : 'Local chat'}</span></div>
    <div class="budget-ring-wrap">
      <svg width="104" height="104" viewBox="0 0 104 104" role="img" aria-label="Budget Comfort Ring">
        <circle cx="52" cy="52" r="43" fill="none" stroke="var(--glass-bg-hover)" stroke-width="9"/>
        <circle cx="52" cy="52" r="43" fill="none" stroke="var(--accent-${used >= 90 ? 'amber' : 'secondary'})" stroke-width="9"
          pathLength="100" stroke-dasharray="${left} 100" transform="rotate(-90 52 52)" />
        <text x="52" y="55" text-anchor="middle" fill="var(--text-primary)" font-size="20" font-weight="650">${left}%</text>
        <text x="52" y="70" text-anchor="middle" fill="var(--text-secondary)" font-size="11">left</text>
      </svg>
      <div><strong>${money(b.remaining_usd)}</strong><p class="ai-note">remaining of ${money(cap)}</p></div>
    </div>
    <div class="ai-heading"><label for="hard-cap-input">Hard cap</label><output id="hard-cap-slider-label">${money(cap)}</output></div>
    <input id="hard-cap-slider" type="range" min="0" max="${Math.max(50,cap)}" step="0.25" aria-label="Hard cap in USD" class="glass-range" value="${cap}"/>
    <form class="ai-row" id="cap-form">
      <input id="hard-cap-input" class="glass-input" type="number" min="0" step="0.01" required value="${cap.toFixed(2)}"/>
      <button class="btn" id="btn-save-cap">Save limit</button>
      <button class="btn" type="button" id="btn-sync-credits">Sync credits</button>
    </form>
    <p class="ai-note">At the limit, chat switches to local AI. Set $0 to disable paid chat.</p>
    <details><summary>Usage details</summary>
      ${[['Committed',money(b.current_spend_usd,5)+' ('+Math.round((b.current_spend_usd||0)*1e9)+' nUSD)'],
        ['Reserved', money(b.reserved_usd,5)], ['Remaining', money(b.remaining_usd,5)],
        ['Local fallbacks',Number(b.fallback_invocations || 0)]].map(([k,v])=>`<div class="kv-row"><span>${k}</span><span>${v}</span></div>`).join('')}
    </details>
  </section>`;
}

export async function renderAiBudgetView(container, focusProvider) {
  const token = {};
  const previous = container.firstElementChild;
  requests.set(container, token);
  const hub = await callRpc('ai.get_hub_state', {});
  if (requests.get(container) !== token || previous !== container.firstElementChild) return;
  const list = hub.providers || [];
  const active = list.find(p => p.provider === hub.active_provider && p.has_key)
    || list.find(p => p.has_key) || list[0] || {provider: 'gemini'};
  let current = list.find(p => p.provider === focusProvider) || active;
  const agent = hub.antigravity_controller || {};
  const model = selectedModel(active) || active.default_model;
  container.innerHTML = `<div class="ai-settings">
    <section class="glass-card ai-connections">
      <div class="ai-heading"><h2>Model connection</h2>
        ${active.has_key ? '' : '<span class="pill-badge">Local fallback</span>'}
      </div>
      <div class="ai-providers" role="group" aria-label="Choose a provider to configure">
        ${list.map(p => providerButton(p, current, active)).join('')}
      </div>
      <p class="ai-note" id="editing-provider" aria-live="polite"></p>
      <div id="provider-fields"></div>
      <p class="ai-note">Desktop voice uses OpenAI first, then Gemini if available. Windows can also transcribe locally.</p>
    </section>
    ${spending(hub.budget || {})}
    <section class="glass-card ai-test">
      <div class="ai-heading"><h2>Test a message</h2>${icon('zap',18)}</div>
      <p class="ai-note">${active.has_key && hub.budget?.hard_cap_usd !== 0 ? esc(labels[active.provider] || active.provider)+' · '+esc(model || 'Default model')+' · This test can use paid credits within your limit.' : 'Requests will use the local fallback.'}</p>
      <form class="ai-row" id="test-form">
        <input class="glass-input" id="budget-test-prompt" aria-label="Test message" value="Give Toko a cheerful greeting!" required/>
        <button class="btn" id="btn-test-budget-query">Send test</button>
      </form>
      ${lastReply ? `<p class="ai-note">${lastReply.used_paid_api ? 'Paid · '+money(lastReply.measured_usd,5) : 'Local reply'}</p><p>${esc(lastReply.reply || '')}</p>` : ''}
    </section>
    <section class="glass-card ai-agent">
      <div class="ai-heading"><h2>Antigravity agent</h2><span class="pill-badge">${agent.enabled ? 'Connected' : 'Paused'}</span></div>
      <p class="ai-note">${agent.autonomous_opt_in ? 'Autonomous calls are enabled.' : 'Control requires a lease.'} Drag a companion to take control.</p>
      <div class="ai-row">
        <button class="btn" id="btn-toggle-agy">${agent.enabled ? 'Pause agent' : 'Enable agent'}</button>
        <button class="btn" id="btn-toggle-agy-autonomous">${agent.autonomous_opt_in ? 'Require a lease' : 'Allow autonomous calls'}</button>
      </div>
      <details><summary>Bridge details</summary><p>${esc(agent.bridge_plugin || '')}</p><p>${esc(agent.lease_hierarchy || '')}</p></details>
    </section>
    <div role="status" aria-live="polite" class="ai-note" id="models-status"></div>
  </div>`;

  const get = selector => container.querySelector(selector);
  const view = get('.ai-settings');
  const update = (message) => { get('#models-status').textContent = message; showToast(message); };
  // Keep failures local to this view. Provider errors can contain sensitive request details.
  let pending = false;
  function bind(id, action, event = 'click') {
    get('#'+id)?.addEventListener(event, async e => {
      e.preventDefault();
      if (pending) return;
      pending = true;
      const controls = [...view.querySelectorAll('input:enabled, button:enabled, select:enabled')];
      controls.forEach(c => c.disabled = true);
      view.setAttribute('aria-busy','true');
      try {
        const message = await action();
        if (get('.ai-settings') !== view) return;
        if (message) {
          await renderAiBudgetView(container, current.provider);
          if (get('#models-status')) update(message);
        }
      } catch {
        if (get('.ai-settings') === view) update('Could not complete this request. Check the connection and try again.');
      } finally {
        pending = false;
        controls.forEach(c => c.disabled = false);
        view.removeAttribute('aria-busy');
      }
    });
  }
  // Keep the picker in place so changing providers retains focus and other drafts.
  const buttons = [...view.querySelectorAll('[data-provider]')];
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    if (pending || current === list[i]) return;
    current = list[i];
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    get('#models-status').textContent = '';
    showProvider();
  }));

  function showProvider() {
    const provider = current.provider;
    get('#editing-provider').textContent = 'Editing ' + (labels[provider] || provider);
    const saved = (result, message) => result?.persisted === false ? 'Changed for this session only.' : message;
    get('#provider-fields').innerHTML = providerFields(current, active);
    const key = get('#model-key');
    const select = get('#model-list');
    bind('key-form', async () => {
      const value = key.value.trim();
      if (!value) { update('Paste a key to save it.'); return; }
      key.value = '';
      const result = await callRpc('ai.set_key', {provider, key: value});
      return saved(result, 'Key saved.');
    }, 'submit');
    bind('remove-key', async () => {
      if (!window.confirm(`Remove the saved key for ${labels[provider] || provider}?`)) return;
      const result = await callRpc('ai.set_key', {provider, key: ''});
      return saved(result, 'Key removed.');
    });
    bind('refresh-models', async () => {
      const result = await callRpc('ai.list_models', {provider, live_refresh:true});
      return `Loaded ${result.count ?? result.models?.length ?? 0} models.`;
    });
    bind('model-list', async () => {
      if (!select.value) return;
      try {
        const result = await callRpc('ai.select_model', {provider, model:select.value});
        return saved(result, 'Model saved.');
      } catch (error) {
        select.value = selectedModel(current);
        throw error;
      }
    }, 'change');
    bind('use-model', async () => {
      if (!select.value) { update('Choose a model first.'); return; }
      const result = await callRpc('ai.select_model', {provider, model:select.value, make_active:true});
      return saved(result, 'Default provider updated.');
    });
  }
  showProvider();
  const slider = get('#hard-cap-slider');
  const cap = get('#hard-cap-input');
  slider.addEventListener('input', () => {
    cap.value = Number(slider.value).toFixed(2);
    get('#hard-cap-slider-label').textContent = money(slider.value);
  });
  async function saveCap() {
    if (!cap.value || !Number.isFinite(cap.valueAsNumber) || cap.valueAsNumber < 0) { update('Enter a valid dollar amount.'); return; }
    await callRpc('budget.set_hard_cap', {hard_cap_usd:Number(cap.value)});
    return `Spending limit saved at ${money(cap.value)}.`;
  }
  bind('cap-form', saveCap, 'submit');
  bind('hard-cap-slider', saveCap, 'change');
  bind('btn-sync-credits', async () => {
    const usage = await callRpc('budget.query_provider_usage', {provider:active.provider});
    return `${money(usage.provider_reported_usage_usd,5)} spent · ${money(usage.remaining_credits_usd,4)} remaining`;
  });
  bind('test-form', async () => {
    lastReply = await callRpc('budget.execute_query', {provider:active.provider, model, prompt:get('#budget-test-prompt').value});
    return lastReply.used_paid_api ? 'Test sent within the spending limit.' : 'Used the local fallback.';
  }, 'submit');
  for (const [id, field] of [['btn-toggle-agy','enabled'], ['btn-toggle-agy-autonomous','autonomous_opt_in']]) {
    bind(id, async () => {
      await callRpc('ai.set_key', {provider:'antigravity', [field]:!agent[field]});
      return 'Agent controls updated.';
    });
  }
}
