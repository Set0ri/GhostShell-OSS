/**
 * View 1: Onboarding & Opt-In Local Gemma ~1.5GB Setup (`onboarding.js`)
 *
 * Strictly unchecked by default (`download_gemma_checked: false`) so offline users
 * never suffer unexpected multi-gigabyte model downloads, with real OS free disk
 * space inspection, streaming download progress + cancel, SHA-256 verification,
 * and explicit "Skip (available anytime in Settings)" action.
 */

import { icon } from '../icons.js';
import { callRpc, escapeHtml, getOsTelemetry, showToast } from '../rpc_client.js';
import { createTutorialIntroSvgMarkup, TutorialIntroController } from '../components/tutorial_intro_svg.js';

export async function renderOnboardingView(container, cleanupRef, ctx = {}) {
  const osStats = await getOsTelemetry();
  const stateParams = osStats && Number.isFinite(osStats.available_disk_bytes)
    ? { available_disk_bytes: osStats.available_disk_bytes }
    : {};
  const state = await callRpc('onboarding.get_state', stateParams);

  const gbFree = ((state.available_bytes || osStats?.available_disk_bytes || 0) / (1024 ** 3)).toFixed(2);
  const gbReq = ((state.required_bytes || 1503238553) / (1024 ** 3)).toFixed(2);

  let statusLabel = 'Unchecked (Zero-Download Active)';
  let progressPct = 0;
  let isDownloading = false;
  if (typeof state.gemma_status === 'string') {
    statusLabel = state.gemma_status;
    if (statusLabel === 'Ready') progressPct = 100;
  } else if (state.gemma_status && typeof state.gemma_status === 'object') {
    if (state.gemma_status.Downloading) {
      isDownloading = true;
      const dl = state.gemma_status.Downloading;
      const got = Number(dl.downloaded_bytes ?? dl.bytes_downloaded ?? 0);
      const tot = Math.max(1, Number(dl.total_bytes || state.required_bytes || 1503238553));
      progressPct = Math.min(100, Math.round((got / tot) * 100));
      statusLabel = `Downloading (${progressPct}% · ${(got / (1024 ** 2)).toFixed(1)} MB)`;
    } else {
      statusLabel = JSON.stringify(state.gemma_status);
    }
  }

  container.innerHTML = `
    <div style="margin-bottom:16px;">
      ${createTutorialIntroSvgMarkup({ isHero: true, id: 'onboardingTutorialHero' })}
    </div>
    <div class="view-grid-2">
      <section class="glass-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Welcome to GhostShell</h2>
            <p class="section-desc">Desktop companions that walk, play and chat — powered by a fast shared engine and optional on-device AI.</p>
          </div>
          <span class="pill-badge ${state.onboarding_completed ? 'emerald' : 'amber'}">
            ${state.onboarding_completed ? 'Ready' : 'First Launch'}
          </span>
        </div>

        <div class="kv-row">
          <span>Model Footprint</span>
          <span class="mono-val">${escapeHtml(state.model_label)}</span>
        </div>
        <div class="kv-row">
          <span>OS Disk Space Check</span>
          <span class="mono-val">${escapeHtml(state.storage_indicator)} (${gbFree} GB free / ${gbReq} GB req)</span>
        </div>
        ${osStats ? `
          <div class="kv-row">
            <span>Host Hardware</span>
            <span class="mono-val">${osStats.cpu_cores} Threads · ${osStats.os_ram_free_gb.toFixed(1)} GB / ${osStats.os_ram_total_gb.toFixed(1)} GB RAM Free</span>
          </div>
        ` : ''}
        <div class="kv-row">
          <span>Current Weights Status</span>
          <span class="mono-val">${escapeHtml(statusLabel)}</span>
        </div>

        <div style="margin:12px 0;">
          <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--text-secondary);margin-bottom:5px;">
            <span>Streaming SHA-256 Verified Weights Progress</span>
            <span class="mono-val">${progressPct}%</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${progressPct}%;"></div>
          </div>
        </div>

        <label style="display:flex;align-items:center;gap:10px;margin:14px 0;cursor:pointer;font-size:13.5px;">
          <input type="checkbox" id="gemma-optin-check" ${state.download_gemma_checked ? 'checked' : ''} />
          <span>Opt-in to download Local Gemma (~1.50 GB Q4_K_M) for private zero-API chat</span>
        </label>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">
          <div>
            <label style="display:block;font-size:12px;color:var(--text-secondary);margin-bottom:6px;">Local Runtime Backend</label>
            <select id="gemma-runtime-select" class="glass-select">
              <option value="DesktopGguf" ${state.selected_runtime === 'DesktopGguf' ? 'selected' : ''}>Desktop GGUF (AVX2 / CUDA / Vulkan)</option>
              <option value="MobileRuntime" ${state.selected_runtime === 'MobileRuntime' ? 'selected' : ''}>Mobile LiteRT / MediaPipe GenAI</option>
            </select>
          </div>
          <div>
            <label style="display:block;font-size:12px;color:var(--text-secondary);margin-bottom:6px;">Optional Mirror URL / Local GGUF Path</label>
            <input id="gemma-source-input" class="glass-input" placeholder="Leave blank for default verified stream" value="${escapeHtml(state.weights_path || '')}" />
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:10px;">
          <button class="btn btn-primary" id="btn-onboard-complete">${icon('check', 15)} Complete Setup</button>
          <button class="btn btn-subtle" id="btn-onboard-skip">Skip (available anytime in Settings)</button>
          <button class="btn" id="btn-onboard-download">${icon('download', 15)} Start Verified Download</button>
          ${isDownloading ? `<button class="btn btn-danger" id="btn-onboard-cancel">${icon('close', 14)} Cancel Stream</button>` : ''}
          <button class="btn btn-subtle" id="btn-onboard-verify">Mark SHA-256 Verified</button>
          <button class="btn btn-danger" id="btn-onboard-remove">${icon('trash', 15)} Remove Weights</button>
        </div>

        <div class="hover-reveal" style="margin-top:14px;font-size:12px;color:var(--text-secondary);">
          Unchecked by default: static phrases, cloud API providers, and Antigravity agent takeover work immediately with 0 MB extra download.
        </div>
      </section>

      <section class="glass-card">
        <div class="section-header">
          <div>
            <h2 class="section-title">What you get</h2>
            <p class="section-desc">The same companions, physics and behaviors on desktop and Android.</p>
          </div>
          <span class="pill-badge">52 Shells · 10 Crates</span>
        </div>
        <div class="kv-row"><span>Snapshot Layout</span><span class="mono-val">64 Bytes Cache-Line Aligned</span></div>
        <div class="kv-row"><span>Control Lease Hierarchy</span><span class="mono-val">Autonomous &lt; Scheduled &lt; Antigravity &lt; UserGrab</span></div>
        <div class="kv-row"><span>Foveated Spatial Rings</span><span class="mono-val">48px / 160px / 320px / 640px</span></div>
        <div class="kv-row"><span>Notification Snooze Curve</span><span class="mono-val">min(300s, 5s &times; 2^k)</span></div>
        <div class="kv-row"><span>UI Surface Policy</span><span class="mono-val">Zero Borders + 8 Liquid-Glass Themes</span></div>
        <div class="kv-row"><span>GenUI Widget Lookup</span><span class="mono-val">&lt; 0.2ms WyHash + 128d Cosine</span></div>
      </section>
    </div>
  `;

  container.querySelector('#gemma-optin-check').addEventListener('change', async (e) => {
    await callRpc('onboarding.update', { download_checked: e.target.checked });
    showToast(`Local Gemma opt-in ${e.target.checked ? 'enabled' : 'disabled (zero-download)'}`);
    await renderOnboardingView(container, cleanupRef, ctx);
  });

  container.querySelector('#gemma-runtime-select').addEventListener('change', async (e) => {
    await callRpc('onboarding.update', { runtime: e.target.value });
    showToast(`Runtime target switched to ${e.target.value}`);
  });

  container.querySelector('#btn-onboard-complete').addEventListener('click', async () => {
    await callRpc('onboarding.update', { action: 'complete' });
    showToast('Onboarding completed — all 52 shells unlocked');
    if (typeof ctx.navigateTo === 'function') {
      await ctx.navigateTo('wardrobe');
    } else {
      await renderOnboardingView(container, cleanupRef, ctx);
    }
  });

  container.querySelector('#btn-onboard-skip').addEventListener('click', async () => {
    await callRpc('onboarding.update', { download_checked: false, action: 'skip' });
    showToast('Skipped Local Gemma download — available anytime in Settings');
    if (typeof ctx.navigateTo === 'function') {
      await ctx.navigateTo('wardrobe');
    } else {
      await renderOnboardingView(container, cleanupRef, ctx);
    }
  });

  const heroEl = container.querySelector('#onboardingTutorialHero');
  const heroCtrl = heroEl ? new TutorialIntroController(heroEl) : null;

  if (cleanupRef && typeof cleanupRef.current === 'function') {
    cleanupRef.current();
    cleanupRef.current = null;
  }
  if (cleanupRef && heroCtrl) {
    cleanupRef.current = () => heroCtrl.destroy();
  }

  if (isDownloading) {
    const pollTimer = setInterval(async () => {
      try {
        const next = await callRpc('onboarding.get_state', {});
        const stillDl = Boolean(next?.gemma_status && typeof next.gemma_status === 'object' && next.gemma_status.Downloading);
        if (stillDl) {
          const dl = next.gemma_status.Downloading;
          const got = Number(dl.downloaded_bytes ?? dl.bytes_downloaded ?? 0);
          const tot = Math.max(1, Number(dl.total_bytes || next.required_bytes || 1503238553));
          const pct = Math.min(100, Math.round((got / tot) * 100));
          const fill = container.querySelector('.progress-fill');
          if (fill) fill.style.width = `${pct}%`;
        } else {
          clearInterval(pollTimer);
          await renderOnboardingView(container, cleanupRef, ctx);
        }
      } catch (_) {}
    }, 400);
    if (pollTimer && typeof pollTimer.unref === 'function') {
      pollTimer.unref();
    }
    if (cleanupRef) {
      cleanupRef.current = () => clearInterval(pollTimer);
    }
  }

  container.querySelector('#btn-onboard-download').addEventListener('click', async () => {
    const src = (container.querySelector('#gemma-source-input')?.value || '').trim();
    const payload = { action: 'start_download', async_download: true };
    if (src.startsWith('http://') || src.startsWith('https://')) {
      payload.download_url = src;
    } else if (src) {
      payload.source_file = src;
      payload.async_download = false;
    }
    await callRpc('onboarding.update', payload);
    showToast('Started resumable SHA-256 verified Gemma 2 2B Q4_K_M stream');
    await renderOnboardingView(container, cleanupRef, ctx);
  });

  container.querySelector('#btn-onboard-cancel')?.addEventListener('click', async () => {
    await callRpc('onboarding.update', { action: 'cancel_download' });
    showToast('Cancelled active Gemma download stream');
    await renderOnboardingView(container, cleanupRef, ctx);
  });

  container.querySelector('#btn-onboard-verify').addEventListener('click', async () => {
    try {
      const src = (container.querySelector('#gemma-source-input')?.value || '').trim();
      const fileArg = src && !src.startsWith('http://') && !src.startsWith('https://') ? src : undefined;
      const verifyRes = await callRpc('onboarding.update', {
        action: 'verify_file',
        file_path: fileArg,
      });
      if (!verifyRes?.verify_result?.verified) {
        showToast(verifyRes?.verify_result?.error || 'Local GGUF weights not found on disk — download or specify path first.');
      } else {
        showToast(`Verified local GGUF SHA-256: ${String(verifyRes.verify_result.sha256 || '').slice(0, 12)}...`);
      }
      await renderOnboardingView(container, cleanupRef, ctx);
    } catch (err) {
      showToast(err.message || 'Verification failed');
    }
  });

  container.querySelector('#btn-onboard-remove').addEventListener('click', async () => {
    await callRpc('onboarding.update', { action: 'remove' });
    showToast('Removed Local Gemma weights & reset opt-in checkbox');
    await renderOnboardingView(container, cleanupRef, ctx);
  });
}
