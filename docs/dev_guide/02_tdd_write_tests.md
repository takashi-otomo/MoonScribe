# 02: RED（失敗テスト）を書く — TDDの起点

> **⚠️ 必須ルール（CLAUDE.md準拠）**
>
> **MoonBit:**
> - テスト実行: `moon test [package]`
> - 型チェック: `moon check`
>
> **JavaScript (web/):**
> - テスト実行: `node --test web/tests/`
>
> **共通:**
> - **Issue の DoD に記載されたテスト要件をすべてカバー**

> **🤖 主担当**: QA担当（テスト設計・実装）

## 目的
- 受入基準（Given-When-Then）をテストで具体化し、仕様の曖昧さを排除
- 実装前に期待結果を固定し、最小実装で到達すべきゴールを明確化

## 完了条件（DoD）
- 追加したテストが現状では失敗する（RED）ことを確認
- 受入基準がテスト名/説明/期待で明瞭に表現されている

## 手順

### 1) テスト層の選定

| テスト層 | 対象 | コマンド |
|---------|------|---------|
| **MoonBit Unit** | `src/lib/` のロジック（parser, fs） | `moon test src/lib` |
| **MoonBit Integration** | `src/main/` の起動フロー | `moon test src/main` |
| **JS Unit** | `web/` の JS コード | `node --test web/tests/` |

### 2) Issue の DoD からテスト要件を抽出

```bash
gh issue view <ISSUE_NUMBER>
```

**テスト要件抽出例:**
```markdown
| DoD項目 | テスト種別 | テストファイル |
|---------|-----------|---------------|
| Markdown 見出しを正しくパースする | MoonBit Unit | src/lib/parser_test.mbt |
| ファイルパスが存在しない場合エラーを返す | MoonBit Unit | src/lib/fs_test.mbt |
| プレビューの HTML がサニタイズされる | JS Unit | web/tests/preview.test.js |
```

### 3) 受入基準の定義（Given-When-Then）

### 4) テストファイル構造

#### MoonBit テスト

MoonBit のテストはパッケージ内に `*_test.mbt` として配置する。

```
src/
├── lib/
│   ├── parser.mbt
│   ├── parser_test.mbt      ← parser のテスト
│   ├── fs.mbt
│   ├── fs_test.mbt          ← fs のテスト
│   └── moon.pkg.json
├── ffi/
│   ├── webview.mbt
│   ├── webview_test.mbt     ← FFI ラッパーのテスト（モック利用）
│   └── moon.pkg.json
└── main/
    ├── main.mbt
    ├── main_test.mbt        ← 起動フローのテスト
    └── moon.pkg.json
```

**MoonBit テスト例（parser_test.mbt）:**
```moonbit
test "parse heading: h1 を正しくパースする" {
  // Given
  let input = "# Hello"

  // When
  let result = parse_heading(input)

  // Then
  assert_eq!(result, Some(Heading::{ level: 1, text: "Hello" }))
}

test "parse heading: h1 でない場合 None を返す" {
  // Given
  let input = "Hello"

  // When
  let result = parse_heading(input)

  // Then
  assert_eq!(result, None)
}
```

**MoonBit エラーテスト例（fs_test.mbt）:**
```moonbit
test "read_file: 存在しないパスはエラーを返す" {
  // Given
  let path = "/nonexistent/path.md"

  // When / Then
  let result = read_file(path)
  assert!(result.is_err())
}
```

#### JavaScript テスト（web/tests/）

Node.js 組み込みテストランナー（`node:test`）を使用する。

```
web/
├── editor.js
├── preview.js
├── bridge.js
└── tests/
    ├── editor.test.js
    ├── preview.test.js
    └── bridge.test.js
```

**JS テスト例（preview.test.js）:**
```javascript
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown, sanitizeHtml } from '../preview.js';

test('renderMarkdown: h1 を <h1> タグに変換する', () => {
  // Given
  const input = '# Hello';

  // When
  const result = renderMarkdown(input);

  // Then
  assert.ok(result.includes('<h1>Hello</h1>'));
});

test('sanitizeHtml: <script> タグを除去する', () => {
  // Given
  const input = '<script>alert("xss")</script><p>text</p>';

  // When
  const result = sanitizeHtml(input);

  // Then
  assert.ok(!result.includes('<script>'));
  assert.ok(result.includes('<p>text</p>'));
});
```

### 5) テスト実行（RED確認）

```bash
# MoonBit テスト
moon test src/lib
moon test src/main

# JS テスト
node --test web/tests/

# 全体確認
moon test
```

**期待結果:** テストが失敗する（RED状態）

### 6) Issue進捗書き込み

```bash
gh issue comment <ISSUE_NUMBER> --body "$(cat <<'EOF'
## Flow 02 完了: REDテスト作成

- 新規テスト（MoonBit）: N件
- 新規テスト（JS）: N件
- RED確認: テストが失敗することを確認済み

**次のステップ**: Flow 03（GREEN実装）
EOF
)"
```

## よくある落とし穴
- 複数要件を一度にテスト → 失敗原因の切り分けが困難
- **Issue の DoD 未確認** → テスト網羅性不足
- テスト名が曖昧 → RED/GREEN の意図が不明確

## テストの命名規則

| 対象ファイル | テストファイル |
|------------|-------------|
| `src/lib/parser.mbt` | `src/lib/parser_test.mbt` |
| `src/lib/fs.mbt` | `src/lib/fs_test.mbt` |
| `src/ffi/webview.mbt` | `src/ffi/webview_test.mbt` |
| `web/preview.js` | `web/tests/preview.test.js` |
| `web/editor.js` | `web/tests/editor.test.js` |

---

## ✅ 最終チェックリスト

- [ ] Issue の DoD を確認した
- [ ] DoD の各項目に対応するテストを作成した
- [ ] テスト名が意図を明確に表現している
- [ ] RED を確認（少なくとも1件は失敗）
- [ ] `gh issue comment` でIssueに進捗コメントを書き込んだ
