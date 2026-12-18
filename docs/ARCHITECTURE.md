# GhostShell architecture

Use this map to decide where a change belongs. See the [migration guide](repository-migration.md)
for commands, recovery and release checks.

```text
apps/
  desktop/           Electron host, renderer and platform adapters for macOS and Windows
  android/           One Gradle project with Compose UI, tests and JNI bindings
  ios/               SwiftUI app, widget and Swift bindings
atelier/
  design/            Approved turnaround identity and project setup
  shellloom/         Action plans, automated gates and the HD24 renderer
  review/            Playback evidence, signoff and approval invalidation
  binder/            Approved pack and single-action export
engine/              Rust workspace, native bridges and runtime policy
shared/
  behavior/          Behavior policy and shared test cases
  pack-format/       Manifest, motion and clip readers
  shelldex/          Catalog, downloads, variants, serials and Panorama
  scenes/            Still Worlds, islands, Labs and hatch effects
  mobile/prints/     Generated Android and iOS card data
integrations/
  mcp/               Agent protocol and optional Antigravity bridge
  chrome/            Opt-in page geometry extension and native host
assets/              Shipped artwork, 13 starters in characters/ and asset provenance
packs/               Registry, schema and local installation locations
tools/               Build, catalog, import, development, test and release utilities
tests/               Cross-client contracts, integration and distribution checks
docs/                Setup, architecture, production guides and history
```

## From design to an installed shell

**Atelier** is the creation interface. Its [desktop view](../apps/desktop/renderer/studio.html)
loads the same production modules as the [command-line builder](../scripts/atelier-build.cjs).
The editor and its platform permissions belong to the client. The modules below own the rules.

| Decision | Code to change | Evidence |
| --- | --- | --- |
| Which drawing is approved? | [Design](../atelier/design/turnaround.js) | Exact revision ID and SHA-256 of the approved turnaround for this form |
| What should be drawn? | [Action catalog](../apps/desktop/renderer/js/shell_loom_catalog.js), [sheet planner](../apps/desktop/renderer/js/shell_loom_studio.js) and [ShellLoom](../atelier/shellloom/gates.js) | Action profile, drawing budget, overrides, source sheets, finish and timing |
| Is this a valid take? | [Action gates](../atelier/shellloom/gates.js) and [HD24 renderer](../atelier/shellloom/hd24/) | Drawing identity, timing, resolution, decoded frames and finish-specific checks. Walk and run have different contact and flight rules |
| Does it look right? | [Review](../atelier/review/approval.js) | A person watches both directions and the loop. Walk and run need the observed heading and alternating foot contacts. A changed take or changed pack metadata invalidates the corresponding approval |
| What may be exported? | [Binder](../atelier/binder/export.js) | Recheck the approved scope, report, file digests and repeated drawings. One action produces a patch. Merge and review it before publishing a complete edition |

When adding an action, change its plan and automated checks together. Add a failing example and a passing example under [ShellLoom tests](../tools/atelier/tests/). Only change Review when a person needs to record new evidence. A machine check cannot grant playback approval. See the [full workflow](shellloom.md).

## Workspace and distribution

* **GhostShell OSS** contains the apps, engine, shared contracts, original starters and the tools that implement Atelier. Existing packs and clients resolve the 13 bundled starters under `assets/characters/`. Keep that path stable.
* **[ShellDex](https://github.com/Set0ri/Shelldex)** publishes the optional catalog, previews and ZIPs. The app checks each selected archive before it installs. The [snapshot](../shared/shelldex/registry.json) lets the clients browse offline.
* **Shell Studio** is the private production workspace. Keep it outside the open source checkout. The private Studio repository owns the production board, project records, takes, action queue and approval history. Its launcher selects a verified version of the public creation tools. Store large, versioned artwork separately and keep hashes in the records. Keep credentials in the local credential store.

Production data stays in the existing Studio workspace. The builder accepts a work folder. Preserve previous paths and source revisions for recorded plans.

```text
GhostShell-Studio/
  studio/            Board and production tools
  projects/<slug>/   References, work orders, takes and review evidence
  records/           Queue, approvals and publication records
  media/             Versioned imports
  inventory/         Checksums and restore manifests
  archive/           Prior editions
```

## Runtime and integrations

[Desktop](../apps/desktop/) loads Rust sessions via Node and uses WebAssembly for motion. Android uses JNI. Swift calls the C interface. The [Rust workspace](../engine/Cargo.toml) owns shared behavior. Each app handles its own platform consent, windows and presentation. The native card layouts consume shared card data.

* [MCP](../integrations/mcp/protocol.cjs) exposes seven tools. Agents can list installed shells, deploy one, check its status, play a clip, show a bubble, move the shell to a corner or recall it. Run `node scripts/setup-agent.cjs` to print the local configuration for the [desktop adapter](../apps/desktop/agent.cjs). The [Antigravity bridge](../integrations/mcp/plugins/ghostnshell-agy-bridge/) has a separate plugin manifest and hooks.
* [Chrome](../integrations/chrome/extension/) sends temporary rectangles for page ledges when the user clicks the extension. The session lasts up to 90 seconds. [Native host registration](../integrations/chrome/register_chrome.js) currently targets macOS. The extension is optional and does not ship inside the desktop app.

## Tools and tests

Keep code needed for normal playback in the engine, apps or shared libraries. `tools/` holds commands for building and verifying Atelier, generating catalogs, importing older formats, running development builds and preparing releases. Older importers do not define the production animation workflow. `scripts/` keeps familiar command paths working. `desktop_electron/` forwards existing launch, shell and agent commands.

Keep unit tests beside their owners. For example, desktop contracts live in [the desktop suite](../apps/desktop/tests/), rendering tests sit next to the HD24 renderer and Rust uses Cargo. Use [tests/integration](../tests/integration/) for cross-process scenarios. Top-level [tests](../tests/) checks package contents, shared data, release identity and repository structure.
