/*
 * exports_api.c — libmoonscribe.dylib 向け Clean C API シム
 *
 * MoonBit が生成するマングル済みシンボルをラップし、Bun FFI から
 * 呼び出しやすいプレーンな C 文字列 (const char*) API を提供する。
 *
 * 提供する関数:
 *   moonscribe_init()                          — ランタイム初期化
 *   moonscribe_parse_md(src)  -> const char*   — Markdown → HTML
 *   moonscribe_read(path)     -> const char*   — ファイル読み込み
 *   moonscribe_write(path, content) -> int     — ファイル書き込み
 *
 * ⚠ moonscribe_parse_md / moonscribe_read の戻り値は静的バッファを指す。
 *   次回呼び出し前に呼び出し元がコピーすること（スレッドアンセーフ）。
 *
 * MoonBit マングル済みシンボル名（exports_main.c の nm 出力より）:
 *   _M0FP313moon_2dscribe3src3ffi27moonscribe__parse__markdown
 *   _M0FP313moon_2dscribe3src3ffi22moonscribe__read__file
 *   _M0FP313moon_2dscribe3src3ffi23moonscribe__write__file
 */

#include "moonbit.h"
#include <stdint.h>
#include <string.h>
#include <stdlib.h>

/* moonbit.h に宣言がないため前方宣言 */
extern void moonbit_runtime_init(int argc, char **argv);

/* ============================================================
 * MoonBit 生成関数の前方宣言
 * ============================================================ */

extern moonbit_bytes_t
_M0FP313moon_2dscribe3src3ffi27moonscribe__parse__markdown(moonbit_bytes_t src);

extern moonbit_bytes_t
_M0FP313moon_2dscribe3src3ffi22moonscribe__read__file(moonbit_bytes_t path);

extern int32_t
_M0FP313moon_2dscribe3src3ffi23moonscribe__write__file(moonbit_bytes_t path,
                                                       moonbit_bytes_t content);

/* ============================================================
 * ランタイム初期化
 * ============================================================ */

/**
 * moonscribe_init — MoonBit ランタイムを初期化する。
 *
 * dylib ロード後、他の関数を呼び出す前に一度だけ呼ぶこと。
 * Bun FFI の場合は dlopen 直後に呼び出す。
 */
void moonscribe_init(void) {
    moonbit_runtime_init(0, NULL);
}

/* ============================================================
 * 内部ヘルパー: C 文字列 → moonbit_bytes_t
 * ============================================================ */

static moonbit_bytes_t c_str_to_moonbit_bytes(const char *str) {
    if (!str) {
        return moonbit_make_bytes(0, 0);
    }
    size_t slen = strlen(str);
    /* Guard against integer overflow: moonbit_make_bytes takes int32_t */
    if (slen > (size_t)INT32_MAX) {
        return moonbit_make_bytes(0, 0);
    }
    int32_t len = (int32_t)slen;
    moonbit_bytes_t bytes = moonbit_make_bytes(len, 0);
    if (len > 0) {
        memcpy(bytes, str, (size_t)len);
    }
    return bytes;
}

/* ============================================================
 * Clean C API
 * ============================================================ */

/**
 * moonscribe_parse_md — Markdown テキストを HTML に変換する。
 *
 * src: null 終端 UTF-8 Markdown 文字列
 * 戻り値: null 終端 UTF-8 HTML 文字列（MoonBit GC 管理ポインタ）
 *         呼び出し後すぐにコピーすること。
 */
const char *moonscribe_parse_md(const char *src) {
    moonbit_bytes_t src_bytes = c_str_to_moonbit_bytes(src);
    moonbit_bytes_t result =
        _M0FP313moon_2dscribe3src3ffi27moonscribe__parse__markdown(src_bytes);
    return (const char *)result;
}

/**
 * moonscribe_read — ファイルを同期的に読み込む。
 *
 * path: null 終端 UTF-8 ファイルパス
 * 戻り値: null 終端 UTF-8 ファイル内容（エラー時は空文字列）
 */
const char *moonscribe_read(const char *path) {
    moonbit_bytes_t path_bytes = c_str_to_moonbit_bytes(path);
    moonbit_bytes_t result =
        _M0FP313moon_2dscribe3src3ffi22moonscribe__read__file(path_bytes);
    return (const char *)result;
}

/**
 * moonscribe_write — ファイルに同期的に書き込む。
 *
 * path: null 終端 UTF-8 ファイルパス
 * content: null 終端 UTF-8 ファイル内容
 * 戻り値: 0 = 成功, 非0 = 失敗 (false = 0 in MoonBit Bool)
 */
int moonscribe_write(const char *path, const char *content) {
    moonbit_bytes_t path_bytes = c_str_to_moonbit_bytes(path);
    moonbit_bytes_t content_bytes = c_str_to_moonbit_bytes(content);
    int32_t result =
        _M0FP313moon_2dscribe3src3ffi23moonscribe__write__file(path_bytes,
                                                               content_bytes);
    /* MoonBit Bool: true = 1, false = 0. 成功=true=1 → C では 0 が成功なので反転 */
    return result ? 0 : 1;
}
