# Desktop stage performance

Measured locally against `38b7ecb6` on macOS arm64. The largest gain comes from avoiding proximity data that the overlay does not display. Crowded scenes benefit most. These figures describe the tested workloads and do not predict an equivalent increase in display FPS.

## Native bridge

Each cell is the median of six runs with a fresh release process, 30 warmup ticks and 60 timed ticks at a simulated 120 Hz. Runs rotated through the old binary, the updated binary with full output, and the updated stage view. Every request retained a recovery receipt. Timing covers the standard I/O write through receipt of the reply line, excluding client JSON decoding.

| Companions | Previous µs | Full µs | Stage µs | Stage speedup |
| --- | ---: | ---: | ---: | ---: |
| 1 | 58.33 | 47.41 | 48.38 | 1.21× |
| 8 clustered | 154.79 | 94.46 | 79.29 | 1.95× |
| 32 clustered | 876.18 | 435.97 | 173.54 | 5.05× |
| 64 dispersed | 1,574.75 | 742.55 | 315.77 | 4.99× |
| 64 clustered | 2,943.03 | 1,339.00 | 326.45 | 9.02× |
| 128 clustered | 11,287.30 | 4,617.41 | 604.08 | 18.69× |

The 128-actor test deliberately starts the actors within eight pixels of one another. Median reply size fell from 1,084,774 to 148,418 bytes. The engine still simulates the whole group. The optimization only skips the additional proximity scan and neighbor lists built for inspection. All clients also benefit from moving built JSON values into the result and envelope without recursively serializing them again.

## Desktop renderer

The Chrome test used the real renderer with scripted snapshots, a preloaded animated sprite and a 1280 × 800 viewport. Each measurement includes a forced layout after every render. Values are median milliseconds per render over 12 batches after warmup. The motion test changes positions while keeping the action fixed. Browser painting, GPU work and native transport are outside this isolated measurement.

| Scene | Previous ms | Updated ms | Speedup |
| --- | ---: | ---: | ---: |
| 1 moving | 0.016 | 0.006 | 2.6× |
| 8 moving | 0.100 | 0.031 | 3.2× |
| 8 trays | 0.175 | 0.084 | 2.1× |
| 32 speaking | 2.150 | 0.420 | 5.1× |
| 64 moving | 0.800 | 0.220 | 3.6× |
| 64 idle | 0.580 | 0.080 | 7.3× |
| 128 moving | 1.790 | 0.590 | 3.0× |
| 128 idle | 1.210 | 0.170 | 7.1× |

## Combined engine and renderer

The combined probe used live simulation ticks over standard I/O and a browser automation binding. Each sample began on an animation callback, requested a native step, rendered the response, forced layout, and waited for the next callback. Values are medians of three run medians with 12 warmups and 32 measured steps per run. JavaScript heap was sampled after garbage collection and excludes native and GPU allocations.

| Actors | Request through layout, ms | Next callback, ms | JS heap, MiB |
| ---: | ---: | ---: | ---: |
| 1 | 3.10 → 3.20 | 16.60 → 16.60 | 1.51 → 1.47 |
| 8 | 5.05 → 4.75 | 16.20 → 16.60 | 1.63 → 1.59 |
| 64 | 31.35 → 7.25 | 34.05 → 16.40 | 2.40 → 2.31 |

At 64 actors the combined path was 4.3× faster. Small scenes remained close to one display interval with no clear latency improvement. The browser binding adds serialization work and has different overhead from Electron IPC. These measurements do not establish physical input-to-paint latency.

## Extension and rollback

- Add snapshot fields in `HostRuntime::companion_rows`. The stage opts into `view: "stage_v1"` for ticks and observations. Only `foveated_neighbors` is omitted. Unknown views, world state, Swarm Studio and unmodified clients retain full output. Pass `fullSnapshots: true` to the stage controller for the old payload. Keep the [receipt and ownership rules](companion-reliability.md) when changing the transport.
- Add a new sprite type in `resolveCompanionSpriteFrame`. Frame selection is time-dependent by default. Use `timeIndependent` only when the browser or strip stepper advances the same resource independently. Include any new pose inputs in `overlay/actor_visuals.js`. Bundle replacement, direction changes, lighting and sparse numbered poses have regression tests.
- Keep panel changes in the prepare, measure and place phases. New controls that can appear on a quiet actor must invalidate the quiet check in `prepareActor`. Only trays and chat panels currently use neighbor rectangles. Single-actor previews call the same rendering steps synchronously.
- The stage controller and UI RPC handler still exceed 2,000 lines each. Keep further work focused on extracting one tested interaction at a time. Separate the pointer and drag lifecycle before adding more selection modes.
- A scripted comparison of 17 states checked nine elements per state for geometry, visibility, opacity and sprite selection. All 153 comparisons matched with CSS transitions disabled. Verify the packaged overlay on hardware before changing frame pacing or making display latency claims.
