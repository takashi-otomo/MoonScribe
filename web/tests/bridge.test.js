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

// =============================================
// Issue #41: openFile / saveAs / newDocument
// =============================================

test('window.__bridge__.openFile が定義されている', () => {
  // Given / When: bridge.js ロード後
  // Then
  assert.equal(typeof global.window.__bridge__.openFile, 'function');
});

test('window.__bridge__.saveAs が定義されている', () => {
  // Given / When: bridge.js ロード後
  // Then
  assert.equal(typeof global.window.__bridge__.saveAs, 'function');
});

test('window.__bridge__.newDocument が定義されている', () => {
  // Given / When: bridge.js ロード後
  // Then
  assert.equal(typeof global.window.__bridge__.newDocument, 'function');
});

test('openFile: window.openFile が存在すれば呼び出される', () => {
  // Given
  let called = false;
  global.window.openFile = () => { called = true; };

  // When
  global.window.__bridge__.openFile();

  // Then
  assert.ok(called);
  delete global.window.openFile;
});

test('openFile: window.openFile が存在しなくてもクラッシュしない', () => {
  // Given: webview_bind 前の状態
  delete global.window.openFile;

  // Then: 例外がスローされないこと
  assert.doesNotThrow(() => {
    global.window.__bridge__.openFile();
  });
});

test('saveAs: window.saveAs がコンテンツで呼び出される', () => {
  // Given
  let savedContent = null;
  global.window.saveAs = (content) => { savedContent = content; };

  // When
  global.window.__bridge__.saveAs('# Hello World');

  // Then
  assert.equal(savedContent, '# Hello World');
  delete global.window.saveAs;
});

test('saveAs: window.saveAs が存在しなくてもクラッシュしない', () => {
  // Given: webview_bind 前の状態
  delete global.window.saveAs;

  // Then: 例外がスローされないこと
  assert.doesNotThrow(() => {
    global.window.__bridge__.saveAs('# Content');
  });
});

test('newDocument: window.newDocument が存在すれば呼び出される', () => {
  // Given
  let called = false;
  global.window.newDocument = () => { called = true; };

  // When
  global.window.__bridge__.newDocument();

  // Then
  assert.ok(called);
  delete global.window.newDocument;
});

test('newDocument: window.newDocument が存在しなくてもクラッシュしない', () => {
  // Given: webview_bind 前の状態
  delete global.window.newDocument;

  // Then: 例外がスローされないこと
  assert.doesNotThrow(() => {
    global.window.__bridge__.newDocument();
  });
});

test('onOpenFileResponse(true, path): openFileResponse イベントが発火する', () => {
  // Given
  let result = null;
  global.window.addEventListener('openFileResponse', (e) => { result = e.detail; });

  // When
  global.window.__bridge__.onOpenFileResponse(true, '/path/to/file.md');

  // Then
  assert.ok(result !== null, 'openFileResponse イベントが発火していない');
  assert.equal(result.success, true);
  assert.equal(result.path, '/path/to/file.md');
});

test('onOpenFileResponse(false, ""): キャンセル時に openFileResponse イベントが発火する', () => {
  // Given: ユーザーがダイアログをキャンセルした場合
  let result = null;
  global.window.addEventListener('openFileResponse', (e) => { result = e.detail; });

  // When
  global.window.__bridge__.onOpenFileResponse(false, '');

  // Then
  assert.ok(result !== null, 'openFileResponse イベントが発火していない');
  assert.equal(result.success, false);
});

test('onSaveAsResponse(true, path): saveAsResponse イベントが発火する', () => {
  // Given
  let result = null;
  global.window.addEventListener('saveAsResponse', (e) => { result = e.detail; });

  // When
  global.window.__bridge__.onSaveAsResponse(true, '/path/to/new.md');

  // Then
  assert.ok(result !== null, 'saveAsResponse イベントが発火していない');
  assert.equal(result.success, true);
  assert.equal(result.path, '/path/to/new.md');
});

test('onSaveAsResponse(false, ""): キャンセル時に saveAsResponse イベントが発火する', () => {
  // Given: ユーザーがダイアログをキャンセルした場合
  let result = null;
  global.window.addEventListener('saveAsResponse', (e) => { result = e.detail; });

  // When
  global.window.__bridge__.onSaveAsResponse(false, '');

  // Then
  assert.ok(result !== null, 'saveAsResponse イベントが発火していない');
  assert.equal(result.success, false);
});

// =============================================
// Issue #41 / Review P0: onNewDocumentResponse
// =============================================

test('window.__bridge__.onNewDocumentResponse が定義されている', () => {
  // Given / When: bridge.js ロード後
  // Then
  assert.equal(typeof global.window.__bridge__.onNewDocumentResponse, 'function');
});

test('onNewDocumentResponse: initialContent イベントが空文字で発火する', () => {
  // Given
  let received = null;
  global.window.addEventListener('initialContent', (e) => { received = e.detail; });

  // When
  global.window.__bridge__.onNewDocumentResponse();

  // Then
  assert.ok(received !== null, 'initialContent イベントが発火していない');
  assert.equal(received, '', 'initialContent の detail は空文字であること');
});
