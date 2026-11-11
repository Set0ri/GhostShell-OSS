/**
 * View 3: AI Backend Hub & Positive-Psychology Hard USD Budget Mode (`ai_budget.js`)
 *
 * Manages Gemini, Claude, OpenRouter, ChatGPT, and Antigravity controller keys/toggles,
 * live `/models` refresh & model picker, positive-psychology Budget Comfort Ring +
 * Hard USD Cap slider, nano-USD ledger + provider credit sync, and two-phase atomic
 * USD budget reservations (`S + R + c_max <= B`) with automatic zero-cost local fallback.
 */

import { icon } from '../icons.js';
import { callRpc, escapeHtml, showToast } from '../rpc_client.js';

let lastBudgetTestReply = null;

export async function renderAiBudgetView(container) {
  const hub = await callRpc('ai.get_hub_state', {});
  const budget = hub.budget || {};
  const pct = Math.min(100, Math.max(0, Math.round((budget.utilization_ratio || 0) * 100)));
  const comfortPct = Math.max(0, 100 - pct);
  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - comfortPct / 100);
  const ringStroke = pct >= 90 ? '#fbbf24' : '#34d399';
  const currentCap = Number(budget.hard_cap_usd ?? 5.0);
  const spendNanoUsd = Math.round(Number(budget.current_spend_usd || 0) * 1_000_000_000);

  container.innerHTML = `
    <div class="view-grid-2" style="margin-bottom:18px;">
      <section class="glass-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Spending</h2>
            <p class="section-desc">Set a monthly cap. When you reach it, companions quietly switch to the free on-device model.</p>
          </div>
          <span class="pill-badge ${pct >= 90 ? 'amber' : 'emerald'}">${comfortPct}% Headroom</span>
        </div>

        <div class="budget-ring-wrap">
          <svg width="92" height="92" viewBox="0 0 92 92" aria-label="Budget Comfort Ring">
            <circle cx="46" cy="46" r="${ringRadius}" fill="none" stroke="var(--surface-pill)" stroke-width="8" />
            <circle cx="46" cy="46" r="${ringRadius}" fill="none" stroke="${ringStroke}" stroke-width="8"
              stroke-linecap="round"
              stroke-dasharray="${ringCircumference.toFixed(2)}"
              stroke-dashoffset="${ringOffset.toFixed(2)}"
              transform="rotate(-90 46 46)" />
            <text x="46" y="44" text-anchor="middle" style="fill:var(--text-primary);" font-size="14" font-weight="700">${comfortPct}%</text>
            <text x="46" y="59" text-anchor="middle" style="fill:var(--text-muted);" font-size="9.5">Safe Zone</text>
          </svg>
          <div style="flex:1;">
            <div style="font-size:13px;font-weight:600;margin-bottom:6px;">
              ${pct >= 100 ? 'Cap Reached — Enjoying Free Offline Local AI' : 'Protected Spend Envelope Active'}
            </div>
            <div class="progress-track" style="margin-bottom:8px;">
              <div class="progress-fill" style="width:${pct}%;"></div>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);">
              $${Number(budget.remaining_usd || 0).toFixed(4)} remaining of $${currentCap.toFixed(2)} cap · ${budget.fallback_invocations || 0} zero-cost local replies
            </div>
          </div>
        </div>

        <div class="kv-row"><span>Committed Spend (S)</span><span class="mono-val">$${Number(budget.current_spend_usd || 0).toFixed(5)} (${spendNanoUsd.toLocaleString()} nUSD)</span></div>
        <div class="kv-row"><span>Escrow Reserved (R)</span><span class="mono-val">$${Number(budget.reserved_usd || 0).toFixed(5)}</span></div>
        <div class="kv-row"><span>Hard Budget Cap (B)</span><span class="mono-val">$${currentCap.toFixed(4)}</span></div>
        <div class="kv-row"><span>Remaining Headroom</span><span class="mono-val">$${Number(budget.remaining_usd || 0).toFixed(5)}</span></div>
        <div class="kv-row"><span>Zero-Cost Local Fallbacks</span><span class="mono-val">${budget.fallback_invocations || 0}</span></div>

        <div style="margin-top:14px;">
          <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--text-secondary);margin-bottom:6px;">
            <span>Hard USD Cap Slider ($0.00 = Pure Offline Mode)</span>
            <span class="mono-val" id="hard-cap-slider-label">$${currentCap.toFixed(2)}</span>
          </div>
          <input id="hard-cap-slider" type="range" min="0" max="50" step="0.25" class="glass-range" value="${Math.min(50, Math.max(0, currentCap))}" />
        </div>

        <div style="display:flex;gap:10px;margin-top:12px;align-items:center;">
          <input id="hard-cap-input" type="number" step="0.01" min="0" class="glass-input" value="${currentCap}" />
          <button class="btn btn-primary" id="btn-save-cap">${icon('shield', 15)} Set Cap (USD)</button>
          <button class="btn" id="btn-sync-credits">${icon('refresh', 14)} Sync Usage</button>
        </div>

        <div style="display:flex;gap:8px;margin-top:12px;">
          <input id="budget-test-prompt" class="glass-input" placeholder="Test prompt against atomic budget guard..." value="Give Aria a cheerful greeting!" />
          <button class="btn" id="btn-test-budget-query">${icon('zap', 14)} Run Guarded Query</button>
        </div>
        ${lastBudgetTestReply ? `<div class="kv-row" style="margin-top:10px;"><span>Last Result (${lastBudgetTestReply.used_paid_api ? `Paid API · $${Number(lastBudgetTestReply.measured_usd || 0).toFixed(5)}` : 'Zero-Cost Local Fallback'})</span><span class="mono-val">${escapeHtml(lastBudgetTestReply.reply)}</span></div>` : ''}
      </section>

      <section class="glass-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Antigravity agent</h2>
            <p class="section-desc">Let the Antigravity agent drive companions through its tool bridge.</p>
          </div>
          <span class="pill-badge ${hub.antigravity_controller?.enabled ? 'emerald' : 'amber'}">
            ${hub.antigravity_controller?.enabled ? 'Connected' : 'Paused'}
          </span>
        </div>
        <div class="kv-row"><span>Plugin Path</span><span class="mono-val">${escapeHtml(hub.antigravity_controller?.bridge_plugin || '')}</span></div>
        <div class="kv-row"><span>Lease Priority</span><span class="mono-val">${escapeHtml(hub.antigravity_controller?.lease_hierarchy || '')}</span></div>
        <div class="kv-row"><span>Autonomous MCP Opt-In</span><span class="mono-val">${hub.antigravity_controller?.autonomous_opt_in ? 'ENABLED' : 'REQUIRES LEASE'}</span></div>
        <div style="margin-top:14px;display:flex;flex-wrap:wrap;gap:10px;">
          <button class="btn btn-primary" id="btn-toggle-agy">
            ${hub.antigravity_controller?.enabled ? 'Pause Antigravity Lease' : 'Enable Antigravity Lease'}
          </button>
          <button class="btn" id="btn-toggle-agy-autonomous">
            ${hub.antigravity_controller?.autonomous_opt_in ? 'Require Explicit Takeover Lease' : 'Allow Autonomous MCP Calls'}
          </button>
        </div>
        <div class="hover-reveal" style="margin-top:12px;font-size:12px;color:var(--text-secondary);">
          User physical mouse grab (priority 3) immediately preempts Antigravity TTL leases without race conditions.
        </div>
      </section>
    </div>

    <div class="view-grid-2">
      ${(hub.providers || []).map((prov) => `
        <section class="glass-card provider-card">
          <div class="section-header">
            <div>
              <h3 class="section-title" style="text-transform:capitalize;">${escapeHtml(prov.provider)}</h3>
              <p class="section-desc">${prov.has_key ? `Key stored (${escapeHtml(prov.masked_key || '***')}) · ${(prov.models || []).length} models` : 'No API key configured — uses zero-cost fallback'}</p>
            </div>
            <div style="display:flex;gap:6px;align-items:center;">
              <button class="btn btn-subtle btn-refresh-models" data-provider="${escapeHtml(prov.provider)}" title="Refresh live /models catalog">${icon('refresh', 13)} /models</button>
              <span class="pill-badge ${prov.has_key ? 'emerald' : ''}">${prov.has_key ? 'Configured' : 'Optional'}</span>
            </div>
          </div>
          <div style="display:flex;gap:8px;margin-bottom:10px;">
            <input class="glass-input provider-key-input" data-provider="${escapeHtml(prov.provider)}" type="password" placeholder="Paste ${escapeHtml(prov.provider)} API key..." />
            <button class="btn btn-primary btn-save-key" data-provider="${escapeHtml(prov.provider)}">Save Key</button>
          </div>
          <div>
            <label style="font-size:11.5px;color:var(--text-secondary);display:block;margin-bottom:4px;">Dynamic Model Catalog</label>
            <select class="glass-select provider-model-select" data-provider="${escapeHtml(prov.provider)}">
              ${(prov.models && prov.models.length > 0
                ? prov.models
                : [{ id: prov.selected_model || `${prov.provider}-default`, name: prov.selected_model || 'Configure API key to fetch live models' }]
              ).map((m) => {
                const label = m.name || m.display_name || m.id;
                const rateHint = Number.isFinite(Number(m.input_price_per_m))
                  ? ` ($${Number(m.input_price_per_m).toFixed(2)}/$${Number(m.output_price_per_m || 0).toFixed(2)} /1M)`
                  : '';
                return `<option value="${escapeHtml(m.id)}" ${m.id === prov.selected_model ? 'selected' : ''}>${escapeHtml(label + rateHint)}</option>`;
              }).join('')}
            </select>
          </div>
        </section>
      `).join('')}
    </div>
  `;

  const capSlider = container.querySelector('#hard-cap-slider');
  const capInput = container.querySelector('#hard-cap-input');
  const capLabel = container.querySelector('#hard-cap-slider-label');

  const resolveActiveProviderRecord = () => {
    const list = hub.providers || [];
    return (
      list.find((p) => p.provider === hub.active_provider && p.has_key) ||
      list.find((p) => p.has_key) ||
      list.find((p) => p.provider === hub.active_provider) ||
      list[0] || { provider: 'gemini', selected_model: 'gemini-2.5-flash', models: [] }
    );
  };

  capSlider.addEventListener('input', () => {
    const v = parseFloat(capSlider.value || '0');
    capInput.value = v.toFixed(2);
    if (capLabel) capLabel.textContent = `$${v.toFixed(2)}`;
  });

  capSlider.addEventListener('change', async () => {
    const val = parseFloat(capSlider.value || '0');
    await callRpc('budget.set_hard_cap', { hard_cap_usd: Number.isFinite(val) ? Math.max(0, val) : 0 });
    showToast(`Hard USD budget cap updated to $${Math.max(0, val || 0).toFixed(2)}`);
    await renderAiBudgetView(container);
  });

  container.querySelector('#btn-save-cap').addEventListener('click', async () => {
    const val = parseFloat(capInput.value || '0');
    await callRpc('budget.set_hard_cap', { hard_cap_usd: Number.isFinite(val) ? Math.max(0, val) : 0 });
    showToast(`Hard USD budget cap updated to $${Math.max(0, val || 0).toFixed(2)}`);
    await renderAiBudgetView(container);
  });

  container.querySelector('#btn-sync-credits').addEventListener('click', async () => {
    const activeRec = resolveActiveProviderRecord();
    const sync = await callRpc('budget.query_provider_usage', { provider: activeRec.provider });
    showToast(`Synced ${sync.provider || activeRec.provider}: $${Number(sync.provider_reported_usage_usd).toFixed(5)} spent, $${Number(sync.remaining_credits_usd).toFixed(4)} remaining`);
    await renderAiBudgetView(container);
  });

  container.querySelector('#btn-test-budget-query').addEventListener('click', async () => {
    const prompt = container.querySelector('#budget-test-prompt').value;
    const activeRec = resolveActiveProviderRecord();
    const chosenModel =
      activeRec.selected_model ||
      activeRec.models?.[0]?.id ||
      (activeRec.provider === 'claude'
        ? 'claude-3-5-haiku-latest'
        : activeRec.provider === 'chatgpt'
          ? 'gpt-4o-mini'
          : activeRec.provider === 'openrouter'
            ? 'openrouter/auto'
            : 'gemini-2.5-flash');
    lastBudgetTestReply = await callRpc('budget.execute_query', {
      provider: activeRec.provider,
      model: chosenModel,
      prompt,
    });
    showToast(lastBudgetTestReply.used_paid_api ? `Executed on ${activeRec.provider} (${chosenModel}) within Hard USD Cap` : 'Cap exceeded or no live key -> Zero-cost local fallback triggered!');
    await renderAiBudgetView(container);
  });

  container.querySelector('#btn-toggle-agy').addEventListener('click', async () => {
    await callRpc('ai.set_key', {
      provider: 'antigravity',
      enabled: !hub.antigravity_controller?.enabled,
    });
    await renderAiBudgetView(container);
  });

  container.querySelector('#btn-toggle-agy-autonomous').addEventListener('click', async () => {
    await callRpc('ai.set_key', {
      provider: 'antigravity',
      autonomous_opt_in: !hub.antigravity_controller?.autonomous_opt_in,
    });
    await renderAiBudgetView(container);
  });

  container.querySelectorAll('.btn-refresh-models').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const prov = btn.getAttribute('data-provider');
      btn.disabled = true;
      try {
        const refreshed = await callRpc('ai.list_models', { provider: prov, live_refresh: true });
        showToast(`Refreshed ${refreshed?.count ?? (refreshed?.models?.length || 0)} live models for ${prov}`);
      } catch (err) {
        showToast(err.message || `Failed to refresh models for ${prov}`);
      } finally {
        btn.disabled = false;
      }
      await renderAiBudgetView(container);
    });
  });

  container.querySelectorAll('.btn-save-key').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const provider = btn.getAttribute('data-provider');
      const input = container.querySelector(`.provider-key-input[data-provider="${provider}"]`);
      await callRpc('ai.set_key', { provider, key: input ? input.value : '' });
      showToast(`Updated ${provider} credential vault`);
      await renderAiBudgetView(container);
    });
  });

  container.querySelectorAll('.provider-model-select').forEach((sel) => {
    sel.addEventListener('change', async () => {
      const provider = sel.getAttribute('data-provider');
      await callRpc('ai.select_model', { provider, model: sel.value });
      showToast(`Selected ${sel.value} for ${provider}`);
    });
  });
}
