///|
/// Entry point for MoonScribe (src/main/main.mbt)
/// Issue #4: CLI 起動・ファイル読み込み・WebView 起動
///
/// Responsibilities:
///   1. Parse CLI args via @env.args()
///   2. Load file content via @lib.read_file() (async)
///   3. Launch WebView via @ffi.*
///   4. Send initial content to JS via eval_js()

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
pub async fn load_initial_content(path : String?) -> String {
  match path {
    None => ""
    Some(p) =>
      try {
        @lib.read_file(p)
      } catch {
        err => {
          println("警告: ファイルを読み込めませんでした: \{err}")
          ""
        }
      }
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
///    - sanitizeHtml()  ↔  web/sanitize.js
///    - renderMarkdown() ↔  web/preview.js
///    - initEditor()     ↔  web/editor.js
///    - CSS              ↔  web/styles.css
fn web_html() -> String {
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
    "</style>",
    "</head>",
    "<body>",
    "<textarea id=\"editor\" aria-label=\"Markdown エディタ\" placeholder=\"Markdown を入力...\"></textarea>",
    "<div id=\"preview\" role=\"complementary\" aria-label=\"プレビュー\"></div>",
    "<script>",
    "(function() {",
    "  // sanitize.js と同期: HTML 特殊文字をエンティティにエスケープ（コードブロック・インラインコード用）",
    "  function escapeHtml(text) {",
    "    return String(text)",
    "      .replace(/&/g, '&amp;')",
    "      .replace(/</g, '&lt;')",
    "      .replace(/>/g, '&gt;')",
    "      .replace(/\"/g, '&quot;')",
    "      .replace(/'/g, '&#x27;');",
    "  }",
    "  // sanitize.js と同期: <script>/<style> タグ・イベント属性・危険 URI スキームを除去",
    "  function sanitizeHtml(html) {",
    "    if (!html) return '';",
    "    var result = html.replace(/<script\\b[^<]*(?:(?!<\\/script>)<[^<]*)*<\\/script>/gi, '');",
    "    result = result.replace(/<style\\b[^<]*(?:(?!<\\/style>)<[^<]*)*<\\/style>/gi, '');",
    "    result = result.replace(/\\s*\\bon\\w+=\"[^\"]*\"/gi, '');",
    "    result = result.replace(/\\s*\\bon\\w+='[^']*'/gi, '');",
    "    result = result.replace(/\\s*\\bon\\w+=[^\\s>]*/gi, '');",
    "    result = result.replace(/\\s*\\bon\\w+(?=[\\s>])/gi, '');",
    "    result = result.replace(/href=\"(?:javascript|data|vbscript):[^\"]*\"/gi, 'href=\"#\"');",
    "    result = result.replace(/href='(?:javascript|data|vbscript):[^']*'/gi, 'href=\"#\"');",
    "    result = result.replace(/src=\"(?:javascript|data|vbscript):[^\"]*\"/gi, 'src=\"\"');",
    "    result = result.replace(/src='(?:javascript|data|vbscript):[^']*'/gi, 'src=\"\"');",
    "    return result;",
    "  }",
    "  // preview.js と同期: 暫定 Markdown → HTML 変換（将来: src/lib/parser.mbt と一元化予定）",
    "  function renderMarkdown(text) {",
    "    if (!text) return '';",
    "    var html = text",
    "      .replace(/^### (.+)$/gm, '<h3>$1</h3>')",
    "      .replace(/^## (.+)$/gm, '<h2>$1</h2>')",
    "      .replace(/^# (.+)$/gm, '<h1>$1</h1>')",
    "      .replace(/\\*\\*(.+?)\\*\\*/g, '<strong>$1</strong>')",
    "      .replace(/\\*(.+?)\\*/g, '<em>$1</em>')",
    "      .replace(/```[\\s\\S]*?```/g, function(m) {",
    "        var code = m.slice(3, -3).replace(/^\\n/, '');",
    "        return '<pre><code>' + escapeHtml(code) + '</code></pre>';",
    "      })",
    "      .replace(/`(.+?)`/g, function(_, code) { return '<code>' + escapeHtml(code) + '</code>'; })",
    "      .replace(/\\n{2,}/g, '</p><p>')",
    "      .replace(/\\n/g, '<br>');",
    "    html = '<p>' + html + '</p>';",
    "    html = html.replace(/<p>(<h[1-6]>.*?<\\/h[1-6]>)<\\/p>/g, '$1');",
    "    html = html.replace(/<p>(<pre>[\\s\\S]*?<\\/pre>)<\\/p>/g, '$1');",
    "    return sanitizeHtml(html);",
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
    "  // bridge.js と同期",
    "  window.__bridge__ = {",
    "    setInitialContent: function(text) {",
    "      window.dispatchEvent(new CustomEvent('initialContent', { detail: text }));",
    "    }",
    "  };",
    "  // editor.js と同期",
    "  window.addEventListener('initialContent', function(e) {",
    "    var editor = document.getElementById('editor');",
    "    editor.value = e.detail;",
    "    document.getElementById('preview').innerHTML = renderMarkdown(e.detail);",
    "  });",
    "  var debouncedPreview = debounce(function() {",
    "    document.getElementById('preview').innerHTML = renderMarkdown(document.getElementById('editor').value);",
    "  }, 150);",
    "  document.getElementById('editor').addEventListener('input', debouncedPreview);",
    "})();",
    "</script>",
    "</body>",
    "</html>",
  ].join("\n")
}

async fn main {
  let args = @env.args()
  let file_path = extract_file_path(args)
  let initial_content = load_initial_content(file_path)
  let w = @ffi.create_webview(false)
  @ffi.set_html(w, web_html())
  let json_str = initial_content.to_json().stringify()
  @ffi.eval_js(w, "window.__bridge__.setInitialContent(\{json_str})")
  @ffi.run(w)
}
