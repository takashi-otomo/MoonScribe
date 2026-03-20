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

///| Escape content for embedding in a JavaScript single-quoted string literal.
///  Single-quote context: `\`, `'`, newlines, NUL chars require escaping.
///  Backtick and `$` are NOT special in single-quoted JS strings.
///  NUL bytes are removed to prevent C-layer string truncation via FFI.
fn escape_for_js(s : String) -> String {
  let buf = StringBuilder::new(size_hint=s.length())
  for ch in s {
    match ch {
      '\\' => buf.write_string("\\\\")
      '\'' => buf.write_string("\\'")
      '\n' => buf.write_string("\\n")
      '\r' => buf.write_string("\\r")
      '\t' => buf.write_string("\\t")
      '\u0000' => ()
      _ => buf.write_char(ch)
    }
  }
  buf.to_string()
}

///| Returns the embedded HTML for the WebView (minimal 2-pane editor + preview).
///
///  Note: `web/index.html` + `web/app.js` + `web/styles.css` exist for:
///    - JS unit testing (web/tests/bridge.test.js)
///    - Future resource-loading support (Issue #5+)
///  At runtime, this inline HTML is used for zero-dependency portability.
///  The two implementations must be kept functionally consistent.
fn web_html() -> String {
  [
    "<!DOCTYPE html>",
    "<html lang=\"ja\">",
    "<head>",
    "<meta charset=\"UTF-8\">",
    "<title>MoonScribe</title>",
    "<style>",
    "* { box-sizing: border-box; margin: 0; padding: 0; }",
    "body { display: flex; height: 100vh; font-family: 'Courier New', monospace; background: #1e1e1e; color: #d4d4d4; }",
    "#editor { flex: 1; padding: 1rem; background: #1e1e1e; color: #d4d4d4; border: none; border-right: 1px solid #333; outline: none; resize: none; font-size: 14px; line-height: 1.6; }",
    "#preview { flex: 1; padding: 1rem; overflow-y: auto; background: #252526; }",
    "#preview pre { white-space: pre-wrap; word-wrap: break-word; font-family: inherit; }",
    "</style>",
    "</head>",
    "<body>",
    "<textarea id=\"editor\" placeholder=\"Markdown を入力...\"></textarea>",
    "<div id=\"preview\"></div>",
    "<script>",
    "(function() {",
    "  function updatePreview(text) {",
    "    var pre = document.createElement('pre');",
    "    pre.textContent = text;",
    "    document.getElementById('preview').replaceChildren(pre);",
    "  }",
    "  window.setInitialContent = function(content) {",
    "    document.getElementById('editor').value = content;",
    "    updatePreview(content);",
    "  };",
    "  document.getElementById('editor').addEventListener('input', function() {",
    "    updatePreview(this.value);",
    "  });",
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
  if initial_content != "" {
    let escaped = escape_for_js(initial_content)
    @ffi.eval_js(w, "window.setInitialContent('\{escaped}')")
  }
  @ffi.run(w)
}
