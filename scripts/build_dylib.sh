#!/usr/bin/env bash
# scripts/build_dylib.sh — libmoonscribe.dylib ビルドスクリプト
#
# moon build --target native --shared は未サポートのため、
# moon build で C コードを生成後、clang で共有ライブラリとしてコンパイルする。
#
# 出力: dist/libmoonscribe.dylib
#
# 使い方:
#   bash scripts/build_dylib.sh
#   bash scripts/build_dylib.sh --release   # リリースビルド
#
# Issue #55: MoonBit コアのライブラリ化 [Phase 1]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_ROOT"

# ============================================================
# オプション解析
# ============================================================
BUILD_TYPE="debug"
if [[ "${1:-}" == "--release" ]]; then
  BUILD_TYPE="release"
fi

BUILD_DIR="_build/native/${BUILD_TYPE}/build"
OUT_DIR="dist"
DYLIB_NAME="libmoonscribe.dylib"
MOON_INCLUDE="$HOME/.moon/include"
if [[ ! -f "$MOON_INCLUDE/moonbit.h" ]]; then
  MOON_INCLUDE="$(moon env MOON_HOME 2>/dev/null)/include"
fi
if [[ ! -f "$MOON_INCLUDE/moonbit.h" ]]; then
  echo "ERROR: moonbit.h が見つかりません。MOON_HOME を確認してください。" >&2
  exit 1
fi

echo "=== libmoonscribe.dylib ビルド (${BUILD_TYPE}) ==="

# ============================================================
# Step 1: moon build で C コードを生成
# ============================================================
echo "[1/3] moon build --target native src/exports_main ..."
if [[ "$BUILD_TYPE" == "release" ]]; then
  moon build --target native --release src/exports_main
else
  moon build --target native src/exports_main
fi

GENERATED_C="${BUILD_DIR}/src/exports_main/exports_main.c"
if [[ ! -f "$GENERATED_C" ]]; then
  echo "ERROR: 生成された C ファイルが見つかりません: $GENERATED_C" >&2
  exit 1
fi

# ============================================================
# Step 2: 依存 .o/.a ファイルを収集
# ============================================================
RUNTIME_O="${BUILD_DIR}/runtime.o"
MOON_HOME_DIR="$(moon env MOON_HOME 2>/dev/null || echo "$HOME/.moon")"
MOONBIT_RUN_O="${MOON_HOME_DIR}/lib/libmoonbitrun.o"
BACKTRACE_A="${MOON_HOME_DIR}/lib/libbacktrace.a"

ASYNC_LIBS=(
  "${BUILD_DIR}/.mooncakes/moonbitlang/async/internal/c_buffer/libc_buffer.a"
  "${BUILD_DIR}/.mooncakes/moonbitlang/async/internal/env_util/libenv_util.a"
  "${BUILD_DIR}/.mooncakes/moonbitlang/async/internal/os_string/libos_string.a"
  "${BUILD_DIR}/.mooncakes/moonbitlang/async/os_error/libos_error.a"
  "${BUILD_DIR}/.mooncakes/moonbitlang/async/internal/fd_util/libfd_util.a"
  "${BUILD_DIR}/.mooncakes/moonbitlang/async/internal/time/libtime.a"
  "${BUILD_DIR}/.mooncakes/moonbitlang/async/internal/event_loop/libevent_loop.a"
  "${BUILD_DIR}/.mooncakes/moonbitlang/async/fs/libfs.a"
)

# ============================================================
# Step 3: clang で共有ライブラリとしてコンパイル
# ============================================================
echo "[2/3] clang で ${DYLIB_NAME} を生成 ..."

mkdir -p "$OUT_DIR"

clang \
  -dynamiclib \
  -fPIC \
  -fwrapv \
  -fno-strict-aliasing \
  -Wno-unused-value \
  -I"$MOON_INCLUDE" \
  -o "${OUT_DIR}/${DYLIB_NAME}" \
  -Wl,-install_name,"@rpath/${DYLIB_NAME}" \
  "$MOONBIT_RUN_O" \
  "$GENERATED_C" \
  "$RUNTIME_O" \
  "${ASYNC_LIBS[@]}" \
  -lm \
  src/ffi/save_io.c \
  src/ffi/dialog.m \
  src/exports_main/exports_api.c \
  -framework AppKit \
  -framework UniformTypeIdentifiers \
  "$BACKTRACE_A"

echo "[3/3] 完了: ${OUT_DIR}/${DYLIB_NAME}"
file "${OUT_DIR}/${DYLIB_NAME}"
echo ""
echo "エクスポートシンボル:"
nm "${OUT_DIR}/${DYLIB_NAME}" | grep -E "T _moonscribe_" | sed 's/^/  /'
