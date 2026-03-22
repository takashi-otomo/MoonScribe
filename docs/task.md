# 開発タスク (task.md) - MoonScribe

## 1. プロジェクト初期化
- [x] プロジェクト構成を確認し、ターゲットを `native` に設定。
- [x] `docs/` ディレクトリの整備。

## 2. コアロジックの実装
- [x] **Markdown 解析:** Pure MoonBit による解析機能の実装 (`src/lib/parser.mbt`)。
- [x] **ファイル操作:** `moonbitlang/async/fs` を用いたネイティブ I/O の実装 (`src/lib/fs.mbt`)。

## 3. 引数起動と WebView 統合
- [x] **引数パース:** 起動時の `@env.args()` を取得し、ファイルパスを取得するロジックの実装 (Issue #4)。
- [x] **起動時ロード:** 指定されたファイルを読み込み、`webview_init` で初期データを送信する Bridge 実装 (Issue #5, #32)。
- [x] **GUI ウィンドウ表示:** WebView 起動時に空の新規ドキュメント、または引数で指定されたドキュメントを表示する (Issue #4, #5)。

## 4. UI 開発 (Vanilla JS)
- [x] **UI 構築:** エディタ/プレビューの 2 ペイン画面の作成 (Issue #6)。
- [x] **データ受信:** MoonBit 側から送られてくる初期テキストの受信・表示ロジックの実装 (Issue #5)。
- [x] **保存操作:** Cmd+S ショートカットで MoonBit 側に保存を通知 (Issue #7)。

## 5. macOS `.app` バンドル化
- [x] **構成:** `resources/` にアイコンソースを配置。ビルドスクリプトでバンドルを生成 (Issue #8)。
- [x] **アイコン・メタデータ:** `Info.plist` の設定、`AppIcon.icns` 作成済み (PR #37)。
- [x] **CLI 起動:** アプリ内の実行バイナリへのエイリアス設定の推奨手順を作成 (Issue #8)。

## 6. 最終調整と検証
- [x] **引数起動テスト:** ターミナルから `moon-scribe input.md` で指定ファイルが正常に開くか確認済み。
- [x] **GUI 検証:** リアルタイムプレビュー、保存、OS ネイティブの操作感を確認済み。

## 7. 未実装・今後の作業
- [ ] **ファイル操作 GUI:** 新規作成、開く（ファイルダイアログ）、別名で保存 (Issue #41)。
- [ ] **プレビューパーサー修正:** `web/preview.js` のコードブロック処理バグ修正 (Issue #38)。
- [ ] **Native Markdown Bridge:** `src/lib/parser.mbt` を WebView 経由でプレビュー変換に利用する Bridge 実装 (design.md 4.2)。
