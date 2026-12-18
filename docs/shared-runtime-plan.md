# One GhostShell runtime

## Runtime ownership

The shipping apps use the [Rust session and dispatcher](../v2/crates/ghostnshell-ffi/src/host_runtime/mod.rs). Each active device owns its state. No second desktop app or network service starts with GhostShell.

| Client | Rust entry point | Client responsibilities |
| --- | --- | --- |
| Windows and macOS | [Node-API session](../v2/crates/ghostnshell-ffi/src/napi_bindings.rs) in Electron main and the [motion module](../v2/crates/ghostnshell-core/src/motion.rs) compiled to WebAssembly | Pack and window observations, animation playback, scene timers, cancellable HTTP, permission checks and OS effects |
| Android | [JNI](../v2/crates/ghostnshell-ffi/src/jni_bindings.rs) with the Rust world and snapshot buffer | Compose, the overlay clock, device surfaces, permissions and credential vault |
| iOS | [C session](../v2/crates/ghostnshell-ffi/src/session.rs) and [stage motion](../v2/crates/ghostnshell-ffi/src/c_abi.rs) in the app's static library | SwiftUI, Apple model execution, ActivityKit and platform storage for intents |

### Motion

The [body director](../v2/crates/ghostnshell-ffi/src/host_runtime/body.rs) scores installed sequences and returns a time-bounded choice with cooldown memory. Motion follows the client's available surfaces. Android advances its native world. iOS samples a Rust travel path. Desktop calls the same Rust source compiled for the sandbox. The import-free module uses a six-number buffer for motion and a bounded message buffer for group decisions. It has no files, credentials, network or IPC. Copy results before dispatching events because another call can overwrite the buffer. The renderer starts clips, schedules the returned beats and cancels them when input or surface ownership changes.

### Group behavior

[Group planning](../v2/crates/ghostnshell-core/src/group.rs) reads the [scene catalog](../shared/behavior/groups.json). The native session exposes `runtime.group`. Desktop also compiles this planner into the local WebAssembly module so that steering and animation never wait on IPC. Every returned actor index addresses the observation that produced it. The client rechecks ownership before applying delayed results.

| Path | Decisions in Rust | Work on the device |
| --- | --- | --- |
| Nearby shells | Eligibility, nearest partner, response, facing, cooldowns and scene selection | Report installed roles, positions, current surface, drag, focus and privacy state |
| Desktop pairs and trios | Pair actions, counters, cast, story order, role cues, beats, encounter prediction and jump arcs | Measure clips, draw props and speech, apply cues and cancel timers on interruption |
| Desktop games | Participants, stack tiers, race speeds and winner, relay order, timing and direction | Attach sprites to carriers, start actions and schedule callbacks |
| Android games | The [native simulation](../v2/crates/ghostnshell-ffi/src/engine/group_motion.rs) owns the world, including courses, stack links, relay motion and interruptions. It shares the group size, heading, stack duration and beat with desktop. | Feed touch events and display snapshots |
| iOS stage | Body choice, travel and greeting decisions | SwiftUI tracks the in-app stage and plays the clips it has. Desktop-only scenes are not exposed on iOS. |

The compatibility harness in `v2/apps/desktop` and the visual test rig in `v2/apps/shell_ui_rig` are development tools. The Android 1.0 project was retired at the root. Both root Gradle launchers forward to `v2/apps/android`. Historical [desktop test references](../desktop_electron/tests/fixtures/android-v1/README.md) are excluded from packages. The old Android application ID was `com.ghostshell.app`. The shipping app retains `com.ghostnshell`. The change does not transfer private data between those two IDs.

### Provider decisions

[Provider policy](../v2/crates/ghostnshell-ai/src/companion.rs) selects routes, constructs requests and validates replies. [Offline dialogue](../v2/crates/ghostnshell-ai/src/dialogue.rs) uses the [authored catalog](../v2/crates/ghostnshell-ai/src/dialogue.json) with explicit observations and random draws. The desktop host attaches authentication only at dispatch and rechecks live-share grants before applying a response. Android uses the Rust AI and budget RPCs. iOS requests a local cue and runs the system model only when available and enabled. Remote replies cannot authorize moving a window.

### Persistence

[Profile storage](../v2/crates/ghostnshell-persistence/src/profile.rs) retains unknown settings and shares its private atomic writer with Android checkpoints. The desktop keeps `desktop_settings.json` and saves an exact `.pre-runtime.json` copy before a legacy migration. A malformed or externally changed file blocks writes. Close competing writers and reopen the profile before retrying. iOS imports legacy preferences into the first profile and persists changes in Application Support. System settings for widgets and intents stay accessible to the OS. Pack contents, credentials and existing install locations stay on the device.

### Building

Run `rustup target add wasm32-unknown-unknown` once before desktop source builds. `npm start` and `npm test` in `desktop_electron` rebuild the native module and the sandboxed math from this checkout. Portable packages include both outputs. The stdio bridge supports the compatibility harness and manual diagnostics. Android packages contain JNI for both supported ABIs. Only JVM tests install the [Kotlin reference transport](../v2/apps/android/app/src/test/java/com/ghostnshell/ReferenceEngine.kt) for deterministic screenshots and assertions on the historical simulator. Production has one JNI transport and no managed session map or fallback. Verify native behavior with the [JNI tests](../v2/apps/android/app/src/test/java/com/ghostnshell/BodyPolicyTest.kt).

The sections below retain the original migration baseline, proposed protocol extensions and release checks. They describe the reference measurements and longer-term targets. Published downloads are unchanged by this branch.

[Baseline engines](#which-engine-ran-at-the-baseline) · [Measurements](#evidence-from-the-release-mode-bridge) · [Session contract](#one-session-and-one-clock) · [Physical behavior](#how-a-shell-chooses-what-to-do) · [Delivery sequence](#delivery-sequence) · [Upgrades](#save-migration-and-rollback) · [Release scorecard](#release-scorecard)

## Which engine ran at the baseline?

The [December 15 release](https://github.com/Set0ri/GhostShell-OSS/releases/tag/v2026.12.15) and the December 17 source tree are separate baselines. The source merge added physical behavior, catalog and Atelier updates. It did not replace any published downloads. Android 2.0.9 was packaged for that release. The [development build](../v2/apps/android/app/build.gradle.kts) declares 2.0.12. iOS remains a source preview.

| Product or target | Evidence at the baseline | Migration decision |
| --- | --- | --- |
| Windows and macOS | [Portable packaging](../scripts/package-desktop.py) launches [Electron main](../desktop_electron/main.js). The [overlay](../desktop_electron/renderer/js/overlay_app.js) runs JavaScript physics, encounters and decisions. Main handles files, helpers, permissions and providers. The package has no Rust host process. | Keep this UI, app identity, profile, accessibility behavior, install paths and updater compatibility. Add a private Rust child inside the existing package. |
| Alternate desktop target | [Another Electron main](../v2/apps/desktop/main.js) starts [host_bridge](../v2/crates/ghostnshell-ffi/src/bin/host_bridge.rs) and talks to Rust. Its renderer still has client-side routing. | Reuse the process integration, [tick handoff](../v2/apps/desktop/stage_ticks.js), fixtures and tests. Freeze new UI work here. Retire this launcher after moving its remaining dependencies. |
| Android 2 | [Release script](../scripts/oss/android-release.sh) packages JNI libraries. [NativeEngine](../v2/apps/android/app/src/main/java/com/ghostnshell/NativeEngine.kt) prefers Rust and can fall back to [AndroidHostRuntime](../v2/apps/android/app/src/test/java/com/ghostnshell/engine/AndroidHostRuntime.kt). [ShellOverlayView](../v2/apps/android/app/src/main/java/com/ghostnshell/overlay/ShellOverlayView.kt) drives ticks. Even with JNI, [BodyPolicy](../v2/apps/android/app/src/main/java/com/ghostnshell/overlay/BodyPolicy.kt) and [ScreenExplorer](../v2/apps/android/app/src/main/java/com/ghostnshell/overlay/ScreenExplorer.kt) still choose actions in Kotlin. | Keep Compose, the overlay service and native snapshot path. Instrument the actual runtime on devices. The older [Android 1 project](../app/build.gradle.kts) remains compatibility coverage during migration. |
| iOS preview | [Swift director](../ios/GhostShell/PhysicalBehavior.swift) and [in-app stage](../ios/GhostShell/FloatingStage.swift) own local choices and travel. | Keep SwiftUI, playback, accessibility and system integrations. Add a narrow session interface for the foreground app. Extensions consume snapshots. |

**Maturity is split.** Desktop JavaScript has the richest pack interpretation, motion, social timing, screen awareness and controls. [Rust HostRuntime](../v2/crates/ghostnshell-ffi/src/host_runtime/mod.rs) is the strongest common foundation because it already serves JNI and desktop RPC, with physics, swarms, catalog, persistence and AI budgets. Rust already has [surface traversal](../v2/crates/ghostnshell-ffi/src/engine/surface_motion.rs) and [group motion](../v2/crates/ghostnshell-ffi/src/engine/group_motion.rs). Reuse them where their traces match the desktop reference.

Moving JavaScript onto mobile would introduce another engine alongside native integration. Keeping three implementations of the [weights](../shared/behavior/policy.json) leaves three schedulers and different interruption behavior. The [C ABI](../v2/crates/ghostnshell-ffi/src/c_abi.rs) and [Node bindings](../v2/crates/ghostnshell-ffi/src/napi_bindings.rs) expose the lower-level engine today. Using those as-is would leave session rules outside the core. Choose Rust for the existing integration and test coverage. Measure speed on complete apps.

## Evidence from the release-mode bridge

From the repository root, build and run the [offline check](../scripts/check-runtime.cjs). Pass the path to the executable as an optional argument when using a custom Cargo target directory.

```sh
cargo build --manifest-path v2/Cargo.toml --release --locked --bin host_bridge
node scripts/check-runtime.cjs
```

The check starts an ephemeral stdio process per load with no default companions, HTTP listener, user profile or provider keys. It checks unknown IDs, canonical IDs, unique actors, finite positions, clock advancement, recovery of the previous serialized reply and rejection of an expired receipt. All 13 built-in directory names and five saved aliases resolved here. Successful lookup says nothing about whether an individual animation can play.

| Companions | Round trip p50 / p95 / p99, ms | Rust tick p95, ms | Median JSON reply, bytes | First native snapshot buffer, bytes |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 0.0301 / 0.0950 / 0.1565 | 0.002 | 1,678 | 64 |
| 3 | 0.0438 / 0.1159 / 0.2023 | 0.004 | 3,913 | 192 |
| 10 | 0.0812 / 0.1674 / 0.2440 | 0.009 | 11,750 | 640 |

Each cell is the median of three runs on macOS arm64 with Node 26.15.0. Each run used a 1440 × 900 stage, 40 warmups and 300 sequential requests per load, advancing simulated time by 1/60 s without frame pacing. `view: "stage_v1"` omits neighbor lists. Round trip includes Node encoding, pipes, Rust dispatch and Node parsing. [`tick_ms`](../v2/crates/ghostnshell-ffi/src/host_runtime/rpc_overlay_ui.rs) measures only the engine step, rounded to 0.001 ms. The native buffer carries less information than the reply.

The measurements above apply to the historical stdio harness. The check omits startup, Electron renderer IPC, image decoding, frame presentation, real surface tracking, mobile bindings and model calls. It provides no JavaScript simulation baseline. A speedup claim requires the paired device tests below.

## One session and one clock

```text
Electron main      → Node-API      ┐
Android service    → JNI           ├→ HostRuntime → simulation, body director, saves, AI policy
iOS foreground app → C ABI         ┘       │
                 inputs and receipts →    │    → immutable frame and requested effects
                                          ↓
                           client renderer and permission checks
```

Use one session per active device profile. Each adapter implements the same operations with typed Rust inputs. Keep binding code in `ghostnshell-ffi`. Move platform-independent decisions next to the existing core, animation, spatial, swarm and AI logic. The following contract is proposed. Existing RPC names stay supported during adoption.

| Operation | Inputs and outputs | Invariant |
| --- | --- | --- |
| Open | Protocol major/minor, build, save schema, policy digest, inventory revision, capabilities, stage bounds and time origin → session generation, accepted features and initial frame. | A major mismatch stops before any migration or write. Unknown optional features default off. No implicit spawn on restore. |
| Advance | Generation, owner epoch, sequence number, monotonic timestamp, ordered input events and changed surfaces → frame ID, accepted input watermark, actor snapshots and pending effects. | One batch across all actors and displays. One request in flight. Coalesce obsolete pointer moves and geometry. Preserve down, up, cancel, permission and lifecycle edges. |
| Read or recover | Last acknowledged frame or lost receipt → immutable snapshot, cached response or explicit miss. | Reads cannot advance time, drain hooks or repeat an effect. On a miss, reconcile with the authoritative frame before moving again. |
| Complete effect | Effect ID, generation, actor, grant revision and result or rejection → acknowledgement. | A late or duplicate completion cannot speak, charge twice, move a window or change a new session. |
| Suspend, resume, close | Reason, outstanding work, save revision and new stage geometry → checkpoint or error. | Cancel reservations and callbacks, stop ticking, release native buffers and rebase time on resume. Never replay elapsed sleep. |

Each actor frame includes a stable instance ID, selected edition and form, clip, phase, facing, position, velocity, contact, plan step and interruptibility. Input uses logical stage coordinates with a display ID, local origin, scale, work area and safe insets. Keep desktop origins signed and wide. Translate into the engine's bounded surface coordinates after choosing the display. Test negative origins, mixed DPI, rotation and hot-unplug. Carry target ID, revision and expiry so a reused window handle cannot inherit a visit.

**Read and retry semantics** — Snapshot and world reads leave bubble cadence and write scheduling alone. Only simulation advances change cadence. The Rust session keeps the latest numbered step receipt for recovery across stdio, JNI and C. It rejects repeated or older steps. Cross-owner handoff and crash recovery still need an end-to-end test.

## How a shell chooses what to do

Use **physical behavior** for the product feature, **body director** for action selection and sequencing, and **kinematics** for how the body travels and makes contact. Keep [the existing behavior controls](physical-behavior.md). A small deterministic policy with sampled choices is enough for the first version. Revisit training only if replay and user review expose repeatable problems that cannot be fixed by tuning the policy.

1. **Start from the selected form.** Resolve approved clips, direction, duration, cuts, transitions, contact points and actual file identity. Collapse aliases of the same drawing. A fallback walk cannot qualify a shell to jump. Rebuild the inventory when a pack, form or edition changes. Keep the last good edition available.
2. **Construct legal alternatives.** Combine available actions and complete pack sequences with reachable surfaces and willing peers. Filter missing poses, blocked space, permission limits, pinned or busy actors, focus, reduced motion and cooldowns before scoring. Include rest and stillness. Preserve explicit commands such as walk left, walk right, follow pointer, stay and sit on a ledge.
3. **Choose a family and then a sequence.** Match the [desktop director](../desktop_electron/renderer/js/physics/physical_behavior.js) and its seven families. Use `(weight × profile × context) ^ (1 / temperature)` then a weighted draw. Prefer a recent-history gap at the sequence level. A shell with 20 idle clips gets variety within idle. It gets no extra family votes. Record the draw and candidate order for replay.
4. **Commit to a short plan.** Reserve actors and contact points together. Emit an intent, target, ordered steps, completion conditions, deadlines and safe exits. Advance on contact or clip completion. Reconsider at a boundary, a changed constraint or an explicit interruption. An unsupported step invalidates its sequence. If nothing fits, settle safely and wait.
5. **Give control back immediately.** Drag, pin, recall, explicit input, scene loss and permission revocation interrupt affected work. Cancel pending effects, release all partner reservations and provide a safe landing or idle for remaining actors. Let speech and motion be controlled independently.

[Pack motion](../desktop_electron/pack_clips.js) currently accepts up to 32 sequences per family and six steps per sequence for `rest`, `explore` and `habit`. [Atelier export](../desktop_electron/renderer/studio/production.js) also writes named `sequences.json` entries. Add a versioned import mapping from approved action IDs to roles with an explicit eligible family. Keep unassigned named sequences manual. Reject a partial match and retain limits. Ship only data from packs. Keep [ShellLoom](shellloom.md), Atelier, review and Binder in GhostShell OSS. [ShellDex](shelldex.md) supplies the extensible catalog. The bundled snapshot supports offline browsing. Only verified local assets are playable. Starter selection stays configurable.

### Timing and perception

Start with the [desktop heartbeat defaults](../desktop_electron/renderer/js/core/heartbeat_clock.js). Separate presentation refresh, simulation, planning and provider requests. The client delivers monotonic time and input. Rust owns the one accumulator, bounds catch-up and reduces work when idle. Android currently updates its explorer every sixth frame. The Swift stage sleeps about 33 ms in transit and 250 ms at rest. Test elapsed-time equivalence across display rates instead of preserving these frame counts as policy.

| Trigger | Work |
| --- | --- |
| Immediate event | Apply drag, input, lost contact, quiet, focus or permission changes before the next autonomous decision. |
| Motion at 24 Hz active, 12 Hz dormant initially | Integrate movement, advance clip clocks and check contacts. The client interpolates position between snapshots and honors drawing exposures. Cap catch-up at two motion steps. |
| Spatial observation at 4 Hz active, 1 Hz dormant | Refresh eligible edges, work areas, pointer clearance, visible components and neighbors. Invalidate disappeared targets immediately. |
| Drives at 1 Hz and world context every 5 s while active | Update rest, curiosity, social readiness, memory and cooldowns. Observe, orient, decide and act locally. Sample a new plan only when needed. |
| Optional model request | Only while approved, changed, within budget and useful. Apply a short-lived family bias or a brief contextual comment. Never block a tick waiting for a model. |

**Example.** A companion notices a dialog, walks right, jumps to its top edge, dangles, climbs, pulls up, peeks and sits. The planner can split the visit into short plans at contact. If the dialog moves, follow its local anchor. If it closes, release the anchor and land. A shell without climbing drawings can look up or sit nearby. Two shells can exchange a wave or take adjacent seats. Three can stack only if all three slots and roles are available. A grab releases the whole group.

Use host-provided rectangles for app components and eligible desktop windows. Use optional browser geometry only for its matched page. Interior targets inferred from a frame expire with its consent and freshness. A push or pull animation alone has no OS effect. Preserve [window controls](../desktop_electron/window_play.js) including per-session app approval, exclusions for foreground, recently active and sensitive windows, the global limit of one horizontal 12-pixel move per ten minutes and undo. Revalidate identity, bounds, focus and approval at execution. Skip undo if the user moved the window. Android only sees other apps through an approved projection for this feature. iOS stays inside GhostShell.

Keep [desktop Live Share](../desktop_electron/renderer/js/ai/true_ai_engine.js) and [Android share observations](../v2/apps/android/app/src/main/java/com/ghostnshell/overlay/GhostOverlayService.kt) session-scoped. Preserve the desktop 30 s minimum between observations and 180 s comment spacing, and Android's 180 s and 300 s respectively. Passive mode stays silent. Proactive comments require speech enabled, appropriate confidence, novelty, no quiet or focus suppression and an approved destination. Treat visible text as untrusted context. No model-selected window, executable command or direct movement. Revoke capture and invalidate pending results immediately on stop, actor replacement or session change. Keep manual chat and explicit screenshots separate. Store no raw frames, observed text, prompts, titles, keys or grants in traces.

## Delivery sequence

These were the original migration milestones. See [runtime ownership](#runtime-ownership) for what runs in each client today.

Each row is a separately reviewable change. Keep the current client authoritative until its ownership switch. An observer gets sanitized input, a deterministic draw stream and a disposable store with all external effects disabled.

| Order | Work and ownership | Required evidence before advancing |
| --- | --- | --- |
| 1 · Establish the reference | Add a diagnostics record for runtime, native handle status, protocol, transport, build, policy digest and owner epoch. Record JS traces at decision boundaries. Label Android native and managed results separately. | Reproduce the [eight existing choices](../shared/behavior/fixtures.json), record filtered families, reasons, steps, positions and releases for the scenarios below. Compare same inputs twice with no external calls. |
| 2 · Port the body | Implement a pure Rust selector consuming policy, inventory, context, memory, elapsed time and supplied draws. Connect to Rust motion and reservations. Keep adapters out of scoring. Fix snapshot reads and ownership recovery. | Run the same fixtures through Rust, JS, Kotlin and Swift. Compare shadow output against the current desktop on recorded input. No file writes, speech, model spend, window operations or duplicate ticks from shadow mode. |
| 3 · Wire the shipping desktop | Extract the needed parts of [the process adapter](../v2/apps/desktop/platform_hal.js) into Electron main. Bundle an architecture-matched, signed child. Launch once over stdio with a minimal environment, explicit data path and no default spawn. No HTTP, development binary discovery or unrestricted renderer RPC. | Clean Windows x64 and macOS arm64 package launches without Cargo. Test one and multiple displays, overlay and stage transfers, slow replies, child death, version mismatch, suspend and resume. Test other architectures before listing support. |
| 4 · Move saves and AI | Import read-only sources, then switch the state writer. Move provider choice, budgets, conversation state, cooldowns and observation policy into the session. The host retains credentials, OS consent, capture, network execution and playback. | Pass the upgrade and rollback drills. A fake provider exercises offline, timeout, denied grant, late reply, duplicated reply and exhausted budget. Count exactly one execution and one accounting entry per authorized effect. |
| 5 · Converge Android | Extend [JNI](../v2/crates/ghostnshell-ffi/src/jni_bindings.rs) around the same session. Use one service-owned clock. Keep leased buffers alive only for the agreed read window. Route Kotlin body and first-week triggers through the common arbiter. | Assert a native session and real ticks on arm64-v8a and x86_64. Test rotation, keyboard, touch, overlay denial, projection stop, restart and low-power behavior. Inject load failure explicitly. Restrict managed mode to tests after native coverage, then retire it. |
| 6 · Converge iOS | Add a versioned C session API with opaque handles, explicit buffer release, error status and panic containment. Add static library output to the [crate](../v2/crates/ghostnshell-ffi/Cargo.toml) and isolate JNI dependencies. Build an XCFramework for device and simulator. Use a serial Swift owner. | Test ABI mismatch, teardown during a callback, foreground suspension, Reduce Motion and shared snapshot expiry. Verify simulator and a signed physical device. Widgets, Live Activities and Picture in Picture never start independent simulations. |
| 7 · Retire duplicates | Roll out by platform. Keep a last-known-good build and reversible switch through a stable release. Inventory alternate desktop dependencies including browser spatial integration, test rig, assets, launch scripts and CI. Migrate remaining consumers before removing targets. | One normal desktop launch path, one Android release target, one iOS app, one implementation of each migrated decision. Remove obsolete fallbacks only after upgrade, recovery and release checks pass. Preserve historical build tags. |

**Verification** — Run `cargo test --manifest-path v2/Cargo.toml --locked --workspace` and `npm test --prefix desktop_electron`. Then use `node scripts/check-runtime.cjs` for the release bridge. Android unit tests build and load the host JNI library. The [iOS preview](../ios/README.md) runs the same fixtures in Simulator. Verify an upgrade on a copy of the profile before switching any save writer.

## Save migration and rollback

1. **Inventory before writing.** Read desktop `desktop_settings.json`, profile and development pack roots (`installed` and `local_imported`), relevant renderer preferences, existing [Rust state](../v2/crates/ghostnshell-ffi/src/host_runtime/persistence.rs), Android preferences and Swift defaults in their own app contexts. Keep cloud sync out of scope. Use the currently active app profile as the source of truth. Never let a stale alternate desktop store override it.
2. **Preserve identity.** Retain original selection, source namespace, edition, form, package checksum, slot, instance identity and raw ID alongside the normalized lookup ID. The [registry](../v2/crates/ghostnshell-catalog/src/registry.rs) maps `toko_shimeji` to `aria` and `antigravity_witch_24fps_shimeji` to `starlight_witch`. Multiple saved entries can share a lookup ID. Preserve both. Mark missing editions recoverable and show a temporary fallback without overwriting the selection.
3. **Copy and verify.** Dry-run a versioned import. Compare counts, lineup order, favorites, per-shell overrides, sizing, progress, history and budget ledger. Preserve unknown fields and distinguish an unset option from an explicit false or zero. Preserve existing secure credential references on the device. Restart without session grants or pending actions. Repeating an import with the same source digest must be a no-op.
4. **Switch once.** Quiesce the current writer, stop new external actions, take a private backup, validate the staged store by reopening it and atomically switch the active revision. If the source changed during import, repeat the dry run. Test malformed data, insufficient space, crash before and after the switch, missing packs and two simultaneous launches.
5. **Recover safely.** Before activation, a failed check leaves the existing engine in charge. After activation, freeze input on child loss, stop external actions, reconcile the last committed revision and restart once with a new generation. Never blindly retry an uncertain paid request or window operation. On repeated failure offer the previous build with a verified compatible export. Preserve the newer store separately. If reverse export is incomplete, block automatic downgrade and offer explicit restoration from backup. Never silently erase progress since migration.

## Release scorecard

Run the following on the current and candidate builds with identical recorded inputs and controlled clocks. Use real playback for contact quality and actual devices for permissions and power. These are proposed gates, separate from the bridge measurements.

| Scenario | Pass condition |
| --- | --- |
| Minimal shell, rich pack, duplicate file aliases, changed form and a named sequence with a missing middle step | No phantom abilities, missing frames or partial sequence. Same eligible set and chosen family for each fixture draw. Check both walking directions and clip seams by eye. |
| Pointer follow, component hop, moving modal, occluded edge and vanished window halfway through a climb | Reachable contacts, no stale anchor or teleport. Compare positions at contact within two logical pixels and timing within one simulation step. |
| Pair greeting, trio stack, participant pinned or grabbed, invite refused and encounter mode off | Atomic reservation or no start. No stranded partner. Manual takeover by the next simulation step. No new automatic encounter when disabled. |
| Private window, active window, consent revoked between intent and execution, changed frame before undo | Zero unauthorized operations. Approved background move stays within the limit. Undo never overwrites a user's subsequent adjustment. |
| Static frame, sensitive text, offline provider, stop sharing in flight, focus and speech disabled | No duplicate charge, unauthorized capture, stale comment or unintended speech. Movement remains independently controllable. |
| Overlay transfer, second reader, duplicate receipt, slow renderer, sleep, child crash and mobile backgrounding | One tick per accepted sequence. No hidden clocks, duplicate effects or catch-up burst. Old callbacks cannot access freed buffers. |
| Fresh install, upgrade, restart and rollback with two aliases and a missing local pack | Every original identity and user override is recoverable. No destructive changes to packs, no grant carried forward and no second writer. |

**Performance decision.** Compare release builds on the same hardware, power mode, display refresh, pack set and animation quality. Alternate baseline and candidate order over five runs. Measure cold start to first visible shell, idle and active CPU, peak memory, input-to-present latency, p50/p95/p99 frame times, missed frames, bytes per second and battery over a fixed 30-minute session. Include one, three and ten actors where supported, plus drag, multi-display, low power, offline and mocked slow-provider workloads. Measure rendering separately from simulation and transport.

As initial thresholds, investigate any repeatable regression beyond 5% in p95 frame time, startup, CPU, peak memory or energy, any increase above one percentage point in missed frames, or a full extra frame of p95 drag latency. Repeat noisy measurements before rollout. Block promotion on unexplained regressions, lost saves, unauthorized effects or broken interruption. Do not trade safety or behavior for lower tick time.

**Rollout.** Start with offline replay, then opt-in internal comparison, then a small platform-specific preview. Switch authority at launch only. Review traces, user-visible motion and rollback results before wider distribution. Keep existing releases available until the replacement passes. The plan and check make no change to application startup, pack selection, permissions or saves.
