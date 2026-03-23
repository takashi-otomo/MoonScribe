/**
 * prototype.ts — libmoonscribe.dylib Bun FFI 動作検証スクリプト
 *
 * 前提条件:
 *   1. bun をインストール: https://bun.sh
 *   2. dylib をビルド: moon build --target native src/exports_main
 *
 * 実行方法:
 *   bun run bun/prototype.ts
 *
 * Issue #55: MoonBit コアのライブラリ化 (.dylib エクスポート) [Phase 1]
 */

import { dlopen, FFIType, CString, suffix } from "bun:ffi";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

// dylib のパス（デバッグビルド成果物）
const LIB_PATH = resolve(
  "_build/native/debug/build/src/exports_main/exports_main.exe"
);

console.log(`Loading: ${LIB_PATH}\n`);

// libmoonscribe.dylib を dlopen
const lib = dlopen(LIB_PATH, {
  // MoonBit ランタイム初期化（最初に一度だけ呼ぶ）
  moonscribe_init: {
    args: [],
    returns: FFIType.void,
  },

  // Markdown → HTML 変換
  moonscribe_parse_md: {
    args: [FFIType.cstring],
    returns: FFIType.cstring,
  },

  // ファイル読み込み（同期）
  moonscribe_read: {
    args: [FFIType.cstring],
    returns: FFIType.cstring,
  },

  // ファイル書き込み（同期）
  // 戻り値: 0 = 成功, 1 = 失敗
  moonscribe_write: {
    args: [FFIType.cstring, FFIType.cstring],
    returns: FFIType.i32,
  },
});

const { moonscribe_init, moonscribe_parse_md, moonscribe_read, moonscribe_write } =
  lib.symbols;

// ============================================================
// ランタイム初期化
// ============================================================
moonscribe_init();
console.log("MoonBit runtime initialized.\n");

// ============================================================
// 1. parse_markdown の動作検証
// ============================================================
console.log("=== moonscribe_parse_md ===");

const tests = [
  { input: "# Hello", expected: "<h1>Hello</h1>" },
  { input: "**bold** text", expected: "<p><strong>bold</strong> text</p>" },
  { input: "", expected: "" },
  {
    input: "- item 1\n- item 2",
    expected: "<ul><li>item 1</li><li>item 2</li></ul>",
  },
];

let passed = 0;
for (const { input, expected } of tests) {
  const result = moonscribe_parse_md(input);
  const ok = result === expected;
  console.log(`  [${ok ? "PASS" : "FAIL"}] "${input}" => "${result}"`);
  if (!ok) {
    console.log(`         expected: "${expected}"`);
  }
  if (ok) passed++;
}
console.log(`  ${passed}/${tests.length} passed\n`);

// ============================================================
// 2. write / read の動作検証
// ============================================================
console.log("=== moonscribe_write / moonscribe_read ===");

const tmpPath = "/tmp/moonscribe_prototype_test.md";
const content = "# Test\n\nHello from MoonBit FFI!";

const writeResult = moonscribe_write(tmpPath, content);
if (writeResult === 0) {
  console.log(`  [PASS] write to ${tmpPath}`);
  const readResult = moonscribe_read(tmpPath);
  const readOk = readResult === content;
  console.log(`  [${readOk ? "PASS" : "FAIL"}] read: "${readResult}"`);
  if (!readOk) {
    console.log(`         expected: "${content}"`);
  }
} else {
  console.log(`  [FAIL] write failed (code: ${writeResult})`);
}

// ============================================================
// クリーンアップ
// ============================================================
lib.close();
console.log("\nDone.");
