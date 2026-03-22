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

  // --- Step 1: コードブロック・インラインコードをプレースホルダーに退避 ---
  const placeholders = [];

  let html = text
    .replace(/```([\s\S]*?)```/g, (_, code) => {
      const idx = placeholders.length;
      placeholders.push(`<pre><code>${escapeHtml(code.replace(/^\n/, ''))}</code></pre>`);
      return `\x00CODE_BLOCK_${idx}\x00`;
    })
    .replace(/`([^`]+)`/g, (_, code) => {
      const idx = placeholders.length;
      placeholders.push(`<code>${escapeHtml(code)}</code>`);
      return `\x00CODE_INLINE_${idx}\x00`;
    });

  // --- Step 2: 残テキストに Markdown 変換を適用 ---

  // URL のプロトコルを検証するヘルパー（相対URLも許可）
  const isSafeUrl = (url) => {
    try {
      const proto = new URL(url, 'https://localhost/').protocol;
      return ['http:', 'https:', 'mailto:'].includes(proto);
    } catch (_) {
      return false;
    }
  };

  // 画像（リンクより先に処理）
  html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => {
    const safeSrc = isSafeUrl(src) ? src : '#';
    return `<img src="${escapeHtml(safeSrc)}" alt="${escapeHtml(alt)}">`;
  });
  // リンク
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, href) => {
    const safeHref = isSafeUrl(href) ? href : '#';
    return `<a href="${escapeHtml(safeHref)}">${text}</a>`;
  });

  // 見出し（h6 → h5 → h4 → h3 → h2 → h1 の順に処理して誤マッチを防ぐ）
  html = html
    .replace(/^###### (.+)$/gm, '<h6>$1</h6>')
    .replace(/^##### (.+)$/gm, '<h5>$1</h5>')
    .replace(/^#### (.+)$/gm, '<h4>$1</h4>')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>');

  // 引用（連続する > 行を1つの blockquote に）
  // NOTE: ネストされたブロック要素（例: `> - item`）は未対応（暫定実装の制限）。
  // 根本的な解決には AST ベースのパーサーが必要（Native Markdown Bridge への移行で解消予定）。
  html = html.replace(/^(?:> (?:.*\n?))+/gm, (match) => {
    const content = match.replace(/^> /gm, '').replace(/\n/g, ' ');
    return `<blockquote>${content.trim()}</blockquote>`;
  });

  // タスクリスト（箇条書きより先に処理）
  html = html
    .replace(/^[-*] \[x\] (.+)$/gm, '<li><input type="checkbox" disabled checked> $1</li>')
    .replace(/^[-*] \[ \] (.+)$/gm, '<li><input type="checkbox" disabled> $1</li>');

  // 箇条書き（タスクリスト変換後の残りの - / * 行）
  html = html.replace(/^[-*] (.+)$/gm, '<li>$1</li>');

  // 連続する <li> を <ul> で囲む
  html = html.replace(/(<li>[\s\S]*?<\/li>)(\n<li>[\s\S]*?<\/li>)*/g, (match) => {
    return `<ul>${match.replace(/\n/g, '')}</ul>`;
  });

  // 太字・斜体
  html = html
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');

  // 段落（空行区切り）
  html = html
    .replace(/\n{2,}/g, '</p><p>')
    .replace(/\n/g, '<br>');

  html = `<p>${html}</p>`;

  // ブロック要素を <p> で囲まないよう修正
  html = html.replace(/<p>(<h[1-6]>[\s\S]*?<\/h[1-6]>)<\/p>/g, '$1');
  html = html.replace(/<p>(<blockquote>[\s\S]*?<\/blockquote>)<\/p>/g, '$1');
  html = html.replace(/<p>(<ul>[\s\S]*?<\/ul>)<\/p>/g, '$1');

  // --- Step 3: プレースホルダーを復元 ---
  html = html.replace(/\x00CODE_BLOCK_(\d+)\x00/g, (_, i) => placeholders[i]);
  html = html.replace(/\x00CODE_INLINE_(\d+)\x00/g, (_, i) => placeholders[i]);

  // プレースホルダーを包む <p> タグを除去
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
