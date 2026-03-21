/**
 * web/sanitize.js — HTML サニタイズ（純粋関数）
 * すべての innerHTML 挿入前に通すこと。
 * @param {string} html - サニタイズ対象の HTML 文字列
 * @returns {string} サニタイズ済みの HTML 文字列
 */
export function sanitizeHtml(html) {
  if (!html) return '';

  // <script> タグを除去
  let result = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');

  // イベントハンドラ属性（on*）を除去
  result = result.replace(/\s+on\w+="[^"]*"/gi, '');
  result = result.replace(/\s+on\w+='[^']*'/gi, '');
  result = result.replace(/\s+on\w+=[^\s>]*/gi, '');

  // javascript: スキームを除去
  result = result.replace(/href="javascript:[^"]*"/gi, 'href="#"');
  result = result.replace(/href='javascript:[^']*'/gi, "href='#'");
  result = result.replace(/src="javascript:[^"]*"/gi, 'src=""');

  return result;
}
