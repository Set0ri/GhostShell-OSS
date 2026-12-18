// Use the desktop placement rules with the rig's larger control hints.
import { solveHeadOverlayPlacement as placeHead, resolveShellChromeLayout as layout }
  from '../../../alternate/renderer/js/spatial_solver.js';
export * from '../../../alternate/renderer/js/spatial_solver.js';

const head = { width: 168, height: 28, minHeight: 24 };

export function solveHeadOverlayPlacement(anchor, center, size, viewport, gap = 7) {
  return placeHead(anchor, center, size, viewport, gap, head);
}

export function resolveShellChromeLayout(input) {
  return layout(input, head);
}
