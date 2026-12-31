# Physical behavior

A shell can notice a pause, walk toward a window, catch its edge, climb, pull itself up and sit. When the window moves it stays seated on the same edge. When the ledge disappears it drops. A second shell can wave back, follow, sit with it or join a group activity. Stillness is a valid choice.

**Physical behavior** describes what the body chooses to do. **Kinematics** covers how it travels and maintains contact. A **clip** plays a set of drawings. An **action** can combine a clip with motion, and a **sequence** commits the shell to several related actions. Speech has its own settings.

## Controls

- **Explore when idle** lets shells jump or climb onto clear ledges. Turn on **Window sensing** in Settings → Exploration and choose a movement mode other than **Still** in Activity. The shell prefers a seat when one is available. Turning off automatic visits leaves manual placement and Visual Scan available.
- **Visual Scan** looks for an exposed window or panel edge with enough room to sit. The shell jumps to the ledge and swings its feet for the configured perch time. Scan again within 45 seconds with the same window in front to cycle through other edges, including overhead holds when available.
- **Drag to place** a shell on a window top. Pause until a short line marks the edge, then release. The shell stays there until you move it, choose **Hop down**, start another action or lose the ledge. A throw still sends the shell flying. A high title bar with too little headroom may allow a handhold instead.
- **Place on a component** by dragging onto a visible card, dialog or supported browser panel. For other apps, run **Visual Scan** first. For 45 seconds, you can place any deployed shell on a detected panel without another capture. The edge follows its window. Resizing the window discards the panel measurements. Scan again after scrolling or changing the layout.
- **Hang from an edge** in the right-click menu grabs a clear window edge. If the shell is sitting on a scanned panel, it hangs from that same spot. Right-click again for **Move left**, **Hold still**, **Move right** or **Hop down**. Movement stops at corners and obstructions. Shells without overhead artwork use a suspended seat. Enable Window sensing and ceiling walking to use this action.
- **Sit on an edge** in the desktop right-click menu uses window positions only. Both sitting controls and drag placement use the same animation. Orbi Navy Classic, Orbi Pink Classic, Toko Classic and Luffy Classic keep their existing sitting clips.

- In Activity, Character uses the shell's movement personality. Chill, Balanced and Active change how often different actions are selected. Movement speed controls travel separately. Turn off window sensing to discard window geometry.
- Edges only excludes interior components. Balanced occasionally explores them during a pause. Adventurous tries them more often. Each candidate must have room for the shell, match the current window and stay clear of the pointer. GhostShell can measure its own visible cards and dialogs. The optional browser bridge in `v2/apps/desktop/spatial` supplies rectangles for a matching foreground page. Without either source, interior detection relies on recent frames from an explicitly approved Live Share. A manual visual scan remains a separate request.
- Natural encounters allow nearby companions to play. Frequent shortens the wait between ordinary encounters. Off prevents new automatic encounters. Manual actions and the existing story and paired animation tools remain available.
- In Labs, expand Physical behavior for the active sequence, recent choices, current target, weights after filtering, cooldowns and interruptions.
- Android uses the existing Movement settings cascade. Idle is the stationary preset. Screen exploration and Encounters are system settings. Screen edges and in-app ledges work locally. Shared screen ledges require an active Android projection. During a share, Chat offers a separate opt-in for proactive observations with a configured provider.
- On iOS the settings apply inside GhostShell. The floating stage uses visible shell cards, nearby actors and available animated GIFs. Reduce Motion, a drag, pinning, opening tools and leaving the active scene suspend automatic motion. There is no cross-app analysis or window control on iOS. The widget, Live Activity and Picture in Picture keep their own lifecycles.

## Air rides on desktop

Open a shell’s **gear** menu and click the little ghost on a flying board. The same button switches to **Land** in flight. The bottom middle button stays in place while a shell is pinned, asleep or busy. Hover or focus it for the availability hint. To center the shell, use the right-click menu or type `/center`.

Each shell family has one craft painted in the style of its default edition. Goku rides Golden Nimbus, Zero Two rides the Pistil mech, and Kirby rides the Wish star. All three Ino editions ride the Flower Scroll under **Iris carpet**. Editions share the painting and remember their own sizes.

- Right-click the shell to change **Ride size** (**Carpet size** on Ino) between 50% and 150%. You can also drag either end of a craft or focus it and use the arrow keys in 5% steps.
- Choose **Ride seated** on packs with a seated pose. Switch back with **Stand up**. The renderer plays each shell’s existing whole-body clips.
- Drag the rider or the middle of the craft to hover in place, then choose **Resume flight**. Pinning, snoozing, switching shells or starting another movement ends the ride.

### Adding a craft

Use the first edition in the ShellDex family order as the visual reference. Export one tightly cropped, transparent WebP at least 512 pixels wide to `apps/desktop/renderer/assets/rides/`. Register the family once in [air_ride.js](../apps/desktop/renderer/js/physics/air_ride.js) with `mount(art, label, width, [pixels, height, deck, lip], feet)`.

- `art` is the filename without its extension. `width` is a multiple of the rider’s frame width.
- Measure the image width, height, standing surface and front sitting edge in pixels. Measure both contact lines down from the cropped image’s top edge.
- Map each edition’s physical ID or store slug to its own foot line as a fraction of the full standing frame height. The shared shell library and surface motion code supply the seated clip and contact, including growth forms.

Run `node apps/desktop/tests/test_air_ride.js` and `node apps/desktop/tests/test_air_ride_catalog.js`. Check the rider’s placement in both directions, at the screen edges and after dragging.

## Decisions and playback

The [Rust body director](../v2/crates/ghostnshell-ffi/src/host_runtime/body.rs) embeds [the policy](../shared/behavior/policy.json) at build time. Desktop calls it in process through Node-API, Android through JNI and iOS through a static library. At a decision boundary, the client supplies the current clips, legal targets, profile, clock, four draws and previous memory. The director returns a family, ordered roles, duration and proposed memory. A client can discard an interrupted plan without spending its cooldown. Rendering and checks for moving surfaces stay local.

The [group planner](shared-runtime-plan.md#group-behavior) chooses partners, roles and timings. Clients report the available clips and render cues. A new manual action or drag invalidates scheduled group steps, even when the user releases the shell before the next beat.

Each profile row follows the order of `families`. A zero removes a family. Each eligible family receives a score of `(weight × profile × context) ^ (1 / temperature)`. A weighted draw chooses a family, then the engine prefers a sequence it has not played recently. Adding more clips to one family does not multiply its probability. A small set of shared inputs in `fixtures.json` tests the same decisions on all three platforms.

Desktop reads ShellLoom roles from the actual files in the selected form. Aliases that share a file count once. A walk used as a fallback for a jump cannot qualify for a jump. The physics engine owns wall contacts, landings and timing. Context-specific poses such as an edge peek or a window push require an appropriate surface. A visual push can play with window movement disabled. The social coordinator reserves eligible neighbors and releases a group when one participant is grabbed, pinned, recalled or otherwise unavailable.

The planner's `ledge_dangle` role uses the same seated artwork as **Sit on an edge**. For Oden that is `ledge_sit` in each of his five forms. His hindquarters rest on the ledge and his front paws hang over it. If he grows while sitting where you placed him, the new form's contact point keeps him on the same edge.

A desktop pack may add a short sequence under `motion.sequences` in its manifest. The example uses existing roles.

```json
{
  "motion": {
    "sequences": {
      "explore": [["walk", "think", "sit"]],
      "habit": [["theme_habit", "drink"]],
      "rest": [["yawn", "recline"]]
    }
  }
}
```

The reader accepts up to 32 sequences per family and six steps per sequence. Missing roles remove the entire sequence. Use the [ShellLoom workflow](shellloom.md) to add any missing artwork. No motion or voice model needs training.

The desktop heartbeat advances physics at render cadence, checks nearby surfaces on the spatial clock, updates drives once per second and uses the existing five-second world cycle. The engine only chooses at action boundaries. Android samples at the existing explorer interval and schedules native motion. The iOS stage uses a slower decision timer between trips. To compare with the previous behavior, set `physical_engine` to false in desktop settings, Android's shell_moments preferences or the iOS app defaults, then restart.

## Window movement and privacy

Real movement starts disabled. Enable it in Activity and choose an app for this session. macOS also requires Accessibility. Windows uses the Python runtime used by the window tracker. The host allows at most one horizontal 12-pixel move per ten minutes across all overlays. It excludes foreground and recently active windows, sensitive titles and unsupported work areas. The native helpers recheck the foreground process, window identity, position and work area before moving. An unexpected frame change prevents undo from overwriting a user adjustment. Use the notification or choose Undo last or Restore all in Activity while the target is in the background. Approvals and undo records are in memory only.

Live Share asks for consent each session and identifies the destination. Passive keeps desktop observations silent. Proactive allows short useful comments, subject to confidence, quiet, speech and budget checks. The desktop requests a new observation no more often than every 30 seconds and skips static frames. Android uses a three-minute minimum and a five-minute comment cooldown. The model can briefly favor rest, a habit, exploration or a social encounter. It has no interface for choosing a window to move, a path or an executable command. Stopping a share discards late replies. Existing manual chat and screenshot requests stay separate.

## Verification

Run these commands from the repository root.

```sh
rustup target add wasm32-unknown-unknown
npm run build:runtime --prefix apps/desktop
node apps/desktop/tests/test_runtime_bindings.js
node apps/desktop/tests/test_physical_behavior.js
node apps/desktop/tests/test_edge_sitting.js
node apps/desktop/tests/test_starter_seats.js
(cd apps/desktop && node_modules/.bin/electron tests/workspace_smoke.js --body-only)
./gradlew :app:testDebugUnitTest :app:assembleDebug
# On macOS
cargo rustc --locked --manifest-path v2/Cargo.toml -p ghostnshell-ffi --lib --crate-type staticlib
swiftc -swift-version 5 -import-objc-header ios/GhostShellRuntime.h ios/GhostShell/PhysicalBehavior.swift ios/Tools/TestPhysicalBehavior.swift v2/target/debug/libghostnshell_ffi.a -framework Security -liconv -o /tmp/ghost-behavior-test
/tmp/ghost-behavior-test
```

For playback review, use a sparse pack and a full pack at desktop scale. Watch a walking sequence, a ledge transfer, a push and a group interruption in both directions. Move or close the target during approach and while seated. Try a manual override, switch forms, then end a Live Share during an observation. Confirm that no stale action, comment or window adjustment follows. Check the mobile stage with Reduce Motion and a keyboard visible.
