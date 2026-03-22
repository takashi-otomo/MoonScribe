/**
 * web/bridge.js — Native ↔ JS Bridge
 * Provides the window.__bridge__ namespace called by the native MoonBit layer via eval_js().
 */

window.__bridge__ = {
  /**
   * Sets the initial content in the editor.
   * Called by the native MoonBit layer via eval_js() on startup.
   * Dispatches a CustomEvent('initialContent') so that the editor can
   * receive it without directly depending on this bridge module.
   * @param {string} text - The Markdown file content to display
   */
  setInitialContent(text) {
    window.dispatchEvent(new CustomEvent('initialContent', { detail: text }));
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
