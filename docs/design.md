# 設計 (design.md) - MoonScribe

## 1. 全体アーキテクチャ
MoonBit のネイティブバックエンドを基盤とし、macOS の WebView を通じたハイブリッド構成を採用する。UI は Vanilla JS で実装し、軽量性を最大化する。

## 2. 技術スタック
### 2.1. プログラミング言語
- **MoonBit (v0.8.0+):** ネイティブバックエンド（Native Target）
- **HTML/CSS/Vanilla JavaScript:** UI フレームワークなしの軽量フロントエンド

### 2.2. 主要ライブラリ
- **moonbitlang/async:** 非同期 I/O。
- **justjavac/moonbit-webview:** WebView ウィンドウ実行。
- **@mizchi/markdown:** Markdown 解析。

## 3. コンポーネント構成
### 3.1. Markdown 変換モジュール（プラグイン対応）
- 基本変換エンジンをラッパーで包み、将来的なオプション（GFM 等）を有効化できるインターフェースを提供する。

### 3.2. WebView 統合 (Vanilla JS)
- `index.html`, `style.css`, `script.js` の 3 ファイルで構成。
- 外部ライブラリに依存せず、ブラウザ標準 API を使用して DOM 操作を行う。

### 3.3. macOS アプリケーション構成
- `MoonScribe.app/Contents/MacOS/`: 実行バイナリ。
- `MoonScribe.app/Contents/Resources/`: アイコン (`AppIcon.icns`)、UI リソース。
- `MoonScribe.app/Contents/Info.plist`: アプリのメタデータ。

## 4. データフロー
1. **ユーザー入力:** WebView 上で編集。
2. **変換:** MoonBit 側で HTML を生成。
3. **描画:** WebView に HTML を渡し、プレビュー領域を更新。
4. **保存:** バイナリ側でファイル I/O を実行。

## 5. 拡張性設計
- 解析処理を `Parser` インターフェースとして定義し、異なるライブラリや設定への切り替えを MoonBit 側で管理できるように設計する。
