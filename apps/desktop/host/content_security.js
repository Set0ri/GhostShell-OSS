'use strict';

const path = require('node:path');
const { pathToFileURL } = require('node:url');

// Response headers and the page's own policy must both allow Atelier's
// IndexedDB previews. Only the local editor uses object URLs for images.
const studio = pathToFileURL(path.join(__dirname, '../renderer/studio.html')).href;

function installContentSecurity(webRequest) {
  webRequest.onHeadersReceived((details, callback) => {
    const editor = details.url.split(/[?#]/, 1)[0] === studio;
    const policy = [
      "default-src 'self'",
      "script-src 'self' 'wasm-unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      editor ? "img-src 'self' data: file: blob:" : "img-src 'self' data: file: https:",
      "font-src 'self' data:",
      "connect-src 'self' ws: http://127.0.0.1:* http://localhost:* https:",
      "media-src 'self' file: data:"
    ].join('; ') + ';';
    callback({ responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [policy] } });
  });
}

module.exports = { installContentSecurity };
