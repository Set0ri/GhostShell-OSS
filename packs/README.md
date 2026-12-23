# Shelldex packs

The desktop app ships previews and the [shared ShellDex catalog](../shared/shelldex/registry.json). Download a pack through the store, or place the verified ZIP next to the app repository under `Shelldex/zips/<slug>.zip` and use the same install control. Older checkouts named `GhostShell-shell-packs` remain supported. Set `GHOSTSHELL_PACK_BASE_URL` to use a mirror containing a `zips/` directory. Mirrors must serve identical bytes.

The [legacy catalog](registry.json) and [preview registry](../assets/store_previews/registry.json) stay paired for older clients. The app verifies every ZIP before unpacking it. It keeps the installed version when a duplicate or an invalid download is encountered.

Use a unique slug for private characters. See the [manifest schema](schema/ghostshell-pack.schema.json). Personal imports and installed packs are local data. Only contribute artwork and audio you have permission to share, and include their authors and terms.

## Verify the catalog

Follow [the ShellDex guide](../docs/shelldex.md) to refresh the shared snapshot. Run `node scripts/pull-shelldex.cjs /path/to/Shelldex/registry.json --check` to compare it with a candidate registry offline.

Run `python scripts/oss/check_shelldex.py` from the app root to verify all asset hashes and registry copies. Add `../Shelldex /path/to/downloaded-release-assets` to check every ZIP, including HD releases.

## First-run collection

On a new desktop profile, **Starters** opens with the first available shell in the [44-edition preset](../apps/desktop/renderer/js/shell_editions.js). It starts with Oden, Milk, GhostShell and Ghost. A saved selection outside this preset opens in **All**. Variations can share a card.

The [public catalog](../shared/shelldex/registry.json) covers 42 of these editions. The two Boa Hancock editions, Ink Pond and Amber Dream, appear only with matching local packs. Their artwork stays local. All 15 built-in companions are available offline through **All**. The app never downloads a pack just to fill a starter slot.

The [roster](../apps/desktop/renderer/js/shell_roster.js) checks the required actions, timed WebPs and any alternate forms for each edition. **All** keeps other installed editions accessible. Starter status and human playback approval are tracked separately. An entry marked **Playback pending** still needs human review.


## Offline starter artwork

The first source build checks the manifests and retrieves the [94 MB starter ZIP](https://github.com/Set0ri/Shelldex/releases/download/shells-2026.12.19/mother-kaajal-starters.zip) for Mother and Kaajal. Run `python3 tools/release/prepare_starters.py` from the root to do this ahead of time. For offline builds, set `GHOSTSHELL_STARTER_ZIP` to a local copy or place the archive at `../Shelldex/zips/mother-kaajal-starters.zip`. The build verifies the archive and all 232 GIFs. Finished apps contain the animations. Optional HD installs keep the same IDs.
