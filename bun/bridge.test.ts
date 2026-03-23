/**
 * bridge.test.ts — bun/bridge.ts のインターフェーステスト
 *
 * Issue #56: Electrobun プロジェクトのセットアップ [Phase 2]
 * Issue #57: IPC ブリッジの再構築 (Electrobun IPC) [Phase 3]
 *
 * Phase 3 TDD RED フェーズ:
 *   onSave / onOpenFile / onParseMarkdown が現状 void を返すため、
 *   戻り値を期待するテストは失敗する。Flow 03 で FFI 実装して GREEN にする。
 *
 * テスト対象 DoD (#57):
 *   - onSave: write_file() FFI 呼び出しで { success: boolean } を返す
 *   - onOpenFile: read_file() FFI 呼び出しで { success: boolean, content: string } を返す
 *   - onParseMarkdown: parse_markdown() FFI 呼び出しで { html: string } を返す
 */
import { describe, test, expect } from "bun:test";

describe("bridge module", () => {
  test("bridge モジュールはデフォルトエクスポートを持たない", async () => {
    // Given: bridge.ts が名前付きエクスポートのみのスタブとして存在する
    // When: モジュールをインポートする
    const mod = await import("./bridge");
    // Then: デフォルトエクスポートは存在しない
    expect(mod.default).toBeUndefined();
  });

  test("bridge が onSave 関数をエクスポートする", async () => {
    // Given: bridge.ts が onSave ハンドラを持つ
    // When: onSave をインポートする
    const { onSave } = await import("./bridge");
    // Then: 関数として定義されている
    expect(typeof onSave).toBe("function");
  });

  test("bridge が onOpenFile 関数をエクスポートする", async () => {
    // Given: bridge.ts が onOpenFile ハンドラを持つ
    // When: onOpenFile をインポートする
    const { onOpenFile } = await import("./bridge");
    // Then: 関数として定義されている
    expect(typeof onOpenFile).toBe("function");
  });

  test("onSave はスタブとして呼び出し可能である", async () => {
    // Given: onSave がスタブ実装されている
    const { onSave } = await import("./bridge");
    // When: 任意の引数で呼び出す
    // Then: 例外を投げない（スタブとして安全に呼べる）
    expect(() => onSave("dummy-path", "dummy-content")).not.toThrow();
  });

  test("onOpenFile はスタブとして呼び出し可能である", async () => {
    // Given: onOpenFile がスタブ実装されている
    const { onOpenFile } = await import("./bridge");
    // When: 任意の引数で呼び出す
    // Then: 例外を投げない（スタブとして安全に呼べる）
    expect(() => onOpenFile("dummy-path")).not.toThrow();
  });
});

describe("package.json scripts", () => {
  test("package.json に lint / format / typecheck スクリプトが定義されている", async () => {
    // Given: bun/package.json が存在する
    const pkg = await import("./package.json");
    // When: scripts を参照する
    // Then: 必須スクリプトがすべて定義されている
    expect(typeof pkg.scripts?.lint).toBe("string");
    expect(typeof pkg.scripts?.format).toBe("string");
    expect(typeof pkg.scripts?.typecheck).toBe("string");
  });
});

// ============================================================
// Phase 3: FFI 実装インターフェーステスト (Issue #57)
// RED: 現状の stub は void を返すため以下のテストは失敗する
// ============================================================

describe("Phase 3: onSave — FFI 実装インターフェース", () => {
  test("onSave は { success: boolean } を返す（void でない）", async () => {
    // Given: onSave が FFI 経由で write_file() を呼び出す実装になっている
    const { onSave } = await import("./bridge");

    // When: ファイルパスとコンテンツで呼び出す
    const result = onSave("/tmp/test.md", "# Hello");

    // Then: 成否を表すオブジェクトを返す（void/undefined ではない）
    // P0-1 修正: クラッシュ回避のため typeof チェックを先に行う
    expect(result !== undefined && result !== null).toBe(true);
    expect(typeof (result as Record<string, unknown>)?.success).toBe("boolean");
  });

  test("onSave: 空パスに対して { success: false } を返す", async () => {
    // Given: 不正なパスを渡す
    const { onSave } = await import("./bridge");

    // When
    const result = onSave("", "content") as Record<string, unknown> | undefined;

    // Then: 失敗を示す（void でないかつ success が false）
    expect(result !== undefined && result !== null).toBe(true);
    expect(result?.success).toBe(false);
  });
});

describe("Phase 3: onOpenFile — FFI 実装インターフェース", () => {
  test("onOpenFile は { success: boolean, content: string } を返す（void でない）", async () => {
    // Given: onOpenFile が FFI 経由で read_file() を呼び出す実装になっている
    const { onOpenFile } = await import("./bridge");

    // When: 存在しないパスで呼び出す（エラーパスのテスト）
    const result = onOpenFile("/nonexistent/path.md") as Record<string, unknown> | undefined;

    // Then: 成否とコンテンツを含むオブジェクトを返す
    expect(result !== undefined && result !== null).toBe(true);
    expect(typeof result?.success).toBe("boolean");
    expect(typeof result?.content).toBe("string");
  });

  test("onOpenFile: 存在しないファイルは { success: false, content: '' } を返す", async () => {
    // Given: 存在しないパス
    const { onOpenFile } = await import("./bridge");

    // When
    const result = onOpenFile("/nonexistent/path.md") as Record<string, unknown> | undefined;

    // Then
    expect(result !== undefined && result !== null).toBe(true);
    expect(result?.success).toBe(false);
    expect(result?.content).toBe("");
  });
});

describe("Phase 3: onParseMarkdown — FFI 実装インターフェース", () => {
  test("onParseMarkdown は { html: string } を返す（void でない）", async () => {
    // Given: onParseMarkdown が FFI 経由で parse_markdown() を呼び出す実装になっている
    const { onParseMarkdown } = await import("./bridge");

    // When: Markdown テキストで呼び出す
    const result = onParseMarkdown("# Hello") as Record<string, unknown> | undefined;

    // Then: HTML 文字列を含むオブジェクトを返す
    expect(result !== undefined && result !== null).toBe(true);
    expect(typeof result?.html).toBe("string");
  });

  test("onParseMarkdown: h1 を <h1>Hello</h1> に変換する", async () => {
    // Given: h1 Markdown
    const { onParseMarkdown } = await import("./bridge");

    // When
    const result = onParseMarkdown("# Hello") as Record<string, unknown> | undefined;

    // Then: <h1>Hello</h1> を含む（P1-2 修正: 開閉タグまで検証）
    expect(result !== undefined && result !== null).toBe(true);
    expect(result?.html as string).toContain("<h1>Hello</h1>");
  });
});

// ---- DoD 1: CLI 引数起動フロー (P0-2 追加) ----------------------------------------
// bun/main.ts の責務: process.argv[2] からパスを取得し FFI で読み込み → IPC 送信
// Unit テストではなく、bridge.ts が期待するインターフェースを RED として記録する。

describe("Phase 3: CLI 引数起動 — initialContent IPC フロー (DoD 1)", () => {
  test("onOpenFile: 有効なファイルパスで { success: true, content: string } を返す", async () => {
    // Given: テスト用の実在ファイル（bun/package.json）
    const { onOpenFile } = await import("./bridge");

    // When: 実在パスで呼び出す
    const result = onOpenFile(
      new URL("./package.json", import.meta.url).pathname,
    ) as Record<string, unknown> | undefined;

    // Then: 成功し content が空でない
    // RED: 現状は void を返すため失敗する
    expect(result !== undefined && result !== null).toBe(true);
    expect(result?.success).toBe(true);
    expect(typeof result?.content).toBe("string");
    expect((result?.content as string).length).toBeGreaterThan(0);
  });
});
