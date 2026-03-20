///|
/// Markdown parser: converts Markdown text to HTML.
/// Pure MoonBit — no FFI/WebView dependencies.
///
/// Supported elements:
///   Block : headings (#–######), paragraphs, fenced code blocks (```),
///           unordered lists (- / *), blockquotes (>), task lists (- [ ] / - [x])
///   Inline: bold (**), italic (*), inline code (`),
///           links ([text](url)), images (![alt](url))

///| Split input string into lines on '\n'
fn split_lines(input : String) -> Array[String] {
  let lines : Array[String] = []
  let len = input.length()
  let mut start = 0
  let mut i = 0
  while i < len {
    if input[i] == '\n' {
      lines.push(input[start:i].to_string())
      start = i + 1
    }
    i = i + 1
  }
  lines.push(input[start:].to_string())
  lines
}

///| Process inline Markdown elements within a text span.
///  Priority: inline-code > bold (**) > image (![]) > link ([]) > italic (*) > literal
fn parse_inline(text : String) -> String {
  let len = text.length()
  let mut result = ""
  let mut i = 0
  while i < len {
    // --- Inline code: `...` ---
    if text[i] == '`' {
      let code_start = i + 1
      let mut j = code_start
      while j < len && text[j] != '`' {
        j = j + 1
      }
      if j < len {
        result = result + "<code>" + text[code_start:j].to_string() + "</code>"
        i = j + 1
      } else {
        result = result + "`"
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
        result =
          result +
          "<strong>" +
          parse_inline(text[bold_start:j].to_string()) +
          "</strong>"
        i = j + 2
      } else {
        result = result + "**"
        i = i + 2
      }
    // --- Image: ![alt](url) ---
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
          result = result + "<img src=\"" + url + "\" alt=\"" + alt + "\">"
          i = k + 1
        } else {
          result = result + text[i:i + 1].to_string()
          i = i + 1
        }
      } else {
        result = result + text[i:i + 1].to_string()
        i = i + 1
      }
    // --- Link: [text](url) ---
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
          result = result + "<a href=\"" + url + "\">" + parse_inline(link_text) + "</a>"
          i = k + 1
        } else {
          result = result + text[i:i + 1].to_string()
          i = i + 1
        }
      } else {
        result = result + text[i:i + 1].to_string()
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
        result =
          result + "<em>" + parse_inline(text[em_start:j].to_string()) + "</em>"
        i = j + 1
      } else {
        result = result + "*"
        i = i + 1
      }
    // --- Literal character ---
    } else {
      result = result + text[i:i + 1].to_string()
      i = i + 1
    }
  }
  result
}

///| Flush accumulated paragraph into <p>.
fn flush_para(html : String, para : String) -> String {
  if para == "" {
    html
  } else {
    html + "<p>" + parse_inline(para) + "</p>"
  }
}

///| Close open <ul> if inside one.
fn flush_list(html : String, in_list : Bool) -> String {
  if in_list { html + "</ul>" } else { html }
}

///| Flush accumulated blockquote content into <blockquote>.
fn flush_blockquote(html : String, bq : String) -> String {
  if bq == "" {
    html
  } else {
    html + "<blockquote>" + parse_inline(bq) + "</blockquote>"
  }
}

///| Flush all pending block-level state (paragraph, list, blockquote).
fn flush_all(
  html : String,
  para : String,
  in_list : Bool,
  bq : String
) -> String {
  let h = flush_para(html, para)
  let h2 = flush_list(h, in_list)
  flush_blockquote(h2, bq)
}

///| Parse Markdown text to an HTML string.
pub fn parse_markdown(input : String) -> String {
  if input == "" {
    return ""
  }
  let lines = split_lines(input)
  let mut html = ""
  let mut in_code_block = false
  let mut code_content = ""
  let mut current_para = ""
  let mut in_list = false
  let mut bq_content = ""
  let mut i = 0
  while i < lines.length() {
    let line = lines[i]
    // ----------------------------------------------------------------
    // Inside a fenced code block
    // ----------------------------------------------------------------
    if in_code_block {
      if line.has_prefix("```") {
        html = html + "<pre><code>" + code_content + "</code></pre>"
        code_content = ""
        in_code_block = false
      } else {
        code_content =
          if code_content == "" { line } else { code_content + "\n" + line }
      }
    // ----------------------------------------------------------------
    // Fenced code block start
    // ----------------------------------------------------------------
    } else if line.has_prefix("```") {
      html = flush_all(html, current_para, in_list, bq_content)
      current_para = ""
      in_list = false
      bq_content = ""
      in_code_block = true
      code_content = ""
    // ----------------------------------------------------------------
    // Blockquote: > text
    // ----------------------------------------------------------------
    } else if line.has_prefix("> ") {
      html = flush_para(html, current_para)
      current_para = ""
      html = flush_list(html, in_list)
      in_list = false
      let bq_text = line[2:].to_string()
      bq_content =
        if bq_content == "" { bq_text } else { bq_content + " " + bq_text }
    // ----------------------------------------------------------------
    // Task list: - [ ] / - [x] / - [X]  (checked before plain list)
    // ----------------------------------------------------------------
    } else if line.has_prefix("- [ ] ") ||
      line.has_prefix("* [ ] ") {
      html = flush_para(html, current_para)
      current_para = ""
      html = flush_blockquote(html, bq_content)
      bq_content = ""
      if not(in_list) {
        html = html + "<ul>"
        in_list = true
      }
      let item = parse_inline(line[6:].to_string())
      html = html + "<li><input type=\"checkbox\" disabled> " + item + "</li>"
    } else if line.has_prefix("- [x] ") ||
      line.has_prefix("- [X] ") ||
      line.has_prefix("* [x] ") ||
      line.has_prefix("* [X] ") {
      html = flush_para(html, current_para)
      current_para = ""
      html = flush_blockquote(html, bq_content)
      bq_content = ""
      if not(in_list) {
        html = html + "<ul>"
        in_list = true
      }
      let item = parse_inline(line[6:].to_string())
      html =
        html + "<li><input type=\"checkbox\" checked disabled> " + item + "</li>"
    // ----------------------------------------------------------------
    // Unordered list: - item / * item
    // ----------------------------------------------------------------
    } else if line.has_prefix("- ") || line.has_prefix("* ") {
      html = flush_para(html, current_para)
      current_para = ""
      html = flush_blockquote(html, bq_content)
      bq_content = ""
      if not(in_list) {
        html = html + "<ul>"
        in_list = true
      }
      html = html + "<li>" + parse_inline(line[2:].to_string()) + "</li>"
    // ----------------------------------------------------------------
    // Headings H6 → H1 (longest prefix first)
    // ----------------------------------------------------------------
    } else if line.has_prefix("###### ") {
      html = flush_all(html, current_para, in_list, bq_content)
      current_para = ""
      in_list = false
      bq_content = ""
      html = html + "<h6>" + parse_inline(line[7:].to_string()) + "</h6>"
    } else if line.has_prefix("##### ") {
      html = flush_all(html, current_para, in_list, bq_content)
      current_para = ""
      in_list = false
      bq_content = ""
      html = html + "<h5>" + parse_inline(line[6:].to_string()) + "</h5>"
    } else if line.has_prefix("#### ") {
      html = flush_all(html, current_para, in_list, bq_content)
      current_para = ""
      in_list = false
      bq_content = ""
      html = html + "<h4>" + parse_inline(line[5:].to_string()) + "</h4>"
    } else if line.has_prefix("### ") {
      html = flush_all(html, current_para, in_list, bq_content)
      current_para = ""
      in_list = false
      bq_content = ""
      html = html + "<h3>" + parse_inline(line[4:].to_string()) + "</h3>"
    } else if line.has_prefix("## ") {
      html = flush_all(html, current_para, in_list, bq_content)
      current_para = ""
      in_list = false
      bq_content = ""
      html = html + "<h2>" + parse_inline(line[3:].to_string()) + "</h2>"
    } else if line.has_prefix("# ") {
      html = flush_all(html, current_para, in_list, bq_content)
      current_para = ""
      in_list = false
      bq_content = ""
      html = html + "<h1>" + parse_inline(line[2:].to_string()) + "</h1>"
    // ----------------------------------------------------------------
    // Blank line: flush all pending state
    // ----------------------------------------------------------------
    } else if line == "" {
      html = flush_all(html, current_para, in_list, bq_content)
      current_para = ""
      in_list = false
      bq_content = ""
    // ----------------------------------------------------------------
    // Paragraph text
    // ----------------------------------------------------------------
    } else {
      html = flush_list(html, in_list)
      in_list = false
      html = flush_blockquote(html, bq_content)
      bq_content = ""
      current_para =
        if current_para == "" { line } else { current_para + " " + line }
    }
    i = i + 1
  }
  // Flush remaining state
  html = flush_all(html, current_para, in_list, bq_content)
  html
}
