<div align="center">

<img src="apps/android/app/src/main/res/drawable/ic_ghostshell_logo.png" alt="" width="72">

# GhostShell

**A little companion that walks along your windows, lives on a painted island and can speak for your coding agent.**

Windows · macOS · Android · iOS coming soon

[Download GhostShell](https://github.com/Set0ri/GhostShell-OSS/releases/latest) · [Set up an agent](#give-your-agent-a-shell) · [Browse all 100 shells](docs/shells.md) · [Create a shell](#create-a-shell)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/tour/deploy-dark.webp">
  <img src="docs/media/tour/deploy-light.webp" width="100%" alt="Deploy with a companion on a floating island, an action picker and the Starters collection">
</picture>

</div>

## Meet your first shell

A *shell* is an animated character. Choose one in **Deploy**, preview a movement, then press **Deploy** to bring it onto your desktop. **Recall** brings it back. All 15 built-in shells work offline without an API key.

Try moving a window while your companion sits on the edge. Turn on **Swarm** to let several shells meet, or choose **Settings → Activity → Still** for a quiet desk. [How movement and encounters work](docs/physical-behavior.md)

<table>
<tr>
<td width="40%"><img src="docs/media/tour/sakura-falls.gif" width="100%" alt="GhostShell jumping beneath the waterfall as petals drift across Sakura Falls"></td>
<td width="60%"><img src="docs/media/tour/islands.webp" width="100%" alt="The island picker showing First Light and a grid of painted islands"></td>
</tr>
</table>

The island button opens **66 paintings**. Search by name or effect, from fireflies to falling petals. The stacked cards beside it switch variations. Each shell remembers its island.

## Build a collection

**Starters** opens with the first available edition in the [44-edition preset](packs/README.md#first-run-collection). Oden and Milk lead when installed. A fresh offline setup starts with GhostShell. Variations share a card, and **All** shows the rest of your library.

Open **Shelldex → Browse packs** to check the size, review status and terms before installing. [ShellDex](https://github.com/Set0ri/Shelldex#readme) offers 87 downloads, including HD upgrades for Mother and Kaajal. Together with the built-ins, that makes **100 distinct public entries**. The starter preset includes 42 of those entries and two local-only editions.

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

## Install and run

| Platform | Start here |
| --- | --- |
| Windows and macOS | Unzip the [portable build](https://github.com/Set0ri/GhostShell-OSS/releases/latest) and open GhostShell. The developer builds are unsigned. [Desktop setup](docs/install-companions.md#windows-and-macos) |
| Android | [Install the Android app](apps/android/README.md) and grant overlay access when prompted. |
| iPhone and iPad | [Build the iOS preview on a Mac](apps/ios/README.md). Companions stay inside the app. |

The screenshots show the current source checkout with optional packs installed. Pack downloads require Python 3 on desktop. [Release notes](https://github.com/Set0ri/GhostShell-OSS/releases) list what’s in each packaged build.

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
