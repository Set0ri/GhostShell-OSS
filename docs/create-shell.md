# Create a desktop shell

For design iterations, style references, the full action chart or a new animation, open [Shell Atelier](shell-studio.md) in the desktop sidebar. The starter importer below uses three fixed grids.

**Character production** · Follow [the latest ShellLoom workflow](shellloom.md). Generate whole action drawings from the approved turnaround. Never rig or puppet the reference.

Open **Desktop 1.0 → Labs → Create shell**. Select **Try a sample** to walk through the three loops using the built-in GhostShell. You can close and reopen the guide during the same session. Only **Create and deploy** writes your pack and puts the companion on the desktop.

## Bring your own drawings

Start with a character you own or have permission to use. Compare the front, three-quarter, side and back views. Check the silhouette and foot line at small size. The optional reference PNG stays beside the preview. Open **Drawing guide** on each step for a brief you can use in your art tool.

ShellLoom assembles drawings you supply. Prepare one sheet per motion, read left to right across each row. Use evenly spaced cells, transparency or a flat green background (#00FF00), and a clear margin around every pose. Keep the character free of key green when using that background.

| File | Columns × rows | Review |
| --- | --- | --- |
| idle.png | 4 × 2 | Hold the feet still through a breath and blink. |
| walk.png | 6 × 2 | Face right. Switch the leading leg on the second row. |
| run.png | 6 × 2 | Face right. Check both landings and the loop seam. |

The renderer extracts whole drawings, anchors feet or hips and scales each isolated drawing onto a transparent 1440 × 1440 canvas. The exported GIF has the same dimensions. Travel poses flip to face left for playback. The 24 Hz timeline holds each walk drawing for two ticks and uses shorter holds in flight. Each GIF rounds the cumulative time to the nearest 10 ms.

Labs and the CLI apply the same finish to PNG sheets. It checks a planted idle for isolated sideways jumps, reduces brief brightness and color changes inside the drawing, and uses one palette for the whole GIF. Watch the eyes, feet and loop seam in the preview. The finish preserves the exposure order and timing.

You can also supply a finished, left-facing animated GIF per motion. The app preserves its timing and dimensions. Use transparent loops under 24 MB, with 2–240 frames and at most 2048 pixels per side. GIFs take precedence when both formats are present. The reference and original sheets stay out of the pack.

## From the command line

Use Node.js 24 LTS and Python 3. Run from the project root. To try the sample, substitute `assets/characters/ghostshell` for `./art`.

```sh
python scripts/dev.py shell plan
python scripts/dev.py shell create Clover --from ./art
python scripts/dev.py shell deploy loom_clover
```

Add `--deploy` to `create` to do both at once. To run directly with Node, install dependencies with `npm ci --prefix desktop_electron` and replace `python scripts/dev.py shell` with `node desktop_electron/shell.js`.

The CLI prints the ID to use for deployment. Each shell gets a new folder in `packs/local_imported` with a manifest, checksums and three GIFs. Choose another name if that folder exists. In the app, look under **All** after restarting. Local packs remain outside source control.
