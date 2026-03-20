import { test } from 'node:test';
import assert from 'node:assert/strict';

// DOM モック（Node.js 環境用）- bridge.js をインポートする前に設定する
const mockEditor = { value: '' };
global.document = {
  getElementById: (id) => id === 'editor' ? mockEditor : null,
};

// bridge.js を動的インポート（DOM モック設定後に解決される）
const { setInitialContent } = await import('../bridge.js');

test('setInitialContent: エディタにコンテンツをセットする', () => {
  // Given
  const content = '# Hello MoonScribe';
  // When
  setInitialContent(content);
  // Then
  assert.strictEqual(mockEditor.value, content);
});

test('setInitialContent: 空文字でエディタをクリアできる', () => {
  // Given
  mockEditor.value = '既存のコンテンツ';
  const content = '';
  // When
  setInitialContent(content);
  // Then
  assert.strictEqual(mockEditor.value, '');
});

test('setInitialContent: 特殊文字を含む内容を正しくセットする', () => {
  // Given
  const content = '# テスト\n\n<script>alert("xss")</script>';
  // When
  setInitialContent(content);
  // Then: JS Bridge はコンテンツをそのままエディタに設定する（エスケープはプレビュー側の責務）
  assert.strictEqual(mockEditor.value, content);
});
