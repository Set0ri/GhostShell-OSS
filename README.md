<div align="center">

<img src="apps/android/app/src/main/res/drawable/ic_ghostshell_logo.png" alt="" width="72">

# GhostShell

**A little companion that walks along your windows, lives on a painted island and can speak for your coding agent.**

[Windows](#windows) · [macOS](#on-your-desktop) · [Android](#android) · [iOS preview](#ios-preview) · iPhone and iPad release coming soon

[Download GhostShell](https://github.com/Set0ri/GhostShell-OSS/releases/latest) · [Set up an agent](#give-your-agent-a-shell) · [Browse all 108 shells](docs/shells.md) · [Create a shell](#create-a-shell)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/tour/deploy-dark.webp">
  <img src="docs/media/tour/deploy-light.webp" width="100%" alt="Deploy with a companion on a floating island, an action picker and the Starters collection">
</picture>

</div>

## Meet your first shell

A *shell* is an animated character. Choose one in **Deploy**, preview a movement, then press **Deploy** to bring it onto your desktop. **Recall** brings it back. All 15 built-in shells work offline without an API key.

<table>
<tr>
<td width="40%"><img src="docs/media/tour/sakura-falls.gif" width="100%" alt="GhostShell jumping beneath the waterfall as petals drift across Sakura Falls"></td>
<td width="60%"><img src="docs/media/tour/islands.webp" width="100%" alt="The island picker showing First Light and a grid of painted islands"></td>
</tr>
</table>

The island button opens **66 paintings**. Search by name or effect, from fireflies to falling petals. The stacked cards beside it switch variations. Each shell remembers its island.

## On your desktop

Click the GhostShell icon in the **Mac menu bar** or **Windows system tray** to see your crew. On Mac you can also press **⌘⇧M** in GhostShell. Right-click the icon for the native menu.

- Choose **Deploy** or start typing a name to search installed companions. Select a companion on the desktop list to open its controls.
- **Hide crew** clears the screen temporarily. **Show crew** brings everyone back. Use the empty shell beside a name to recall one companion, or **Recall all** to send everyone home.

Click a deployed shell to open its floating controls. The gear lets you pin it in place, give it a treat or put it to sleep. The speech bubble opens a reply box beside your shell, so you can chat without switching windows.

<p align="center">
  <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/af94ac89a2e2c65f4e566ad6eab8dd18f6ddc918/floating-dock.gif" width="48%" alt="GhostShell’s floating dock opens to show quick controls, then the camera and attachment tools">
  <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/af94ac89a2e2c65f4e566ad6eab8dd18f6ddc918/reply.webp" width="48%" alt="GhostShell asks for a race above the floating message field on a rooftop at dusk">
</p>

Try moving a window while your shell sits on its edge. Close the window and watch it drop. For a quiet desk, choose **Settings → Activity → Still**.

<details>
<summary>Watch a shell follow a moving window</summary>

<p align="center">
  <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/af94ac89a2e2c65f4e566ad6eab8dd18f6ddc918/ledge.gif" width="78%" alt="In a behavior demo, GhostShell jumps onto a test window, rides the moving ledge and lands when it closes">
</p>

</details>

## Swarm

Turn on **Swarm** above the collection. Try **Gather**, **Sky drop** or **Cheer** on the [preview stage](#windows). Press **Deploy Crew** to bring the whole group onto your desktop.

<p align="center">
  <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/af94ac89a2e2c65f4e566ad6eab8dd18f6ddc918/swarm-menu.webp" width="48%" alt="The right-click menu shows Stack Tower, Run Sprint Race and Play Leapfrog beside three deployed shells">
  <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/af94ac89a2e2c65f4e566ad6eab8dd18f6ddc918/leapfrog.gif" width="48%" alt="GhostShell, Ignis and Ghost take turns jumping over one another by the sea">
</p>

Right-click a deployed shell and scroll to **Group Play**. Try **Play Leapfrog**, start a sprint race or see how many shells you can balance in **Stack Tower**. Nearby shells can also [meet on their own](docs/physical-behavior.md).

<details>
<summary>Watch three shells build a moving tower</summary>

<p align="center">
  <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/af94ac89a2e2c65f4e566ad6eab8dd18f6ddc918/tower.gif" width="86%" alt="GhostShell walks along the waterfront with Ignis and Ghost riding above it">
</p>

</details>

## Build a collection

**Starters** is the preinstalled collection. New desktop production builds include 54 public editions on 38 cards, led by Oden, Milk, GhostShell and Ghost. Multiple editions share one card. Switch styles using the portraits under the card number. Hinata opens in Plum Blossom on a fresh profile. You can switch back to Hyuga on the same card.

Open **ShellDex → Browse community shells** to preview other characters, see their terms and choose a download resolution. You can follow the transfer on the card. Completed downloads join **All**. Your installed shells and saved selection stay on this device.

**Atelier** opens with Brio on a fresh workspace. Explore the turnaround and play Idle or Walk. Choose **Create shell** to start a separate draft. [Desktop packaging and local editions](packs/README.md#first-run-collection)

<p align="center">
  <img src="docs/media/tour/milk.webp" width="31%" alt="Milk’s illustrated card on The First Feather">
  <img src="docs/media/tour/growth.webp" width="31%" alt="Milk’s egg, current level, action preview and next evolution">
  <img src="docs/media/tour/card.gif" width="31%" alt="GhostShell’s card turning from its island portrait to details, the Eclipse back and the front again">
</p>

Click the character on the island to open its card. Try an action, inspect the credits or turn the card over. On Oden and Milk’s cards you can also check growth and replay earlier stages.

[Illustrated index](docs/shells.md) · [Installation and review](docs/shelldex.md) · [Pack format](packs/README.md)

## Give your agent a shell

A local MCP client can put a companion in its own window, play an action and display a message. It uses your agent’s existing model. The window closes when the client disconnects.

Paste this into a coding agent running on your desktop.

> Set up GhostShell from https://github.com/Set0ri/GhostShell-OSS using Node.js 22 or 24 LTS. Reuse my checkout if present and preserve my edits. Run `node scripts/setup-agent.cjs` from the repo root. Add the printed GhostShell stdio entry to this client’s local MCP configuration, keeping other servers. Reload tools if supported. Call `shell_list`, deploy `ghostshell`, play `cheer`, say hello and verify with `shell_status`. Leave other companions and screen access alone.

[Manual MCP setup and removal](docs/install-companions.md#give-your-coding-agent-its-own-shell) · [Optional in-app chat and vision](docs/install-companions.md#create-deploy-and-connect-an-ai)

## Create a shell

Open **Atelier → Create shell** and give your character a name and a short description. Choose a side panel or the full page. On a phone, the steps stay at the bottom.

<img src="docs/media/tour/atelier.webp" width="100%" alt="Atelier’s connected steps from Brainstorm through Front and back, Look Book, Turnaround, Motion, Review and Binder">

Start with five designs. Pick any one, write what to keep or change, and choose **5 variations**. Each round branches from the selected design. Go back to any earlier sheet to try another direction.

<p align="center">
  <img src="docs/media/tour/brainstorm.webp" width="30%" alt="Five original courier concepts in the phone layout">
  <img src="docs/media/tour/feedback.webp" width="30%" alt="A note requesting a golden sprout on one design directly in the branch graph">
  <img src="docs/media/tour/compare.webp" width="30%" alt="Comparing the original long-eared courier with its mint satchel variation">
</p>

<details>
<summary>See how the courier designs branched on desktop</summary>

<img src="docs/media/tour/branches.webp" width="100%" alt="Four sheets tracing two branches from the original five designs">

These Atelier screenshots use a sample project with local test drawings. You can import your own sheets or [connect a generator](docs/shell-studio.md#choose-a-generator). The jobs tray shows progress, cancellation and saved results while you work on another draft. Keep the page open until jobs finish.

</details>

1. **Design** — Review the front and back, choose a Look Book reference and approve the four-view turnaround.
2. **Motion** — Plan each action in [ShellLoom](docs/shellloom.md). Walk and run have separate key poses and timing. For longer actions, the optional [video study tool](docs/keyframe-video.md) previews 2–7 seconds from eight reviewed drawings.
3. **Review** — Watch the loops, check foot contacts and approve the takes you want. Shell Binder exports the approved scope. [Save a local edition](docs/shell-studio.md#save-to-the-local-registry) or [prepare a contribution](CONTRIBUTING.md).

## Platform tour

### Windows

Choose **Edit crew** to swap companions. Click the scene name to switch from dusk to moonrise, or drag a shell to the edge of the stage to make it climb.

<p align="center">
  <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/af94ac89a2e2c65f4e566ad6eab8dd18f6ddc918/windows-crew-picker.webp" width="48%" alt="The Edit crew window in the Windows app with GhostShell, Ghost and Orbi Navy selected">
  <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/af94ac89a2e2c65f4e566ad6eab8dd18f6ddc918/windows-swarm.webp" width="48%" alt="Windows Deploy view with the three companions on a sunset stage above the collection">
</p>

<img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/af94ac89a2e2c65f4e566ad6eab8dd18f6ddc918/windows-stage.gif" width="100%" alt="The Windows Swarm stage at moonrise as the crew gathers, falls from the sky and cheers">

### Android

Preview a crew on the Swarm stage. Allow **Display over other apps** to take it to your Home screen or another app. Tap a shell to open its tools, or drag it to **×** to recall just that shell.

<p align="center">
  <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/af94ac89a2e2c65f4e566ad6eab8dd18f6ddc918/android-solo.webp" width="31%" alt="Android Solo view with GhostShell above the Shelldex collection">
  <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/af94ac89a2e2c65f4e566ad6eab8dd18f6ddc918/android-stage.gif" width="31%" alt="Three shells on the Android Swarm stage as the sunset changes to moonlight">
  <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/af94ac89a2e2c65f4e566ad6eab8dd18f6ddc918/android-tray.gif" width="31%" alt="GhostShell opens the floating tray over Android Clock and is dragged to the recall target">
</p>

### iOS preview

Swipe through Shelldex, then deploy a shell inside GhostShell. Hold it to open the tools. On iOS 17 or later, tap the Home Screen widget to play an action. You can [match the widget to your wallpaper](apps/ios/README.md#match-a-home-screen-wallpaper).

<p align="center">
  <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/af94ac89a2e2c65f4e566ad6eab8dd18f6ddc918/ios-shelldex.webp" width="31%" alt="Orbi Navy on the Blue Hour card in the iPhone Shelldex">
  <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/af94ac89a2e2c65f4e566ad6eab8dd18f6ddc918/ios-tools.gif" width="31%" alt="Orbi Pink deploys in the iOS app and opens its floating controls">
  <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/af94ac89a2e2c65f4e566ad6eab8dd18f6ddc918/ios-widget.gif" width="31%" alt="GhostShell jumps inside the iPhone Home Screen widget after Play is tapped">
</p>

<details>
<summary>Watch GhostShell snooze and wake on Dynamic Island</summary>

Choose **Lock Screen** in the Deploy menu to start a Live Activity on supported devices.

<p align="center">
  <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/af94ac89a2e2c65f4e566ad6eab8dd18f6ddc918/ios-activity.gif" width="64%" alt="The expanded Live Activity switches from Deployed to Snoozing and back on an iPhone">
</p>

</details>

<sub>Desktop overlays are shown against GhostShell’s own scenery. The phone captures show Android 2.0.12 on an emulator and the iOS 1.1.0 preview in Simulator.</sub>

## Install and run

| Platform | Start here |
| --- | --- |
| Windows and macOS | Unzip the [portable build](https://github.com/Set0ri/GhostShell-OSS/releases/latest) and open GhostShell. The developer builds are unsigned. [Desktop setup](docs/install-companions.md#windows-and-macos) |
| Android | [Install the Android app](apps/android/README.md) and grant overlay access when prompted. |
| iPhone and iPad | [Build the iOS preview on a Mac](apps/ios/README.md). Explore the in-app stage, widgets and Live Activities. |

Some screenshots include optional packs. Pack downloads require Python 3 on desktop. [Release notes](https://github.com/Set0ri/GhostShell-OSS/releases) list what’s in each packaged build.

## Building from source

For desktop, install Git, Node.js 22 or 24 LTS with npm, Python 3 and [Rust](https://rustup.rs). Follow the [platform guide](docs/install-companions.md#install-and-compile) for native build tools.

```sh
git clone https://github.com/Set0ri/GhostShell-OSS.git
cd GhostShell-OSS
rustup target add wasm32-unknown-unknown
npm ci --prefix apps/desktop
npm start --prefix apps/desktop
```

The first desktop build fetches and verifies 94 MB of Mother and Kaajal artwork. [Prepare the artwork offline](packs/README.md#offline-starter-artwork) if needed. On Windows you can use `Start-GhostShell.bat` after setup.

<details>
<summary>Mobile builds and contributor checks</summary>

Mobile builds restore 94 Oden and Milk clips from two ShellDex packs, about 1.9 GB on first use. For an offline build, run `python3 tools/catalog/restore_growth.py --packs /path/to/zips` with both ZIPs. After [Android setup](docs/install-companions.md#android), run `python3 scripts/dev.py android --action install` with an emulator or authorized phone connected.

```sh
node --test tests/repository-layout.test.cjs
python3 scripts/dev.py test --scope atelier
npm test --prefix apps/desktop
```

The [architecture map](docs/ARCHITECTURE.md) covers the [apps](apps/), [shared runtime](engine/), [Atelier](atelier/) and [integrations](integrations/). See the [migration guide](docs/repository-migration.md) for older paths.

</details>

## Contributing and licensing

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Trademarks](TRADEMARKS.md)

Source code is licensed under [MIT](LICENSE). Original GhostShell artwork, sprites and brand assets are licensed under [CC BY 4.0](LICENSE-ASSETS.md) © 2026 Set0ri. See the [asset credits](assets/PROVENANCE.json) and check individual pack terms before sharing artwork.
