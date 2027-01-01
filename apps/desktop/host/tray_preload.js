'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('crewMenu', {
  subscribe: callback => { ipcRenderer.on('tray-state', (_, state, reset) => callback(state, reset)); },
  send: (command, value) => ipcRenderer.send('tray-command', command, value)
});
