// A live indicator is driven by the capture owner, never by the click that
// opens a permission prompt. The Rig calls this with its simulated state.
export function syncMediaIcon(button, activity, active) {
  if (!button) return;
  const attribute = activity === 'recording' ? 'aria-busy' : 'aria-pressed';
  const value = String(Boolean(active));
  if (button.getAttribute(attribute) !== value) button.setAttribute(attribute, value);
  if (active) {
    if (button.dataset.shellLive !== activity) button.dataset.shellLive = activity;
  } else if (button.dataset.shellLive) {
    delete button.dataset.shellLive;
  }
}
