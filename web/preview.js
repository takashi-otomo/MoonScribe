/**
 * web/preview.js — Markdown → HTML 変換 + プレビュー更新
 *
 * NOTE: この JS 側 Markdown 変換は暫定実装です。
 * 将来的に src/lib/parser.mbt (MoonBit ネイティブパーサー) との一元化を
 * 検討してください（Bridge 経由での変換要求に移行）。
 */
import { sanitizeHtml, escapeHtml } from './sanitize.js';
import { EMOJI_MAP } from './emoji.js';

/**
 * Markdown テキストを HTML 文字列に変換する（純粋関数）。
 * @param {string} text - Markdown テキスト
 * @param {{ highlighter?: import('highlight.js').HLJSApi | null }} [options] - オプション
 *   highlighter: highlight.js インスタンス。省略または null の場合は escapeHtml フォールバック。
 * @returns {string} サニタイズ済みの HTML 文字列
 */
export function renderMarkdown(text, options = {}) {
  if (!text) return '';

  // --- Step 0: 脚注定義を収集・除去（プレースホルダー退避前）---
  const footnoteDefs = {};
  const preprocessed = text.replace(/^\[\^([^\]]+)\]: (.+)$/gm, (_, id, def) => {
    footnoteDefs[id] = def;
    return '';
  });

  // --- Step 1: コードブロック・インラインコードをプレースホルダーに退避 ---
  const placeholders = [];
  const hljs = options.highlighter || null;

  let html = preprocessed
    .replace(/```(\S*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      const idx = placeholders.length;
      if (lang === 'mermaid') {
        // Mermaid ブロック: プレースホルダー div を生成（sanitize 通過後に mermaid.run() で SVG に置換）
        placeholders.push(`<div class="mermaid" data-code="${escapeHtml(code.trim())}"></div>`);
      } else if (hljs) {
        // highlight.js ハイライト（依存注入）
        const rawCode = code.replace(/^\n/, '');
        // lang が hljs 未対応の場合は highlightAuto() にフォールバック（MoonBit 等）
        const highlighted = (lang && hljs.getLanguage(lang))
          ? hljs.highlight(rawCode, { language: lang, ignoreIllegals: true }).value
          : hljs.highlightAuto(rawCode).value;
        // escapeHtml(lang): lang は \S* にマッチするため " を含む可能性があり属性値をエスケープする
        const cls = lang ? `hljs language-${escapeHtml(lang)}` : 'hljs';
        placeholders.push(`<pre><code class="${cls}">${highlighted}</code></pre>`);
      } else {
        placeholders.push(`<pre><code>${escapeHtml(code.replace(/^\n/, ''))}</code></pre>`);
      }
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
  // 自動リンク（[text](url) 変換後に処理。href/src 属性内の URL は除外）
  html = html.replace(/(?<!["\(=])(\bhttps?:\/\/[^\s<>"'\)]*)/g, '<a href="$1">$1</a>');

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
  html = html.replace(/^(?:> (?:.*\n?))+/gm, (match) => {
    const content = match.replace(/^> /gm, '').replace(/\n/g, ' ');
    return `<blockquote>${content.trim()}</blockquote>`;
  });

  // 表（段落変換前に処理 — 複数行ブロック要素）
  html = html.replace(/(\|.+\|[ \t]*\n\|[ \t]*[-:| \t]+\|[ \t]*(?:\n\|.+\|[ \t]*)*)/g, (match) => {
    const lines = match.trim().split('\n');
    if (lines.length < 3) return match;
    const headers = lines[0].split('|').slice(1, -1).map(h => h.trim());
    const bodyLines = lines.slice(2);
    const theadRow = headers.map(h => `<th>${h}</th>`).join('');
    const tbodyRows = bodyLines.map(line => {
      const cells = line.split('|').slice(1, -1).map(c => c.trim());
      return `<tr>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`;
    }).join('');
    return `<table><thead><tr>${theadRow}</tr></thead><tbody>${tbodyRows}</tbody></table>`;
  });

  // タスクリスト（箇条書きより先に処理。/gim で大文字 X にも対応）
  html = html
    .replace(/^[-*] \[x\] (.+)$/gim, '<li><input type="checkbox" disabled checked> $1</li>')
    .replace(/^[-*] \[ \] (.+)$/gm, '<li><input type="checkbox" disabled> $1</li>');

  // 箇条書き（タスクリスト変換後の残りの - / * 行）
  html = html.replace(/^[-*] (.+)$/gm, '<li>$1</li>');

  // 連続する <li> を <ul> で囲む
  html = html.replace(/(<li>[\s\S]*?<\/li>)(\n<li>[\s\S]*?<\/li>)*/g, (match) => {
    return `<ul>${match.replace(/\n/g, '')}</ul>`;
  });

  // 脚注参照（インライン変換、段落変換前）
  const fnOrder = [];
  html = html.replace(/\[\^([^\]]+)\]/g, (_, id) => {
    if (!fnOrder.includes(id)) fnOrder.push(id);
    const idx = fnOrder.indexOf(id) + 1;
    return `<sup id="fnref-${id}"><a href="#fn-${id}">${idx}</a></sup>`;
  });

  // 打ち消し線
  html = html.replace(/~~(.+?)~~/g, '<del>$1</del>');

  // 太字・斜体
  html = html
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');

  // 絵文字ショートコード（コードブロック退避済みなので安全）
  html = html.replace(/:([a-z_0-9]+):/g, (match, code) => EMOJI_MAP[code] || match);

  // 段落（空行区切り）
  html = html
    .replace(/\n{2,}/g, '</p><p>')
    .replace(/\n/g, '<br>');

  html = `<p>${html}</p>`;

  // ブロック要素を <p> で囲まないよう修正
  html = html.replace(/<p>(<h[1-6]>[\s\S]*?<\/h[1-6]>)<\/p>/g, '$1');
  html = html.replace(/<p>(<blockquote>[\s\S]*?<\/blockquote>)<\/p>/g, '$1');
  html = html.replace(/<p>(<ul>[\s\S]*?<\/ul>)<\/p>/g, '$1');
  html = html.replace(/<p>(<table>[\s\S]*?<\/table>)<\/p>/g, '$1');

  // --- Step 3: プレースホルダーを復元 ---
  html = html.replace(/\x00CODE_BLOCK_(\d+)\x00/g, (_, i) => placeholders[i]);
  html = html.replace(/\x00CODE_INLINE_(\d+)\x00/g, (_, i) => placeholders[i]);

  // プレースホルダーを包む <p> タグを除去
  html = html.replace(/<p>(<pre>[\s\S]*?<\/pre>)<\/p>/g, '$1');
  html = html.replace(/<p>(<div class="mermaid"[^>]*><\/div>)<\/p>/g, '$1');

  // 脚注セクションを末尾に追加（sanitize 前）
  if (fnOrder.length > 0) {
    const items = fnOrder.map(id => {
      const def = footnoteDefs[id] || '';
      return `<li id="fn-${id}">${def} <a href="#fnref-${id}">↩</a></li>`;
    }).join('');
    html += `<section class="footnotes"><ol>${items}</ol></section>`;
  }

  return sanitizeHtml(html);
}

/**
 * プレビュー要素に HTML をレンダリングする。
 * @param {HTMLElement} previewEl - プレビューの DOM 要素
 * @param {string} text - Markdown テキスト
 * @param {{ highlighter?: import('highlight.js').HLJSApi | null }} [options]
 */
export function updatePreview(previewEl, text, options = {}) {
  previewEl.innerHTML = renderMarkdown(text, options);
}
