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
