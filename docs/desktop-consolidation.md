# One GhostShell desktop app

Updated 19 December 2026

**macOS and Windows share one Electron app.** Deploy, Shelldex, Chat, Labs, Atelier and Settings live in it. Android and iOS remain separate mobile apps. The second desktop renderer, its Windows launcher, build targets and dedicated test harnesses have been retired. The Rust engine and agent bridge remain in use.

## What runs today

| Entry | What it actually opens |
| --- | --- |
| `npm --prefix apps/desktop start` or `python3 scripts/dev.py run` | [Electron host](../apps/desktop/main.js), [main window](../desktop_electron/renderer/index.html) and [floating overlay](../desktop_electron/renderer/overlay.html). Windows mode `desktop` and older `v1` launchers reach the same host. |
| [desktop_electron](../desktop_electron/main.js) | The compatibility entry forwards to the host above. This folder still owns the renderer, preload, dependency lock, local agent window, tests and Studio code. The Mac launcher examined in this checkout uses that entry. |
| [GhostShell Agent](../desktop_electron/agent.cjs) | A coding agent can own one companion in a separate window. Keep that small entry point independent of the user's app session. |

The [desktop tests](../desktop_electron/tests/) exercise the same renderer. The [placement checks](../desktop_electron/tests/test_overlay_bounds.js) cover 108 combinations of viewport, scale and position. [Icon and media checks](../desktop_electron/tests/icon_motion.js) run in Electron. The [optional Chrome integration](action-direction.md#page-access) has its own directory.

## Feature audit

The old UI is gone. No old profile has been imported. **Open gaps** include dollar budgets, local model setup, per-shell chat history, inherited settings, custom proximity rules and explicit page routes. The table records where to add them and how to verify them. Some features already have an equivalent in the app.

| Former feature | Destination in the current app | What to verify |
| --- | --- | --- |
| Home and Wardrobe | **Deploy and Shelldex** already cover picking, previewing, card details, deployment and recall. Keep the existing main navigation and shared card. | Match the same IDs, aliases, forms, installed packs, card serials, active selection and deployments against saved data from the former client. A roster count alone can hide missing editions. |
| Add-ons and Create companion | **Shelldex** for applying actions, recipes, behavior packs and character cards. **Atelier** for composing an edition from them. | Reopen a composed shell with the same assets, metadata and action assignments. Exercise existing strip and GIF imports in a draft. Never turn a quick preview into an approved edition. |
| AI and models | **Settings → AI & memory**. The main app has model selection, a Gemini key and hourly background limits. Add provider setup, model refresh, usage, credit sync and the USD ledger. | The cap needs enforcement in the request path. Test zero balance, concurrent requests, failure, refund, restart and offline fallback with synthetic responses. An hourly limit alone cannot enforce a dollar cap. |
| Setup guide | **Settings → AI & memory** with an optional setup step. Preserve local Gemma disk checks, runtime choice, download, cancellation, verification and removal. | A user can skip setup, cancel and recover a partial download, verify a file and see which runtime actually answered. Keep downloads opt-in. |
| Behaviors | **Deploy → Swarm** for crew formations and pair controls. **Settings → Behavior** for proximity rules, targets and dialogue variables. **Character card** for names and personality. | The primary already has group play, relationships, foraging and a leaderboard. Test custom rules on one shell, several and all, per-person nicknames, saved dialogue, twin and crew presets, collisions and user interruption. |
| Desktop stage | **Deploy and floating overlay**. Preserve the reference client's view of live desktop companions and single owner of simulation updates. | Opening a monitor must not double the simulation speed. Test hide, show, ownership transfer, late replies and recovery. Preserve the primary's multiple displays, pointer handling, quiet controls and window movement safeguards. |
| Window and page routes | **Overlay menu**. The main app already climbs, perches and reads [optional page geometry](../apps/desktop/host/component_surfaces.js). Carry over explicit left/right climbs and a user-triggered sequence of page jumps. | Test window moves and closes, occlusion, stale geometry, scrolling and drag interruption. Check the [Chrome registration](../integrations/chrome/register_chrome.js) after moving a checkout. |
| Chat | **Chat** already has drafts, mentions, commands, files, voice, screen controls and stop. Bring over per-shell history, message deletion and compatible transcription choices. | Test two shells across a restart, deletion of one message, cancel during dictation, late results and denied permissions. Don't restore an active capture session from a saved preference. |
| Settings | **Settings and character card**. Preserve resolved system, default, main and individual companion values, including speech, visual quality, physics, performance and theme choices. | Compare effective values and their sources. Edit one companion without changing another, clear the override and confirm inheritance after restart. |
| Studio | **Atelier** owns design, import and production. **Labs** owns playback, the action bench, telemetry, hitboxes, recent issues and diagnostics. Keep GenUI lookup and cache tests in development tools. | Verify existing authored artwork, frame order, anchors, durations, preview and error recovery. Route imported work through normal review. Preserve old custom assets for reading. |
| [Connected tools](../v2/plugins/ghostnshell-agy-bridge/) | **Settings** for external connectors and consent. **Labs** for diagnostics. Maintain the existing local agent contract alongside the advanced bridge. | Compare both tool lists and semantics. Verify control leases and release, manual drag taking priority, names, state, checkpoints, external connector failures and cancellation. Never enable external tools merely because an old profile listed them. |

### Atelier stays together

[Shell Atelier](../desktop_electron/renderer/studio.html) contains Shell Design, Look Book, Turnaround, ShellLoom, Shell Review and Shell Binder. Its [desktop jobs](../desktop_electron/atelier_jobs.js), [production builder](../tools/atelier/build.cjs), [review state](../desktop_electron/renderer/studio/production.js) and [installer](../desktop_electron/atelier_install.js) support the same workflow. Keep the current Codex, Antigravity, local harness and image API options, reference hashes, 1×–5× settings, action overrides, review decisions, versions and installations. The retired four-step upload wizard covered a small part of that workflow.

The [source verifier](../tools/atelier/verify-source.cjs) checks specific file paths and hashes. Several of those files were changing during the audit. Preserve the signed-off revision with its plans. Review new work as a separate revision before relocating these files.

## What is in packages

Seven files form four reusable libraries. Each can load without launching Electron.

| Library | Contents | The host still owns |
| --- | --- | --- |
| [shell-card](../packages/shell-card/) | `prints.js` maps editions to artwork and diorama layers. `serials.json` reserves card numbers. `catalog.cjs` builds card metadata. `panorama.js` controls clip order and detail priorities. | Rendering the card, gestures and actions. Mobile consumes generated data. |
| [pack-format](../packages/pack-format/index.js) | Reads manifests, clips, poses, timing, transitions, motion variants and sequences. | Locating and installing actual packs. |
| [shelldex](../packages/shelldex/index.js) | Checks registries, reads and saves catalog snapshots, pulls releases and verifies download counts. | Downloads, installation, cache and presentation. |
| [agent](../packages/agent/protocol.cjs) | Seven MCP tools and JSON-RPC argument validation. | Running the agent process and its companion window. |

## Remaining migration work

1. **Protect saved work first.** Build a read-only comparison of [alternate state](../engine/crates/ghostnshell-ffi/src/host_runtime/persistence.rs), `settings_cascade_v2.json`, `studio_shells/` and imported packs against the primary profile. Map IDs and slugs explicitly. Preserve overrides, chat, rule targets, model choices, budget balances, custom shells and checkpoints. Exclude credentials from reports. Preserve the main app's `desktop_settings.json`, active selection, Atelier storage, versions and IndexedDB artwork. Try the import twice on disposable profiles and confirm the second pass is a no-op.
2. **Keep one simulation and one authority for each setting.** Main uses [native Rust sessions](../desktop_electron/companion_runtime.cjs) and WebAssembly motion. The retired client used [host_bridge](../engine/bridges/host_bridge.rs). Reuse the Rust functions behind the needed operations. Keep protocol compatibility for existing clients. Moving the views alone would leave their controls disconnected.
3. **Port by feature.** Start with settings and budget enforcement, then chat history, rules and add-ons. Follow with live observation, explicit routes and external tools. Exercise the checks in the table for each feature. Keep existing Atelier approval and install boundaries.
4. **Validate saved data separately.** Exercise imports against a disposable copy before enabling them in a real profile. Keep old settings and custom shells recoverable. Leave the shortcut and the production paths under `desktop_electron/` intact.

## Checks

Use the [repository checks](repository-migration.md#4-regression-checks) plus the following focused checks when changing launch paths or packaging.

```sh
python3 -m unittest discover -s tests -p test_desktop_launch.py
npm --prefix desktop_electron run test:workspace
npm --prefix desktop_electron run test:workspace -- --packs-only
node --test desktop_electron/tests/test_atelier_production.js desktop_electron/tests/test_shell_studio.js desktop_electron/tests/test_shell_loom.js
node tests/portable-desktop.cjs dist
```
