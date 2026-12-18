# GhostShell for iPhone and iPad

This is the 1.1.0 SwiftUI preview. The public iPhone installer is still coming soon. The simulator package on the December release is an older build.

## Try the preview

Install stable Rust and run `rustup target add aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios`. The app target builds the Rust static library for the selected destination. Use `bash apps/ios/test-offline.sh` for the catalog, behavior and layout checks on a Mac.

Install full Xcode with an iOS Simulator runtime and [XcodeGen](https://github.com/yonaskolb/XcodeGen). From the root of the [iOS preview branch](https://github.com/Set0ri/GhostShell-OSS/tree/codex/ios-shell-stage), run the following commands.

```sh
python3 tools/catalog/restore_growth.py
xcodegen generate --spec apps/ios/project.yml
open apps/ios/GhostShell.xcodeproj
```

Choose the GhostShell scheme and an iPhone destination. Press ⌘R to run the app or ⌘U for the interaction tests. The app supports iOS 16 and later. For the command-line build and resource checks, run `bash apps/ios/build-simulator.sh`.

For a physical device, choose a signing team and a unique bundle identifier for both the app and its widget extension. Keep the extension identifier prefixed with the new app identifier. Register a unique App Group for both targets and set `SHELL_HOME_GROUP` in `apps/ios/project.yml` to that identifier. This lets the app and widget share settings and cropped backgrounds. XcodeGen overwrites manual project settings on regeneration. See [Apple’s device setup guide](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices).

## Explore

- Tap the pedestal name, a collection card or a community result. Tap the art to turn from **Front** to **Details** to **Back**, or use the three icons. Swipe between local cards or drag vertically to tilt. Choose **Select** or **Deploy** to use a shell.
- Open **Oden** or **Milk** and tap **Hatch**. In **Details**, tap the shell or try an action to earn XP. Deploying and chatting also earn XP. The label under the next circle shows when you can choose **Evolve**. The egg and replay buttons let you watch again without changing progress.
- **Settings → Shell evolution** pauses XP and hides the controls. Progress and unlocked forms stay on this device.
- Panorama plays **Idle** automatically for local shells unless Reduce Motion is on. Use the arrows to preview other actions. Tap the bottom row for **Credits**, **Pack** and **Edition**. For a community card, **Open in ShellDex** takes you to the gallery.
- Tap the selected **Back** icon again to change the design or switch the foil shimmer on and off.
- Use Solo or choose up to three shells in Swarm. Deploy adds the selection to the current GhostShell window. Tap a shell to open its conversation. Hold it for tools including Cheer, Snooze, Pin, Resize and Recall. Drag it onto the × to recall it. Unpin first if it stays put.
- In Chat, action cues play the character’s bundled drawings offline. On eligible devices, opt in to Apple Intelligence in Settings for free text. The preview has no cloud account requirement. Chat history lasts for the app session.
- In Motion Lab, try the available actions, pause playback or switch scenes.

## Deploy options

Tap **Deploy** for the default shown below it. On the pedestal or a full-screen card, use the arrow to pick a destination just for this deployment. **Recall** stays one tap away.

- **In app only** keeps a shell or swarm in GhostShell and skips the Live Activity.
- **Lock Screen** starts a Live Activity on the Lock Screen and Dynamic Island where supported. This choice requires Live Activities in both GhostShell and iOS Settings.
- In Solo, **Picture in Picture** opens the animated scene. Devices without floating playback offer **Play scene** inside GhostShell. Scenes keep your Live Activities preference.
- **Home Screen widget** sets the companion for a position. Add the widget from the iOS gallery.

## Match a Home Screen wallpaper

1. Take a full-screen screenshot with the intended area empty. Keep the wallpaper, icon size, appearance and page layout fixed. Use the standard full-color style. In tinted or clear modes iOS controls the background.
2. Add GhostShell at the desired size and position. Small, medium and large are supported. Take a second screenshot with the widget in place if you want a guide.
3. Choose **Deploy → Home Screen widget** or open **Settings → Home Screen**. Choose the size and position. The editor uses the dimensions reported by an installed widget. Before its first refresh a size slider lets you adjust the estimate.
4. Choose **Match wallpaper**. Select the clean screenshot first and the guide second. You can also paste both images in that order. GhostShell looks for the changed region, checks the edges and previews the crop automatically. If only one image is selected or the match is ambiguous, drag the frame and use the arrows to nudge it by a pixel. **Align** lets you adjust an automatic result. Tap **Save** when ready. Only the crops are saved. You can align several sizes and positions before saving or clear a crop with ×.
5. On iOS 17 or later, hold the widget and choose **Edit Widget** to match one of four saved positions. Each has a companion, tap preference and a separate crop per size. After moving a widget, pick the corresponding position or realign it in GhostShell. WidgetKit doesn't supply the cell or page. A static crop cannot follow dynamic wallpapers or system effects.

On iOS 17 or later, tap a shell to reveal Chat and Play. Larger widgets include Snooze. The large widget also has Live Activity controls for Deploy and Recall. Tap the gear or the shell to close the tray. **Tap shell → Chat** still opens the conversation directly. Earlier iOS versions open Chat.

For a quieter Home Screen, [switch to Large icons](https://support.apple.com/guide/iphone/iph385473442/ios) before matching the wallpaper. This hides names across the entire Home Screen. On iOS 26 and later the widget shades the top and bottom of the displayed crop to soften the system highlight. iOS controls the outer rim and shadows.

**Roam inside widget** schedules a welcome crossing after 45 seconds and another every five minutes. iOS chooses when to display each update and may skip or delay them. Each crossing uses a short sequence of existing walk and jump drawings in a single [WidgetKit timeline](https://developer.apple.com/documentation/widgetkit/timeline). Shells without a jump use their cheer drawings. iOS can combine or skip poses. Opening the tools or putting a shell to sleep suspends the route. Reduce Motion and reduced luminance suppress transitions.

## Outside the app

By default on supported iPhones, Solo → Deploy opens the animated scene. Go Home or switch apps while it plays. iOS decides whether to float the video automatically. If automatic start is off, use the Picture in Picture button. The shell moves within the video. iOS owns the window and handles taps on it. Use the system restore control to return to chat, or tap the scene inside GhostShell to chat. Turn off “Default to Picture in Picture in Solo” in Settings for in-app deployment. Drag the video to a corner or pinch to resize. Use the system controls to pause, return or close it. Closing the video leaves your shell deployed. Recall ends the session. If the device lacks Picture in Picture, the same scene plays inside GhostShell.

Each silent video uses the shell’s existing walk and jump drawings against its own artwork. Shells without a jump clip cheer at the turn. The build Mac prepares these videos from local assets. Motion stays within the [system video window](https://support.apple.com/guide/iphone/iphcc3587b5d/ios). iOS controls its position and chrome. The full draggable tray and screen-edge interactions stay inside GhostShell.

With Live Activities enabled on iOS 16.2 or later, deploying requests a Lock Screen activity and a Dynamic Island session on supported iPhones. Long-press the Island for controls. On iOS 17 or later, Snooze, Wake and Recall use App Intents. Tap Chat to open the conversation. To keep a shortcut after the session ends, customize your Lock Screen and add GhostShell as a circular or rectangular widget. Tap to open Chat for its companion.

## Transparent Picture in Picture test

Choose GhostShell and open its scene. **Try transparent video** switches from the artwork to a silent HEVC movie with alpha. Press **Picture in Picture** and go Home. Wait for the controls to fade, then open Settings. Inspect the space around the shell for an opaque fill, border or shadow. The movie itself has an alpha track. AVKit controls the floating window and may composite the video onto an opaque surface. The shell moves within the video frame.

The standalone **GhostShell Flight** app uses the same player and media, with no widget extension or App Group. To build it from source, run `xcodegen generate --spec apps/ios/flight.yml`, open `apps/ios/GhostShellFlight.xcodeproj` and select an Apple signing team and your iPhone. Toggle the moon to check the background behind the video before entering Picture in Picture.

To reproduce the 60 fps transport from the existing whole drawings, use a Mac with HEVC alpha encoding support and a fresh output path. The original GIF delays determine when each drawing changes.

```sh
swiftc -parse-as-library apps/ios/Tools/PrepareAlpha.swift -o /tmp/prepare-ghostshell-alpha
/tmp/prepare-ghostshell-alpha assets/characters/ghostshell /tmp/ghostshell-alpha.mov
```

## Recording

For a device check, start the video, go Home and open Settings. Watch for a complete walk in each direction. Test pause, play, moving the window, resizing and returning to the app. Repeat with Snooze, Wake and Recall from the expanded Island. A skipped Picture in Picture test only validates inline playback on that destination.

The preview workflow selects the iPhone 18 Pro with iOS 27.2. The Flight workflow builds an unsigned device app and records simulator playback. Its short-lived encrypted archive includes the Xcode project and the device build. To capture your own session locally, use Simulator’s Record Screen command. A Simulator capture cannot verify physical device performance, the on-device model, or every device-specific authorization prompt.
