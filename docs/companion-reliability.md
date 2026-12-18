# GhostShell companion reliability

This work starts from `1d3597d0` on `codex/companion-reliability`. It moves input ownership, failed saves, animation progression and stage handoff ahead of the broader [engineering plan](ghostshell-improvement-plan.md). It also addresses a reproducible group dialogue problem. This milestone kept full simulation replies. The subsequent [stage performance pilot](stage-performance.md) introduces an optional view for the overlay.

## Changes and evidence

| Area | Previous behavior | Regression check |
| --- | --- | --- |
| Animation clock | A long-running world's frame number saturated at 65,535 before wrapping. | After 16,500 simulated seconds, the stationary actor visited cells 0–3 again. The Rust test covers all eight cadence and length combinations. |
| Asset loading | A late response for revision 1 replaced revision 2. | Revision 2 survives reversed completion. Duplicate reads share work. Invalidation, registration during fallback and retry after a failed read are covered. The stage can paint while resolution is pending. |
| Voice | Stopping through another tray redirected the recording. The two chat views expected a different reply shape. | Start on 4 and stop on 9 delivers once to 4. Automatic stop, a concurrent click, delayed permissions, a late browser result and a canceled transcription have separate checks. |
| Screen and attachments | An outstanding observation could run after disable or follow a changed target. | Canceling or retargeting during capture prevents dispatch. Late replies cannot update the controller. A failed screen-share start releases the stream. The host rejects missing actors for bound requests. |
| Simulation | Losing ownership during catch-up still sent four steps and painted the last. A lost reply led to another burst. | Handoff or stop during the first advance sends one step and paints none. A dropped native reply, including a hook and an unread notification, is recovered exactly. The next step advances once. |
| Provider settings | A failed store write could still appear successful. The voice cache changed before success. | Failed replacement, removal, model change and default change preserve the previous route. A fresh runtime reads the prior file. Ephemeral updates are labeled as session-only. Provider editing, chat default, test destination and desktop transcription order are distinguished. |
| Group dialogue | Three current pack IDs used generic dialogue despite a successful RPC. | All three hit their authored branches. In 20 fresh identical three-actor scenes, the captain and navigator spoke first 20 times. Sleeping, pinned or already speaking actors are skipped. Distance breaks ties before actor ID. |

## How the stage recovers

The Electron main process serializes desktop advances. A window transfer invalidates queued stage requests from the previous owner. Studio's deliberate single steps share the queue. The renderer also checks its current run and ownership after each asynchronous step. It accumulates hook order across catch-up steps while rendering the last pose.

The native standard I/O bridge retains one serialized reply for a tagged step. The desktop can request that reply on the same connection without running physics, draining hooks or counting another leaderboard event. Returning the original JSON avoids rounding timestamps again. A later tick replaces the receipt. A bridge restart loses it. If recovery fails, the stage drops accumulated time and resynchronizes from a snapshot with a visible warning. A snapshot cannot reconstruct missed transient events.

This is a bounded recovery mechanism. It does not provide durable event delivery across process death, a global owner across HTTP and native clients, or a journal of intermediate bubble states. Snapshot reads can still advance bubble cadence. Cancellation can prevent a new send or suppress a late result. It cannot recall an already dispatched provider request.

## Timing and verification

Both modes used the same release binary and full replies over standard I/O. Each run started a fresh ephemeral process with clustered actors. The driver sent 30 warmup steps and timed 60 at a simulated 120 Hz. The table reports the median of six run medians in alternating order. It measures request write through receipt of the response line, excluding client JSON decoding, IPC to Electron and drawing.

| Actors | Ordinary tick | Tick retaining the reply |
| ---: | ---: | ---: |
| 1 | 0.056 ms | 0.055 ms |
| 8 | 0.155 ms | 0.158 ms |
| 64 | 2.992 ms | 3.040 ms |

The largest observed median difference was about 0.048 ms. Measure the packaged app before drawing conclusions about user-visible performance.

Run from the repository root with the project's Python media dependencies and desktop packages installed. Build the matching native bridge before running the desktop checks.

```sh
cargo test --workspace --manifest-path v2/Cargo.toml --locked --no-fail-fast
cargo clippy --workspace --manifest-path v2/Cargo.toml --locked --all-targets -- -D warnings
cargo build --release --manifest-path v2/Cargo.toml --locked --bin host_bridge
npm --prefix v2/apps/desktop test
npm --prefix apps/desktop test
npm --prefix v2/apps/shell_ui_rig test
python -m pytest tools/uap tests/integration -q
python scripts/oss/verify_hygiene.py --strict
```

The local runs passed 358 Rust tests, 198 Python tests, the v2 desktop suite on Node 20 and 26, 17 legacy desktop suites and the Shell UI rig. A separate motion checkout passed its 20 desktop suites. Chrome checks used synthetic provider responses across eight themes and ten widths. These results do not cover physical microphone and display permissions, live provider billing, packaged Electron behavior or Android devices.

## Before rollout

1. Exercise the packaged app with two companions. Change focus during capture, revoke permissions, hide and reopen the overlay, then kill the bridge during a notification. Confirm that recovery is visible and no stale actor receives a reply.
2. Test a disposable profile across restart and downgrade. Confirm the chosen route with a provider sandbox, a zero spending cap and a per-companion override. Existing credential storage is unchanged.
3. Classify the 21 differing pack lookups from the review. Check displayed cells, contacts and props before unifying readers. Measure input-to-paint time and memory with 1, 8 and 64 companions before trying reduced replies or a new pacing policy.
4. Treat the desktop and bridge updates as one release. For rollback, restore the previous matched pair from `1d3597d0`. The serialized companion layout and profile schema are unchanged. Keep a profile backup and verify settings and pack loading on both versions.
