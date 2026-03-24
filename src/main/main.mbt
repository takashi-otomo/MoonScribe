///|
/// Entry point for MoonScribe (src/main/main.mbt)
/// Issue #4: CLI 起動・ファイル読み込み・WebView 起動
/// Issue #7: JS→Native 保存 Bridge (Cmd+S)
///
/// Responsibilities:
///   1. Parse CLI args via @env.args()
///   2. Load file content via @ffi.read_file_sync() (sync C FFI)
///   3. Launch WebView via @ffi.*
///   4. Send initial content to JS via eval_js()
///   5. Register save callback via @ffi.bind()

/// グローバルなファイルパス（webview_bind コールバックから参照するため）
/// bind は FuncRef 経由でクロージャをキャプチャできるが、async fn main の
/// ローカル変数を使うと生存期間の問題が生じるため Ref で保持する（Issue #7 P0-1 設計）
let g_file_path : Ref[String?] = { val: None }

///| Derive the web/ directory path from the executable path (Issue #78).
///  exe contains "/_build/" → take the prefix as the project root.
///  Returns None if the pattern is not found (relative path or unknown layout).
///
///  Example:
///    /Users/alice/MoonScribe/_build/native/debug/build/src/main/main.exe
///    → Some("/Users/alice/MoonScribe/web")
pub fn get_web_dir_from_exe(exe : String) -> String? {
  let parts = exe.split("/_build/").map(fn(sv) { sv.to_string() }).collect()
  if parts.length() >= 2 && parts[0] != "" {
    Some(parts[0] + "/web")
  } else {
    None
  }
}

///| Extract file path from CLI args.
///  args[0] is the program name (skipped); args[1] is the file path.
///  Returns None if no file path is provided or if the path is empty.
pub fn extract_file_path(args : Array[String]) -> String? {
  if args.length() > 1 && args[1] != "" {
    Some(args[1])
  } else {
    None
  }
}

///| Load initial content from the given file path.
///  Returns empty string if path is None or if file cannot be read.
///  Does not crash on missing/unreadable files (DoD requirement).
///
///  NOTE: Uses @ffi.read_file_sync (synchronous C FFI) instead of @lib.read_file (async).
///  @lib.read_file uses moonbitlang/async thread pool + kqueue, which hangs when the app
///  is launched as a .app bundle via `open` on macOS (kqueue completion notification
///  never fires before WebView starts). See Issue #49.
pub fn load_initial_content(path : String?) -> String {
  match path {
    None => ""
    Some(p) =>
      match @ffi.read_file_sync(p) {
        Some(content) => content
        None => {
          println("警告: ファイルを読み込めませんでした: \{p}")
          ""
        }
      }
  }
}


///| JS シングルクォート文字列内で安全に使えるよう文字をエスケープする。
///  eval_js() で onSaveResponse に渡すエラーメッセージに使用する。
pub fn escape_js_str(s : String) -> String {
  // バックスラッシュを先にエスケープし、次にシングルクォートをエスケープする
  s.replace(old="\\", new="\\\\")
  .replace(old="'", new="\\'")
  .replace(old="\n", new="\\n")
  .replace(old="\r", new="\\r")
}

///| save コールバックの成功レスポンスを WebView に送信する。
fn respond_save_ok(w : @ffi.WebView, seq : Bytes) -> Unit {
  @ffi.return_response(w, seq, 0, "{}")
  @ffi.eval_js(w, "window.__bridge__.onSaveResponse(true,'')")
}

///| コールバックのエラーレスポンスを WebView に送信する共通ヘルパー。
///  callback_name は "onSaveResponse" または "onSaveAsResponse" など Bridge 関数名を指定する。
fn respond_error(
  w : @ffi.WebView,
  seq : Bytes,
  msg : String,
  callback_name : String
) -> Unit {
  @ffi.return_response(w, seq, 1, "\"error\"")
  @ffi.eval_js(
    w,
    "window.__bridge__.\{callback_name}(false,'\{escape_js_str(msg)}')",
  )
}

///| webview_bind コールバックの req (Bytes) から最初の文字列引数を取り出す。
///  req の形式: ["string value"] (JSON 配列)
///  JSON parse に失敗した場合は None を返す。
///  save / openFile / saveAs コールバックすべてで共通利用する。
pub fn parse_string_arg(req : Bytes) -> String? {
  let req_str = try {
    @utf8.decode(req)
  } catch {
    _ => return None
  }
  let json = try {
    @json.parse(req_str)
  } catch {
    _ => return None
  }
  match json {
    Array([String(s)]) => Some(s)
    _ => None
  }
}

///| Returns the embedded HTML for the WebView (2-pane editor + Markdown preview).
///
///  Note: `web/index.html` + `web/app.js` + `web/styles.css` exist for:
///    - JS unit testing (web/tests/)
///    - Future resource-loading support
///  At runtime, this inline HTML is used for zero-dependency portability.
///  The two implementations must be kept functionally consistent.
///
///  Sync checklist (update both when changing either):
///    - sanitizeHtml()           ↔  web/sanitize.js
///    - renderMarkdown()         ↔  web/preview.js
///    - initEditor()             ↔  web/editor.js
///    - CSS                      ↔  web/styles.css
///    - DOMContentLoaded handler ↔  web/bridge.js (Issue #30 + #32: _pendingContent / __pendingInitContent__)
///    - window.__native__.setInitialContentOrQueue ↔  web/bridge.js (Issue #32 review: eval_js ヘルパー)
pub fn web_html() -> String {
  [
    "<!DOCTYPE html>",
    "<html lang=\"ja\">",
    "<head>",
    "<meta charset=\"UTF-8\">",
    "<title>MoonScribe</title>",
    "<style>",
    "* { box-sizing: border-box; margin: 0; padding: 0; }",
    "html, body { height: 100%; overflow: hidden; }",
    "body { display: flex; font-family: 'Courier New', monospace; background: #1e1e1e; color: #d4d4d4; }",
    "#editor { flex: 1; padding: 1rem; background: #1e1e1e; color: #d4d4d4; border: none; border-right: 1px solid #333; outline: none; resize: none; font-size: 14px; line-height: 1.6; overflow-y: auto; }",
    "#preview { flex: 1; padding: 1rem; overflow-y: auto; background: #1e1e1e; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.8; font-size: 15px; }",
    "#preview h1, #preview h2, #preview h3 { margin-top: 1.5rem; margin-bottom: 0.5rem; color: #e0e0e0; }",
    "#preview p { margin-bottom: 1rem; }",
    "#preview code { background: #2d2d2d; padding: 0.1em 0.3em; border-radius: 3px; font-family: 'Courier New', monospace; font-size: 0.9em; }",
    "#preview pre { background: #2d2d2d; padding: 1rem; border-radius: 4px; overflow-x: auto; margin-bottom: 1rem; white-space: pre-wrap; word-wrap: break-word; }",
    "#preview pre code { background: none; padding: 0; }",
    "#preview ul, #preview ol { margin-left: 1.5rem; margin-bottom: 1rem; }",
    "#preview blockquote { border-left: 3px solid #555; padding-left: 1rem; color: #999; margin-bottom: 1rem; }",
    "#preview a { color: #6ab0f5; }",
    "#toast-container { position: fixed; bottom: 20px; right: 20px; z-index: 9999; pointer-events: none; }",
    ".toast { background: #4caf50; color: #fff; padding: 10px 16px; border-radius: 4px; margin-bottom: 8px; box-shadow: 0 2px 8px rgba(0,0,0,.4); font-family: -apple-system, sans-serif; font-size: 13px; opacity: 0; animation: toast-in .2s ease forwards; pointer-events: auto; }",
    ".toast.toast-error { background: #e53935; }",
    "@keyframes toast-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }",
    ".mermaid-error { color: #f48771; background: #2d2d2d; padding: 0.5rem; border-radius: 4px; font-size: 0.85em; margin-bottom: 1rem; }",
    "</style>",
    "</head>",
    "<body>",
    "<textarea id=\"editor\" aria-label=\"Markdown エディタ\" placeholder=\"Markdown を入力...\"></textarea>",
    "<div id=\"preview\" role=\"complementary\" aria-label=\"プレビュー\"></div>",
    "<div id=\"toast-container\"></div>",
    "<script>",
    "(function() {",
    "  // Issue #30: Race Condition 対策用ペンディング変数（IIFE スコープ内、グローバル汚染防止）",
    "  var _pendingContent = null;",
    "  // sanitize.js と同期: HTML 特殊文字をエンティティにエスケープ（コードブロック・インラインコード用）",
    "  function escapeHtml(text) {",
    "    return String(text)",
    "      .replace(/&/g, '&amp;')",
    "      .replace(/</g, '&lt;')",
    "      .replace(/>/g, '&gt;')",
    "      .replace(/\"/g, '&quot;')",
    "      .replace(/'/g, '&#x27;');",
    "  }",
    "  // sanitize.js と同期: DOMParser 可用性チェック付きサニタイズ（Issue #30: WebView で DOMParser 不可時のフォールバック）",
    "  function sanitizeHtml(html) {",
    "    if (!html) return '';",
    "    if (typeof DOMParser !== 'undefined') {",
    "      var ALLOWED = {h1:1,h2:1,h3:1,h4:1,h5:1,h6:1,p:1,strong:1,em:1,code:1,pre:1,a:1,br:1,ul:1,ol:1,li:1,blockquote:1,img:1,input:1,table:1,thead:1,tbody:1,tr:1,th:1,td:1,del:1,sup:1,hr:1,section:1,div:1}; // div: Mermaid プレースホルダー (Issue #59)",
    "      var SAFE = {'http:':1,'https:':1,'mailto:':1};",
    "      var parser = new DOMParser();",
    "      var doc = parser.parseFromString(html, 'text/html');",
    "      var nodes = Array.prototype.slice.call(doc.body.querySelectorAll('*')).reverse();",
    "      nodes.forEach(function(el) {",
    "        var tag = el.tagName.toLowerCase();",
    "        if (tag === 'script' || tag === 'style') { el.remove(); return; }",
    "        if (!ALLOWED[tag]) {",
    "          var frag = doc.createDocumentFragment();",
    "          while (el.firstChild) frag.appendChild(el.firstChild);",
    "          el.parentNode && el.parentNode.replaceChild(frag, el);",
    "          return;",
    "        }",
    "        var attrs = Array.prototype.slice.call(el.attributes);",
    "        attrs.forEach(function(attr) {",
    "          var name = attr.name.toLowerCase();",
    "          if (name.indexOf('on') === 0) { el.removeAttribute(attr.name); return; }",
    "          if (name === 'href' || name === 'src') {",
    "            try {",
    "              var url = new URL(el.getAttribute(attr.name), 'https://localhost/');",
    "              if (!SAFE[url.protocol]) el.setAttribute(attr.name, '#');",
    "            } catch(e) { el.setAttribute(attr.name, '#'); }",
    "          }",
    "        });",
    "      });",
    "      return doc.body.innerHTML;",
    "    }",
    "    // フォールバック: 正規表現ベース（sanitize.js の _sanitizeWithRegex と同期）",
    "    var result = html.replace(/<script\\b[^<]*(?:(?!<\\/script>)<[^<]*)*<\\/script>/gi, '');",
    "    result = result.replace(/<style\\b[^<]*(?:(?!<\\/style>)<[^<]*)*<\\/style>/gi, '');",
    "    result = result.replace(/\\s*\\bon\\w+\\s*=\\s*\"[^\"]*\"/gi, '');",
    "    result = result.replace(/\\s*\\bon\\w+\\s*=\\s*'[^']*'/gi, '');",
    "    result = result.replace(/\\s*\\bon\\w+\\s*=\\s*[^\\s>]*/gi, '');",
    "    result = result.replace(/\\s*\\bon\\w+(?=[\\s>])/gi, '');",
    "    result = result.replace(/href=\"(?:javascript|data|vbscript):[^\"]*\"/gi, 'href=\"#\"');",
    "    result = result.replace(/href='(?:javascript|data|vbscript):[^']*'/gi, \"href='#'\");",
    "    result = result.replace(/src=\"(?:javascript|data|vbscript):[^\"]*\"/gi, 'src=\"\"');",
    "    result = result.replace(/src='(?:javascript|data|vbscript):[^']*'/gi, \"src=''\");",
    "    return result;",
    "  }",
    "  // preview.js と同期: 絵文字辞書 (Issue #58: GFM 拡張)",
    "  var EMOJI = {smile:'😄',grinning:'😀',laughing:'😆',blush:'😊',heart_eyes:'😍',joy:'😂',sob:'😭',sweat:'😅',thinking:'🤔',wink:'😉',sunglasses:'😎',confused:'😕',cry:'😢',angry:'😠',ghost:'👻',alien:'👽',robot:'🤖',wave:'👋',thumbsup:'👍',thumbsdown:'👎',clap:'👏',pray:'🙏',muscle:'💪',ok_hand:'👌',raised_hands:'🙌',handshake:'🤝',heart:'❤️',tada:'🎉',sparkles:'✨',boom:'💥',fire:'🔥',star:'⭐',zap:'⚡',rainbow:'🌈',sun:'☀️',snowflake:'❄️',check:'✅',white_check_mark:'✅',heavy_check_mark:'✔️',x:'❌',warning:'⚠️',no_entry:'⛔',exclamation:'❗',question:'❓',sos:'🆘',new:'🆕',bulb:'💡',gem:'💎',eyes:'👀',sweat_drops:'💦',link:'🔗',rocket:'🚀',computer:'💻',key:'🔑',lock:'🔒',mag:'🔍',trophy:'🏆',dart:'🎯',memo:'📝',books:'📚',hammer:'🔨',wrench:'🔧',bell:'🔔',chart:'📊',calendar:'📅',pencil2:'✏️',construction:'🚧',globe_with_meridians:'🌐',recycle:'♻️',cat:'🐱',dog:'🐶',penguin:'🐧',pizza:'🍕',coffee:'☕',beer:'🍺',airplane:'✈️',car:'🚗',ship:'🚢',jp:'🇯🇵'};",
    "  // preview.js と同期: Markdown → HTML 変換 (Issue #58: GFM 拡張記法追加)",
    "  function renderMarkdown(text) {",
    "    if (!text) return '';",
    "    // Step 0: 脚注定義を収集・除去",
    "    var footnoteDefs = {};",
    "    var preprocessed = text.replace(/^\\[\\^([^\\]]+)\\]: (.+)$/gm, function(_, id, def) {",
    "      footnoteDefs[id] = def; return '';",
    "    });",
    "    // Step 1: コードブロック・インラインコードをプレースホルダーに退避（他の変換から保護）",
    "    var placeholders = [];",
    "    var html = preprocessed",
    "      .replace(/```(\\S*)\\n?([\\s\\S]*?)```/g, function(_, lang, code) {",
    "        var idx = placeholders.length;",
    "        if (lang === 'mermaid') {",
    "          // Mermaid ブロック: プレースホルダー div (Issue #59)",
    "          placeholders.push('<div class=\"mermaid\" data-code=\"' + escapeHtml(code.trim()) + '\"></div>');",
    "        } else {",
    "          placeholders.push('<pre><code>' + escapeHtml(code.replace(/^\\n/, '')) + '</code></pre>');",
    "        }",
    "        return 'MOONSCRIBE_PH_BLOCK_' + idx + '_END';",
    "      })",
    "      .replace(/`([^`]+)`/g, function(_, code) {",
    "        var idx = placeholders.length;",
    "        placeholders.push('<code>' + escapeHtml(code) + '</code>');",
    "        return 'MOONSCRIBE_PH_INLINE_' + idx + '_END';",
    "      });",
    "    // Step 2: Markdown 変換（preview.js と同期）",
    "    function isSafeUrl(url) {",
    "      try {",
    "        var proto = new URL(url, 'https://localhost/').protocol;",
    "        return proto === 'http:' || proto === 'https:' || proto === 'mailto:';",
    "      } catch(e) { return false; }",
    "    }",
    "    // 画像（リンクより先に処理）",
    "    html = html.replace(/!\\[([^\\]]*)\\]\\(([^)]+)\\)/g, function(_, alt, src) {",
    "      var s = isSafeUrl(src) ? src : '#';",
    "      return '<img src=\"' + escapeHtml(s) + '\" alt=\"' + escapeHtml(alt) + '\">';",
    "    });",
    "    // リンク",
    "    html = html.replace(/\\[([^\\]]+)\\]\\(([^)]+)\\)/g, function(_, t, href) {",
    "      var h = isSafeUrl(href) ? href : '#';",
    "      return '<a href=\"' + escapeHtml(h) + '\">' + t + '</a>';",
    "    });",
    "    // 自動リンク（[text](url) 変換後に処理）",
    "    html = html.replace(/(?<![\"\\(=])(\\bhttps?:\\/\\/[^\\s<>\"'\\)]*)/g, '<a href=\"$1\">$1</a>');",
    "    // 見出し（h6→h1 の順で誤マッチ防止）",
    "    html = html",
    "      .replace(/^###### (.+)$/gm, '<h6>$1</h6>')",
    "      .replace(/^##### (.+)$/gm, '<h5>$1</h5>')",
    "      .replace(/^#### (.+)$/gm, '<h4>$1</h4>')",
    "      .replace(/^### (.+)$/gm, '<h3>$1</h3>')",
    "      .replace(/^## (.+)$/gm, '<h2>$1</h2>')",
    "      .replace(/^# (.+)$/gm, '<h1>$1</h1>');",
    "    // 引用（連続する > 行を1つの blockquote に）",
    "    html = html.replace(/^(?:> (?:.*\\n?))+/gm, function(match) {",
    "      var content = match.replace(/^> /gm, '').replace(/\\n/g, ' ');",
    "      return '<blockquote>' + content.trim() + '</blockquote>';",
    "    });",
    "    // 表（段落変換前に処理）",
    "    html = html.replace(/(\\|.+\\|[ \\t]*\\n\\|[ \\t]*[-:| \\t]+\\|[ \\t]*(?:\\n\\|.+\\|[ \\t]*)*)/g, function(match) {",
    "      var lines = match.trim().split('\\n');",
    "      if (lines.length < 3) return match;",
    "      var headers = lines[0].split('|').slice(1, -1).map(function(h) { return h.trim(); });",
    "      var bodyLines = lines.slice(2);",
    "      var theadRow = headers.map(function(h) { return '<th>' + h + '</th>'; }).join('');",
    "      var tbodyRows = bodyLines.map(function(line) {",
    "        var cells = line.split('|').slice(1, -1).map(function(c) { return c.trim(); });",
    "        return '<tr>' + cells.map(function(c) { return '<td>' + c + '</td>'; }).join('') + '</tr>';",
    "      }).join('');",
    "      return '<table><thead><tr>' + theadRow + '</tr></thead><tbody>' + tbodyRows + '</tbody></table>';",
    "    });",
    "    // タスクリスト（箇条書きより先に処理、gim: 大文字X対応）",
    "    html = html",
    "      .replace(/^[-*] \\[x\\] (.+)$/gim, '<li><input type=\"checkbox\" disabled checked> $1</li>')",
    "      .replace(/^[-*] \\[ \\] (.+)$/gm, '<li><input type=\"checkbox\" disabled> $1</li>');",
    "    // 箇条書き（タスクリスト変換後の残り）",
    "    html = html.replace(/^[-*] (.+)$/gm, '<li>$1</li>');",
    "    // 連続する <li> を <ul> で囲む",
    "    html = html.replace(/(<li>[\\s\\S]*?<\\/li>)(\\n<li>[\\s\\S]*?<\\/li>)*/g, function(match) {",
    "      return '<ul>' + match.replace(/\\n/g, '') + '</ul>';",
    "    });",
    "    // 脚注参照",
    "    var fnOrder = [];",
    "    html = html.replace(/\\[\\^([^\\]]+)\\]/g, function(_, id) {",
    "      if (fnOrder.indexOf(id) === -1) fnOrder.push(id);",
    "      var idx = fnOrder.indexOf(id) + 1;",
    "      return '<sup id=\"fnref-' + id + '\"><a href=\"#fn-' + id + '\">' + idx + '</a></sup>';",
    "    });",
    "    // 打ち消し線",
    "    html = html.replace(/~~(.+?)~~/g, '<del>$1</del>');",
    "    // 太字・斜体",
    "    html = html",
    "      .replace(/\\*\\*(.+?)\\*\\*/g, '<strong>$1</strong>')",
    "      .replace(/\\*(.+?)\\*/g, '<em>$1</em>');",
    "    // 絵文字ショートコード",
    "    html = html.replace(/:([a-z_0-9]+):/g, function(match, code) { return EMOJI[code] || match; });",
    "    // 段落",
    "    html = html",
    "      .replace(/\\n{2,}/g, '</p><p>')",
    "      .replace(/\\n/g, '<br>');",
    "    html = '<p>' + html + '</p>';",
    "    html = html.replace(/<p>(<h[1-6]>[\\s\\S]*?<\\/h[1-6]>)<\\/p>/g, '$1');",
    "    html = html.replace(/<p>(<blockquote>[\\s\\S]*?<\\/blockquote>)<\\/p>/g, '$1');",
    "    html = html.replace(/<p>(<ul>[\\s\\S]*?<\\/ul>)<\\/p>/g, '$1');",
    "    html = html.replace(/<p>(<table>[\\s\\S]*?<\\/table>)<\\/p>/g, '$1');",
    "    // Step 3: プレースホルダーを復元",
    "    html = html.replace(/MOONSCRIBE_PH_BLOCK_(\\d+)_END/g, function(_, i) { return placeholders[parseInt(i)]; });",
    "    html = html.replace(/MOONSCRIBE_PH_INLINE_(\\d+)_END/g, function(_, i) { return placeholders[parseInt(i)]; });",
    "    html = html.replace(/<p>(<pre>[\\s\\S]*?<\\/pre>)<\\/p>/g, '$1');",
    "    html = html.replace(/<p>(<div class=\"mermaid\"[^>]*><\\/div>)<\\/p>/g, '$1');",
    "    // 脚注セクション追加",
    "    if (fnOrder.length > 0) {",
    "      var fnItems = fnOrder.map(function(id) {",
    "        var def = footnoteDefs[id] || '';",
    "        return '<li id=\"fn-' + id + '\">' + def + ' <a href=\"#fnref-' + id + '\">↩</a></li>';",
    "      }).join('');",
    "      html += '<section class=\"footnotes\"><ol>' + fnItems + '</ol></section>';",
    "    }",
    "    // Issue #30: sanitizeHtml 例外フォールバック",
    "    try { return sanitizeHtml(html); } catch(e) { return escapeHtml(html); }",
    "  }",
    "  // Issue #78: Mermaid ダイアグラムレンダリング（app.js の _renderMermaidDiagrams と同期）",
    "  // init_js で注入された mermaid.min.js が AtDocumentStart で実行されるため、",
    "  // DOMContentLoaded 時点で globalThis.mermaid が利用可能になる。",
    "  var _mermaidIdCounter = 0;",
    "  async function _renderMermaidDiagrams() {",
    "    var preview = document.getElementById('preview');",
    "    var els = Array.prototype.slice.call(preview.querySelectorAll('.mermaid[data-code]'));",
    "    if (els.length === 0) return;",
    "    // mermaid が DOMContentLoaded ハンドラで初期化中の場合は最大2秒待機する。",
    "    // WKUserScript の DOMContentLoaded がインライン IIFE より先に登録されるため",
    "    // 通常は即座に利用可能。タイムアウトはフォールバック用。",
    "    if (!globalThis.mermaid) {",
    "      await new Promise(function(resolve) {",
    "        if (globalThis.mermaid) { resolve(); return; }",
    "        window.addEventListener('mermaidReady', resolve, {once: true});",
    "        setTimeout(resolve, 2000);",
    "      });",
    "    }",
    "    // 2秒待っても未ロード → コードブロックにフォールバック",
    "    if (!globalThis.mermaid) {",
    "      els.forEach(function(el) {",
    "        var pre = document.createElement('pre');",
    "        var code_el = document.createElement('code');",
    "        code_el.textContent = el.getAttribute('data-code') || '';",
    "        pre.appendChild(code_el);",
    "        el.parentNode && el.parentNode.replaceChild(pre, el);",
    "      });",
    "      return;",
    "    }",
    "    await Promise.all(els.map(async function(el) {",
    "      var code = el.getAttribute('data-code') || '';",
    "      var id = 'mermaid-diagram-' + (_mermaidIdCounter++);",
    "      try {",
    "        var result = await globalThis.mermaid.render(id, code);",
    "        el.innerHTML = result.svg;",
    "        el.removeAttribute('data-code');",
    "      } catch(err) {",
    "        var msg = (err && err.message) || String(err) || 'Mermaid レンダリングエラー';",
    "        var errPre = document.createElement('pre');",
    "        errPre.className = 'mermaid-error';",
    "        errPre.textContent = msg;",
    "        if (el.parentNode) { el.parentNode.replaceChild(errPre, el); }",
    "        else { el.innerHTML = '<pre class=\"mermaid-error\">' + msg + '</pre>'; }",
    "      }",
    "    }));",
    "  }",
    "  // editor.js debounce と同期（ES5 互換: this/arguments を保持）",
    "  function debounce(fn, delay) {",
    "    var timer;",
    "    return function() {",
    "      var context = this;",
    "      var args = arguments;",
    "      clearTimeout(timer);",
    "      timer = setTimeout(function() { fn.apply(context, args); }, delay);",
    "    };",
    "  }",
    "  // Issue #32: eval_js から呼ばれる Native→JS キューヘルパー",
    "  // window.__bridge__ が定義済みなら即時 setInitialContent を呼び、未定義なら __pendingInitContent__ に退避する。",
    "  // eval_js は window.__native__.setInitialContentOrQueue(content) のみ呼べばよい。",
    "  window.__native__ = window.__native__ || {};",
    "  window.__native__.setInitialContentOrQueue = function(content) {",
    "    if (window.__bridge__) {",
    "      window.__bridge__.setInitialContent(content);",
    "    } else {",
    "      window.__pendingInitContent__ = content;",
    "    }",
    "  };",
    "  // bridge.js と同期: showToast, setInitialContent, onSaveResponse",
    "  var toastContainer = document.getElementById('toast-container');",
    "  function showToast(msg, type) {",
    "    var t = document.createElement('div');",
    "    t.className = 'toast' + (type === 'error' ? ' toast-error' : '');",
    "    t.textContent = msg;",
    "    toastContainer.appendChild(t);",
    "    setTimeout(function() { if (t.parentNode) t.parentNode.removeChild(t); }, 3000);",
    "  }",
    "  window.__bridge__ = {",
    "    setInitialContent: function(text) {",
    "      // Issue #30: Race Condition 対策 — DOMContentLoaded 前に呼ばれた場合はペンディング",
    "      if (document.readyState === 'loading') {",
    "        _pendingContent = text;",
    "      } else {",
    "        window.dispatchEvent(new CustomEvent('initialContent', { detail: text }));",
    "      }",
    "    },",
    "    save: function(content) {",
    "      // webview_bind('save', ...) により window.save が Native に登録されている",
    "      if (typeof window.save === 'function') { window.save(content); }",
    "    },",
    "    onSaveResponse: function(success, message) {",
    "      window.dispatchEvent(new CustomEvent('saveResponse', { detail: { success: success, message: message } }));",
    "      if (success) {",
    "        showToast('保存しました', 'success');",
    "        document.title = 'MoonScribe \u2014 保存済み';",
    "      } else {",
    "        showToast('保存失敗: ' + message, 'error');",
    "      }",
    "    },",
    "    // Issue #41: ファイル操作 GUI — 新規作成・開く・別名で保存",
    "    openFile: function() {",
    "      // webview_bind('openFile', ...) により window.openFile が Native に登録されている",
    "      if (typeof window.openFile === 'function') { window.openFile(); }",
    "    },",
    "    saveAs: function(content) {",
    "      // webview_bind('saveAs', ...) により window.saveAs が Native に登録されている",
    "      if (typeof window.saveAs === 'function') { window.saveAs(content); }",
    "    },",
    "    newDocument: function() {",
    "      // webview_bind('newDocument', ...) により window.newDocument が Native に登録されている",
    "      if (typeof window.newDocument === 'function') { window.newDocument(); }",
    "    },",
    "    onOpenFileResponse: function(success, path) {",
    "      window.dispatchEvent(new CustomEvent('openFileResponse', { detail: { success: success, path: path } }));",
    "      if (success) {",
    "        showToast('ファイルを開きました', 'success');",
    "        document.title = 'MoonScribe \u2014 ' + path.split('/').pop();",
    "      } else if (path) {",
    "        showToast(path, 'error');",
    "      }",
    "    },",
    "    onSaveAsResponse: function(success, path) {",
    "      window.dispatchEvent(new CustomEvent('saveAsResponse', { detail: { success: success, path: path } }));",
    "      if (success) {",
    "        showToast('保存しました', 'success');",
    "        document.title = 'MoonScribe \u2014 ' + path.split('/').pop();",
    "      } else if (path) {",
    "        showToast('保存失敗: ' + path, 'error');",
    "      }",
    "    },",
    "    onNewDocumentResponse: function() {",
    "      window.dispatchEvent(new CustomEvent('initialContent', { detail: '' }));",
    "      document.title = 'MoonScribe';",
    "      showToast('新規ドキュメント', 'success');",
    "    }",
    "  };",
    "  // Issue #30 + #32: DOM 準備完了後にペンディング中の初期コンテンツを処理する",
    "  // #32: window.__bridge__ 未定義前に eval_js が呼ばれた場合（__pendingInitContent__）",
    "  // #30: readyState 'loading' 中に setInitialContent が呼ばれた場合（_pendingContent）",
    "  document.addEventListener('DOMContentLoaded', function() {",
    "    if (typeof window.__pendingInitContent__ !== 'undefined' && window.__pendingInitContent__ !== null) {",
    "      window.__bridge__.setInitialContent(window.__pendingInitContent__);",
    "      window.__pendingInitContent__ = null;",
    "    }",
    "    if (_pendingContent != null) {",
    "      window.dispatchEvent(new CustomEvent('initialContent', { detail: _pendingContent }));",
    "      _pendingContent = null;",
    "    }",
    "    // Issue #78: Native に mermaid.js の eval_js 注入を要求する",
    "    if (typeof window.requestMermaid === 'function') { window.requestMermaid(); }",
    "  });",
    "  // editor.js と同期: キーボードショートカット (Issue #7: Cmd+S / Issue #41: Cmd+O, Cmd+N, Cmd+Shift+S)",
    "  document.addEventListener('keydown', function(e) {",
    "    var editor = document.getElementById('editor');",
    "    var key = e.key.toLowerCase();",
    "    if (e.metaKey && e.shiftKey && key === 's') {",
    "      // Cmd+Shift+S: 別名で保存 — Cmd+S より先にチェックすること",
    "      e.preventDefault();",
    "      window.__bridge__.saveAs(editor.value);",
    "    } else if (e.metaKey && !e.shiftKey && key === 's') {",
    "      // Cmd+S: 上書き保存",
    "      e.preventDefault();",
    "      window.__bridge__.save(editor.value);",
    "    } else if (e.metaKey && !e.shiftKey && key === 'o') {",
    "      // Cmd+O: ファイルを開く",
    "      e.preventDefault();",
    "      window.__bridge__.openFile();",
    "    } else if (e.metaKey && !e.shiftKey && key === 'n') {",
    "      // Cmd+N: 新規作成",
    "      e.preventDefault();",
    "      window.__bridge__.newDocument();",
    "    }",
    "  });",
    "  // editor.js と同期: detail は string または { content, filePath } オブジェクト (Phase 3)",
    "  window.addEventListener('initialContent', function(e) {",
    "    var text = typeof e.detail === 'object' && e.detail !== null",
    "      ? e.detail.content",
    "      : e.detail;",
    "    var editor = document.getElementById('editor');",
    "    editor.value = text;",
    "    document.getElementById('preview').innerHTML = renderMarkdown(text);",
    "    _renderMermaidDiagrams();",
    "  });",
    "  var debouncedPreview = debounce(function() {",
    "    document.getElementById('preview').innerHTML = renderMarkdown(document.getElementById('editor').value);",
    "    _renderMermaidDiagrams();",
    "  }, 150);",
    "  document.getElementById('editor').addEventListener('input', debouncedPreview);",
    "})();",
    "</script>",
    "</body>",
    "</html>",
  ].join("\n")
}

fn main {
  let args = @env.args()
  let file_path = extract_file_path(args)
  // グローバル Ref にファイルパスを保存（save callback から参照するため）
  g_file_path.val = file_path
  let initial_content = load_initial_content(file_path)
  let w = @ffi.create_webview(false)
  let json_str = initial_content.to_json().stringify()
  // Issue #49 修正: init_js は WKUserScript として AtDocumentStart で実行される。
  // HTML <script> タグ経由ではないため </script> による HTML インジェクションは発生しない。
  // json_str は to_json().stringify() で生成した合法な JSON 文字列であり安全に使用できる。
  // ※旧実装では async @lib.read_file のハングにより init_js が呼ばれなかったが、
  //   read_file_sync（同期C FFI）に切り替えたため問題なし。
  @ffi.init_js(w, "window.__pendingInitContent__ = \{json_str}")
  // Issue #78: native.html を loadFileURL で読み込む。
  // <script defer src="vendor/mermaid.min.js"> により mermaid.js をディスクから直接ロードし、
  // eval_js / init_js の IPC サイズ制限を回避する。
  let exe = if args.length() > 0 { args[0] } else { "" }
  match get_web_dir_from_exe(exe) {
    Some(web_dir) =>
      @ffi.load_file_url(w, web_dir + "/native.html", web_dir)
    None =>
      // web ディレクトリが特定できない場合はインライン HTML にフォールバック
      @ffi.set_html(w, web_html())
  }
  // save コールバック（Cmd+S 上書き保存 Bridge）
  @ffi.bind(w, "save", fn(seq, req) {
    match g_file_path.val {
      // ファイルパスなし → エラー通知
      None =>
        respond_error(w, seq, "ファイルパスが指定されていません。ファイルを開いてから保存してください。", "onSaveResponse")
      Some(path) =>
        match parse_string_arg(req) {
          None => respond_error(w, seq, "内部エラー: リクエスト解析に失敗しました。", "onSaveResponse")
          Some(content) => {
            let ret = @ffi.save_file_sync(path, content)
            if ret == 0 {
              respond_save_ok(w, seq)
            } else {
              let msg = if ret == -1 {
                "ファイルを開けません"
              } else {
                "書き込みエラー"
              }
              respond_error(w, seq, msg, "onSaveResponse")
            }
          }
        }
    }
  })
  // openFile コールバック（Cmd+O: NSOpenPanel → ファイル読み込み）
  @ffi.bind(w, "openFile", fn(seq, _req) {
    match @ffi.show_open_panel() {
      None => {
        // ユーザーがキャンセル
        @ffi.return_response(w, seq, 0, "{}")
        @ffi.eval_js(w, "window.__bridge__.onOpenFileResponse(false,'')")
      }
      Some(path) =>
        match @ffi.read_file_sync(path) {
          None =>
            respond_error(
              w,
              seq,
              "ファイルの読み込みに失敗しました: \{path}",
              "onOpenFileResponse",
            )
          Some(content) => {
            g_file_path.val = Some(path)
            @ffi.return_response(w, seq, 0, "{}")
            let json_content = content.to_json().stringify()
            @ffi.eval_js(w, "window.__bridge__.setInitialContent(\{json_content})")
            @ffi.eval_js(
              w,
              "window.__bridge__.onOpenFileResponse(true,'\{escape_js_str(path)}')",
            )
          }
        }
    }
  })
  // saveAs コールバック（Cmd+Shift+S: NSSavePanel → 別名で保存）
  @ffi.bind(w, "saveAs", fn(seq, req) {
    match parse_string_arg(req) {
      None => respond_error(w, seq, "内部エラー: リクエスト解析に失敗しました。", "onSaveAsResponse")
      Some(content) =>
        match @ffi.show_save_panel() {
          None => {
            // ユーザーがキャンセル
            @ffi.return_response(w, seq, 0, "{}")
            @ffi.eval_js(w, "window.__bridge__.onSaveAsResponse(false,'')")
          }
          Some(path) => {
            let ret = @ffi.save_file_sync(path, content)
            if ret == 0 {
              g_file_path.val = Some(path)
              @ffi.return_response(w, seq, 0, "{}")
              @ffi.eval_js(
                w,
                "window.__bridge__.onSaveAsResponse(true,'\{escape_js_str(path)}')",
              )
            } else {
              let msg = if ret == -1 {
                "ファイルを開けません"
              } else {
                "書き込みエラー"
              }
              respond_error(w, seq, msg, "onSaveAsResponse")
            }
          }
        }
    }
  })
  // newDocument コールバック（Cmd+N: エディタクリア + ファイルパスリセット）
  @ffi.bind(w, "newDocument", fn(seq, _req) {
    g_file_path.val = None
    @ffi.return_response(w, seq, 0, "{}")
    @ffi.eval_js(w, "window.__bridge__.onNewDocumentResponse()")
  })
  @ffi.run(w)
}
