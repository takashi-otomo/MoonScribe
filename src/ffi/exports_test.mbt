///|
/// exports_test.mbt — C エクスポートラッパーのユニットテスト
///
/// テスト対象: src/ffi/exports.mbt
///
/// Note: moonscribe_read_file / moonscribe_write_file は
/// C ライブラリ (dialog.m / save_io.c) を必要とするため、
/// 型シグネチャは moon check --target native で検証し、
/// 動作検証は Bun FFI プロトタイプ (bun/prototype.ts) で行う。

// ============================================================
// moonscribe_parse_markdown のテスト
// ============================================================

test "moonscribe_parse_markdown: h1見出しを<h1>タグに変換する" {
  // Given
  let src = @utf8.encode("# Hello")

  // When
  let result_bytes = moonscribe_parse_markdown(src)

  // Then
  let result = buf_to_string(result_bytes).unwrap_or("")
  assert_eq(result, "<h1>Hello</h1>")
}

test "moonscribe_parse_markdown: 空文字列は空文字列を返す" {
  // Given
  let src = @utf8.encode("")

  // When
  let result_bytes = moonscribe_parse_markdown(src)

  // Then
  let result = buf_to_string(result_bytes).unwrap_or("")
  assert_eq(result, "")
}

test "moonscribe_parse_markdown: 段落テキストを<p>タグに変換する" {
  // Given
  let src = @utf8.encode("Hello world")

  // When
  let result_bytes = moonscribe_parse_markdown(src)

  // Then
  let result = buf_to_string(result_bytes).unwrap_or("")
  assert_eq(result, "<p>Hello world</p>")
}

test "moonscribe_parse_markdown: コードブロックをHTMLに変換する" {
  // Given
  let src = @utf8.encode("```\nlet x = 1\n```")

  // When
  let result_bytes = moonscribe_parse_markdown(src)

  // Then
  let result = buf_to_string(result_bytes).unwrap_or("")
  assert_eq(result, "<pre><code>let x = 1</code></pre>")
}

test "moonscribe_parse_markdown: 戻り値はnull終端バイトを含む" {
  // Given
  let src = @utf8.encode("# Hi")

  // When
  let result_bytes = moonscribe_parse_markdown(src)

  // Then: 末尾に null バイト (0x00) が付与されている
  let last = result_bytes[result_bytes.length() - 1]
  assert_eq(last, b'\x00')
}
