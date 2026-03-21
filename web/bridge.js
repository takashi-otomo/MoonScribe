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
};
