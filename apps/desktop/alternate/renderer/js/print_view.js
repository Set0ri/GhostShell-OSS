// The viewer is rebuilt on every open. Keep the finish independent of the active shell.
const storageKey = 'ghostshell_card_back_v1';
let preferences;

export function createPrintView() {
  if (!preferences) {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
    const designs = ShellPrintView.backDesigns;
    preferences = {
      cardBack: designs.includes(saved?.cardBack) ? saved.cardBack : designs[0],
      catchLight: saved?.catchLight !== false,
    };
  }
  const view = new ShellPrintView();
  view.state = preferences;
  view._saveState = () => {
    try { localStorage.setItem(storageKey, JSON.stringify(preferences)); } catch {}
  };
  return view;
}
