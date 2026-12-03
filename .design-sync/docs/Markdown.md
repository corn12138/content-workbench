---
category: Content
---
# Markdown

Renders article Markdown exactly as the app previews it: GitHub-flavoured Markdown (tables, task lists), highlighted code blocks with a copy button, Mermaid diagrams, sanitized raw HTML when `html` is set, inside its own `.markdown` container with the article typography.

- `text`: the Markdown source. `baseURL`: resolves relative links and images of fetched articles.
- Math (KaTeX) is parsed but its stylesheet is not part of this design system bundle, so formulas render unstyled here.
- Local images (`assets/…`) and the code block 复制代码 button use the desktop bridge; in designs use https image URLs and expect the copy button to report an error.

```jsx
<Markdown text={"# 标题\n\n正文，**重点**，以及 `code`。"} />
```
