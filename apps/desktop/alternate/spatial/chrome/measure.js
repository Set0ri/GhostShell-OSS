// Also injected into the trusted Hub in an isolated world. Only rectangles
// and opaque, per-document IDs cross the page boundary.
function measureLedges() {
  if (document.hidden) return [];
  const ids = globalThis.__ghostLedges ??= { nodes: new WeakMap(), seq: 0, page: Math.random().toString(36).slice(2, 9) };
  const selector = '[data-ledge],article,header,nav,section,button,[role="button"],[role="tab"],[role="toolbar"],.card,.panel,h1,h2,aside,figure';
  const out = [];
  for (const e of Array.from(document.querySelectorAll(selector)).slice(0, 400)) {
    const b = e.getBoundingClientRect();
    if (b.width < 68 || b.height < 18 || b.left < 0 || b.right > innerWidth || b.top < 0 || b.top > innerHeight - 18) continue;
    if (!e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) && e.checkVisibility) continue;
    const x = b.left + b.width / 2;
    if (!e.contains(document.elementFromPoint(x, b.top + 3))) continue;
    if (!ids.nodes.has(e)) ids.nodes.set(e, ++ids.seq);
    out.push({ id: ids.page + '-' + ids.nodes.get(e), x: b.left, y: b.top, width: b.width, height: b.height });
    if (out.length >= 64) break;
  }
  return out;
}
if (typeof module !== 'undefined') module.exports = { measureLedges };
