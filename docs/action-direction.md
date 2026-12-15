# Desktop actions and spatial navigation

## Try the overlay

Use the v2 desktop overlay and right-click a shell. The **Windows & Pages** menu offers four commands.

| Command | What to look for |
| --- | --- |
| Climb left side | Approach the outside of the left edge facing right. Climb, pull over the lip and sit. |
| Climb right side | Approach from the right facing left, then climb and sit. |
| Sit on window ledge | Jump to the middle of the first usable top edge. Move the window and then close it. |
| Hop between page elements | Find up to five distinct positions, favoring short ascending jumps. Pause briefly on each one. |

The macOS adapter reads front-to-back normal and floating window bounds. Leave space above the window for the shell and beside the edge you want it to climb. Partially hidden edges are checked at three positions. Extremely narrow obstructions can fall between those samples. Without the macOS adapter, the desktop can still measure its own Hub.

The renderer handles target selection. The Rust engine drives the jump, ascent, pull-up, seat and fall. A normal action or drag takes control back. While a route is active, the overlay requests one scan per swarm at most every 300 ms. A moving window may advance in visible steps. Closing the current surface ends the route. Loss of updates for two simulated seconds releases the shell. A final perch lasts twelve simulated seconds.

The seat requests `SitDangleLegs`. Packs that include `sit_and_dangle_legs_strip.png` use it. Others may share their regular sitting pose. A successful state change does not guarantee a unique drawing. For example, Vesper's look-up and yawn share sitting art.

## Page access

The visible Hub supplies component rectangles directly. Its viewport position, zoom, and macOS window scale are applied before planning jumps. The sampler checks visible buttons, headings, cards and other common landmarks in the top document. It limits inspection to 400 candidates and 64 results. It does not inspect iframe contents, shadow roots or canvas pixels.

External Chrome tabs require an optional local bridge on macOS. To enable it for a development checkout with Node installed, load `v2/apps/desktop/spatial/chrome` as an unpacked extension from the Chrome extensions page, then copy its extension ID. From the repository root run the following command with that ID.

```sh
node v2/apps/desktop/spatial/register_chrome.js EXTENSION_ID
```

The registration writes a launcher and a manifest named `org.ghostshell.ledges` and `org.ghostshell.ledges.json` in Chrome's per-user NativeMessagingHosts directory. It uses the current Node binary and checkout path and refuses to overwrite existing files.

Click the extension on the selected tab, then choose **Hop between page elements** in the overlay. A second click, hiding the tab, navigating, or the 90-second limit ends sharing. The extension sends window metrics, zoom, rectangles and opaque element IDs. Its native host replaces `~/.ghostshell/page-geometry.json` on each update and clears its snapshot on disconnect. The desktop ignores data older than 1.2 seconds. A visible shared tab takes precedence over the Hub. Browser side panels or unusual frame layouts can offset the estimated page origin.

## Regression checks

Run these from the repository root with the Rust and desktop dependencies available. The desktop tests prefer the release bridge, so rebuild it before testing.

```sh
cargo build --locked --release --manifest-path v2/Cargo.toml --bin host_bridge
cargo test --locked --manifest-path v2/Cargo.toml --test anti_moonwalk
node v2/apps/desktop/tests/test_motion.mjs
node v2/apps/desktop/tests/test_surfaces.mjs
npm --prefix v2/apps/shell_ui_rig test
```

- Direction tests send all 37 bench actions to Ignis, Cyber TA, Cyra and Hina. They verify both headings for walk, run, dash, floor crawl, ceiling crawl and jump, then interrupt coordinated moves.
- The bench and the 17 environment commands overlap. Include both in a replay. Check the resolved filename alongside the active action and physical state.
- A source sprite usually looks left. Put exceptions in `renderer/js/sprite_orientation.js` by pack and actual filename. A fallback may use a different orientation from the action it represents.
- During multi-shell checks, interrupt the twins, tower, sprint and leapfrog with a solo direction command. Check both low and high screen widths and make sure the next handoff leaves that shell alone.
- Live QA should include a window on a display with an offset work area, both sides, a moved or closed window, two nearby page elements and a page scroll. Test the Chrome extension in a separately configured profile before relying on external page geometry.
