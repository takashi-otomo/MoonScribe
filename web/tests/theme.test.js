import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { initTheme, toggleTheme, getTheme } from '../theme.js';

describe('initTheme', () => {
  test('localStorage に "dark" が保存されている場合、ダークテーマで初期化する', () => {
    // Given
    const storage = { getItem: () => 'dark' };

    // When
    const theme = initTheme({ storage, prefersColorScheme: 'light' });

    // Then
    assert.strictEqual(theme, 'dark');
  });

  test('localStorage に "light" が保存されている場合、ライトテーマで初期化する', () => {
    // Given
    const storage = { getItem: () => 'light' };

    // When
    const theme = initTheme({ storage, prefersColorScheme: 'dark' });

    // Then
    assert.strictEqual(theme, 'light');
  });

  test('localStorage 未設定かつ OS がダークモードの場合、ダークテーマを返す', () => {
    // Given
    const storage = { getItem: () => null };

    // When
    const theme = initTheme({ storage, prefersColorScheme: 'dark' });

    // Then
    assert.strictEqual(theme, 'dark');
  });

  test('localStorage 未設定かつ OS がライトモードの場合、ライトテーマを返す', () => {
    // Given
    const storage = { getItem: () => null };

    // When
    const theme = initTheme({ storage, prefersColorScheme: 'light' });

    // Then
    assert.strictEqual(theme, 'light');
  });

  test('localStorage の値が OS テーマより優先される', () => {
    // Given: localStorage は light、OS は dark
    const storage = { getItem: () => 'light' };

    // When
    const theme = initTheme({ storage, prefersColorScheme: 'dark' });

    // Then: localStorage が優先
    assert.strictEqual(theme, 'light');
  });
});

describe('toggleTheme', () => {
  test('"light" → "dark" に切り替える', () => {
    // Given / When
    const result = toggleTheme('light');

    // Then
    assert.strictEqual(result, 'dark');
  });

  test('"dark" → "light" に切り替える', () => {
    // Given / When
    const result = toggleTheme('dark');

    // Then
    assert.strictEqual(result, 'light');
  });

  test('連続呼び出しで正しく反転する', () => {
    // Given / When
    const t1 = toggleTheme('light');  // dark
    const t2 = toggleTheme(t1);       // light
    const t3 = toggleTheme(t2);       // dark

    // Then
    assert.strictEqual(t3, 'dark');
  });
});

describe('initTheme — エッジケース', () => {
  test('localStorage に無効な値が保存されている場合、OS テーマにフォールバック', () => {
    // Given
    const storage = { getItem: () => 'invalid-value' };

    // When
    const theme = initTheme({ storage, prefersColorScheme: 'dark' });

    // Then
    assert.strictEqual(theme, 'dark');
  });
});

describe('getTheme', () => {
  test('Node.js 環境（document 未定義）では null を返す', () => {
    // Given: Node.js テスト環境では document が存在しない

    // When
    const result = getTheme();

    // Then
    assert.strictEqual(result, null);
  });
});
