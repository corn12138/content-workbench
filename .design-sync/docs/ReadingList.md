---
category: Reading
---
# ReadingList

The article list of the 阅读 view: header slot, search box, source select (when there are feeds), 全部 / 未读 / 有笔记 segmented filter, then articles grouped by date (今天, 昨天, …) with feed name, note marker and read state. Right-click offers delete when `onDelete` is set.

- The caller filters: pass the already filtered `visible` readings plus `total`; filter/query/source are controlled.
- `library` supplies feeds and feed items (used for source names and publish dates).
- `header` and `tools` are slots rendered at the top (pane title, add menu, feed panel).
- `composing` (a Set of reading ids) switches to multi-select for 整理多篇笔记; `onCompose` shows the entry link.
- Render it inside a `.list-pane` column of fixed width.

```jsx
<div className="list-pane">
  <ReadingList visible={visible} total={readings.length} library={library}
    selectedId={selected} filter={filter} setFilter={setFilter}
    query={query} setQuery={setQuery} source={source} setSource={setSource}
    unread={unread} select={async (r) => setSelected(r.id)} busy={false}
    header={<div className="pane-header"><h1>阅读</h1></div>} tools={null} />
</div>
```
