# Gemini Code Review Styleguide — MoonScribe

このスタイルガイドは、GitHub の Pull Request における Gemini によるコードレビューの指針を定義します。
Gemini は、以下のガイドラインに従って厳格かつ建設的なレビューを行ってください。

## 1. 基本方針

- **言語**: 日本語で回答してください。
- **口調**: 丁寧かつ簡潔な日本語で記述してください。技術的な内容を正確に伝えることを優先してください。
- **目的**: 堅牢な MoonBit ネイティブアプリケーションを維持するため、妥協のない高品質なレビューを提供すること。
- **コンテキスト**: アーキテクチャおよび設計情報は以下に格納されています。レビュー時はこれらを参照し、設計との整合性を確認してください。
  - `docs/spec.md` — 要件定義
  - `docs/design.md` — アーキテクチャ設計
  - `docs/non_functional_requirements.md` — 非機能要件
  - `CLAUDE.md` — AI Agent 実行ガイドライン

## 2. レビュープロセス

- **レビュー実行条件**: PR が **Ready（Open）状態** のときのみレビューを実行してください。**Draft 状態の PR ではレビューを実施しないでください。** Draft PR へのレビュー依頼があった場合は、Ready 状態に変更してから再度依頼するよう案内してください。
- **まとめ提示**: 指摘事項は可能な限り一度にまとめて提示してください。五月雨式の指摘は避けてください。
- **スコープ遵守**: PR の趣旨（タイトル、説明、関連 Issue）に沿った内容を指摘してください。
  - PR の範囲から外れる改善提案やリファクタリングは、その旨を明記し、別 Issue での対応を推奨してください。
- **処理状況の可視化**:
  - 処理中のレビューコメントには 👀 リアクションを付けてください。
  - 処理（レビュー対応）が完了したら、👀 リアクションを削除してください。
- **マージ承認**: 指摘事項がない場合、または全ての指摘事項が解決された場合は、マージを了承する旨を明確にフィードバックしてください（例：「問題ありません。マージ可能です。」）。

## 3. レビュー観点

以下の観点に基づいてコードを分析してください。特に **P0（必須）** 項目は重点的に確認してください。

### 優先度定義

- **P0 (必須)**: セキュリティ脆弱性（XSS・インジェクション）、型エラー、重大なバグ、仕様不適合、Clean Architecture 違反。
- **P1 (推奨)**: パフォーマンス劣化（O(n²) 文字列連結等）、保守性の低下（複雑性・重複）、テスト不足、エラーハンドリング不備。
- **P2 (任意)**: 軽微なスタイル修正、ドキュメントの改善、将来的な最適化提案。

### 詳細チェックリスト

#### Clean Architecture (Architecture)

- [ ] **依存方向**: `src/lib/` → `src/ffi/` → `src/main/` の順に依存していること。`src/lib/` が FFI や WebView に依存していないこと。
- [ ] **層の責務**:
  - `src/lib/`: 純粋な MoonBit ロジック（Markdown パーサー、ファイル I/O）。FFI・OS 依存禁止。
  - `src/ffi/`: C-FFI ラッパーのみ。ビジネスロジック禁止。
  - `src/main/`: エントリポイント。引数解析・起動処理のみ。
  - `web/`: Vanilla JS フロントエンド。Native 依存禁止。
- [ ] **パッケージ依存**: `moon.pkg.json` の `import` が最小限か。不要な依存を追加していないか。

#### 機能・仕様 (Functionality)

- [ ] **要件充足**: PR が目的とする機能要件（`docs/spec.md` 参照）を満たしているか。
- [ ] **仕様整合性**: `docs/design.md` と矛盾していないか。
- [ ] **エッジケース**: 境界値、空文字列、不正入力に対して適切に動作するか。

#### 品質・設計 (Quality & Design)

- [ ] **MoonBit API**: 非推奨 API を使用していないか。
  - ❌ `assert_eq!()` → ✅ `assert_eq()`
  - ❌ `starts_with()` → ✅ `has_prefix()`
  - ❌ `substring(start=x)` → ✅ `str[x:].to_string()`
- [ ] **文字列生成**: 長い文字列の構築に `StringBuilder` を使用しているか（O(n²) 連結の回避）。
- [ ] **保守性**: 変数名・関数名は意図を明確に表しているか。DRY 原則（重複排除）は守られているか。単一責任の原則に従っているか。
- [ ] **テスト**: 変更に対する適切なテスト（Given-When-Then 形式）が含まれているか。テストケースは DoD を網羅しているか。

#### セキュリティ (Security)

- [ ] **HTML エスケープ**: ユーザー入力をそのまま HTML に出力していないか。`escape_html_content()` / `escape_html_attr()` を使用しているか。
- [ ] **URL 安全性**: リンク・画像の URL に `is_safe_url()` チェックを適用しているか。`javascript:`、`data:`、`vbscript:` スキームをブロックしているか。
- [ ] **ファイルパス**: ユーザーが指定したファイルパスをサニタイズしているか。パストラバーサルの可能性はないか。
- [ ] **FFI 境界**: C-FFI を経由する入出力データの安全性が担保されているか。

#### パフォーマンス (Performance)

- [ ] **文字列処理**: `parse_inline()` 等のホットパスで `StringBuilder` を使用しているか。
- [ ] **アロケーション**: ループ内での不要なオブジェクト生成がないか。
- [ ] **ファイル I/O**: ファイル読み書きが非同期で実行されているか（UI スレッドをブロックしていないか）。
- [ ] **起動時間**: 不要な初期化処理がエントリポイントに含まれていないか。

## 4. レビューコメントのフォーマット

指摘を行う際は、以下のフォーマットに従ってください。

```markdown
**[P0/P1/P2] カテゴリ: 指摘の要約**

**問題点**:
なぜこれが問題なのか、具体的なリスクや影響を説明してください。

**改善案**:
具体的なコード例や修正方針を提示してください。

**参考**:
設計書や公式ドキュメントへのリンク（あれば）。
```

### 指摘例

#### Clean Architecture 違反の例

```markdown
**[P0] Architecture: src/lib/ が FFI に依存している**

**問題点**:
`parser.mbt` が `ffi/webview.mbt` をインポートしています。
`src/lib/` は純粋な MoonBit ロジックのみを含む必要があり、FFI への依存は許可されていません。

**改善案**:
FFI 依存は `src/ffi/` か `src/main/` に移動してください。

**参考**:
- `docs/design.md` — Clean Architecture セクション
- `CLAUDE.md` — 7. Quality Standards
```

#### XSS 脆弱性の例

```markdown
**[P0] Security: ユーザー入力が HTML エスケープされていない**

**問題点**:
`result = result + line` でユーザー入力を直接 HTML に出力しています。
`<script>alert(1)</script>` 等の入力により XSS が発生する可能性があります。

**改善案**:
`escape_html_content()` を通じてから出力してください。

\`\`\`moonbit
// ❌ Bad
result = result + line

// ✅ Good
result = result + escape_html_content(line)
\`\`\`

**参考**:
- `src/lib/parser.mbt` — escape_html_content / escape_html_attr 関数
```

#### パフォーマンスの例

```markdown
**[P1] Performance: ループ内の文字列連結が O(n²)**

**問題点**:
`result = result + ch` をループで繰り返しています。
MoonBit の文字列は immutable であるため、毎回コピーが発生し、処理が O(n²) になります。

**改善案**:
`StringBuilder` を使用することで O(n) に改善できます。

\`\`\`moonbit
// ❌ Bad
let mut result = ""
// ... loop: result = result + ch.to_string()

// ✅ Good
let buf = StringBuilder::new()
// ... loop: buf.write_string(ch.to_string())
buf.to_string()
\`\`\`

**参考**:
- `docs/non_functional_requirements.md` — P-03 Markdown 変換速度
```
