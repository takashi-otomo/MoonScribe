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

/**
 * 危険な HTML タグ・属性・URI スキームを除去する（純粋関数）。
 * すべての innerHTML 挿入前に通すこと。
 * @param {string} html - サニタイズ対象の HTML 文字列
 * @returns {string} サニタイズ済みの HTML 文字列
 */
export function sanitizeHtml(html) {
  if (!html) return '';

  // <script> タグを除去
  let result = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');

  // <style> タグを除去（CSS injection 防止）
  result = result.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');

  // イベントハンドラ属性（on*）を除去（値あり・値なし両方、空白なし属性にも対応）
  // \s*\b: ワード境界を使いタグ名内の "on" への誤マッチを防ぐ
  result = result.replace(/\s*\bon\w+="[^"]*"/gi, '');
  result = result.replace(/\s*\bon\w+='[^']*'/gi, '');
  result = result.replace(/\s*\bon\w+=[^\s>]*/gi, '');
  result = result.replace(/\s*\bon\w+(?=[\s>])/gi, '');

  // 危険な URI スキームを除去（javascript:, data:, vbscript:）
  result = result.replace(/href="(?:javascript|data|vbscript):[^"]*"/gi, 'href="#"');
  result = result.replace(/href='(?:javascript|data|vbscript):[^']*'/gi, 'href="#"');
  result = result.replace(/src="(?:javascript|data|vbscript):[^"]*"/gi, 'src=""');
  result = result.replace(/src='(?:javascript|data|vbscript):[^']*'/gi, 'src=""');

  return result;
}
