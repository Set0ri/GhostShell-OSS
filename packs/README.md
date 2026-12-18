# Shelldex packs

The desktop apps ship previews and the catalog. Download a pack through the store, or place the verified ZIP next to the app repository under `Shelldex/zips/<slug>.zip` and use the same install control. Older checkouts named `GhostShell-shell-packs` remain supported. Set `GHOSTSHELL_PACK_BASE_URL` to use a mirror containing a `zips/` directory. Mirrors must serve identical bytes.

The [catalog](registry.json) and [preview registry](../assets/store_previews/registry.json) must match. The app verifies every ZIP before unpacking it. It keeps the installed version when a duplicate or an invalid download is encountered.

Use a unique slug for private characters. See the [manifest schema](schema/ghostshell-pack.schema.json). Personal imports and installed packs are local data. Only contribute artwork and audio you have permission to share, and include their authors and terms.

## Verify the catalog

Run `python scripts/oss/check_shelldex.py` from the app root to verify all asset hashes and registry copies. Add `../Shelldex /path/to/downloaded-release-assets` to check every ZIP, including HD releases.

## First-run collection

The **Starters** tab in Electron presents available editions in [release order](../apps/desktop/renderer/js/shell_roster.js). The first seven are Oden, Milk, GhostShell, Ghost, Luffy, Chopper and Eris. A new profile opens with the first available starter. With just the source tree that is GhostShell. Existing saves retain their selected shell.

The first build uses Python 3 to fetch the [94 MB starter archive](https://github.com/Set0ri/Shelldex/releases/download/shells-2026.12.19/mother-kaajal-starters.zip). For offline builds, set GHOSTSHELL_STARTER_ZIP to the downloaded file or put it in the sibling Shelldex/zips folder. Run python3 tools/release/prepare_starters.py from the app root to prepare it ahead of time. The build checks the archive digest and every GIF against the bundled manifests. Later builds reuse verified artwork.

Mother (114 actions) and Kaajal (118 actions) ship with complete GIF sets. Installing their optional HD packs adds timed WebP playback under the same saved IDs.

Ten studio editions each require 110 distinct actions. Oden and Milk each have 67 creature actions, including hatch and evolution sequences. GhostShell, Ghost, both classic Orbi colors, classic Toko and classic Luffy retain their original moves. Five of those six are built in. Install the original Rubber Pirate pack to add classic Luffy.

**All** keeps the rest of the collection accessible. Display name changes preserve the old asset paths and save IDs. Local packs stay outside the source archive.
