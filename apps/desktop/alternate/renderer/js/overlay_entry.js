import { applyLiquidTheme, getStoredLiquidTheme } from './shimeji_catalog.js';
import { OverlayStageController } from './overlay_runtime.js';

applyLiquidTheme(getStoredLiquidTheme());
window.addEventListener('storage', (ev) => {
  if (ev.key === 'ghostnshell_v2_liquid_theme' && ev.newValue) {
    applyLiquidTheme(ev.newValue);
  }
});
const layer = document.getElementById('overlay-canvas-layer');
const controller = new OverlayStageController(layer, { isDesktopOverlayWindow: true });
controller.start();
window.addEventListener('pagehide', () => controller.stop(), { once: true });
