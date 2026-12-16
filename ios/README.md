# GhostShell for iPhone and iPad

This is the 1.1.0 SwiftUI preview. The public iPhone installer is still coming soon. The simulator package on the December release is an older build.

## Try the preview

Install full Xcode with an iOS Simulator runtime and [XcodeGen](https://github.com/yonaskolb/XcodeGen). From the root of the [iOS preview branch](https://github.com/Set0ri/GhostShell-OSS/tree/codex/ios-shell-stage), run the following commands.

```sh
xcodegen generate --spec ios/project.yml
open ios/GhostShell.xcodeproj
```

Choose the GhostShell scheme and an iPhone destination. Press ⌘R to run the app or ⌘U for the interaction tests. The app supports iOS 16 and later. For the command-line build and resource checks, run `bash ios/build-simulator.sh`.

For a physical device, choose a signing team and a unique bundle identifier for both the app and its widget extension. Keep the extension identifier prefixed with the new app identifier. XcodeGen overwrites manual project settings on regeneration. See [Apple’s device setup guide](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices).

## Explore

- Swipe the pedestal or switch from grid to single card. Tap a card for a full-screen view, swipe to browse, or hold and move to tilt it.
- Use Solo or choose up to three shells in Swarm. Deploy adds the selection to the current GhostShell window. Tap a shell for Chat, Cheer, Snooze, Pin, Resize and Recall. Drag it onto the × to recall it. Unpin first if it stays put.
- In Chat, action cues play the character’s bundled drawings offline. On eligible devices, opt in to Apple Intelligence in Settings for free text. The preview has no cloud account requirement. Chat history lasts for the app session.
- In Motion Lab, try the available actions, pause playback or switch scenes.

## Outside the app

A floating iPhone window belongs to the app’s own scene. The full draggable tray stays inside GhostShell. iOS manages the placement, visibility and lifetime of Live Activities. See [Apple’s scene model](https://developer.apple.com/documentation/uikit/scenes) and [interactive Live Activities](https://developer.apple.com/documentation/widgetkit/adding-interactivity-to-widgets-and-live-activities).

With Live Activities enabled on iOS 16.2 or later, deploying requests a Lock Screen activity and a Dynamic Island session on supported iPhones. Long-press the Island for controls. On iOS 17 or later, Snooze, Wake and Recall use App Intents. Tap Chat to open the conversation. Add the small GhostShell widget from the Home Screen widget gallery. Tap its portrait to open the stage, or use Deploy and Recall on iOS 17 and later. The widget uses GhostShell’s logo and Deploy uses your selected shell.

## Recording

The preview workflow selects the iPhone 18 Pro with iOS 27.2. It runs the app through XCTest, records the simulator display and uploads only a short-lived encrypted archive. To capture your own session locally, use Simulator’s Record Screen command. A Simulator capture cannot verify physical device performance, the on-device model, or every device-specific authorization prompt.
