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
