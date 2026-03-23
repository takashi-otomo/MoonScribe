/**
 * web/editor.js — テキストエディタ初期化
 * textarea の入力イベントと initialContent イベントを処理する。
 * bridge.js との結合を避けるため、CustomEvent 経由で受信する。
 */

/**
 * @param {function} fn - デバウンス対象の関数
 * @param {number} delay - 待機時間（ms）
 */
function debounce(fn, delay) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

/**
 * エディタを初期化する。
 * @param {HTMLTextAreaElement} editorEl - textarea 要素
 * @param {function(string): void} onContentChange - テキスト変更時のコールバック
 */
export function initEditor(editorEl, onContentChange) {
  const debouncedChange = debounce(onContentChange, 150);

  // Native から送られる初期コンテンツを受信（即時反映）
  // Phase 3: detail は string または { content, filePath } オブジェクトの場合がある
  window.addEventListener('initialContent', (e) => {
    const text = typeof e.detail === 'object' && e.detail !== null
      ? e.detail.content
      : e.detail;
    editorEl.value = text;
    onContentChange(text);
  });

  // ユーザー入力はデバウンスしてプレビュー更新の頻度を下げる
  editorEl.addEventListener('input', () => {
    debouncedChange(editorEl.value);
  });

  // Cmd+S でエディタ内容を Native に保存 (Issue #7)
  document.addEventListener('keydown', (e) => {
    if (e.metaKey && e.key === 's') {
      e.preventDefault();
      if (window.__bridge__ && typeof window.__bridge__.save === 'function') {
        window.__bridge__.save(editorEl.value);
      }
    }
  });
}
