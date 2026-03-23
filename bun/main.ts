/**
 * main.ts — Electrobun メインプロセス エントリポイント
 *
 * Phase 2: ウィンドウ生成と web/index.html ロードのみ。
 * ビジネスロジックは bridge.ts に委譲する。
 * Phase 3 (#57) で IPC ハンドラ・FFI 呼び出しをフル実装する。
 *
 * 実行方法:
 *   bun run bun/main.ts
 */

import { onSave, onOpenFile, onParseMarkdown } from "./bridge";

// --------------------------------------------------------
// Electrobun ウィンドウ設定
// --------------------------------------------------------

const HTML_PATH = new URL("../web/index.html", import.meta.url).pathname;

// TODO(Phase 3): Electrobun の正式 API に置き換える
// 参考: https://electrobun.dev
// 現在は Electrobun のセットアップ検証用スタブ。
async function main(): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { BrowserView } = await import("electrobun") as any;

  BrowserView.create({
    url: `file://${HTML_PATH}`,
    title: "MoonScribe",
    width: 1200,
    height: 800,
  });

  // IPC ハンドラ登録（Phase 3 でフル実装）
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { Electrobun } = await import("electrobun") as any;

  Electrobun.events.on("saveFile", (data: { filePath: string; content: string }) => {
    onSave(data.filePath, data.content);
  });

  Electrobun.events.on("openFileDialog", (data: { filePath: string }) => {
    onOpenFile(data.filePath ?? "");
  });

  Electrobun.events.on("parseMarkdown", (data: { src: string }) => {
    onParseMarkdown(data.src);
  });
}

main();
