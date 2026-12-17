/**
 * View 4: Swarm, 48/160/320/640px Foveated Awareness & Custom Behavior Studio (`swarm_studio.js`)
 *
 * Covers:
 * - Exact 4-tier Foveated Spatial Perception (`Contact <= 48px`, `Near <= 160px`,
 *   `Social <= 320px`, `Peripheral <= 640px`) matching `ghostnshell_swarm::spatial_grid`.
 * - Harry & Female Draco (`draco_24fps` — "Draco Malfoy (Slytherin Heiress)") / Classic Draco
 *   wand duels + 8-stage couple convergence.
 * - Luffy + individual companion pairs & 10-companion Straw Hats formations (`Line`, `Circle`, `ApexVee`).
 * - Bump-collision spring recoil & competitive foraging scuffle W/L leaderboard.
 * - Prepopulated Scoped AI Character Name & Personality Editor (`swarm.get_character_name`,
 *   `swarm.set_character_name`, `swarm.set_personality`) + `{{char}}` / `{{user}}` / `{{target}}` macro engine.
 * - Custom Behavior Studio targeting `1` (`single`), `subset`, or `all` shells.
 */

import { icon } from '../icons.js';
import { callRpc, escapeHtml, showToast } from '../rpc_client.js';

let macroPreviewText = '';
const swarmUiState = {
  dracoVariant: 'female',
  luffyPartner: 'triple_blade_wanderer',
  editorShellId: 'serpent_duelist',
  editorUserId: 'user',
};

export async function renderSwarmStudioView(container) {
  const [swarm, catalogRes, prepopChar] = await Promise.all([
    callRpc('swarm.get_state', {}),
    callRpc('catalog.list_shells', {}),
    callRpc('swarm.get_character_name', {
      ai_id: swarmUiState.editorShellId,
      human_user_id: swarmUiState.editorUserId,
    }),
  ]);

  const allShells = catalogRes.shells || [];
  const companions = swarm.companions || [];
  const rules = swarm.custom_rules || [];
  const board = swarm.scuffle_leaderboard || {};
  const leaderboardRows = Array.isArray(swarm.leaderboard) && swarm.leaderboard.length > 0
    ? swarm.leaderboard.slice(0, 8)
    : Object.entries(board).slice(0, 8).map(([shellId, st]) => ({
        shell_id: shellId,
        name: shellId,
        wins: Number(st?.wins || 0),
        losses: Number(st?.losses || 0),
        items_foraged: Number(st?.items_collected ?? st?.items_foraged ?? 0),
      }));
  const savedNicknames = Array.isArray(swarm.saved_nicknames)
    ? swarm.saved_nicknames.map((pair) => {
        const keyObj = Array.isArray(pair) ? (pair[0] || {}) : (pair || {});
        const nick = Array.isArray(pair) ? pair[1] : pair?.nickname;
        return [`${keyObj.ai_id || 'shell'} @ ${keyObj.human_user_id || 'user'}`, String(nick || '')];
      })
    : (swarm.saved_nicknames && typeof swarm.saved_nicknames === 'object'
        ? Object.entries(swarm.saved_nicknames).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])
        : []);

  container.innerHTML = `
    <div class="view-grid-2" style="margin-bottom:18px;">
      <section class="glass-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Harry &amp; Draco</h2>
            <p class="section-desc">Friendly wand duels and a slowly blossoming friendship when they wander close.</p>
          </div>
          <span class="pill-badge amber">${Number(swarm.couple_stage_index ?? -1) < 0 ? 'Not started yet' : `Stage ${Number(swarm.couple_stage_index) + 1} of 8`}</span>
        </div>

        <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
          <label style="font-size:12px;color:var(--text-secondary);white-space:nowrap;">Draco Variant:</label>
          <select id="draco-variant-select" class="glass-select">
            <option value="female" ${swarmUiState.dracoVariant === 'female' ? 'selected' : ''}>Serpent Duelist (serpent_duelist &middot; CEL_24FPS)</option>
            <option value="classic" ${swarmUiState.dracoVariant === 'classic' ? 'selected' : ''}>Serpent Heiress (serpent_heiress &middot; Pixel Strip)</option>
          </select>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
          <button class="btn btn-primary btn-duel" data-spell="ember_flare">${icon('zap', 14)} Ember Flare</button>
          <button class="btn btn-duel" data-spell="astral_ward">Astral Ward</button>
          <button class="btn btn-duel" data-spell="mystic_pulse">Mystic Pulse</button>
          <button class="btn btn-duel" data-spell="pyro_burst">Pyro Burst</button>
          <button class="btn btn-duel" data-spell="koi_talisman">Koi Talisman</button>
          <button class="btn" id="btn-couple-advance">${icon('heart', 14)} Advance Couple Stage</button>
        </div>

        <div class="section-header" style="margin-top:14px;margin-bottom:8px;">
          <div>
            <h3 class="section-title" style="font-size:15px;">Straw Hat crew</h3>
            <p class="section-desc">Pair Luffy with a crewmate, or call the whole crew: ${(swarm.straw_hat_crew || []).join(', ')}.</p>
          </div>
        </div>
        <div style="display:flex;gap:8px;margin-bottom:10px;">
          <select id="luffy-partner-select" class="glass-select">
            ${['triple_blade_wanderer', 'weather_navigator', 'slingshot_marksman', 'flame_chef', 'blossom_medic', 'relic_scholar', 'cyborg_shipwright', 'soul_minstrel', 'tide_helmsman', 'aria', 'serpent_duelist'].map((pid) => `
              <option value="${pid}" ${swarmUiState.luffyPartner === pid ? 'selected' : ''}>Captain + ${pid === 'aria' ? 'Toko' : pid}</option>
            `).join('')}
          </select>
          <button class="btn btn-primary" id="btn-spawn-luffy-pair">${icon('users', 14)} Spawn Luffy Pair</button>
          <button class="btn" id="btn-trigger-bump" title="Test spring bump recoil">Bump Recoil</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
          <button class="btn btn-primary btn-strawhat" data-layout="Line">${icon('users', 14)} 10-Crew Line</button>
          <button class="btn btn-strawhat" data-layout="Circle">10-Crew Circle</button>
          <button class="btn btn-strawhat" data-layout="ApexVee">10-Crew Apex Vee</button>
        </div>

        <div class="section-header" style="margin-top:14px;margin-bottom:8px;">
          <div>
            <h3 class="section-title" style="font-size:15px;">Orbi Twins (Pink &amp; Navy)</h3>
            <p class="section-desc">Synchronized 6-stage orbital play, raincloud comfort, twin dash, and snow day flurry.</p>
          </div>
          <span class="pill-badge indigo">${swarm.orbi_assembled ? 'Twins Linked' : `Stage ${Number(swarm.orbi_group_stage_index ?? 0) + 1} of 6`}</span>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <button class="btn btn-primary" id="btn-spawn-orbi-pair">${icon('users', 14)} Spawn Orbi Twins</button>
          <button class="btn btn-orbi-stage" data-orbi-action="orbi_snow_day_play">Snow Day Flurry</button>
          <button class="btn btn-orbi-stage" data-orbi-action="orbi_binary_orbit">Binary Orbit</button>
          <button class="btn btn-orbi-stage" data-orbi-action="orbi_confetti_cheer">Confetti Cheer</button>
          <button class="btn btn-orbi-stage" data-orbi-action="orbi_raincloud_comfort">Raincloud Comfort</button>
          <button class="btn btn-orbi-stage" data-orbi-action="orbi_sync_dash">Twin Dash</button>
          <button class="btn btn-orbi-stage" data-orbi-action="orbi_cozy_nap">Stargaze Nap</button>
        </div>

        <div class="section-header" style="margin-top:14px;margin-bottom:8px;">
          <div>
            <h3 class="section-title" style="font-size:15px;">Group Play (Any 2+ Shells)</h3>
            <p class="section-desc">Generic swarm behaviors across all active companions: stacking towers, sprint races, and leapfrog relays.</p>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <button class="btn btn-primary btn-group-play" data-group-behavior="stack">${icon('users', 14)} Stack Tower</button>
          <button class="btn btn-group-play" data-group-behavior="race">${icon('zap', 14)} Run Sprint Race</button>
          <button class="btn btn-group-play" data-group-behavior="leapfrog">Play Leapfrog</button>
        </div>
      </section>

      <section class="glass-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Treat scuffles</h2>
            <p class="section-desc">Drop a treat and watch companions race for it. Wins and losses are remembered.</p>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-primary btn-drop-item" data-item="meat">${icon('utensils', 13)} Meat</button>
            <button class="btn btn-drop-item" data-item="coin">${icon('coins', 13)} Coin</button>
            <button class="btn btn-drop-item" data-item="food">${icon('popcorn', 13)} Popcorn</button>
          </div>
        </div>
        <div>
          ${leaderboardRows.map((row) => `
            <div class="kv-row">
              <strong>${escapeHtml(row.shell_id)}</strong>
              <span class="mono-val">${Number(row.wins || 0)}W - ${Number(row.losses || 0)}L &middot; ${Number(row.items_foraged || 0)} items</span>
            </div>
          `).join('') || '<div class="kv-row"><span>Spawn items &amp; step physics to record scuffles</span></div>'}
        </div>
      </section>
    </div>

    <div class="view-grid-2" style="margin-bottom:18px;">
      <section class="glass-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Custom behaviors</h2>
            <p class="section-desc">Make companions react when others come near — for one, a group, or everyone.</p>
          </div>
          <span class="pill-badge emerald">${rules.length} Active Rules</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <input id="rule-name" class="glass-input" placeholder="Rule Name" value="Friendly Wave" />
          <select id="rule-scope" class="glass-select">
            <option value="all">Target: All Shells</option>
            <option value="1">Target: Single Shell (1)</option>
            <option value="subset">Target: Subset (Comma IDs)</option>
            <option value="pattern">Target: Regex Pattern (SafeLinearRegex)</option>
          </select>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <input id="rule-target-ids" class="glass-input" placeholder="Target ID(s) or Regex, e.g. ^(serpent|scarlet).*$" value="scarlet_duelist,serpent_duelist" />
          <select id="rule-tier" class="glass-select">
            <option value="Contact">Trigger: Contact (&le; 48px)</option>
            <option value="Near" selected>Trigger: Near (&le; 160px)</option>
            <option value="Social">Trigger: Social (&le; 320px)</option>
            <option value="Peripheral">Trigger: Peripheral (&le; 640px)</option>
          </select>
        </div>
        <div style="display:grid;grid-template-columns:1fr auto;gap:8px;margin-bottom:10px;">
          <input id="rule-speak" class="glass-input" value="{{char}} waves warmly to {{target}} for {{user}}!" />
          <button class="btn btn-primary" id="btn-add-rule">${icon('plus', 14)} Add Rule</button>
        </div>
        <div>
          ${rules.map((r) => `<div class="kv-row"><span>${escapeHtml(r.name)}</span><span class="mono-val">${escapeHtml(JSON.stringify(r.target))}</span></div>`).join('')}
        </div>
      </section>

      <section class="glass-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Names &amp; personalities</h2>
            <p class="section-desc">Nicknames are remembered per person. Edit each personality; use <code>{{char}}</code> and <code>{{user}}</code> in lines.</p>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1.3fr 1fr;gap:8px;margin-bottom:8px;">
          <select id="nick-ai" class="glass-select">
            ${allShells.map((s) => `<option value="${escapeHtml(s.id)}" ${s.id === swarmUiState.editorShellId ? 'selected' : ''}>${escapeHtml(s.name)} (${escapeHtml(s.id)})</option>`).join('')}
          </select>
          <input id="nick-user" class="glass-input" placeholder="Human User ID" value="${escapeHtml(swarmUiState.editorUserId)}" />
        </div>

        <div style="display:grid;grid-template-columns:1fr auto;gap:8px;margin-bottom:8px;">
          <input id="nick-val" class="glass-input" placeholder="Scoped Nickname" value="${escapeHtml(prepopChar.nickname || prepopChar.default_name || '')}" />
          <button class="btn btn-primary" id="btn-save-nick">Save Name</button>
        </div>

        <div style="margin-bottom:8px;">
          <input id="char-quote-input" class="glass-input" style="margin-bottom:6px;" placeholder="Signature Quote" value="${escapeHtml(prepopChar.quote || '')}" />
          <textarea id="char-personality-input" class="glass-textarea" rows="2" placeholder="Character Personality System Prompt">${escapeHtml(prepopChar.personality_prompt || '')}</textarea>
        </div>
        <div style="display:flex;justify-content:flex-end;margin-bottom:12px;">
          <button class="btn" id="btn-save-personality">${icon('sparkles', 13)} Save Personality &amp; Quote</button>
        </div>

        <div style="display:flex;gap:8px;margin-bottom:8px;">
          <input id="macro-tpl" class="glass-input" value="Hey {{user}}, {{char}} spotted {{target}} nearby!" />
          <button class="btn" id="btn-eval-macro">Render Macro</button>
        </div>
        ${macroPreviewText ? `<div class="kv-row"><span>Macro Output</span><span class="mono-val">${escapeHtml(macroPreviewText)}</span></div>` : ''}

        ${savedNicknames.length > 0 ? `
          <div style="margin-top:8px;">
            ${savedNicknames.slice(0, 4).map(([k, v]) => `
              <div class="kv-row">
                <span><code>${escapeHtml(k)}</code></span>
                <span class="mono-val">${escapeHtml(String(v))}</span>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </section>
    </div>

    <section class="glass-card">
      <div class="section-header">
        <div>
          <h2 class="section-title">Who notices whom</h2>
          <p class="section-desc">Each companion senses neighbors in four rings — touching, near, social and peripheral.</p>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <span class="pill-badge rose">Contact &le; 48px</span>
          <span class="pill-badge amber">Near &le; 160px</span>
          <span class="pill-badge emerald">Social &le; 320px</span>
          <span class="pill-badge">Peripheral &le; 640px</span>
        </div>
      </div>
      <div class="view-grid-3">
        ${companions.map((c) => {
          const fn = c.foveated_neighbors || {};
          return `
            <div class="kv-row" style="flex-direction:column;align-items:flex-start;gap:6px;padding:12px;">
              <div style="display:flex;justify-content:space-between;width:100%;">
                <strong>#${c.id} ${escapeHtml(c.shell_id)}</strong>
                <span class="mono-val">(${Math.round(c.x)}, ${Math.round(c.y)})</span>
              </div>
              <div class="foveated-tier-grid" style="width:100%;">
                <div class="foveated-tier-chip"><strong>48px</strong><br/>${(fn.contact || []).length}</div>
                <div class="foveated-tier-chip"><strong>160px</strong><br/>${(fn.near || []).length}</div>
                <div class="foveated-tier-chip"><strong>320px</strong><br/>${(fn.social || []).length}</div>
                <div class="foveated-tier-chip"><strong>640px</strong><br/>${(fn.peripheral || []).length}</div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;

  container.querySelector('#draco-variant-select').addEventListener('change', (e) => {
    swarmUiState.dracoVariant = e.target.value;
  });

  container.querySelector('#luffy-partner-select').addEventListener('change', (e) => {
    swarmUiState.luffyPartner = e.target.value;
  });

  container.querySelector('#nick-ai').addEventListener('change', async (e) => {
    swarmUiState.editorShellId = e.target.value;
    await renderSwarmStudioView(container);
  });

  container.querySelector('#nick-user').addEventListener('change', async (e) => {
    swarmUiState.editorUserId = e.target.value || 'user';
    await renderSwarmStudioView(container);
  });

  container.querySelectorAll('.btn-duel').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const spell = btn.getAttribute('data-spell');
      const res = await callRpc('swarm.trigger_duel', {
        action: spell,
        draco_variant: swarmUiState.dracoVariant,
      });
      showToast(`Harry vs ${res.draco_variant}: ${res.duel?.actor_dialogue || spell}`);
      await renderSwarmStudioView(container);
    });
  });

  container.querySelector('#btn-couple-advance').addEventListener('click', async () => {
    const res = await callRpc('swarm.advance_couple_stage', {
      draco_variant: swarmUiState.dracoVariant,
    });
    showToast(`Couple Convergence (${res.draco_variant}) -> Stage ${res.stage_index}: ${res.stage_name}`);
    await renderSwarmStudioView(container);
  });

  container.querySelector('#btn-spawn-luffy-pair').addEventListener('click', async () => {
    const res = await callRpc('swarm.spawn_luffy_pair', {
      partner_id: swarmUiState.luffyPartner,
      luffy_variant: 'rubber_pirate',
    });
    showToast(`Elastic Captain + ${res.partner_shell}: "${res.luffy_dialogue}"`);
    await renderSwarmStudioView(container);
  });

  container.querySelector('#btn-trigger-bump').addEventListener('click', async () => {
    const res = await callRpc('swarm.trigger_bump', {
      shell_a: 'elastic_captain',
      shell_b: swarmUiState.luffyPartner,
    });
    showToast(`Bump Collision Recoil: vxA=${Number(res.post_vx_a).toFixed(1)}, vxB=${Number(res.post_vx_b).toFixed(1)}`);
    await renderSwarmStudioView(container);
  });

  container.querySelectorAll('.btn-strawhat').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const layout = btn.getAttribute('data-layout');
      const res = await callRpc('swarm.spawn_straw_hats', { layout });
      showToast(`Spawned ${res.count} Straw Hats in ${layout} formation`);
      await renderSwarmStudioView(container);
    });
  });

  container.querySelector('#btn-spawn-orbi-pair')?.addEventListener('click', async () => {
    const res = await callRpc('swarm.spawn_orbi_pair', {});
    showToast(`Orbi Twins deployed: ${res.interaction?.title || 'Snow Day Flurry'}`);
    await renderSwarmStudioView(container);
  });

  container.querySelectorAll('.btn-orbi-stage').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const act = btn.getAttribute('data-orbi-action');
      const res = await callRpc('swarm.trigger_orbi_group', { action: act });
      showToast(`${res.interaction?.title || act} — ${res.interaction?.pink_dialogue || 'Orbi Twins synced'}`);
      await renderSwarmStudioView(container);
    });
  });

  container.querySelectorAll('.btn-group-play').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const behavior = btn.getAttribute('data-group-behavior');
      const res = await callRpc('swarm.trigger_group_behavior', { behavior });
      showToast(res.interaction?.dialogue || `Group Play: ${behavior}`);
      await renderSwarmStudioView(container);
    });
  });

  container.querySelectorAll('.btn-drop-item').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const itemType = btn.getAttribute('data-item');
      await callRpc('engine.spawn_item', { item_type: itemType, x: 460 + Math.random() * 240, y: 140 });
      await callRpc('engine.tick', { dt_seconds: 0.05 });
      showToast(`Dropped ${itemType} into the swarm arena`);
      await renderSwarmStudioView(container);
    });
  });

  container.querySelector('#btn-add-rule').addEventListener('click', async () => {
    const scope = container.querySelector('#rule-scope').value;
    const rawVal = container.querySelector('#rule-target-ids').value.trim();
    const rawTargets = rawVal.split(',').map((s) => s.trim()).filter(Boolean);
    await callRpc('swarm.add_custom_behavior', {
      name: container.querySelector('#rule-name').value,
      scope,
      target_id: rawTargets[0] || 'aria',
      pattern: scope === 'pattern' ? (rawVal || '^(draco|harry).*$') : undefined,
      subset_ids: rawTargets,
      trigger_tier: container.querySelector('#rule-tier').value,
      speak_text: container.querySelector('#rule-speak').value,
      play_action: 'eat_popcorn',
    });
    showToast(`Saved custom behavior rule (${scope})`);
    await renderSwarmStudioView(container);
  });

  container.querySelector('#btn-eval-macro').addEventListener('click', async () => {
    const tpl = container.querySelector('#macro-tpl').value;
    const res = await callRpc('swarm.substitute_macro', {
      template: tpl,
      char: prepopChar.nickname || prepopChar.default_name || swarmUiState.editorShellId,
      user: swarmUiState.editorUserId,
      target: 'Harry',
    });
    macroPreviewText = res.rendered;
    await renderSwarmStudioView(container);
  });

  container.querySelector('#btn-save-nick').addEventListener('click', async () => {
    swarmUiState.editorShellId = container.querySelector('#nick-ai').value;
    swarmUiState.editorUserId = container.querySelector('#nick-user').value || 'user';
    const res = await callRpc('swarm.set_character_name', {
      ai_id: swarmUiState.editorShellId,
      human_user_id: swarmUiState.editorUserId,
      nickname: container.querySelector('#nick-val').value,
    });
    showToast(`Scoped nickname for (${res.ai_id}, ${res.human_user_id}) -> ${res.nickname}`);
    await renderSwarmStudioView(container);
  });

  container.querySelector('#btn-save-personality').addEventListener('click', async () => {
    await callRpc('swarm.set_personality', {
      shell_id: swarmUiState.editorShellId,
      quote: container.querySelector('#char-quote-input').value,
      personality_prompt: container.querySelector('#char-personality-input').value,
    });
    showToast(`Saved personality prompt & quote for ${swarmUiState.editorShellId}`);
    await renderSwarmStudioView(container);
  });
}
