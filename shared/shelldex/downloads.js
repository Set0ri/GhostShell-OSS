// Desktop delivery sizes are independent of card zoom and the companion's scale.
(function (root) {
  'use strict';
  const heights = Object.freeze([1440, 1080, 720, 512]);
  const defaultHeight = heights[0];
  const preference = 'shelldex.downloadHeight.v1';
  function check(value) {
    if (!heights.includes(value)) throw Error('Unsupported ShellDex resolution.');
    return value;
  }
  function preferred() {
    try { return check(Number(root.localStorage.getItem(preference))); }
    catch { return defaultHeight; }
  }
  function remember(height) {
    check(height);
    try { root.localStorage.setItem(preference, String(height)); }
    catch { /* The current browser can still use its selection. */ }
  }
  // The main process resolves this against its own validated registry. The
  // renderer only needs the advertised sizes and never supplies a URL.
  function archiveFor(entry, height) {
    check(height);
    return entry.resolutions?.find(item => item.height === height) || entry;
  }
  const api = Object.freeze({heights, defaultHeight, check, preferred, remember, archiveFor});
  if (typeof module !== 'undefined') module.exports = api;
  else root.ShellDownloads = api;
})(globalThis);
