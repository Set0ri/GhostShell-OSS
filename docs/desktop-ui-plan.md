# GhostShell desktop design plan

## What to keep

The companion is the focal point. Keep the borderless glass, the five themes, the miniature shell in the rail, the collectible casings, and the three-button dock beside the live shell. The strongest connection the app can make is between a shell’s home island, its preview, and the moment it appears on the desktop. Use the same art, name and deployment state in each place.

This review covers the Electron app in `desktop_electron`, including its transparent overlay. The separate Rust-backed desktop and standalone rig are outside this pass. I reviewed the working tree in isolated Electron windows with a local 66-shell catalog, including the in-progress fixed header. The measurements describe that build.

## Walkthrough and priorities

| Surface | Observed friction | Design response |
| --- | --- | --- |
| Window and rail | Six identical icon rows and an almost empty title bar leave little indication of location with the rail closed. | Group Deploy, Shelldex and Chat together. Separate Profile, Settings and Labs with space. Name the current view in the drag area and keep the deploy target clear when the stage scrolls away. Keep Cmd/Ctrl+B and all six destinations. |
| Deploy | At 1180 × 780 the stage is roughly 290 px tall. A small sprite and pencil float in mostly unused space. At 800 × 520 with an expanded rail the first card starts around y=490. | Center the live shell and its island above the name and quote. Flank the island with previous and next buttons. Keep the habitat label and controls in the upper corners. Shorten the stage on small windows so the first row of previews stays visible. Preserve the full-width Swarm arena. |
| Collection | The single row clips Chibi and hides Vector at minimum width. Active, deployed and hovered compete. The card body is mouse-only and a grid rebuild loses focus. | Keep collection actions together. Let search and view options sit above filters when space runs out. Use a persistent selection mark, a separate deployment label and visible keyboard actions. Provide a clear reset for no results. |
| Shelldex | Island artwork and numbering disappear on returning to Deploy. Island tilt, drift and particles run even when reduced motion is requested. | Share the habitat lookup and specimen number. Respect reduced motion while retaining direct pan, zoom and hatch controls. |
| Chat | The greeting repeats in the header and first message. The model label is very faint in light mode. The final suggestion is clipped at narrow widths. | Reserve the header for identity and character actions. Keep prompts and the composer visually together. Reflow suggestions, preserve the message scroll area and use theme-aware text colors. |
| Profile, Character Card, Settings, Labs | Similar controls have different depths. Dense explanatory copy competes with labels. Lab buttons run together. | Keep a single reading column. Use the same type scale, compact section headings, clear fields, grouped filters and consistent button states. Separate diagnostic controls from preview content. |
| Live shell | The tray is rebuilt when its mode or state changes. Every rebuild replays the entire entrance and can drop keyboard focus. The last of nine actions waits eight stagger steps. | Keep the rail closest to the shell. Reveal only the changing panel from that edge, keep active toggles legible and restore focus. Make speech and the reply bar appear to come from the speaker. Keep drag, recall and pass-through immediate. |

## Motion and interaction

| Trigger | Normal behavior | Reduced motion |
| --- | --- | --- |
| Change workspace | Brief opacity and 4 px arrival, about 160 ms. Keep the rail and window controls still. | Switch immediately. |
| Select a different shell | Update name and art together. Use a short settling motion on the island. A tap produces one small hop with a quick takeoff and softer landing. A new tap cancels the prior hop. | Direct swap, no hop. Keep the reply and explicit action preview. |
| Deploy or recall | Use confirmed deployment state. Leave the return control on the island while the shell is away. Keep the Swarm count independent of selection. | Same state and controls without travel. |
| Open the shell dock | Anchor at the side facing the shell. Reveal the drawer once per mode change in about 180 ms, with a short column stagger. Updating unread count, pin or lighting must not replay it. | All buttons appear together. |
| Read and reply | Keep the speech tail aligned with the speaker. Give the composer a short entrance. Preserve the draft and reading timers. | Skip decorative motion and reveal the message without a typing effect. |
| Drag or interrupt | Direct pointer tracking takes precedence over decoration. Avoid animating the position used for hit testing. | Identical pointer tracking. |

Use opacity and transforms on presentation layers. Leave sprite-strip timing, AI behavior, collisions, scale settings, and overlay geometry under their existing owners. Keep animated character assets available for explicit previews. Avoid new perpetual animation loops. Keyboard focus should be visible on glass, artwork and selected cards. Escape should return focus from a transient menu to its trigger.

## Delivery sequence

1. **Find and preview a shell.** Build the responsive stage with the existing local island artwork. Fix collection filtering, focus and empty results. Verify single, deployed, Swarm, long names and compact windows.
2. **Navigate and converse.** Clarify the rail, title bar, Chat and form hierarchy. Keep header actions, native window dragging and single-page scrolling intact.
3. **Interact on the desktop.** Refine the two-sided tray, reply flow, and reduced-motion behavior across the two windows. Test repeated updates, interruptions and keyboard use.
4. **Validate.** Run the desktop suites and exercise the real renderer with isolated settings. Cover 800 × 520 and 1180 × 780, collapsed and expanded rails, light and dark themes, the other three palettes, keyboard navigation, reduced motion and both dock directions. Check that controls fit, sprites load, the correct shell is named and focus survives updates.

A later usability session should measure time to first deploy and whether people can find recall, distinguish selecting from deploying, and open the shell tools without coaching. Collect that feedback before changing the navigation model, adding gestures or changing companion autonomy.
