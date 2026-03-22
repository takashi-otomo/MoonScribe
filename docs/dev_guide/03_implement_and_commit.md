# 03: 実装（GREEN→REFACTOR）と小さなコミット

> **⚠️ 必須ルール（CLAUDE.md準拠）**
> - 実装は **Issue の DoD を満たすこと**が最優先
> - コミットメッセージ: Conventional Commits + `refs #<issue>`
> - **依存方向を遵守**: `src/lib` ← `src/ffi` ← `src/main`、`web` は独立
> - `moon check` でエラー・警告ゼロを維持

> **🤖 主担当**: コーダー（src/lib → src/ffi → src/main → web の順に実装）
> **補佐（完了後）**: アーキテクト（依存方向・設計検証）— 変更規模（5ファイル以上）に応じて起動

## 目的
- 最小実装でテストを通し、過剰実装を避ける
- 履歴を小さく保ち、レビュー/ロールバック容易にする

## 完了条件（DoD）
- 該当 RED が GREEN になっている
- REFACTOR で重複/命名/抽象度を整え、テストが常に緑
- 小さな完結単位でコミット

## 手順

### 0) Issue の DoD 確認

```bash
gh issue view <ISSUE_NUMBER>
```

### 1) 実装アーキテクチャと実装順序

**依存方向:**
```
src/lib  ←  src/ffi  ←  src/main
                              ↕ (JS Bridge)
                           web/
```

- `src/lib/` は FFI・WebView・OS API に依存しない
- `src/ffi/` は `src/lib/` に依存する（逆は不可）
- `src/main/` は `src/lib/` と `src/ffi/` に依存する
- `web/` は JS Bridge 経由で Native と通信する（直接依存なし）

#### Step 1: src/lib/（最初に実装）

```
src/lib/
├── parser.mbt    # Markdown パーサー（CommonMark）
├── fs.mbt        # ファイル I/O（非同期読み込み・書き込み）
└── moon.pkg.json
```

- 純粋な MoonBit ロジックのみ
- FFI・WebView・OS API への依存禁止
- テストが書きやすい純粋関数で実装する

**実装例（parser.mbt）:**
```moonbit
pub struct Heading {
  level : Int
  text : String
}

pub fn parse_heading(line : String) -> Heading? {
  if line.starts_with("# ") {
    Some({ level: 1, text: line.substring(start=2) })
  } else if line.starts_with("## ") {
    Some({ level: 2, text: line.substring(start=3) })
  } else {
    None
  }
}
```

#### Step 2: src/ffi/（lib 完了後）

```
src/ffi/
├── webview.mbt   # WebView C-FFI ラッパー
└── moon.pkg.json
```

- C-FFI を通じてネイティブ API をラップ
- ロジックを持たない薄いラッパーとして実装
- `moon.pkg.json` で `src/lib` への依存を宣言

**実装例（webview.mbt）:**
```moonbit
// C-FFI バインディング
extern "C" fn webview_create(debug : Int, window : Int) -> Int = "webview_create"
extern "C" fn webview_set_html(w : Int, html : @json.JsonValue) -> Unit = "webview_set_html"

pub fn create_webview(debug : Bool) -> Int {
  webview_create(if debug { 1 } else { 0 }, 0)
}
```

#### Step 3: src/main/（lib + ffi 完了後）

```
src/main/
├── main.mbt      # 引数解析、ファイル読み込み、WebView 起動
└── moon.pkg.json
```

- CLI 引数解析 → ファイル読み込み → WebView 起動 → 初期データ送信
- `moon.pkg.json` で `src/lib` と `src/ffi` への依存を宣言

**実装例（main.mbt）:**
```moonbit
fn main {
  let args = @sys.get_args()
  let initial_content = if args.length() > 1 {
    match @fs.read_file(args[1]) {
      Ok(content) => content
      Err(_) => ""
    }
  } else {
    ""
  }
  let w = @webview.create_webview(debug=false)
  // WebView 起動・初期データ送信
}
```

#### Step 4: web/（独立して実装）

```
web/
├── index.html
├── editor.js     # テキストエディタ
├── preview.js    # Markdown プレビュー
├── bridge.js     # Native ↔ JS 通信
└── tests/        # JS テスト
```

- Vanilla JS / HTML / CSS のみ（フレームワーク不使用）
- Bridge 経由でネイティブと通信
- テスト可能な純粋関数として実装する

### 2) GREEN（最小実装）
- RED を通すために必要最小の変更のみ
- **Issue の DoD に記載された要件を満たす実装を心がける**

### 3) テスト実行（GREEN確認）

```bash
moon test
node --test web/tests/   # web/ 変更がある場合
```

### 4) REFACTOR（常に緑）
- 重複の排除、命名/責務の明確化
- テストは常に緑のまま反復する

### 5) DoD 検証

```bash
moon check   # エラー0件
moon test    # 全パス
moon build   # ビルド成功
node --test web/tests/   # web/ 変更がある場合
```

### 6) コミット運用
- 小さく頻繁にコミット（1コミット=1意図）
- メッセージ例: `feat(parser): add heading parse logic refs #5`

```bash
git add src/lib/
git commit -m "feat(lib): add markdown parser refs #<issue>"

git add src/ffi/
git commit -m "feat(ffi): add webview bindings refs #<issue>"

git add src/main/
git commit -m "feat(main): wire up file loading and webview launch refs #<issue>"

git add web/
git commit -m "feat(web): add editor and preview UI refs #<issue>"
```

### 7) Issue進捗書き込み

```bash
gh issue comment <ISSUE_NUMBER> --body "$(cat <<'EOF'
## Flow 03 完了: GREEN実装

- 実装ファイル: N件（新規M件 / 修正K件）
- テスト結果: 全N件パス（GREEN）
- 実装レイヤー: [src/lib / src/ffi / src/main / web]
- コミット数: N件

**次のステップ**: Flow 04（ローカル検証・プッシュ）
EOF
)"
```

## チェックリスト

### Issue DoD との整合性
- [ ] Issue の DoD を確認した
- [ ] DoD の各項目を満たす実装が完了している

### モジュール設計
- [ ] `src/lib/` が FFI・WebView に依存していない
- [ ] `src/ffi/` が `src/lib/` にのみ依存している
- [ ] FFI ラッパーがロジックを持たない薄い実装になっている

### Markdown 実装 3点パリティ（Markdown 機能変更時）

以下の3実装は常に同一の挙動を持たなければならない（Issue #50 の教訓）:

| 実装 | ファイル | 役割 |
|------|---------|------|
| MoonBit ネイティブパーサー | `src/lib/parser.mbt` | 将来の正規実装 |
| JS モジュール | `web/preview.js` + `web/sanitize.js` | Web テスト用・モジュール参照 |
| WebView inline JS | `src/main/main.mbt` の `web_html()` | 実行時に使用（ゼロ依存ポータビリティ） |

- [ ] `src/lib/parser.mbt` を変更した場合、`web/preview.js` の対応箇所も同一PRで更新した
- [ ] `web/preview.js` を変更した場合、`src/lib/parser.mbt` の対応箇所も同一PRで更新した
- [ ] `web/preview.js` または `web/sanitize.js` を変更した場合、`web_html()` inline JS（`renderMarkdown`/`sanitizeHtml`）も同一PRで更新した
- [ ] `web_html()` inline JS を変更した場合、`web/preview.js` + `web/sanitize.js` の対応箇所も同一PRで更新した
- [ ] 3実装すべてが同じ Markdown 入力に対して同等の HTML を生成することを確認した

### 基本項目
- [ ] 最小実装で RED→GREEN を達成
- [ ] REFACTOR で設計の摩擦を軽減（常に緑）
- [ ] `moon check` エラー・警告ゼロ
- [ ] 小さく頻繁なコミット / `refs #<issue>` を付与
- [ ] `gh issue comment` でIssueに進捗コメントを書き込んだ

## よくある落とし穴
- `src/lib/` に WebView 依存を混入 → アーキテクチャ違反
- FFI ラッパーにロジックを書く → テストが困難になる
- 大きなコミット → レビュー困難
- **Issue の DoD 未確認で実装開始** → 要件漏れが発生し手戻り
- **`parser.mbt` を変更したのに `preview.js` を更新しない（または逆）** → 両実装の乖離（PR #45 の教訓）
  - Markdown の挙動変更・機能追加は必ず両ファイルを同一 PR で同期すること
- **`web/preview.js` / `web/sanitize.js` を変更したのに `web_html()` inline JS を更新しない（または逆）** → WebView 実行時とテスト時で異なる挙動（Issue #50 の教訓）
  - `renderMarkdown` / `sanitizeHtml` の変更は `src/main/main.mbt` の `web_html()` 内 inline JS も必ず同一 PR で同期すること

## 関連リンク
- 設計: `docs/design.md`
- CLAUDE.md: 実装ルールとコマンド
