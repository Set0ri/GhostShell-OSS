'use strict';

/**
 * GhostNShell 2.0 — Hardened Sandboxed Electron Host for Shell UI Rig (`electron_rig_main.js`)
 *
 * Boots `server.js` bound strictly to loopback (`127.0.0.1` by default) and opens a sandboxed,
 * context-isolated window with strict URL navigation & `https:`/`http:` external-open guards.
 */

const { app, BrowserWindow, shell } = require('electron');
const http = require('http');
const { createRigServer } = require('./server.js');

const DEFAULT_PORT = Number(process.env.SHELL_RIG_PORT || 4173);
const BIND_HOST = process.env.SHELL_RIG_HOST || '127.0.0.1';
let ownedServer = null;
let mainWindow = null;

function isSafeExternalHttpUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || ''));
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch (_) {
    return false;
  }
}

function isAllowedRigNavigationUrl(rawUrl, boundPort) {
  try {
    const parsed = new URL(String(rawUrl || ''));
    if (parsed.protocol !== 'http:') return false;
    const isLoopback = parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
    return isLoopback && Number(parsed.port || 80) === Number(boundPort);
  } catch (_) {
    return false;
  }
}

function checkExistingRigServer(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/api/health`, { timeout: 700 }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          resolve(Boolean(parsed?.ok && parsed?.data?.service === 'ghostnshell-shell-ui-rig'));
        } catch (_) {
          resolve(false);
        }
      });
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function ensureServerBound() {
  const alreadyUp = await checkExistingRigServer(DEFAULT_PORT);
  if (alreadyUp) {
    return DEFAULT_PORT;
  }
  return new Promise((resolve) => {
    const srv = createRigServer({ port: DEFAULT_PORT });
    srv.on('error', () => {
      const fallback = createRigServer({ port: 0 });
      fallback.listen(0, BIND_HOST, () => {
        ownedServer = fallback;
        resolve(fallback.address().port);
      });
    });
    srv.listen(DEFAULT_PORT, BIND_HOST, () => {
      ownedServer = srv;
      resolve(srv.address().port);
    });
  });
}

app.whenReady().then(async () => {
  const port = await ensureServerBound();
  mainWindow = new BrowserWindow({
    width: 1460,
    height: 920,
    minWidth: 420,
    minHeight: 640,
    autoHideMenuBar: true,
    backgroundColor: '#0b101d',
    title: 'GhostNShell 2.0 — Shell UI Feel & Motion Rig (Desktop + Mobile)',
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      backgroundThrottling: false,
    },
  });

  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isAllowedRigNavigationUrl(targetUrl, port)) {
      event.preventDefault();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalHttpUrl(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  await mainWindow.loadURL(`http://127.0.0.1:${port}/`);
});

app.on('window-all-closed', async () => {
  if (ownedServer && typeof ownedServer.closeRig === 'function') {
    await ownedServer.closeRig();
  }
  app.quit();
});
