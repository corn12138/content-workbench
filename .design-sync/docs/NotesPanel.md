---
category: Reading
---
# NotesPanel

Right-hand notes column for the article being read: the 我的笔记 textarea with autosave status (已保存到本机 / 等待保存… / 正在保存… / 保存失败), the source line, and 用笔记开始写作 which turns the note into a draft.

- `record` is the reading; `edit(next)` receives the whole updated reading on each keystroke.
- `saveState` drives the status chip; with `"error"` a danger notice with 重试保存 (calls `flush`) appears and shows `saveError`.
- `source` is the human name of the site or feed (少数派, 阮一峰的网络日志).
- Give it a full-height container; it fills its column.

```jsx
<div style={{ display: "flex", height: "100%" }}>
  <NotesPanel record={reading} source="少数派" busy={false} saveState="saved" saveError=""
    focusToken={0} edit={setReading} flush={save} convert={toDraft} close={() => setOpen(false)} />
</div>
```
