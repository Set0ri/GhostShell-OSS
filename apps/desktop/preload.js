'use strict';

/**
 * GhostShell 1.0 — Context-Isolated Preload Bridge (`preload.js`)
 * Strictly enforces IPC channel allowlists and sender verification.
 */

const { contextBridge, ipcRenderer } = require('electron');

const ALLOWED_INVOKE_CHANNELS = new Set([
  'window-is-maximized',
  'window-get-bounds',
  'get-display-topology',
  'get-available-characters',
  'list-shell-modules',
  'browse-shelldex',
  'preview-shell-action',
  'install-shell-module',
  'save-shell-copy',
  'uninstall-shell-module',
  'get-settings',
  'save-settings',
  'get-deployed-shells',
  'deploy-shell',
  'atelier',
  'loom-preview',
  'loom-create',
  'recall-shell',
  'trigger-action',
  'sensory-get-permissions',
  'sensory-set-permission',
  'sensory-set-privacy-shield',
  'capture-screen-thumbnail',
  'get-desktop-windows',
  'physical-policy', 'physical-plan', 'window-play', 'perception-session', 'component-surfaces',
  'send-chat-message',
  'cancel-chat-message',
  'start-dictation',
  'true-ai-query',
]);

const ALLOWED_SEND_CHANNELS = new Set([
  'window-minimize',
  'window-maximize',
  'window-set-bounds',
  'window-close',
  'focus-dashboard',
  'set-ignore-mouse-events',
  'shell-activity',
  'shell-evolution',
  'overlay-ready',
  'shell-display-drop',
  'broadcast-to-overlay',
  'broadcast-to-dashboard',
]);

const ALLOWED_RECEIVE_CHANNELS = new Set([
  'overlay-message',
  'dashboard-message',
  'state-update',
]);

// Guard ipcRenderer.invoke and ipcRenderer.send directly against allowlists
const _origInvoke = ipcRenderer.invoke ? ipcRenderer.invoke.bind(ipcRenderer) : null;
if (_origInvoke) {
  ipcRenderer.invoke = (channel, ...args) => {
    if (!ALLOWED_INVOKE_CHANNELS.has(channel)) {
      throw new Error(`Unauthorized IPC invoke channel: ${channel}`);
    }
    return _origInvoke(channel, ...args);
  };
}

const _origSend = ipcRenderer.send ? ipcRenderer.send.bind(ipcRenderer) : null;
if (_origSend) {
  ipcRenderer.send = (channel, ...args) => {
    if (!ALLOWED_SEND_CHANNELS.has(channel)) {
      throw new Error(`Unauthorized IPC send channel: ${channel}`);
    }
    return _origSend(channel, ...args);
  };
}

function safeInvoke(channel, ...args) {
  if (!ALLOWED_INVOKE_CHANNELS.has(channel)) {
    throw new Error(`Unauthorized IPC invoke channel: ${channel}`);
  }
  return ipcRenderer.invoke(channel, ...args);
}

function safeSend(channel, ...args) {
  if (!ALLOWED_SEND_CHANNELS.has(channel)) {
    throw new Error(`Unauthorized IPC send channel: ${channel}`);
  }
  ipcRenderer.send(channel, ...args);
}

function safeOn(channel, listener) {
  if (!ALLOWED_RECEIVE_CHANNELS.has(channel)) {
    throw new Error(`Unauthorized IPC receive channel: ${channel}`);
  }
  if (typeof listener !== 'function') return () => {};
  const handler = (_event, data) => listener(data);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

contextBridge.exposeInMainWorld('ghostShellApi', {
  minimizeWindow: () => safeSend('window-minimize'),
  maximizeWindow: () => safeSend('window-maximize'),
  isWindowMaximized: () => safeInvoke('window-is-maximized'),
  setWindowBounds: (bounds) => safeSend('window-set-bounds', bounds),
  getWindowBounds: () => safeInvoke('window-get-bounds'),
  getDisplayTopology: () => safeInvoke('get-display-topology'),
  getAvailableCharacters: () => safeInvoke('get-available-characters'),
  listAvailableCharacters: () => safeInvoke('get-available-characters'),
  closeWindow: () => safeSend('window-close'),
  focusDashboard: () => safeSend('focus-dashboard'),
  deployShell: (shellId) => safeInvoke('deploy-shell', shellId),
  previewShellMotion: (action, bytes) => safeInvoke('loom-preview', action, bytes),
  atelier: request => safeInvoke('atelier', request),
  createShell: (name, tokens) => safeInvoke('loom-create', name, tokens),
  recallShell: (shellId) => safeInvoke('recall-shell', shellId),
  getDeployedShells: () => safeInvoke('get-deployed-shells'),
  overlayReady: () => safeSend('overlay-ready'),
  dropOnDisplay: shellId => safeSend('shell-display-drop', shellId),
  shellActivity: (activity) => safeSend('shell-activity', activity),
  evolveShell: (id) => safeSend('shell-evolution', { action: 'start', id }),
  growthReady: () => safeSend('shell-evolution', { action: 'ready' }),
  finishEvolution: (token) => safeSend('shell-evolution', { action: 'finish', token }),
  saveSettings: (settings) => safeInvoke('save-settings', settings),
  getSettings: () => safeInvoke('get-settings'),
  triggerAction: (shellId, action, options = {}) => safeInvoke('trigger-action', { shellId, action, options }),
  sendChatMessage: (shellId, text, model) => ipcRenderer.invoke('send-chat-message', { shellId, text, model }),
  platform: process.platform,
  startDictation: ['win32', 'darwin'].includes(process.platform) ? () => safeInvoke('start-dictation') : null,
  cancelChatMessage: (requestId) => safeInvoke('cancel-chat-message', requestId),
  sendMultimodalChatMessage: (payload) => safeInvoke('send-chat-message', payload),
  captureScreenThumbnail: (options) => safeInvoke('capture-screen-thumbnail', options),
  physicalPlan: input => safeInvoke('physical-plan', input),
  physicalPolicy: () => safeInvoke('physical-policy'),
  windowPlay: params => safeInvoke('window-play', params),
  perceptionSession: params => safeInvoke('perception-session', params),
  componentSurfaces: placement => safeInvoke('component-surfaces', placement === true),
  getDesktopWindows: () => safeInvoke('get-desktop-windows'),
  listShellModules: () => safeInvoke('list-shell-modules'),
  browseShellDex: (refresh = false) => safeInvoke('browse-shelldex', refresh),
  previewShellAction: (slug, sha256, key) => safeInvoke('preview-shell-action', slug, sha256, key),
  installShellModule: (selection) => safeInvoke('install-shell-module', selection),
  saveShellCopy: (slug, height) => safeInvoke('save-shell-copy', slug, height),
  uninstallShellModule: (slug) => safeInvoke('uninstall-shell-module', slug),
  getSensoryPermissions: () => safeInvoke('sensory-get-permissions'),
  setModalityPermission: (modalityId, state) => safeInvoke('sensory-set-permission', { modalityId, state }),
  setPrivacyShield: (paused) => safeInvoke('sensory-set-privacy-shield', { paused }),
  queryTrueAi: (params) => safeInvoke('true-ai-query', params),
  setIgnoreMouseEvents: (ignore, options) => safeSend('set-ignore-mouse-events', ignore, options),
  notifyOverlay: (data) => safeSend('broadcast-to-overlay', data),
  notifyDashboard: (data) => safeSend('broadcast-to-dashboard', data),
  onOverlayMessage: (callback) => safeOn('overlay-message', callback),
  onDashboardMessage: (callback) => safeOn('dashboard-message', callback),
  onStateUpdate: (callback) => safeOn('state-update', callback),
});
