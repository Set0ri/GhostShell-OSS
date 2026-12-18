# GhostShell for iPhone and iPad

This is the 1.1.0 SwiftUI preview. The public iPhone installer is still coming soon. The simulator package on the December release is an older build.

## Try the preview

Install Rust with rustup, full Xcode with an iOS Simulator runtime and [XcodeGen](https://github.com/yonaskolb/XcodeGen). From the repository root, run the following commands.

```sh
rustup target add aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios
xcodegen generate --spec ios/project.yml
open ios/GhostShell.xcodeproj
```

The app target builds the same Rust HostRuntime as Android and desktop. The first build fetches Cargo dependencies. Widget extensions only read snapshots.

The foreground app uses Rust for action selection, travel paths, local model instructions and companion settings. The first save imports existing preferences into `Application Support/companion.json`. Live Activity preferences and pending intents remain available through UserDefaults. The RuntimeTests target checks the shared fixtures, movement, device chat and a temporary profile across a session restart.

Choose the GhostShell scheme and an iPhone destination. Press ⌘R to run the app or ⌘U for the interaction tests. The app supports iOS 16 and later. For the command-line build and resource checks, run `bash ios/build-simulator.sh`.

For a physical device, choose a signing team and a unique bundle identifier for both the app and its widget extension. Keep the extension identifier prefixed with the new app identifier. XcodeGen overwrites manual project settings on regeneration. See [Apple’s device setup guide](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices).

## Explore

- Swipe the pedestal or switch from grid to single card. Tap a card for a full-screen view, swipe to browse, or hold and move to tilt it.
- Use Solo or choose up to three shells in Swarm. Deploy adds the selection to the current GhostShell window. Tap a shell to open its conversation. Hold it for tools including Cheer, Snooze, Pin, Resize and Recall. Drag it onto the × to recall it. Unpin first if it stays put.
- In Chat, action cues play the character’s bundled drawings offline. On eligible devices, opt in to Apple Intelligence in Settings for free text. The preview has no cloud account requirement. Chat history lasts for the app session.
- In Motion Lab, try the available actions, pause playback or switch scenes.

## Deploy options

Tap **Deploy** for the default shown below it. On the pedestal or a full-screen card, use the arrow to pick a destination just for this deployment. **Recall** stays one tap away.

- **In app only** keeps a shell or swarm in GhostShell and skips the Live Activity.
- **Live Activity** adds the Lock Screen and Dynamic Island where supported. This choice requires Live Activities in both GhostShell and iOS Settings.
- In Solo, **Picture in Picture** opens the animated scene. Devices without floating playback offer **Play scene** inside GhostShell. Scenes keep your Live Activities preference.
- **Home Screen widget** shows setup instructions. iOS lets you choose where to place the widget.

## Outside the app

By default on supported iPhones, Solo → Deploy opens the animated scene. Go Home or switch apps while it plays. iOS decides whether to float the video automatically. If automatic start is off, use the Picture in Picture button. The shell moves within the video. iOS owns the window and handles taps on it. Use the system restore control to return to chat, or tap the scene inside GhostShell to chat. Turn off “Default to Picture in Picture in Solo” in Settings for in-app deployment. Drag the video to a corner or pinch to resize. Use the system controls to pause, return or close it. Closing the video leaves your shell deployed. Recall ends the session. If the device lacks Picture in Picture, the same scene plays inside GhostShell.

Each silent video uses the shell’s existing walk and jump drawings against its own artwork. Shells without a jump clip cheer at the turn. The build Mac prepares these videos from local assets. Motion stays within the [system video window](https://support.apple.com/guide/iphone/iphcc3587b5d/ios). iOS controls its position and chrome. The full draggable tray and screen-edge interactions stay inside GhostShell.

With Live Activities enabled on iOS 16.2 or later, deploying requests a Lock Screen activity and a Dynamic Island session on supported iPhones. Long-press the Island for controls. On iOS 17 or later, Snooze, Wake and Recall use App Intents. Tap Chat to open the conversation. Add the small GhostShell widget from the Home Screen widget gallery. Tap its portrait or the Live Activity to open chat, or use Deploy and Recall on iOS 17 and later. The widget uses GhostShell’s logo and Deploy uses your selected shell.

## Recording

For a device check, start the video, go Home and open Settings. Watch for a complete walk in each direction. Test pause, play, moving the window, resizing and returning to the app. Repeat with Snooze, Wake and Recall from the expanded Island. A skipped Picture in Picture test only validates inline playback on that destination.

The [preview workflow](../.github/workflows/ios-preview.yml) builds the app, checks all 13 companions and both scenes, and boots an available iPhone Simulator. It runs the shared behavior fixtures through the app’s linked Rust library and exercises drag, recall, swarm and Lab controls. To repeat these checks in Xcode, select an iPhone Simulator and run RuntimeTests and the two Tour tests named `testDragRecall` and `testSwarmAndLab`.

Use Simulator’s Record Screen command to capture a local session. A Simulator run cannot verify physical device performance, the on-device model or every device authorization prompt.
