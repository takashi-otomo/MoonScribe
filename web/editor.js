/**
 * web/editor.js — テキストエディタ初期化
 * textarea の入力イベントと initialContent イベントを処理する。
 * bridge.js との結合を避けるため、CustomEvent 経由で受信する。
 */

/**
 * エディタを初期化する。
 * @param {HTMLTextAreaElement} editorEl - textarea 要素
 * @param {function(string): void} onContentChange - テキスト変更時のコールバック
 */
export function initEditor(editorEl, onContentChange) {
  // Native から送られる初期コンテンツを受信
  window.addEventListener('initialContent', (e) => {
    editorEl.value = e.detail;
    onContentChange(e.detail);
  });

  // ユーザー入力のたびにコールバックを呼ぶ
  editorEl.addEventListener('input', () => {
    onContentChange(editorEl.value);
  });
}
