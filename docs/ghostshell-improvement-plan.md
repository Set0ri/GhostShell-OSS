# GhostShell OSS · Engineering and design plan

Base commit `2fa6bea8` on `main`. This review covers the legacy Electron and Android apps, the v2 desktop and Android apps, the Rust runtime, the Shell UI rig, UAP and the Python pipeline. The separate desktop development branch is outside this patch.

The [companion reliability milestone](companion-reliability.md) records the revised delivery order, implementation evidence and remaining rollout checks. The counts below describe the original refactor checkpoint.

## Decision

Keep each shipping client working. Move one shared behavior at a time behind the existing interfaces. Start with the action catalog because the same shell names, frame choices and fallbacks occur in several clients. Keep each old reader available until the replacement matches its outputs. Never treat a reduction in line count as evidence of parity.

| Scope | Before | After | Difference |
| --- | ---: | ---: | ---: |
| Source outside dedicated test files | 244,070 | 236,923 | −7,147 (2.93%) |
| Dedicated test files | 74,415 | 74,479 | +64 |
| All counted source | 318,485 | 311,402 | −7,083 |
| Legacy Android outside dedicated tests | 50,324 | 43,627 | −6,697 (13.31%) |
| v2 desktop and Shell UI rig combined outside dedicated tests | 42,943 | 42,445 | −498 |

Counts include physical source lines, comments, blanks, build scripts, styles and embedded tests. File paths classify dedicated tests, so some Rust tests count in the first row. Counts exclude images, binary artifacts, data files, dependency lockfiles and prose. All new source files are included. The baseline had 110 redundant lines in byte-identical whole files, including two separate build wrappers. Most repetition is inside files or across platform implementations.

A 100× reduction would leave 2,441 lines outside dedicated tests. The unchanged legacy desktop alone has 59,916. Achieving the requested scale would require replacing products or moving their source elsewhere. This patch keeps existing entry points, assets and supported hosts. Report total source, maintained source, tests, dependencies, package bytes and latency separately for each future change.

## What changed

| Area | Result in this patch |
| --- | --- |
| Android actions | Shared three atlas mapper families across 23 mapper objects. Thirteen common actions now own their cell indices and timing. Shell names, text, special sequences, paths and fallback choices stay explicit. |
| Animation creation | Scan the alpha plane directly. Clip each frame into its final strip cell, preserve transparent-pixel semantics and avoid an intermediate blank canvas. Keep the original frames available for review. |
| Playback and Shell UI | Reuse resolved strip timing until an image or timing hint changes. Share one geometry module between desktop and rig, retaining their different hover dimensions. Wait for the native bridge at startup before choosing fallback. |
| Engine and groups | Reuse perception buffers across actors within a tick. Skip scans for shells without matching enabled custom rules. Keep action order and cooldown lengths. Reserve a group cooldown with one map lookup. Resolve sprite roots once per lookup and recognize nested repository launches. |
| Models and voice | Share catalog construction across RPC paths. Resolve the provider and model defaults in Rust. Persist an optional preference, retain per-companion settings and clear the preference on key removal. Debounce microphone permission, release acquired media on failure and deliver a last result after Stop once. |
| Maintenance | Remove ten unused Rust dependency declarations and move two test-only dependencies into development. Read macOS process counters. Refresh 63 asset hash and size records without changing art, attribution or licenses. Keep 51 bundled packs tracked and new local imports ignored. |

## Design direction

The companion is the primary interface. At rest, show the character and a quiet status indicator only when attention is required. One click should open a nearby action wing with Talk, Actions and Pause. Typing should focus the composer without moving the character. Preserve the draft when dragging or changing focus. Escape should close one layer and restore focus. Keep group actions visibly distinct from actions for one companion.

Use the hub for setup, the collection and detailed controls. A first session should let someone choose a shell, try one action and send a local message before configuring a provider. In settings, show the active chat route, selected model, remaining spend and local fallback in plain language. Use semantic theme colors, readable text, a visible focus state, labels alongside color, no decorative borders, and a reduced-motion option. Keep the current palette choices.

Only the models and spending view received a full visual redesign in this patch. Placement logic is shared. The proposed home, collection, voice and group interactions below still need design and device review.

## Delivery order

Targets in this section are proposed release criteria. Establish baselines on named devices before adopting them as performance budgets.

### 1 · Freeze contracts and protect user data

- **Backend** · Record versioned request and response fixtures for `v2/crates/ghostnshell-ffi/src/host_runtime`, including the rig fallback. Compare snapshots, item IDs, per-shell settings, unknown RPC errors, refund paths and state after restart. Keep blocking network work outside the engine lock. Verify pending replies cannot target a despawned or replaced companion.
- **Models and keys** · The host still serializes API keys in saved application state. Masking the field protects display only. Migrate through a platform storage adapter with OS-backed protection on each supported host. Write and read back before replacing a saved value with a reference. Keep legacy reading and a recoverable migration path until verified. Use synthetic credentials to test restart, removal, cancellation, unavailable storage, invalid credentials, provider timeout and a zero cap. Check diagnostics and exports for accidental inclusion.
- **Verification** · Run each client with no key, one key, two configured providers and an unavailable provider. Assert an explicit model or compatible companion override wins, a saved provider is honored and the original local path works. An offline chat setting and microphone privacy need separate explanations. Do not promise that a zero spending cap disables every network call.
- **Exit** · Existing state reopens. A failed upgrade is recoverable. No key value appears in renderer responses or test reports. The existing slow-chat test keeps each measured physics tick below 25 ms during the simulated 260 ms wait.

### 2 · Unify the action catalog and creation pipeline

- **Source of truth** · Start with `CompanionActionRegistry.kt`, desktop `shimeji_catalog.js`, `packs/registry.json` and v2 catalog readers. Build a versioned manifest for action ID, display text, exact source order, timing, facing, pivot, contact foot, frame bounds, fallback, loop policy and special cues. Keep localized text, unusual sequences and optional assets. Validate uniqueness and path resolution at build time.
- **Migration** · Run new and old readers side by side in CI. Move one atlas family, one named strip and a custom pack first. Compare resolved values for every shell, alias, missing action and unknown ID before removing a table. Include generated adapters in the line count. Cache immutable descriptors rather than rebuilding a list on each UI visit.
- **Creation** · Feed ShellLoom or UAP frames into the same validated strip format. Keep approved turnaround, ordered raw frames, alpha cutouts, packed cells and optional secondary motion as separate artifacts. Batch three or four drawings when generating. Check pose continuity at batch boundaries. Approve contact poses before generating the in-betweens.
- **Movement** · Mark left and right feet explicitly. Walk must alternate contacts, down, passing and up poses. Run must alternate the extended leg through takeoff, flight, landing and recovery, with opposing arm motion. Verify contact drift only while planted. Preserve vertical travel in flight. Check the wrap from last to first at normal speed and frame by frame.
- **Timing** · Twelve unique drawings on twos at 24 fps take one second. For two seconds, repeat that cycle twice or author 24 drawings. Keep exposure counts in the manifest so runtime and GIF export agree.
- **Exit** · Match action selections, anchors, timing and raw pixel hashes. Include a raw-versus-processed preview and measured planted-foot drift for each locomotion clip. Keep old import formats readable until the migration passes on desktop and Android.

### 3 · Render efficiently and make the interface predictable

- **Runtime** · Profile `sprite_strip_stepper.js`, the Rust animation crate and Android drawing separately. Test 1, 8, 32 and 64 actors at 60 and 120 Hz, cold start and warm playback. Record frame time percentiles, missed frames, decode cost, resident memory, GPU memory and energy. Reuse decoded sheets with a byte-bounded cache. Suspend hidden actors and resume by elapsed time. Invalidate on pack replacement, image load, scale or timing changes.
- **Shell UI** · Use `spatial_solver.js` for the action wing, speech, composer and keyboard-safe placement. Apply the same cases to Android. Keep the character visible near edges, coordinate competing bubbles and prioritize the active composer. Verify pointer pass-through, keyboard navigation, high contrast, screen readers, 200% zoom, high pixel density, virtual keyboards, every theme and reduced motion.
- **Frontend** · Consolidate shared UI tokens and icons before migrating panels. Keep Electron platform bindings separate. Move one view at a time from legacy desktop to v2, beginning with provider settings and collection previews. Compare all six legacy tabs, import and export, tray, menu, startup, shortcuts and persistence before retirement.
- **Exit** · No placement regressions across the rig matrix, no duplicate stepper loops and no blank frame on a warm action switch. Proposed targets on the reference machine are p95 frame time below 16.7 ms at 60 Hz and 8.3 ms at 120 Hz. Report the largest sustainable scene separately.

### 4 · Improve individual behavior, group behavior and voice

- **Individual AI** · Record deterministic traces of observation, eligible actions, chosen action, reason, cooldown and cost. Prioritize user input, snooze and Do Not Disturb. Bound memory and keep personality, idle cadence and tool permission independent. Replay sleep, drag, focus change, ignored conversation and offline recovery. Reject stale completions after an actor changes.
- **Group AI** · Keep local movement and social interactions independent of cloud availability. Use nearby candidates, a deterministic speaker queue and pair cooldowns. Let one actor answer unless a group reply is requested. Bound concurrent model requests and per-scene spend. Compare seeded traces for 1, 2, 8 and 32 agents, crowded edges, simultaneous reactions and a participant leaving. Check speaking fairness, repeated pairs, collision count, idle CPU and token use.
- **Voice** · Give users visible listening, transcribing, cancel and error states. Explain the active transcription route before capture. Bind transcripts to the starting companion, release capture on cancel, blur, failure and window close, and preserve typed drafts. Test native capture and browser fallback with real devices, changed inputs, late callbacks, permission denial and no microphone. Assert one intended transcript produces at most one chat dispatch.
- **Exit** · A paused actor remains quiet. Group chatter stays within the configured budget. No duplicate actions or cross-companion replies. Track p50 and p95 time from end of speech to first feedback separately from provider response time.

## Release and rollback

1. Run the behavioral fixtures on both sides of each migration and compare binaries or screenshots where relevant. Run local playback and live provider tests as separate jobs. Keep paid tests opt-in.
2. Build Android and signed desktop candidates on their target hosts. Reopen an existing profile, test a new profile and import a private pack under a unique slug. Confirm the intended 51 bundled slugs match Git and the registry.
3. Release a single area at a time. Hold a release on lost actions, missing packs, a second billable request, lost input, unbounded memory growth or a failed rollback. Revert the affected adapter or select the previous reader. Preserve user data and raw artwork.
4. Recount maintained lines and all generated source, then report measured performance on the same device. The largest remaining candidates are legacy desktop (59,916 lines), legacy Android (43,627) and v2 Android (25,954). Each figure measures the current implementation. Estimate removable code only after comparing supported behavior.
