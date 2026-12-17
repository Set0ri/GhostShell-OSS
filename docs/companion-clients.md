# GhostShell client requirements

## What a user should experience

GhostShell has one desktop app for macOS and Windows and one mobile experience on Android and iOS. A user can start offline, pick a companion, tell it to stay or move, and return after an update to the same selection and library. iOS remains a preview. The [runtime plan](shared-runtime-plan.md) tracks the work required to make those behaviors consistent.

| User goal | Acceptance test |
| --- | --- |
| Start without a sign-in or a connection | Deploy a built-in shell with the network disabled. The app can read its artwork, actions and settings from disk. |
| Keep a collection through upgrades | Open a profile with downloaded and locally authored editions, a saved favorite and an explicit size. Preserve the IDs, files and size after relaunch. Check both kinds of pack under a profile path with spaces. |
| Browse the public collection | Read the bundled ShellDex snapshot offline. Refresh from the public registry when requested. Preserve the last good catalog on invalid data. Verify a download before installation and keep private imports intact. Mobile browsing can open the gallery. |
| Make a shell | Open Shell Atelier, approve the exact turnaround, export a drawing kit and review a completed take in both formats. Keep drafts, build results, playback approval and publication separate. |
| Give the companion room to act | Choose actions the selected form can play. Test a quiet interval, a ledge disappearing during a climb, a drag during a duet, and a participant leaving a trio. Continue the other shells without teleporting them. |
| Control access | Movement, speech and screen sharing remain independent. Stop sharing during a request and discard late results. On desktop require explicit approval for window movement, exclude active windows and offer undo. Mobile must respect the host's available surfaces. |

## Delivery and release

- Keep the existing desktop installer identity, Android application ID and iOS preview signing instructions. A second launcher or local server is unnecessary for users.
- Keep the default collection configurable. The 13 built-in artwork folders and the optional public catalog serve different roles. Neither count fixes the final starter lineup.
- Use [ShellLoom](shellloom.md) for action production in [Atelier](shell-studio.md). Publish separately approved packs and credits through [ShellDex](shelldex.md). Keep production archives, original drafts and customer data local.
- Test clean installs and upgrades independently. A passing build verifies packaging. Device checks still cover actual windows, touch targets, system permissions, accessibility and battery use.
- Leave published downloads and their checksums intact until a separate release. A source merge does not publish binaries.
