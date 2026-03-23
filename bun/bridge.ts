/**
 * bridge.ts — MoonBit FFI バインディング
 *
 * Issue #57: IPC ブリッジの再構築 (Electrobun IPC) [Phase 3]
 *
 * libmoonscribe.dylib を bun:ffi で呼び出す薄いラッパー。
 * ビジネスロジックを持たず、FFI 呼び出しと戻り値のラップのみを担う。
 *
 * エクスポート関数:
 *   onSave(filePath, content)    → { success: boolean }
 *   onOpenFile(filePath)         → { success: boolean, content: string }
 *   onParseMarkdown(src)         → { html: string }
 *   onShowOpenPanel()            → { success: boolean, path: string }
 *   onShowSavePanel()            → { success: boolean, path: string }
 *
 * IPC イベント (JS → Bun):
 *   - saveFile:       onSave() FFI 呼び出し
 *   - openFileDialog: onShowOpenPanel() + onOpenFile() FFI 呼び出し
 *   - saveAs:         onShowSavePanel() + onSave() FFI 呼び出し
 *   - newDocument:    新規ドキュメント作成
 *   - parseMarkdown:  onParseMarkdown() FFI 呼び出し
 *
 * IPC イベント (Bun → JS):
 *   - initialContent:     起動時ファイル内容 + ファイルパス
 *   - saveResponse:       保存結果（success + message）
 *   - fileContent:        ダイアログで開いたファイル内容 + パス（空 filePath = キャンセル）
 *   - saveAsResponse:     別名保存結果（success + path）
 *   - newDocumentResponse: 新規ドキュメント完了通知
 *
 * dialog.m の C API シグネチャ:
 *   int moonscribe_open_panel(char *buf, int buf_size)
 *   int moonscribe_save_panel(char *buf, int buf_size)
 *   → バッファ渡し。戻り値 = 書き込んだバイト数（キャンセル時 -1）
 */
import { dlopen, FFIType } from "bun:ffi";
import { resolve } from "path";
import { existsSync } from "fs";

const PATH_BUF_SIZE = 4096;

// dylib パス（プロジェクトルート dist/ に配置）
const LIB_PATH = resolve(
  new URL("../dist/libmoonscribe.dylib", import.meta.url).pathname,
);

const lib = dlopen(LIB_PATH, {
  moonscribe_init: {
    args: [],
    returns: FFIType.void,
  },
  moonscribe_parse_md: {
    args: [FFIType.cstring],
    returns: FFIType.cstring,
  },
  moonscribe_read: {
    args: [FFIType.cstring],
    returns: FFIType.cstring,
  },
  moonscribe_write: {
    args: [FFIType.cstring, FFIType.cstring],
    returns: FFIType.i32,
  },
  // dialog.m: int moonscribe_open_panel(char *buf, int buf_size)
  moonscribe_open_panel: {
    args: [FFIType.ptr, FFIType.i32],
    returns: FFIType.i32,
  },
  // dialog.m: int moonscribe_save_panel(char *buf, int buf_size)
  moonscribe_save_panel: {
    args: [FFIType.ptr, FFIType.i32],
    returns: FFIType.i32,
  },
});

// MoonBit ランタイム初期化（モジュールロード時に一度だけ実行）
lib.symbols.moonscribe_init();

const {
  moonscribe_parse_md,
  moonscribe_read,
  moonscribe_write,
  moonscribe_open_panel,
  moonscribe_save_panel,
} = lib.symbols;

/**
 * ファイル保存ハンドラ — write_file() FFI 呼び出し
 *
 * @param filePath - 保存先ファイルパス（空文字は即 false）
 * @param content  - 保存するコンテンツ
 * @returns { success: boolean }
 *
 * セキュリティ注意: filePath は Bun 側で保持するオープン済みパスと突き合わせ検証すること。
 */
export function onSave(filePath: string, content: string): { success: boolean } {
  if (!filePath) return { success: false };
  const result = moonscribe_write(filePath, content) as number;
  return { success: result === 0 };
}

/**
 * ファイル読み込みハンドラ — read_file() FFI 呼び出し
 *
 * @param filePath - 読み込むファイルパス（空文字は即 false）
 * @returns { success: boolean, content: string }
 *          エラー時は content が空文字
 */
export function onOpenFile(filePath: string): { success: boolean; content: string } {
  if (!filePath) return { success: false, content: "" };
  // existsSync で先にファイル存在確認（FFI は空ファイルとエラーを区別できないため）
  if (!existsSync(filePath)) return { success: false, content: "" };
  const content = (moonscribe_read(filePath) as string | null) ?? "";
  return { success: true, content };
}

/**
 * Markdown パースハンドラ — parse_markdown() FFI 呼び出し
 *
 * 注意: ライブプレビューは速度優先で JS パーサー (preview.js) を使用する。
 * この関数はファイル読み込み時・保存時の完全変換にのみ使用する。
 *
 * @param src - パース対象の Markdown 文字列
 * @returns { html: string }
 */
export function onParseMarkdown(src: string): { html: string } {
  const html = (moonscribe_parse_md(src) as string | null) ?? "";
  return { html };
}

/**
 * ファイル選択ダイアログ表示 — NSOpenPanel
 * dialog.m: int moonscribe_open_panel(char *buf, int buf_size)
 *
 * @returns { success: boolean, path: string }
 *          キャンセル時は success: false, path: ""
 */
export function onShowOpenPanel(): { success: boolean; path: string } {
  const buf = Buffer.alloc(PATH_BUF_SIZE);
  const len = moonscribe_open_panel(buf, PATH_BUF_SIZE) as number;
  if (len < 0) return { success: false, path: "" };
  return { success: true, path: buf.toString("utf8", 0, len) };
}

/**
 * 別名保存ダイアログ表示 — NSSavePanel
 * dialog.m: int moonscribe_save_panel(char *buf, int buf_size)
 *
 * @returns { success: boolean, path: string }
 *          キャンセル時は success: false, path: ""
 */
export function onShowSavePanel(): { success: boolean; path: string } {
  const buf = Buffer.alloc(PATH_BUF_SIZE);
  const len = moonscribe_save_panel(buf, PATH_BUF_SIZE) as number;
  if (len < 0) return { success: false, path: "" };
  return { success: true, path: buf.toString("utf8", 0, len) };
}
