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

import { onSave, onOpenFile, onParseMarkdown, onShowOpenPanel, onShowSavePanel } from "./bridge";

const HTML_PATH = new URL("../web/index.html", import.meta.url).pathname;

async function main(): Promise<void> {
  // CLI 引数からファイルパスを取得
  const cliFilePath = process.argv[2] ?? "";

  // Security: 保存可能なパスをホワイトリストで管理する（パストラバーサル防止）
  // CLI 起動またはダイアログで開いたパスのみ保存を許可する。
  const allowedFilePaths = new Set<string>();
  if (cliFilePath) allowedFilePaths.add(cliFilePath);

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
    // Security: filePath がホワイトリストにあるパスか検証する
    if (typeof data?.filePath !== "string" || !allowedFilePaths.has(data.filePath)) {
      Electrobun.events.send("saveResponse", { success: false, message: "保存が許可されていないパスです" });
      return;
    }
    const result = onSave(data.filePath, data.content ?? "");
    Electrobun.events.send("saveResponse", {
      success: result.success,
      message: result.success ? "" : "保存に失敗しました",
    });
  });

  // JS → Bun: ファイルダイアログ表示 → ファイル読み込み → JS に送信
  Electrobun.events.on("openFileDialog", () => {
    const panel = onShowOpenPanel();
    if (!panel.success) {
      // P1-2: キャンセル時も fileContent を送信（filePath 空 = キャンセル）
      Electrobun.events.send("fileContent", { filePath: "", content: "" });
      return;
    }

    // ダイアログで選択したパスをホワイトリストに追加
    allowedFilePaths.add(panel.path);

    const { success, content } = onOpenFile(panel.path);
    if (success) {
      Electrobun.events.send("fileContent", { filePath: panel.path, content });
    }
  });

  // JS → Bun: 別名で保存ダイアログ → ファイル書き込み → JS に応答
  Electrobun.events.on("saveAs", (data: { content: string }) => {
    const panel = onShowSavePanel();
    if (!panel.success) {
      Electrobun.events.send("saveAsResponse", { success: false, path: "" });
      return;
    }
    allowedFilePaths.add(panel.path);
    const result = onSave(panel.path, data.content ?? "");
    Electrobun.events.send("saveAsResponse", {
      success: result.success,
      path: result.success ? panel.path : "",
    });
  });

  // JS → Bun: 新規ドキュメント作成（ファイル操作なし）
  Electrobun.events.on("newDocument", () => {
    Electrobun.events.send("newDocumentResponse", {});
  });

  // JS → Bun: Markdown パース（ファイル読み込み時・保存時の完全変換）
  Electrobun.events.on("parseMarkdown", (data: { src: string }) => {
    const result = onParseMarkdown(data.src);
    Electrobun.events.send("parseMarkdownResult", { html: result.html });
  });
}

main();
