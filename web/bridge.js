/**
 * web/bridge.js — Electrobun IPC クライアント
 *
 * Issue #57: IPC ブリッジの再構築 (Electrobun IPC) [Phase 3]
 *
 * IPC 抽象: window.__electrobun__ = { send(event, data), on(event, cb) }
 *   - 本番: Electrobun が WebView に inject するオブジェクト
 *   - テスト: { send: mock, on: () => {} } をセットして検証
 *
 * window.__bridge__ の公開 API シグネチャは変更しない（リグレッション防止）。
 * CustomEvent イベント名も変更しない（initialContent / saveResponse 等）。
 *
 * initialContent CustomEvent の detail フォーマット（Phase 3 変更）:
 *   - onFileContent 経由: { content: string, filePath: string }
 *   - setInitialContent / onNewDocumentResponse: string（後方互換性維持）
 */

// IPC 送信ヘルパー（window.__electrobun__ が注入されていない場合はノーオペレーション）
function _ipc_send(event, data) {
  if (window.__electrobun__ && typeof window.__electrobun__.send === 'function') {
    window.__electrobun__.send(event, data);
  }
}

// Issue #32: eval_js から呼ばれる Native→JS キューヘルパー
window.__native__ = window.__native__ || {};
window.__native__.setInitialContentOrQueue = function (content) {
  if (window.__bridge__) {
    window.__bridge__.setInitialContent(content);
  } else {
    window.__pendingInitContent__ = content;
  }
};

// Issue #30: Race Condition 対策 — DOMContentLoaded 前に setInitialContent が呼ばれた場合
let _pendingContent = null;

// 現在開いているファイルのパス（保存時の IPC ペイロードに使用）
let _currentFilePath = '';

window.__bridge__ = {
  /**
   * 初期コンテンツをエディタにセットする（文字列版、後方互換性維持）。
   * Bun から initialContent IPC を受信した場合は onFileContent を使用する。
   * @param {string} text - Markdown テキスト
   */
  setInitialContent(text) {
    if (typeof document !== 'undefined' && document.readyState === 'loading') {
      _pendingContent = text;
    } else {
      window.dispatchEvent(new CustomEvent('initialContent', { detail: text }));
    }
  },

  /**
   * Bun → JS: fileContent IPC 受信ハンドラ。
   * ファイルパスと内容を受け取り、{ content, filePath } として
   * initialContent CustomEvent を発火する。
   * @param {string} filePath - ファイルパス
   * @param {string} content  - ファイル内容
   */
  onFileContent(filePath, content) {
    _currentFilePath = filePath;
    window.dispatchEvent(new CustomEvent('initialContent', { detail: { content, filePath } }));
  },

  /**
   * JS → Native/Bun: 現在のエディタ内容をファイルに保存する。
   * ネイティブ webview_bind ('save') を優先し、なければ Electrobun IPC にフォールバック。
   * @param {string} content - 保存するコンテンツ
   */
  save(content) {
    if (typeof window.save === 'function') {
      window.save(content); // native webview_bind
    } else {
      _ipc_send('saveFile', { filePath: _currentFilePath, content }); // Electrobun
    }
  },

  /**
   * Bun → JS: 保存完了応答受信ハンドラ。
   * @param {boolean} success - 成功フラグ
   * @param {string}  message - エラーメッセージ（成功時は空文字）
   */
  onSaveResponse(success, message) {
    window.dispatchEvent(
      new CustomEvent('saveResponse', { detail: { success, message } }),
    );
  },

  /**
   * JS → Native/Bun: ファイル選択ダイアログを開く。
   * ネイティブ webview_bind ('openFile') を優先し、なければ Electrobun IPC にフォールバック。
   */
  openFile() {
    if (typeof window.openFile === 'function') {
      window.openFile(); // native webview_bind
    } else {
      _ipc_send('openFileDialog', {}); // Electrobun
    }
  },

  /**
   * JS → Native/Bun: 別名で保存ダイアログを開く。
   * @param {string} content - 保存するコンテンツ
   */
  saveAs(content) {
    if (typeof window.saveAs === 'function') {
      window.saveAs(content); // native webview_bind
    } else {
      _ipc_send('saveAs', { content }); // Electrobun
    }
  },

  /**
   * JS → Native/Bun: 新規ドキュメントを作成する。
   */
  newDocument() {
    if (typeof window.newDocument === 'function') {
      window.newDocument(); // native webview_bind
    } else {
      _ipc_send('newDocument', {}); // Electrobun
    }
  },

  /**
   * Bun → JS: ファイルを開いた後の応答（後方互換性維持）。
   * @param {boolean} success
   * @param {string}  path
   */
  onOpenFileResponse(success, path) {
    window.dispatchEvent(
      new CustomEvent('openFileResponse', { detail: { success, path } }),
    );
  },

  /**
   * Bun → JS: 別名で保存完了応答（後方互換性維持）。
   * @param {boolean} success
   * @param {string}  path
   */
  onSaveAsResponse(success, path) {
    window.dispatchEvent(
      new CustomEvent('saveAsResponse', { detail: { success, path } }),
    );
  },

  /**
   * Bun → JS: 新規ドキュメント作成完了応答。
   * initialContent に空文字を渡してエディタをクリアする。
   */
  onNewDocumentResponse() {
    window.dispatchEvent(new CustomEvent('initialContent', { detail: '' }));
    if (typeof document !== 'undefined') {
      document.title = 'MoonScribe';
    }
  },
};

// Issue #30 + #32: DOMContentLoaded 後にペンディング中の初期コンテンツを処理する
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', function () {
    if (typeof window.__pendingInitContent__ !== 'undefined' && window.__pendingInitContent__ !== null) {
      window.__bridge__.setInitialContent(window.__pendingInitContent__);
      window.__pendingInitContent__ = null;
    }
    if (_pendingContent != null) {
      window.dispatchEvent(new CustomEvent('initialContent', { detail: _pendingContent }));
      _pendingContent = null;
    }
  });
}

// P0-3: Bun→JS IPC 受信ハンドラ登録
// window.__electrobun__.on(event, cb) で Bun からのイベントを受信し、
// window.__bridge__ の対応メソッドに接続する。
// テスト時は window.__electrobun__ をモックに差し替えてから呼ぶこと。
window.__bridge__.setupIpcListeners = function () {
  if (!window.__electrobun__ || typeof window.__electrobun__.on !== 'function') return;

  // 起動時ファイル内容 (Bun → JS: { content, filePath })
  window.__electrobun__.on('initialContent', function (data) {
    window.__bridge__.onFileContent(data && data.filePath ? data.filePath : '', data && data.content != null ? data.content : '');
  });

  // ダイアログ選択後コンテンツ (Bun → JS: { filePath, content })
  // filePath が空はキャンセルを表すため無視する
  window.__electrobun__.on('fileContent', function (data) {
    if (!data || !data.filePath) return;
    window.__bridge__.onFileContent(data.filePath, data.content != null ? data.content : '');
  });

  // 保存応答 (Bun → JS: { success, message })
  window.__electrobun__.on('saveResponse', function (data) {
    window.__bridge__.onSaveResponse(data ? data.success : false, data ? (data.message || '') : '');
  });

  // saveAs 応答 (Bun → JS: { success, path })
  window.__electrobun__.on('saveAsResponse', function (data) {
    window.__bridge__.onSaveAsResponse(data ? data.success : false, data ? (data.path || '') : '');
  });

  // newDocument 応答 (Bun → JS: {})
  window.__electrobun__.on('newDocumentResponse', function () {
    window.__bridge__.onNewDocumentResponse();
  });

  // parseMarkdown 結果 (Bun → JS: { html })
  window.__electrobun__.on('parseMarkdownResult', function (data) {
    window.dispatchEvent(new CustomEvent('parseMarkdownResult', { detail: { html: data && data.html != null ? data.html : '' } }));
  });
};

// 起動時に自動実行（window.__electrobun__ が既に注入されている場合）
window.__bridge__.setupIpcListeners();
