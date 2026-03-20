///|
/// Tests for file I/O (src/lib/fs.mbt)
/// Issue #2: ファイル I/O 実装
/// TDD: このファイルは fs.mbt 実装前に作成 (RED → GREEN)

// --- 正常系: read_file ---

async test "read_file: 存在するファイルを読み込める" {
  // Given
  let path = "_build/fs_test_read.md"
  @fs.write_file(path, "# Hello MoonScribe", create=0o644, truncate=true)
  // When
  let content = read_file(path)
  // Then (cleanup)
  try @fs.remove(path) catch { _ => () }
  assert_eq(content, "# Hello MoonScribe")
}

// --- 正常系: write_file ---

async test "write_file: ファイルに内容を書き込める" {
  // Given
  let path = "_build/fs_test_write.md"
  // When
  write_file(path, "# Written by MoonScribe")
  // Then
  let content = @fs.read_file(path).text()
  try @fs.remove(path) catch { _ => () }
  assert_eq(content, "# Written by MoonScribe")
}

// --- 正常系: ラウンドトリップ ---

async test "write_file → read_file: ラウンドトリップで同じ内容が得られる" {
  // Given
  let path = "_build/fs_test_roundtrip.md"
  let original = "# MoonScribe Test\n\nHello, World!"
  // When
  write_file(path, original)
  let content = read_file(path)
  // Then
  try @fs.remove(path) catch { _ => () }
  assert_eq(content, original)
}

// --- 正常系: UTF-8 / 日本語 ---

async test "read_file: 日本語を含むファイルを正しく読み込める" {
  // Given
  let path = "_build/fs_test_japanese.md"
  let japanese = "# こんにちは\n\n日本語テスト: 月光エディタ"
  @fs.write_file(path, japanese, create=0o644, truncate=true)
  // When
  let content = read_file(path)
  // Then
  try @fs.remove(path) catch { _ => () }
  assert_eq(content, japanese)
}

async test "write_file: 日本語・特殊文字を含む内容を書き込める" {
  // Given
  let path = "_build/fs_test_special.md"
  let content = "特殊文字テスト: <>&\"' 絵文字: 🌙"
  // When
  write_file(path, content)
  // Then
  let read_back = @fs.read_file(path).text()
  try @fs.remove(path) catch { _ => () }
  assert_eq(read_back, content)
}

// --- 正常系: 空ファイル (QA P0) ---

async test "read_file: 空ファイルを読み込むと空文字列を返す" {
  // Given
  let path = "_build/fs_test_empty.md"
  @fs.write_file(path, "", create=0o644, truncate=true)
  // When
  let content = read_file(path)
  // Then
  try @fs.remove(path) catch { _ => () }
  assert_eq(content, "")
}

// --- 異常系: ディレクトリパス (QA P0) ---

async test "read_file: ディレクトリパスを渡すとエラーを返す" {
  // Given: _build はディレクトリ
  let path = "_build"
  // When / Then: ディレクトリ読み取りは OS が EISDIR を返すため IOError::IOError になる
  try read_file(path) catch {
    IOError::IOError(_) => ()
    err => fail("expected IOError::IOError for directory path, got: \{err}")
  } noraise {
    _ => fail("should have raised IOError for directory path")
  }
}

// --- 異常系: 存在しないファイル ---

async test "read_file: 存在しないパスは FileNotFound エラーを返す" {
  // Given
  let path = "/nonexistent/path/moonscribe_test.md"
  // When / Then
  try read_file(path) catch {
    IOError::FileNotFound(_) => ()
    err => fail("unexpected error type: \{err}")
  } noraise {
    _ => fail("should have raised IOError::FileNotFound")
  }
}

// --- 異常系: write_file 書き込み後に read_file で確認 ---

async test "write_file: 書き込んだ内容が存在しないパスでエラーになる" {
  // Given: 存在しないディレクトリへの書き込みはエラー
  let path = "/nonexistent_dir/moonscribe_test.md"
  // When / Then: 親ディレクトリが存在しないため realpath が ENOENT → FileNotFound
  try write_file(path, "content") catch {
    IOError::FileNotFound(_) => ()
    err => fail("expected FileNotFound, got: \{err}")
  } noraise {
    _ => fail("should have raised IOError")
  }
}

// --- セキュリティ: write_file パストラバーサル (gemini P0) ---

async test "write_file: 存在しないディレクトリへのパストラバーサルは FileNotFound を返す" {
  // Given: ../を含む危険なパス（存在しないディレクトリ）
  let path = "/nonexistent/../nonexistent/moonscribe_write_traversal_test.md"
  // When / Then: 親ディレクトリが存在しないため realpath が ENOENT → FileNotFound
  try write_file(path, "content") catch {
    IOError::FileNotFound(_) => ()
    err => fail("expected FileNotFound, got: \{err}")
  } noraise {
    _ => fail("should have raised FileNotFound for traversal path")
  }
}

// --- セキュリティ: read_file パストラバーサル (architect P1) ---

async test "read_file: パストラバーサルを含むパスは FileNotFound を返す" {
  // Given: /../ を含む危険なパス（実際に存在しないファイル）
  let path = "/nonexistent/../nonexistent/moonscribe_traversal_test.md"
  // When / Then: realpath が ENOENT を返すため FileNotFound
  try read_file(path) catch {
    IOError::FileNotFound(_) => ()
    err => fail("expected FileNotFound, got: \{err}")
  } noraise {
    _ => fail("should have raised FileNotFound for nonexistent path")
  }
}
