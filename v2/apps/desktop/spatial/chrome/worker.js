// One explicitly selected tab. No persistent site access or page contents.
importScripts('measure.js');
let active;
async function stop() {
  const prev = active;
  active = null;
  if (!prev) return;
  clearTimeout(prev.timer);
  prev.port.disconnect();
  await chrome.action.setBadgeText({ text: '' });
}
chrome.action.onClicked.addListener(async tab => {
  const same = active?.id === tab.id;
  await stop();
  if (same) return;
  const port = chrome.runtime.connectNative('org.ghostshell.ledges');
  const session = { id: tab.id, port, end: Date.now() + 90000 };
  active = session;
  port.onDisconnect.addListener(() => {
    if (active === session) {
      void stop();
      if (chrome.runtime.lastError) chrome.action.setBadgeText({ text: '!' });
    }
  });
  chrome.action.setBadgeText({ text: 'ON' });
  async function send() {
    if (session !== active) return;
    if (Date.now() >= session.end) return stop();
    try {
      const target = { tabId: session.id };
      const [{ result: items }] = await chrome.scripting.executeScript({ target, func: measureLedges });
      const [{ result: [x, y, width, height, iw, ih, hidden] }] = await chrome.scripting.executeScript({
        target, func: () => [screenX, screenY, outerWidth, outerHeight, innerWidth, innerHeight, document.hidden],
      });
      const zoom = await chrome.tabs.getZoom(session.id);
      if (session !== active) return;
      if (hidden) return stop();
      const dx = Math.max(0, (width - iw * zoom) / 2);
      port.postMessage({ frame: { x, y, width, height }, dx, dy: height - ih * zoom - dx, items, zoom });
      session.timer = setTimeout(send, 300);
    } catch {
      if (session === active) await stop();
    }
  }
  await send();
});
chrome.tabs.onUpdated.addListener((id, change) => {
  if (id === active?.id && change.status === 'loading') void stop();
});
