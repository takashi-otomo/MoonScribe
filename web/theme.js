/**
 * theme.js — テーマ制御モジュール (Issue #62)
 *
 * OS の prefers-color-scheme に追従しつつ、手動切り替えも可能。
 * テーマ状態は localStorage に保存し、再起動後も引き継ぐ。
 *
 * Public API:
 *   initTheme({ storage?, prefersColorScheme? }) → 'dark' | 'light'
 *   toggleTheme(currentTheme) → 'dark' | 'light'
 *   getTheme() → 'dark' | 'light' | null
 */

const STORAGE_KEY = 'moonscribe:theme';
const VALID_THEMES = new Set(['dark', 'light']);

// MediaQuery リスナーの重複登録防止フラグ
let _mqListenerRegistered = false;

/**
 * テーマを初期化する。
 * 優先順: localStorage 保存値 > OS prefers-color-scheme。
 *
 * @param {object} [opts]
 * @param {{ getItem(key: string): string|null }} [opts.storage]
 *   - localStorage 互換オブジェクト（テスト時にモック可能）
 * @param {'dark'|'light'|null} [opts.prefersColorScheme]
 *   - OS テーマの文字列。省略時は window.matchMedia で検出する
 * @returns {'dark'|'light'} 適用したテーマ
 */
export function initTheme({ storage = _defaultStorage(), prefersColorScheme = null } = {}) {
  // 1. localStorage の保存値を優先（有効値のみ）
  const saved = storage?.getItem(STORAGE_KEY);
  const theme = VALID_THEMES.has(saved)
    ? saved
    : _resolveOsTheme(prefersColorScheme);

  _applyTheme(theme);
  _setupMediaQueryListener(storage);
  return theme;
}

/**
 * テーマを切り替える（light → dark / dark → light）。
 * localStorage に保存する。
 *
 * @param {'dark'|'light'} [currentTheme] 現在のテーマ。省略時は DOM から現在のテーマを読み取る。
 * @returns {'dark'|'light'} 切り替え後のテーマ
 */
export function toggleTheme(currentTheme) {
  const current = currentTheme ?? getTheme() ?? _resolveOsTheme(null);
  const next = current === 'light' ? 'dark' : 'light';
  _applyTheme(next);
  _persistTheme(next);
  return next;
}

/**
 * 現在適用中のテーマを返す。
 * @returns {'dark'|'light'|null}
 */
export function getTheme() {
  if (typeof document === 'undefined') return null;
  const val = document.documentElement.getAttribute('data-theme');
  return VALID_THEMES.has(val) ? val : null;
}

// ── Private ──────────────────────────────────────────────────────────────────

/** OS テーマを検出して返す */
function _resolveOsTheme(prefersColorScheme) {
  if (prefersColorScheme !== null) {
    return prefersColorScheme === 'dark' ? 'dark' : 'light';
  }
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'dark'; // フォールバック
}

/** html[data-theme] を更新し、Mermaid / ツールバーボタンも連動させる */
function _applyTheme(theme) {
  if (typeof document === 'undefined') return;

  document.documentElement.setAttribute('data-theme', theme);

  // Mermaid テーマ連動（初期化済みの場合のみ）
  if (globalThis.mermaid) {
    globalThis.mermaid.initialize({
      startOnLoad: false,
      theme: theme,
      securityLevel: 'strict',
    });
  }

  // ツールバーボタンの表示更新
  const btn = document.getElementById('theme-toggle');
  if (btn) {
    btn.textContent = theme === 'dark' ? '☀️' : '🌙';
    btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    btn.setAttribute('aria-label', theme === 'dark' ? 'ライトモードに切り替える' : 'ダークモードに切り替える');
  }
}

/** localStorage にテーマを保存する */
function _persistTheme(theme) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, theme);
    }
  } catch {
    // QuotaExceededError 等のアクセス失敗は無視する
  }
}

/**
 * OS テーマ変更のリスナーを登録する。
 * localStorage に手動設定がない場合のみ追従する。
 */
function _setupMediaQueryListener(storage) {
  if (_mqListenerRegistered) return;
  if (typeof window === 'undefined' || !window.matchMedia) return;
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', (e) => {
    const saved = storage?.getItem(STORAGE_KEY);
    if (!VALID_THEMES.has(saved)) {
      // 手動設定なし → OS に追従
      _applyTheme(e.matches ? 'dark' : 'light');
    }
  });
  _mqListenerRegistered = true;
}

/** Node.js テスト環境でも安全な localStorage のデフォルト */
function _defaultStorage() {
  if (typeof localStorage !== 'undefined') return localStorage;
  return { getItem: () => null, setItem: () => {} };
}
