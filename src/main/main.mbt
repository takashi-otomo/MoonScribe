///|
/// Entry point for MoonScribe (src/main/main.mbt)
/// Issue #4: CLI 起動・ファイル読み込み・WebView 起動
/// Issue #7: JS→Native 保存 Bridge (Cmd+S)
///
/// Responsibilities:
///   1. Parse CLI args via @env.args()
///   2. Load file content via @lib.read_file() (async)
///   3. Launch WebView via @ffi.*
///   4. Send initial content to JS via eval_js()
///   5. Register save callback via @ffi.bind()

/// グローバルなファイルパス（webview_bind コールバックから参照するため）
/// bind は FuncRef 経由でクロージャをキャプチャできるが、async fn main の
/// ローカル変数を使うと生存期間の問題が生じるため Ref で保持する（Issue #7 P0-1 設計）
let g_file_path : Ref[String?] = { val: None }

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

///| save コールバックのエラーレスポンスを WebView に送信する。
fn respond_save_error(w : @ffi.WebView, seq : Bytes, msg : String) -> Unit {
  @ffi.return_response(w, seq, 1, "\"error\"")
  @ffi.eval_js(
    w,
    "window.__bridge__.onSaveResponse(false,'\{escape_js_str(msg)}')",
  )
}

///| saveAs コールバックのエラーレスポンスを WebView に送信する。
///  respond_save_error と異なり onSaveAsResponse を呼ぶ（saveAsResponse イベントを発火）。
fn respond_save_as_error(w : @ffi.WebView, seq : Bytes, msg : String) -> Unit {
  @ffi.return_response(w, seq, 1, "\"error\"")
  @ffi.eval_js(
    w,
    "window.__bridge__.onSaveAsResponse(false,'\{escape_js_str(msg)}')",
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
    "      var ALLOWED = {h1:1,h2:1,h3:1,p:1,strong:1,em:1,code:1,pre:1,a:1,br:1,ul:1,ol:1,li:1,blockquote:1};",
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
    "    // Issue #30: sanitizeHtml が例外を投げた場合のフォールバック（プレビュー更新が止まるのを防ぐ）",
    "    try {",
    "      return sanitizeHtml(html);",
    "    } catch (e) {",
    "      return escapeHtml(html);",
    "    }",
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
    "        showToast('ファイルを開けません', 'error');",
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
    "  });",
    "  // editor.js と同期: キーボードショートカット (Issue #7: Cmd+S / Issue #41: Cmd+O, Cmd+N, Cmd+Shift+S)",
    "  document.addEventListener('keydown', function(e) {",
    "    var editor = document.getElementById('editor');",
    "    if (e.metaKey && e.shiftKey && (e.key === 's' || e.key === 'S')) {",
    "      // Cmd+Shift+S: 別名で保存 — Cmd+S より先にチェックすること",
    "      e.preventDefault();",
    "      window.__bridge__.saveAs(editor.value);",
    "    } else if (e.metaKey && !e.shiftKey && e.key === 's') {",
    "      // Cmd+S: 上書き保存",
    "      e.preventDefault();",
    "      window.__bridge__.save(editor.value);",
    "    } else if (e.metaKey && !e.shiftKey && (e.key === 'o' || e.key === 'O')) {",
    "      // Cmd+O: ファイルを開く",
    "      e.preventDefault();",
    "      window.__bridge__.openFile();",
    "    } else if (e.metaKey && !e.shiftKey && (e.key === 'n' || e.key === 'N')) {",
    "      // Cmd+N: 新規作成",
    "      e.preventDefault();",
    "      window.__bridge__.newDocument();",
    "    }",
    "  });",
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
  // グローバル Ref にファイルパスを保存（save callback から参照するため）
  g_file_path.val = file_path
  let initial_content = load_initial_content(file_path)
  let w = @ffi.create_webview(false)
  let json_str = initial_content.to_json().stringify()
  // Issue #32: webview_init でドキュメント生成時（<script> より確実に前）に初期コンテンツを退避する。
  // eval_js はページロード後の非同期実行のためタイミングが保証されない。
  // webview_init は set_html より前に呼ぶ必要がある。
  //
  // Security: webview_init は WKUserScript (AtDocumentStart) として直接 JS を実行する。
  // HTML <script> タグ経由ではないため </script> による HTML インジェクションは発生しない。
  // json_str は to_json().stringify() で生成した合法な JSON 文字列であり、
  // 二重引用符・バックスラッシュ・制御文字はすべてエスケープ済みのため
  // JavaScript 文字列リテラルとして安全に使用できる。
  @ffi.init_js(w, "window.__pendingInitContent__ = \{json_str}")
  @ffi.set_html(w, web_html())
  // save コールバック（Cmd+S 上書き保存 Bridge）
  @ffi.bind(w, "save", fn(seq, req) {
    match g_file_path.val {
      // ファイルパスなし → エラー通知
      None =>
        respond_save_error(w, seq, "ファイルパスが指定されていません。ファイルを開いてから保存してください。")
      Some(path) =>
        match parse_string_arg(req) {
          None => respond_save_error(w, seq, "内部エラー: リクエスト解析に失敗しました。")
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
              respond_save_error(w, seq, msg)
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
          None => {
            @ffi.return_response(w, seq, 1, "\"error\"")
            @ffi.eval_js(
              w,
              "window.__bridge__.onOpenFileResponse(false,'\{escape_js_str(path)}')",
            )
          }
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
      None => respond_save_as_error(w, seq, "内部エラー: リクエスト解析に失敗しました。")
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
              respond_save_as_error(w, seq, msg)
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
