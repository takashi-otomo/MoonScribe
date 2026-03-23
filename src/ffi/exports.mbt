///|
/// exports.mbt — libmoonscribe.dylib 向け C エクスポートラッパー
///
/// src/lib/ のコアロジックを Bun FFI から呼び出せるよう薄くラップする。
/// ビジネスロジックはここに書かず、src/lib/ に委譲する。
///
/// 文字列入出力:
///   - 入力 (src/path/content): Bytes として受け取る（null 終端 C 文字列）
///   - 出力: html/content に "\x00" を付与した Bytes を返す
///     (Bun FFI は返却直後にコピーすること)

// ============================================================
// C エクスポート関数
// ============================================================

///| Markdown テキストを HTML に変換する。
///
/// src: null 終端 UTF-8 Markdown テキスト (Bytes)
/// 戻り値: null 終端 UTF-8 HTML 文字列の Bytes
pub fn moonscribe_parse_markdown(src : Bytes) -> Bytes {
  let input = buf_to_string(src).unwrap_or("")
  let html = @lib.parse_markdown(input)
  @utf8.encode(html + "\u0000")
}

///| ファイルを同期的に読み込み、内容を返す。
///
/// path: null 終端 UTF-8 ファイルパス (Bytes)
/// 戻り値: null 終端 UTF-8 ファイル内容の Bytes
///         エラー時は null バイトのみ (長さ 1)
pub fn moonscribe_read_file(path : Bytes) -> Bytes {
  let path_str = match buf_to_string(path) {
    Some(s) => s
    None => return @utf8.encode("\u0000")
  }
  match read_file_sync(path_str) {
    Some(content) => @utf8.encode(content + "\u0000")
    None => @utf8.encode("\u0000")
  }
}

///| ファイルに内容を同期的に書き込む。
///
/// path: null 終端 UTF-8 ファイルパス (Bytes)
/// content: null 終端 UTF-8 ファイル内容 (Bytes)
/// 戻り値: 成功時 true、失敗時 false
pub fn moonscribe_write_file(path : Bytes, content : Bytes) -> Bool {
  let path_str = match buf_to_string(path) {
    Some(s) => s
    None => return false
  }
  let content_str = match buf_to_string(content) {
    Some(s) => s
    None => return false
  }
  save_file_sync(path_str, content_str) == 0
}
