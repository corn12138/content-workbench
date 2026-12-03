---
category: Content
---
# MermaidPreview

Renders one Mermaid diagram source as a sanitized image, with the workbench's fixed configuration. Sources with init directives (`%%{…}%%`), front matter or external URLs, or over 30,000 characters, show an inline error instead.

```jsx
<MermaidPreview source={"flowchart LR\n  写作 --> 预览 --> 发布"} />
```
