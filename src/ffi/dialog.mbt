///|
/// ファイルダイアログ C-FFI ラッパー (src/ffi/dialog.mbt)
/// Issue #41: NSOpenPanel / NSSavePanel + 同期ファイル読み込み
///
/// dialog.m の C API を薄くラップする。ロジックを持たない。

// ============================================================
// バッファサイズ定数
// ============================================================

/// macOS PATH_MAX (1024) + 余裕
let path_buf_size : Int = 4096

/// Markdown ファイルの実用的な最大サイズ（256KB）
let content_buf_size : Int = 262144

// ============================================================
// C-FFI バインディング（ネイティブターゲット専用）
// ============================================================

#borrow(buf)
extern "C" fn ffi_open_panel(buf : Bytes, buf_size : Int) -> Int = "moonscribe_open_panel"

#borrow(buf)
extern "C" fn ffi_save_panel(buf : Bytes, buf_size : Int) -> Int = "moonscribe_save_panel"

#borrow(path, buf)
extern "C" fn ffi_read_file_sync(
  path : Bytes,
  buf : Bytes,
  buf_size : Int
) -> Int = "moonscribe_read_file_sync"

// ============================================================
// バッファ→文字列変換ヘルパー（内部使用）
// ============================================================

/// C の null 終端文字列が書き込まれた Bytes バッファを String に変換する。
/// @utf8.decode でバッファ全体をデコードし、最初の null 文字（U+0000）までを返す。
/// macOS のファイルパスと UTF-8 テキストコンテンツには null バイトが含まれないため安全。
pub fn buf_to_string(buf : Bytes) -> String? {
  let full = try @utf8.decode(buf) catch { _ => return None }
  let s_len = full.length()
  let mut len = 0
  while len < s_len && full[len] != '\u0000' {
    len = len + 1
  }
  Some(full[0:len].to_string())
}

// ============================================================
// MoonBit ラッパー関数（ロジックなし）
// ============================================================

///| NSOpenPanel を表示してユーザーが選択したパスを返す。
///  キャンセル時は None を返す。
pub fn show_open_panel() -> String? {
  let buf = Bytes::make(path_buf_size, b'\x00')
  let len = ffi_open_panel(buf, path_buf_size)
  if len <= 0 {
    None
  } else {
    buf_to_string(buf)
  }
}

///| NSSavePanel を表示してユーザーが指定したパスを返す。
///  キャンセル時は None を返す。
pub fn show_save_panel() -> String? {
  let buf = Bytes::make(path_buf_size, b'\x00')
  let len = ffi_save_panel(buf, path_buf_size)
  if len <= 0 {
    None
  } else {
    buf_to_string(buf)
  }
}

///| ファイルを同期的に読み込んで内容を返す（webview_bind コールバック内で使用）。
///  エラー時は None を返す。
pub fn read_file_sync(path : String) -> String? {
  let path_bytes = @utf8.encode(path)
  let buf = Bytes::make(content_buf_size, b'\x00')
  let len = ffi_read_file_sync(path_bytes, buf, content_buf_size)
  if len < 0 {
    None
  } else {
    buf_to_string(buf)
  }
}
