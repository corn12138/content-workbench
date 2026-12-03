---
category: Publishing
---
# RecordLink

Field for recording the link of a manually published article (掘金 or X) against a draft revision. Validates the URL shape per platform and shows an inline error; after saving it becomes a success notice with 查看发布记录.

- Saving calls the desktop bridge (`window.workbench.recordPublication`); outside the desktop app the submit shows an error message, so in designs use it for layout and validation states only.
- `primary` makes the 保存到发布记录 button primary when recording is the next step.
- `value` / `onChange` keep the half-typed link controlled.

```jsx
<RecordLink platform="juejin" draft={draft} busy={false} primary
  onBusy={setBusy} onRecorded={reload} onViewRecords={openRecords}
  value={url} onChange={setUrl} />
```
