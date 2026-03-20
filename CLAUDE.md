# AI Agent Execution Guidelines (MoonScribe)

Guidelines for AI agent autonomous task execution for MoonScribe — a native macOS Markdown editor built with MoonBit.

## 1. Core Principles
- **Code-Focused**: Prioritize writing correct, working MoonBit code. No unnecessary explanation.
- **Autonomous Execution**: Act immediately with minimal confirmation.
- **Language**: All responses to users must be in **Japanese**.
- **Sync Policy**: Changes to `CLAUDE.md` must be mirrored in `CLAUDE_ja.md`.
- **Context Compression**: Use English for `CLAUDE.md` to minimize token usage.

## 2. Project Overview
- **Language**: MoonBit (native backend)
- **Platform**: macOS (Apple Silicon / Intel)
- **UI**: WebView hybrid (`justjavac/moonbit-webview`)
- **CLI**: `moon-scribe [file_path]` — opens specified Markdown file on launch

## 3. Directory Structure
```
src/
  main/   # Entry point: arg parsing, file loading, WebView launch (main.mbt)
  lib/    # Core logic: Markdown parser (parser.mbt), file I/O (fs.mbt)
  ffi/    # C-FFI wrappers: WebView bindings (webview.mbt)
web/      # Frontend: Vanilla JS editor + preview
```

## 4. Execution Rules
### Immediate Execution (No confirmation)
- **Code**: Bug fixes, new features, refactoring, performance improvements.
- **Files**: Modify/update existing source files.
- **Tests**: Write and run unit tests (`moon test`).
- **Dependencies**: Add/update packages in `moon.mod.json`.

### Confirmation Required
- **FFI**: Changes to C-FFI interfaces or native bindings.
- **Breaking Changes**: Major restructuring of module layout or public API.
- **Security**: Any operation involving file system paths from user input.

## 5. Development Workflow
1. **Native Layer** (`src/`): Implement MoonBit logic — arg parsing, file I/O, bridge calls.
2. **FFI Layer** (`src/ffi/`): Wrap native APIs (WebView, OS calls) via C-FFI.
3. **Frontend** (`web/`): Implement editor/preview UI in Vanilla JS.

## 6. Commands
- Build: `moon build`
- Test: `moon test`
- Check: `moon check`
- Run: `moon run src/main`

## 7. Quality Standards
- Zero errors/warnings on `moon check`.
- No hardcoded file paths — always use CLI args or constants.
- Business logic (Markdown parsing, file I/O) stays in `src/lib/`.
- FFI wrappers stay thin; no logic in `src/ffi/`.

## 8. Completion Reports
- **Partial**: "## 実行完了\n### 変更内容\n- [詳細]\n### 次のステップ\n- [作業]"
- **Full**: "May the Force be with you."
