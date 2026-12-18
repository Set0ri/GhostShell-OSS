'use strict';

/**
 * GhostNShell 2.0 — Context-Isolated Preload Bridge (`preload.js`)
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ghostHost', {
  rpc: (method, params = {}) => ipcRenderer.invoke('ghost:rpc', method, params),
  getDesktopSurfaces: () => ipcRenderer.invoke('ghost:desktop-surfaces'),
  getHalInfo: () => ipcRenderer.invoke('ghost:hal-info'),
  getOverlayState: () => ipcRenderer.invoke('ghost:overlay-state'),
  getWorkArea: () => ipcRenderer.invoke('ghost:get-work-area'),
  getOsTelemetry: () => ipcRenderer.invoke('ghost:os-telemetry'),
  resolveAssets: (shellIds) => ipcRenderer.invoke('ghost:resolve-assets', shellIds),
  resolveShell: (shellId) => ipcRenderer.invoke('ghost:resolve-shell', shellId),
  listShellModules: () => ipcRenderer.invoke('ghost:list-shell-modules'),
  installShellModule: (slug) => ipcRenderer.invoke('ghost:install-shell-module', slug),
  uninstallShellModule: (slug) => ipcRenderer.invoke('ghost:uninstall-shell-module', slug),
  setSensoryConsent: (kind, start) => ipcRenderer.invoke('ghost:set-sensory-consent', kind, Boolean(start)),
  captureScreenshot: (opts = {}) => ipcRenderer.invoke('ghost:capture-screenshot', opts),
  transcribeAudio: (payload = {}) => ipcRenderer.invoke('ghost:transcribe-audio', payload),
  compileStudioUpload: (payload = {}) => ipcRenderer.invoke('ghost:studio-upload-compile', payload),
  setOverlayClickThrough: (ignoreMouse) => ipcRenderer.invoke('ghost:set-click-through', ignoreMouse),
  toggleOverlay: (visible) => ipcRenderer.invoke('ghost:toggle-overlay', visible),
  focusHub: (targetTab) => ipcRenderer.invoke('ghost:focus-hub', targetTab),
  getWindowBounds: () => ipcRenderer.invoke('ghost:get-window-bounds'),
  setWindowBounds: (bounds) => ipcRenderer.invoke('ghost:set-window-bounds', bounds),
  minimizeWindow: () => ipcRenderer.invoke('ghost:window-minimize'),
  maximizeWindow: () => ipcRenderer.invoke('ghost:window-maximize'),
  isWindowMaximized: () => ipcRenderer.invoke('ghost:window-is-maximized'),
  closeWindow: () => ipcRenderer.invoke('ghost:window-close'),
  openFrameViewer: (shellId) => ipcRenderer.invoke('ghost:open-frame-viewer', shellId),
  onNavigateTab: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, tabId) => callback(tabId);
    ipcRenderer.on('ghost:navigate-tab', handler);
    return () => ipcRenderer.removeListener('ghost:navigate-tab', handler);
  },
  onOverlayStatus: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, status) => callback(status);
    ipcRenderer.on('ghost:overlay-status', handler);
    return () => ipcRenderer.removeListener('ghost:overlay-status', handler);
  },
  onOverlayState: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, status) => callback(status);
    ipcRenderer.on('ghost:overlay-status', handler);
    return () => ipcRenderer.removeListener('ghost:overlay-status', handler);
  },
  onTaskbarFloor: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('ghost:taskbar-floor', handler);
    return () => ipcRenderer.removeListener('ghost:taskbar-floor', handler);
  },
  onWorkAreaChanged: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, state) => callback(state?.workArea || state);
    ipcRenderer.on('ghost:taskbar-floor', handler);
    return () => ipcRenderer.removeListener('ghost:taskbar-floor', handler);
  },
  onWindowMaximized: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, state) => callback(Boolean(state?.maximized ?? state));
    ipcRenderer.on('ghost:window-maximized', handler);
    return () => ipcRenderer.removeListener('ghost:window-maximized', handler);
  },
});
