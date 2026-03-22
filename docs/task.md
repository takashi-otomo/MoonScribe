# 開発タスク (task.md) - MoonScribe

---

## v0.2.0

Epic: #54

### Phase 1: MoonBit コアのライブラリ化 (#55)
- [ ] `src/ffi/exports.mbt` を新規作成し、`extern "C"` 形式で以下の関数をエクスポート。
  - `read_file(path)` — ファイル読み込み
  - `write_file(path, content)` — ファイル書き込み
  - `parse_markdown(src)` — Markdown → HTML 変換
- [ ] `moon build --target native --shared` で `libmoonscribe.dylib` が生成されることを確認。
- [ ] Bun のプロトタイプスクリプトで `bun:ffi` から `libmoonscribe.dylib` を呼び出し、基本動作を検証。

### Phase 2: Electrobun プロジェクトのセットアップ (#56)
- [ ] `bun/` ディレクトリを作成し、`package.json` と `main.ts` の雛形を配置。
- [ ] Electrobun の依存パッケージをインストール。
- [ ] `main.mbt` 内に埋め込まれていた HTML 文字列を `web/index.html` として完全分離。
- [ ] Electrobun でウィンドウが起動し `web/index.html` がロードされることを確認。

### Phase 3: IPC ブリッジの再構築 (#57)
- [ ] `bun/bridge.ts` を実装 — `bun:ffi` による `libmoonscribe.dylib` バインディング。
- [ ] `bun/main.ts` に IPC ハンドラを実装 (`saveFile`, `openFileDialog`, `parseMarkdown`)。
- [ ] `web/bridge.js` を Electrobun IPC クライアントに書き換え（イベント名は変更しない）。
- [ ] CLI 引数 (`moon-scribe file.md`) によるファイル起動が動作することを確認。

### Phase 4: UI 機能拡張

#### 4.1. GitHub Markdown 互換記法 (#58)
- [ ] 表 (Tables) のレンダリングを `web/preview.js` に実装。
- [ ] タスクリスト (`- [ ]` / `- [x]`) のレンダリングを実装。
- [ ] 打ち消し線 (`~~text~~`) のレンダリングを実装。
- [ ] 脚注のレンダリングを実装。
- [ ] 絵文字ショートコード (`:emoji:`) のレンダリングを実装。
- [ ] 自動リンクのレンダリングを実装。

#### 4.2. Mermaid 記法 (#59)
- [ ] `mermaid.js` を `web/` に統合。
- [ ] ` ```mermaid ` コードブロックを検出し、`mermaid.render()` でダイアグラムを表示する処理を実装。

#### 4.3. シンタックスハイライト (#60)
- [ ] `highlight.js`（または Shiki）を `web/` に統合。
- [ ] コードブロックの言語指定を検出し、ハイライトを適用する処理を実装。

#### 4.4. スクロール同期 (#61)
- [ ] エディタペインのスクロールイベントをリッスンし、プレビューペインのスクロール位置を同期するロジックを `web/editor.js` に実装。
- [ ] 逆方向（プレビュー → エディタ）の同期も実装。

#### 4.5. ダークモード/ライトモード (#62)
- [ ] `web/theme.js` を新規作成。
- [ ] OS の `prefers-color-scheme` を初期値として取得する処理を実装。
- [ ] ツールバーに切り替えボタンを追加し、手動切り替えを実装。
- [ ] `web/style.css` に `[data-theme="dark"]` / `[data-theme="light"]` のカラーテーマを定義。

### Phase 5: ビルドシステムの統合とテスト (#63)
- [ ] `scripts/build_app.sh` を更新 — `.dylib` ビルド → Electrobun ビルド → バンドル配置を自動化。
- [ ] 既存の `web/tests/` を `bun test` 環境で動作するように調整。
- [ ] JS → Bun → MoonBit の統合テストを新規作成（ファイル開く・保存・Markdown 変換）。
- [ ] キーボードショートカット (Cmd+S, Cmd+O 等) の動作を検証。
- [ ] リグレッションテスト: v0.1.0 の全機能（引数起動・保存・プレビュー）が引き続き動作することを確認。

### 未実装・今後の作業 (v0.3.0 以降)
- [ ] **Native Markdown Bridge:** `src/lib/parser.mbt` を IPC 経由でプレビュー変換に本格活用 (design.md 4.2)。
- [ ] **Wasm 統合:** MoonBit の一部ロジックを Wasm (wasm-gc) にコンパイルし WebView 内で実行する検証。
- [ ] **ファイル操作 GUI 完全対応:** 別名で保存ダイアログ (Issue #41)。

---

## v0.1.0 (完了)

### 1. プロジェクト初期化
- [x] プロジェクト構成を確認し、ターゲットを `native` に設定。
- [x] `docs/` ディレクトリの整備。

### 2. コアロジックの実装
- [x] **Markdown 解析:** Pure MoonBit による解析機能の実装 (`src/lib/parser.mbt`)。
- [x] **ファイル操作:** `moonbitlang/async/fs` を用いたネイティブ I/O の実装 (`src/lib/fs.mbt`)。

### 3. 引数起動と WebView 統合
- [x] **引数パース:** 起動時の `@env.args()` を取得し、ファイルパスを取得するロジックの実装 (Issue #4)。
- [x] **起動時ロード:** 指定されたファイルを読み込み、`webview_init` で初期データを送信する Bridge 実装 (Issue #5, #32)。
- [x] **GUI ウィンドウ表示:** WebView 起動時に空の新規ドキュメント、または引数で指定されたドキュメントを表示する (Issue #4, #5)。

### 4. UI 開発 (Vanilla JS)
- [x] **UI 構築:** エディタ/プレビューの 2 ペイン画面の作成 (Issue #6)。
- [x] **データ受信:** MoonBit 側から送られてくる初期テキストの受信・表示ロジックの実装 (Issue #5)。
- [x] **保存操作:** Cmd+S ショートカットで MoonBit 側に保存を通知 (Issue #7)。

### 5. macOS `.app` バンドル化
- [x] **構成:** `resources/` にアイコンソースを配置。ビルドスクリプトでバンドルを生成 (Issue #8)。
- [x] **アイコン・メタデータ:** `Info.plist` の設定、`AppIcon.icns` 作成済み (PR #37)。
- [x] **CLI 起動:** アプリ内の実行バイナリへのエイリアス設定の推奨手順を作成 (Issue #8)。

### 6. 最終調整と検証
- [x] **引数起動テスト:** ターミナルから `moon-scribe input.md` で指定ファイルが正常に開くか確認済み。
- [x] **GUI 検証:** リアルタイムプレビュー、保存、OS ネイティブの操作感を確認済み。
