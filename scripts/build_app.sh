#!/bin/bash
# MoonScribe.app バンドルビルドスクリプト
# 使い方: ./scripts/build_app.sh

set -e

# プロジェクトルートをカレントディレクトリに固定
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
cd "$PROJECT_ROOT"

APP="MoonScribe.app"
BINARY_SRC="_build/native/release/build/src/main/main.exe"

DYLIB_DIR=".mooncakes/justjavac/webview/lib"
if [ -z "$(ls "$DYLIB_DIR"/*.dylib 2>/dev/null)" ]; then
  echo "エラー: $DYLIB_DIR に libwebview dylib が見つからない" >&2
  exit 1
fi

ICON_SRC="resources/AppIcon.icns"

# NOTE: この rpath 文字列は src/main/moon.pkg.json の cc-link-flags と同じ値。
#       moon.pkg.json を変更した場合はここも更新すること。
MOON_RPATH="@executable_path/../../../../../../lib"
BUNDLE_RPATH="@executable_path/../Frameworks"

echo "=== MoonScribe.app ビルド開始 ==="

# ---- 1. MoonBit ネイティブビルド ----
echo "--- moon build --target native ---"
moon build --target native

# バイナリ存在確認
if [ ! -f "$BINARY_SRC" ]; then
  echo "エラー: バイナリが見つからない: $BINARY_SRC" >&2
  exit 1
fi

# ---- 2. .app バンドルディレクトリ構造を生成 ----
echo "--- バンドルディレクトリを生成中 ---"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS"
mkdir -p "$APP/Contents/Resources/web"
mkdir -p "$APP/Contents/Frameworks"

# ---- 3. バイナリを配置 ----
cp "$BINARY_SRC" "$APP/Contents/MacOS/MoonScribe"
chmod +x "$APP/Contents/MacOS/MoonScribe"

# ---- 4. WebView dylib を配置し rpath を修正 ----
# libwebview.0.12.dylib と libwebview.dylib はテキストファイル（moon のリダイレクト）のため
# 実体の libwebview.0.12.0.dylib のみコピーし、シンボリックリンクを作成する
cp "$DYLIB_DIR/libwebview.0.12.0.dylib" "$APP/Contents/Frameworks/"
ln -sf libwebview.0.12.0.dylib "$APP/Contents/Frameworks/libwebview.0.12.dylib"
ln -sf libwebview.0.12.dylib   "$APP/Contents/Frameworks/libwebview.dylib"
if ! install_name_tool \
  -rpath "$MOON_RPATH" "$BUNDLE_RPATH" \
  "$APP/Contents/MacOS/MoonScribe" 2>/dev/null; then
  echo "警告: rpath 修正に失敗 (moon.pkg.json の cc-link-flags との不整合の可能性)" >&2
fi

# ---- 5. web リソースを配置（tests/ と package.json を除く）----
find web -maxdepth 1 -type f \( -name "*.html" -o -name "*.js" -o -name "*.css" \) -exec cp {} "$APP/Contents/Resources/web/" \;

# ---- 6. アイコンを配置 ----
if [ -f "$ICON_SRC" ]; then
  cp "$ICON_SRC" "$APP/Contents/Resources/AppIcon.icns"
fi

# ---- 7. Info.plist を生成 ----
cat > "$APP/Contents/Info.plist" << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN"
  "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleIdentifier</key>
  <string>com.moonscribe.app</string>
  <key>CFBundleName</key>
  <string>MoonScribe</string>
  <key>CFBundleExecutable</key>
  <string>MoonScribe</string>
  <key>CFBundleVersion</key>
  <string>0.1.0</string>
  <key>CFBundleShortVersionString</key>
  <string>0.1.0</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>NSHighResolutionCapable</key>
  <true/>
  <key>LSMinimumSystemVersion</key>
  <string>12.0</string>
</dict>
</plist>
EOF

echo ""
echo "=== 完了: $APP ==="
echo ""
echo "起動方法:"
echo "  open $APP"
echo ""
echo "CLI セットアップ:"
echo "  ln -s \"$(pwd)/$APP/Contents/MacOS/MoonScribe\" /usr/local/bin/moon-scribe"
