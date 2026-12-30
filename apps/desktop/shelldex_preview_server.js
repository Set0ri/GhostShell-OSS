#!/usr/bin/env node
/**
 * GhostShell OSS — Lightweight Browser Preview Server
 * Serves `apps/desktop/renderer/` along with GhostShell sprite & Shelldex assets
 * cleanly on http://127.0.0.1:4322/ for browser preview & CDP E2E verification.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const ELECTRON_DIR = path.resolve(__dirname);
const REPO_ROOT = path.resolve(ELECTRON_DIR, '..', '..');
const RENDERER_DIR = path.join(ELECTRON_DIR, 'renderer');
const DESKTOP_ASSETS_DIR = path.join(ELECTRON_DIR, 'assets');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4',
  '.ico': 'image/x-icon',
};

function safeResolve(baseDir, relPath) {
  const cleanRel = relPath.replace(/^\/+/, '');
  const full = path.resolve(baseDir, cleanRel);
  const rel = path.relative(baseDir, full);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return full;
}

function resolveRequestFile(urlPath) {
  // Serve only the sandboxed motion code. The native library stays private to Electron.
  if (urlPath === '/target/kinematics.js') {
    return path.join(ELECTRON_DIR, 'target', 'kinematics.js');
  }
  if (urlPath === '/' || urlPath === '/index.html') {
    return path.join(RENDERER_DIR, 'index.html');
  }
  if (urlPath.startsWith('/app/src/main/assets/')) {
    // Older preview URLs refer to the same eggs and scenery by the old Android path.
    const asset = urlPath.slice('/app/src/main/assets/'.length);
    if (asset === 'tiny_avatar_actions.json' || asset === 'tiny_avatar_behaviors.json') {
      return safeResolve(path.join(RENDERER_DIR, 'assets', 'legacy'), asset);
    }
    if (asset.startsWith('shelldex/eggs/')) return safeResolve(DESKTOP_ASSETS_DIR, asset);
    if (asset.startsWith('shelldex/scapes/')) return safeResolve(path.join(RENDERER_DIR, 'assets'), asset);
    return null;
  }
  if (urlPath.startsWith('/packs/installed/')) {
    const installedCandidate = safeResolve(REPO_ROOT, urlPath.slice(1));
    if (installedCandidate && fs.existsSync(installedCandidate)) return installedCandidate;
    return safeResolve(path.join(REPO_ROOT, 'packs', 'local_imported'), urlPath.slice('/packs/installed/'.length));
  }
  if (urlPath.startsWith('/assets/shelldex/scapes/')) {
    return safeResolve(path.join(RENDERER_DIR, 'assets'), urlPath.slice('/assets/'.length));
  }
  if (urlPath.startsWith('/assets/')) {
    const rendererCandidate = safeResolve(path.join(RENDERER_DIR, 'assets'), urlPath.slice('/assets/'.length));
    if (rendererCandidate && fs.existsSync(rendererCandidate)) return rendererCandidate;
    const desktopCandidate = safeResolve(DESKTOP_ASSETS_DIR, urlPath.slice('/assets/'.length));
    if (desktopCandidate && fs.existsSync(desktopCandidate)) return desktopCandidate;
    return safeResolve(REPO_ROOT, urlPath.slice(1));
  }
  const inRenderer = safeResolve(RENDERER_DIR, urlPath);
  if (inRenderer && fs.existsSync(inRenderer)) return inRenderer;
  const inRepoRoot = safeResolve(REPO_ROOT, urlPath);
  if (inRepoRoot && fs.existsSync(inRepoRoot)) return inRepoRoot;
  return inRenderer;
}

function createShelldexPreviewServer(options = {}) {
  const host = options.host || process.env.SHELLDEX_HOST || '127.0.0.1';
  const port = options.port !== undefined
    ? Number(options.port)
    : Number(process.env.SHELLDEX_PORT || process.env.PORT || 4322);

  let server = null;

  function handleRequest(req, res) {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    if (urlPath === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, service: 'shelldex-preview-server', host, port: server.address().port }));
      return;
    }

    const filePath = resolveRequestFile(urlPath);
    if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(filePath).pipe(res);
  }

  return {
    start() {
      return new Promise((resolve, reject) => {
        server = http.createServer(handleRequest);
        server.on('error', reject);
        server.listen(port, host, () => {
          const addr = server.address();
          console.log(`[Shelldex Preview Server] Listening on http://${addr.address}:${addr.port}/`);
          resolve({ host: addr.address, port: addr.port });
        });
      });
    },
    stop() {
      return new Promise((resolve) => {
        if (!server) return resolve();
        server.close(() => resolve());
      });
    },
  };
}

if (require.main === module) {
  const srv = createShelldexPreviewServer();
  srv.start().catch((err) => {
    console.error('[Shelldex Preview Server] Failed:', err);
    process.exit(1);
  });
}

module.exports = { createShelldexPreviewServer };
