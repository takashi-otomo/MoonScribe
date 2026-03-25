# 見出し H1

## 見出し H2

### 見出し H3

#### 見出し H4

##### 見出し H5

###### 見出し H6

---

## 段落

これは段落です。
同じ段落内の続きのテキストです（改行は空白に変換）。

空行を挟むと新しい段落になります。

---

## インライン要素

**太字テキスト（アスタリスク2つ）**

*斜体テキスト（アスタリスク1つ）*

**太字の中に *斜体* をネスト** できます。

*斜体の中に **太字** をネスト* できます。

インラインコード: `const x = 42`

コードにHTMLエスケープが効くか: `<script>alert(1)</script>`

コードに `&amp;` のような記号も安全に表示されます。

---

## HTML エスケープ（本文中）

本文中の `<` `>` `&` はエスケープされます: 1 < 2 & 2 > 1

---

## コードブロック

```
言語なしのコードブロック
  インデントも保持されます
  <タグ> も HTML エスケープされます
  & や " も安全
```

```moonbit
pub fn hello() -> String {
  "Hello, MoonBit!"
}

pub fn parse_markdown(input : String) -> String {
  // ...
}
```

```javascript
function renderMarkdown(text) {
  return text.replace(/^# (.+)$/gm, '<h1>$1</h1>');
}
```

```
複数行コードブロック
行1
行2
行3
```

---

## 箇条書きリスト

- ハイフン記法 リスト項目 1
- ハイフン記法 リスト項目 2
- **太字**の項目
- *斜体*の項目
- `コード`を含む項目
- [リンク](https://www.moonbitlang.com/)を含む項目

* アスタリスク記法でもリスト
* 項目 2
* **太字**と*斜体*の混在

---

## タスクリスト

- [ ] 未完了タスク（ハイフン）
- [x] 完了タスク（小文字 x・ハイフン）
- [X] 完了タスク（大文字 X・ハイフン）
* [ ] 未完了タスク（アスタリスク）
* [x] 完了タスク（小文字 x・アスタリスク）
* [X] 完了タスク（大文字 X・アスタリスク）
- [x] **太字**を含む完了タスク
- [ ] `コード`を含む未完了タスク

---

## 引用

> 単一行の引用文です。

> 連続する引用行は
> スペースで結合されて
> 1つの blockquote になります。

> **太字**や *斜体* もインライン要素として機能します。

---

## リンク

[MoonBit 公式サイト](https://www.moonbitlang.com/)

[相対パスのリンク](./design.md)

[mailto リンク](mailto:test@example.com)

---

## 画像

![MoonBit ロゴ](https://www.moonbitlang.com/logo.png)

![代替テキストのみ（存在しない画像）](https://example.com/no-image.png)

---

## セキュリティ: 危険URL のブロック

以下の URL は `#` に置換されます。

[javascript: スキーム](javascript:alert(1))

[大文字 Javascript:](Javascript:alert(1))

[data: スキーム](data:text/html,<script>alert(1)</script>)

[vbscript: スキーム](vbscript:msgbox(1))

![javascript: 画像](javascript:alert(1))

![data: 画像](data:image/png;base64,AAAA)

---

## 複合: インライン要素の組み合わせ

**太字** と *斜体* と `コード` と [リンク](https://www.moonbitlang.com/) が同じ段落に混在します。

**[太字リンク](https://www.moonbitlang.com/)** もサポートされます。

*[斜体リンク](https://www.moonbitlang.com/)* もサポートされます。

---

## GFM 拡張記法（Issue #58）

### 表（Table）

| 言語 | パラダイム | 型システム |
|------|-----------|-----------|
| MoonBit | 関数型・命令型 | 静的型付け |
| JavaScript | マルチパラダイム | 動的型付け |
| Rust | システム | 静的型付け |

### 取り消し線

~~削除されたテキスト~~ は取り消し線で表示されます。

**~~太字の取り消し線~~** や *~~斜体の取り消し線~~* も使えます。

### 脚注

MoonBit[^moonbit] は WebAssembly[^wasm] をターゲットにできます。

[^moonbit]: MoonBit は IDEA Research が開発した言語です。
[^wasm]: WebAssembly はブラウザで動くバイナリ形式です。

### 絵文字ショートコード

:smile: :rocket: :heart: :star: :check_mark: :warning:

コードブロック内の絵文字は変換されません: `:smile:`

### 自動リンク

https://www.moonbitlang.com/ は自動的にリンクになります。

https://github.com/moonbitlang/moonbit-docs も同様です。

---

## Mermaid ダイアグラム（Issue #59）

### フローチャート（graph LR）

```mermaid
graph LR
  A[Markdown 入力] --> B[parse_markdown]
  B --> C{コードブロック?}
  C -->|mermaid| D[プレースホルダー生成]
  C -->|その他| E[pre/code タグ]
  D --> F[_renderMermaidDiagrams]
  F --> G[SVG 出力]
  E --> H[HTML 出力]
```

### シーケンス図（sequenceDiagram）

```mermaid
sequenceDiagram
  participant User
  participant Editor
  participant Parser
  participant Mermaid

  User->>Editor: Markdown 入力
  Editor->>Parser: renderMarkdown(text)
  Parser-->>Editor: HTML（mermaid div 含む）
  Editor->>Mermaid: _renderMermaidDiagrams()
  Mermaid-->>Editor: SVG 挿入
  Editor-->>User: プレビュー表示
```

### クラス図（classDiagram）

```mermaid
classDiagram
  class Parser {
    +parse_markdown(input: String) String
    +parse_inline(text: String) String
    -escape_html_content(text: String) String
    -escape_html_attr(text: String) String
  }
  class StringBuilder {
    +write_string(s: String)
    +to_string() String
  }
  Parser --> StringBuilder : uses
```

### ガントチャート（gantt）

```mermaid
gantt
  title MoonScribe v0.2.0 開発スケジュール
  dateFormat YYYY-MM-DD
  section Phase 1-2
    Electrobun 移行       :done, p1, 2025-01-01, 30d
  section Phase 3
    IPC ブリッジ再構築    :done, p3, after p1, 20d
  section Phase 4
    GFM 拡張（#58）       :done, p4a, 2025-03-01, 14d
    Mermaid（#59）        :done, p4b, after p4a, 14d
    ダークモード（#62）   :active, p4c, after p4b, 14d
```

### エラー時の表示確認

```mermaid
graph invalid syntax !!!
  ← この Mermaid は構文エラーになります
```

---

## シンタックスハイライト（Issue #60）

コードブロックに言語別ハイライトが正常に適用されることを確認してください。

### 言語指定あり — MoonBit（highlight.js 未対応言語 — ハイライトなしは想定通り）

```moonbit
pub fn fibonacci(n : Int) -> Int {
  if n <= 1 {
    n
  } else {
    fibonacci(n - 1) + fibonacci(n - 2)
  }
}

pub fn main {
  let result = fibonacci(10)
  println("fib(10) = \{result}")
}
```

### 言語指定あり — JavaScript

```javascript
// Arrow function + template literal
const greet = (name) => `Hello, ${name}!`;

async function fetchData(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

class EventEmitter {
  #listeners = new Map();
  on(event, fn) { /* ... */ }
  emit(event, ...args) { /* ... */ }
}
```

### 言語指定あり — TypeScript

```typescript
interface MarkdownParser {
  parse(input: string): string;
  highlight(code: string, lang?: string): string;
}

type Theme = 'light' | 'dark' | 'auto';

function renderWithTheme<T extends MarkdownParser>(
  parser: T,
  theme: Theme = 'auto'
): string {
  return parser.parse('# Hello');
}
```

### 言語指定あり — Python

```python
from dataclasses import dataclass
from typing import Optional

@dataclass
class Node:
    value: int
    left: Optional['Node'] = None
    right: Optional['Node'] = None

def inorder(node: Optional[Node]) -> list[int]:
    if node is None:
        return []
    return inorder(node.left) + [node.value] + inorder(node.right)
```

### 言語指定あり — Rust

```rust
use std::collections::HashMap;

#[derive(Debug, Clone)]
struct Parser {
    cache: HashMap<String, String>,
}

impl Parser {
    fn new() -> Self {
        Parser { cache: HashMap::new() }
    }

    fn parse(&mut self, input: &str) -> &str {
        self.cache
            .entry(input.to_string())
            .or_insert_with(|| input.to_uppercase())
    }
}
```

### 言語指定あり — Shell / Bash

```bash
#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"

build_and_test() {
  local target="${1:-debug}"
  echo "Building (${target})..."
  moon build --target native
  moon test
  echo "Done."
}

build_and_test "$@"
```

### 言語指定あり — JSON

```json
{
  "name": "MoonScribe",
  "version": "0.2.0",
  "description": "Native macOS Markdown editor built with MoonBit",
  "features": [
    "syntax-highlight",
    "mermaid",
    "gfm"
  ],
  "highlight": {
    "vendor": "highlight.js",
    "languages": ["moonbit", "javascript", "typescript", "python", "rust"],
    "theme": "github"
  }
}
```

### 言語指定あり — YAML

```yaml
name: CI
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Build
        run: moon build
      - name: Test
        run: moon test
```

### 言語指定あり — HTML

```html
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <title>MoonScribe</title>
  <link rel="stylesheet" href="vendor/highlight.min.css">
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <div id="preview" role="complementary"></div>
  <script defer src="vendor/highlight.min.js"></script>
  <script type="module" src="app.js"></script>
</body>
</html>
```

### 言語指定あり — CSS

```css
/* ダークモード対応（Issue #62 と連動） */
:root {
  --bg: #ffffff;
  --fg: #1a1a1a;
  --code-bg: #f6f8fa;
}

[data-theme="dark"] {
  --bg: #1e1e1e;
  --fg: #d4d4d4;
  --code-bg: #2d2d2d;
}

#preview pre {
  background: var(--code-bg);
  padding: 1rem;
  border-radius: 4px;
  overflow-x: auto;
}
```

### 言語指定あり — SQL

```sql
-- ユーザーごとの最新投稿を取得
SELECT
  u.id,
  u.name,
  p.title AS latest_post,
  p.created_at
FROM users u
INNER JOIN posts p
  ON p.id = (
    SELECT id FROM posts
    WHERE user_id = u.id
    ORDER BY created_at DESC
    LIMIT 1
  )
WHERE u.active = TRUE
ORDER BY p.created_at DESC;
```

### 言語指定なし（フォールバック: highlightAuto）

```
function detectLanguage(code) {
  // highlight.js の highlightAuto() で自動判定される
  // 言語が判定できない場合はプレーンテキストとして表示
  return hljs.highlightAuto(code).value;
}
特殊文字も安全: <script>alert(1)</script>  &amp;  "quote"
```

### セキュリティ: コードブロック内 XSS のエスケープ確認

```html
<!-- この HTML はコードとして表示される（実行されない） -->
<script>alert('XSS')</script>
<img src="x" onerror="alert(1)">
<a href="javascript:alert(1)">click</a>
```

```javascript
// インジェクション試行例（ハイライト後も安全に表示されること）
const payload = '<script>alert("xss")<\/script>';
document.getElementById('out').innerHTML = payload; // ← sanitizeHtml() でブロック
```

### ダークモード対応確認（Issue #62 連動）

> `[data-theme="dark"]` に切り替えたとき、以下のコードブロックがダークテーマの配色で表示されることを確認してください。

```javascript
// ダークテーマでの視認性確認
const colors = {
  string: '#ce9178',   // 文字列リテラル
  number: '#b5cea8',   // 数値
  keyword: '#569cd6',  // キーワード
  comment: '#6a9955',  // コメント
  function: '#dcdcaa', // 関数名
};
```

### 複数言語の連続表示

```python
# Python
print("Hello from Python")
```

```javascript
// JavaScript
console.log("Hello from JS");
```

```moonbit
// MoonBit
pub fn hello() -> String { "Hello from MoonBit" }
```
