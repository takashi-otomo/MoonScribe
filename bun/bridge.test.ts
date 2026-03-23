/**
 * bridge.test.ts — bun/bridge.ts のインターフェーステスト
 *
 * Issue #56: Electrobun プロジェクトのセットアップ [Phase 2]
 *
 * TDD RED フェーズ: bridge.ts / package.json が存在しないためこれらのテストは失敗する。
 * Flow 03 で実装して GREEN にする。
 *
 * テスト対象 DoD:
 *   - bridge.ts のスタブが存在し onSave / onOpenFile をエクスポートする
 *   - package.json の scripts に lint / format / typecheck が定義されている
 *
 * 注意: DoDの「ウィンドウ起動」「make check」は手動/CI 検証領域のため自動テスト対象外。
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
