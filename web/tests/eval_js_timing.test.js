/**
 * eval_js_timing.test.js — Issue #32 eval_js タイミング修正のテスト
 *
 * eval_js が window.__bridge__ 未定義のタイミングで呼ばれた場合に、
 * DOMContentLoaded 後に初期コンテンツが正しく表示されることを検証する。
 *
 * Issue #30 との違い:
 *   Issue #30 — window.__bridge__ は存在するが document.readyState === 'loading' の場合
 *   Issue #32 — window.__bridge__ 自体が未定義の場合（eval_js が <script> 実行前に走る）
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

// window モック（初期状態で __bridge__ を未定義にする）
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

// DOMContentLoaded ハンドラをキャプチャ（bridge.js import 前に設定）
let domContentLoadedHandler = null;
global.document = {
  readyState: 'loading',
  getElementById: (id) => {
    if (id === 'toast-container') return { appendChild: () => {} };
    return null;
  },
  addEventListener: (type, handler) => {
    if (type === 'DOMContentLoaded') domContentLoadedHandler = handler;
  },
};

// bridge.js を import（window.__bridge__ を定義させ DOMContentLoaded ハンドラを登録させる）
await import('../bridge.js');

// =============================================
// Issue #32 テスト: window.__bridge__ 未定義時の退避と復元
// =============================================

test('Issue #32: __pendingInitContent__ が設定されると DOMContentLoaded 後に initialContent が dispatch される', () => {
  // Given: eval_js が window.__bridge__ 未定義前に実行されたシミュレーション
  //        （修正後の eval_js JS は window.__bridge__ 未定義時に __pendingInitContent__ に退避する）
  listeners = {};
  let received = null;
  global.window.addEventListener('initialContent', (e) => { received = e.detail; });

  // eval_js 防御ラップのシミュレーション（修正前は window.__bridge__ が undefined でエラー）
  global.window.__pendingInitContent__ = '# 初期コンテンツ';

  assert.ok(domContentLoadedHandler != null, 'DOMContentLoaded ハンドラが bridge.js に登録されていない');

  // When: DOMContentLoaded 発火（HTML <script> 実行後 = window.__bridge__ が定義済み）
  global.document.readyState = 'interactive';
  domContentLoadedHandler();

  // Then: __pendingInitContent__ が処理されて initialContent イベントが dispatch されること
  // 現状: bridge.js の DOMContentLoaded ハンドラは __pendingInitContent__ を未対応 → RED
  assert.equal(
    received,
    '# 初期コンテンツ',
    'DOMContentLoaded 後に __pendingInitContent__ が処理されず initialContent が dispatch されなかった',
  );
});

test('Issue #32: __pendingInitContent__ は DOMContentLoaded 後にクリアされる', () => {
  // Given: __pendingInitContent__ に値を設定（このテスト独立）
  listeners = {};
  global.window.__pendingInitContent__ = '# クリアテスト用コンテンツ';
  global.document.readyState = 'interactive';

  // When: DOMContentLoaded 発火
  domContentLoadedHandler();

  // Then: __pendingInitContent__ がクリアされていること（2度目の発火防止）
  const cleared =
    global.window.__pendingInitContent__ === null ||
    global.window.__pendingInitContent__ === undefined;
  assert.ok(cleared, '__pendingInitContent__ がクリアされていない（メモリリーク・二重発火のリスク）');
});

test('Issue #32: __pendingInitContent__ が未設定の場合 DOMContentLoaded で initialContent は dispatch されない', () => {
  // Given: __pendingInitContent__ が未設定（引数なし起動 or 既にクリア済み）
  listeners = {};
  let received = null;
  global.window.addEventListener('initialContent', (e) => { received = e.detail; });
  global.window.__pendingInitContent__ = undefined;

  // When: DOMContentLoaded 発火
  domContentLoadedHandler();

  // Then: 不要な initialContent が dispatch されないこと
  assert.equal(received, null, '__pendingInitContent__ 未設定でも initialContent が dispatch されてしまった');
});
