# Optional motion for GIF packs

A pack can describe how the actor enters and leaves a clip. The player compares the previous exit with the next entry. If both are the same, it plays the next action immediately. If they differ, it looks for a direct transition, then for two transitions that meet at `stand`. Missing information leaves the existing GIF route intact.

## Example manifest fragment

```json
{
  "sprites": {
    "idle": "idle.gif",
    "eat": "snack.gif",
    "cheer": "cheer.gif",
    "wave": "wave.gif"
  },
  "motion": {
    "poses": {
      "idle": ["stand", "stand"],
      "snack": ["hungry", "full"],
      "cheer": ["excited", "stand"],
      "wave": ["stand", "stand"]
    },
    "durations": { "snack": 1000, "cheer": 900 },
    "bridges": [
      { "from": "stand", "to": "hungry", "file": "reach.gif", "ms": 120 },
      { "from": "full", "to": "stand", "file": "swallow.gif", "ms": 150 },
      { "from": "stand", "to": "excited", "file": "raise.gif", "ms": 120 }
    ],
    "cuts": { "wave": ["snack"] }
  }
}
```

Use the filename without its extension for pose IDs, durations and cuts. Both `eat` and any other name mapped to `snack.gif` share its pose information. Put transition files at the pack root and include their checksums. Keep them out of `sprites` so they stay out of the action menu.

- Supply a pair of pose names for each participating action. Use the same name when the stance, facing, contact point and silhouette align.
- Give each bridge a unique ordered pair. Encode the GIF as a single pass and set `ms` to the sum of its frame delays, from 40 through 500 milliseconds. Check both directions independently.
- Put explicit durations on one-shot actions. The player adds the time spent on the incoming transition to a custom hold. Physics still controls movement and collisions.
- Use `cuts` when a particular pair of clips works better without the shared transition. In this example, a wave can already flow into the opening pose of the snack.
- Use `floatOnFall: true` only with an actual `balloon` sprite. Supply `dragged`, `fall_front`, `landing` and `landing_front` for the complete directional pickup and drop. Sideways throws face the direction of travel and switch at rebounds.

The playback clock advances with the actor heartbeat. A new target replaces the pending route. A grab never detours through standing, and QA hold bypasses new bridges. Unknown or absent transitions use the normal sprite. No images are compared at runtime.

## Validation

Run `node desktop_electron/tests/test_pack_motion.js` for an artwork-independent check of the metadata loader, timing, alias handling, cuts, re-grabs, landings, sideways throws and wall rebounds. Run `node desktop_electron/tests/run_all.js` for the desktop suite. Check actual artwork with a release at rest, a lateral throw, a re-grab mid-transition and a walk–run–walk sequence. Inspect the boundary frames at reduced speed. A numerical difference score alone cannot identify a sliding planted foot or the wrong leading leg.
