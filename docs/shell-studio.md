# Shell Atelier

Open [Shell Atelier](../desktop_electron/renderer/studio.html) in a browser or choose **Shell Atelier** in GhostShell’s desktop sidebar. The workspace works offline. Open the shell name at the top left to find an installed edition, a sheet in review or a saved draft. Enter a new name there to start a shell. **Shell Design** creates a separate outfit without editing the original.

Five work areas share the **Turnaround** card. Shell Design and Look Book feed that card. ShellLoom assembles new drawings and checks each performance. Shell Review records design, playback and final approvals. Shell Binder prepares metadata and packages reviewed material. Fill in credits whenever you like. Only the final export depends on every gate.

## Create a shell

1. **Turnaround** starts with two full drawings on one sheet, front and back. Set the proportions, silhouette, construction, colors, fastenings and which side each accessory sits on. Copy the brief, draw the sheet, then use **Add sheet**. Review the structure before moving on.
2. **Look Book** contains rendering references. Search by shell, technique or code. Open an image to inspect it. **Use style** assigns that treatment to the current draft. Transfer the rendering technique while preserving the target’s identity and outfit.
3. **Turnaround** gives you the four-view brief. Draw the front, three-quarter, right profile and back at the same scale and on the same baseline. Add the sheet as a separate iteration and compare the versions. Get explicit approval for that exact form and record its filename and SHA-256. A style selection or upload never grants approval. Older approved sheets with additional views remain valid.
4. **ShellLoom** sets the action profile and drawing budget. Choose the full chart or a single action. Use **This action** to override the default for one clip. **Sprites** shows the grid and page names for the selected action. Existing sample strips show real decoded frames at intervals. They do not count as new drawings.
5. **Export** saves a JSON drawing plan or copies the stage brief. Keep original images beside the plan. The plan records the selected reference, style code, duration, drawings, registration anchor, facing, loop behavior and page layouts. Generation, review, assembly and installation are separate production steps.

## Choose a rendering reference

| Search | What to study |
| --- | --- |
| R05 · Black Nika | Charcoal grain, smoky edges, light against matte black |
| R03 · Luffy | Elastic toon contours and flat shadows |
| R04 · Luffy | Tapered reed pen marks |
| D03 · Chopper | The deployed lit chibi frame. R06 shows a related five-view study |
| R08, R24, R25 · Nami | East Blue ink, Sunwash pastels and Scarlet wash |
| R26, R27, R28, R29 · Raven | Two costumes in papercraft and gothic etching |
| R14, R15 · C.C. | Layered paper gown and pilot suit |
| R19, R22, R23 | Enamel, lacquer and glass miniatures |

The December 10–16 collection groups references by technique. Turnarounds are labeled separately from costume pairs, evolution sheets, studies and installed frames. Use the reference type filter to find complete sheets. A study can illustrate a technique without being cleared for animation.

## Add an animation

Open the exact edition. Reuse its approved reference, or add the correct one if only a still is available. In **ShellLoom** choose **One action**, set the action and multiplier, then **Review plan**. Adjust the direction, export the plan and keep action drawings with the corresponding sheet names. **Installed playback** previews the files available locally. A clip can have more frames than the plan because a plan starts with the standard budget.

| Default | Standard chart | Idle, 4 s | Walk, 1 s |
| --- | ---: | ---: | ---: |
| 1× | 670 | 24 | 8 |
| 2× | 1,340 | 48 | 16 |
| 3× | 2,010 | 72 | 24 |
| 4× | 2,680 | 96 | 32 |
| 5× | 3,350 | 120 | 40 |

These are **drawing counts** for the 114-action base chart. A higher multiplier preserves duration. Review exposures below 20 ms, especially run, front fall and flip at 5×. Respect any higher minimum or extra action in the edition’s production chart. Preserve contact, passing poses and recovery. Never use duplicate frames or a rig to meet a count.

## Build from the approved drawings

**Shell Review** binds approval to the sheet’s ID and SHA-256. A reference frame or front/back study alone cannot unlock a build. Use **Reopen design** to clear the approval and revise the form. Retain older versions in **Turnaround**.

In **ShellLoom**, the drawing multiplier sets the requested budget. The production chart uses at least 24 whole drawings per second. For example, a one-second walk requests 8 drawings at 1× and 40 at 5×. ShellLoom uses 24 and 40 respectively. Both clocks keep the same duration. Use individual overrides for flagged actions before exporting the production plan. Check **Sheets** for the actual page grids.

1. Download **Drawing kit ZIP**. It contains `plan.json`, source instructions and a prompt per page. Uploaded PNG turnarounds and matching action sheets can travel with the kit. A library preview is only a thumbnail. Include the exact original bytes under `Sources/approved.png` and keep the original storage format. Check the fingerprint.
2. Draw the action from the approved form. Keep each whole drawing inside its own cell. Name pages exactly as shown, for example `HD/Sources/walk-01.png`. Retain the matching final prompt in `walk-01.txt`. Include anticipation, contact, weight transfer, passing and recovery poses. No rigs or repeated drawings. The app supplies briefs, grids and the exposure plan. An artist or image tool supplies the new drawings.
3. Unzip the kit into a new work folder. Run the following from the GhostShell checkout with Node 22+, Sharp and the latest Yor HD extractor. Set `LHD` to the directory containing `checksheet.py` and `hd_cels.py`, and `PYTHON` to a Python interpreter with OpenCV, NumPy and Pillow. The optional stabilized finish uses the shared `output/HD24/Build/finish.cjs`, `desktop_electron/shell_finish.js` and gifenc. The offline viewer never runs a shell command.

```sh
NODE_PATH="$PWD/desktop_electron/node_modules" node scripts/atelier-build.cjs /path/to/unzipped-kit
```

Each run creates a fresh `render-*` directory. ShellLoom extracts drawings, registers whole cels, encodes both formats and writes proofs, exposure charts and checks. The **Stabilize position & color** option operates on the registered drawings before encoding. It checks changes on light and dark backgrounds, including brightness, color noise and the loop seam. Regressions go to `needs-review/`. Retain the originals in `pack/` and `check/`. Always inspect the result yourself.

## Review and package

- **ShellLoom** → **Check rendered takes** accepts matching `.json`, `.webp` and `.gif` files together from `takes/`. It checks source identity, action, mirroring flag, timing, unique drawings, margins, motion flags, dimensions and file hashes. Several actions can be checked at once. These checks assume the records come from a trusted local ShellLoom build.
- **Shell Review** plays the 512 px WebP and 256 px GIF. Review both directions, pose continuity, color, contact and the seam at desktop size. Use **Inspect individual frames** in Chromium to step through the performance. For walks and runs record the direction of the unmirrored preview and the observed leading foot at each contact. For example, `L1 R13` means left at frame 1 and right at frame 13. The check verifies direction against the chart, frame bounds, order, alternation and wraparound. A person identifies the feet and confirms the actual motion. **Request changes** sends notes back to ShellLoom and clears the affected take.
- **Shell Binder** records the ID, name, creator, usage terms, description and custom sequences. Enter one per line, for example `Morning = idle, walk, idle`. Every step must belong to the selected export. Sequences are saved separately in `sequences.json` for handoff. The current pack importer does not schedule them automatically.
- **Shell Review** → **Approve release candidate** requires a matching approved design, passed checks and playback approval for each action in scope, and valid package details. **Shell Binder** rechecks file hashes and looks for duplicate frames across actions. A full archive includes `pack/manifest.json`, both media formats, approval and per-action records. **One action** instead exports `action-update.json` and `action/` for merging into the correct edition. Neither archive is installed or published automatically. Archive the prior edition and follow the registration workflow in GhostShell after review.

## Canvas controls and storage

Drag the background to pan or a title to move a card. Pinch or use the wheel to zoom around the pointer. From the overview, select a card to focus it. At closer zoom the cards show more detail. The inspector opens on demand. Use **Esc** to close, **F** to hide controls, **H** to pan, **0** to fit and **Ctrl/⌘ K** to switch shells. The question mark menu resets positions.

Drafts and card positions stay in this browser or app profile. Imported sheets, renders and check records stay in its IndexedDB. The exported JSON includes filenames and hashes for imported sheets. Keep the originals backed up separately. Switching between the desktop app and a browser does not sync private drafts. Local preview images and playback depend on the artwork and unpacked packs available in that checkout.

## Maintain the library

A public checkout includes the editor and drawing planner. The production library below uses separate local artwork. Upload your own design for approval and review. Keep the originals and generated thumbnails out of the public app repository.

The source of truth for the app is [the Atelier page](../desktop_electron/renderer/studio.html), [the planner](../desktop_electron/renderer/js/shell_loom_studio.js) and the generated text catalogs. The runtime has no graph framework, server or network dependency. The full illustrated production archive, gallery and printable book are private outputs. Keep them out of source commits.

For an isolated build environment, make Sharp and gifenc available to the Node process. The Brio regression uses the private approved source, the original walk sheet, the HD Python tools and a local Playwright Chromium installation. It writes a temporary kit and candidate, simulates the review interactions in a disposable browser profile and verifies that the packaged WebP is byte-identical to the checked file. It grants no production approval.

```sh
export NODE_PATH="$PWD/desktop_electron/node_modules"
node --test desktop_electron/tests/test_shell_finish.js desktop_electron/tests/test_atelier_production.js
node desktop_electron/tests/atelier_hd_smoke.cjs
```

Verified versions include Sharp 0.34.5 and 0.35.6 with gifenc 1.0.3. Set `PLAYWRIGHT` and `CHROME` if the browser tools are outside the current project. The GIF comparison rejects a noisier seam even if overall color variation falls. In that case the builder also tests the original HD24 GIF encoder against the same baseline and thresholds.

The production checkout needs the original artwork, the current roster, review queue, HD chart, installed packs and desktop dependencies. In the collection builder (`output/Shell-roster/Atelier/build-sheet.cjs`) bind a roster number to its exact reference. Add the technique in installed-styles.cjs (`output/Shell-roster/Atelier/installed-styles.cjs`) and the chapter in style-book.cjs (`output/Shell-roster/Atelier/style-book.cjs`). Keep existing codes stable. Label a still as a still when the production sheet is absent.

Run from the GhostShell root with the production materials present.

```sh
node output/Shell-roster/Atelier/build-sheet.cjs
node output/Shell-roster/Atelier/catalog.cjs
node output/Shell-roster/Atelier/studio-media.cjs
python3 output/Shell-roster/Atelier/print-book.py
node output/Shell-roster/Atelier/catalog.cjs --check
node output/Shell-roster/Atelier/studio-media.cjs --check
node desktop_electron/tests/test_shell_studio.js
node --test desktop_electron/tests/test_atelier_production.js
(cd desktop_electron && node_modules/.bin/electron tests/studio_smoke.js)
```

ReportLab produces the optional PDF at `output/pdf/GhostShell-Look-Book.pdf`. The standalone illustrated collection is `output/Shell-roster/Atelier/Stylebook.html`. The app uses small local WebP previews and sampled strips in `desktop_electron/renderer/studio/media/`. The original files stay in place. Source-only copies can open plans, use text directions and add their own sheets.

## Hand off to production

Use [the full ShellLoom workflow](shellloom.md) for all forms and added actions. Record the actual production tool version, approved reference hash and exposure chart. Generate complete new drawings. Inspect the loop seam, both directions, alpha, alignment, color stability and actual desktop playback. Archive the previous edition before replacement. Register completed editions in both the local starter release and local ShellDex. See [the catalog guide](shelldex.md) for community submissions. The [three-loop starter importer](create-shell.md) uses its own fixed grids.
