# MoonScribe

MoonBit 製 macOS ネイティブ Markdown エディタ。

## 概要

MoonBit のネイティブコンパイル機能を活用したデスクトップ Markdown エディタ。WebView を通じたリアルタイムプレビューと、CLI からのファイル指定起動をサポートする。

```bash
moon-scribe README.md
```

## 特徴

- **CLI 起動**: `moon-scribe filename.md` でファイルを即座に開く
- **リアルタイムプレビュー**: WebView による Markdown プレビュー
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

# 依存関係の取得
moon update

# ビルド
moon build
```

## 使い方

```bash
# ファイルを指定して起動
moon run src/main -- path/to/file.md

# 引数なしで起動（新規ファイル）
moon run src/main
```

## 開発

```bash
# 型チェック・静的解析
moon check

# テスト実行
moon test

# JS テスト（web/ フロントエンド）
node --test web/tests/

# ビルド
moon build
```

## プロジェクト構成

```
MoonScribe/
├── src/
│   ├── main/         # エントリポイント（引数解析・ファイル読み込み・WebView 起動）
│   ├── lib/          # コアロジック（Markdown パーサー・ファイル I/O）
│   └── ffi/          # C-FFI ラッパー（WebView バインディング）
├── web/              # フロントエンド（Vanilla JS / HTML / CSS）
├── resources/        # macOS アプリケーションリソース
├── docs/             # プロジェクトドキュメント
└── moon.mod.json     # モジュール定義
```

## ドキュメント

- [要件定義](docs/spec.md)
- [設計](docs/design.md)
- [開発ガイド](docs/dev_guide/README.md)

## ライセンス

MIT
