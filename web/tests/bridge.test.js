import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// CustomEvent のモック（Node.js 環境用）- bridge.js をインポートする前に設定する
global.CustomEvent = class CustomEvent {
  constructor(type, options = {}) {
    this.type = type;
    this.detail = options.detail ?? null;
  }
};

// window のモック（bridge.js が window.__bridge__ を定義するため）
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

// bridge.js を動的インポート（モック設定後に解決される）
await import('../bridge.js');

// 各テストの前にリスナーオブジェクトを完全に再初期化してテストを独立させる
beforeEach(() => {
  listeners = {};
});

test('window.__bridge__ が定義されている', () => {
  // Given / When: bridge.js のロード後
  // Then
  assert.ok(global.window.__bridge__ != null, 'window.__bridge__ は null であってはならない');
  assert.equal(typeof global.window.__bridge__.setInitialContent, 'function');
});

test('setInitialContent: CustomEvent が発火する', () => {
  // Given
  let received = null;
  global.window.addEventListener('initialContent', (e) => { received = e.detail; });

  // When
  global.window.__bridge__.setInitialContent('# Hello');

  // Then
  assert.equal(received, '# Hello');
});

test('setInitialContent: 空文字が正しく渡される', () => {
  // Given
  let received = null;
  global.window.addEventListener('initialContent', (e) => { received = e.detail; });

  // When
  global.window.__bridge__.setInitialContent('');

  // Then
  assert.equal(received, '');
});

test('setInitialContent: 日本語テキストが正しく渡される', () => {
  // Given
  let received = null;
  global.window.addEventListener('initialContent', (e) => { received = e.detail; });

  // When
  global.window.__bridge__.setInitialContent('# こんにちは');

  // Then
  assert.equal(received, '# こんにちは');
});

test('setInitialContent: 改行・特殊文字を含む内容が正しく渡される', () => {
  // Given
  const content = '# テスト\n\nHello, World!\n<script>alert("xss")</script>';
  let received = null;
  global.window.addEventListener('initialContent', (e) => { received = e.detail; });

  // When
  global.window.__bridge__.setInitialContent(content);

  // Then
  assert.equal(received, content);
});

// =============================================
// save / onSaveResponse テスト (Issue #7)
// =============================================

test('window.__bridge__.save が定義されている', () => {
  // Given / When: bridge.js ロード後
  // Then
  assert.equal(typeof global.window.__bridge__.save, 'function');
});

test('onSaveResponse が定義されている', () => {
  assert.equal(typeof global.window.__bridge__.onSaveResponse, 'function');
});

test('onSaveResponse(true, ""): saveResponse success イベントが発火する', () => {
  // Given
  let result = null;
  global.window.addEventListener('saveResponse', (e) => { result = e.detail; });

  // When
  global.window.__bridge__.onSaveResponse(true, '');

  // Then
  assert.ok(result !== null, 'saveResponse イベントが発火していない');
  assert.equal(result.success, true);
  assert.equal(result.message, '');
});

// P1-1: save が window.save（webview_bind で登録された Native 関数）を呼ぶことの確認
test('save: window.save がコンテンツで呼び出される', () => {
  // Given
  let savedContent = null;
  global.window.save = (content) => { savedContent = content; };

  // When
  global.window.__bridge__.save('# Hello World');

  // Then
  assert.equal(savedContent, '# Hello World');
  delete global.window.save;
});

test('save: window.save が存在しなくてもクラッシュしない', () => {
  // Given: window.save は未定義（webview_bind 前の状態）
  delete global.window.save;

  // Then: 例外がスローされないこと
  assert.doesNotThrow(() => {
    global.window.__bridge__.save('# Content');
  });
});

test('onSaveResponse(false, msg): saveResponse error イベントが発火する', () => {
  // Given
  let result = null;
  global.window.addEventListener('saveResponse', (e) => { result = e.detail; });

  // When
  global.window.__bridge__.onSaveResponse(false, 'no file path');

  // Then
  assert.ok(result !== null, 'saveResponse イベントが発火していない');
  assert.equal(result.success, false);
  assert.equal(result.message, 'no file path');
});
