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

### .app バンドルへの引数の渡し方

**`open` コマンド経由**（`--args` 以降がアプリに渡される）:

```bash
# ファイルを指定して起動
open MoonScribe.app --args path/to/file.md

# 絶対パスで指定する場合
open MoonScribe.app --args /Users/username/Documents/note.md

# /Applications/ にインストール済みの場合
open /Applications/MoonScribe.app --args path/to/file.md
```

**バイナリを直接実行**（シェルからの引数渡しが最もシンプル）:

```bash
./MoonScribe.app/Contents/MacOS/MoonScribe path/to/file.md
```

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

MoonScribe のプレビューは `web/preview.js` と `src/lib/parser.mbt`（Pure MoonBit）の 2 層構成。
以下の記法がプレビューに正しく表示される。

### 見出し（H1–H6）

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
同じ段落内に続きます（改行は空白に変換）。

空行を挟むと新しい段落になります。
```

### 強調・インライン要素

```markdown
**太字** — アスタリスク2つ
*斜体* — アスタリスク1つ
**太字の中に *斜体* をネスト**
`インラインコード` — バッククォート
```

### コードブロック

````markdown
```
言語ヒントなし（HTML エスケープ済み）
```

```moonbit
pub fn hello() -> String { "Hello!" }
```

```javascript
function greet() { return "Hello!"; }
```
````

### 箇条書きリスト

```markdown
- ハイフン記法
- **太字**・*斜体*・`コード` を含む項目

* アスタリスク記法
* 複数記法が混在してもよい
```

### タスクリスト

```markdown
- [ ] 未完了タスク
- [x] 完了タスク（小文字 x）
- [X] 完了タスク（大文字 X）
* [ ] アスタリスク記法でも可
```

### 引用

```markdown
> 単一行の引用
> 複数行は 1 つの blockquote にまとめられる
> **太字** や *斜体* もインライン要素として機能する
```

### リンク・画像

```markdown
[リンクテキスト](https://example.com)
![代替テキスト](https://example.com/image.png)
```

> `javascript:` / `data:` / `vbscript:` スキームは `#` に置換される（XSS 防止）。

### 水平線

```markdown
---
```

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
