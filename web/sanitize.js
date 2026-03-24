/**
 * web/sanitize.js — HTML エスケープ・サニタイズ（純粋関数）
 */

/**
 * HTML 特殊文字をエンティティにエスケープする（純粋関数）。
 * コードブロック・インラインコード等、テキストをリテラルとして表示する箇所に使用。
 * @param {string} text - エスケープ対象のテキスト
 * @returns {string} エスケープ済みのテキスト
 */
export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

// 許可タグ・プロトコル（DOM ベースサニタイズ用）
const _ALLOWED_TAGS = new Set([
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'p', 'strong', 'em', 'code', 'pre',
  'a', 'br', 'ul', 'ol', 'li', 'blockquote',
  'img', 'input',
  // GFM 拡張 (Issue #58)
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'del', 'sup', 'hr', 'section',
  // Mermaid プレースホルダー (Issue #59) — data-code 属性は escapeHtml 済み・on* 属性は除去済み
  'div',
  // シンタックスハイライト (Issue #60) — hljs が生成する <span class="hljs-*"> を通過させる
  'span',
]);
const _SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

/**
 * DOM パーサーを使ったサニタイズ（ブラウザ/WebView 環境）。
 * HTML エンティティをブラウザが自動デコードするため、
 * &#106;avascript: のような URI エンコードバイパスも防止できる。
 */
function _sanitizeWithDom(html) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  // ボトムアップ処理（子要素を先に処理してからアンラップ）
  [...doc.body.querySelectorAll('*')].reverse().forEach(el => {
    const tag = el.tagName.toLowerCase();

    // script/style は内容ごと削除
    if (tag === 'script' || tag === 'style') {
      el.remove();
      return;
    }

    // 許可タグ以外はアンラップ（テキスト内容を保持してタグのみ除去）
    // el.replaceWith は WKWebView (macOS, WebKit = Safari 10+) で対応済み。
    // ES5 互換が必要な src/main/main.mbt インライン版では DocumentFragment で等価実装。
    if (!_ALLOWED_TAGS.has(tag)) {
      el.replaceWith(...Array.from(el.childNodes));
      return;
    }

    // on* 属性を除去、href/src のプロトコルをチェック
    [...el.attributes].forEach(attr => {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
        return;
      }
      if (name === 'href' || name === 'src') {
        try {
          // ブラウザが HTML エンティティを自動デコードするため &#106;avascript: も検出可能
          const url = new URL(el.getAttribute(attr.name), 'https://localhost/');
          if (!_SAFE_PROTOCOLS.has(url.protocol)) {
            el.setAttribute(attr.name, '#');
          }
        } catch (_) {
          el.setAttribute(attr.name, '#');
        }
      }
    });
  });

  return doc.body.innerHTML;
}

/**
 * 正規表現ベースのサニタイズ（Node.js テスト環境用フォールバック）。
 * 注意: HTML エンティティエンコードされた URI スキームはカバーしない。
 *       ブラウザ実行時は _sanitizeWithDom が使用される。
 */
function _sanitizeWithRegex(html) {
  let result = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  result = result.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
  // \s*\b: ワード境界、\s*=\s*: = 前後の空白も許容
  result = result.replace(/\s*\bon\w+\s*=\s*"[^"]*"/gi, '');
  result = result.replace(/\s*\bon\w+\s*=\s*'[^']*'/gi, '');
  result = result.replace(/\s*\bon\w+\s*=\s*[^\s>]*/gi, '');
  result = result.replace(/\s*\bon\w+(?=[\s>])/gi, '');
  result = result.replace(/href="(?:javascript|data|vbscript):[^"]*"/gi, 'href="#"');
  result = result.replace(/href='(?:javascript|data|vbscript):[^']*'/gi, 'href="#"');
  result = result.replace(/src="(?:javascript|data|vbscript):[^"]*"/gi, 'src=""');
  result = result.replace(/src='(?:javascript|data|vbscript):[^']*'/gi, 'src=""');
  return result;
}

/**
 * 危険な HTML タグ・属性・URI スキームを除去する（純粋関数）。
 * ブラウザ環境では DOM パーサーを使用し HTML エンティティバイパスも防止。
 * Node.js テスト環境では正規表現ベースのフォールバックを使用。
 * @param {string} html - サニタイズ対象の HTML 文字列
 * @returns {string} サニタイズ済みの HTML 文字列
 */
export function sanitizeHtml(html) {
  if (!html) return '';
  if (typeof DOMParser !== 'undefined') {
    return _sanitizeWithDom(html);
  }
  return _sanitizeWithRegex(html);
}
