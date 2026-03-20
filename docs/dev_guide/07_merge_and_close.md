# 07: マージとクローズ（Done への遷移）

> **⚠️ 必須ルール（CLAUDE.md準拠）**
> - マージ前に **Issue の DoD を満たしていることを最終確認**
> - **gemini-code-assist レビュー完了** が必須
> - テスト: `moon test` / `node --test web/tests/` で全パス

> **🤖 主担当**: アーキテクト（DoD最終確認・マージ条件検証）
> **補佐（必要時）**: QA担当（最終テスト確認）

## 目的
- 安全にマージし、タスクを確実に完了状態へ遷移
- 追跡可能な形でIssueをクローズ

## 完了条件（DoD）
- **Issue の DoD の全項目を満たしていることを確認**
- **gemini-code-assist レビューが完了していること**
- ローカル検証（moon check/test/build）がすべて成功
- マージ後、Issueが Close

## 手順

### 1) マージ可能条件の確認

```bash
# 型チェック・静的解析
moon check

# テスト
moon test

# ビルド
moon build

# JS テスト（web/ 変更がある場合）
node --test web/tests/
```

```bash
# gemini-code-assist レビュー完了確認
gh pr view <PR_NUMBER> --comments | grep "問題ありません"

# Issue DoD 最終確認
gh issue view <ISSUE_NUMBER>
```

### 2) マージ実行条件（すべてYES必須）

- [ ] **Issue の DoD を満たしている**
- [ ] **gemini-code-assist レビュー完了**（「問題ありません」または全指摘対応済み）
- [ ] **ローカル検証（moon check/test/build）すべて通過**
- [ ] **未解決のレビュースレッドが0件**

### 3) マージ実行

```bash
gh pr merge <PR_NUMBER> --squash --body "closes #<ISSUE_NUMBER>"
```

### 4) クローズ確認

```bash
gh issue view <ISSUE_NUMBER> --json state
# 期待: {"state": "CLOSED"}
```

### 5) ローカルブランチのクリーンアップ

```bash
git checkout main
git pull
git branch -d feat/issue-<番号>-<説明>
```

### 6) Issue進捗書き込み

```bash
gh issue comment <ISSUE_NUMBER> --body "$(cat <<'EOF'
## Flow 07 完了: マージ・クローズ

- PR: #<PR_NUMBER> → squash merge 完了
- DoD: 全項目確認済み
- moon test: 全N件パス
- レビュー: gemini-code-assist 完了（未解決 0件）

**ステータス**: ✅ 完了
EOF
)"
```

---

## チェックリスト

### Issue DoD 確認
- [ ] **Issue の DoD を確認した**
- [ ] **DoD の全項目を満たしている**

### マージ前確認
- [ ] **gemini-code-assist レビュー完了**
- [ ] `moon check` エラー0件
- [ ] `moon test` 全パス
- [ ] `moon build` 成功
- [ ] `node --test web/tests/` 全パス（web/ 変更がある場合）

### マージ実行
- [ ] Squash でマージ実行
- [ ] `closes #<issue>` 記載

### 完了確認
- [ ] Issue が CLOSED 状態
- [ ] ローカルブランチ削除
- [ ] `gh issue comment` で完了報告コメントを書き込んだ

## よくある落とし穴
- ローカル検証未達での強行マージ → 回帰/不安定化
- **gemini-code-assist レビュー不完全でのマージ** → 品質問題の見逃し
- **Issue DoD の未確認** → 要件漏れがマージ後に発覚

## 関連リンク
- **レビュー対応詳細**: [06_review_and_updates.md](06_review_and_updates.md)
- **レビュー詳細ガイド**: [99_review_process.md](99_review_process.md)
