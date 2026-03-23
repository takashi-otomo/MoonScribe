# Makefile — MoonScribe 統合チェックコマンド
#
# Issue #56: moon check と TypeScript チェックを同一コマンドで実行する。
# moon ツールは外部コマンドフックをサポートしないため、
# Makefile の check ターゲットで統合する。

.PHONY: check lint format test build

## check: MoonBit + TypeScript の型チェック・Lint を一括実行
## typecheck と lint は独立しているため並列実行する
check:
	moon check
	cd bun && (bun run typecheck & bun run lint) && wait

## lint: TypeScript ESLint のみ実行
lint:
	cd bun && bun run lint

## format: Prettier でフォーマット
format:
	cd bun && bun run format

## test: 全テスト実行（MoonBit + bun test）
test:
	moon test
	cd bun && bun test

## build: MoonBit ビルド
build:
	moon build
