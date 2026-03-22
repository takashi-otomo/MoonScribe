/**
 * web/bridge.js — Native ↔ JS Bridge
 * Provides the window.__bridge__ namespace called by the native MoonBit layer via eval_js().
 */

// Issue #32 review: eval_js から呼ばれる Native→JS キューヘルパー
// window.__bridge__ の定義有無を問わず安全に初期コンテンツを渡す。
window.__native__ = window.__native__ || {};
window.__native__.setInitialContentOrQueue = function (content) {
  if (window.__bridge__) {
    window.__bridge__.setInitialContent(content);
  } else {
    window.__pendingInitContent__ = content;
  }
};

// Issue #30: Race Condition 対策 — DOMContentLoaded 前に setInitialContent が呼ばれた場合のペンディング変数
let _pendingContent = null;

window.__bridge__ = {
  /**
   * Sets the initial content in the editor.
   * Called by the native MoonBit layer via eval_js() on startup.
   * Dispatches a CustomEvent('initialContent') so that the editor can
   * receive it without directly depending on this bridge module.
   * Issue #30: If called before DOMContentLoaded, defers dispatch until DOM is ready.
   * @param {string} text - The Markdown file content to display
   */
  setInitialContent(text) {
    if (typeof document !== 'undefined' && document.readyState === 'loading') {
      _pendingContent = text;
    } else {
      window.dispatchEvent(new CustomEvent('initialContent', { detail: text }));
    }
  },

  /**
   * Saves the current editor content to the native file system.
   * Calls the native-bound `window.save(content)` registered via webview_bind.
   * @param {string} content - The Markdown text to save
   */
  save(content) {
    if (typeof window.save === 'function') {
      window.save(content);
    }
  },

  /**
   * Called by the native layer via eval_js() after a save attempt.
   * Dispatches a CustomEvent('saveResponse') and shows a toast notification.
   * @param {boolean} success - Whether the save succeeded
   * @param {string} message - Error message (empty string on success)
   */
  onSaveResponse(success, message) {
    window.dispatchEvent(
      new CustomEvent('saveResponse', { detail: { success, message } }),
    );
  },

  // Issue #41: ファイル操作 GUI — 新規作成・開く・別名で保存

  /**
   * Requests the native layer to open a file via NSOpenPanel.
   * Calls the native-bound `window.openFile()` registered via webview_bind.
   */
  openFile() {
    if (typeof window.openFile === 'function') {
      window.openFile();
    }
  },

  /**
   * Requests the native layer to save content to a new path via NSSavePanel.
   * Calls the native-bound `window.saveAs(content)` registered via webview_bind.
   * @param {string} content - The Markdown text to save
   */
  saveAs(content) {
    if (typeof window.saveAs === 'function') {
      window.saveAs(content);
    }
  },

  /**
   * Requests the native layer to reset the document (new document).
   * Calls the native-bound `window.newDocument()` registered via webview_bind.
   */
  newDocument() {
    if (typeof window.newDocument === 'function') {
      window.newDocument();
    }
  },

  /**
   * Called by the native layer via eval_js() after an openFile attempt.
   * Dispatches a CustomEvent('openFileResponse').
   * @param {boolean} success - Whether the file was opened (false = cancelled or error)
   * @param {string} path - The opened file path; empty string on cancel, error message on error
   *
   * NOTE: Runtime uses the inline implementation in main.mbt web_html().
   * This file is kept in sync for JS unit testing.
   */
  onOpenFileResponse(success, path) {
    window.dispatchEvent(
      new CustomEvent('openFileResponse', { detail: { success, path } }),
    );
  },

  /**
   * Called by the native layer via eval_js() after a saveAs attempt.
   * Dispatches a CustomEvent('saveAsResponse').
   * @param {boolean} success - Whether the save succeeded (false = cancelled or error)
   * @param {string} path - The saved file path on success; empty string on cancel; error message on error
   *
   * NOTE: Runtime uses the inline implementation in main.mbt web_html().
   * This file is kept in sync for JS unit testing.
   */
  onSaveAsResponse(success, path) {
    window.dispatchEvent(
      new CustomEvent('saveAsResponse', { detail: { success, path } }),
    );
  },

  /**
   * Called by the native layer via eval_js() after a newDocument operation.
   * Dispatches a CustomEvent('initialContent') with empty string to clear the editor,
   * and resets the document title.
   *
   * NOTE: Runtime uses the inline implementation in main.mbt web_html().
   * This file is kept in sync for JS unit testing.
   */
  onNewDocumentResponse() {
    window.dispatchEvent(new CustomEvent('initialContent', { detail: '' }));
    if (typeof document !== 'undefined') {
      document.title = 'MoonScribe';
    }
  },
};

// Issue #30 + #32: DOMContentLoaded 後にペンディング中の初期コンテンツを処理する
// #32: window.__bridge__ 未定義前に eval_js が呼ばれた場合（window.__pendingInitContent__）
// #30: readyState 'loading' 中に setInitialContent が呼ばれた場合（_pendingContent）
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
