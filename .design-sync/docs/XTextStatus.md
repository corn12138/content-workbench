---
category: Publishing
---
# XTextStatus

One-line status for an X short post: `在左侧修改短帖 · 64 / 280`, or an error when the text is empty, over the limit, or contains a local file path. Renders as `.field-help`, or `.field-error` when there is a problem.

```jsx
<XTextStatus text={text} readOnly={locked} />
```
