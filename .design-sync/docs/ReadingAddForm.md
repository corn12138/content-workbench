---
category: Reading
---
# ReadingAddForm

Inline form (`.inline-panel`) for saving one article link to 阅读: URL (required), optional title, 保存链接 / 取消. Esc cancels when not busy.

- Fully controlled: `url`, `title` and their setters; `add` receives the form submit event (call `event.preventDefault()`).
- `error` shows under the fields as `.field-error` and marks the URL input `aria-invalid`.
- `busy` disables the inputs and changes the button to 正在保存….

```jsx
<ReadingAddForm url={url} title={title} busy={false} error=""
  setUrl={setUrl} setTitle={setTitle}
  add={async (e) => { e.preventDefault(); await save(); }}
  cancel={() => setAdding(false)} />
```
