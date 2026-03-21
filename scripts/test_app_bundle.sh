#!/bin/bash
# MoonScribe.app バンドル構造スモークテスト
# Issue #8 DoD を検証する

# プロジェクトルートをカレントディレクトリに固定
cd "$(dirname "$0")/.."

PASS=0
FAIL=0
APP="MoonScribe.app"

pass() { echo "[PASS] $1"; PASS=$((PASS + 1)); }
fail() { echo "[FAIL] $1"; FAIL=$((FAIL + 1)); }
warn() { echo "[WARN] $1"; }

echo "=== MoonScribe.app バンドル スモークテスト ==="

# ---- 前提: build_app.sh が存在し実行可能 ----
if [ ! -f "scripts/build_app.sh" ]; then
  fail "scripts/build_app.sh が存在しない"
  echo ""
  echo "結果: ${PASS} passed, ${FAIL} failed"
  exit 1
fi

if [ ! -x "scripts/build_app.sh" ]; then
  fail "scripts/build_app.sh に実行権限がない"
  echo ""
  echo "結果: ${PASS} passed, ${FAIL} failed"
  exit 1
fi

# ---- DoD 1: build_app.sh を実行すると MoonScribe.app が生成される ----
echo "--- scripts/build_app.sh を実行中 ---"
if bash scripts/build_app.sh; then
  pass "build_app.sh が正常終了した"
else
  fail "build_app.sh が失敗した"
  echo ""
  echo "結果: ${PASS} passed, ${FAIL} failed"
  exit 1
fi

if [ -d "$APP" ]; then
  pass "MoonScribe.app ディレクトリが生成された"
else
  fail "MoonScribe.app ディレクトリが存在しない"
fi

# ---- DoD 2: バイナリが配置される ----
if [ -f "$APP/Contents/MacOS/MoonScribe" ]; then
  pass "Contents/MacOS/MoonScribe にバイナリが存在する"
else
  fail "Contents/MacOS/MoonScribe が存在しない"
fi

if [ -x "$APP/Contents/MacOS/MoonScribe" ]; then
  pass "MoonScribe バイナリが実行可能"
else
  fail "MoonScribe バイナリに実行権限がない"
fi

# ---- DoD 3: web リソースが配置される ----
if [ -d "$APP/Contents/Resources/web" ]; then
  pass "Contents/Resources/web/ が存在する"
else
  fail "Contents/Resources/web/ が存在しない"
fi

for f in index.html app.js editor.js preview.js bridge.js sanitize.js styles.css; do
  if [ -f "$APP/Contents/Resources/web/$f" ]; then
    pass "Resources/web/$f が存在する"
  else
    fail "Resources/web/$f が存在しない"
  fi
done

# ---- DoD 4: Info.plist の必須キーと値 ----
PLIST="$APP/Contents/Info.plist"
if [ -f "$PLIST" ]; then
  pass "Info.plist が存在する"

  for key in CFBundleIdentifier CFBundleName CFBundleExecutable; do
    if grep -A1 "<key>$key</key>" "$PLIST" | grep -q "<string>[^<][^<]*</string>"; then
      pass "Info.plist に $key の値が設定されている"
    else
      fail "Info.plist に $key の値がないか空"
    fi
  done

  # 具体的な値の確認（PlistBuddy で XML 構造に依存せず検証）
  IDENTIFIER=$(/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "$PLIST" 2>/dev/null)
  if [ "$IDENTIFIER" = "com.moonscribe.app" ]; then
    pass "CFBundleIdentifier が com.moonscribe.app に設定されている"
  else
    fail "CFBundleIdentifier が com.moonscribe.app でない (実際: ${IDENTIFIER:-''})"
  fi

  NAME=$(/usr/libexec/PlistBuddy -c "Print :CFBundleName" "$PLIST" 2>/dev/null)
  if [ "$NAME" = "MoonScribe" ]; then
    pass "CFBundleName が MoonScribe に設定されている"
  else
    fail "CFBundleName が MoonScribe でない (実際: ${NAME:-''})"
  fi

  EXECUTABLE=$(/usr/libexec/PlistBuddy -c "Print :CFBundleExecutable" "$PLIST" 2>/dev/null)
  if [ "$EXECUTABLE" = "MoonScribe" ]; then
    pass "CFBundleExecutable が MoonScribe に設定されている"
  else
    fail "CFBundleExecutable が MoonScribe でない (実際: ${EXECUTABLE:-''})"
  fi
else
  fail "Info.plist が存在しない"
fi

# ---- アイコン（DoD 外・警告のみ）----
if [ -f "$APP/Contents/Resources/AppIcon.icns" ]; then
  pass "AppIcon.icns が配置されている"
else
  warn "AppIcon.icns が存在しない（DoD 外）"
fi

# ---- DoD 7: README.md に CLI 起動手順が記載されている ----
if grep -q "ln -s" README.md && grep -q "moon-scribe" README.md; then
  pass "README.md に CLI 起動手順（ln -s / moon-scribe）が記載されている"
else
  fail "README.md に CLI 起動手順が記載されていない"
fi

# ---- 結果サマリ ----
echo ""
echo "=== 結果: ${PASS} passed, ${FAIL} failed ==="

if [ "$FAIL" -gt 0 ]; then
  exit 1
fi
