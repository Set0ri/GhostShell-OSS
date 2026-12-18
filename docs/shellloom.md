# ShellLoom character animation

ShellLoom is the animation step in [Shell Atelier](shell-studio.md) in GhostShell OSS. The [checked production builder](../tools/atelier/build.cjs) delivers a lossless animated WebP and a GIF at **1440 × 1440 pixels per frame**. Each action keeps its own timing at a minimum of 24 frames per second. Existing HD24 kit identifiers and source paths remain compatible.

This is the production workflow for all new shell actions, including alternate costumes, transformations, desktop motions and repairs. Use the latest available ShellLoom production tools. Record the revision or hashes of the tools actually used. The desktop Create shell wizard covers three starter loops. A complete edition follows the full action chart.

## Frame resolution

Keep the transparent canvas square. Use the largest clean source cells available. A 4 × 2 sheet with native 1440 px cells is 5760 × 2880. Smaller sheets work too. ShellLoom separates the drawings before scaling, preserves the contact point and transparent margin, and uses the same registration scale across each page. For keyed motion, the working grid can be smaller than the delivery canvas. Upscaling preserves the drawing but cannot recover absent brushwork.

The drawing multiplier changes the number of poses. Every new production plan records `outputSize: 1440` per action, including 1× and 5×. Rebuilding an earlier Atelier kit applies the same output size in a fresh take. Existing packs and previously reviewed files keep their original dimensions.

Use the WebP for the full range of transparency. The GIF uses a single palette across the action and a transparent index. ShellLoom checks both decoded files for dimensions, frame order, margins, exposure timing and loop mode. Desktop previews and contact sheets are smaller for review. Keep playback approval separate.

## From turnaround to motion

Start new designs in [Shell Atelier](shell-studio.md) with five front-facing variants in one row on a Brainstorm sheet. Select one complete design. Review its detailed front and back for structure, select the rendering technique in Look Book and refine the face and build across four matched views for final approval. Review idle playback before producing the remaining actions. For new actions on an existing form, use its approved reference directly. Export the action plan with the chosen drawing density and any individual overrides. Keep the duration and the original sheet.

1. **Lock the design.** Record the approved turnaround file and SHA-256 for each form. Check the face, proportions, palette, silhouette, asymmetrical details and footwear against it. Show any new design to the user for approval. Preserve earlier decisions and files.
2. **Plan the performance.** Read the current action list, directions, playback flags and exposure lengths. Pick distinct poses for anticipation, contact, weight transfer, follow-through and recovery. Write down any grip, seat or ground contact that must stay fixed. For a walk, draw both leading legs, the down, passing and up poses. For typing, follow the [giant key guide](#typing-on-giant-keys).
3. **Generate the frames.** Use the approved reference to generate ordered sheets of complete, newly drawn poses. Preserve the model, angle, scale and lighting while redrawing the entire figure, hands, expression, cloth and effects. Leave transparent gutters and room for movement. Keep the original sheets, prompts and source-cell indices. Redraw any clipped, merged, off-model or missing pose.
4. **Assemble whole cels in ShellLoom.** Separate silhouettes with alpha or chroma extraction. Register each intact drawing to its contact point with a consistent uniform scale. Record the native facing. Check the contact sheet in order. An entire left/right travel cycle can be mirrored once to suit the player.
5. **Time the drawings.** Follow the exposure chart, including holds, loop closure and one-shot endings. Preserve the specified duration as frame density changes. Use the current HD in-between pass only for compatible, adjacent drawings. Raven uses RIFE 4.6. Cut or hold through occlusions and large changes if interpolation creates doubled hands, melted faces or sliding feet. Generate more drawings wherever the movement is missing.
6. **Check the exported motion.** Save a map from each action to its source sheets, cel order, exposures and generated in-betweens. Report source drawings, distinct decoded images and timed frames separately. Inspect loops in motion at normal speed and frame by frame on light and dark backgrounds at desktop scale. Confirm both travel directions, hand contact, planted feet, stable head size, clean alpha, margins, timing, action coverage, checksums, fallback GIFs and actual app playback.
7. **Replace safely.** Archive the original pack, sources and previews before replacing verified actions. Keep unrelated editions and selections intact. Keep private art and render caches outside public source commits.

## Typing on giant keys

Design a single row of two to four oversized keys for the approved character. Echo its silhouette, materials and palette in the key shapes, colors and base. Keep every top blank, free of letters, numbers, icons, logos and other symbols. Each key should be big enough to see the hand, paw or flipper press it at desktop size.

| Clip | Keys | Motion |
| --- | ---: | --- |
| `typing` | 2 | Alternate left and right. |
| `typing_3` | 3 | Play left, center, right, center. Change hands on center. |
| `typing_4` | 4 | Press the outer pair together, release, then press and release the inner pair. |

Draw the whole character and the keys together in every cel. Show the approach, first touch, downward travel and rebound. Keep the base and untouched keys still. Register the complete drawing to the base and hold the same key order and camera across pages. In Shell Review, step through each contact and the loop seam in both formats. Redraw a missed press, a stray symbol or a drifting base before approval.

## Two-step walk

For a two-legged walk, start with the weight transfer. Select **ShellLoom → Walk → Motion pipeline → Walk · 8 keys + 8 breakdowns** to use `walk-keys-1`. The original fully drawn workflow stays available for other gaits. Runs have their own contact and flight timing.

1. **Draw eight whole poses.** Face right on a transparent 4 × 2 sheet. Read across each row. Keep one camera, body scale, lighting and foot line. Use the approved colors for each foot, including intentional differences. A foot passing in front should cover part of the planted foot. Half a cycle later it should pass behind.
2. **Review both steps before adding frames.** Play the eight keys or step through the paired views. The support foot takes the weight and the opposite arm comes forward. Check that the arms swing low through passing and the character never looks airborne. If the lead stays the same or the crossing is hidden, redraw the pose. Approve the sheet when both steps read. ShellLoom records its SHA-256 against this turnaround.
3. **Draw the transitions.** Generate or add a second 4 × 2 sheet. Each cell shows a new drawing between the matching key and its successor. Include the row change from 4 to 5 and the loop from 8 to 1. Use the approved keys to check shoe size, eye line, palette, scale and foot contact. Revisit the keys if the action is wrong. Changing the sheet makes the previous transitions ineligible for that walk.
4. **Build and inspect.** The [walk renderer](../atelier/shellloom/hd24/README.md#two-step-walk) keeps the sixteen drawings on their exposures. RIFE 4.6 fills only the intervening time. In **Shell Review → Inspect individual frames**, compare the two steps half a cycle apart, check the frames surrounding each crossing, then step from the last frame to the first. Watch both directions at desktop size on light and dark backgrounds. Check for foot sliding, doubled edges, color changes and an extra bounce. Redraw a bad transition before accepting the loop.

The one-second walk uses the following frame numbers, starting at 1. These are planned poses. Record the direction and actual leading feet you see in the native preview. A key sheet approval and automatic checks leave playback approval open.

| Drawing budget | Frames | Contact | Down | Passing | Up | In-betweens |
|---|---:|---|---|---|---|---:|
| 1×–3× | 24 | 1 / 13 | 4 / 16 | 7 / 19 | 10 / 22 | 8 |
| 4× | 32 | 1 / 17 | 5 / 21 | 9 / 25 | 13 / 29 | 16 |
| 5× | 40 | 1 / 21 | 6 / 26 | 11 / 31 | 16 / 36 | 24 |

## Run

The 667 ms run uses its own eight keys on a 4 × 2 sheet. Each row starts with a different foot. Draw contact, compression, drive with the free knee passing the support leg, then flight. Plant the support toe through drive. Show air under both feet in keys 4 and 8. Review the two leads before adding the eight transitions. Keep the camera and scale fixed across both sheets. The run renderer preserves the painted height through flight.

| Drawing budget | Frames | Contact | Load | Drive | Flight | In-betweens |
|---|---:|---|---|---|---|---:|
| 1×–2× | 16 | 1 / 9 | 3 / 11 | 5 / 13 | 7 / 15 | 0 |
| 3× | 24 | 1 / 13 | 4 / 16 | 7 / 19 | 10 / 22 | 8 |
| 4× | 32 | 1 / 17 | 5 / 21 | 9 / 25 | 13 / 29 | 16 |

At 5× the 40-frame run has exposures shorter than 20 ms. Use a per-action override before building. In Shell Review, record the observed travel direction and alternating contacts, inspect the two flight poses and check the return to the opening landing.

## Random idle playback

To give a desktop pack more than one resting performance, set `metadata.idleVariants` to an array of additional looping action keys in the Atelier project before review. For example, `["alternate_idle"]` gives the original `idle` and `alternate_idle` equal chances. Shell Binder and the local installer save this list as `motion.idleVariants` alongside the clip durations in the manifest.

The desktop chooses on entry to idle and at the end of each complete loop. A take can repeat. Explicit previews, held actions and fallback artwork keep their selected clip. Leaving out the list keeps the single idle. Check both loop seams and the handoff between takes at desktop size.

## Checking flicker and alignment

**Steady idle v4** (`steady-idle-4`) is the latest option for a standing breath, weight transfer and a small hand gesture. Select **Idle → Finish → Steady idle v4 · 24 key poses**. Draw 24 complete poses on a transparent six-column, four-row sheet. Include contact and recovery in the artwork. Keep both shoes visible and stationary. The [gesture idle renderer](../atelier/shellloom/hd24/README.md#steady-idle-v4) adds 72 in-betweens for a four-second loop at 24 fps, then applies shading and color cleanup. Compare the registered drawings, interpolated playback and final finish before approval.

**Steady idle v3** (`steady-idle-3`) remains available for a quiet standing breath with planted feet and steady light. Choose **Idle → Finish → Steady idle v3 · 8 key poses**. Supply one transparent 4 × 2 sheet of complete new poses and its prompt. At 24 fps the four-second loop has eight source drawings and 88 in-betweens. The [keyed idle builder](../atelier/shellloom/hd24/README.md#steady-idle-v3) checks neighboring silhouettes, the loop seam and timing. It retains the extra color pass only when measured color noise stays level or drops. Keep direction changes, occlusions and large gestures on a fully drawn plan.

**Steady idle v2** (`steady-idle-2`) remains available for fully drawn standing idles. Select **Steady idle v2 · 4 × 2 sheets** in the action’s Finish menu. A four-second idle at 24 fps uses twelve transparent pages of eight new drawings. Keep the grid invisible, leave clear gutters and use the first page as the palette and lighting reference throughout. For a floating character, a crouch or a deliberate change in height or lighting, keep the authored registration.

Use the [incremental idle comparison](../atelier/shellloom/hd24/README.md#steady-idle-v2) to review height and contact, color balance, shading, lossless encoding and temporal color noise in order. Inspect both the details and desktop playback. The color pass keeps the alpha channel and the renderer’s brightness value unchanged. Check that breathing and weight transfer still read naturally. A checked comparison remains a draft until playback approval.

Use the [shared finish comparison](../atelier/shellloom/hd24/README.md#compare-a-shared-finish) on registered, uncompressed drawings before approving a change. Compare both delivery formats against the existing export at desktop size. Keep deliberate lighting changes, stride timing and manually reviewed offsets. Keep costume-specific corrections tied to their source sheets. The comparison creates private candidates and leaves both installations intact.

The desktop starter importer also checks color noise for new idle PNG sheets. It keeps the color pass only when the measured noise drops. Existing GIFs keep their original bytes.

## What to reject

The turnaround defines the design. Never animate it as a puppet. Reject rigs, bones, inverse kinematics, articulated cutouts, spline-driven motion, mesh or texture warps, procedural redraws of body parts and single-still transforms masquerading as an action. Do not pad missing performances with another clip, duplicate frames or interpolation. Deliberate holds in an authored sequence are valid.

## Finding the current pipeline

Check the latest local production checkout before rebuilding. The established examples are Yor HD for whole drawings and contact registration, Pastoral for its 24 Hz exposure chart, and Raven for the dense action pass. In a production workspace look for `output/Shell-roster/Frame-plan.csv`, `output/Migration-3x/Studio/pastoral.csv` and `output/Raven-review/Transformations/Build/`. These private production materials can be absent from a source-only checkout. In that case obtain the current chart and cel tools before attempting a full pack. For the three-loop importer see [Create a desktop shell](create-shell.md).

## Registering completed editions

After approval, full playback testing and installation, add every finished edition to both the local GhostShell OSS studio starter pack and the full local ShellDex. The [public offline lineup](shelldex.md#choose-a-starter-set) is curated separately. Use the [ShellDex registry](shelldex.md#contribute-a-shell) for all community shells. Production checks and the offline starter selection are independent of public registration. Preserve the original and the user's active selection. A transformation stays with its parent and needs a complete action check of its own. Rebuild and test a fresh extraction, compare the store manifest and preview hashes, and verify all retained editions. The production workspace has the checklist in `output/Shell-roster/Registration.md` and the verification command in `output/Shell-roster/sync-release.cjs`. Local registration does not authorize publication.
