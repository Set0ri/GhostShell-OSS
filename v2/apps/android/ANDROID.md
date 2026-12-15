# GhostShell for Android

The preview APK includes the native engine for arm64-v8a and x86_64. It targets Android 8 or later. The APK comes with the original built-in artwork and no provider keys.

## First run

1. Open **Shells** and swipe sideways on the pedestal to choose a companion. The scene follows the swipe and uses the same illustration as the shell’s card. The app starts in Daylight and remembers your chosen theme. Tap **Deploy** to show the selected crew. The number by the shell icon is the crew size. On first use, tap **Settings**, select GhostShell in Android’s list, allow display over other apps and go back. This lets the shells float on your home screen and over other apps. Drag a shell to move it. Tap to open the floating tools. Choose **Recall** under the pedestal to close the overlay.
2. Scroll down to **Shelldex** or tap its heading. Choose the grid or swipe one card at a time. GhostShell remembers that choice. Tap the **Shells** tab again to return to the pedestal. Tap a card to fill the screen. Swipe to browse, or press and hold as you move your finger to see the art in depth. On supported phones the motion button switches tilt on and off. Tap the illustration or **Flip card** to read the reverse. Use **+** to put a shell on stage. Tap the count at the top left, then **Recall** to return one shell to the collection. The small plus on its portrait adds another copy.
3. Open **Chat → Set up AI** or **Settings → Models**. Choose the provider before pasting its key. Choose a model that accepts images if you plan to attach photos. Set the spending limit before testing. **Test model** sends a short greeting and may incur a provider charge. The app estimates costs, so check the provider’s own usage limits too.
4. The microphone uses Android speech recognition. It places a transcript in the chat draft for review. Tap **+** for **Photo**, **Share screen**, **Shells**, and **Actions**. In Chat, choose a shell to direct messages to it. History is shared across shells. Sharing uses Android’s consent picker. While sharing, sending a message can include the current screen frame. Choose **Stop** to end capture. Sent images can appear in local conversation history.
5. Without a provider, the companion can use built-in responses. An offline response doesn’t confirm that a provider received a message or saw an image.

The navigation bar slips away after a pause or a downward scroll. Scroll back up or tap the small chevron to bring it back.

## Create Shell

Open **Lab → Create** to compare the original GhostShell Mech Pilot with its motion preview. The starter uses the packaged 24-frame idle strip. Leave **GhostShell Pilot** as the editable name, then choose **Choose sprite → Use sprite → Sprite strip → Choose action**. Tap **Build and add to stage** to add the new shell alongside the original. **Reset** returns the editor to the starter.

## Screen perception

Choose **Vision** on the pedestal or tap a floating shell and open **Vision**. Overlay permission alone never starts capture. Android asks you to choose what to share.

* **Take a snapshot** or **Snap** opens a single image in the chat draft for review. **Scan** asks the shell about the screen immediately.
* **Share screen** or **Share** includes the latest frame when you send a message. Use **Stop** on the pedestal, in Chat or in the floating Vision tray. A connected model that accepts images is needed for visual answers.

Shells can jump from the floor, climb walls, hang from the ceiling and perch on visible GhostShell cards. During live screen sharing, the app also looks for broad horizontal edges in shared frames. This estimate can miss moving or low-contrast controls. No extra permission is needed for screen borders or cards inside GhostShell.

## Overlay and diagnostics

New shells start at about 22 dp (60% of the previous 36 dp) with a 48 dp touch target. Tap **Tools → Size** to cycle through 36%, 60%, 100% and 145%. Saved size preferences take precedence.

Drag a floating shell to the bottom × to recall it. The target highlights when the shell is close enough. Releasing outside keeps it on screen. Pinned shells must be unpinned in Tools before dragging. Recalling the last shell closes the overlay.

**Settings → Prefs → Profile** changes your name and priorities. Open **Lab → Usage** or **Settings → Stats** for independent **Telemetry** and **Bounding boxes** switches. With the overlay active, tap the frame rate to expand the local readout. The rate counts view callbacks per second, heap measures Java memory, and the physics target is a configured rate. Bounding boxes show shell extents and interaction rings. These diagnostic switches start off in a new process.

## Shelldex artwork

The 13 built-in cards use Set0ri & GhostShell Contributors’ Still Worlds illustrations from `desktop_electron/renderer/assets/shelldex/still-worlds`. The Android build reads `shared/android/prints/index.json` to package only these illustrations. In a full checkout, run `node scripts/oss/android-prints.cjs` to refresh that index after editing the desktop catalog. The preview source archive includes the index and all required WebPs.

## Build the Android preview

Use JDK 21, Gradle 9.3.1, Android SDK 36.1, build tools 36.0.0 and an NDK with API 26 support. The preview was built using NDK r28c and Rust 1.91.1. Set ANDROID_HOME and ANDROID_NDK_HOME to the installed tools. Run from the repository root.

```sh
rustup target add aarch64-linux-android x86_64-linux-android
cargo install cargo-ndk --locked
chmod +x v2/apps/android/gradlew
export KEYSTORE_PATH=/absolute/path/to/release.p12
export KEY_ALIAS=upload
export STORE_PASSWORD_FILE=/absolute/path/to/private-password-file
bash scripts/oss/android-release.sh
```

Use a private password file containing one line. Set KEY_PASSWORD_FILE only if the key has a separate password. The script checks tests, lint, both native libraries, alignment, the release signature and the APK checksum. The signed files appear under `output/android-release/`. The preview certificate is separate from development builds. Android requires the same signing certificate for in-place updates.

Code is distributed under the MIT license. The canonical assets are by Set0ri & GhostShell Contributors under CC BY 4.0. See LICENSE, LICENSE-ASSETS.md, TRADEMARKS.md and assets/PROVENANCE.json.
