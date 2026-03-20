///|
/// Tests for WebView C-FFI ラッパー (src/ffi/webview.mbt)
/// Issue #3: WebView C-FFI ラッパー実装
///
/// Note: FFI ラッパーは実行時に WebView フレームワークを必要とするため、
/// 型シグネチャの正確性を moon check --target native で検証する。
/// 各テストはコンパイル時の型チェックのみを行い、FFI 呼び出しは行わない。

// --- create_webview ---

test "create_webview: Bool を受け取り WebView を返す" {
  // Given / When: 関数参照が WebView 型と一致すること
  let _f : (Bool) -> WebView = create_webview
  // Then: コンパイルが成功すること（型シグネチャが正しい）
}

// --- set_html ---

test "set_html: WebView と String を受け取り Unit を返す" {
  // Given / When
  let _f : (WebView, String) -> Unit = set_html
  // Then: コンパイルが成功すること
}

// --- eval_js ---

test "eval_js: WebView と String を受け取り Unit を返す" {
  // Given / When
  let _f : (WebView, String) -> Unit = eval_js
  // Then: コンパイルが成功すること
}

// --- bind_callback ---

test "bind_callback: WebView, String, Int64 を受け取り Unit を返す" {
  // Given / When
  let _f : (WebView, String, Int64) -> Unit = bind_callback
  // Then: コンパイルが成功すること
}

// --- run ---

test "run: WebView を受け取り Unit を返す" {
  // Given / When
  let _f : (WebView) -> Unit = run
  // Then: コンパイルが成功すること
}
