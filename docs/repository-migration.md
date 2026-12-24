# Moving GhostShell in stages

Use the commands below for the single desktop client. Older Electron shortcuts and the setup script still work.
For new code, use the shared modules and tools below. Each row identifies the
implementation to edit and the entry point that must keep working.

See [architecture](ARCHITECTURE.md) for ownership and the private production workspace.

## 1. Shared contracts

| Implementation | Existing entry point | Responsibility |
| --- | --- | --- |
| [pack-format](../shared/pack-format/index.js) | `apps/desktop/pack_clips.js` | Read manifests, local clips, poses and transitions. |
| [shelldex](../shared/shelldex/index.js) | `apps/desktop/shelldex_registry.js` | Validate the public catalog, read and save snapshots, verify release counts. Installation, card enrichment and caching stay in the desktop adapter. |
| [agent protocol](../integrations/mcp/protocol.cjs) | `apps/desktop/agent.cjs` | Validate MCP calls and handle JSON-RPC. Desktop owns the child process, session and local library. |
| [shell-card](../shared/shelldex/card/) | `apps/desktop/renderer/js/components/shelldex_prints.js` for Node | The desktop client loads the print data and Panorama directly. Android and iOS use the same generated print data and tray order. |

These modules load in Node without Electron. Keep their portable runtime files in
[the desktop build list](../tools/release/package-desktop.py). The packager reads the
Git index, so a release must include the new modules and the adapters together.

### Changing a card

1. Edit the art and edition map in [prints.js](../shared/shelldex/card/prints.js).
   Match the registry ID for artwork and the slug for the installed folder.
2. Reserve a new number in [serials.json](../shared/shelldex/card/serials.json).
   Leave existing numbers in place, including retired numbers.
3. Change preview order and tray priorities in [panorama.js](../shared/shelldex/card/panorama.js).
   Each tray slot takes the first available field. Zero downloads and an unknown
   download count have different meanings. The native clients still apply their
   own formatting, iconography and accessibility labels.
4. Run `node tools/catalog/mobile-prints.cjs` to refresh the native card data,
   then `node --test tests/repository-layout.test.cjs` to compare both outputs.
   Use `--check` on the generator for a read-only comparison.

## 2. Catalog and studio tools

| Implementation | Compatible command |
| --- | --- |
| [Catalog sync](../tools/catalog/pull-shelldex.cjs) | `node scripts/pull-shelldex.cjs shared/shelldex/registry.json --check` |
| [Release counts](../tools/catalog/shelldex-stats.cjs) | `node scripts/shelldex-stats.cjs` refreshes the snapshot from GitHub |
| [Mobile prints](../tools/catalog/mobile-prints.cjs) | `node scripts/oss/android-prints.cjs --check` |
| [ShellLoom production tests](../tools/atelier/tests/shellloom.cjs) | `node --test output/HD24/Build/test.cjs` in a studio checkout |
| [Development and capture](../tools/dev/) | `python3 scripts/dev.py --help` and `node scripts/setup-agent.cjs` |
| [Release and hygiene](../tools/release/) | `python3 scripts/package-desktop.py dist` and `python3 scripts/oss/verify_hygiene.py --help` |

The public registry lives in `shared/shelldex/`. Its included slugs correspond to
folders under `assets/characters/`. Preserve both the slug and the catalog ID,
even when they differ. The studio registry, locally imported packs, installed
editions and the separate public ShellDex repository have different lifecycles.
Running the checks above with `--check` leaves the snapshots untouched.
Keep Android-only Kotlin under `apps/android/app/src`. Both native apps read
`shared/mobile/prints`. Common scene artwork lives in `shared/scenes` so that
building either mobile app requires no Electron install. Desktop-specific
style and layout code stays in the Electron renderer.

## 3. Where to edit each client

| Component | Current implementation | Build entry point |
| --- | --- | --- |
| Rust | [Workspace](../engine/Cargo.toml) with all ten [crates](../engine/crates/) and [host bridge](../engine/bridges/host_bridge.rs) | Run Cargo from the repository root with `--manifest-path engine/Cargo.toml`. Shared fixtures stay under `shared/behavior/`. |
| Desktop | [Electron main process](../apps/desktop/main.js) and [host modules](../apps/desktop/host/) | Run `npm --prefix apps/desktop run setup` once and `npm --prefix apps/desktop start` to build Rust and start Electron. The locked dependencies, preload, renderer and hash-pinned ShellLoom files stay together under `apps/desktop/`. The old main module forwards to the new entry. |
| Android | [Gradle application](../apps/android/) | Run `./gradlew :app:assembleDebug` from the root. The old Android client survives as [parity fixtures](../apps/desktop/tests/fixtures/android-v1/). |
| iOS | [SwiftUI preview](../apps/ios/) | Run `bash apps/ios/build-simulator.sh` on a Mac with Xcode and XcodeGen. |

### How parallel work was combined

The runtime and Android branches shared the same revision. The integration keeps
the retired Android app’s test fixtures and moves the shipping client’s Kotlin reference
engine into JVM tests. Its production app uses JNI. Desktop uses the Node binding
for sessions and WebAssembly for motion. Swift uses the C interface. Growth
events in iOS chat use the action chosen by the same session.

The card-light changes overlap the newer card implementation. Settings retain
the back picker and light switch. The card keeps its icon controls and Panorama,
including the absence of a second picker on the back. Keep existing serials and
support both historical ShellDex repository names.

Local compatibility links can help older tools during a move. Builds, packaging
and CI use real paths so a fresh checkout also works without symlink support.
Avoid recursive copies through links. A saved ShellLoom plan belongs to the
source revisions recorded with it. Verify those in their own recovery copy
when a newer finish is being developed.

Edit `shared/shelldex/variants.js` for style catalog changes. Run
`node tools/catalog/sync-shell-variants.cjs` to update the two native tables.

## 4. Regression checks

Run the offline checks from the repository root. The cross-process tests need a
release build of the Rust host bridge. The legacy drawing fixtures in
`apps/desktop/tests/fixtures/` let the action routing tests run without a private archive.

```sh
node --test tests/repository-layout.test.cjs
node scripts/sync-shell-variants.cjs --check
node scripts/sync-shell-icons.cjs --check
rustup target add wasm32-unknown-unknown
npm --prefix apps/desktop test
cargo build --release --locked --bin host_bridge --manifest-path engine/Cargo.toml
cargo test --locked --workspace --manifest-path engine/Cargo.toml
```

After building the portable client on macOS or Windows, run
`node tests/portable-desktop.cjs dist` against the build directory. Check the
Android app, the Rust libraries for each ABI, and the iOS app and widget on
their native toolchains before moving an app root. Compare starter IDs, card
numbers, art, actions, settings and installed selections with the previous build.
Run `python3 tests/android-packages.py` after assembling the debug APK. On
macOS, `bash apps/ios/test-offline.sh` runs the Swift checks with local assets.
Launching the Simulator requires full Xcode and XcodeGen.

With the [ShellLoom production inputs](shellloom-hd.md) available, run the
following tests with the configured Python and cel tools. The extraction test
writes temporary takes outside the production workspace. Approval, installation
and publishing remain separate steps.

```sh
node tools/atelier/verify-source.cjs
NODE_PATH="$PWD/apps/desktop/node_modules" node --test \
  tools/atelier/tests/shellloom.cjs atelier/shellloom/hd24/test-finish.cjs \
  atelier/shellloom/hd24/test-steady.cjs atelier/shellloom/hd24/test-keyed.cjs
```

## 5. ShellLoom and card assets

Use [the checked build entry](../tools/atelier/build.cjs) for a new take from
an approved kit. The [public source record](../tools/atelier/releases/atelier-flow-5-previews-public.json)
covers the Atelier editor, action gates, Review, Binder and the relocated build under `atelier/shellloom/hd24/`. The original studio record
stays intact for replay with its recorded paths. Never refresh a historical digest
to make a changed build pass. Approval and installation are separate from verification.

```sh
node tools/atelier/verify-source.cjs tools/atelier/releases/atelier-flow-5-previews-public.json
NODE_PATH="$PWD/apps/desktop/node_modules" node tools/atelier/build.cjs "$KIT"
```

[Card backs](../assets/cards/card-backs/) ship with desktop, Android and iOS.
The thirty-two plates, foils and logo files are indexed by relative path in
[the asset inventory](../assets/PROVENANCE.json). Card front scenes share the
renderer’s `still-worlds` collection with the island and hatch views. Android
and iOS copy those scenes from the same directory. Starter art, branding and
recipes live in `assets/characters`, `assets/brand` and `assets/recipes`.

## 6. Verify a public checkout

Run these checks in a clean clone. The source budget covers the packed index
(105 MiB), individual files (10 MiB), and historical Git storage (2500 MiB).
Local studio renders, recovery copies, signing keys and installed packs stay outside
the published tree. See the [setup instructions](../README.md#building-from-source)
for the pinned desktop and mobile artwork.

```sh
python3 scripts/oss/verify_hygiene.py --strict
python3 scripts/oss/check_shelldex.py
python3 scripts/oss/test_oss_release.py --target . --fast --strict
node --test tests/repository-layout.test.cjs
```

## Protect work in progress

Before each move, inspect `git worktree list --porcelain` and staged, unstaged,
untracked and ignored files in each affected checkout. Save a private recovery
copy outside the repository, including production inputs and local packs. Do
not run Git from copied linked checkouts because their pointers may still
reference the live repository.

Check for concurrent edits before replacing any source. Keep production files
referenced by a saved plan at their recorded paths with their original bytes.
Use a separate directory for test builds. For rollback, check the migration
patch with `git apply --reverse --check` and inspect each hunk against current
work. If another change overlaps, recover that file into a separate directory
and merge only the migration edits. Never restore an entire active checkout
over newer work.
