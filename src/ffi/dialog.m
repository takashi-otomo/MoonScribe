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
#include <stdio.h>
#include <string.h>

/*
 * moonscribe_open_panel: NSOpenPanel を表示してユーザーが選択したパスを buf に書き込む。
 * 戻り値: 書き込んだバイト数（パスの長さ）、キャンセル時は -1
 */
int moonscribe_open_panel(char *buf, int buf_size) {
    if (!buf || buf_size <= 0) return -1;
    buf[0] = '\0';

    @autoreleasepool {
        NSOpenPanel *panel = [NSOpenPanel openPanel];
        panel.canChooseFiles = YES;
        panel.canChooseDirectories = NO;
        panel.allowsMultipleSelection = NO;
        panel.title = @"ファイルを開く";

        NSModalResponse response = [panel runModal];
        if (response == NSModalResponseOK && panel.URL != nil) {
            const char *utf8 = [panel.URL.path UTF8String];
            if (utf8) {
                strncpy(buf, utf8, (size_t)(buf_size - 1));
                buf[buf_size - 1] = '\0';
                return (int)strlen(buf);
            }
        }
    }
    return -1;
}

/*
 * moonscribe_save_panel: NSSavePanel を表示してユーザーが指定したパスを buf に書き込む。
 * 戻り値: 書き込んだバイト数（パスの長さ）、キャンセル時は -1
 */
int moonscribe_save_panel(char *buf, int buf_size) {
    if (!buf || buf_size <= 0) return -1;
    buf[0] = '\0';

    @autoreleasepool {
        NSSavePanel *panel = [NSSavePanel savePanel];
        panel.title = @"別名で保存";
        panel.nameFieldLabel = @"保存名:";

        NSModalResponse response = [panel runModal];
        if (response == NSModalResponseOK && panel.URL != nil) {
            const char *utf8 = [panel.URL.path UTF8String];
            if (utf8) {
                strncpy(buf, utf8, (size_t)(buf_size - 1));
                buf[buf_size - 1] = '\0';
                return (int)strlen(buf);
            }
        }
    }
    return -1;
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

    int read = (int)fread(buf, 1, (size_t)(buf_size - 1), f);
    fclose(f);

    if (read < 0) return -1;
    buf[read] = '\0';
    return read;
}
