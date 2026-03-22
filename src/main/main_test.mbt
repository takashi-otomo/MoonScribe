///|
/// Tests for src/main/main.mbt (Issue #4)
/// CLI 起動・ファイル読み込み・WebView 起動フロー
/// TDD: このファイルは main.mbt 実装前に作成 (RED → GREEN)

// =============================================
// extract_file_path のテスト
// =============================================

test "extract_file_path: 引数なしの場合 None を返す" {
  // Given
  let args : Array[String] = []
  // When
  let result = extract_file_path(args)
  // Then
  assert_eq(result, None)
}

test "extract_file_path: プログラム名のみの場合 None を返す" {
  // Given
  let args = ["moon-scribe"]
  // When
  let result = extract_file_path(args)
  // Then
  assert_eq(result, None)
}

test "extract_file_path: ファイルパスが指定された場合 Some を返す" {
  // Given
  let args = ["moon-scribe", "README.md"]
  // When
  let result = extract_file_path(args)
  // Then
  assert_eq(result, Some("README.md"))
}

test "extract_file_path: 複数引数の場合は 2 番目をファイルパスとして返す" {
  // Given: 追加引数が渡された場合でも index[1] をファイルパスとして返す
  let args = ["moon-scribe", "docs/README.md", "--extra-arg"]
  // When
  let result = extract_file_path(args)
  // Then
  assert_eq(result, Some("docs/README.md"))
}

test "extract_file_path: 空文字パスは None を返す" {
  // Given: ファイルパスが空文字（無効なパス）
  let args = ["moon-scribe", ""]
  // When
  let result = extract_file_path(args)
  // Then
  assert_eq(result, None)
}

// =============================================
// load_initial_content のテスト（async）
// =============================================

async test "load_initial_content: ファイルパスなしの場合は空文字を返す" {
  // Given: 引数なし起動 = 新規ドキュメント（DoD: 空の新規ドキュメントとして起動）
  // When
  let result = load_initial_content(None)
  // Then
  assert_eq(result, "")
}

async test "load_initial_content: 存在しないファイルはクラッシュせず空文字を返す" {
  // Given: 存在しないファイルパス（DoD: クラッシュせず警告を表示して起動）
  let path = Some("/nonexistent_moonscribe_test_issue4.md")
  // When
  let result = load_initial_content(path)
  // Then
  assert_eq(result, "")
}

async test "load_initial_content: 存在するファイルは内容を返す" {
  // Given: 実際に存在するファイル
  let path = "_build/main_test_content.md"
  @fs.write_file(path, "# MoonScribe Test", create=0o644, truncate=true)
  // When
  let result = load_initial_content(Some(path))
  // Then (cleanup)
  try @fs.remove(path) catch { _ => () }
  assert_eq(result, "# MoonScribe Test")
}

async test "load_initial_content: 日本語コンテンツを正しく読み込む" {
  // Given: 日本語を含むファイル
  let path = "_build/main_test_japanese.md"
  let content = "# 日本語テスト\n\nMoonScribe エディタ"
  @fs.write_file(path, content, create=0o644, truncate=true)
  // When
  let result = load_initial_content(Some(path))
  // Then (cleanup)
  try @fs.remove(path) catch { _ => () }
  assert_eq(result, content)
}

// =============================================
// escape_js_str のテスト (Issue #7)
// =============================================

test "escape_js_str: 通常文字列はそのまま返す" {
  // Given / When / Then
  assert_eq(escape_js_str("hello world"), "hello world")
}

test "escape_js_str: 空文字はそのまま返す" {
  assert_eq(escape_js_str(""), "")
}

test "escape_js_str: シングルクォートをエスケープする" {
  // Given: JS シングルクォート文字列内で使われる場合に必要
  assert_eq(escape_js_str("it's"), "it\\'s")
}

test "escape_js_str: バックスラッシュをエスケープする" {
  // Given: バックスラッシュは先にエスケープしないと二重エスケープになる
  assert_eq(escape_js_str("a\\b"), "a\\\\b")
}

test "escape_js_str: 複合ケース（バックスラッシュとシングルクォート）" {
  assert_eq(escape_js_str("it\\'s"), "it\\\\\\'s")
}

test "escape_js_str: 改行文字をエスケープする" {
  // Given: eval_js に渡すエラーメッセージが改行を含む場合に JS 構文エラーになるのを防ぐ
  assert_eq(escape_js_str("line1\nline2"), "line1\\nline2")
}

test "escape_js_str: キャリッジリターンをエスケープする" {
  assert_eq(escape_js_str("line1\rline2"), "line1\\rline2")
}

// =============================================
// web_html のテスト (Issue #30)
// プレビューペイン非更新バグの修正確認
// =============================================

test "web_html: sanitizeHtml に DOMParser 可用性チェックが条件分岐として含まれる (Issue #30)" {
  // Given: DOMParser が WebView で利用不可の場合にサイレント失敗しないこと
  let html = web_html()
  // When / Then: typeof DOMParser が if 条件分岐として使われること（コメントではなく）
  // 現状: var parser = new DOMParser() のみで可用性チェックなし → RED
  let has_domparser_guard =
    html.contains("typeof DOMParser !== 'undefined'") ||
    html.contains("typeof DOMParser === 'undefined'")
  assert_eq(has_domparser_guard, true)
}

test "web_html: input イベントで 150ms デバウンスが登録される (Issue #30)" {
  // Given: エディタ入力がプレビューに 150ms 後に反映されること (DoD)
  let html = web_html()
  // When / Then: input リスナーと 150ms デバウンスの両方が存在すること
  assert_eq(
    html.contains("addEventListener('input'") && html.contains("150"),
    true
  )
}

test "web_html: renderMarkdown が sanitizeHtml 例外をキャッチして html をフォールバック返却する (Issue #30)" {
  // Given: sanitizeHtml が DOMParser 例外で失敗した場合に html をフォールバックとして返すこと
  let html = web_html()
  // When / Then: sanitizeHtml を try { return sanitizeHtml(...) } catch { return html; } でラップすること
  // 現状: return sanitizeHtml(html) が直接呼ばれ例外がサイレント失敗する → RED
  let after_fix =
    html.contains("} catch (e) {") &&
    html.contains("return escapeHtml(html);")
  assert_eq(after_fix, true)
}

test "web_html: 初期コンテンツは DOMContentLoaded 後に安全に受信できる (Issue #30)" {
  // Given: eval_js が webview_run() 前に呼ばれると window.__bridge__ が undefined の可能性
  let html = web_html()
  // When / Then: JS 側で DOMContentLoaded または readyState チェックがあること
  // 現状: Race Condition のまま → RED
  let has_load_guard =
    html.contains("DOMContentLoaded") ||
    html.contains("document.readyState") ||
    html.contains("__nativeReady")
  assert_eq(has_load_guard, true)
}

// =============================================
// web_html のテスト (Issue #32)
// eval_js が window.__bridge__ 未定義タイミングで呼ばれる問題の修正確認
// =============================================

test "web_html: DOMContentLoadedハンドラが__pendingInitContent__を処理する (Issue #32)" {
  // Given: eval_js が window.__bridge__ 未定義タイミングで実行された場合、
  //        __pendingInitContent__ にコンテンツが退避される想定
  let html = web_html()
  // When / Then: DOMContentLoaded ハンドラに __pendingInitContent__ の処理が含まれること
  let has_pending_init_handler = html.contains("__pendingInitContent__")
  assert_eq(has_pending_init_handler, true)
}

test "web_html: __native__.setInitialContentOrQueue ヘルパーが定義されている (Issue #32 review)" {
  // Given: eval_js から呼ばれるヘルパー関数が web_html() の <script> 内に定義されていること
  let html = web_html()
  // When / Then: setInitialContentOrQueue と window.__native__ が存在すること
  assert_eq(
    html.contains("setInitialContentOrQueue") && html.contains("window.__native__"),
    true,
  )
}

// =============================================
// web_html のテスト (Issue #41)
// ファイル操作 GUI — Cmd+O / Cmd+N / Cmd+Shift+S
// =============================================

test "web_html: Cmd+O ショートカット（openFile）が含まれる (Issue #41)" {
  // Given: Cmd+O でファイル選択ダイアログを開くショートカットが登録されていること
  // 現状: keydown ハンドラに Cmd+O の分岐がないため RED
  let html = web_html()
  // When / Then: e.metaKey と e.key === 'o'/'O' の組み合わせが存在すること（コメント内の文字列では不十分）
  let has_open = html.contains("e.metaKey") &&
    (html.contains("e.key === 'o'") || html.contains("e.key === 'O'"))
  assert_eq(has_open, true)
}

test "web_html: Cmd+N ショートカット（newDocument）が含まれる (Issue #41)" {
  // Given: Cmd+N で新規作成するショートカットが登録されていること
  // 現状: keydown ハンドラに Cmd+N の分岐がないため RED
  let html = web_html()
  // When / Then: e.metaKey と e.key === 'n'/'N' の組み合わせが存在すること
  let has_new = html.contains("e.metaKey") &&
    (html.contains("e.key === 'n'") || html.contains("e.key === 'N'"))
  assert_eq(has_new, true)
}

test "web_html: Cmd+Shift+S ショートカット（saveAs）が含まれる (Issue #41)" {
  // Given: Cmd+Shift+S で別名で保存するショートカットが登録されていること
  // 現状: keydown ハンドラに Cmd+Shift+S の分岐がないため RED
  let html = web_html()
  // When / Then: e.metaKey, e.shiftKey, e.key === 's'/'S' の組み合わせが存在すること
  let has_save_as = html.contains("e.metaKey") &&
    html.contains("e.shiftKey") &&
    (html.contains("e.key === 's'") || html.contains("e.key === 'S'"))
  assert_eq(has_save_as, true)
}

// =============================================
// parse_string_arg のテスト (Issue #41)
// parse_save_req を parse_string_arg にリネームして汎用化する。
// save/openFile/saveAs コールバックすべてが同じ「JSON配列から文字列を取り出す」
// ロジックを共有するため一本化する。
// =============================================

test "parse_string_arg: 有効な JSON 配列から文字列を取り出す" {
  // Given
  let req = @utf8.encode("[\"hello\"]")
  // When
  let result = parse_string_arg(req)
  // Then
  assert_eq(result, Some("hello"))
}

test "parse_string_arg: 空文字を含む配列を処理する" {
  // Given
  let req = @utf8.encode("[\"\"]")
  // When
  let result = parse_string_arg(req)
  // Then
  assert_eq(result, Some(""))
}

test "parse_string_arg: 不正な JSON は None を返す" {
  // Given
  let req = @utf8.encode("invalid json")
  // When
  let result = parse_string_arg(req)
  // Then
  assert_eq(result, None)
}

test "parse_string_arg: 文字列でない値は None を返す" {
  // Given: 文字列以外の JSON 値（数値）
  let req = @utf8.encode("[123]")
  // When
  let result = parse_string_arg(req)
  // Then
  assert_eq(result, None)
}

test "parse_string_arg: 日本語パスを正しく取り出す" {
  // Given: 日本語を含むファイルパス
  let req = @utf8.encode("[\"/Users/user/書類/メモ.md\"]")
  // When
  let result = parse_string_arg(req)
  // Then
  assert_eq(result, Some("/Users/user/書類/メモ.md"))
}

test "parse_string_arg: 空配列は None を返す" {
  // Given: 引数なしの呼び出し（webview_bind が空配列を渡す場合）
  let req = @utf8.encode("[]")
  // When
  let result = parse_string_arg(req)
  // Then
  assert_eq(result, None)
}
