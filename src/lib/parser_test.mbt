///|
/// Tests for parse_markdown (src/lib/parser.mbt)
/// Issue #1: Markdown パーサー実装
/// 追加要件: 箇条書き、太文字、斜体、リンク、画像、引用、チェックボックス

// --- 見出し変換 ---

test "parse_markdown: H1 見出しを <h1> タグに変換する" {
  // Given
  let input = "# Hello"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<h1>Hello</h1>"), true)
}

test "parse_markdown: H2 見出しを <h2> タグに変換する" {
  // Given
  let input = "## Section"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<h2>Section</h2>"), true)
}

test "parse_markdown: H3 見出しを <h3> タグに変換する" {
  // Given
  let input = "### Title"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<h3>Title</h3>"), true)
}

test "parse_markdown: H4 見出しを <h4> タグに変換する" {
  // Given
  let input = "#### Subtitle"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<h4>Subtitle</h4>"), true)
}

test "parse_markdown: H5 見出しを <h5> タグに変換する" {
  // Given
  let input = "##### Minor"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<h5>Minor</h5>"), true)
}

test "parse_markdown: H6 見出しを <h6> タグに変換する" {
  // Given
  let input = "###### Tiny"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<h6>Tiny</h6>"), true)
}

// --- 段落変換 ---

test "parse_markdown: 通常テキストを <p> タグに変換する" {
  // Given
  let input = "Hello World"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<p>Hello World</p>"), true)
}

test "parse_markdown: 複数行の段落を単一 <p> タグにまとめる" {
  // Given
  let input = "Line one\nLine two"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<p>"), true)
}

// --- コードブロック変換 ---

test "parse_markdown: コードブロックを <pre><code> タグに変換する" {
  // Given
  let input = "```\ncode here\n```"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<pre>"), true)
  assert_eq(result.contains("<code>"), true)
}

test "parse_markdown: コードブロック内の内容が保持される" {
  // Given
  let input = "```\nlet x = 1\n```"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("let x = 1"), true)
}

// --- インラインコード変換 ---

test "parse_markdown: インラインコードを <code> タグに変換する" {
  // Given
  let input = "Use `foo` here"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<code>foo</code>"), true)
}

test "parse_markdown: 見出し内のインラインコードも変換する" {
  // Given
  let input = "# Use `bar`"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<code>bar</code>"), true)
}

// --- 箇条書き変換 ---

test "parse_markdown: ハイフン箇条書きを <ul><li> タグに変換する" {
  // Given
  let input = "- Apple"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<ul>"), true)
  assert_eq(result.contains("<li>Apple</li>"), true)
}

test "parse_markdown: アスタリスク箇条書きを <ul><li> タグに変換する" {
  // Given
  let input = "* Banana"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<ul>"), true)
  assert_eq(result.contains("<li>Banana</li>"), true)
}

test "parse_markdown: 複数の箇条書き項目を単一 <ul> にまとめる" {
  // Given
  let input = "- Apple\n- Banana\n- Cherry"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<ul>"), true)
  assert_eq(result.contains("<li>Apple</li>"), true)
  assert_eq(result.contains("<li>Banana</li>"), true)
  assert_eq(result.contains("<li>Cherry</li>"), true)
  assert_eq(result.contains("</ul>"), true)
}

test "parse_markdown: 箇条書きと見出しの複合変換" {
  // Given
  let input = "## Fruits\n- Apple\n- Banana"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<h2>Fruits</h2>"), true)
  assert_eq(result.contains("<li>Apple</li>"), true)
  assert_eq(result.contains("<li>Banana</li>"), true)
}

// --- 太文字変換 ---

test "parse_markdown: **text** を <strong> タグに変換する" {
  // Given
  let input = "**bold**"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<strong>bold</strong>"), true)
}

test "parse_markdown: 段落内の太文字を変換する" {
  // Given
  let input = "Hello **world**!"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<strong>world</strong>"), true)
}

// --- 斜体変換 ---

test "parse_markdown: *text* を <em> タグに変換する" {
  // Given
  let input = "say *hello* now"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<em>hello</em>"), true)
}

test "parse_markdown: 太文字と斜体の複合変換" {
  // Given
  let input = "**bold** and *italic*"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<strong>bold</strong>"), true)
  assert_eq(result.contains("<em>italic</em>"), true)
}

// --- リンク変換 ---

test "parse_markdown: [text](url) を <a> タグに変換する" {
  // Given
  let input = "[MoonBit](https://moonbitlang.com)"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<a href=\"https://moonbitlang.com\">MoonBit</a>"), true)
}

test "parse_markdown: 段落内のリンクを変換する" {
  // Given
  let input = "Visit [docs](https://example.com) for more."
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<a href=\"https://example.com\">docs</a>"), true)
}

// --- 画像変換 ---

test "parse_markdown: ![alt](url) を <img> タグに変換する" {
  // Given
  let input = "![logo](img/logo.png)"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<img"), true)
  assert_eq(result.contains("src=\"img/logo.png\""), true)
  assert_eq(result.contains("alt=\"logo\""), true)
}

test "parse_markdown: 段落内の画像を変換する" {
  // Given
  let input = "See ![icon](icon.svg) here."
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("src=\"icon.svg\""), true)
}

// --- 引用変換 ---

test "parse_markdown: > text を <blockquote> タグに変換する" {
  // Given
  let input = "> This is a quote"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<blockquote>"), true)
  assert_eq(result.contains("This is a quote"), true)
  assert_eq(result.contains("</blockquote>"), true)
}

test "parse_markdown: 複数行の引用を単一 <blockquote> にまとめる" {
  // Given
  let input = "> Line one\n> Line two"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<blockquote>"), true)
  assert_eq(result.contains("Line one"), true)
  assert_eq(result.contains("Line two"), true)
}

test "parse_markdown: 引用内のインライン要素も変換する" {
  // Given
  let input = "> **important** note"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<strong>important</strong>"), true)
}

// --- チェックボックス変換 ---

test "parse_markdown: - [ ] を未チェックのチェックボックスに変換する" {
  // Given
  let input = "- [ ] Buy milk"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<input"), true)
  assert_eq(result.contains("type=\"checkbox\""), true)
  assert_eq(result.contains("Buy milk"), true)
}

test "parse_markdown: - [x] をチェック済みのチェックボックスに変換する" {
  // Given
  let input = "- [x] Done task"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("checked"), true)
  assert_eq(result.contains("Done task"), true)
}

test "parse_markdown: - [X] をチェック済みのチェックボックスに変換する" {
  // Given
  let input = "- [X] Also done"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("checked"), true)
  assert_eq(result.contains("Also done"), true)
}

test "parse_markdown: 複数のチェックボックス項目を変換する" {
  // Given
  let input = "- [ ] Task A\n- [x] Task B\n- [ ] Task C"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("Task A"), true)
  assert_eq(result.contains("Task B"), true)
  assert_eq(result.contains("Task C"), true)
  assert_eq(result.contains("checked"), true)
}

// --- セキュリティ: XSS 対策 ---

test "parse_markdown: javascript: URL をリンクに使えない" {
  // Given
  let input = "[click](javascript:alert(1))"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("javascript:"), false)
  assert_eq(result.contains("href=\"#\""), true)
}

test "parse_markdown: data: URL を画像に使えない" {
  // Given
  let input = "![img](data:image/png;base64,abc)"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("data:"), false)
  assert_eq(result.contains("src=\"#\""), true)
}

test "parse_markdown: 段落内の <script> タグがエスケープされる" {
  // Given
  let input = "<script>alert(1)</script>"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<script>"), false)
  assert_eq(result.contains("&lt;script&gt;"), true)
}

test "parse_markdown: 画像 alt 属性内の引用符がエスケープされる" {
  // Given
  let input = "![say \"hello\"](img.png)"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("\"hello\""), false)
  assert_eq(result.contains("&quot;"), true)
}

test "parse_markdown: コードブロック内の HTML タグがエスケープされる" {
  // Given
  let input = "```\n<div>hello</div>\n```"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<div>"), false)
  assert_eq(result.contains("&lt;div&gt;"), true)
}

// --- エッジケース ---

test "parse_markdown: 空文字列を渡すと空文字列を返す" {
  // Given
  let input = ""
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result, "")
}

test "parse_markdown: 見出しの後に段落が続く場合の複合変換" {
  // Given
  let input = "# Title\n\nParagraph text"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<h1>Title</h1>"), true)
  assert_eq(result.contains("<p>Paragraph text</p>"), true)
}

// --- Mermaid ダイアグラム (Issue #59) ---

test "parse_markdown: mermaid ブロックを div.mermaid プレースホルダーに変換する" {
  // Given
  let input = "```mermaid\ngraph LR\n  A-->B\n```"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("<div"), true)
  assert_eq(result.contains("class=\"mermaid\""), true)
  assert_eq(result.contains("data-code="), true)
  assert_eq(result.contains("<pre>"), false)
}

test "parse_markdown: mermaid コード内の \" はエスケープされる (escape_html_attr)" {
  // Given: Mermaid graph ノードラベルに " が含まれる
  let input = "```mermaid\ngraph TD; A[\"text\"]\n```"
  // When
  let result = parse_markdown(input)
  // Then: data-code 属性内の " が &quot; にエスケープされ属性破損しない
  assert_eq(result.contains("&quot;"), true)
  assert_eq(result.contains("class=\"mermaid\""), true)
}

test "parse_markdown: mermaid コード内の < > & はエスケープされる" {
  // Given
  let input = "```mermaid\ngraph TD; A[\"<b>&amp;</b>\"]\n```"
  // When
  let result = parse_markdown(input)
  // Then
  assert_eq(result.contains("&lt;"), true)
  assert_eq(result.contains("&amp;"), true)
}
