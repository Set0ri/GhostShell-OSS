# ShellLoom workflow editor

Open `Workflow.html` beside the existing Fluid Motion review. The viewer works locally. Keep its relative paths to the captured takes and the previous review intact.

The default E graph plans 16 drawings per sheet and refines groups of three on green with marks outside the cells. It separates extraction, alignment, key review, interpolation and the final 1440p pass. To try eight drawings per sheet, duplicate E, select the guide step, change **Poses per sheet** under **Edit step** and save. The graph updates the planned batch counts. Each drawing is counted once even when a context pose fills the last sheet.

## Review and edit

- Select a step to inspect the selected frame, production files and available intermediates. Switch workflows to keep the same time across takes.
- Under **Review keys**, choose a measurement, jump to its largest value or step through sheet joins. Use **Compare sheets** to check neighboring poses. Raw crops use the extraction record, the green grid uses the registered rectangle and guide highlights use the intended layout.
- The measurements help locate potential issues. Inspect the drawings and playback before deciding which poses to flag. A hand marker can move because its visible area changed.
- Press Space to play, use the arrows to step, and press F to fit the graph. Drag a card to move it. Connect the output port of one step to the input of another. Select a connection to insert a step or remove the link. The editor checks for cycles and duplicates.
- Save edits in the browser, export JSON for a portable draft or download the redraw list as CSV. Importing JSON creates a separate draft. Exports reference the recorded take and omit the artwork.
- Changed steps and their dependents keep showing the original captures for comparison. Editing a graph never launches a model, modifies a render, grants playback approval or installs a shell.

## Build and test

Use Node with the repository's desktop Electron `sharp` dependency. Pass the directory containing `report.json`, the approved reference, the five candidate runs and the baseline. The builder checks the source links and writes the HTML and thumbnail atlases alongside the report. Keep the review directory private.

```sh
node tools/atelier/workflow/build.cjs /path/to/Fluid-Motion
node --test tools/atelier/workflow/graph.test.cjs
node tools/atelier/workflow/browser-test.cjs /path/to/Fluid-Motion
```

The browser test uses Playwright in a temporary profile. Set `PLAYWRIGHT` to its installed module path and `CHROME` to a Chromium executable if the defaults are unavailable. It writes viewport screenshots beside the viewer.
