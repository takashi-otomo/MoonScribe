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
