# MoonScribe

MoonBit 製 macOS ネイティブ Markdown エディタ。

## 概要

MoonBit のネイティブコンパイル機能を活用したデスクトップ Markdown エディタ。
WebView を通じたリアルタイムプレビューと、CLI からのファイル指定起動をサポートする。

```bash
moon-scribe README.md
```

## 特徴

- **CLI 起動**: `moon-scribe filename.md` でファイルを即座に開く
- **リアルタイムプレビュー**: WebView による Markdown プレビュー（入力と同期）
- **Cmd+S 保存**: ショートカットキーでネイティブファイルに保存
- **Pure MoonBit パーサー**: FFI 依存なしの純粋 MoonBit 実装による Markdown 解析
- **ネイティブ実行**: MoonBit ネイティブバックエンドによる高速起動
- **軽量**: Vanilla JS による極小フットプリント

## 動作環境

- macOS (Apple Silicon / Intel)
- [MoonBit](https://www.moonbitlang.com/) ツールチェーン

## セットアップ

```bash
# リポジトリをクローン
git clone https://github.com/motowo/MoonScribe.git
cd MoonScribe

# 依存関係の取得（WebView ネイティブライブラリを含む）
moon add justjavac/webview
moon update

# ビルド（native ターゲット必須）
moon build --target native
```

> **注意**: `moon add justjavac/webview` を実行すると `.mooncakes/justjavac/webview/lib/` に
> WebView ネイティブライブラリが展開されます。`lib/libwebview.0.12.dylib` シンボリックリンクが
> このライブラリを参照しているため、この手順をスキップするとビルドが失敗します。

## 使い方

```bash
# ファイルを指定して起動
moon run src/main --target native -- path/to/file.md

# 引数なしで起動（新規ファイル）
moon run src/main --target native
```

## macOS アプリとして起動

`.app` バンドルを生成することで、Dock や Finder からの起動および CLI 起動が可能になる。

### .app バンドルのビルド

```bash
./scripts/build_app.sh
```

`MoonScribe.app` がプロジェクトルートに生成される。

### Finder / Dock から起動

```bash
open MoonScribe.app
```

または `MoonScribe.app` を `/Applications/` にコピーして Finder から開く。

### CLI 起動のセットアップ

シンボリックリンクを作成して `moon-scribe` コマンドを使えるようにする。

```bash
# プロジェクトルートから実行する場合
ln -s $(pwd)/MoonScribe.app/Contents/MacOS/MoonScribe /usr/local/bin/moon-scribe

# /Applications/ にインストールした場合
ln -s /Applications/MoonScribe.app/Contents/MacOS/MoonScribe /usr/local/bin/moon-scribe
```

セットアップ後:

```bash
# ファイルを指定して起動
moon-scribe path/to/file.md

# 引数なしで起動（新規ドキュメント）
moon-scribe
```

## サポートする Markdown 記法

MoonScribe は Pure MoonBit 実装のパーサー (`src/lib/parser.mbt`) により、以下の記法をサポートする。

### 見出し

```markdown
# 見出し 1
## 見出し 2
### 見出し 3
#### 見出し 4
##### 見出し 5
###### 見出し 6
```

### 段落

```markdown
これは段落です。
同じ段落内に続きます。

空行を挟むと新しい段落になります。
```

### 強調

```markdown
**太字** — アスタリスク2つで囲む
*斜体* — アスタリスク1つで囲む
**太字と *斜体* のネスト** も可能
```

### インラインコード

```markdown
`コードスニペット` をバッククォートで囲む
```

### コードブロック

````markdown
```
コードブロックの内容
インデントやタグはそのまま表示される（HTML エスケープ済み）
```

```moonbit
pub fn hello() -> String {
  "Hello, MoonBit!"
}
```
````

> 開始フェンスの言語ヒント（`moonbit` 等）は構文上受け付けるが**無視される**（シンタックスハイライトなし）。

### リスト

```markdown
- 項目 1
- 項目 2
- 項目 3

* アスタリスクでも同じ
* 項目 2
```

### タスクリスト

```markdown
- [ ] 未完了のタスク（`-` でも `*` でも可）
- [x] 完了したタスク（小文字 x）
- [X] 完了したタスク（大文字 X も可）
* [ ] アスタリスク記法も同様に動作する
* [x] 完了（アスタリスク）
```

### 引用

```markdown
> 引用文です。
> 連続する行はスペースで結合されて 1 つの blockquote になります。
```

### リンク

```markdown
[MoonBit 公式サイト](https://www.moonbitlang.com/)
[リポジトリ](https://github.com/motowo/MoonScribe)
```

> `javascript:` / `data:` / `vbscript:` スキームの URL はセキュリティ上 `#` に置換される。

### 画像

```markdown
![代替テキスト](path/to/image.png)
![ロゴ](https://example.com/logo.png)
```

> リンクと同様に、危険なスキームの URL は `#` に置換される。

### 記法まとめ

以下の表は GitHub Markdown で表示されるもの（MoonScribe 自身はテーブル記法を未サポート）。

| 記法 | 構文 | 備考 |
| ---- | ---- | ---- |
| 見出し H1–H6 | `# テキスト` … `###### テキスト` | `#` の後にスペース必須 |
| 太字 | `**テキスト**` | |
| 斜体 | `*テキスト*` | |
| インラインコード | `` `コード` `` | 内容は HTML エスケープ済み |
| コードブロック | ```` ``` ```` で囲む | 言語ヒント（` ```moonbit ` 等）は受け付けるが無視（ハイライトなし） |
| 箇条書き | `- 項目` / `* 項目` | |
| タスクリスト | `- [ ]` / `- [x]` / `* [ ]` / `* [x]` | `[X]` 大文字も可 |
| 引用 | `> テキスト` | 連続行はスペース結合で 1 つの `<blockquote>` |
| リンク | `[text](url)` | 危険スキームは `#` に置換 |
| 画像 | `![alt](url)` | 危険スキームは `#` に置換 |
| テーブル | 未対応 | |

## 開発

```bash
# 型チェック・静的解析（native ターゲット）
moon check --target native

# テスト実行（native ターゲット）
moon test --target native

# JS テスト（web/ フロントエンド）
node --test web/tests/

# ビルド
moon build --target native
```

## プロジェクト構成

```
MoonScribe/
├── src/
│   ├── main/         # エントリポイント（引数解析・ファイル読み込み・WebView 起動）
│   ├── lib/          # コアロジック（Markdown パーサー・ファイル I/O）
│   └── ffi/          # C-FFI ラッパー（WebView バインディング）
├── web/              # フロントエンド（Vanilla JS / HTML / CSS）
├── resources/        # macOS アプリケーションリソース（アイコン等）
├── docs/             # プロジェクトドキュメント
└── moon.mod.json     # モジュール定義
```

## ドキュメント

- [要件定義](docs/spec.md)
- [設計](docs/design.md)
- [開発ガイド](docs/dev_guide/README.md)
- [開発タスク](docs/task.md)

## ライセンス

MIT
