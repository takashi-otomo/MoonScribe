///|
/// WebView C-FFI ラッパー (src/ffi/webview.mbt)
/// Issue #3: WebView C-FFI ラッパー実装
///
/// justjavac/moonbit-webview の C API を薄くラップする。
/// ロジックは src/lib/ に委譲し、この層はロジックを持たない。

// ============================================================
// 型定義
// ============================================================

///| WebView インスタンスを表す型。
///  内部的に C ポインタ (void*) を Int64 で保持する。
pub(all) struct WebView(Int64)

// ============================================================
// C-FFI バインディング（ネイティブターゲット専用、内部使用）
// ============================================================

extern "C" fn ffi_webview_create(debug : Int, window : Int64) -> Int64 = "webview_create"

#borrow(html)
extern "C" fn ffi_webview_set_html(w : Int64, html : Bytes) -> Unit = "webview_set_html"

#borrow(js)
extern "C" fn ffi_webview_eval(w : Int64, js : Bytes) -> Unit = "webview_eval"

#borrow(js)
extern "C" fn ffi_webview_init(w : Int64, js : Bytes) -> Unit = "webview_init"

#borrow(name)
extern "C" fn ffi_webview_bind(w : Int64, name : Bytes, fn_ : Int64, arg : Int64) -> Unit = "webview_bind"

extern "C" fn ffi_webview_run(w : Int64) -> Unit = "webview_run"

// ============================================================
// MoonBit ラッパー関数（ロジックなし）
// ============================================================

///| WebView インスタンスを生成する。
///  debug=true のときデバッグモード（開発者ツール有効）で起動する。
pub fn create_webview(debug : Bool) -> WebView {
  let flag = if debug { 1 } else { 0 }
  WebView(ffi_webview_create(flag, 0L))
}

///| WebView に HTML を表示する。
pub fn set_html(w : WebView, html : String) -> Unit {
  let WebView(ptr) = w
  ffi_webview_set_html(ptr, @utf8.encode(html))
}

///| ページロード前に実行される初期化スクリプトを登録する。
///  set_html/navigate より前に呼ぶ必要がある。
///  ドキュメント生成時（<script> より前）に確実に実行される。
pub fn init_js(w : WebView, js : String) -> Unit {
  let WebView(ptr) = w
  ffi_webview_init(ptr, @utf8.encode(js))
}

///| WebView で JavaScript を評価する。
pub fn eval_js(w : WebView, js : String) -> Unit {
  let WebView(ptr) = w
  ffi_webview_eval(ptr, @utf8.encode(js))
}

///| JS→Native コールバックを登録する。
///  fn_ は C 関数ポインタを Int64 として渡す。
pub fn bind_callback(w : WebView, name : String, fn_ : Int64) -> Unit {
  let WebView(ptr) = w
  ffi_webview_bind(ptr, @utf8.encode(name), fn_, 0L)
}

// FuncRef を使ったクロージャ渡し（justjavac/webview/src/binding.mbt と同じパターン）
#borrow(name)
extern "C" fn ffi_webview_bind_closure(
  w : Int64,
  name : Bytes,
  call_closure : FuncRef[(Bytes, Bytes, (Bytes, Bytes) -> Unit) -> Unit],
  closure : (Bytes, Bytes) -> Unit
) -> Unit = "webview_bind"

#borrow(seq, result)
extern "C" fn ffi_webview_return(
  w : Int64,
  seq : Bytes,
  status : Int,
  result : Bytes
) -> Unit = "webview_return"

///| MoonBit クロージャを JS→Native コールバックとして登録する。
///  callback は (seq: Bytes, req: Bytes) -> Unit の形で呼ばれる。
///  - seq: webview_return に渡す sequence ID
///  - req: JS から送られた JSON 引数配列
pub fn bind(w : WebView, name : String, callback : (Bytes, Bytes) -> Unit) -> Unit {
  let WebView(ptr) = w
  ffi_webview_bind_closure(
    ptr,
    @utf8.encode(name),
    fn(id, req, f) { f(id, req) },
    callback,
  )
}

///| JS の Promise を解決する（webview_bind コールバック内から呼び出す）。
///  seq: コールバックで受け取った sequence ID Bytes
///  status: 0 = success, 1 = error
///  result: JSON 形式の結果文字列
pub fn return_response(
  w : WebView,
  seq : Bytes,
  status : Int,
  result : String
) -> Unit {
  let WebView(ptr) = w
  ffi_webview_return(ptr, seq, status, @utf8.encode(result))
}

// ============================================================
// 同期ファイル書き込み（save_io.c — POSIX I/O）
// ============================================================

#borrow(path, content)
extern "C" fn ffi_save_file_sync(path : Bytes, content : Bytes) -> Int = "moonscribe_write_file_sync"

///| ファイルを同期的に書き込む（webview_bind コールバック内で使用）。
///  戻り値: 0 = 成功, -1 = オープン失敗, -2 = 書き込みエラー
pub fn save_file_sync(path : String, content : String) -> Int {
  ffi_save_file_sync(@utf8.encode(path), @utf8.encode(content))
}

///| WebView のイベントループを起動する（ブロッキング）。
pub fn run(w : WebView) -> Unit {
  let WebView(ptr) = w
  ffi_webview_run(ptr)
}

// ============================================================
// ローカルファイル読み込み (webview_file.m — Issue #78)
// ============================================================

#borrow(file_path, access_dir)
extern "C" fn ffi_load_file_url(
  w : Int64,
  file_path : Bytes,
  access_dir : Bytes
) -> Unit = "moonscribe_load_file_url"

///| WKWebView でローカルファイルを読み込む（loadFileURL:allowingReadAccessToURL:）。
///  file_path: 開く HTML ファイルの絶対パス
///  access_dir: アクセスを許可するディレクトリの絶対パス（web/ ディレクトリを指定）
///  webview_set_html と異なり baseURL が設定されるため、相対パスのリソースが解決できる。
pub fn load_file_url(
  w : WebView,
  file_path : String,
  access_dir : String
) -> Unit {
  let WebView(ptr) = w
  ffi_load_file_url(ptr, @utf8.encode(file_path), @utf8.encode(access_dir))
}
