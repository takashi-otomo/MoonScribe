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

///| WebView のイベントループを起動する（ブロッキング）。
pub fn run(w : WebView) -> Unit {
  let WebView(ptr) = w
  ffi_webview_run(ptr)
}
