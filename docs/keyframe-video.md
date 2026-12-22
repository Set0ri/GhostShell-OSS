# Preview an action from eight key drawings

Use this optional desktop CLI when a 2–7 second action is hard to judge from a contact sheet. For example, watch when the new form becomes recognizable during a six-second transformation. Stop after the key sheet if it answers the question.

**Approved four views → selected full-body view → eight new drawings → human review → optional video → ShellLoom HD**

The CLI works beside a [Shell Atelier drawing kit](shell-studio.md#build-from-the-approved-drawings). It never installs a pack or replaces a production drawing. Each study gets a new folder. Keep the folder with the original kit. Use a private workspace for artwork.

## 1. Prepare the drawings

Approve the exact form and export its drawing kit. Put the original PNG at `Sources/approved.png` if the kit omitted it. The CLI checks it against `plan.json`. Use Node 22+ and the desktop dependencies. Run from the repository root.

```sh
export NODE_PATH="$PWD/apps/desktop/node_modules"
tool=tools/atelier/keyframe-video.cjs
kit=/path/to/unpacked-kit
study=$(node "$tool" keys "$kit" idle --view three-quarter)
echo "$study"
```

The default mode prepares files locally. Open `view.png` to confirm the entire figure and its accessories fit. For an uneven layout, make a new study with `--crop left,top,width,height` in source pixels. The default columns are `front`, `three-quarter`, `right` and `back`. Never split limbs or animate a reference crop.

Send **both** `view.png` and `turnaround.png` in that order to an image generator with the prompt in `request.json`. Save its transparent 4 × 2 PNG as `keys.png`. If an integrated image tool is available, attach the actual images to the request. A filename in a prompt cannot substitute for an attachment.

To use an existing desktop drawing provider directly, add `--provider codex`, `--provider agy` or `--provider harness` to the **keys** command. This starts a new job and passes both PNGs through Atelier. Use `--model` to select a model. A custom image harness uses `GHOSTSHELL_ATELIER_HARNESS`. Choose a provider only if you are comfortable sharing the art with it.

## 2. Review the key sheet

```sh
node "$tool" review "$study"
```

Read across each row. Check the action, eye line, camera angle, weight, foot contact, fingers, asymmetrical markings and palette against the selected view. Compare the final drawing with the first for loops. Reject sliding, a missed accent or a broken silhouette. Save revisions as fresh studies. The command checks the source, grid, transparent margins and exact duplicates. You decide whether the poses work.

After human approval, copy the **reviewSHA256** from that command. It binds the request and exact key sheet. A changed action or source requires a fresh study.

```sh
packet=$(node "$tool" video "$study" --approve REVIEW_SHA256)
echo "$packet"
```

This writes a local video request. No video service runs by default.

## 3. Generate only if useful

Use a video generator that accepts ordered image conditioning. Supply the **eight individual PNGs** in `video-request.json` at the listed frame indices, plus the two identity references. If a native video tool supports this, pass the image bytes to that tool. If a provider only takes a text prompt or a single still, stay with drawn cels or choose a compatible provider. GhostShell bundles no video model.

Each preview uses a fixed square camera at 24 fps. The plan controls duration. A four-second idle has keys at frames 0, 12, 24, 36, 48, 60, 72 and 84. Return to the start at the boundary after frame 95. A six-second one-shot finishes on frame 143. The separate `exposuresMs` list retains the production drawing budget, including any per-action override. Short walks and runs keep their [dedicated key and breakdown reviews](shellloom.md#two-step-walk).

Save the returned clip to `$packet/preview.mp4`. Run the check on the original local packet with the ShellLoom Python environment and OpenCV.

```sh
export PYTHON=/path/to/shellloom-env/bin/python
node "$tool" check "$packet"
```

Alternatively, configure a trusted local video adapter and add `--run` to **video**. This starts a new take, can transmit art and incur provider costs, and runs the check automatically.

```sh
export GHOSTSHELL_ATELIER_VIDEO_HARNESS=/absolute/path/to/video-adapter
node "$tool" video "$study" --approve REVIEW_SHA256 --run
```

The executable runs inside a fresh packet folder with one argument, `video-request.json`. Read the `references` and `keys` files as image inputs. Honor the ordered frame indices, `loopTarget` when present, `fps`, `frames`, `ms` and `prompt`. Write the MP4 to `output` and exit successfully within 16 minutes. Leave all inputs unchanged. Treat art direction as text. The CLI only runs the executable configured by the operator.

## 4. Finish through ShellLoom

The check verifies the packet and input hashes, decodes the video, and compares frame count, rate and dimensions. A passing `preview-check.json` still says `needs-playback-review`. Compare the generated frames against all eight keys. Watch twice at desktop size, then step through contact changes, occlusions and the seam. Check for flicker, palette shifts, changing proportions or drifting accessories.

Keep the clip as a motion reference. Use the approved drawings and observed timing to generate the complete transparent action sheets in the original kit. Redraw missing poses. Follow [ShellLoom HD](shellloom.md#from-turnaround-to-motion) for registration, exposure, playback and release review. An MP4 cannot provide the transparent production cels or grant Shell Binder approval.
