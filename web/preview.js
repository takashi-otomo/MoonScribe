/**
 * web/preview.js — Markdown → HTML 変換 + プレビュー更新
 *
 * NOTE: この JS 側 Markdown 変換は暫定実装です。
 * 将来的に src/lib/parser.mbt (MoonBit ネイティブパーサー) との一元化を
 * 検討してください（Bridge 経由での変換要求に移行）。
 */
import { sanitizeHtml, escapeHtml } from './sanitize.js';

/**
 * Markdown テキストを HTML 文字列に変換する（純粋関数）。
 * @param {string} text - Markdown テキスト
 * @returns {string} サニタイズ済みの HTML 文字列
 */
export function renderMarkdown(text) {
  if (!text) return '';

  let html = text
    // 見出し（h3 → h2 → h1 の順に処理して誤マッチを防ぐ）
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    // 太字・斜体
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    // コードブロック（コード内容を escapeHtml でエスケープしてから挿入）
    .replace(/```[\s\S]*?```/g, (m) => {
      const code = m.slice(3, -3).replace(/^\n/, '');
      return `<pre><code>${escapeHtml(code)}</code></pre>`;
    })
    // インラインコード（コード内容を escapeHtml でエスケープしてから挿入）
    .replace(/`(.+?)`/g, (_, code) => `<code>${escapeHtml(code)}</code>`)
    // 段落（空行区切り）
    .replace(/\n{2,}/g, '</p><p>')
    .replace(/\n/g, '<br>');

  html = `<p>${html}</p>`;

  // 見出しを <p> で囲まないよう修正
  html = html.replace(/<p>(<h[1-6]>.*?<\/h[1-6]>)<\/p>/g, '$1');
  html = html.replace(/<p>(<pre>[\s\S]*?<\/pre>)<\/p>/g, '$1');

  return sanitizeHtml(html);
}

/**
 * プレビュー要素に HTML をレンダリングする。
 * @param {HTMLElement} previewEl - プレビューの DOM 要素
 * @param {string} text - Markdown テキスト
 */
export function updatePreview(previewEl, text) {
  previewEl.innerHTML = renderMarkdown(text);
}
