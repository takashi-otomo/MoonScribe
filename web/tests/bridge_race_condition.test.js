/**
 * bridge_race_condition.test.js — Issue #30 Race Condition 修正のテスト
 *
 * bridge.js の _pendingContent + DOMContentLoaded の動作を検証する。
 * NOTE: bridge.js の import 前に document モックを設定する必要があるため、
 *       bridge.test.js とは別ファイルとして分離している。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

// CustomEvent モック（Node.js 環境用）
global.CustomEvent = class CustomEvent {
  constructor(type, options = {}) {
    this.type = type;
    this.detail = options.detail ?? null;
  }
};

// window モック
let listeners = {};
global.window = {
  addEventListener: (type, handler) => {
    if (!listeners[type]) listeners[type] = [];
    listeners[type].push(handler);
  },
  dispatchEvent: (event) => {
    (listeners[event.type] ?? []).forEach(h => h(event));
  },
};

// DOMContentLoaded ハンドラをキャプチャ（bridge.js の import 前に設定する）
let domContentLoadedHandler = null;
global.document = {
  readyState: 'loading',
  addEventListener: (type, handler) => {
    if (type === 'DOMContentLoaded') domContentLoadedHandler = handler;
  },
};

// bridge.js を import（document モック設定後）
await import('../bridge.js');

// Issue #30 Root Cause 2: Race Condition — eval_js が webview_run() 前に呼ばれる

test('setInitialContent: document.readyState が loading のとき即時発火しない (Issue #30)', () => {
  // Given: DOM がまだ loading 中（eval_js が webview_run() 前に呼ばれるケース）
  listeners = {};
  let received = null;
  global.window.addEventListener('initialContent', (e) => { received = e.detail; });

  // When
  global.window.__bridge__.setInitialContent('# Pending Content');

  // Then: DOMContentLoaded 前は発火しないこと
  assert.equal(received, null, 'readyState loading 中に即時発火してしまった');
});

test('DOMContentLoaded 後にペンディングコンテンツが dispatch される (Issue #30)', () => {
  // Given: 前テストで _pendingContent = '# Pending Content' の状態
  listeners = {};
  let received = null;
  global.window.addEventListener('initialContent', (e) => { received = e.detail; });
  assert.ok(domContentLoadedHandler != null, 'DOMContentLoaded ハンドラが bridge.js に登録されていない');

  // When: DOMContentLoaded イベント発火
  domContentLoadedHandler();

  // Then: ペンディングコンテンツが dispatch されること
  assert.equal(received, '# Pending Content');
});

test('_pendingContent は DOMContentLoaded 後にクリアされる（2度目の発火なし）(Issue #30)', () => {
  // Given: 前テストで DOMContentLoaded 発火済み（_pendingContent = null のはず）
  listeners = {};
  let received = null;
  global.window.addEventListener('initialContent', (e) => { received = e.detail; });

  // When: 再度 DOMContentLoaded を発火（2度目）
  domContentLoadedHandler();

  // Then: _pendingContent がクリア済みなので発火しないこと
  assert.equal(received, null, '_pendingContent が null にならず2度発火してしまった');
});
