# ShellLoom character animation

ShellLoom is the animation step in [Shell Atelier](shell-studio.md) in GhostShell OSS. High definition is the default output. The [production builder](../scripts/atelier-build.cjs) uses at least 24 whole drawings per second and delivers a 512 px animated WebP and a 256 px GIF. Existing HD24 kit identifiers and source paths remain compatible.

This is the production workflow for all new shell actions, including alternate costumes, transformations, desktop motions and repairs. Use the latest available ShellLoom production tools. Record the revision or hashes of the tools actually used. The desktop Create shell wizard covers three starter loops. A complete edition follows the full action chart.

## From turnaround to motion

Start in [Shell Atelier](shell-studio.md). Review front and back for structure, select the rendering technique in Look Book and draw four matched views for approval. For new actions on an existing form, use its approved reference directly. Export the action plan with the chosen drawing density and any individual overrides. Keep the duration and the original sheet.

1. **Lock the design.** Record the approved turnaround file and SHA-256 for each form. Check the face, proportions, palette, silhouette, asymmetrical details and footwear against it. Show any new design to the user for approval. Preserve earlier decisions and files.
2. **Plan the performance.** Read the current action list, directions, playback flags and exposure lengths. Pick distinct poses for anticipation, contact, weight transfer, follow-through and recovery. Write down any grip, seat or ground contact that must stay fixed. For a walk, draw both leading legs, the down, passing and up poses. For typing, show actual alternating finger contact and a steady keyboard.
3. **Generate the frames.** Use the approved reference to generate ordered sheets of complete, newly drawn poses. Preserve the model, angle, scale and lighting while redrawing the entire figure, hands, expression, cloth and effects. Leave transparent gutters and room for movement. Keep the original sheets, prompts and source-cell indices. Redraw any clipped, merged, off-model or missing pose.
4. **Assemble whole cels in ShellLoom.** Separate silhouettes with alpha or chroma extraction. Register each intact drawing to its contact point with a consistent uniform scale. Record the native facing. Check the contact sheet in order. An entire left/right travel cycle can be mirrored once to suit the player.
5. **Time the drawings.** Follow the exposure chart, including holds, loop closure and one-shot endings. Preserve the specified duration as frame density changes. Use the current HD in-between pass only for compatible, adjacent drawings. Raven uses RIFE 4.6. Cut or hold through occlusions and large changes if interpolation creates doubled hands, melted faces or sliding feet. Generate more drawings wherever the movement is missing.
6. **Check the exported motion.** Save a map from each action to its source sheets, cel order, exposures and generated in-betweens. Report source drawings, distinct decoded images and timed frames separately. Inspect loops in motion at normal speed and frame by frame on light and dark backgrounds at desktop scale. Confirm both travel directions, hand contact, planted feet, stable head size, clean alpha, margins, timing, action coverage, checksums, fallback GIFs and actual app playback.
7. **Replace safely.** Archive the original pack, sources and previews before replacing verified actions. Keep unrelated editions and selections intact. Keep private art and render caches outside public source commits.

## Random idle playback

To give a desktop pack more than one resting performance, set `metadata.idleVariants` to an array of additional looping action keys in the Atelier project before review. For example, `["alternate_idle"]` gives the original `idle` and `alternate_idle` equal chances. Shell Binder and the local installer save this list as `motion.idleVariants` alongside the clip durations in the manifest.

The desktop chooses on entry to idle and at the end of each complete loop. A take can repeat. Explicit previews, held actions and fallback artwork keep their selected clip. Leaving out the list keeps the single idle. Check both loop seams and the handoff between takes at desktop size.

## Checking flicker and alignment

Use the [shared finish checks](../tools/shellloom/build/finish.cjs) on registered, uncompressed drawings before approving a change. Compare both delivery formats against the existing export at desktop size. Keep deliberate lighting changes, stride timing and manually reviewed offsets. Keep costume-specific corrections tied to their source sheets. The comparison creates private candidates and leaves both installations intact.

## What to reject

The turnaround defines the design. Never animate it as a puppet. Reject rigs, bones, inverse kinematics, articulated cutouts, spline-driven motion, mesh or texture warps, procedural redraws of body parts and single-still transforms masquerading as an action. Do not pad missing performances with another clip, duplicate frames or interpolation. Deliberate holds in an authored sequence are valid.

## Finding the current pipeline

Check the latest local production checkout before rebuilding. The established examples are Yor HD for whole drawings and contact registration, Pastoral for its 24 Hz exposure chart, and Raven for the dense action pass. In a production workspace look for `output/Shell-roster/Frame-plan.csv`, `output/Migration-3x/Studio/pastoral.csv` and `output/Raven-review/Transformations/Build/`. These private production materials can be absent from a source-only checkout. In that case obtain the current chart and cel tools before attempting a full pack. For the three-loop importer see [Create a desktop shell](create-shell.md).

## Registering completed editions

After approval, full playback testing and installation, add every finished edition to both the local GhostShell OSS studio starter pack and the full local ShellDex. The [public offline lineup](shelldex.md#choose-a-starter-set) is curated separately. Register new HD starters once in `output/Shell-roster/hd-editions.json` and run `node output/Shell-roster/edition-registry.cjs` to generate the desktop list. Keep the generated file with the app and use `--check` to detect drift. Preserve the original and the user's active selection. A transformation stays with its parent and needs a complete action check of its own. Rebuild and test a fresh extraction, compare the store manifest and preview hashes, and verify all retained editions. The production workspace has the checklist in `output/Shell-roster/Registration.md` and the verification command in `output/Shell-roster/sync-release.cjs`. Local registration does not authorize publication.
