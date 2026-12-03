---
category: Navigation
---
# Sidebar

The app's left navigation column: brand mark「内容工作台」, the four views (稿件 drafts, 发布记录 feedback, 阅读 reading, 设置 settings) and count badges for drafts and unread articles.

- Controlled: pass `view` and switch it in `onChange`. Counts of 0 hide their badge.
- `disabled` greys every item while a blocking task runs (import, restore).
- Lay it out as the first column of a full-height flex row; it sizes itself (`.sidebar`, background `--cw-surface-sidebar`).

```jsx
const [view, setView] = React.useState("drafts");
<div style={{ display: "flex", height: "100vh" }}>
  <Sidebar view={view} draftCount={12} unreadCount={5} disabled={false} onChange={setView} />
  <main className="workspace">…</main>
</div>
```
