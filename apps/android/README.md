# GhostShell for Android

Open this directory in Android Studio. Run the following from the repository root after [installing the Android prerequisites](../../docs/install-companions.md#android). The Gradle wrapper selects the build tool version.

```sh
./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug
python3 tests/android-packages.py
```

The app and its tests live in `app/src/`. Gradle links the Rust engine and packages shared scenes, cards and behavior from the repository root. The debug APK is in `app/build/outputs/apk/debug/` under this directory.


The preview APK includes the native engine for arm64-v8a and x86_64. It targets Android 8 or later. The APK comes with the original built-in artwork and no provider keys.

The installed app uses Rust for simulation, provider decisions, budgets and saved state. The Kotlin reference implementation runs only in JVM tests. The host JNI tests also exercise a native session and a save across restarts.

## First run

1. Open **Shells**. In **Solo**, swipe the pedestal to choose one shell. In **Swarm**, the pedestal becomes a shared stage. Tap the group icon below the stage to edit the lineup. The other controls gather or spread the shells, drop them from the sky, make them cheer, change the scene and pause playback. Tap a shell to make it jump. You can preview the stage without granting overlay access.
2. Tap **Deploy** to put the selection on your home screen and over other apps. On first use, choose **Settings**, select GhostShell, allow display over other apps and return. Switching modes, editing a swarm and browsing cards leave the running shells alone. If you preview a different lineup, **Deploy** replaces the current one and **Recall** brings the current one back. To recall just one, drag it to ×.
3. Go Home or open another app. Tap a shell to open its floating controls. Choose **Chat** to reply without leaving your current app. Android may hide overlays on sensitive screens.

### Shelldex

Switch between the grid and a single swipeable card below the scene. In Solo, swiping the pedestal or the single card moves both together. In Swarm, use **+** or the checkmark on a grid card to edit the lineup. A swarm needs at least two different shells. Tap **Shelldex** to scroll to the cards or tap **Shells** again to return to the top.

Tap a card to fill the screen. Swipe to browse, or hold and move your finger to see the art in depth. On supported phones you can switch motion tilt on and off. Tap the illustration to cycle through **Front**, **Details** and **Back**, or use the three icons below the card. **Customize** opens the store for that shell. **About → Stage controls** opens advanced controls for the current lineup.

### Oden and Milk

Open either card and tap **Hatch**. Once the egg opens, you can deploy directly if no shell is out. Tap the egg in **Details** to replay it.

Taps, play, deploying and in-app conversation earn XP. The next circle shows the level needed to evolve. At levels 4, 9, 14 and 20, choose **Evolve** in **Details** to reveal the next form. Replays keep your progress. Turn off **Shell evolution** in Settings to pause XP and hide the controls. Each shell keeps its form on this device.

### Chat

1. Open **Chat → Set up AI** or **Settings → Models**. Choose the provider before pasting its key. Choose a model that accepts images if you plan to attach photos. Set the spending limit before testing. **Test model** sends a short greeting and may incur a provider charge. The app estimates costs, so check the provider’s own usage limits too.
2. The microphone uses Android speech recognition. It places a transcript in the chat draft for review. Tap **+** for **Photo**, **Share screen**, **Shells**, and **Actions**. In Chat, choose a shell to direct messages to it. History is shared across shells. Sharing uses Android’s consent picker. While sharing, sending a message can include the current screen frame. Choose **Stop** to end capture. Sent images can appear in local conversation history.
3. Without a provider, the companion can use built-in responses. An offline response doesn’t confirm that a provider received a message or saw an image.

The navigation bar slips away after a pause or a downward scroll. Scroll back up or tap the small chevron to bring it back.

## First week together

The first deployment starts a local clock. Each scene uses short actions from the installed shell pack, followed by a single speech bubble. Tap the reply arrow beside the name to start a conversation. An available second shell can join in. With one shell, the lead performs the full sequence.

| Since deployment | What happens | A line you might see |
| --- | --- | --- |
| First few seconds | A look up, a wave and a wave back | “We both wanted to say hi first.” |
| About a minute | Bounce, look up and try the nearest wall | “Think I can reach the ceiling?” |
| 5 minutes | A hop, a bigger jump and a cheer | “We practiced that in the elevator.” |
| 30 minutes | A tiny tea break | “Three cups. One’s yours.” |
| 1 hour | A hop and a wave turn into a little dance | “We started a very small fan club for you.” |
| 10 hours | Settle in with a book | “I found a reading nook down here.” |
| 24 hours | Wave, jump and sit together | “Hello again. I saved your spot.” |
| 48 hours | Look up, wave and set off for another climb | “Race you to the top?” |
| 72 hours | A dance in two parts | “We finally got the steps right.” |
| 1 week | A wave, a leap, a cheer and a victory pose | “A week together. I’m glad I landed here.” |

These are the earliest times. GhostShell waits for the overlay to be active and a free shell to land. It skips missed scenes and keeps just the latest one. A tap or drag can interrupt the sequence. Pinned and sleeping shells sit out. The scenes pause during chat, dictation, screen capture and Do Not Disturb, and when Android animations are disabled. A climb depends on an available route.

To turn the scenes off, open **Settings → Prefs → Shell → First week together**. The schedule saves the first deployment time and the last scene started on this device. It never starts screen sharing, listens for speech or calls an AI service.

## Play with a shell

Tap a deployed shell and choose **Vision → Voice input**. Try “Jump”, “Wave”, “Please sit” or “Everyone, dance”. Group requests include available deployed shells and leave the crew size unchanged. For an editable message, use the microphone inside the chat composer.

In floating chat, type `/jump`, `/wave`, `/dance`, `/sit` or `/popcorn`. Try `/all dance` for the crew. Tap **Tools → Snooze** to let a shell rest. Tap a sleeping shell to wake it. Tap again to open its tray.

## Create Shell

Open **Lab → Create** to compare the original GhostShell Mech Pilot with its motion preview. The starter uses the packaged 24-frame idle strip. Leave **GhostShell Pilot** as the editable name, then choose **Choose sprite → Use sprite → Sprite strip → Choose action**. Tap **Build shell** to save the new shell in Shelldex. Choose it in Solo or add it to a swarm before you deploy. **Reset** returns the editor to the starter.

## Screen perception

Choose **Settings → Prefs → Privacy → Vision** or tap a floating shell and open **Vision**. Overlay permission alone never starts capture. Android asks you to choose what to share.

* **Take a snapshot** or **Snap** opens a single image in the chat draft for review. **Scan** asks the shell about the screen immediately.
* **Share screen** or **Share** includes the latest frame when you send a message. Use **Stop** in Chat or the floating Vision tray, or **Stop sharing** under Privacy. A connected model that accepts images is needed for visual answers.

Shells can jump from the floor, climb walls, hang from the ceiling and perch on visible GhostShell cards. During live screen sharing, the app also looks for broad horizontal edges in shared frames. This estimate can miss moving or low-contrast controls. No extra permission is needed for screen borders or cards inside GhostShell.

## Floating controls

* Tap a deployed shell for **Chat**, **Vision** and **Shell tools**. In Swarm, tap the shell you want to talk to. Tap it again to close its tray. Hold an icon, then slide your finger across the tray to read each label. Lift to finish exploring. Tap an icon to use it.
* Swipe a message to either side to dismiss it. Swipe vertically to read a longer reply. The reply arrow and close button stay beside the speaker’s name.
* Pull the composer down or tap its chevron to minimize it. Your draft stays with that shell. Tap **+** for more tools. Type `@` to filter the deployed shells or `/all` to find group actions. Pick a suggestion, then tap Send.
* The microphone changes color while listening. Tap it again to stop. A live screen share has a separate **Stop** control above the message field.

## Overlay and diagnostics

New shells start at about 33 dp (87 pixels on a 420 dpi phone) with a minimum 48 dp touch target. Tap **Tools → Size** to cycle through 36%, 55%, 100% and 145%. Saved size preferences take precedence.

Drag a floating shell to the bottom × to recall it. The target highlights when the shell is close enough. Releasing outside keeps it on screen. Pinned shells must be unpinned in Tools before dragging. Recalling the last shell closes the overlay.

**Settings → Prefs → Profile** changes your name and priorities. Open **Lab → Usage** or **Settings → Stats** for independent **Telemetry** and **Bounding boxes** switches. With the overlay active, tap the frame rate to expand the local readout. Drag the compact monitor or its expanded title to move it. The rate counts view callbacks per second, heap measures Java memory, and the physics target is a configured rate. Bounding boxes show shell extents and interaction rings. These diagnostic switches start off in a new process.

## Shelldex artwork

The shared mobile bundle includes Oden and Milk, their hatch performances, scores and five ages. From the repository root, run `node tools/catalog/mobile-growth.cjs` to check the rules against desktop and verify the clips. Add `--refresh` in a checkout with the full desktop packs to copy updated deliveries. Keep the two AAC scores in `shared/shelldex/growth` when refreshing.

The 13 built-in cards use Set0ri & GhostShell Contributors’ Still Worlds illustrations from `shared/scenes/still-worlds`. The Android build reads both catalogs in `shared/mobile/prints/` to select the illustrations. In a full checkout, run `node scripts/oss/android-prints.cjs` to refresh that index after editing the desktop catalog. The preview source archive includes the index and all required WebPs.

The mobile Swarm backdrops are exports of the GhostShell desktop Swarm Labs landscape in `apps/desktop/renderer/js/components/swarm_landscape.js` with the dawn, dusk and night palettes in `renderer/css/swarm.css`.

## Build the Android preview

Use JDK 21, Gradle 9.3.1, Android SDK 36.1, build tools 36.0.0 and an NDK with API 26 support. The preview was built using NDK r28c and Rust 1.91.1. Set ANDROID_HOME and ANDROID_NDK_HOME to the installed tools. Run from the repository root.

```sh
rustup target add aarch64-linux-android x86_64-linux-android
cargo install cargo-ndk --locked
export KEYSTORE_PATH=/absolute/path/to/release.p12
export KEY_ALIAS=upload
export STORE_PASSWORD_FILE=/absolute/path/to/private-password-file
bash scripts/oss/android-release.sh
```

Use a private password file containing one line. Set KEY_PASSWORD_FILE only if the key has a separate password. The script checks tests, lint, both native libraries, alignment, the release signature and the APK checksum. The signed files appear under `output/android-release/`. The preview certificate is separate from development builds. Android requires the same signing certificate for in-place updates.

Code is distributed under the MIT license. The canonical assets are by Set0ri & GhostShell Contributors under CC BY 4.0. See LICENSE, LICENSE-ASSETS.md, TRADEMARKS.md and assets/PROVENANCE.json.
