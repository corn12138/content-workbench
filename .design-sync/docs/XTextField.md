---
category: Publishing
---
# XTextField

The editable short-post text box for publishing to X, with a live weighted-length counter (280 limit, CJK counts double) and checks for local image/file paths. Pair it with `XTextStatus` elsewhere on the page when the count must also show beside a preview.

- Controlled: `text` + `setText`.
- `help` is the guidance line under the field; keep it to one or two sentences.
- `readOnly` locks the text after it has been sent.

```jsx
<XTextField text={text} setText={setText} help="长文默认只带入标题，可补充简介或文章链接。" />
```
