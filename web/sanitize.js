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

  // <style> タグを除去（CSS injection 防止）
  result = result.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');

  // イベントハンドラ属性（on*）を除去（値あり・値なし両方）
  result = result.replace(/\s+on\w+="[^"]*"/gi, '');
  result = result.replace(/\s+on\w+='[^']*'/gi, '');
  result = result.replace(/\s+on\w+=[^\s>]*/gi, '');
  result = result.replace(/\s+on\w+(?=[\s>])/gi, '');

  // 危険な URI スキームを除去（javascript:, data:, vbscript:）
  result = result.replace(/href="(?:javascript|data|vbscript):[^"]*"/gi, 'href="#"');
  result = result.replace(/href='(?:javascript|data|vbscript):[^']*'/gi, "href='#'");
  result = result.replace(/src="(?:javascript|data|vbscript):[^"]*"/gi, 'src=""');
  result = result.replace(/src='(?:javascript|data|vbscript):[^']*'/gi, "src=''");

  return result;
}
