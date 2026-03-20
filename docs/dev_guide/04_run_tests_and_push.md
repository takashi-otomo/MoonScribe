# 04: ローカル検証（check/test/build）とプッシュ

> **⚠️ 必須ルール（CLAUDE.md準拠）**
> - 型チェック: `moon check` でエラー0件
> - テスト: `moon test` で全パス
> - ビルド: `moon build` でエラー0件
> - Issue の DoD（完了の定義）を満たしていること

> **🤖 主担当**: QA担当（検証実行）
> **補佐（問題発覚時）**: コーダー（修正対応）

## 完了条件（DoD）
- `moon check` / `moon test` / `moon build` がすべて緑
- `web/` を変更した場合は `node --test web/tests/` も緑
- **Issue の DoD に記載された要件を満たしている**
- プッシュによりドラフトPRが更新される

## 目的
- 破損した状態をリモートへ上げない
- PRレビューをスムーズに進行させる

---

## 手順

### 1) 型チェック・静的解析

```bash
moon check
```

**期待結果:** エラー・警告 0件

**よくある問題と対処:**
| 問題 | 対処 |
|------|------|
| 型不一致エラー | 型アノテーションを追加・修正 |
| 未使用変数 | `_` で無視するか削除 |
| 未解決モジュール | `moon.pkg.json` の依存宣言を確認 |

### 2) テスト実行

```bash
# MoonBit テスト（全パッケージ）
moon test

# パッケージ個別実行
moon test src/lib
moon test src/ffi
moon test src/main

# JS テスト（web/ 変更がある場合）
node --test web/tests/
```

**期待結果:** 全テストパス

### 3) ビルド確認

```bash
moon build
```

**期待結果:** ビルドエラー 0件

### 4) Issue 要件との整合性確認

```bash
gh issue view <ISSUE_NUMBER>
```

DoD の各項目を満たしているか確認する。

### 5) プッシュ

すべて緑であることを確認後:

```bash
git push
```

### 6) Issue進捗書き込み

```bash
gh issue comment <ISSUE_NUMBER> --body "$(cat <<'EOF'
## Flow 04 完了: ローカル検証・プッシュ

- moon check: エラー0件
- moon test: 全N件パス
- moon build: 成功
- node --test: 全N件パス（web/ 変更がある場合）
- プッシュ: 完了（PR #<PR_NUMBER> 更新済み）

**次のステップ**: Flow 05（JSテスト） or Flow 06（レビュー）
EOF
)"
```

---

## 一括検証

```bash
moon check && moon test && moon build
```

`web/` を変更した場合:
```bash
moon check && moon test && moon build && node --test web/tests/
```

---

## よくある落とし穴
- `moon check` 未実行でpush → レビュー時に型エラーが発覚
- テストスキップ → 回帰バグの見逃し
- **Issue 要件との乖離** → DoD を満たさないままマージしてしまう

## 関連リンク
- CLAUDE.md: テストコマンド・ビルドコマンド

---

## ✅ 最終チェックリスト

- [ ] `moon check` でエラー・警告なし
- [ ] `moon test` で全テストパス
- [ ] `moon build` でビルド成功
- [ ] `node --test web/tests/` で全テストパス（web/ 変更がある場合）
- [ ] **Issue の DoD に記載された要件を満たしている**
- [ ] push 済み、ドラフトPR更新を確認
- [ ] `gh issue comment` でIssueに進捗コメントを書き込んだ
