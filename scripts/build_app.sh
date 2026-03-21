#!/bin/bash
# MoonScribe.app バンドルビルドスクリプト
# 使い方: ./scripts/build_app.sh

set -e

# プロジェクトルートをカレントディレクトリに固定
cd "$(dirname "$0")/.."

APP="MoonScribe.app"
BINARY_SRC="_build/native/release/build/src/main/main.exe"
DYLIB_SRC=".mooncakes/justjavac/webview/lib/libwebview.0.12.0.dylib"
ICON_SRC="resources/AppIcon.icns"

echo "=== MoonScribe.app ビルド開始 ==="

# ---- 1. MoonBit ネイティブビルド ----
echo "--- moon build --target native ---"
moon build --target native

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
# moon build の rpath (@executable_path/../../../../../../lib) を
# .app バンドル用 (@executable_path/../Frameworks) に置き換える
cp "$DYLIB_SRC" "$APP/Contents/Frameworks/"
install_name_tool \
  -rpath "@executable_path/../../../../../../lib" "@executable_path/../Frameworks" \
  "$APP/Contents/MacOS/MoonScribe"

# ---- 5. web リソースを配置 ----
for f in index.html editor.js preview.js bridge.js sanitize.js styles.css app.js; do
  if [ -f "web/$f" ]; then
    cp "web/$f" "$APP/Contents/Resources/web/$f"
  fi
done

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
echo "  ln -s \$(pwd)/$APP/Contents/MacOS/MoonScribe /usr/local/bin/moon-scribe"
