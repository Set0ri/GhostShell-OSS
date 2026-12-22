# GhostShell contributor instructions

## Creating or updating character animations

Use the **latest ShellLoom full-action pipeline** for every shell, form, remake, and added action. Read [the animation workflow](docs/shellloom.md) first. This applies to collaborators and delegated agents too.

- Use [Shell Atelier and Look Book](docs/shell-studio.md) for new designs. Review a front and back structure sheet first. Choose a rendering reference by code, then make a separate four-view turnaround with front, three-quarter, right profile and back views.
- Start animation only with the approved turnaround for the exact design and form. Record the file and SHA-256. For a new action on an unchanged design, reuse the approved sheet. Keep all earlier iterations.
- Record the ShellLoom action profile, drawing multiplier (default 1×, selectable through 5×) and any per-action overrides. Preserve duration and check short exposures. Draft exports never imply approval or installation.
- Use ShellLoom to check each rendered take. Record observed walk and run direction and alternating foot contacts in Shell Review. Keep human playback approval separate from automatic checks. Shell Binder exports only the approved scope. A single-action update needs merging before release.
- Generate new complete character drawings for the action, including contact, passing and recovery poses. Keep the character on model. Use Yor HD and Raven as motion references.
- For an optional [2–7 second motion study](docs/keyframe-video.md), pass the chosen whole view and approved turnaround as actual image inputs. Review all eight new key drawings before conditioning a video model. Keep any clip in the draft folder and finish the action through the usual ShellLoom and Shell Review gates.
- For a two-legged walk, [review eight keys first](docs/shellloom.md#two-step-walk). Compare contact, down, passing and up with the opposite step. Show the lead change through overlap and opposing arm swing. Preserve each foot’s approved colors. Lock the key sheet before drawing the eight transitions, then check the crossings and seam again in playback.
- Never cut the turnaround into moving parts. No rigging, joints, bones, IK, puppeteering, spline-driven limbs, mesh warps, or moving a single still to simulate an action.
- Use ShellLoom to extract, register and time whole drawings. Match the current action schema and requested frame budget. In-betweens can smooth adjacent drawings. They cannot supply missing acting or a missing pose.
- Keep the source sheets, exposure chart and a playable preview. Inspect actual motion at desktop size, including both directions and the loop seam. Frame counts and hashes alone do not establish animation quality.
- Archive older versions before replacement. Keep saved IDs and the user's current selection intact. If production tools or drawings are missing, flag the affected actions and leave the last edition recoverable. Never fall back to a rig.
- After each completed shell passes playback review, register it in both the local GhostShell OSS default pack and the full Shelldex. Follow the registration section in [the animation workflow](docs/shellloom.md). Verify both installations and archive the prior version.
