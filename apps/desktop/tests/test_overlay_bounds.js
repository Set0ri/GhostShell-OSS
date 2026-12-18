'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { OverlayApp } = require('../renderer/js/overlay_app');
const { geometry } = require('../../../integrations/chrome/page_host');

test('Chrome geometry strips page content and rejects invalid zoom', () => {
  const frame = { x: 120, y: 156, width: 300, height: 190 };
  const item = { x: 80, y: 20, width: 90, height: 30, id: 'test-1' };
  const page = geometry({ frame, zoom: 1.5, dx: 0, dy: 30,
    items: [{ ...item, text: 'private', url: 'private' }] });
  assert.deepEqual(page.items, [item]);
  assert.throws(() => geometry({ ...page, zoom: Infinity }));
});

test('dock, paired speech and composer stay on screen across 108 placements', () => {
  const app = Object.create(OverlayApp.prototype);
  app.speechBubble = { isVisible: true, isChatOpen: true, getDimensions: () => ({ w: 220, h: 54 }) };
  for (const [width, height] of [[1440, 854], [392, 776], [392, 500]]) {
    const vp = { width, height, minX: 0, minY: 0, maxX: width, maxY: height };
    for (const scale of [0.15, 0.58, 1, 2.2]) {
      const size = Math.max(18, Math.round(60 * scale));
      for (const x of [0, 0.5, 1]) {
        for (const y of [0, 0.5, 1]) {
          const left = Math.round(x * (width - size));
          const top = Math.round(y * (height - size));
          const anchor = { left, top, right: left + size, bottom: top + size,
            centerX: left + size / 2, crownY: top, vp };
          const dock = app.calculateAttachedDockPosition(left, top, { anchor });
          const bar = app.calculateAttachedTalkBarPosition(left, top, { anchor });
          const bubble = app.calculateAttachedSpeechBubblePosition(left, top, dock, bar, { anchor });
          for (const rect of [dock, bar, bubble]) {
            assert.ok(rect.x >= 0 && rect.y >= 0 && rect.x + (rect.width ?? rect.w) <= width &&
              rect.y + (rect.height ?? rect.h) <= height, JSON.stringify({ anchor, rect }));
          }
          assert.equal(bubble.x, bar.x);
          assert.equal(bubble.w, bar.width);
          assert.equal(bubble.y + bubble.h + 7, bar.y);
        }
      }
    }
  }
});
