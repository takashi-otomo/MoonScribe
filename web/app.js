import './bridge.js';
import { initEditor, initScrollSync } from './editor.js';
import { updatePreview } from './preview.js';
// highlight.js を ES module として直接 import（グローバル変数依存を排除）
import hljs from './vendor/highlight.min.js';
// テーマ制御モジュール (Issue #62)
import { initTheme, toggleTheme, getTheme } from './theme.js';

const editorEl = document.getElementById('editor');
const previewEl = document.getElementById('preview');
const toastContainer = document.getElementById('toast-container');

// Mermaid ダイアグラム ID 用モジュールスコープカウンター（Date.now() より一意性が高い）
let _mermaidIdCounter = 0;

// テーマ初期化 — Mermaid 初期化より先に実行する（theme が Mermaid.initialize() を呼ぶため）
initTheme();

// テーマ切り替えボタン (Issue #62)
const themeToggleBtn = document.getElementById('theme-toggle');
if (themeToggleBtn) {
  themeToggleBtn.addEventListener('click', () => {
    const next = toggleTheme(getTheme() || 'dark');
    // Mermaid ダイアグラムを現在のテーマで再レンダリング
    _rerenderMermaidDiagrams(previewEl, next);
  });
}

// highlight.js 初期化（ES module import — グローバル変数非依存）
// テーマは styles.css の [data-theme] セレクタで自動切り替え（JS操作不要）
hljs.configure({ ignoreUnescapedHTML: true });

/**
 * テーマ変更時に既存 Mermaid ダイアグラムを再レンダリングする。
 * mermaid.initialize() はテーマ変更済みなので、data-code を復元して再実行する。
 * @param {HTMLElement} previewEl
 * @param {'dark'|'light'} _theme 現在のテーマ（将来の拡張用）
 */
async function _rerenderMermaidDiagrams(previewEl, _theme) {
  if (!globalThis.mermaid) return;
  // SVG をリセットして data-code を復元（innerHTML から取得不可のため span に保存済みコードを利用）
  const svgEls = previewEl.querySelectorAll('.mermaid svg');
  for (const svg of svgEls) {
    const wrapper = svg.parentElement;
    const code = wrapper.getAttribute('data-original-code');
    if (code) {
      wrapper.setAttribute('data-code', code);
      wrapper.innerHTML = '';
    }
  }
  await _renderMermaidDiagrams(previewEl);
}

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
        el.setAttribute('data-original-code', code); // テーマ再レンダリング用に保存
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
