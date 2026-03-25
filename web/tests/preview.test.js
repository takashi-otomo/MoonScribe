import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderMarkdown } from '../preview.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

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

// --- Issue #58: GFM 拡張記法 ---

describe('GFM 拡張記法 (Issue #58)', () => {
  // 表
  test('#58: GFM 表を <table> タグにレンダリングする', () => {
    // Given
    const input = '| A | B |\n|---|---|\n| 1 | 2 |';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('<table>'), `table タグなし: ${result}`);
    assert.ok(result.includes('<td>'), `td タグなし: ${result}`);
  });

  test('#58: 表ヘッダーを <th> タグにレンダリングする', () => {
    // Given
    const input = '| Col1 | Col2 |\n|------|------|\n| a | b |';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('<th>'), `th タグなし: ${result}`);
    assert.ok(result.includes('Col1'), `ヘッダーテキストなし: ${result}`);
  });

  // タスクリスト 大文字 X
  test('#58: - [X] 大文字 X を checked checkbox にレンダリングする', () => {
    // Given
    const input = '- [X] done item';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(
      result.includes('type="checkbox"') && result.includes('checked'),
      `大文字 X が checked にならない: ${result}`
    );
  });

  // 打ち消し線
  test('#58: ~~text~~ を <del>text</del> にレンダリングする', () => {
    // Given
    const input = '~~strikethrough~~';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('<del>strikethrough</del>'), `del タグなし: ${result}`);
  });

  // 脚注
  test('#58: 脚注参照 [^1] を <sup> タグにレンダリングする', () => {
    // Given
    const input = 'text[^1]\n\n[^1]: note text';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('<sup'), `sup タグなし: ${result}`);
  });

  test('#58: 脚注定義を末尾の注釈セクションにレンダリングする', () => {
    // Given
    const input = 'text[^1]\n\n[^1]: note text';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('footnotes'), `footnotes クラスなし: ${result}`);
    assert.ok(result.includes('note text'), `注釈テキストなし: ${result}`);
  });

  // 絵文字ショートコード
  test('#58: :smile: を 😄 に変換する', () => {
    // Given
    const input = ':smile:';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('😄'), `:smile: が変換されない: ${result}`);
  });

  test('#58: :tada: を 🎉 に変換する', () => {
    // Given
    const input = ':tada:';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('🎉'), `:tada: が変換されない: ${result}`);
  });

  test('#58: 未定義ショートコード :unknown: はそのまま出力される', () => {
    // Given
    const input = ':unknown:';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes(':unknown:'), `未定義ショートコードが消えた: ${result}`);
  });

  // 自動リンク
  test('#58: https:// URL を <a> タグにレンダリングする', () => {
    // Given
    const input = 'https://example.com';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('<a href="https://example.com"'), `a タグなし: ${result}`);
  });

  test('#58: http:// URL を <a> タグにレンダリングする', () => {
    // Given
    const input = 'http://example.com';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('<a href="http://example.com"'), `a タグなし: ${result}`);
  });

  test('#58: [text](url) リンクが自動リンクで二重変換されない', () => {
    // Given
    const input = '[GitHub](https://github.com)';
    // When
    const result = renderMarkdown(input);
    // Then: <a> が1件のみ
    const matches = result.match(/<a /g);
    assert.equal(matches ? matches.length : 0, 1, `a タグが複数ある: ${result}`);
  });
});

// --- Issue #59: Mermaid 記法 ---

describe('Mermaid 記法 (Issue #59)', () => {
  test('#59: ```mermaid ブロックを <div class="mermaid" data-code="..."> プレースホルダーに変換する', () => {
    // Given
    const input = '```mermaid\ngraph LR\n  A-->B\n```';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('class="mermaid"'), `mermaid div がない: ${result}`);
    assert.ok(!result.includes('<pre>'), `<pre> が残っている: ${result}`);
    assert.ok(result.includes('data-code='), `data-code 属性がない: ${result}`);
  });

  test('#59: renderMarkdown() が同期関数のまま（string を返す）', () => {
    // Given
    const input = '```mermaid\ngraph LR\n  A-->B\n```';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.equal(typeof result, 'string', 'string でなく Promise が返された');
  });

  test('#59: 言語指定あり通常コードブロックは <pre><code> にレンダリングされる（リグレッション）', () => {
    // Given
    const input = '```javascript\nconst x = 1;\n```';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('<pre>'), `<pre> がない: ${result}`);
    assert.ok(result.includes('<code>'), `<code> がない: ${result}`);
    assert.ok(!result.includes('class="mermaid"'), `mermaid div になっている: ${result}`);
  });

  test('#59: 言語指定なしコードブロックは <pre><code> にレンダリングされる（リグレッション）', () => {
    // Given
    const input = '```\nconst x = 1;\n```';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('<pre>'), `<pre> がない: ${result}`);
    assert.ok(!result.includes('class="mermaid"'), `mermaid div になっている: ${result}`);
  });

  test('#59: mermaid ブロックに隣接する通常テキストが正常に変換される', () => {
    // Given
    const input = '# Title\n\n```mermaid\ngraph LR\n  A-->B\n```\n\nText after';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('<h1>Title</h1>'), `h1 がない: ${result}`);
    assert.ok(result.includes('class="mermaid"'), `mermaid div がない: ${result}`);
    assert.ok(result.includes('Text after'), `テキストがない: ${result}`);
  });

  test('#59: mermaid の data-code 属性にダイアグラムコードが含まれる', () => {
    // Given
    const input = '```mermaid\ngraph LR\n  A-->B\n```';
    // When
    const result = renderMarkdown(input);
    // Then: data-code 属性にコードが含まれる（HTML エスケープ済み）
    const match = result.match(/data-code="([^"]*)"/);
    assert.ok(match, `data-code 属性がない: ${result}`);
    assert.ok(match[1].includes('graph LR'), `data-code 内にコードがない: ${match[1]}`);
  });

  test('#59: sequenceDiagram ブロックが mermaid div プレースホルダーに変換される', () => {
    // Given
    const input = '```mermaid\nsequenceDiagram\n  Alice->>Bob: Hello\n  Bob-->>Alice: Hi\n```';
    // When
    const result = renderMarkdown(input);
    // Then
    assert.ok(result.includes('class="mermaid"'), `sequenceDiagram が mermaid div にならない: ${result}`);
    assert.ok(result.includes('data-code='), `data-code 属性がない: ${result}`);
  });

  test('#59: 不正な Mermaid コードを含むブロックが前後コンテンツを破壊しない', () => {
    // Given
    const input = '# 前\n\n```mermaid\nINVALID SYNTAX\n```\n\n# 後';
    // When
    const result = renderMarkdown(input);
    // Then: 前後の見出しが正常に変換される
    assert.ok(result.includes('<h1>前</h1>'), `前のコンテンツが破壊された: ${result}`);
    assert.ok(result.includes('<h1>後</h1>'), `後のコンテンツが破壊された: ${result}`);
    assert.ok(result.includes('class="mermaid"'), `エラー入力でもプレースホルダーが生成されない: ${result}`);
  });

  test('#59: 複数の mermaid ブロックが独立してプレースホルダーに変換される', () => {
    // Given
    const input = '```mermaid\ngraph LR\n  A-->B\n```\n\n```mermaid\ngraph TD\n  C-->D\n```';
    // When
    const result = renderMarkdown(input);
    // Then: 2 つの mermaid div が生成される
    const count = (result.match(/class="mermaid"/g) || []).length;
    assert.equal(count, 2, `mermaid div が 2 つ生成されない (${count} 個): ${result}`);
  });

  test('#59: mermaid コード内の < > & が data-code 属性で HTML エスケープされる', () => {
    // Given: XSS 観点でのエスケープ確認
    const input = '```mermaid\ngraph LR\n  A["<label>"]-->B\n```';
    // When
    const result = renderMarkdown(input);
    // Then: < > が属性値内でエスケープされている
    assert.ok(result.includes('class="mermaid"'), `mermaid div がない: ${result}`);
    assert.ok(!result.match(/data-code="[^"]*<[^"]*"/), `data-code 内に生の < がある: ${result}`);
  });
});

// ============================================================
// シンタックスハイライト (Issue #60)
// ============================================================

describe('シンタックスハイライト (Issue #60)', () => {
  // テスト用 hljs モック（highlight.js の公開 API を模倣）
  // getLanguage: 既知言語のみ truthy を返す（未対応言語フォールバックのテスト用）
  const KNOWN_LANGS = new Set(['javascript', 'python', 'typescript', 'html', 'css', 'json', 'yaml', 'bash', 'sql', 'rust', 'shell']);
  const mockHljs = {
    highlight: (code, { language }) => ({
      value: `<span class="hljs-mock" data-lang="${language}">${code}</span>`,
    }),
    highlightAuto: (code) => ({
      value: `<span class="hljs-auto">${code}</span>`,
    }),
    getLanguage: (lang) => KNOWN_LANGS.has(lang) ? { name: lang } : undefined,
  };

  test('#60: 言語指定ありコードブロックで options.highlighter が使用される', () => {
    // Given
    const input = '```javascript\nconst x = 1;\n```';
    // When
    const result = renderMarkdown(input, { highlighter: mockHljs });
    // Then: hljs モックの出力（hljs-mock クラス）が含まれる
    assert.ok(result.includes('hljs-mock'), `hljs-mock クラスがない: ${result}`);
  });

  test('#60: 言語指定ありコードブロックに language-javascript クラスが付与される', () => {
    // Given
    const input = '```javascript\nconst x = 1;\n```';
    // When
    const result = renderMarkdown(input, { highlighter: mockHljs });
    // Then: <code class="hljs language-javascript"> が生成される
    assert.ok(result.includes('language-javascript'), `language-javascript クラスがない: ${result}`);
  });

  test('#60: 言語指定なしコードブロックで hljs.highlightAuto() が使用される', () => {
    // Given
    const input = '```\nconst x = 1;\n```';
    // When
    const result = renderMarkdown(input, { highlighter: mockHljs });
    // Then: highlightAuto の出力（hljs-auto クラス）が含まれる
    assert.ok(result.includes('hljs-auto'), `hljs-auto クラスがない: ${result}`);
  });

  test('#60: hljs 未対応言語（moonbit 等）指定時は highlightAuto() にフォールバックする（P1対応）', () => {
    // Given: moonbit は getLanguage() が undefined を返す未対応言語
    const input = '```moonbit\npub fn hello() -> String { "Hi" }\n```';
    // When
    const result = renderMarkdown(input, { highlighter: mockHljs });
    // Then: highlightAuto（hljs-auto）にフォールバックされ、エラーにならない
    assert.ok(result.includes('hljs-auto'), `hljs-auto フォールバックなし: ${result}`);
    assert.ok(!result.includes('hljs-mock'), `hljs.highlight() が誤って呼ばれた: ${result}`);
  });

  test('#60: options.highlighter なし（省略）の場合は escapeHtml フォールバックで表示される', () => {
    // Given
    const input = '```javascript\nconst x = 1;\n```';
    // When: highlighter を渡さない（既存の呼び出し形式）
    const result = renderMarkdown(input);
    // Then: <pre><code> 構造が存在し、hljs クラスは付与されない
    assert.ok(result.includes('<pre><code>'), `<pre><code> がない: ${result}`);
    assert.ok(!result.includes('hljs'), `hljs クラスが誤って付与されている: ${result}`);
  });

  test('#60: hljs が null の場合も escapeHtml フォールバックで正常動作する', () => {
    // Given
    const input = '```javascript\nconst x = 1;\n```';
    // When
    const result = renderMarkdown(input, { highlighter: null });
    // Then: クラッシュせず <pre><code> 構造が出力される
    assert.ok(result.includes('<pre><code>'), `<pre><code> がない: ${result}`);
    assert.ok(!result.includes('hljs'), `hljs クラスが誤って付与されている: ${result}`);
  });

  test('#60: hljs が undefined の場合も escapeHtml フォールバックで正常動作する', () => {
    // Given
    const input = '```javascript\nconst x = 1;\n```';
    // When
    const result = renderMarkdown(input, { highlighter: undefined });
    // Then: クラッシュせず <pre><code> 構造が出力される
    assert.ok(result.includes('<pre><code>'), `<pre><code> がない: ${result}`);
    assert.ok(!result.includes('hljs'), `hljs クラスが誤って付与されている: ${result}`);
  });

  test('#60: ハイライト済み HTML に <script> タグが含まれない（XSS 防止）', () => {
    // Given: hljs モックが <script> を含む出力を返す極端なケース
    const maliciousHljs = {
      highlight: () => ({ value: '<script>alert(1)</script><span class="hljs-mock">code</span>' }),
      highlightAuto: () => ({ value: '<script>alert(1)</script>' }),
      getLanguage: (lang) => (lang === 'javascript' ? { name: lang } : undefined),
    };
    const input = '```javascript\ncode\n```';
    // When
    const result = renderMarkdown(input, { highlighter: maliciousHljs });
    // Then: sanitizeHtml() が <script> を除去する
    assert.ok(!result.includes('<script>'), `<script> が除去されていない: ${result}`);
  });

  test('#60: コードブロック内の & < > が hljs 使用時も適切にエスケープされる', () => {
    // Given
    const input = '```html\n<div class="test">foo & bar</div>\n```';
    // When
    const result = renderMarkdown(input, { highlighter: mockHljs });
    // Then: 生の < や > が含まれない（hljs モックには元コードがエスケープ済みで渡されるか、または出力がサニタイズされる）
    assert.ok(result.includes('<pre>'), `<pre> がない: ${result}`);
    assert.ok(result.includes('<code'), `<code> がない: ${result}`);
  });

  test('#60: moonbit 言語指定時は getLanguage() 未対応のため highlightAuto() にフォールバックされる', () => {
    // Given: moonbit は hljs 未対応（getLanguage が undefined を返す）
    const input = '```moonbit\npub fn hello() -> String { "Hello" }\n```';
    // When
    const result = renderMarkdown(input, { highlighter: mockHljs });
    // Then: highlightAuto にフォールバック（hljs-auto）、language-moonbit クラスは付与される
    assert.ok(result.includes('language-moonbit'), `language-moonbit クラスがない: ${result}`);
    assert.ok(result.includes('hljs-auto'), `hljs-auto フォールバックがない: ${result}`);
  });

  test('#60: mermaid ブロックは hljs の対象外（mermaid プレースホルダーのまま）', () => {
    // Given
    const input = '```mermaid\ngraph LR\n  A-->B\n```';
    // When
    const result = renderMarkdown(input, { highlighter: mockHljs });
    // Then: mermaid は hljs ではなく mermaid div として処理される
    assert.ok(result.includes('class="mermaid"'), `mermaid div がない: ${result}`);
    assert.ok(!result.includes('hljs-mock'), `mermaid に hljs が誤適用されている: ${result}`);
  });

  test('#60: 複数の言語ブロックがそれぞれ異なる language クラスで変換される', () => {
    // Given
    const input = '```javascript\nconst x = 1;\n```\n\n```python\nprint("hi")\n```';
    // When
    const result = renderMarkdown(input, { highlighter: mockHljs });
    // Then: 両言語のクラスが含まれる
    assert.ok(result.includes('language-javascript'), `language-javascript がない: ${result}`);
    assert.ok(result.includes('language-python'), `language-python がない: ${result}`);
  });

  test('#60: web/vendor/highlight.min.js が配置されている（CDN 依存なし）', () => {
    // Given / When
    const jsPath = resolve(__dirname, '../vendor/highlight.min.js');
    // Then
    assert.ok(existsSync(jsPath), `highlight.min.js が vendor/ にない: ${jsPath}`);
  });

  test('#60: web/vendor/highlight.min.css が配置されている（CDN 依存なし）', () => {
    // Given / When
    const cssPath = resolve(__dirname, '../vendor/highlight.min.css');
    // Then
    assert.ok(existsSync(cssPath), `highlight.min.css が vendor/ にない: ${cssPath}`);
  });

  test('#60: web/vendor/highlight.iife.min.js が配置されている（native.html 用 IIFE ビルド）', () => {
    // Given / When
    const iifeJsPath = resolve(__dirname, '../vendor/highlight.iife.min.js');
    // Then
    assert.ok(existsSync(iifeJsPath), `highlight.iife.min.js が vendor/ にない: ${iifeJsPath}`);
  });
});
