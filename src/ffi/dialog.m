/*
 * dialog.m — MoonScribe ファイルダイアログ C-bridge (Issue #41)
 *
 * NSOpenPanel / NSSavePanel を同期的に呼び出してファイルパスを取得する。
 * webview_bind コールバック内（macOS メインスレッド）から呼ぶこと。
 *
 * path と buf は MoonBit Bytes (#borrow) として渡され、
 * null 終端の C 文字列として扱う。
 */
#import <Cocoa/Cocoa.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
#include <stdio.h>
#include <string.h>

/*
 * run_on_main_thread: ブロックをメインスレッドで同期実行する。
 * 既にメインスレッド上にいる場合はデッドロック防止のため直接実行する。
 * webview_bind コールバックはメインスレッドで呼ばれる仕様だが、
 * 将来のライブラリ更新に備えて防御的に実装する。
 */
static void run_on_main_thread(void (^block)(void)) {
    if ([NSThread isMainThread]) {
        block();
    } else {
        dispatch_sync(dispatch_get_main_queue(), block);
    }
}

/*
 * moonscribe_open_panel: NSOpenPanel を表示してユーザーが選択したパスを buf に書き込む。
 * 戻り値: 書き込んだバイト数（パスの長さ）、キャンセル時は -1
 */
int moonscribe_open_panel(char *buf, int buf_size) {
    if (!buf || buf_size <= 0) return -1;
    buf[0] = '\0';

    __block int result = -1;
    run_on_main_thread(^{
        @autoreleasepool {
            NSOpenPanel *panel = [NSOpenPanel openPanel];
            panel.canChooseFiles = YES;
            panel.canChooseDirectories = NO;
            panel.allowsMultipleSelection = NO;
            panel.title = @"ファイルを開く";
            // Markdown ファイルのみ表示（UX 向上）
            if (@available(macOS 11.0, *)) {
                panel.allowedContentTypes = @[
                    [UTType typeWithFilenameExtension:@"md"],
                    [UTType typeWithFilenameExtension:@"markdown"],
                    [UTType typeWithFilenameExtension:@"txt"],
                ];
            }

            NSModalResponse response = [panel runModal];
            if (response == NSModalResponseOK && panel.URL != nil) {
                const char *utf8 = [panel.URL.path UTF8String];
                if (utf8) {
                    int written = snprintf(buf, (size_t)buf_size, "%s", utf8);
                    result = (written >= 0 && written < buf_size) ? written : -1;
                }
            }
        }
    });
    return result;
}

/*
 * moonscribe_save_panel: NSSavePanel を表示してユーザーが指定したパスを buf に書き込む。
 * 戻り値: 書き込んだバイト数（パスの長さ）、キャンセル時は -1
 */
int moonscribe_save_panel(char *buf, int buf_size) {
    if (!buf || buf_size <= 0) return -1;
    buf[0] = '\0';

    __block int result = -1;
    run_on_main_thread(^{
        @autoreleasepool {
            NSSavePanel *panel = [NSSavePanel savePanel];
            panel.title = @"別名で保存";
            panel.nameFieldLabel = @"保存名:";
            if (@available(macOS 11.0, *)) {
                panel.allowedContentTypes = @[
                    [UTType typeWithFilenameExtension:@"md"],
                    [UTType typeWithFilenameExtension:@"markdown"],
                ];
            }

            NSModalResponse response = [panel runModal];
            if (response == NSModalResponseOK && panel.URL != nil) {
                const char *utf8 = [panel.URL.path UTF8String];
                if (utf8) {
                    int written = snprintf(buf, (size_t)buf_size, "%s", utf8);
                    result = (written >= 0 && written < buf_size) ? written : -1;
                }
            }
        }
    });
    return result;
}

/*
 * moonscribe_read_file_sync: path のファイルを同期的に読み込んで buf に書き込む。
 * webview_bind コールバック内（async 不可）でファイル内容を取得するために使用する。
 * 戻り値: 読み込んだバイト数、エラー時は -1
 */
int moonscribe_read_file_sync(const char *path, char *buf, int buf_size) {
    if (!path || !buf || buf_size <= 0) return -1;

    FILE *f = fopen(path, "rb");
    if (!f) return -1;

    size_t items_read = fread(buf, 1, (size_t)(buf_size - 1), f);
    if (ferror(f)) {
        fclose(f);
        return -1;
    }
    // ファイルがバッファより大きい場合、切り捨てが発生したことを示す
    if (!feof(f)) {
        fclose(f);
        return -2;
    }
    fclose(f);

    buf[items_read] = '\0';
    return (int)items_read;
}
