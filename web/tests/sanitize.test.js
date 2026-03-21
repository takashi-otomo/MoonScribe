import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeHtml, escapeHtml } from '../sanitize.js';

describe('escapeHtml', () => {
  test('& を &amp; にエスケープする', () => {
    assert.equal(escapeHtml('a & b'), 'a &amp; b');
  });

  test('< を &lt; にエスケープする', () => {
    assert.equal(escapeHtml('<div>'), '&lt;div&gt;');
  });

  test('> を &gt; にエスケープする', () => {
    assert.equal(escapeHtml('a > b'), 'a &gt; b');
  });

  test('" を &quot; にエスケープする', () => {
    assert.equal(escapeHtml('"text"'), '&quot;text&quot;');
  });

  test("' を &#x27; にエスケープする", () => {
    assert.equal(escapeHtml("it's"), 'it&#x27;s');
  });

  test('複合ペイロード <script>alert("xss")</script> を全エスケープする', () => {
    const result = escapeHtml('<script>alert("xss")</script>');
    assert.ok(!result.includes('<'), '< が残っている');
    assert.ok(!result.includes('>'), '> が残っている');
    assert.ok(!result.includes('"'), '" が残っている');
    assert.equal(result, '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
  });
});

describe('sanitizeHtml', () => {
  test('<script> タグを除去する', () => {
    // Given
    const input = '<script>alert("xss")</script><p>text</p>';
    // When
    const result = sanitizeHtml(input);
    // Then
    assert.ok(!result.includes('<script>'), 'script タグが残っている');
    assert.ok(result.includes('<p>text</p>'), 'p タグが消えた');
  });

  test('<SCRIPT> 大文字タグを除去する', () => {
    // Given
    const input = '<SCRIPT>alert("xss")</SCRIPT><p>text</p>';
    // When
    const result = sanitizeHtml(input);
    // Then
    assert.ok(!result.toLowerCase().includes('<script>'), '大文字 SCRIPT タグが残っている');
    assert.ok(result.includes('<p>text</p>'), 'p タグが消えた');
  });

  test('スクリプト本文がテキストとして残らない', () => {
    // Given
    const input = '<script>alert("xss")</script><p>safe</p>';
    // When
    const result = sanitizeHtml(input);
    // Then
    assert.ok(!result.includes('alert('), 'スクリプト本文が残っている');
  });

  test('onclick 属性（ダブルクォート）を除去する', () => {
    // Given
    const input = '<button onclick="evil()">click</button>';
    // When
    const result = sanitizeHtml(input);
    // Then
    assert.ok(!result.includes('onclick'), 'onclick 属性が残っている');
  });

  test("onclick 属性（シングルクォート）を除去する", () => {
    // Given
    const input = "<button onclick='evil()'>click</button>";
    // When
    const result = sanitizeHtml(input);
    // Then
    assert.ok(!result.includes('onclick'), 'シングルクォート onclick 属性が残っている');
  });

  test('onerror 属性を除去する', () => {
    // Given
    const input = '<img src="x" onerror="evil()">';
    // When
    const result = sanitizeHtml(input);
    // Then
    assert.ok(!result.includes('onerror'), 'onerror 属性が残っている');
  });

  test('href="javascript:" を除去する', () => {
    // Given
    const input = '<a href="javascript:evil()">click</a>';
    // When
    const result = sanitizeHtml(input);
    // Then
    assert.ok(!result.includes('javascript:'), 'javascript: スキームが残っている');
  });

  test('src="javascript:" を除去する', () => {
    // Given
    const input = '<img src="javascript:evil()">';
    // When
    const result = sanitizeHtml(input);
    // Then
    assert.ok(!result.includes('javascript:'), 'src の javascript: スキームが残っている');
  });

  test('href="data:" を除去する', () => {
    // Given
    const input = '<a href="data:text/html,<script>alert(1)</script>">click</a>';
    // When
    const result = sanitizeHtml(input);
    // Then
    assert.ok(!result.includes('data:'), 'data: URI スキームが残っている');
  });

  test('href="vbscript:" を除去する', () => {
    // Given
    const input = '<a href="vbscript:evil()">click</a>';
    // When
    const result = sanitizeHtml(input);
    // Then
    assert.ok(!result.includes('vbscript:'), 'vbscript: スキームが残っている');
  });

  test('<style> タグを除去する', () => {
    // Given
    const input = '<style>body { background: red; }</style><p>text</p>';
    // When
    const result = sanitizeHtml(input);
    // Then
    assert.ok(!result.includes('<style>'), 'style タグが残っている');
    assert.ok(result.includes('<p>text</p>'), 'p タグが消えた');
  });

  test('値なし on* 属性を除去する', () => {
    // Given
    const input = '<div onclick>click</div>';
    // When
    const result = sanitizeHtml(input);
    // Then
    assert.ok(!result.includes('onclick'), '値なし onclick 属性が残っている');
  });

  test('スペースなし onerror 属性（属性連続）を除去する', () => {
    // Given: <img src="x"onerror="alert(1)"> — 属性間にスペースなし
    const input = '<img src="x"onerror="alert(1)">';
    // When
    const result = sanitizeHtml(input);
    // Then
    assert.ok(!result.includes('onerror'), 'スペースなし onerror 属性が残っている');
  });

  test('スペースなし onerror 属性（クォートなし値）を除去する', () => {
    // Given: クォートなし + スペースなし
    const input = '<img src="x"onerror=alert(1)>';
    // When
    const result = sanitizeHtml(input);
    // Then
    assert.ok(!result.includes('onerror'), 'クォートなし onerror 属性が残っている');
  });

  test('スペースなし onerror 属性（シングルクォート値）を除去する', () => {
    // Given: シングルクォート + スペースなし
    const input = "<img src='x'onerror='alert(1)'>";
    // When
    const result = sanitizeHtml(input);
    // Then
    assert.ok(!result.includes('onerror'), 'シングルクォート onerror 属性が残っている');
  });

  test('= の前後に空白がある onerror 属性を除去する', () => {
    // Given: onerror = "..." (= 前後にスペース)
    const input = '<img src=x onerror = "alert(1)">';
    // When
    const result = sanitizeHtml(input);
    // Then
    assert.ok(!result.includes('onerror'), '= 前後空白の onerror 属性が残っている');
  });

  test('href に HTML エンティティエンコードされた javascript: を除去する', {
    // Node.js には DOMParser がないため正規表現フォールバックでは検出不可
    // ブラウザ/WebView 環境では DOMParser が自動デコードして検出・除去する
    skip: typeof DOMParser === 'undefined',
  }, () => {
    // Given: &#106; = 'j' → javascript: に相当するエンティティエンコード
    const input = '<a href="&#106;avascript:alert(1)">click</a>';
    // When
    const result = sanitizeHtml(input);
    // Then: href が # に置換されていること
    assert.ok(!result.includes('javascript:'), 'エンティティエンコードされた javascript: が残っている');
    assert.ok(!result.includes('&#106;'), 'エンティティエンコードされた URI が残っている');
  });

  test('通常の HTML タグは保持する', () => {
    // Given
    const input = '<h1>Title</h1><p>Text</p><strong>Bold</strong><em>Italic</em>';
    // When
    const result = sanitizeHtml(input);
    // Then
    assert.ok(result.includes('<h1>Title</h1>'), 'h1 が消えた');
    assert.ok(result.includes('<p>Text</p>'), 'p が消えた');
    assert.ok(result.includes('<strong>Bold</strong>'), 'strong が消えた');
    assert.ok(result.includes('<em>Italic</em>'), 'em が消えた');
  });

  test('空文字列は空文字列を返す', () => {
    // Given / When / Then
    assert.equal(sanitizeHtml(''), '');
  });
});
