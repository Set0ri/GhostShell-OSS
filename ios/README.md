# Build GhostShell for iPhone and iPad

**iOS coming soon.** This branch is a buildable SwiftUI preview for iOS and iPadOS 16 or later. Open the app to browse 13 built-in companions, play their available actions and switch between two scenes. It works offline. Desktop overlays, chat and MCP control are outside this preview.

## Start on a Mac

Install the full [Xcode app](https://developer.apple.com/xcode/) and open it once to finish setup. In Xcode Settings, install an iOS Simulator runtime under Components or Platforms. Install [XcodeGen](https://github.com/yonaskolb/XcodeGen) with `brew install xcodegen` if you use Homebrew.

Clone the whole branch so the app can include its artwork. If you already have this branch checked out, start in its repository root.

```sh
git clone --depth 1 --branch codex/ios-preview https://github.com/Set0ri/GhostShell-OSS.git GhostShell-iOS
cd GhostShell-iOS
xcodegen generate --spec ios/project.yml
open ios/GhostShell.xcodeproj
```

## Run in Simulator

1. In Xcode, select the **GhostShell** scheme and an iPhone or iPad simulator.
2. Press **⌘R**. Simulator builds need no development team or provider key.
3. Search for **Orbi**, choose a shell, play an action, then change the scene using the toolbar. If Reduce Motion is on, press Play to start playback.

To check the build from Terminal, run the same command as this branch's automated test from the repository root.

```sh
bash ios/build-simulator.sh
```

It generates the Xcode project, builds the simulator app and checks the 13 bundled idle animations and both backgrounds. With one simulator already running, you can install and launch the result.

```sh
xcrun simctl install booted ios/build/Build/Products/Debug-iphonesimulator/GhostShell.app
xcrun simctl launch booted com.ghostshell.oss.companion
```

## Run on your own iPhone or iPad

1. Add your Apple Account in Xcode Settings. Connect and pair your device with the Mac.
2. Select the **GhostShell** project and target. Under **Signing & Capabilities**, enable automatic signing, choose your team and set a unique bundle identifier.
3. Select the connected device as the run destination. Follow any Developer Mode or trust prompts on that device, then press **⌘R**. See [Apple’s device setup guide](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices) for pairing and signing help.

The simulator ZIP on the December release only runs in Simulator. A physical device needs your own signed build. Regenerating the Xcode project resets manual signing choices. Keep personal signing settings out of version control.

## Troubleshooting

- **Xcode can’t find the iOS SDK.** Select the full Xcode app under Xcode Settings → Locations → Command Line Tools. Check that `xcrun --sdk iphonesimulator --show-sdk-path` prints a path.
- **No simulator destination appears.** Install a simulator runtime in Xcode and choose a matching simulator in the destination menu.
- **Artwork is missing.** Confirm that `assets/characters` and `desktop_electron/renderer/assets/labs` are present in your checkout. Run the build script again from its root.
