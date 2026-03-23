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

// Phase 3: save は Electrobun IPC "saveFile" を使う（webview_bind 廃止）
test('save: Electrobun IPC "saveFile" イベントでコンテンツを送信する', () => {
  // Given: IPC モックを設定
  const sent = [];
  global.window.__electrobun__ = { send: (e, d) => sent.push({ e, d }), on: () => {} };

  // When
  global.window.__bridge__.save('# Hello World');

  // Then: IPC saveFile イベントが送信されコンテンツが含まれる
  const ev = sent.find(s => s.e === 'saveFile');
  assert.ok(ev !== undefined, 'saveFile IPC が送信されていない');
  assert.equal(ev.d.content, '# Hello World');
  delete global.window.__electrobun__;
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

// Phase 3: openFile は Electrobun IPC "openFileDialog" を使う（webview_bind 廃止）
test('openFile: Electrobun IPC "openFileDialog" イベントを送信する', () => {
  // Given: IPC モックを設定
  const sent = [];
  global.window.__electrobun__ = { send: (e, d) => sent.push({ e, d }), on: () => {} };

  // When
  global.window.__bridge__.openFile();

  // Then: openFileDialog IPC イベントが送信される
  const ev = sent.find(s => s.e === 'openFileDialog');
  assert.ok(ev !== undefined, 'openFileDialog IPC が送信されていない');
  delete global.window.__electrobun__;
});

test('openFile: window.openFile が存在しなくてもクラッシュしない', () => {
  // Given: webview_bind 前の状態
  delete global.window.openFile;

  // Then: 例外がスローされないこと
  assert.doesNotThrow(() => {
    global.window.__bridge__.openFile();
  });
});

// Phase 3: saveAs は Electrobun IPC "saveAs" を使う
test('saveAs: Electrobun IPC "saveAs" イベントでコンテンツを送信する', () => {
  // Given: IPC モックを設定
  const sent = [];
  global.window.__electrobun__ = { send: (e, d) => sent.push({ e, d }), on: () => {} };

  // When
  global.window.__bridge__.saveAs('# Hello World');

  // Then: saveAs IPC イベントが送信されコンテンツが含まれる
  const ev = sent.find(s => s.e === 'saveAs');
  assert.ok(ev !== undefined, 'saveAs IPC が送信されていない');
  assert.equal(ev.d.content, '# Hello World');
  delete global.window.__electrobun__;
});

test('saveAs: window.saveAs が存在しなくてもクラッシュしない', () => {
  // Given: webview_bind 前の状態
  delete global.window.saveAs;

  // Then: 例外がスローされないこと
  assert.doesNotThrow(() => {
    global.window.__bridge__.saveAs('# Content');
  });
});

// Phase 3: newDocument は Electrobun IPC "newDocument" を使う
test('newDocument: Electrobun IPC "newDocument" イベントを送信する', () => {
  // Given: IPC モックを設定
  const sent = [];
  global.window.__electrobun__ = { send: (e, d) => sent.push({ e, d }), on: () => {} };

  // When
  global.window.__bridge__.newDocument();

  // Then: newDocument IPC イベントが送信される
  const ev = sent.find(s => s.e === 'newDocument');
  assert.ok(ev !== undefined, 'newDocument IPC が送信されていない');
  delete global.window.__electrobun__;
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

// ============================================================
// Phase 3: Electrobun IPC クライアントテスト (Issue #57)
//
// RED: 現状の bridge.js は window.save / window.openFile (webview_bind) を
//      使用しているため、以下の IPC 送信テストは失敗する。
//      Flow 03 で bridge.js を Electrobun IPC クライアントに書き換えて GREEN にする。
//
// IPC 抽象: window.__electrobun__ = { send(event, data), on(event, cb) }
//   Electrobun が WebView に inject するオブジェクトをモックする。
// ============================================================

let ipcSent = [];

function setupIpcMock() {
  ipcSent = [];
  global.window.__electrobun__ = {
    send: (event, data) => { ipcSent.push({ event, data }); },
    on: () => {},
  };
}

// ---- JS → Bun (送信) ----------------------------------------

test('Phase3: save: Electrobun IPC "saveFile" イベントを送信する', () => {
  // Given: IPC モックを設定
  setupIpcMock();

  // When
  global.window.__bridge__.save('# Hello IPC');

  // Then: window.save ではなく IPC saveFile イベントが送信される
  const saveFile = ipcSent.find(e => e.event === 'saveFile');
  assert.ok(saveFile !== undefined, 'saveFile IPC イベントが送信されていない');
  assert.equal(saveFile.data.content, '# Hello IPC');
});

test('Phase3: save: IPC ペイロードに filePath が含まれる', () => {
  // Given
  setupIpcMock();

  // When
  global.window.__bridge__.save('# Content');

  // Then: data に filePath キーが存在する
  const saveFile = ipcSent.find(e => e.event === 'saveFile');
  assert.ok(saveFile !== undefined, 'saveFile IPC イベントが送信されていない');
  assert.ok('filePath' in saveFile.data, 'data に filePath が含まれていない');
});

test('Phase3: openFile: Electrobun IPC "openFileDialog" イベントを送信する', () => {
  // Given
  setupIpcMock();

  // When
  global.window.__bridge__.openFile();

  // Then: window.openFile ではなく IPC openFileDialog イベントが送信される
  const openDialog = ipcSent.find(e => e.event === 'openFileDialog');
  assert.ok(openDialog !== undefined, 'openFileDialog IPC イベントが送信されていない');
});

// ---- Bun → JS (受信) ----------------------------------------

test('Phase3: onFileContent が定義されている', () => {
  // Given / When: bridge.js ロード後
  // Then: Phase 3 で追加される受信ハンドラが存在する
  assert.equal(typeof global.window.__bridge__.onFileContent, 'function',
    'window.__bridge__.onFileContent が定義されていない');
});

test('Phase3: onFileContent: initialContent CustomEvent が { content, filePath } で発火する', () => {
  // Given: IPC 仕様 "initialContent = 起動時ファイル内容 + ファイルパス" (design.md 4.2)
  let receivedDetail = null;
  global.window.addEventListener('initialContent', (e) => { receivedDetail = e.detail; });

  // When: Bun 側から fileContent IPC が届いたときの処理を呼ぶ
  global.window.__bridge__.onFileContent('/path/to/file.md', '# File Content');

  // Then: initialContent CustomEvent の detail が { content, filePath } オブジェクト
  assert.ok(receivedDetail !== null, 'initialContent CustomEvent が発火していない');
  assert.ok(
    typeof receivedDetail === 'object',
    'detail はオブジェクトであること',
  );
  assert.equal(receivedDetail.content, '# File Content');
  assert.equal(receivedDetail.filePath, '/path/to/file.md');
});

test('Phase3: save: IPC filePath に現在のドキュメントパスが含まれる', () => {
  // Given: 現在のドキュメントパスを設定（onFileContent 受信後に設定されるパス）
  setupIpcMock();
  global.window.__bridge__.onFileContent('/docs/readme.md', '# Doc');

  // リスナーをリセットしてから save テスト
  setupIpcMock();

  // When: save() を呼ぶ
  global.window.__bridge__.save('# Updated Content');

  // Then: saveFile IPC の data.filePath が現在のドキュメントパスと一致する
  const saveFile = ipcSent.find(e => e.event === 'saveFile');
  assert.ok(saveFile !== undefined, 'saveFile IPC イベントが送信されていない');
  assert.equal(saveFile.data.filePath, '/docs/readme.md',
    'filePath が現在のドキュメントパスと一致しない');
});

// ============================================================
// Phase 3: IPC 受信ハンドラ登録テスト (P0-3 修正)
//
// bridge.js は window.__electrobun__.on() で Bun→JS IPC イベントを
// 受信してブリッジメソッドに接続する必要がある。
// setupIpcListeners() を呼ぶことでリスナーが登録される。
// ============================================================

test('Phase3-P0-3: setupIpcListeners が定義されている', () => {
  // Given / When: bridge.js ロード後
  // Then
  assert.equal(typeof global.window.__bridge__.setupIpcListeners, 'function',
    'window.__bridge__.setupIpcListeners が定義されていない');
});

test('Phase3-P0-3: setupIpcListeners: initialContent IPC を onFileContent に繋ぐ', () => {
  // Given: on コールバックをキャプチャするモックを設定
  const onCallbacks = {};
  global.window.__electrobun__ = {
    send: () => {},
    on: (event, cb) => { onCallbacks[event] = cb; },
  };
  global.window.__bridge__.setupIpcListeners();
  assert.ok(typeof onCallbacks['initialContent'] === 'function', 'initialContent リスナーが未登録');

  // When: Bun から initialContent IPC が届く ({ content, filePath })
  let receivedDetail = null;
  global.window.addEventListener('initialContent', (e) => { receivedDetail = e.detail; });
  onCallbacks['initialContent']({ filePath: '/docs/readme.md', content: '# Hello' });

  // Then: onFileContent 経由で { content, filePath } CustomEvent が発火する
  assert.ok(receivedDetail !== null, 'initialContent CustomEvent が発火していない');
  assert.equal(receivedDetail.content, '# Hello');
  assert.equal(receivedDetail.filePath, '/docs/readme.md');
  delete global.window.__electrobun__;
});

test('Phase3-P0-3: setupIpcListeners: fileContent IPC を onFileContent に繋ぐ', () => {
  // Given
  const onCallbacks = {};
  global.window.__electrobun__ = {
    send: () => {},
    on: (event, cb) => { onCallbacks[event] = cb; },
  };
  global.window.__bridge__.setupIpcListeners();
  assert.ok(typeof onCallbacks['fileContent'] === 'function', 'fileContent リスナーが未登録');

  // When: ダイアログ選択後に Bun が fileContent IPC を送信
  let receivedDetail = null;
  global.window.addEventListener('initialContent', (e) => { receivedDetail = e.detail; });
  onCallbacks['fileContent']({ filePath: '/path/to/file.md', content: '# Content' });

  // Then
  assert.equal(receivedDetail?.content, '# Content');
  assert.equal(receivedDetail?.filePath, '/path/to/file.md');
  delete global.window.__electrobun__;
});

test('Phase3-P0-3: setupIpcListeners: saveResponse IPC を onSaveResponse に繋ぐ', () => {
  // Given
  const onCallbacks = {};
  global.window.__electrobun__ = {
    send: () => {},
    on: (event, cb) => { onCallbacks[event] = cb; },
  };
  global.window.__bridge__.setupIpcListeners();
  assert.ok(typeof onCallbacks['saveResponse'] === 'function', 'saveResponse リスナーが未登録');

  // When: 保存成功応答
  let result = null;
  global.window.addEventListener('saveResponse', (e) => { result = e.detail; });
  onCallbacks['saveResponse']({ success: true, message: '' });

  // Then
  assert.equal(result?.success, true);
  delete global.window.__electrobun__;
});

test('Phase3-P0-3: setupIpcListeners: fileContent filePath が空の場合は無視する', () => {
  // Given: キャンセル応答（filePath が空）
  const onCallbacks = {};
  global.window.__electrobun__ = {
    send: () => {},
    on: (event, cb) => { onCallbacks[event] = cb; },
  };
  global.window.__bridge__.setupIpcListeners();

  // When: filePath が空の fileContent IPC
  let fired = false;
  global.window.addEventListener('initialContent', () => { fired = true; });
  onCallbacks['fileContent']({ filePath: '', content: '' });

  // Then: CustomEvent は発火しない
  assert.equal(fired, false, 'filePath が空の場合は CustomEvent を発火してはならない');
  delete global.window.__electrobun__;
});
