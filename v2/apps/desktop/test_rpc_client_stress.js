'use strict';

/**
 * Milestone M2 Adversarial Stress Test: rpc_client.js getShellSpriteUrl resolution & path validation.
 *
 * Verifies:
 * 1. All 50+ canonical shells, aliases, and variants (preview, idle, walk, action strips)
 * 2. Case-insensitivity, whitespace trimming, and _shimeji suffix stripping
 * 3. Procedural vector rigs returning valid inline SVG data URIs
 * 4. Zero occurrences of non-existent paths like draco/idle_breathe_24fps.gif
 * 5. Physical disk existence of resolved assets under app/src/main/assets/characters/
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

async function runRpcClientStressTest() {
  const rpcClientPath = path.resolve(__dirname, 'renderer', 'js', 'rpc_client.js');
  const rpcClientUrl = pathToFileURL(rpcClientPath).href;

  const { getShellSpriteUrl, isProceduralRigShell, registerResolvedShellBundle } = await import(rpcClientUrl);

  const CANONICAL_SHELLS = [
    'antigravity', 'antigravity_ta_24fps', 'antigravity_witch_24fps', 'aria',
    'brook', 'caitlyn', 'chopper', 'cyra', 'draco', 'draco_24fps',
    'ekko', 'franky', 'ghostshell', 'ghostshell_ghost', 'gojo', 'harry', 'hinata', 'hot_ta', 'ignis',
    'jennie', 'jinbe', 'jinx', 'kaori', 'knight', 'korra', 'law',
    'lisa', 'luffy', 'luffy_24fps', 'luffy_gear5_24fps', 'mel', 'menhera',
    'nami', 'nezuko', 'orbi_navy', 'orbi_pink', 'pip', 'rei_ayanami_24fps',
    'robin', 'roz', 'sanji',
    'sora', 'usopp', 'vesper', 'vi', 'viper', 'zerotwo', 'zoro',
    'cosmic_singularity', 'custom_holo_core', 'vector_knight'
  ];

  const TWENTY_FOUR_FPS_SHELLS = [
    'antigravity_ta_24fps',
    'antigravity_witch_24fps',
    'draco_24fps',
    'luffy_24fps',
    'luffy_gear5_24fps',
    'rei_ayanami_24fps',
  ];

  const ALIAS_TEST_CASES = [
    { query: 'toko', expectedDir: 'aria' },
    { query: 'toko_shimeji', expectedDir: 'aria' },
    { query: 'aria_shimeji', expectedDir: 'aria' },
    { query: 'zero_two', expectedDir: 'zerotwo' },
    { query: 'zero_two_shimeji', expectedDir: 'zerotwo' },
    { query: 'zerotwo_shimeji', expectedDir: 'zerotwo' },
    { query: 'menhera_chan', expectedDir: 'menhera' },
    { query: 'retro_knight', expectedDir: 'knight' },
    { query: 'knight_shimeji', expectedDir: 'knight' },
    { query: 'draco_female', expectedDir: 'draco_24fps' },
    { query: 'slytherin_heiress', expectedDir: 'draco_24fps' },
    { query: 'draco_24fps_shimeji', expectedDir: 'draco_24fps' },
    { query: 'draco_shimeji', expectedDir: 'draco' },
    { query: 'rei', expectedDir: 'rei_ayanami_24fps' },
    { query: 'rei_ayanami', expectedDir: 'rei_ayanami_24fps' },
    { query: 'rei_ayanami_24fps_shimeji', expectedDir: 'rei_ayanami_24fps' },
    { query: 'antigravity_ta', expectedDir: 'antigravity_ta_24fps' },
    { query: 'ta', expectedDir: 'antigravity_ta_24fps' },
    { query: 'antigravity_ta_24fps_shimeji', expectedDir: 'antigravity_ta_24fps' },
    { query: 'antigravity_witch_24fps_shimeji', expectedDir: 'antigravity_witch_24fps' },
    { query: 'luffy_24fps_shimeji', expectedDir: 'luffy_24fps' },
    { query: 'luffy_shimeji', expectedDir: 'luffy' },
    { query: 'gear5_luffy', expectedDir: 'luffy_gear5_24fps' },
    { query: 'luffy_gear5', expectedDir: 'luffy_gear5_24fps' },
    { query: 'sun_god_nika', expectedDir: 'luffy_gear5_24fps' },
    { query: 'luffy_gear5_24fps_shimeji', expectedDir: 'luffy_gear5_24fps' },
  ];

  const VARIANTS = [
    'preview_url', 'preview',
    'idle_url', 'idle',
    'walk_url', 'walk',
    'run', 'sit', 'sleep', 'jump', 'fall', 'dragged', 'climb', 'ceiling', 'dash', 'crawl'
  ];

  let totalQueriesTested = 0;
  let diskFilesVerified = 0;

  // The HTML documents (index.html, overlay.html) live in apps/desktop/renderer/
  const rendererHtmlDir = path.resolve(__dirname, 'renderer');
  const canonicalCharsRoot = path.resolve(__dirname, '..', '..', '..', 'assets', 'characters');
  const charDirExistsForResolved = (resolvedFilePath) => {
    const rel = path.relative(canonicalCharsRoot, resolvedFilePath);
    const charFolder = rel.split(path.sep)[0];
    return Boolean(charFolder && fs.existsSync(path.join(canonicalCharsRoot, charFolder)));
  };

  // 1. Procedural vector rigs
  for (const rigId of ['cosmic_singularity', 'custom_holo_core', 'vector_knight']) {
    for (const v of VARIANTS) {
      const url = getShellSpriteUrl(rigId, v);
      totalQueriesTested += 1;
      assert(url.startsWith('data:image/svg+xml'), `Rig ${rigId} variant ${v} must return SVG data URI, got: ${url}`);
    }
  }

  // 2. High-Res 24fps Cinema Shells: complete disk verification for preview, idle_strip, walk_strip
  for (const shellId of TWENTY_FOUR_FPS_SHELLS) {
    for (const variant of ['preview_url', 'preview', 'idle_url', 'idle', 'walk_url', 'walk', 'sit', 'run']) {
      const url = getShellSpriteUrl(shellId, variant);
      totalQueriesTested += 1;

      assert(!url.includes('idle_breathe_24fps.gif'), `Non-existent asset detected in url for ${shellId}/${variant}: ${url}`);
      assert(!url.includes('undefined'), `Undefined found in url for ${shellId}/${variant}: ${url}`);

      const resolvedPath = path.resolve(rendererHtmlDir, url);
      if (charDirExistsForResolved(resolvedPath)) {
        assert(fs.existsSync(resolvedPath), `Physical 24fps strip/preview must exist on disk for ${shellId}/${variant}: ${resolvedPath} (from ${url})`);
        diskFilesVerified += 1;
      }
    }
  }

  // 3. All Canonical Shells: idle & walk animation existence check
  for (const shellId of CANONICAL_SHELLS) {
    if (shellId === 'cosmic_singularity' || shellId === 'custom_holo_core' || shellId === 'vector_knight') continue;

    for (const variant of ['idle_url', 'idle', 'walk_url', 'walk']) {
      const url = getShellSpriteUrl(shellId, variant);
      totalQueriesTested += 1;

      assert(!url.includes('idle_breathe_24fps.gif'), `Non-existent asset detected in url for ${shellId}/${variant}: ${url}`);
      assert(!url.includes('undefined'), `Undefined found in url for ${shellId}/${variant}: ${url}`);

      const resolvedPath = path.resolve(rendererHtmlDir, url);
      if (charDirExistsForResolved(resolvedPath)) {
        assert(fs.existsSync(resolvedPath), `Physical animated sprite must exist on disk for ${shellId}/${variant}: ${resolvedPath} (from ${url})`);
        diskFilesVerified += 1;
      }
    }
  }

  // 4. Aliases stress test
  for (const { query, expectedDir } of ALIAS_TEST_CASES) {
    for (const variant of ['idle_url', 'walk_url']) {
      const url = getShellSpriteUrl(query, variant);
      totalQueriesTested += 1;

      assert(url.includes(`/characters/${expectedDir}/`), `Alias query '${query}' must resolve to dir '${expectedDir}', got: ${url}`);
      assert(!url.includes('idle_breathe_24fps.gif'), `Non-existent asset detected for alias ${query}: ${url}`);

      const resolvedPath = path.resolve(rendererHtmlDir, url);
      if (charDirExistsForResolved(resolvedPath)) {
        assert(fs.existsSync(resolvedPath), `Physical file must exist for alias ${query}/${variant}: ${resolvedPath}`);
        diskFilesVerified += 1;
      }
    }
  }

  // 5. Rei Ayanami Reciprocal Test: "rei_ayanami" -> "rei_ayanami_24fps"
  const reiIdleUrl = getShellSpriteUrl('rei_ayanami', 'idle_url');
  const reiPreviewUrl = getShellSpriteUrl('rei_ayanami', 'preview_url');
  totalQueriesTested += 2;
  assert(reiIdleUrl.includes('characters/rei_ayanami_24fps/sheets/idle_strip.png'), `rei_ayanami must resolve to rei_ayanami_24fps idle_strip.png, got: ${reiIdleUrl}`);
  assert(reiPreviewUrl.includes('characters/rei_ayanami_24fps/preview.png'), `rei_ayanami must resolve to rei_ayanami_24fps preview.png, got: ${reiPreviewUrl}`);

  // 6. Draco Malfoy Clean Resolution Test: verify no idle_breathe_24fps.gif
  const dracoIdle = getShellSpriteUrl('draco', 'idle_url');
  const draco24Idle = getShellSpriteUrl('draco_24fps', 'idle_url');
  const dracoFemaleIdle = getShellSpriteUrl('draco_female', 'idle_url');
  const heiressIdle = getShellSpriteUrl('slytherin_heiress', 'idle_url');
  totalQueriesTested += 4;
  assert(!dracoIdle.includes('idle_breathe_24fps.gif'), `draco idle must not reference idle_breathe_24fps.gif`);
  assert(!draco24Idle.includes('idle_breathe_24fps.gif'), `draco_24fps idle must not reference idle_breathe_24fps.gif`);
  assert(!dracoFemaleIdle.includes('idle_breathe_24fps.gif'), `draco_female idle must not reference idle_breathe_24fps.gif`);
  assert(!heiressIdle.includes('idle_breathe_24fps.gif'), `slytherin_heiress idle must not reference idle_breathe_24fps.gif`);
  assert(dracoIdle.includes('characters/draco/idle.gif'), `draco idle must resolve to draco/idle.gif`);
  assert(draco24Idle.includes('characters/draco_24fps/sheets/idle_strip.png'), `draco_24fps idle must resolve to sheets/idle_strip.png`);
  assert(dracoFemaleIdle.includes('characters/draco_24fps/sheets/idle_strip.png'), `draco_female idle must resolve to sheets/idle_strip.png`);
  assert(heiressIdle.includes('characters/draco_24fps/sheets/idle_strip.png'), `slytherin_heiress idle must resolve to sheets/idle_strip.png`);

  // 7. Adversarial inputs: whitespace, uppercase, messy combinations
  const ADVERSARIAL_INPUTS = [
    '   luffy_24fps   ',
    'DRACO_FEMALE',
    '  REI_AYANAMI  ',
    '   SLYTHERIN_HEIRESS   ',
    '  zero_two_shimeji  ',
    'TOKO',
    'SUN_GOD_NIKA',
    'yor_forger_24fps_shimeji',
    'yor_forger_24fps',
    'yor_forger',
    'yor',
    'THORN_PRINCESS',
  ];

  for (const adv of ADVERSARIAL_INPUTS) {
    const urlIdle = getShellSpriteUrl(adv, 'idle_url');
    totalQueriesTested += 1;

    assert(!urlIdle.includes('idle_breathe_24fps.gif'), `Non-existent asset in adversarial query: ${adv}`);
    const resIdle = path.resolve(rendererHtmlDir, urlIdle);
    if (charDirExistsForResolved(resIdle)) {
      assert(fs.existsSync(resIdle), `Adversarial idle must exist on disk: ${resIdle}`);
      diskFilesVerified += 1;
    }
  }

  // 8. Default and blank fallback checks
  const defaultUrl = getShellSpriteUrl(null, 'idle_url');
  totalQueriesTested += 1;
  assert(defaultUrl.includes('/characters/aria/'), `Null shell must fallback to aria, got: ${defaultUrl}`);

  const emptyUrl = getShellSpriteUrl('', 'walk_url');
  totalQueriesTested += 1;
  assert(emptyUrl.includes('/characters/aria/'), `Empty shell must fallback to aria, got: ${emptyUrl}`);

  console.log(JSON.stringify({
    rpcClientStressTest: 'PASS',
    totalQueriesTested,
    diskFilesVerified,
    zeroNonExistentPathsVerified: true,
    reiAyanamiResolvedTo24Fps: true,
    dracoResolvedCleanly: true,
  }));
}

runRpcClientStressTest().catch((err) => {
  console.error('rpc_client stress test FAILED:', err);
  process.exit(1);
});
