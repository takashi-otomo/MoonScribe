# 99: gemini-code-assist レビュープロセス

> **⚠️ 必須ルール（CLAUDE.md準拠）**
> - **🚨 丁寧なレビュー依頼を必ず行う**: 背景・変更概要・レビュー観点を明記（単なるメンション・`/gemini review` のみは絶対禁止）
> - **🚨 1コメント・1メンション原則**
> - レビュー完了判定: 「問題ありません」または指摘事項の投稿
> - **マージ前必須**: 未解決のレビュースレッドが0件であること

## クイックリファレンス

### レビュー依頼（必須フォーマット）

```bash
gh pr comment <PR_NUMBER> --body "$(cat <<'EOF'
@gemini-code-assist

## レビュー依頼

### 変更概要
- 実装内容: [例: Markdown パーサーの見出しパース実装]
- 関連Issue: #<ISSUE_NUMBER>
- 変更ファイル数: N件

### レビュー観点
- [ ] `src/lib/` が FFI・WebView に依存していないか
- [ ] テスタブルな実装になっているか
- [ ] エラーハンドリングが適切か
- [ ] HTML サニタイズが適切か（web/ 変更がある場合）

### 技術的な補足
- [実装で特に注意した点や設計意図]
EOF
)"
```

### ❌ 絶対禁止パターン

```
# 悪い例1: 単なるメンション
@gemini-code-assist

# 悪い例2: コマンドのみ
/gemini review

# 悪い例3: 雑な依頼
@gemini-code-assist レビューお願いします

# 悪い例4: 複数メンション
@gemini-code-assist 見てください
@gemini-code-assist 特にセキュリティを

# 悪い例5: 複数コメントに分割
（コメント1）@gemini-code-assist レビューお願いします
（コメント2）観点: モジュール設計
```

### 判定基準
- ✅ `「問題ありません」` → **マージ可能**
- ⚠️ 指摘事項あり → **対応必須**

### 優先度
| 優先度 | 対応 | 例 |
|--------|------|-----|
| **P0** | 必須 | セキュリティ脆弱性（XSS等）、型安全性、モジュール依存違反 |
| **P1** | 推奨 | 保守性、設計改善 |
| **P2** | 任意 | スタイル、ドキュメント |

---

## レビュー実行手順

### 1) PRをOpen状態にする

```bash
gh pr ready <PR_NUMBER>
```

### 2) 事前チェック（レビュー前に実行）

```bash
moon check    # 型チェック
moon test     # テスト
moon build    # ビルド確認
node --test web/tests/   # JS テスト（web/ 変更がある場合）
```

### 3) レビュー依頼を投稿

上記「必須フォーマット」を使用すること。

### 4) レビュー結果を確認

```bash
gh pr view <PR_NUMBER> --comments
```

### 5) 指摘対応（必要な場合）

```bash
git add src/
git commit -m "fix: resolve review feedback refs #<issue>"
git push

# 再レビュー依頼
gh pr comment <PR_NUMBER> --body "$(cat <<'EOF'
@gemini-code-assist

## 再レビュー依頼

### 対応内容
| 指摘 | 対応 |
|------|------|
| [指摘1] | [対応内容] |
EOF
)"
```

---

## MoonScribe 固有のチェックポイント

### 事前チェックコマンド

```bash
# src/lib/ の依存チェック（FFI依存があれば違反）
grep -rn "ffi\|webview\|@webview" src/lib/ --include="*.mbt"

# JS の innerHTML 使用チェック（サニタイズ漏れの可能性）
grep -rn "innerHTML" web/ --include="*.js"

# ハードコードされたファイルパス
grep -rn '"/Users\|/home\|C:\\' src/ --include="*.mbt"

# Markdown 実装 3点パリティ確認（Markdown 機能変更時）
# PR に parser.mbt / preview.js / sanitize.js / web_html() のいずれかの変更が含まれる場合に実行する
git diff origin/main...HEAD --name-only | grep -E 'src/lib/parser\.mbt|web/preview\.js|web/sanitize\.js|src/main/main\.mbt'
# → 以下の対応関係で片方のみ出力された場合は乖離リスクあり。もう一方への影響を確認すること
#   - src/lib/parser.mbt    ↔  web/preview.js
#   - web/preview.js        ↔  src/main/main.mbt (web_html() inline renderMarkdown)
#   - web/sanitize.js       ↔  src/main/main.mbt (web_html() inline sanitizeHtml)
```

### よくある指摘パターン

| パターン | 検出コマンド | 対処 |
|---------|-------------|------|
| `src/lib/` に FFI 依存 | `grep -rn "ffi\|webview" src/lib/` | 依存を削除・抽象化 |
| `innerHTML` のサニタイズ漏れ | `grep -rn "innerHTML" web/` | `sanitizeHtml()` 経由に変換 |
| ハードコードパス | `grep -rn '"/.*\.md"' src/` | 定数化・引数化 |
| エラー未処理 | `grep -rn "unwrap\|!" src/` | 明示的なエラーハンドリング |
| JS の `eval` 使用 | `grep -rn "eval(" web/` | 削除または安全な代替手段 |
| **`parser.mbt` ↔ `preview.js` の乖離** | `git diff origin/main...HEAD --name-only \| grep -E 'src/lib/parser\.mbt\|web/preview\.js'` | 片方のみ変更されている場合はもう一方も同期する（PR #45 の教訓） |
| **`preview.js` / `sanitize.js` ↔ `web_html()` inline JS の乖離** | `git diff origin/main...HEAD --name-only \| grep -E 'web/preview\.js\|web/sanitize\.js\|src/main/main\.mbt'` | `renderMarkdown`/`sanitizeHtml` の変更は `web_html()` inline JS も同期する（Issue #50 の教訓） |

---

## 指摘対応の判断フロー

```
指摘受領
    │
    ├─ PR スコープ内 → 【対応】修正 → 類似箇所も横展開 → 再レビュー
    │
    └─ スコープ外 → 【Issue化】類似Issue検索 → Issue作成 → PRコメントで説明
```

### 横展開対応の重要性

指摘された箇所だけでなく、**同様の問題が他にないか必ず確認すること**。

```bash
# 例: innerHTML のサニタイズ漏れを横展開検索
grep -rn "innerHTML" web/ --include="*.js"
```

再レビュー依頼時に横展開を明記する:
```markdown
| 指摘 | 対応 |
|------|------|
| [指摘内容] | 指摘箇所を修正。**他N箇所も同様に修正済み** |
```

### Issue化して見送る場合

1. 類似 Issue を検索（重複防止）:
   ```bash
   gh issue list --state open --search "<キーワード>"
   ```
2. 新規 Issue 作成（類似がない場合）:
   ```bash
   gh issue create \
     --title "refactor: [指摘内容の要約]" \
     --body "PR #<PR_NUMBER> のレビューで指摘（P1/P2）。PRスコープ外のため別Issue化。"
   ```
3. PRコメントで対応方針を説明

---

## チェックリスト

### レビュー依頼前
- [ ] `moon check` でエラーなし
- [ ] `moon test` で全パス
- [ ] `moon build` でビルド成功
- [ ] `node --test web/tests/` で全パス（web/ 変更がある場合）
- [ ] PRをOpen状態に変更
- [ ] **`parser.mbt` ↔ `preview.js` パリティ確認**: いずれかを変更したPRでは、もう一方への影響確認・同期を済ませた
- [ ] **`preview.js` / `sanitize.js` ↔ `web_html()` パリティ確認**: `renderMarkdown`/`sanitizeHtml` を変更したPRでは、`src/main/main.mbt` の `web_html()` inline JS も同期を済ませた

### レビュー依頼の品質
- [ ] 丁寧なレビュー依頼を行った
- [ ] 1コメントにまとめた
- [ ] メンションは1回のみ

### 指摘対応時
- [ ] 指摘の本質を理解した
- [ ] 類似箇所を検索し、横展開対応を行った

### レビュー完了後
- [ ] 「問題ありません」または全指摘対応完了
- [ ] 未解決スレッドが0件

---

## 関連リンク
- **レビュー対応**: [06_review_and_updates.md](06_review_and_updates.md)
- **マージ手順**: [07_merge_and_close.md](07_merge_and_close.md)
