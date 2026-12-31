# Shelldex packs

The desktop app ships previews and the [shared ShellDex catalog](../shared/shelldex/registry.json). Download a pack through the store, or place the verified ZIP next to the app repository under `Shelldex/zips/<slug>.zip` and use the same install control. Older checkouts named `GhostShell-shell-packs` remain supported. Set `GHOSTSHELL_PACK_BASE_URL` to use a mirror containing a `zips/` directory. Mirrors must serve identical bytes.

The [legacy catalog](registry.json) and [preview registry](../assets/store_previews/registry.json) stay paired for older clients. The app verifies every ZIP before unpacking it. It keeps the installed version when a duplicate or an invalid download is encountered.

Use a unique slug for private characters. See the [manifest schema](schema/ghostshell-pack.schema.json). Personal imports and installed packs are local data. Only contribute artwork and audio you have permission to share, and include their authors and terms.

## Verify the catalog

Follow [the ShellDex guide](../docs/shelldex.md) to refresh the shared snapshot. Run `node scripts/pull-shelldex.cjs /path/to/Shelldex/registry.json --check` to compare it with a candidate registry offline.

Run `python scripts/oss/check_shelldex.py` from the app root to verify all asset hashes and registry copies. Add `../Shelldex /path/to/downloaded-release-assets` to check every ZIP, including HD releases.

## First-run collection

The [starter preset](../apps/desktop/renderer/js/shell_editions.js) lists 49 editions. Public desktop production packages include all 47 public editions. The two Boa Hancock editions, Ink Pond and Amber Dream, stay local. Starters groups editions by character. A saved selection outside the preset opens in **All**.

Run `python3 scripts/package-desktop.py dist` on macOS or Windows with desktop dependencies installed. The build includes five classic shells and retrieves 42 original packs (about 8.8 GB) from the [pinned registry](../shared/shelldex/registry.json). Allow space for both the expanded app and its ZIP. To reuse verified archives, set `GHOSTSHELL_STARTER_ZIPS` to a folder of `<slug>.zip` files. The build checks size, SHA-256, manifest identity and the expected action set before packaging. It never scans developer libraries for release content.

Ino · Apricot Silk is the default Ino style. Her 114 actions include a two-step run, an iris spell and three typing loops. Install Apricot Bloom from ShellDex to add 114 transparent 1440p animations as an optional style. A saved Violet choice remains available with its original pack.

Kirby · Painted has 114 actions. Yor Plugsuit uses the original 59 GIFs and retains its Needs work review status. Older Yor IDs resolve to this edition when installed.

For extra shells, open **ShellDex → Browse community shells**. Select **Install shell** to download, verify and prepare the chosen size. Finished installs appear in **All** without changing the starter preset.

## Offline starter artwork

The first source build checks the manifests and retrieves the [94 MB starter ZIP](https://github.com/Set0ri/Shelldex/releases/download/shells-2026.12.19/mother-kaajal-starters.zip) for Mother and Kaajal. Run `python3 tools/release/prepare_starters.py` from the root to do this ahead of time. For offline builds, set `GHOSTSHELL_STARTER_ZIP` to a local copy or place the archive at `../Shelldex/zips/mother-kaajal-starters.zip`. The build verifies the archive and all 232 GIFs. Finished apps contain the animations. Optional HD installs keep the same IDs.

### Classic downloads and archives

The six optional classics in Browse use their original public action files. GhostShell verifies each download against the sizes and SHA-256 digests in [asset provenance](../assets/PROVENANCE.json) before installation. The older Kaori and Vesper editions remain retired.

Vesper’s 21 alternate WebPs are preserved at [the archived revision](https://github.com/Set0ri/GhostShell-OSS/tree/70e3465033811d0cdba0c047ec46b635445a73ad/assets/characters/vesper). The GIFs and pose frames remain here. [Archive provenance](../tools/catalog/vesper-webp.json) records every WebP digest. To recover a separate ZIP from a full clone, run this from the repository root.

```sh
git archive --format=zip -o vesper-originals.zip 70e3465033811d0cdba0c047ec46b635445a73ad -- 'assets/characters/vesper/*.webp'
```
