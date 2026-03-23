/**
 * main.ts — Electrobun メインプロセス エントリポイント
 *
 * Issue #57: IPC ブリッジの再構築 (Electrobun IPC) [Phase 3]
 *
 * 処理フロー:
 *   1. CLI 引数 (process.argv[2]) からファイルパスを取得
 *   2. Electrobun ウィンドウを生成し web/index.html をロード
 *   3. ファイルパスがある場合は FFI で読み込み IPC "initialContent" を送信
 *   4. IPC ハンドラを登録（saveFile / openFileDialog / parseMarkdown）
 *
 * 実行方法:
 *   bun run bun/main.ts [file.md]
 */

import { onSave, onOpenFile, onParseMarkdown, onShowOpenPanel } from "./bridge";

const HTML_PATH = new URL("../web/index.html", import.meta.url).pathname;

async function main(): Promise<void> {
  // CLI 引数からファイルパスを取得
  const cliFilePath = process.argv[2] ?? "";

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { BrowserView, Electrobun } = await import("electrobun") as any;

  BrowserView.create({
    url: `file://${HTML_PATH}`,
    title: "MoonScribe",
    width: 1200,
    height: 800,
  });

  // CLI 引数でファイルが指定されている場合は起動時に読み込み JS に送信
  if (cliFilePath) {
    const { success, content } = onOpenFile(cliFilePath);
    if (success) {
      Electrobun.events.send("initialContent", { text: content, filePath: cliFilePath });
    }
  }

  // IPC ハンドラ登録 ─────────────────────────────────────────

  // JS → Bun: ファイル保存
  Electrobun.events.on("saveFile", (data: { filePath: string; content: string }) => {
    const result = onSave(data.filePath, data.content);
    Electrobun.events.send("saveResponse", {
      success: result.success,
      message: result.success ? "" : "保存に失敗しました",
    });
  });

  // JS → Bun: ファイルダイアログ表示 → ファイル読み込み → JS に送信
  Electrobun.events.on("openFileDialog", () => {
    const panel = onShowOpenPanel();
    if (!panel.success) return;

    const { success, content } = onOpenFile(panel.path);
    if (success) {
      Electrobun.events.send("fileContent", { filePath: panel.path, content });
    }
  });

  // JS → Bun: Markdown パース（ファイル読み込み時・保存時の完全変換）
  Electrobun.events.on("parseMarkdown", (data: { src: string }) => {
    const result = onParseMarkdown(data.src);
    Electrobun.events.send("parseMarkdownResult", { html: result.html });
  });
}

main();
