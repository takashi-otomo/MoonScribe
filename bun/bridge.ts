/**
 * bridge.ts — MoonBit FFI バインディングスタブ
 *
 * Phase 2: スタブ実装。Electrobun IPC ハンドラの責務境界を宣言する。
 * Phase 3 (#57) でフル実装する。
 *
 * IPC イベント (JS → Bun):
 *   - saveFile:       write_file() FFI 呼び出し
 *   - openFileDialog: ファイルダイアログ表示
 *
 * IPC イベント (Bun → JS):
 *   - initialContent: 起動時ファイル内容 + ファイルパス
 *   - saveResponse:   保存結果（成功/失敗）
 *   - fileContent:    ダイアログで開いたファイル内容
 */

/**
 * ファイル保存ハンドラ（スタブ）
 *
 * @param _filePath - 保存先ファイルパス
 * @param _content  - 保存するコンテンツ
 * @returns void（Phase 3 で保存結果を返す実装に置き換える）
 */
export function onSave(_filePath: string, _content: string): void {
  // TODO(Phase 3): libmoonscribe.dylib の write_file() FFI を呼び出す
}

/**
 * ファイルオープンハンドラ（スタブ）
 *
 * @param _filePath - 開くファイルパス（空文字の場合はダイアログを表示）
 * @returns void（Phase 3 でファイル内容を IPC で返す実装に置き換える）
 *
 * セキュリティ注意(Phase 3): _filePath はユーザー入力のためホワイトリスト検証必須。
 */
export function onOpenFile(_filePath: string): void {
  // TODO(Phase 3): libmoonscribe.dylib の read_file() FFI を呼び出す
  // TODO(Phase 3): resolve(filePath) でパスを正規化し homedir() 範囲内か検証すること
}

/**
 * Markdown パースハンドラ（スタブ）
 *
 * @param _src - パース対象の Markdown 文字列
 * @returns void（Phase 3 で parse_markdown() FFI を呼び出し IPC で返す実装に置き換える）
 *
 * 注意: ライブプレビューは速度優先で JS パーサー (preview.js) を使用する。
 * この IPC はファイル読み込み時・保存時の完全変換にのみ使用する。
 */
export function onParseMarkdown(_src: string): void {
  // TODO(Phase 3): libmoonscribe.dylib の parse_markdown() FFI を呼び出す
}
