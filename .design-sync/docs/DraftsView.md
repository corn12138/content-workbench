---
category: Drafts
---
# DraftsView

The 稿件 view: a list pane (title, 导入 / 新建, search, 全部 / 已归档 filter, draft rows with excerpt, updated time and badges for 已发布 / 待发布 / project) beside a detail pane passed as `children`. With no drafts at all it shows the first-run empty state (导入 Markdown / 新建稿件).

- The list is filtered and sorted inside (by `query`, `showArchived`, newest first); everything else is controlled through callbacks.
- `children` is shown when the active draft is not archived — normally the editor. An archived active draft gets a built-in 恢复到稿件 panel.
- `listHidden` / `detailHidden` collapse a column in narrow windows.
- Right-click on a row: 归档 / 恢复 and, when `onDelete` is set, 删除稿件….

```jsx
<DraftsView drafts={drafts} publications={publications} active={active}
  query={query} showArchived={false} busy={false} listHidden={false} detailHidden={false}
  onQuery={setQuery} onFilter={setArchived} onSelect={(d) => setActive(d.id)}
  onCreate={create} onImport={importFile} onArchive={archive} onUnarchive={restore}>
  <section className="detail-pane">…</section>
</DraftsView>
```
