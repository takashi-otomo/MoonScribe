# 設計 (design.md) - MoonScribe

## 1. 全体アーキテクチャ
MoonBit のネイティブバックエンドを基盤とし、macOS の WebView を通じたハイブリッド構成を採用する。コマンドライン引数でファイルパスを渡して起動する機能に対応する。

### 1.1. 起動とデータフロー (Launch Flow)
1. **起動:** `moon-scribe [file_path]` の実行。
2. **引数解析 (Native):** `main.mbt` で引数をチェック。
3. **ファイル読み込み (Native):** 引数にパスがあれば、そのファイルを読み込み文字列としてメモリに保持する。
4. **WebView 起動 (Native/GUI):** `justjavac/moonbit-webview` を初期化。
5. **初期データの送信 (Bridge):** WebView がロードされたら、メモリに保持していたファイルの内容をエディタに送信する。
6. **表示 (Frontend):** 渡されたテキストをエディタにセットし、プレビューを生成する。

## 2. ファイル構成 (Directory Structure)
```text
MoonScribe/
├── docs/                   # プロジェクトドキュメント
├── src/                    # MoonBit ソースコード
│   ├── main/               # エントリポイント
│   │   ├── main.mbt        # 引数解析、ファイル読み込み、WebView 起動
│   │   └── moon.pkg.json
│   ├── lib/                # コアロジック（GUI で共通）
│   │   ├── parser.mbt      # Markdown 解析
│   │   ├── fs.mbt          # ネイティブファイル I/O (Async)
│   │   └── moon.pkg.json
│   └── ffi/                # 外部インターフェース
│       ├── webview.mbt     # WebView C-FFI ラッパー
│       └── moon.pkg.json
├── web/                    # WebView 用リソース (Frontend)
├── resources/              # macOS アプリケーションリソース
├── moon.mod.json           # モジュール定義
└── ...
```

## 3. コンポーネント詳細
### 3.1. 起動時引数処理 (src/main/main.mbt)
- `moonbitlang/core/sys` を用いてコマンドライン引数を取得し、存在すれば指定パスの読み込みを試みる。

### 3.2. ファイル I/O (src/lib/fs.mbt)
- 非同期にファイルを読み込み、成功時にその結果を WebView 側のエディタ（Vanilla JS）に渡す。

### 3.3. UI 統合 (web/)
- 起動直後に「初期テキスト受信イベント」をリッスンし、MoonBit 側から送られてくるファイルの内容を表示する。

## 4. データ通信 (JS Bridge)
1. **[Native -> Frontend]** 起動時のファイル内容の転送。
2. **[Frontend -> Native]** 編集中のプレビュー用変換要求（高速なパースのため）。
3. **[Frontend -> Native]** 保存要求（現在のテキストを渡す）。
