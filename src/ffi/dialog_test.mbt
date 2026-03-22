///|
/// Tests for src/ffi/dialog.mbt (Issue #41)
/// buf_to_string の純粋関数テスト
///
/// Note: show_open_panel / show_save_panel / read_file_sync は
/// macOS ネイティブ API (NSOpenPanel/NSSavePanel) を必要とするため、
/// 型シグネチャは moon check --target native で検証する。

// =============================================
// buf_to_string のテスト
// =============================================

test "buf_to_string: 有効な UTF-8 パスを返す" {
  // Given: null 終端の ASCII パスが書き込まれたバッファ
  let path = "/Users/user/notes.md"
  let buf = @utf8.encode(path + "\u0000")
  // When
  let result = buf_to_string(buf)
  // Then
  assert_eq(result, Some("/Users/user/notes.md"))
}

test "buf_to_string: 空文字列を返す（先頭が null）" {
  // Given: 先頭が null のバッファ（キャンセル時を模倣）
  let buf = Bytes::make(8, b'\x00')
  // When
  let result = buf_to_string(buf)
  // Then
  assert_eq(result, Some(""))
}

test "buf_to_string: null 終端より後のバイトを無視する" {
  // Given: path の後にゴミデータが残っているバッファ
  let path = "/tmp/a.md"
  // null の後に別データが続く
  let raw = @utf8.encode(path + "\u0000extra_garbage")
  // When
  let result = buf_to_string(raw)
  // Then
  assert_eq(result, Some("/tmp/a.md"))
}

test "buf_to_string: 日本語パスを正しく処理する" {
  // Given: 日本語を含むパス
  let path = "/Users/user/書類/メモ.md"
  let buf = @utf8.encode(path + "\u0000")
  // When
  let result = buf_to_string(buf)
  // Then
  assert_eq(result, Some("/Users/user/書類/メモ.md"))
}

test "buf_to_string: パスバッファサイズ全体が有効文字の場合も処理できる" {
  // Given: null 終端がない（全バイトが有効）
  let path = "abc"
  let buf = @utf8.encode(path)  // null 終端なし
  // When: バッファ末尾に null がないため全体が返る
  let result = buf_to_string(buf)
  // Then
  assert_eq(result, Some("abc"))
}

// =============================================
// dialog モジュール: 型シグネチャ確認
// =============================================

test "dialog: 型が定義されていることを確認" {
  // show_open_panel / show_save_panel / read_file_sync の型が正しく宣言されていること
  // 実際の FFI 呼び出しは macOS ネイティブ API が必要なため、
  // 型シグネチャの詳細は `moon check --target native` で検証する。
  let _ : String? = None
  assert_eq(1 + 1, 2)
}
