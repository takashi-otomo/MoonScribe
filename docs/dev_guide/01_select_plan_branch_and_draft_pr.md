# 01: Issue選定 → 計画作成 → ブランチ作成/ドラフトPR

> **⚠️ 必須ルール（CLAUDE.md準拠）**
> - PR本文には **Issue の DoD（完了の定義）を必ず転記**
> - PR本文には **受け入れ基準（検証コマンド）を必ず記載**
> - ブランチ命名: `feat/issue-<番号>-<短い説明>` / `fix/...` / `docs/...`
> - **MoonScribe 実装順序**を計画に反映: `src/lib` → `src/ffi` → `src/main` → `web`

> **🤖 主担当**: アーキテクト（計画作成・レビュー）

## 目的
- 正しい開始条件でタスクに着手し、依存未解決による手戻りを防ぐ
- 開発計画（スコープ/分割/完了条件/テスト方針）を明確化し、レビューを効率化

## 前提
- ドキュメント一式を把握していること
  - 要件定義: `docs/spec.md`
  - 設計: `docs/design.md`
  - CLAUDE.md: プロジェクトルート

## 完了条件（DoD）
- 対象 Issue を選定し、依存が解消されていることを確認
- Issue に自分を assign
- ブランチを作成し、初回 push を行う
- ドラフトPRを作成し、PR本文に「開発計画（必須）」を記載

## 手順

### 1) 対象選定（Issue）

```bash
gh issue list --state open --assignee ""
gh issue view <ISSUE_NUMBER>
```

- Issue 本文の `Depends on:` を確認
- 依存先が未完（Open）の場合は開始しない

### 2) 仕様理解
- `docs/spec.md` と `docs/design.md` の該当箇所を通読
- 不明点があれば着手前に確認する

### 3) 開発計画の作成（PR本文に転記）

```bash
gh issue view <ISSUE_NUMBER>
```

**PR本文に記載する内容:**
- **スコープ**: 何をやるか / やらないか
- **実装順序**: MoonScribe の実装レイヤー順
  1. `src/lib/` — Core logic（parser.mbt, fs.mbt 等）
  2. `src/ffi/` — FFI layer（webview.mbt 等）
  3. `src/main/` — Entry point（main.mbt）
  4. `web/` — Frontend（Vanilla JS/HTML/CSS）
- **完了条件（DoD）**: Issue の DoD をそのまま転記
- **受け入れ基準**: 検証コマンドを転記
- **テスト方針**: MoonBit テスト / JS テストのどちらに何を追加するか

**PR本文テンプレート:**
```markdown
## 開発計画（必須）

### スコープ
**やること:**
- [Issue記載の作業内容]

**やらないこと:**
- [スコープ外の項目]

### 実装順序
1. **src/lib/** — [対象ファイル]
2. **src/ffi/** — [対象ファイル]（FFI 変更がある場合）
3. **src/main/** — [対象ファイル]（エントリポイント変更がある場合）
4. **web/** — [対象ファイル]（フロントエンド変更がある場合）

### 完了条件（DoD）※Issue #XXX より転記
- [ ] [DoD項目1]
- [ ] [DoD項目2]

### 受け入れ基準（検証コマンド）
```bash
moon check
moon test
moon build
```

### テスト方針
- MoonBit: [対象モジュール]
- JS: [対象ファイル]（web/ 変更がある場合）

Refs #<ISSUE_NUMBER>
```

### 4) 担当割当

```bash
gh issue edit <ISSUE_NUMBER> --add-assignee @me
```

### 5) ブランチ作成

```bash
git checkout -b feat/issue-<番号>-<説明>
```

### 6) 初回コミットとブランチ push

```bash
git commit --allow-empty -m "feat: 初期コミット - Issue #<番号> 開発開始"
git push -u origin feat/issue-<番号>-<説明>
```

### 7) ドラフトPR作成

```bash
gh pr create --draft --title "feat: <タスク名>" --body "$(cat <<'EOF'
## 開発計画（必須）

### スコープ
**やること:**
- [記載]

**やらないこと:**
- [記載]

### 実装順序
1. src/lib/: [対象]
2. src/ffi/: [対象]（必要な場合）
3. src/main/: [対象]（必要な場合）
4. web/: [対象]（必要な場合）

### 完了条件（DoD）
- [ ] [DoD項目]

### 受け入れ基準
```bash
moon check && moon test && moon build
```

### テスト方針
- MoonBit: [対象]
- JS: [対象]

Refs #<ISSUE_NUMBER>
EOF
)"
```

### 8) Issue進捗書き込み

```bash
gh issue comment <ISSUE_NUMBER> --body "$(cat <<'EOF'
## Flow 01 完了: ブランチ作成・ドラフトPR

- PR: #<PR_NUMBER>
- ブランチ: `feat/issue-<番号>-<説明>`
- 開発計画をPR本文に記載済み

**次のステップ**: Flow 02（REDテスト作成）
EOF
)"
```

## よくある落とし穴
- 依存未解決のまま開始 → 後続タスクで手戻り
- 計画未整備で実装開始 → 範囲逸脱やレビュー遅延
- **`src/lib/` に FFI 依存を混入** → モジュール純粋性の違反
- **Issue の DoD 未転記** → マージ時に要件漏れが発覚

## 関連リンク
- 要件定義: `docs/spec.md`
- 設計: `docs/design.md`
- CLAUDE.md: 実行ルールと品質基準

---

## ✅ 最終チェックリスト

- [ ] 対象Issueは Open 状態
- [ ] 依存先はすべて Closed/Merged
- [ ] Issue の DoD を確認した
- [ ] Issue に assign 済み
- [ ] ブランチ作成（命名規約準拠）
- [ ] 初回コミット・プッシュ
- [ ] ドラフトPR作成
- [ ] **Issue の DoD をPR本文に転記した**
- [ ] **実装順序を明記した**
- [ ] `Refs #<番号>` を記載した
- [ ] `gh issue comment` でIssueに進捗コメントを書き込んだ
