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
const listeners = {};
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

// 各テストの前にリスナーをリセットしてテストを独立させる
beforeEach(() => {
  for (const key of Object.keys(listeners)) {
    listeners[key] = [];
  }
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
