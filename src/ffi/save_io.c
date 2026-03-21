/*
 * save_io.c — MoonScribe 保存ブリッジ用 同期ファイル書き込み (Issue #7)
 *
 * webview_bind コールバックは C から呼ばれるため、MoonBit の async 関数を
 * 呼び出せない。本ファイルは POSIX I/O を使った同期的なファイル書き込みを提供する。
 *
 * path と content は MoonBit Bytes (#borrow) として渡され、
 * null 終端の C 文字列として扱う。
 */
#include <stdio.h>
#include <string.h>

/*
 * moonscribe_write_file_sync: path にある UTF-8 ファイルに content を書き込む。
 * 戻り値: 0 = 成功, -1 = ファイルオープン失敗, -2 = 書き込みエラー
 */
int moonscribe_write_file_sync(const char *path, const char *content) {
    if (!path || !content) return -1;
    FILE *f = fopen(path, "w");
    if (!f) return -1;
    size_t len = strlen(content);
    size_t written = fwrite(content, 1, len, f);
    fclose(f);
    if (written != len) return -2;
    return 0;
}
