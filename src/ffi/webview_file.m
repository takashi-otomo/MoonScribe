/*
 * webview_file.m — MoonScribe: ローカルファイルURL読み込みラッパー (Issue #78)
 *
 * webview_set_html() は baseURL=nil でロードするため、<script src="..."> 等の
 * 相対パスが解決できない（vendor/mermaid.min.js がロードされない）。
 * WKWebView の loadFileURL:allowingReadAccessToURL: を使うことで、
 * 指定ディレクトリ配下のリソースにアクセスできるようになる。
 */
#import <WebKit/WebKit.h>

/* libwebview.dylib からエクスポートされる。kind=2 で WKWebView を返す。 */
extern void *webview_get_native_handle(void *w, int kind);

/*
 * moonscribe_load_file_url: WKWebView でローカルファイルを読み込む。
 *
 * w          : webview ハンドル (Int64 として渡される void*)
 * file_path  : 開く HTML ファイルの絶対パス (null terminated UTF-8)
 * access_dir : アクセスを許可するディレクトリの絶対パス (null terminated UTF-8)
 *
 * access_dir を web/ ディレクトリに設定することで、
 * vendor/mermaid.min.js 等の相対パスが解決できるようになる。
 */
void moonscribe_load_file_url(void *w, const char *file_path, const char *access_dir) {
    /* kind=2: WEBVIEW_NATIVE_HANDLE_KIND_BROWSER_CONTROLLER = WKWebView */
    WKWebView *wv = (__bridge WKWebView *)webview_get_native_handle(w, 2);
    if (!wv || !file_path || !access_dir) return;
    NSURL *fileURL   = [NSURL fileURLWithPath:[NSString stringWithUTF8String:file_path]];
    NSURL *accessURL = [NSURL fileURLWithPath:[NSString stringWithUTF8String:access_dir]
                                  isDirectory:YES];
    [wv loadFileURL:fileURL allowingReadAccessToURL:accessURL];
}
