import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown } from '../preview.js';

describe('renderMarkdown', () => {
  test('# Hello を <h1>Hello</h1> に変換する', () => {
    // Given
    const input = '# Hello';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('<h1>Hello</h1>'), `h1 変換失敗: ${result}`);
  });

  test('## Hello を <h2>Hello</h2> に変換する', () => {
    // Given / When / Then
    assert.ok(renderMarkdown('## Hello').includes('<h2>Hello</h2>'));
  });

  test('### Hello を <h3>Hello</h3> に変換する', () => {
    // Given / When / Then
    assert.ok(renderMarkdown('### Hello').includes('<h3>Hello</h3>'));
  });

  test('**text** を <strong>text</strong> に変換する', () => {
    // Given / When
    const result = renderMarkdown('**Bold**');
    // Then
    assert.ok(result.includes('<strong>Bold</strong>'), `strong 変換失敗: ${result}`);
  });

  test('*text* を <em>text</em> に変換する', () => {
    // Given / When
    const result = renderMarkdown('*Italic*');
    // Then
    assert.ok(result.includes('<em>Italic</em>'), `em 変換失敗: ${result}`);
  });

  test('空文字列を渡した場合は空文字列を返す', () => {
    // Given / When / Then
    assert.equal(renderMarkdown(''), '');
  });

  test('<script> を含む入力が renderMarkdown() を通じてサニタイズされる', () => {
    // Given
    const input = '<script>alert(1)</script>';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(!result.includes('<script>'), 'script タグがサニタイズされていない');
  });
});
