# Desktop shell library

**Best overall** follows the December 14 review order. The published score combines actions (45) and animation (55). Equal scores keep their shared rank and published order. Unreviewed shells sort after the reviewed entries. The picker still supports downloads, date and name. Switching order does not change a shell's permanent number, island, selected status or deployment state.

The info button displays the reviewed score, occupied ShellLoom slots and clip count. The action preview in Labs uses the shell’s own files in production order. An alias may route to a different physical clip during normal motion. For example, a frontal fall can coexist with a profile fall.

## Action index

The snapshot in `renderer/js/shell_inventory.js` maps each physical name to a slot or an extension using the HD planner. Multiple variants can satisfy the same slot. Physical clip counts exclude generated poses from procedural rigs, optional joint choreography and aliases. The planner retains both profile choices without assigning characters a gender based on a filename.

Rebuild from the OSS root with the HD planner directory and the original sorted review JSON. The review records include `id`, `rank`, `total`, `actions` and `animation`. Use the catalog ID, since a previously spawned companion ID may point at another variant.

```sh
python3 desktop_electron/build_shell_library.py "$HD_PIPELINE" "$REVIEW/scores.json"
cd desktop_electron
npm test
npm run test:workspace
```

The app loads the snapshot locally. Regenerate it after adding or replacing artwork. A filesystem inventory only establishes that a source exists. Some actions still use a related pose or the character's own idle. The source checks do not rate the quality of each drawing.

## Group play

Deploy two shells, right-click a companion and select **Play with** under Duo. The closest available partner is selected by default. Dragging, pinned, snoozed and surface-bound companions are unavailable until released.

- Share pizza, Knight’s oath and Team sortie use two actors and a shared prop. Crimson Ace, Emerald Empress and Masked Tactician use the corresponding combined artwork for matching pairs. Other combinations keep each participant’s own poses.
- Scarlet Duelist with either Serpent Duelist or Serpent Heiress can play the eight matching couple scenes. Hex Sheriff and Impact Brawler can sit or dance together using synchronized individual poses.
- These menu options are manual. The allowlist in `renderer/js/pair_play.js` controls the relationship choices. Joint illustrations never stand in for unrelated partners. Recall and drag interrupt the effect and restore any hidden participant.

Window and panel visits only choose a vertical climb with suitable poses or a rig. With too little space above the window, overhead visits require an overhead pose or rig. Other shells can use the normal seat or jump route where there is room.
