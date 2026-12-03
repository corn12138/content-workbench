---
category: Dialogs
---
# ConfirmDelete

Modal confirmation for every destructive action. Opens itself as a native modal `<dialog>` on mount; unmount it to close.

- `title` names the object in 《》 or 「」: `删除《周末读书笔记》？`.
- `lines`: plain sentences, one per line — first what is removed, then what is kept, then whether it can be undone.
- `confirmLabel` repeats the verb and object (`删除稿件`, `删除订阅`, `移除记录`); 取消 is always the focused default.
- `children` render above the buttons, for options such as a `.check` checkbox.
- `busy` disables both buttons while the deletion runs; Esc cancels only when not busy.

```jsx
{removing && (
  <ConfirmDelete
    title="删除《用 Tauri 重写桌面工作台的三个月》？"
    lines={["稿件和全部 14 个历史版本会从这台电脑上删除。", "删除后可以在提示中立即撤销。"]}
    confirmLabel="删除稿件"
    onConfirm={remove}
    onCancel={() => setRemoving(false)}
  />
)}
```
