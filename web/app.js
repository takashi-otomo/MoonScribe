import './bridge.js';
import { initEditor, initScrollSync } from './editor.js';
import { updatePreview } from './preview.js';
// highlight.js を ES module として直接 import（グローバル変数依存を排除）
import hljs from './vendor/highlight.min.js';

const editorEl = document.getElementById('editor');
const previewEl = document.getElementById('preview');
const toastContainer = document.getElementById('toast-container');

// Mermaid ダイアグラム ID 用モジュールスコープカウンター（Date.now() より一意性が高い）
let _mermaidIdCounter = 0;

// Mermaid 初期化（IIFE build — vendor/mermaid.min.js で globalThis.mermaid として提供）
// Issue #62 (ダークモード) 対応時に getCurrentMermaidTheme() を動的に更新する
function getCurrentMermaidTheme() {
  return 'dark'; // Phase 4.4 (Issue #62) で動的切り替えに更新する
}

if (globalThis.mermaid) {
  globalThis.mermaid.initialize({
    startOnLoad: false,
    theme: getCurrentMermaidTheme(),
    securityLevel: 'strict', // SVG 内スクリプト埋め込みを防止
  });
}

// highlight.js 初期化（ES module import — グローバル変数非依存）
// Issue #62 (ダークモード) 対応時にテーマ CSS を動的切り替えする
hljs.configure({ ignoreUnescapedHTML: true });

/**
 * mermaid div プレースホルダーを SVG ダイアグラムに置換する（非同期後処理）。
 * renderMarkdown() の同期フェーズ後に呼び出す。
 * @param {HTMLElement} previewEl
 */
async function _renderMermaidDiagrams(previewEl) {
  if (!globalThis.mermaid) return;
  const mermaidEls = previewEl.querySelectorAll('.mermaid[data-code]');
  if (mermaidEls.length === 0) return;

  // 複数ダイアグラムを並列レンダリング（各要素で独立したエラーハンドリング）
  await Promise.all(
    Array.from(mermaidEls).map(async (el) => {
      const code = el.getAttribute('data-code');
      try {
        const { svg } = await globalThis.mermaid.render(`mermaid-diagram-${_mermaidIdCounter++}`, code);
        el.innerHTML = svg;
        el.removeAttribute('data-code');
      } catch (err) {
        const errPre = document.createElement('pre');
        errPre.className = 'mermaid-error';
        errPre.textContent = err.message || 'Mermaid レンダリングエラー';
        el.replaceWith(errPre);
      }
    })
  );
}

initEditor(editorEl, (text) => {
  updatePreview(previewEl, text, { highlighter: hljs });
  _renderMermaidDiagrams(previewEl);
});

// Issue #61: スクロール同期（エディタ ↔ プレビュー双方向）
initScrollSync(editorEl, previewEl);

// 保存フィードバック UI: トースト通知 + タイトルバー更新 (Issue #7)
function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast${type === 'error' ? ' toast-error' : ''}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);
  setTimeout(() => {
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  }, 3000);
}

window.addEventListener('saveResponse', (e) => {
  const { success, message } = e.detail;
  if (success) {
    showToast('保存しました');
    document.title = 'MoonScribe \u2014 保存済み';
  } else {
    showToast(`保存失敗: ${message}`, 'error');
  }
});

window.addEventListener('openFileResponse', (e) => {
  const { success, path } = e.detail;
  if (success && path) {
    showToast('ファイルを開きました');
    document.title = `MoonScribe \u2014 ${path.split('/').pop()}`;
  } else if (!success && path) {
    showToast(path, 'error');
  }
});

window.addEventListener('saveAsResponse', (e) => {
  const { success, path } = e.detail;
  if (success && path) {
    showToast('保存しました');
    document.title = `MoonScribe \u2014 ${path.split('/').pop()}`;
  } else if (!success && path) {
    showToast(`保存失敗: ${path}`, 'error');
  }
});
