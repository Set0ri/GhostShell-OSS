# ShellLoom drawing assembly

Read [the animation workflow](../../../docs/shellloom.md) before preparing source art. This build assembles only complete, approved character drawings. The ordinary builder consumes one unique source cell per exposure. The two-step walk and Steady idle v3 and v4 renderers interpolate between complete neighboring drawings.

## Production inputs

Use Node 22 or later with Sharp, Python 3 with NumPy, Pillow and OpenCV, and the current Yor HD tools. Set `LHD` to the directory containing `checksheet.py` and `hd_cels.py`. Activate the production Python environment or set `PYTHON` to its interpreter. If needed, set `NODE_PATH` to the Node dependency directory. Browser review uses Playwright Chromium. `PLAYWRIGHT` and `CHROME` can point to an external Node package and browser executable.

Each edition below `output/HD24/` has a `plan.json`, the approved `Sources/approved.png` and paired `HD/Sources/<sheet>.png` and `.txt` files. The renderer verifies the turnaround SHA-256 in the plan. Use the same pinned design and approval for each take. Retain previous source files before replacing a take.

The plan lists each action's order, key, duration in milliseconds, drawing count, anchor, horizontal flip, one-shot flag and one or more sheet ranges. Cell indices start at zero in reading order. For example, a 6 × 5 page can contribute 27 of 30 available cells. Every cell on a supplied page must still pass extraction. The current General plans use 114 actions and 5,164 drawings over 213,579 ms. They call for 149 pages per edition.

Three replacement pages delivered seven full rows. For each, six intact drawings from an earlier take complete the performance. Keep the earlier PNG and prompt in the indicated archive folder under `HD/Sources/`. The checked report counts these supplemental sources separately, bringing the source count to 150 for Ignis and 151 for Olo. The art records include each original file, digest, vertical span and index of its first cell.

Brio and Mote each use 149 pages. Both reports count 150 extraction regions because one page in each edition has a separate last row. The two regions share one source digest and cover separate rows.

- Brio's `check_map-02` has a smaller final row. A cut at y = 947 lets the last six drawings use a common scale that matches the preceding rows.
- Mote's `meditate-01` has an elevated spark above the last row. Splitting at y = 1033 keeps the spark with its own drawing and prevents the preceding row from bouncing upward.

| Action | Archive folder | Original drawing numbers |
|---|---|---|
| Ignis · Midnight Sun | `Previous-theme_ultimate-01-repairB` | 31–36 |
| Olo · Sit | `Previous-sit-01-repairB` | 1–6 |
| Olo · Sleep | `Previous-sleep-02-repairC` | 1–6 |

## Incremental assembly

Run from the repository root. Choose `brio`, `mote`, `olo`, `ignis` or `all`. Use one writer per edition.

```sh
node atelier/shellloom/hd24/loom.cjs all batch
node atelier/shellloom/hd24/review.cjs all --new
node atelier/shellloom/hd24/loom.cjs brio extract
node atelier/shellloom/hd24/loom.cjs brio batch walk run
node atelier/shellloom/hd24/review.cjs brio walk run
node --test atelier/shellloom/hd24/test.cjs
```

- `extract` measures each available source page. `HD/QA/source.json` records source hashes, prompts, extractor versions, original boxes, contacts and visible ink. Content-addressed `HD/Cache/` holds the numbered PNGs, with filenames starting at 01.
- `batch` builds every ready action or the specified keys. It retains valid unchanged records. Missing pages stay pending. A damaged page fails its action and produces a nonzero exit after the other available actions are processed. A withdrawn action moves into `HD/Cache/history/`. Changed renders are also archived there.
- New Atelier kits deliver 1440 × 1440 frames in both the lossless animated WebP and the GIF. The builder scales isolated drawings with transparency, then checks the decoded results. The smaller grids used for registration, color checks and review stay independent of delivery size. Delays use rounded cumulative timestamps in milliseconds and centiseconds respectively. Independent decoding checks frame order, loop mode, margins, transparency, total duration and unique visible pixels. GIF rounding can change duration by up to 5 ms.
- Each completed `check/<key>.json` identifies the source pages and exact cel order, registration, delays, clip hashes and decoded frame fingerprints. `audit.json` collects those records. `HD/QA/checked.json` and `QA/verified.json` distinguish completed work, pending sheets, errors and motion flags.
- `registration.cjs` holds reviewed, design-specific exceptions. Use an anchor appropriate to the contact, a uniform scale for each page and a single full-cycle flip for travel. Explicit sequences are permutations. Never repeat a drawing or substitute another action. A rejected sheet stays blocked by its exact digest until replaced.
- The tests use private Brio drawings in an isolated `Build/QA/` folder. They exercise real 6 × 4, 6 × 6 and 6 × 8 pages, invalid plans, timing, registration, partial assembly, archive recovery and stale-clip rejection.

## Two-step walk

Use the [two-step workflow](../../../docs/shellloom.md#two-step-walk) and the production environment above. Set `RIFE_ROOT` to the absolute directory containing `rife-ncnn-vulkan` and `rife-v4.6/`. A `stride` kit needs two transparent PNGs under `HD/Sources/` with their matching `.txt` prompts. Each sheet has four columns and two rows of equal square cells. For native 1440 px cells use 5760 × 2880. Older 2048 × 1024 sheets keep their 512 px working grid. ShellLoom chooses a common grid up to 1440 px for both sheets and scales each finished drawing to the delivery canvas. Leave clear gutters. Register whole drawings to the same floor within two pixels on the 512 px grid or the equivalent at higher resolution before approval. The renderer keeps the authored horizontal motion.

1. Review `walk-keys.png`. For a kit prepared outside Atelier, record the approved PNG SHA-256 in the walk action’s `walkKeys` field in `plan.json`. Re-export a kit from Atelier after approving to include the lock automatically. A missing or changed digest stops the build.
2. Supply `walk-breakdowns.png` in the same cell order. At 5× the zero-based key indices are `0,5,10,15,20,25,30,35`. The breakdowns land at `2,8,12,18,22,28,32,38`. The two halves of the one-second cycle stay equal at all densities. WebP holds each 5× frame for 25 ms. GIF alternates 30 ms and 20 ms.
3. Run `node tools/atelier/build.cjs /path/to/kit` from the repository root with `NODE_PATH` configured. The whole cycle is mirrored once for native playback. The renderer measures the palette to separate the silhouette from its temporary background during fast crossings. Only interpolated frames can receive a small whole-frame floor adjustment. A larger correction or lost contact requires a redraw.
4. Inspect `exposures.json`, `check/walk.json` and `QA/index.html` in the new render directory, or in its `keyed-walk/` subdirectory for mixed kits. The decoded lossless WebP must retain the registered drawings. Check the GIF separately for palette artifacts. Shell Review imports the three `takes/walk.*` files from the render root.

For a run, use `run-keys.png` and `run-breakdowns.png`. In the v1 plan, the run action's `walkKeys` field holds the SHA-256 of its own run key sheet. The two actions have independent approvals. Keep the toe planted through drive and both feet airborne in keys 4 and 8. The [run chart](../../../docs/shellloom.md#run) preserves the original 667 ms duration. At 16 frames all drawings play directly. Higher supported budgets use RIFE for intermediate exposures.

Run `node tools/atelier/tests/run-smoke.cjs` with the extractor configured to test the 16-frame path on an isolated geometric fixture. Set `ATELIER_RUN_FIXTURE` to the resulting render directory when running `desktop_electron/tests/atelier_provider_smoke.cjs` to test mobile review and the single-action archive.

Run `node --test tools/atelier/tests/walk.cjs` for timing, matte, approval and source checks. With Playwright and a local 5× render, `node tools/atelier/tests/walk-smoke.cjs /path/to/render` exercises both drawing requests and the review controls in a temporary profile. The test intercepts all network requests.

## Steady idle v4

Choose **Steady idle v4 · 24 key poses** for an idle with a small gesture. Use the production environment and RIFE 4.6 command below. The drawing kit expects `HD/Sources/idle-poise.png` and its matching `.txt` prompt. Draw six complete figures per row for four rows on a portrait page. Keep the feet separated, with a clean gap under any long hem so ShellLoom can measure the center of each shoe. The renderer registers each intact drawing to the midpoint of the two shoe contacts. Continue to use the fully drawn finish for turns or large changes in silhouette.

For a four-second idle at 24 fps, the default 24 beats are four ticks apart. For custom timing, set the idle action’s `beats` array to the 24 zero-based tick indices in the kit plan. Start at zero and leave at least three ticks per interval, including the return. Use extra ticks for a longer return only when the two drawings are compatible. Every key stays at its assigned time. The renderer checks silhouette movement against the available time, verifies all 96 exposures across the seam, and records all 24 source hashes, their timing and the 72 in-betweens.

The same files and playback checks as v3 apply. Check the free hand, contact at the hip, the shoe positions and the return at desktop size before signing off. Color measurements include real motion. Compare the same performance before and after finishing.

## Steady idle v3

Use **Steady idle v3 · 8 key poses** for a small breath and weight shift with both feet planted. Keep the approved design, camera and lighting fixed. In the drawing kit, supply `HD/Sources/idle-keys.png` and `idle-keys.txt`. Draw eight full poses in a transparent 4 × 2 grid, ordered by row, with a clean return from the last pose to the first. Draw the actual acting in these poses. Replace incompatible poses before rendering.

Set `RIFE_ROOT` to the absolute directory containing the executable `rife-ncnn-vulkan` and the `rife-v4.6` model folder. Use the production input environment above and run from the repository root.

```sh
node scripts/atelier-build.cjs /path/to/drawing-kit
node --test atelier/shellloom/hd24/test-keyed.cjs
```

At 24 fps the four-second loop holds keys at zero-based ticks 0, 12, 22, 33, 46, 59, 71 and 83. The builder registers whole drawings on a working grid of at least 704 px, balances color and samples the remaining 88 ticks with RIFE 4.6. It adjusts timing within each interval by visible motion at desktop size. The keys stay on their original ticks. The color pass runs only when its measured noise is no worse. Inspect the 1440 × 1440 lossless WebP, the matching GIF and the seam on light and dark backgrounds.

Each build keeps the key measurements in `keys.json`, timing in `exposures.json` and the cyclic motion and color reports in `check/idle.json`. For a mixed kit these files sit in `keyed-idle/` alongside the separate idle plan. Import the checked files from the shared `takes/` folder. A passing check still needs human playback review.

## Steady idle v2

Select **Steady idle v2 · 4 × 2 sheets** in Atelier for a standing, evenly lit character. Each `idle-detail-NN.png` holds eight whole drawings on a transparent background. Match the first page for the palette and exposure. Match the previous page for the motion. At 24 fps, a four-second loop still has 96 unique cels. The production builder records `steady-idle-2` on the take. Other finishes and actions keep their original layouts.

To compare a checked standing idle, run this from the checkout with the same Node dependencies as the production builder. Supply the render directory that contains `plan.json`, `Sources`, `HD`, `check` and `pack`. The comparison can also reprocess the original full drawings of an earlier 6 × 4 idle. Keep authored contact positions, deliberate height changes and lighting effects on their original finish.

```sh
NODE_PATH="$PWD/desktop_electron/node_modules" node atelier/shellloom/hd24/steady-review.cjs /path/to/render-folder
NODE_PATH="$PWD/desktop_electron/node_modules" node --test atelier/shellloom/hd24/test-steady.cjs
```

Open the printed `QA/steady-*/index.html` offline. Use **Original** to see cumulative corrections or **Previous step** to isolate one. The stages register the entire cel, balance tones, smooth compatible shading, preserve fine detail with lossless WebP and suppress color noise. The last pass compares up to five drawings on each side of a frame across the loop boundary. It requires similar color and brightness on both sides. It keeps alpha and the integer brightness sum `R + 2G + B` unchanged. The presentation order shows the last two changes separately. The final file is encoded directly from the corrected cels.

The color noise check compares the same opaque pixels before and after the final pass. All three consecutive input samples must have alpha of at least 245 and vary by at most 12 in each RGB channel. The separate 144 px export checks include moving details and check both codecs. Archive the report and inspect the seam, eyes, jewelry, fabric and floor before approving playback. A comparison never changes the selected pack.

## Compare a shared finish

Install the desktop dependencies, including the pinned GIF encoder. Use the same Sharp version and production environment that verified the original studio. Run from the repository root.

```sh
node atelier/shellloom/hd24/finish-review.cjs reze:idle,typing,walk,run starlight:idle,typing,walk,run
node atelier/shellloom/hd24/finish-review.cjs brio:idle mote:walk olo:typing ignis:run
node --test atelier/shellloom/hd24/test-finish.cjs desktop_electron/tests/test_shell_finish.js
```

Each argument names an edition and optional comma-separated actions. An edition alone selects idle. Use `reze:all` for every checked clip in that edition. The reader also understands the Lily, Pilot, Makima and Witch studios through their existing approval and exposure checks.

The command prints a new private `Build/QA/finish-*/index.html`. Current and candidate clips share a playback clock. Use the arrow keys to inspect the seam. The chart for each action records source hashes, placement, horizontal shifts, exposure lengths, decoded fingerprints and GIF source. The review report records tool hashes. All source sheets, original checks and installed packs stay in place.

For other HD renderers call `finish(action, frames, delay, gifDelay)` from `finish.cjs` with registered 512 px RGBA buffers in exposure order. Supply the approved millisecond clock and the GIF clock rounded to centiseconds, both expressed in milliseconds. Apply this once, before encoding. It uses the same color and registration code as desktop PNG import. Manual offsets, contacts, travel, floating poses and one-shots are exempt from automatic alignment. Preserve source-specific corrections only for the exact approved drawings.

Compare both outputs with `evaluate` before saving. When a GIF shows more color variation, the comparison also tests a shared palette from the finished WebP. It selects that fallback only if all measures pass. The player flags increased variation, changes in the loop seam, missing shared interiors and abrupt pose transitions. Measurements include moving details. Review playback before promoting any clip, then follow the normal archive, verification and registration steps.

## Inspect and finish

Open `<id>/QA/index.html#walk` locally. Inspect the decoded poses at 144 px side by side, including both directions, light and dark backgrounds, contact points and loop seams. The contact sheets show all exposures. Motion flags identify abrupt and near-still transitions for review. Pixel fingerprints alone cannot establish that a character performed its action.

`review.cjs` uses the actual browser WebP and GIF decoders. With no keys it samples every available action. Add `--new` to skip unchanged samples. Read each `QA/native/<key>.png` from left to right. The rows show WebP, mirrored WebP, GIF and mirrored GIF. The adjacent JSON records sample times and hashes. Check clipped parts, vanishing props, foot slide, head size and whether the end flows into the start. Request a new take if the acting is missing.

```sh
node atelier/shellloom/hd24/loom.cjs brio finish
node atelier/shellloom/hd24/loom.cjs brio verify
node atelier/shellloom/hd24/review.cjs brio
```

`finish` requires all 114 slots. `verify` checks the current renders against the approved sources and aggregate report. Follow [the packager](../Packager/README.md) for the native player, reel, manifest and application checks. This renderer does not install, register or publish an edition.
