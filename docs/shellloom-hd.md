# ShellLoom HD character animation

This is the production workflow for all new shell actions, including alternate costumes, transformations, desktop motions and repairs. Use the latest available ShellLoom HD production tools. Record the revision or hashes of the tools actually used. The desktop Create shell wizard covers three starter loops. A complete edition follows the full action chart.

## From turnaround to motion

1. **Lock the design.** Record the approved turnaround file and SHA-256 for each form. Check the face, proportions, palette, silhouette, asymmetrical details and footwear against it. Show any new design to the user for approval. Preserve earlier decisions and files.
2. **Plan the performance.** Read the current action list, directions, playback flags and exposure lengths. Pick distinct poses for anticipation, contact, weight transfer, follow-through and recovery. Write down any grip, seat or ground contact that must stay fixed. For a walk, draw both leading legs, the down, passing and up poses. For typing, show actual alternating finger contact and a steady keyboard.
3. **Generate the frames.** Use the approved reference to generate ordered sheets of complete, newly drawn poses. Preserve the model, angle, scale and lighting while redrawing the entire figure, hands, expression, cloth and effects. Leave transparent gutters and room for movement. Keep the original sheets, prompts and source-cell indices. Redraw any clipped, merged, off-model or missing pose.
4. **Assemble whole cels in ShellLoom HD.** Separate silhouettes with alpha or chroma extraction. Register each intact drawing to its contact point with a consistent uniform scale. Record the native facing. Check the contact sheet in order. An entire left/right travel cycle can be mirrored once to suit the player.
5. **Time the drawings.** Follow the exposure chart, including holds, loop closure and one-shot endings. Preserve the specified duration as frame density changes. Use the current HD in-between pass only for compatible, adjacent drawings. Raven uses RIFE 4.6. Cut or hold through occlusions and large changes if interpolation creates doubled hands, melted faces or sliding feet. Generate more drawings wherever the movement is missing.
6. **Check the exported motion.** Save a map from each action to its source sheets, cel order, exposures and generated in-betweens. Report source drawings, distinct decoded images and timed frames separately. Inspect loops in motion at normal speed and frame by frame on light and dark backgrounds at desktop scale. Confirm both travel directions, hand contact, planted feet, stable head size, clean alpha, margins, timing, action coverage, checksums, fallback GIFs and actual app playback.
7. **Replace safely.** Archive the original pack, sources and previews before replacing verified actions. Keep unrelated editions and selections intact. Keep private art and render caches outside public source commits.

## What to reject

The turnaround defines the design. Never animate it as a puppet. Reject rigs, bones, inverse kinematics, articulated cutouts, spline-driven motion, mesh or texture warps, procedural redraws of body parts and single-still transforms masquerading as an action. Do not pad missing performances with another clip, duplicate frames or interpolation. Deliberate holds in an authored sequence are valid.

## Finding the current pipeline

Check the latest local production checkout before rebuilding. The established examples are Yor HD for whole drawings and contact registration, Pastoral for its 24 Hz exposure chart, and Raven for the dense action pass. In a production workspace look for `output/Shell-roster/Frame-plan.csv`, `output/Migration-3x/Studio/pastoral.csv` and `output/Raven-review/Transformations/Build/`. These private production materials can be absent from a source-only checkout. In that case obtain the current chart and cel tools before attempting a full pack. For the three-loop importer see [Create a desktop shell](create-shell.md).
