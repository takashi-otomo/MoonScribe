# Dev Guide Directory

MoonScribe（MoonBit 製 macOS Markdown エディタ）の開発フロー（01-07）実行ガイドです。

## 📚 Core Dev Flow (01-07)

TDD に基づく開発プロセス。

| Step | File | Description |
|------|------|-------------|
| 01 | [01_select_plan_branch_and_draft_pr.md](01_select_plan_branch_and_draft_pr.md) | Issue選定→計画作成→ブランチ作成/ドラフトPR |
| 02 | [02_tdd_write_tests.md](02_tdd_write_tests.md) | RED（失敗テスト）を書く |
| 03 | [03_implement_and_commit.md](03_implement_and_commit.md) | 実装（GREEN→REFACTOR）と小さなコミット |
| 04 | [04_run_tests_and_push.md](04_run_tests_and_push.md) | ローカル検証（check/test）とプッシュ |
| 05 | [05_js_tests_and_artifacts.md](05_js_tests_and_artifacts.md) | WebView JS コードのユニットテストと成果物 |
| 06 | [06_review_and_updates.md](06_review_and_updates.md) | レビュー対応と追従 |
| 07 | [07_merge_and_close.md](07_merge_and_close.md) | マージとクローズ |

## 🤖 Agent Roles

| File | Description |
|------|-------------|
| [agent_roles.md](agent_roles.md) | エージェントロール定義（アーキテクト / コーダー / QA） |
| [agents_team.md](agents_team.md) | エージェントチーム運用ガイド |

エージェント定義ファイル: `.claude/agents/`（architect.md / coder.md / qa.md）

## 🔍 Review Process (99)

| Step | File | Description |
|------|------|-------------|
| 99 | [99_review_process.md](99_review_process.md) | gemini-code-assist レビュープロセス |

## 🛠️ 技術スタック

| カテゴリ | 技術 |
|---------|------|
| 言語 | MoonBit（ネイティブバックエンド） |
| プラットフォーム | macOS (Apple Silicon / Intel) |
| UI | WebView ハイブリッド（justjavac/moonbit-webview） |
| フロントエンド | Vanilla JS / HTML / CSS |
| ビルド | moon build |
| テスト（Native） | moon test |
| テスト（JS） | node --test |
| 型チェック | moon check |

## 📖 開発フローの概要

### 1. Issue選定・計画 (Flow 01)

```bash
gh issue list --state open
git checkout -b feat/issue-<番号>-<説明>
gh pr create --draft --title "feat: ..." --body "..."
```

### 2. TDD: テスト作成 (Flow 02)

```bash
# MoonBit テスト（RED確認）
moon test src/lib

# JS テスト（RED確認）
node --test web/tests/
```

### 3. 実装 (Flow 03)

**MoonScribe 実装順序:**
1. **src/lib/**: Core logic（parser.mbt, fs.mbt）— 純粋な MoonBit ロジック
2. **src/ffi/**: FFI layer（webview.mbt）— C-FFI ラッパー
3. **src/main/**: Entry point（main.mbt）— 統合
4. **web/**: Frontend（Vanilla JS）— UI 実装

### 4. 検証・プッシュ (Flow 04)

```bash
moon check   # 型チェック・静的解析
moon test    # 全テスト実行
moon build   # ビルド確認
```

### 5. JS テスト (Flow 05)

```bash
node --test web/tests/
```

### 6. レビュー対応 (Flow 06)

```bash
gh pr ready <PR_NUMBER>
gh pr comment <PR_NUMBER> --body "@gemini-code-assist ..."
```

### 7. マージ (Flow 07)

```bash
gh pr merge <PR_NUMBER> --squash
```

## 🔗 関連ドキュメント

- **要件定義**: `docs/spec.md`
- **設計**: `docs/design.md`
- **CLAUDE.md**: プロジェクトルート
