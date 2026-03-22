# 05: WebView JS コードのユニットテストと成果物

> **⚠️ 必須ルール（CLAUDE.md準拠）**
> - JS テスト: `node --test web/tests/` で全パス
> - **テスト対象**: エディタロジック・プレビュー描画・Bridge通信・HTML サニタイズ
> - Issue の DoD を満たしていることを確認

> **🤖 主担当**: コーダー（JS テスト作成・実行）
> **補佐（必要に応じて）**: QA担当（テスト網羅性確認）

## 実行判定基準

### 実行が必要なケース
`web/` ディレクトリ配下のファイルに変更がある場合は **原則として実行する**。

```bash
# web/ 変更の検出
git diff --name-only origin/main...HEAD | grep '^web/'
```

### スキップ可能なケース
以下のすべてを満たす場合のみスキップ可能:
1. `web/` のファイルに変更がない
2. MoonBit 側の変更のみ（`src/` 配下）

## 完了条件（DoD）
- `web/tests/` 内のテストが追加/更新され、`node --test` で緑
- Issue 要件との整合: テストが Issue の DoD を満たしていることを確認

## 目的
- WebView 内の JS ロジックの回帰をテストで検知する
- Native ↔ Frontend 間の Bridge 通信の動作を保証する
- XSS（HTML インジェクション）等のセキュリティ問題を検出する

---

## テスト構成

### ディレクトリ構造

```
web/
├── editor.js           # エディタ（テキスト入力・カーソル管理）
├── preview.js          # Markdown プレビュー描画
├── bridge.js           # Native ↔ JS 通信ブリッジ
├── sanitize.js         # HTML サニタイズ
└── tests/
    ├── editor.test.js
    ├── preview.test.js
    ├── bridge.test.js
    └── sanitize.test.js
```

### JS テストの書き方

Node.js 組み込みテストランナー（`node:test`）を使用する。外部ライブラリ不要。

**基本パターン:**
```javascript
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

// テスト対象のモジュール
import { renderMarkdown } from '../preview.js';

describe('renderMarkdown', () => {
  test('h1 を <h1> タグに変換する', () => {
    // Given
    const input = '# Hello World';

    // When
    const result = renderMarkdown(input);

    // Then
    assert.ok(result.includes('<h1>Hello World</h1>'));
  });

  test('空文字の場合は空の文字列を返す', () => {
    assert.equal(renderMarkdown(''), '');
  });

  test('コードブロックを <pre><code> タグに変換する', () => {
    const input = '```\nconst x = 1;\n```';
    const result = renderMarkdown(input);
    assert.ok(result.includes('<pre>'));
    assert.ok(result.includes('<code>'));
  });
});
```

**サニタイズテスト例（sanitize.test.js）:**
```javascript
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeHtml } from '../sanitize.js';

describe('sanitizeHtml', () => {
  test('<script> タグを除去する', () => {
    const input = '<script>alert("xss")</script><p>text</p>';
    const result = sanitizeHtml(input);
    assert.ok(!result.includes('<script>'));
    assert.ok(result.includes('<p>text</p>'));
  });

  test('onclick 属性を除去する', () => {
    const input = '<button onclick="evil()">click</button>';
    const result = sanitizeHtml(input);
    assert.ok(!result.includes('onclick'));
  });

  test('通常の HTML タグは保持する', () => {
    const input = '<h1>Title</h1><p>Text</p>';
    const result = sanitizeHtml(input);
    assert.ok(result.includes('<h1>Title</h1>'));
    assert.ok(result.includes('<p>Text</p>'));
  });
});
```

**Bridge テスト例（bridge.test.js）:**
```javascript
import { test, describe, mock } from 'node:test';
import assert from 'node:assert/strict';

describe('Bridge', () => {
  test('setInitialContent: エディタにテキストをセットする', () => {
    // Given: ブラウザ環境をモック
    const mockEditor = { value: '' };
    globalThis.document = {
      getElementById: () => mockEditor,
    };

    // When
    setInitialContent('# Hello');

    // Then
    assert.equal(mockEditor.value, '# Hello');
  });
});
```

### テスト実行

```bash
# 全テスト実行
node --test web/tests/

# 特定ファイルのみ
node --test web/tests/sanitize.test.js

# ウォッチモード（開発中）
node --test --watch web/tests/
```

**期待結果:** `✓ [N tests]`

---

## テスト対象の優先順位

| 優先度 | テスト対象 | 理由 |
|--------|-----------|------|
| **HIGH** | `sanitize.js` — HTML サニタイズ | XSS 防止。レンダリング結果の安全性に直結 |
| **HIGH** | `preview.js` — Markdown → HTML 変換 | コアロジック。パースの正確性 |
| **MEDIUM** | `bridge.js` — Bridge 通信 | Native ↔ JS 間のデータフロー |
| **MEDIUM** | `editor.js` — エディタ操作 | テキスト操作・カーソル管理 |

---

### Issue進捗書き込み

```bash
gh issue comment <ISSUE_NUMBER> --body "$(cat <<'EOF'
## Flow 05 完了: JS テスト

- node --test web/tests/: 全N件パス
- テスト追加: sanitize N件 / preview N件 / bridge N件 / editor N件

**次のステップ**: Flow 06（レビュー依頼）
EOF
)"
```

## よくある落とし穴
- `document` / `window` 等のブラウザ API をモックせずにテストが通らない → `globalThis` でモック
- HTML サニタイズのテストを省略 → XSS 脆弱性を見逃す
- **Issue 要件との乖離** → DoD 未確認のままテスト作成
- **`preview.js` の Markdown 挙動を変更したのに `src/lib/parser.mbt` を更新しない（または逆）** → 両実装の乖離（PR #45 の教訓）
  - `preview.js` を変更した場合、`parser.mbt` の該当ロジックとの差異がないか必ず確認する
  - 差異がある場合は同一 PR で両ファイルを同期すること
- **`preview.js` / `sanitize.js` を変更したのに `web_html()` inline JS を更新しない（または逆）** → WebView 実行時とテスト時で異なる挙動（Issue #50 の教訓）
  - `web/preview.js` または `web/sanitize.js` を変更した場合、`src/main/main.mbt` の `web_html()` 内 `renderMarkdown` / `sanitizeHtml` inline JS も同一 PR で更新すること

## 関連リンク
- CLAUDE.md: コマンド定義
- `docs/design.md`: JS Bridge の仕様

---

## ✅ 最終チェックリスト

- [ ] `web/` の変更がある場合、テストを追加/更新した
- [ ] `node --test web/tests/` で全テストパス
- [ ] `sanitize.js` の HTML サニタイズテストを含めた（web/ 変更時）
- [ ] **Issue 要件との照合**: テストが DoD を満たしていることを確認
- [ ] **parser.mbt パリティ確認**: `preview.js` の Markdown 変換ロジックを変更した場合、`src/lib/parser.mbt` との挙動差異がないか確認した
- [ ] **web_html() パリティ確認**: `preview.js` または `sanitize.js` を変更した場合、`src/main/main.mbt` の `web_html()` inline JS（`renderMarkdown`/`sanitizeHtml`）も同期した
- [ ] `gh issue comment` でIssueに進捗コメントを書き込んだ
