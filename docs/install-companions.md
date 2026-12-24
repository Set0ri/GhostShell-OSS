# GhostShell setup

## Give your coding agent its own shell

Paste this into Claude Code, Codex or a local coding agent. This requires a graphical desktop on the computer where the MCP process runs.

> Set up GhostShell on this machine. Check for an existing checkout of https://github.com/Set0ri/GhostShell-OSS and a working Node.js 22 or 24 LTS with npm. If needed, clone the official repo with `git clone --depth 1 https://github.com/Set0ri/GhostShell-OSS.git` into a new user-writable folder. Preserve existing edits. From the repo root run `node scripts/setup-agent.cjs`. Register its printed ghostshell stdio entry in this client’s local MCP settings, preserving other servers. If the name is taken, check it before changing anything. Reload tools if supported. Use shell_list, deploy ghostshell, play cheer and show a hello with shell_say. Confirm shell_status reports deployed. Keep this session’s companion open until I ask for recall. Use your existing model for responses. Never request my API keys or enable screen, camera, microphone or accessibility access for this. If the client has no local MCP support or runs remotely, tell me which local step is missing and show the exact configuration. On a phone use the mobile installation instructions instead.

The setup command installs desktop dependencies when needed and checks the handshake, available tools and default animation. It prints configuration without changing other clients. A client may require a restart or an explicit tool grant. A remote agent runs processes on its host. To display a shell on your screen, configure a local stdio client.

### Manual setup

Run from the checkout. In the commands below, replace `ABSOLUTE_SERVER_PATH` with the full `agent.cjs` path printed by setup. Keep quotes around paths with spaces. Use the printed Node executable in place of `node` if your GUI has a different PATH. Choose just your client.

```sh
node scripts/setup-agent.cjs
claude mcp add --transport stdio ghostshell -- node "ABSOLUTE_SERVER_PATH"
codex mcp add ghostshell -- node "ABSOLUTE_SERVER_PATH"
```

See [Claude Code's local MCP syntax](https://code.claude.com/docs/en/mcp) and [Codex MCP configuration](https://developers.openai.com/codex/mcp/). Other clients can merge the printed entry into their local stdio configuration. Remove that entry to uninstall the integration. Re-run setup after moving the checkout or upgrading a versioned Node executable.

### What the agent controls

Each connection owns one lightweight window. It starts on demand, can be dragged by the character and closes on disconnect or with the × button. Existing dashboard companions stay independent. Only installed GIFs are visible. No network listener or provider key is needed. The desktop app and this agent window have different controls.

| Tool | Example arguments | Result |
| --- | --- | --- |
| shell_list | `{}` or `{"id":"ghostshell"}` | Installed IDs or available actions |
| shell_deploy | `{"id":"ghostshell","corner":"bottom-right"}` | Open this session’s companion or switch shells |
| shell_say | `{"text":"Tests passed."}` | Show up to 240 characters for eight seconds |
| shell_act | `{"action":"cheer","seconds":3}` | Play a local clip for 1–30 seconds, then idle |
| shell_move | `{"corner":"top-left"}` | Move to any primary-screen corner |
| shell_status | `{}` | Read visibility, action, shell ID and window bounds |
| shell_recall | `{}` | Close this companion |

An agent uses its existing model and usage plan to write messages. GhostShell only displays the text. To use your own model or automation, attach the same stdio server to your MCP client, call `shell_list` first and send short updates with `shell_say`. Avoid sensitive text on a shared screen. This interface does not read user chat, capture the screen or accept arbitrary paths or commands.

## Install and compile

[Downloads](https://github.com/Set0ri/GhostShell-OSS/releases) · [ShellDex catalog](https://github.com/Set0ri/Shelldex) · [Build checks](https://github.com/Set0ri/GhostShell-OSS/actions)

### Windows and macOS

Unzip the portable build for your platform in a user-writable directory. Open GhostShell.exe on Windows or GhostShell.app on macOS. These developer builds do not have publisher signatures or Apple notarization. If your OS blocks a build, use the source instructions. No administrator privileges are needed to run from a checkout.

The 15 built-ins work offline. ShellDex downloads require Python 3 on PATH (`python3` on macOS or `python` on Windows). Portable builds store new downloads and Lab creations under the app's user data folder. Source builds and the MCP server use the checkout's `packs/installed` and `packs/local_imported` folders. To use a custom shell with your agent, create it in that checkout.

For a source install, use Git, Node.js 22 or 24 LTS with npm and [Rust with Cargo](https://rustup.rs). The portable app already includes the native runtime. Packaging also requires Python 3. From the repository root run

```sh
rustup target add wasm32-unknown-unknown
npm ci --prefix apps/desktop
npm start --prefix apps/desktop
```

To test and package on the target OS, start with a clean checkout. Use `python3` on macOS or `py -3` on Windows. Choose a new output directory for each build.

```sh
npm test --prefix apps/desktop
python3 scripts/package-desktop.py dist
```

On macOS, install Command Line Tools. On Windows, install the Visual C++ build tools. The Windows launcher `Start-GhostShell.bat -Mode desktop` and `python3 scripts/dev.py run` start the same desktop. Older `v1` and `v2` launch flags are aliases.

#### Visual Scan on macOS

Visual Scan can find window edges without screen access. To find panels inside a window, it inspects a temporary image locally. It doesn't save or send the image.

1. Enable **Window sensing** in GhostShell’s **Settings → General**, open a window and run **Visual Scan**. If prompted, choose **Open Settings**.
2. In **Privacy & Security → Screen & System Audio Recording**, enable the app shown in the prompt. Use **+** to add the exact copy if it's missing. Quit and reopen that app, then scan again.
3. If macOS still denies access after an update or lists an older build, choose **Repair Access…** in the Visual Scan prompt. Check the app name and confirm **Reset & Open Settings**. Add the current copy with **+**, enable it and reopen it.

Repair clears only the Screen Recording decision for copies sharing the displayed app ID. macOS still requires your approval. Source runs under Electron and apps with an unrecognized ID only offer manual setup. If access is restricted by your organization, contact your administrator.

### Android

Use the preview APK on an arm64-v8a or x86_64 Android 8+ device. For developer installation, connect a test phone with USB debugging enabled, authorize that computer and run `adb install -r GhostShell-Android-preview.apk`. If Android reports a signing-key conflict, preserve your existing installation and data. Use a separate test device or build with the matching key.

For Android, use JDK 21, Android SDK 36.1, NDK r28c and Rust with the Android targets. Set ANDROID_HOME and ANDROID_NDK_HOME to your SDK and NDK directories. Use `gradlew.bat` on Windows.

```sh
rustup target add aarch64-linux-android x86_64-linux-android
cargo install cargo-ndk --locked
./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug
python3 tests/android-packages.py
adb install -r apps/android/app/build/outputs/apk/debug/app-debug.apk
```

Verify the APK contains both native libraries before distribution. Read the [Android guide](../apps/android/README.md) for signing and permissions. Deploy asks for overlay access. Use screen sharing or speech only when needed.

### iPhone and iPad

**iOS coming soon.** The [SwiftUI preview](../apps/ios/README.md) runs inside the app on iOS and iPadOS 16 or later. It includes 15 offline companions, a searchable ShellDex and two scenes.

Install Xcode, an iOS Simulator runtime, XcodeGen and Rust as described in the [iOS guide](../apps/ios/README.md). From this checkout, run

```sh
rustup target add aarch64-apple-ios-sim x86_64-apple-ios aarch64-apple-ios
bash apps/ios/build-simulator.sh
open apps/ios/GhostShell.xcodeproj
```

Select an iPhone or iPad simulator and press **⌘R**. The existing December Simulator ZIP works only in Simulator. For a physical device, follow the [signing and build guide](../apps/ios/README.md#run-on-your-own-iphone-or-ipad).

## Create, deploy and connect an AI

Use the source checkout for local packs. Open **Labs → Create shell** and review the three starter loops. For an existing set of approved drawings, the same [ShellLoom importer](create-shell.md) is available in the terminal.

```sh
node apps/desktop/shell.js plan
node apps/desktop/shell.js create Clover --from ./art
node apps/desktop/shell.js deploy loom_clover
```

Use the resulting ID with `shell_deploy` for an agent companion. The full [HD production workflow](shellloom-hd.md) covers original poses, exposure charts, review and safe replacement. Avoid overwriting a previous edition.

For chat inside the desktop app, choose **Settings → AI** and enter a Gemini key locally, or launch from a process with GEMINI_API_KEY or OPENROUTER_API_KEY set by your secret manager. Saved keys in desktop settings take priority and may be stored in plain text. Keep them out of Git, agent prompts and shared configuration. On Android open **Chat → Set up AI**. Provider calls may cost money. The companion animations work offline.
