// The desktop and command line use the same ShellLoom starter sheets.
const ShellLoomPlan = (() => {
  const actions = {
    idle: {
      label: 'Idle', columns: 4, holds: [6, 5, 5, 7, 5, 4, 2, 6],
      prompt: 'Draw a quiet breath in three-quarter view. Keep both feet planted. Lift the shoulders, blink, glance back and settle into the first pose. Use an invisible grid. Match the first pose’s crown and heel lines, color palette, shading, light direction and line weight throughout.',
      check: 'Watch for a smooth breath with no drift at the base.'
    },
    walk: {
      label: 'Walk', columns: 6, holds: Array(12).fill(2),
      prompt: 'Draw a side view facing right. Show heel contact, loading, passing, knee lift, push-off and reach. Switch the leading leg in row two. Swing the arm opposite the leading foot. Keep one foot grounded and use overlap to distinguish the feet without changing their approved colors.',
      check: 'Check that the character faces left in the preview. Compare contacts 1 and 7 and passing poses 3 and 9. Verify that the lead foot swaps and the last step flows into the first.'
    },
    run: {
      label: 'Run', columns: 6, holds: [2, 1, 1, 1, 2, 1, 2, 1, 1, 1, 2, 1],
      prompt: 'Draw a run facing right in profile. Show flight, contact, compression, drive, toe-off and lift. Switch the leading leg in row two.',
      check: 'Watch the landing and the join between the last and first poses.'
    }
  };
  function brief(action) {
    const { columns, prompt } = actions[action];
    return 'Use the approved turnaround as the reference. ' + prompt +
      ' Make a PNG with ' + columns + ' equal columns and 2 rows, read left to right. ' +
      'Draw at the highest available resolution for 1440 × 1440 output. Center one complete drawing per cell with clear margins. Keep the proportions and costume consistent. ' +
      'Use transparency or a flat #00FF00 background. Leave out guides, ground shadows and labels.';
  }
  const turnaround = 'Brainstorm five front views on one sheet. Choose one favorite and review its detailed front and back. Make a styled turnaround with four views, front, three-quarter, right profile and back. Get the exact sheet approved before drawing idle and the remaining actions. For a new animation, reuse the approved form.';
  const validName = name => /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._-]{0,47}$/u.test(name);
  return { actions, brief, turnaround, validName, side:1440, limit: 24 * 1024 * 1024 };
})();
if (typeof module !== 'undefined') module.exports = ShellLoomPlan;
