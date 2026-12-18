# Contributing to GhostShell

Start with the smallest check for your change. Run commands from the repository root. On Windows use `py -3` for Python and `gradlew.bat` for Gradle.

## First check

With Node.js 22 or 24 LTS, run the following in a fresh checkout. It needs no npm install, mobile SDK, account or private Studio files.

```sh
node --test tests/repository-layout.test.cjs
```

This checks the shared cards, bundled companions, mobile catalogs, build paths and ShellLoom source hashes.

## Pick a component

| Change | Start here | Verify |
| --- | --- | --- |
| Windows or macOS | [Desktop setup](docs/install-companions.md#windows-and-macos) and [Electron](apps/desktop/) | `npm --prefix apps/desktop test` |
| Android | Open [apps/android](apps/android/README.md) in Android Studio | `./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug` then `python3 tests/android-packages.py` |
| iOS preview | [Build with Xcode](apps/ios/README.md) | `bash apps/ios/test-offline.sh` then the simulator tests |
| Motion, behavior or native bindings | [Rust workspace](engine/Cargo.toml) | `cargo test --locked --manifest-path engine/Cargo.toml --workspace` |
| Cards, scenes or packs | [Shared modules](shared/) and [catalog commands](docs/repository-migration.md#1-shared-contracts) | Run the first check above and exercise the card in each affected client |
| Animation production | [Atelier](atelier/) and [ShellLoom workflow](docs/shellloom.md) | After desktop setup, run `python3 scripts/dev.py test --scope atelier` |
| Agent or page integration | [MCP](integrations/mcp/) or [Chrome](integrations/chrome/) | `node scripts/setup-agent.cjs` checks MCP. Test the extension separately for page changes |

Use Python 3.11+ for developer tools. `python3 scripts/dev.py doctor` checks the desktop commands and reports optional tools. The [installation guide](docs/install-companions.md) lists platform prerequisites. Allow about 1.9 GB on the first mobile build for the two verified growth packs.

## Where changes belong

- Keep platform permissions, windows and UI in the owning app. Keep shared runtime decisions in [engine](engine/) and reusable files in [shared](shared/). A mobile build must work without loading another app's sources.
- Keep tests beside the code they exercise. Use [tests](tests/) for checks spanning components and [tools](tools/) for development, catalog and release commands. Preserve existing shortcuts in `scripts/`.
- Follow the [runtime dependency policy](engine/rust-policy.toml). Preserve typed bridge errors, recovery of saved state and existing shell IDs. Keep the desktop and mobile experiences consistent, with borderless controls and accessible labels.
- Use the [artwork license guide](LICENSE-ASSETS.md) and [provenance inventory](assets/PROVENANCE.json) for new shipped artwork. Keep private artwork, approvals, installed packs and credentials out of Git. A passing build does not approve playback.

## Before opening a pull request

Run the checks for your changes, summarize the results, and include a screenshot or short recording for UI changes. Update the [architecture map](docs/ARCHITECTURE.md) when ownership changes. The [release checklist](docs/repository-migration.md#6-verify-a-public-checkout) covers source budgets, privacy, packaging and the full integration suite. Use a full Git history for the release audit.
