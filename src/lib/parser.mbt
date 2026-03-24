///|
/// Markdown parser: converts Markdown text to HTML.
/// Pure MoonBit — no FFI/WebView dependencies.
///
/// Supported elements:
///   Block : headings (#–######), paragraphs, fenced code blocks (```),
///           unordered lists (- / *), blockquotes (>), task lists (- [ ] / - [x])
///   Inline: bold (**), italic (*), inline code (`),
///           links ([text](url)), images (![alt](url))

// ============================================================
// Security helpers
// ============================================================

///| Escape a string for use as HTML text content (<, >, &).
fn escape_html_content(text : String) -> String {
  let len = text.length()
  let buf = StringBuilder::new()
  let mut i = 0
  while i < len {
    let ch = text[i]
    if ch == '<' {
      buf.write_string("&lt;")
    } else if ch == '>' {
      buf.write_string("&gt;")
    } else if ch == '&' {
      buf.write_string("&amp;")
    } else {
      buf.write_string(text[i:i + 1].to_string())
    }
    i = i + 1
  }
  buf.to_string()
}

///| Escape a string for use inside a double-quoted HTML attribute value (<, >, &, ").
fn escape_html_attr(text : String) -> String {
  let len = text.length()
  let buf = StringBuilder::new()
  let mut i = 0
  while i < len {
    let ch = text[i]
    if ch == '"' {
      buf.write_string("&quot;")
    } else if ch == '<' {
      buf.write_string("&lt;")
    } else if ch == '>' {
      buf.write_string("&gt;")
    } else if ch == '&' {
      buf.write_string("&amp;")
    } else {
      buf.write_string(text[i:i + 1].to_string())
    }
    i = i + 1
  }
  buf.to_string()
}

///| Returns true if the URL is safe to embed in href/src attributes.
///  Blocks javascript:, data:, and vbscript: schemes.
fn is_safe_url(url : String) -> Bool {
  not(
    url.has_prefix("javascript:") ||
    url.has_prefix("Javascript:") ||
    url.has_prefix("JAVASCRIPT:") ||
    url.has_prefix("data:") ||
    url.has_prefix("Data:") ||
    url.has_prefix("DATA:") ||
    url.has_prefix("vbscript:") ||
    url.has_prefix("VBSCRIPT:")
  )
}

// ============================================================
// Block-level helpers
// ============================================================

///| Split input string into lines on '\n'
fn split_lines(input : String) -> Array[String] {
  input.split("\n").map(fn(sv) { sv.to_string() }).collect()
}

///| Return (heading_level, content) if the line is a Markdown heading, else None.
fn heading_of(line : String) -> (Int, String)? {
  if line.has_prefix("###### ") {
    Some((6, line[7:].to_string()))
  } else if line.has_prefix("##### ") {
    Some((5, line[6:].to_string()))
  } else if line.has_prefix("#### ") {
    Some((4, line[5:].to_string()))
  } else if line.has_prefix("### ") {
    Some((3, line[4:].to_string()))
  } else if line.has_prefix("## ") {
    Some((2, line[3:].to_string()))
  } else if line.has_prefix("# ") {
    Some((1, line[2:].to_string()))
  } else {
    None
  }
}

///| Render an HTML heading tag for the given level and inline content.
fn heading_tag(level : Int, content : String) -> String {
  let tag = "h" + level.to_string()
  "<" + tag + ">" + parse_inline(content) + "</" + tag + ">"
}


// ============================================================
// Inline element parser
// ============================================================

///| Process inline Markdown elements within a text span.
///  Priority: inline-code > bold (**) > image (![]) > link ([]) > italic (*) > literal
///  Literal characters are HTML-escaped (<, >, &).
pub fn parse_inline(text : String) -> String {
  let len = text.length()
  let buf = StringBuilder::new()
  let mut i = 0
  while i < len {
    // --- Inline code: `...` (content is HTML-escaped) ---
    if text[i] == '`' {
      let code_start = i + 1
      let mut j = code_start
      while j < len && text[j] != '`' {
        j = j + 1
      }
      if j < len {
        buf.write_string("<code>")
        buf.write_string(escape_html_content(text[code_start:j].to_string()))
        buf.write_string("</code>")
        i = j + 1
      } else {
        buf.write_char('`')
        i = i + 1
      }
    // --- Bold: **...** ---
    } else if i + 1 < len && text[i] == '*' && text[i + 1] == '*' {
      let bold_start = i + 2
      let mut j = bold_start
      while j + 1 < len && not(text[j] == '*' && text[j + 1] == '*') {
        j = j + 1
      }
      if j + 1 < len {
        buf.write_string("<strong>")
        buf.write_string(parse_inline(text[bold_start:j].to_string()))
        buf.write_string("</strong>")
        i = j + 2
      } else {
        buf.write_string("**")
        i = i + 2
      }
    // --- Image: ![alt](url) — URL safety-checked, attrs HTML-escaped ---
    } else if i + 1 < len && text[i] == '!' && text[i + 1] == '[' {
      let alt_start = i + 2
      let mut j = alt_start
      while j < len && text[j] != ']' {
        j = j + 1
      }
      if j < len && j + 1 < len && text[j + 1] == '(' {
        let alt = text[alt_start:j].to_string()
        let url_start = j + 2
        let mut k = url_start
        while k < len && text[k] != ')' {
          k = k + 1
        }
        if k < len {
          let url = text[url_start:k].to_string()
          let safe_src = if is_safe_url(url) { escape_html_attr(url) } else { "#" }
          buf.write_string("<img src=\"")
          buf.write_string(safe_src)
          buf.write_string("\" alt=\"")
          buf.write_string(escape_html_attr(alt))
          buf.write_string("\">")
          i = k + 1
        } else {
          buf.write_string(text[i:i + 1].to_string())
          i = i + 1
        }
      } else {
        buf.write_string(text[i:i + 1].to_string())
        i = i + 1
      }
    // --- Link: [text](url) — URL safety-checked, href HTML-escaped ---
    } else if text[i] == '[' {
      let text_start = i + 1
      let mut j = text_start
      while j < len && text[j] != ']' {
        j = j + 1
      }
      if j < len && j + 1 < len && text[j + 1] == '(' {
        let link_text = text[text_start:j].to_string()
        let url_start = j + 2
        let mut k = url_start
        while k < len && text[k] != ')' {
          k = k + 1
        }
        if k < len {
          let url = text[url_start:k].to_string()
          let safe_href = if is_safe_url(url) { escape_html_attr(url) } else { "#" }
          buf.write_string("<a href=\"")
          buf.write_string(safe_href)
          buf.write_string("\">")
          buf.write_string(parse_inline(link_text))
          buf.write_string("</a>")
          i = k + 1
        } else {
          buf.write_string(text[i:i + 1].to_string())
          i = i + 1
        }
      } else {
        buf.write_string(text[i:i + 1].to_string())
        i = i + 1
      }
    // --- Italic: *...* (single asterisk) ---
    } else if text[i] == '*' {
      let em_start = i + 1
      let mut j = em_start
      while j < len && text[j] != '*' {
        j = j + 1
      }
      if j < len {
        buf.write_string("<em>")
        buf.write_string(parse_inline(text[em_start:j].to_string()))
        buf.write_string("</em>")
        i = j + 1
      } else {
        buf.write_char('*')
        i = i + 1
      }
    // --- Literal character: HTML-escaped ---
    } else {
      let ch = text[i]
      if ch == '<' {
        buf.write_string("&lt;")
      } else if ch == '>' {
        buf.write_string("&gt;")
      } else if ch == '&' {
        buf.write_string("&amp;")
      } else {
        buf.write_string(text[i:i + 1].to_string())
      }
      i = i + 1
    }
  }
  buf.to_string()
}

// ============================================================
// Block parser (main entry point)
// ============================================================

///| Parse Markdown text to an HTML string.
pub fn parse_markdown(input : String) -> String {
  if input == "" {
    return ""
  }
  let lines = split_lines(input)
  let buf = StringBuilder::new()
  let mut in_code_block = false
  let mut code_content = ""
  let mut code_lang = ""
  let mut current_para = ""
  let mut in_list = false
  let mut bq_content = ""
  let mut i = 0
  while i < lines.length() {
    let line = lines[i]
    // ----------------------------------------------------------------
    // Inside a fenced code block (content HTML-escaped)
    // ----------------------------------------------------------------
    if in_code_block {
      if line.has_prefix("```") {
        if code_lang == "mermaid" {
          // Mermaid プレースホルダー (Issue #59): app.js の mermaid.run() で SVG に置換
          // escape_html_attr: " も &quot; にエスケープし data-code="..." 属性破損を防止
          buf.write_string("<div class=\"mermaid\" data-code=\"")
          buf.write_string(escape_html_attr(code_content))
          buf.write_string("\"></div>")
        } else {
          buf.write_string("<pre><code>")
          buf.write_string(escape_html_content(code_content))
          buf.write_string("</code></pre>")
        }
        code_content = ""
        code_lang = ""
        in_code_block = false
      } else {
        code_content =
          if code_content == "" { line } else { code_content + "\n" + line }
      }
    // ----------------------------------------------------------------
    // Fenced code block start
    // ----------------------------------------------------------------
    } else if line.has_prefix("```") {
      // flush_all
      if current_para != "" {
        buf.write_string("<p>")
        buf.write_string(parse_inline(current_para))
        buf.write_string("</p>")
        current_para = ""
      }
      if in_list {
        buf.write_string("</ul>")
        in_list = false
      }
      if bq_content != "" {
        buf.write_string("<blockquote>")
        buf.write_string(parse_inline(bq_content))
        buf.write_string("</blockquote>")
        bq_content = ""
      }
      in_code_block = true
      code_content = ""
      code_lang = line[3:].to_string()
    // ----------------------------------------------------------------
    // Blockquote: > text
    // ----------------------------------------------------------------
    } else if line.has_prefix("> ") {
      // flush_para
      if current_para != "" {
        buf.write_string("<p>")
        buf.write_string(parse_inline(current_para))
        buf.write_string("</p>")
        current_para = ""
      }
      // flush_list
      if in_list {
        buf.write_string("</ul>")
        in_list = false
      }
      let bq_text = line[2:].to_string()
      bq_content =
        if bq_content == "" { bq_text } else { bq_content + " " + bq_text }
    // ----------------------------------------------------------------
    // Task list: - [ ] / - [x] / - [X]  (checked before plain list)
    // ----------------------------------------------------------------
    } else if line.has_prefix("- [ ] ") || line.has_prefix("* [ ] ") {
      // flush_para
      if current_para != "" {
        buf.write_string("<p>")
        buf.write_string(parse_inline(current_para))
        buf.write_string("</p>")
        current_para = ""
      }
      // flush_blockquote
      if bq_content != "" {
        buf.write_string("<blockquote>")
        buf.write_string(parse_inline(bq_content))
        buf.write_string("</blockquote>")
        bq_content = ""
      }
      if not(in_list) {
        buf.write_string("<ul>")
        in_list = true
      }
      buf.write_string("<li><input type=\"checkbox\" disabled> ")
      buf.write_string(parse_inline(line[6:].to_string()))
      buf.write_string("</li>")
    } else if line.has_prefix("- [x] ") ||
      line.has_prefix("- [X] ") ||
      line.has_prefix("* [x] ") ||
      line.has_prefix("* [X] ") {
      // flush_para
      if current_para != "" {
        buf.write_string("<p>")
        buf.write_string(parse_inline(current_para))
        buf.write_string("</p>")
        current_para = ""
      }
      // flush_blockquote
      if bq_content != "" {
        buf.write_string("<blockquote>")
        buf.write_string(parse_inline(bq_content))
        buf.write_string("</blockquote>")
        bq_content = ""
      }
      if not(in_list) {
        buf.write_string("<ul>")
        in_list = true
      }
      buf.write_string("<li><input type=\"checkbox\" checked disabled> ")
      buf.write_string(parse_inline(line[6:].to_string()))
      buf.write_string("</li>")
    // ----------------------------------------------------------------
    // Unordered list: - item / * item
    // ----------------------------------------------------------------
    } else if line.has_prefix("- ") || line.has_prefix("* ") {
      // flush_para
      if current_para != "" {
        buf.write_string("<p>")
        buf.write_string(parse_inline(current_para))
        buf.write_string("</p>")
        current_para = ""
      }
      // flush_blockquote
      if bq_content != "" {
        buf.write_string("<blockquote>")
        buf.write_string(parse_inline(bq_content))
        buf.write_string("</blockquote>")
        bq_content = ""
      }
      if not(in_list) {
        buf.write_string("<ul>")
        in_list = true
      }
      buf.write_string("<li>")
      buf.write_string(parse_inline(line[2:].to_string()))
      buf.write_string("</li>")
    // ----------------------------------------------------------------
    // Headings H1–H6 (DRY via heading_of + heading_tag)
    // ----------------------------------------------------------------
    } else {
      match heading_of(line) {
        Some((level, content)) => {
          // flush_all
          if current_para != "" {
            buf.write_string("<p>")
            buf.write_string(parse_inline(current_para))
            buf.write_string("</p>")
            current_para = ""
          }
          if in_list {
            buf.write_string("</ul>")
            in_list = false
          }
          if bq_content != "" {
            buf.write_string("<blockquote>")
            buf.write_string(parse_inline(bq_content))
            buf.write_string("</blockquote>")
            bq_content = ""
          }
          buf.write_string(heading_tag(level, content))
        }
        None =>
          if line == "" {
            // Blank line: flush all pending state
            if current_para != "" {
              buf.write_string("<p>")
              buf.write_string(parse_inline(current_para))
              buf.write_string("</p>")
              current_para = ""
            }
            if in_list {
              buf.write_string("</ul>")
              in_list = false
            }
            if bq_content != "" {
              buf.write_string("<blockquote>")
              buf.write_string(parse_inline(bq_content))
              buf.write_string("</blockquote>")
              bq_content = ""
            }
          } else {
            // Paragraph text
            if in_list {
              buf.write_string("</ul>")
              in_list = false
            }
            if bq_content != "" {
              buf.write_string("<blockquote>")
              buf.write_string(parse_inline(bq_content))
              buf.write_string("</blockquote>")
              bq_content = ""
            }
            current_para =
              if current_para == "" {
                line
              } else {
                current_para + " " + line
              }
          }
      }
    }
    i = i + 1
  }
  // Flush remaining state
  if current_para != "" {
    buf.write_string("<p>")
    buf.write_string(parse_inline(current_para))
    buf.write_string("</p>")
  }
  if in_list {
    buf.write_string("</ul>")
  }
  if bq_content != "" {
    buf.write_string("<blockquote>")
    buf.write_string(parse_inline(bq_content))
    buf.write_string("</blockquote>")
  }
  buf.to_string()
}
