# ShellDex and the offline collection

[ShellDex](https://github.com/Set0ri/Shelldex) is the community gallery and the source of published packs. Its [registry](https://github.com/Set0ri/Shelldex/blob/main/registry.json) lists optional downloads. The gallery also includes the built-ins. [GhostShell OSS](../README.md) contains the apps, their starter artwork and [Shell Atelier](shell-studio.md), including [ShellLoom](shellloom.md), Review and Binder.

## Find a shell

These controls are in the development checkout. The desktop builds published on December 15 use the store and a fixed catalog. The Android preview and iOS Simulator build from that release include the offline artwork.

- On Mac and Windows, open **Shelldex → Browse packs**. The saved catalog opens first. GhostShell checks the public registry when you open the browser or choose Refresh. Search for a name, category or creator. Check the size and terms, then choose Install. Existing companions stay available offline. Opening the catalog never installs a pack.
- In the desktop collection, choose a portrait in the tray at the top of the card to preview a style. Scroll longer trays sideways or use the left and right arrow keys. Orbi Navy has Classic and Blue Hour. Orbi Pink has Classic and Sugar Orbit. These two characters can deploy independently.
- Android and iOS search the public catalog bundled with the build. Open search in Shelldex and enter a name to find community editions alongside local results. Community links open the gallery. Only the local collection can be deployed on mobile.
- Desktop installation needs Python 3. For an offline source installation, put the matching ZIP in `Shelldex/zips/` beside the GhostShell OSS checkout. Matching size and SHA-256 are required. The installer extracts into a temporary directory, checks the manifest and starter actions and refuses to replace an installed directory.

## Contribute a shell

1. Fork [the catalog](https://github.com/Set0ri/Shelldex). Use a stable lowercase slug with digits and underscores and an ID ending in `_shimeji`. Each separately selectable edition needs a distinct ID.
2. Include the creator, usage terms, source credits, permission to distribute the artwork and a preview. Check actual playback. Keep original drawings, drafts, private media and build tools in your production workspace.
3. Put the reviewed version 1 `manifest.json`, `idle.gif`, `walk.gif`, `run.gif` and action assets at the ZIP root. A Binder review archive contains a `pack/` subdirectory. Package the **contents** of that subdirectory for installation. Merge any single-action update into its complete edition before release.
4. Add a row to ShellDex's `registry.json` and update its count. Include the slug, ID, name, category, creator, license, `zipFile` (`zips/<slug>.zip`), `sizeBytes`, `sha256` and `downloadUrl`. Use a file at a pinned commit in that repository or a release asset from it. Coordinate large uploads with a maintainer. Update the gallery and submit a pull request with playback notes. Keep private entries out of the public branch.

For new desktop portraits, add a reviewed PNG at `previews/<slug>.png` in the pack repository and set `previewRef` to its full 40-character commit hash in the catalog. Existing packs fall back to the December 15 previews. Portable builds request those images when the browser opens and show initials if the images are unavailable. Review rights for the portrait separately from the contents of the ZIP.

## Maintain the app snapshot

The original version 1 registry uses the former repository name, `Set0ri/GhostShell-shell-packs`. Keep the public feed compatible with shipped clients. The sync command accepts either exact repository name and writes canonical `Set0ri/Shelldex` URLs to the bundled snapshot. It preserves file sizes, hashes and pinned revisions.

Run these commands from GhostShell OSS. The pull reads the public registry and writes [the shared snapshot](../shared/shelldex/registry.json). It never uploads artwork, changes the installed collection or copies Atelier into ShellDex. To check a public registry export offline, pass the path to the JSON file before `--check`.

```sh
node scripts/pull-shelldex.cjs
node scripts/pull-shelldex.cjs --check
node --test apps/desktop/tests/test_shelldex_registry.js
```

Include the reviewed snapshot in the app checkout before packaging. The desktop cache lives beside the user's settings. A failed refresh leaves the previous valid version available. The private studio's `packs/registry.json` and `assets/store_previews/registry.json` remain local production inputs. Portable builds exclude both. The public snapshot drops installation and starter flags.

## Starter editions

The 15 folders under [assets/characters](../assets/characters/) supply bundled artwork. The [desktop preset](../apps/desktop/renderer/js/shell_editions.js) also lists optional editions that enter Starters when installed and validated. An older catalog cache can display installed editions from the bundled index without offering unavailable downloads. The user’s existing selection is preserved.

When updating the preset, compare stable IDs, retired aliases, action profiles, alternate forms, Android and iOS renderable IDs, and actual packaged resources. Keep review status independent from installation. Production tracking belongs in GhostShell Studio. See the [pack guide](../packs/README.md) for verification.
