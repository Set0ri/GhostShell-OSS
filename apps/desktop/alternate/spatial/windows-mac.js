// JavaScript for Automation. Read visible, normal window frames, front first.
// Do not request Accessibility, titles, screenshots or application contents.
ObjC.import('CoreGraphics');
function run(argv) {
  const ref = $.CGWindowListCopyWindowInfo(17, 0);
  const rows = ObjC.deepUnwrap(ObjC.castRefToObject(ref));
  const out = [];
  for (const r of rows) {
    if (![0, 3].includes(r.kCGWindowLayer) || !r.kCGWindowAlpha) continue;
    const b = r.kCGWindowBounds;
    if (!b || b.Width < 80 || b.Height < 60) continue;
    out.push({ id: 'win-' + r.kCGWindowNumber, own: r.kCGWindowOwnerPID === Number(argv[0]),
      x: b.X, y: b.Y, width: b.Width, height: b.Height });
  }
  return JSON.stringify(out.slice(0, 48));
}
