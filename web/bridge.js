/**
 * web/bridge.js — Native ↔ JS Bridge
 * Provides functions called by the native MoonBit layer via eval_js().
 */

/**
 * Sets the initial content in the editor.
 * Called by the native MoonBit layer via eval_js() on startup.
 * @param {string} content - The Markdown file content to display
 */
export function setInitialContent(content) {
  const editor = document.getElementById('editor');
  if (editor !== null) {
    editor.value = content;
  }
}
