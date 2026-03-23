# 設計 (design.md) - MoonScribe

---

## v0.2.0

### 1. 全体アーキテクチャ

v0.1.0 のカスタム C FFI WebView ラッパーを廃止し、**Electrobun** を採用した3層構成に移行する。

```
┌─────────────────────────────────────────┐
│  Frontend (Renderer)                    │
│  web/  ← HTML / JS / CSS               │
│  (WebKit WebView — OS標準)              │
├─────────────────────────────────────────┤
│  Main Process (Bun)                     │
│  bun/main.ts                            │
│  ウィンドウ管理・IPC ハンドリング        │
├─────────────────────────────────────────┤
│  Native Core (MoonBit)                  │
│  libmoonscribe.dylib                    │
│  Markdown 解析・ファイル I/O            │
│  （Bun FFI 経由で呼び出し）             │
└─────────────────────────────────────────┘
```

### 2. 起動とデータフロー (Launch Flow)

1. **起動:** `moon-scribe [file_path]` の実行。
2. **Bun エントリ:** `bun/main.ts` が起動し、Electrobun ウィンドウを生成。
3. **CLI 引数解析 (Bun):** Bun 側で引数を解析し、ファイルパスを取得。
4. **ファイル読み込み (Bun FFI → MoonBit):** `libmoonscribe.dylib` の `read_file` 関数を Bun FFI 経由で呼び出す。
5. **初期データ送信 (IPC):** `Electrobun.events.send("initialContent", { text, filePath })` で Renderer に送信。
6. **表示 (Frontend):** `web/editor.js` がイベントを受信し、エディタとプレビューを初期化。

### 3. ファイル構成 (Directory Structure)

```text
MoonScribe/
├── docs/                       # プロジェクトドキュメント
├── src/                        # MoonBit ソースコード
│   ├── lib/                    # コアロジック（.dylib としてエクスポート）
│   │   ├── parser.mbt          # Markdown 解析
│   │   ├── fs.mbt              # ネイティブファイル I/O
│   │   └── moon.pkg.json
│   └── ffi/                    # C 互換エクスポート定義
│       ├── exports.mbt         # extern "C" エクスポート関数群
│       └── moon.pkg.json
├── bun/                        # Electrobun メインプロセス
│   ├── main.ts                 # エントリポイント（ウィンドウ・IPC）
│   ├── bridge.ts               # MoonBit FFI バインディング
│   └── package.json
├── web/                        # Renderer（Frontend）
│   ├── index.html
│   ├── editor.js               # エディタロジック
│   ├── preview.js              # プレビュー・Markdown レンダリング
│   ├── bridge.js               # Electrobun IPC クライアント
│   ├── theme.js                # ダークモード/ライトモード制御
│   └── style.css
├── resources/                  # macOS アプリリソース（アイコン等）
├── scripts/
│   └── build_app.sh            # .dylib ビルド → Electrobun ビルド → バンドル
├── moon.mod.json
└── ...
```

### 4. コンポーネント詳細

#### 4.1. MoonBit コアライブラリ (src/)
- `src/lib/` のロジックは v0.1.0 から継続。
- `src/ffi/exports.mbt` に `extern "C"` 形式の公開関数を定義する。
  ```
  read_file(path: CStr) -> CStr
  write_file(path: CStr, content: CStr) -> Bool
  parse_markdown(src: CStr) -> CStr
  ```
- `moon build --target native --shared` で `libmoonscribe.dylib` を生成。

#### 4.2. Bun メインプロセス (bun/main.ts)
- Electrobun API でウィンドウを生成し、`web/index.html` をロード。
- `bun:ffi` で `libmoonscribe.dylib` をロードし、IPC リクエストに応じて FFI 関数を呼び出す。
- IPC イベント一覧:

| イベント名 (JS → Bun) | 処理 |
|---|---|
| `saveFile` | `write_file()` FFI 呼び出し |
| `openFileDialog` | NSOpenPanel (Bun FFI or Electrobun API) |
| `parseMarkdown` | `parse_markdown()` FFI 呼び出し（ファイル読み込み時・保存時の完全変換に使用。ライブプレビューは速度優先で JS パーサー `preview.js` を使用し、この IPC は呼び出さない） |

| イベント名 (Bun → JS) | 内容 |
|---|---|
| `initialContent` | 起動時ファイル内容 + ファイルパス |
| `saveResponse` | 保存結果（成功/失敗） |
| `fileContent` | ダイアログで開いたファイル内容 |

#### 4.3. Frontend (web/)
- **editor.js**: テキストエリアの入力を監視し、入力のたびに `preview.js` を呼び出してプレビューを更新。
- **preview.js**: Markdown → HTML 変換。以下のレンダリングを担当。
  - GitHub Markdown 互換記法（表・タスクリスト・打ち消し線・脚注・絵文字・自動リンク）
  - Mermaid 記法（`mermaid.js` ライブラリ統合）
  - シンタックスハイライト（`highlight.js` または `Shiki` 統合）
  - スクロール同期ロジック
- **bridge.js**: `Electrobun.events.send/on` の薄いラッパー。既存のイベント名を維持し、フロントエンド側の変更を最小化。
- **theme.js**: ダークモード/ライトモード切り替え。OS の `prefers-color-scheme` を初期値とし、ボタンで手動切り替え可能。

#### 4.4. ビルドシステム (scripts/build_app.sh)
```
1. moon build --target native --shared  → libmoonscribe.dylib 生成
2. bun build bun/main.ts ...            → Electrobun アプリビルド
3. dylib をバンドル内 Contents/Frameworks/ に配置し、実行ファイルの rpath を @rpath/../Frameworks に設定
4. .app バンドル構造を完成させ署名
```

### 5. リグレッション防止策
- `window.__bridge__` の公開 API シグネチャ（`save`, `openFile` 等）は変更しない。
- カスタムイベント名 (`initialContent`, `saveResponse` 等) は変更しない。
- 既存の `web/tests/` は `bun test` で動作するよう調整し、テストカバレッジを維持する。

---

## v0.1.0 (現行)

### 1. 全体アーキテクチャ
MoonBit のネイティブバックエンドを基盤とし、macOS の WebView を通じたハイブリッド構成を採用する。コマンドライン引数でファイルパスを渡して起動する機能に対応する。

### 1.1. 起動とデータフロー (Launch Flow)
1. **起動:** `moon-scribe [file_path]` の実行。
2. **引数解析 (Native):** `main.mbt` で引数をチェック。
3. **ファイル読み込み (Native):** 引数にパスがあれば、そのファイルを読み込み文字列としてメモリに保持する。
4. **WebView 起動 (Native/GUI):** `justjavac/moonbit-webview` を初期化。
5. **初期データの送信 (Bridge):** WebView がロードされたら、メモリに保持していたファイルの内容をエディタに送信する。
6. **表示 (Frontend):** 渡されたテキストをエディタにセットし、プレビューを生成する。

### 2. ファイル構成 (Directory Structure)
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

### 3. コンポーネント詳細
#### 3.1. 起動時引数処理 (src/main/main.mbt)
- `moonbitlang/core/sys` を用いてコマンドライン引数を取得し、存在すれば指定パスの読み込みを試みる。

#### 3.2. ファイル I/O (src/lib/fs.mbt)
- 非同期にファイルを読み込み、成功時にその結果を WebView 側のエディタ（Vanilla JS）に渡す。

#### 3.3. UI 統合 (web/)
- 起動直後に「初期テキスト受信イベント」をリッスンし、MoonBit 側から送られてくるファイルの内容を表示する。

### 4. データ通信 (JS Bridge)
1. **[Native -> Frontend]** 起動時のファイル内容の転送。
2. **[Frontend -> Native]** 編集中のプレビュー用変換要求（高速なパースのため）。
3. **[Frontend -> Native]** 保存要求（現在のテキストを渡す）。
