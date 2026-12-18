# Desktop actions and spatial navigation

## Window movement

See [physical behavior](physical-behavior.md) for the current controls. The retired desktop offered these explicit routes. Use the table as a migration checklist.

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

The desktop can use its own UI geometry or optional [foreground page geometry](../apps/desktop/host/component_surfaces.js).

External Chrome tabs require an optional local bridge on macOS. To enable it for a development checkout with Node installed, load `integrations/chrome/extension` as an unpacked extension from the Chrome extensions page, then copy its extension ID. From the repository root run the following command with that ID.

```sh
node integrations/chrome/register_chrome.js EXTENSION_ID
```

The registration writes a launcher and a manifest named `org.ghostshell.ledges` and `org.ghostshell.ledges.json` in Chrome's per-user NativeMessagingHosts directory. It uses the current Node binary and checkout path and refuses to overwrite existing files.

For registrations from an older checkout, update the launcher path and the allowed extension ID first. Click the extension on the selected tab to share its geometry. A second click, hiding the tab, navigating, or the 90-second limit ends sharing. The extension sends window metrics, zoom, rectangles and opaque element IDs. Its native host replaces `~/.ghostshell/page-geometry.json` on each update and clears its snapshot on disconnect. The desktop ignores data older than 1.2 seconds. Browser side panels or unusual frame layouts can offset the estimated page origin.

## Regression checks

Run these checks from the repository root.

```sh
cargo build --locked --release --manifest-path engine/Cargo.toml --bin host_bridge
cargo test --locked --manifest-path engine/Cargo.toml --test anti_moonwalk
node desktop_electron/tests/test_directional_pack_motion.js
node desktop_electron/tests/test_surface_motion.js
node desktop_electron/tests/test_overlay_bounds.js
```

- When porting explicit routes, test both directions of walk, run, dash, floor crawl, ceiling crawl and jump. Interrupt coordinated moves with a drag.
- The bench and the 17 environment commands overlap. Include both in a replay. Check the resolved filename alongside the active action and physical state.
- A source sprite usually looks left. Check exceptions by pack and actual filename. A fallback may use a different orientation from the action it represents.
- During multi-shell checks, interrupt the twins, tower, sprint and leapfrog with a solo direction command. Check both low and high screen widths and make sure the next handoff leaves that shell alone.
- Live QA should include a window on a display with an offset work area, both sides, a moved or closed window, two nearby page elements and a page scroll. Test the Chrome extension in a separately configured profile before relying on external page geometry.
