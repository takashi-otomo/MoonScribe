///|
/// exports_main.mbt — libmoonscribe.dylib 生成用エントリポイント
///
/// このパッケージは src/ffi/exports.mbt の公開関数を C 出力に含めるための
/// ダミーエントリポイントです。moon build --target native で C コードを生成し、
/// scripts/build_dylib.sh で libmoonscribe.dylib としてコンパイルします。
///
/// 直接 moon run では使用しません。

fn main {
  // exports.mbt の関数を参照して生成 C ファイルに含まれるようにする
  ignore(@ffi.moonscribe_parse_markdown(@utf8.encode("")))
  ignore(@ffi.moonscribe_read_file(@utf8.encode("")))
  ignore(@ffi.moonscribe_write_file(@utf8.encode(""), @utf8.encode("")))
}
