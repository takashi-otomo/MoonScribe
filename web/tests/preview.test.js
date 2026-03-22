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

  test('コードブロック内の <script> タグが HTML エスケープされる', () => {
    // Given: コードブロック内に XSS ペイロード
    const input = '```\n<script>alert("xss")</script>\n```';
    // When
    const result = renderMarkdown(input);
    // Then: タグとして解釈されず、エスケープ済みテキストとして残ること
    assert.ok(!result.includes('<script>'), 'script タグがそのまま残っている');
    assert.ok(result.includes('&lt;script&gt;'), 'エスケープされた文字列が見つからない');
  });

  test('インラインコード内の <img onerror> が HTML エスケープされる', () => {
    // Given: インラインコード内に XSS ペイロード
    const input = '`<img src=x onerror=alert(1)>`';
    // When
    const result = renderMarkdown(input);
    // Then: タグとして解釈されず、エスケープ済みテキストとして残ること
    assert.ok(!result.includes('<img'), 'img タグがそのまま残っている');
    assert.ok(result.includes('&lt;img'), 'エスケープされた文字列が見つからない');
  });

  // --- Issue #38: プレースホルダー方式 ---

  test('#38: コードブロック内の **bold** がエスケープされずに ** のまま保持される', () => {
    // Given: コードブロック内に bold マークアップ
    const input = '```\n**bold** text\n```';
    // When
    const result = renderMarkdown(input);
    // Then: ** がそのまま code/pre 内に残ること（<strong> や &lt;strong&gt; にならない）
    assert.ok(!result.includes('<strong>'), `コードブロック内で strong 変換された: ${result}`);
    assert.ok(!result.includes('&lt;strong&gt;'), `** が strong にエスケープされた: ${result}`);
    assert.ok(result.includes('**bold**'), `** がそのまま保持されていない: ${result}`);
  });

  test('#38: コードブロック内の *italic* がエスケープされずに * のまま保持される', () => {
    // Given
    const input = '```\n*italic* text\n```';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(!result.includes('<em>'), `コードブロック内で em 変換された: ${result}`);
    assert.ok(!result.includes('&lt;em&gt;'), `* が em にエスケープされた: ${result}`);
    assert.ok(result.includes('*italic*'), `* がそのまま保持されていない: ${result}`);
  });

  test('#38: <pre> 内に <br> が挿入されない', () => {
    // Given: 複数行のコードブロック
    const input = '```\nline1\nline2\nline3\n```';
    // When
    const result = renderMarkdown(input);
    // Then: pre タグ内に <br> が無いこと
    const preMatch = result.match(/<pre>[\s\S]*?<\/pre>/);
    assert.ok(preMatch, 'pre タグが見つからない');
    assert.ok(!preMatch[0].includes('<br>'), `pre 内に br が挿入された: ${preMatch[0]}`);
  });

  // --- Issue #43: H4–H6 見出し ---

  test('#43: #### Hello を <h4>Hello</h4> に変換する', () => {
    // Given / When / Then
    assert.ok(renderMarkdown('#### Hello').includes('<h4>Hello</h4>'));
  });

  test('#43: ##### Hello を <h5>Hello</h5> に変換する', () => {
    // Given / When / Then
    assert.ok(renderMarkdown('##### Hello').includes('<h5>Hello</h5>'));
  });

  test('#43: ###### Hello を <h6>Hello</h6> に変換する', () => {
    // Given / When / Then
    assert.ok(renderMarkdown('###### Hello').includes('<h6>Hello</h6>'));
  });

  test('#43: H1–H3 の既存動作が壊れない', () => {
    // Given / When / Then
    assert.ok(renderMarkdown('# H1').includes('<h1>H1</h1>'));
    assert.ok(renderMarkdown('## H2').includes('<h2>H2</h2>'));
    assert.ok(renderMarkdown('### H3').includes('<h3>H3</h3>'));
  });

  // --- Issue #44: リスト・引用・リンク・画像 ---

  test('#44: - 項目 を <ul><li> としてレンダリングする', () => {
    // Given
    const input = '- item1\n- item2';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('<ul>'), `ul タグなし: ${result}`);
    assert.ok(result.includes('<li>item1</li>'), `li タグなし: ${result}`);
    assert.ok(result.includes('<li>item2</li>'), `li タグなし: ${result}`);
  });

  test('#44: * 項目 を <ul><li> としてレンダリングする', () => {
    // Given
    const input = '* item1\n* item2';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('<ul>'), `ul タグなし: ${result}`);
    assert.ok(result.includes('<li>item1</li>'), `li タグなし: ${result}`);
  });

  test('#44: - [ ] タスクリストが未チェックのチェックボックスとして表示される', () => {
    // Given
    const input = '- [ ] todo item';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(
      result.includes('<input') && result.includes('type="checkbox"') && result.includes('disabled'),
      `チェックボックスが生成されない: ${result}`
    );
    assert.ok(!result.includes('checked'), `未チェックなのに checked が付いた: ${result}`);
  });

  test('#44: - [x] タスクリストがチェック済みチェックボックスとして表示される', () => {
    // Given
    const input = '- [x] done item';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(
      result.includes('type="checkbox"') && result.includes('checked'),
      `checked チェックボックスが生成されない: ${result}`
    );
  });

  test('#44: > テキスト を <blockquote> としてレンダリングする', () => {
    // Given
    const input = '> blockquote text';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('<blockquote>'), `blockquote タグなし: ${result}`);
    assert.ok(result.includes('blockquote text'), `テキストなし: ${result}`);
  });

  test('#44: [text](url) を <a> タグとしてレンダリングする', () => {
    // Given
    const input = '[OpenAI](https://openai.com)';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('<a '), `a タグなし: ${result}`);
    assert.ok(result.includes('href="https://openai.com"'), `href なし: ${result}`);
    assert.ok(result.includes('>OpenAI<'), `リンクテキストなし: ${result}`);
  });

  test('#44: ![alt](url) を <img> タグとしてレンダリングする', () => {
    // Given
    const input = '![alt text](https://example.com/img.png)';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('<img '), `img タグなし: ${result}`);
    assert.ok(result.includes('src="https://example.com/img.png"'), `src なし: ${result}`);
    assert.ok(result.includes('alt="alt text"'), `alt なし: ${result}`);
  });

  // --- P0: URL セキュリティ（gemini-code-assist P0 指摘対応） ---

  test('P0: [link](javascript:alert(1)) の href が # に置換される', () => {
    // Given
    const input = '[link](javascript:alert(1))';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(!result.includes('javascript:'), `javascript: スキームが残っている: ${result}`);
    assert.ok(result.includes('href="#"'), `href が # に置換されていない: ${result}`);
  });

  test('P0: ![alt](javascript:alert(1)) の src が # に置換される', () => {
    // Given
    const input = '![img](javascript:alert(1))';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(!result.includes('javascript:'), `javascript: スキームが残っている: ${result}`);
    assert.ok(result.includes('src="#"'), `src が # に置換されていない: ${result}`);
  });

  test('P0: alt 属性内の " がエスケープされる', () => {
    // Given
    const input = '![alt"text](https://example.com/img.png)';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(!result.includes('alt="alt"text"'), `alt の " がエスケープされていない: ${result}`);
    assert.ok(result.includes('alt="alt&quot;text"'), `alt のエスケープが見つからない: ${result}`);
  });
});
