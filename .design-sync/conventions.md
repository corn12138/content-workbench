## Conventions for building with 内容工作台 (「安静纸面」 Quiet Paper)

**Language and tone.** Every user-facing string is Simplified Chinese: short, plain, honest about state (「已保存到本机」, 「正在保存…」, 「保存失败」). Never show colour alone for a state — pair it with an icon and words.

**Setup.** No provider or wrapper is needed: load the stylesheet and the bundle, and the `--cw-*` tokens apply from `:root`. Build an app frame the way the app does — a full-height flex row: `Sidebar`, then a `.workspace` column; inside a view, `.panes` holds a `.list-pane` (fixed-width list column) and a `.detail-pane` (flex: 1). Components size to their parent, so give `NotesPanel`, `DraftsView` and `ReadingList` a container with a real height.

```jsx
const { Sidebar, DraftsView } = window.ContentWorkbench;
<div className="app-shell">
  <Sidebar view="drafts" draftCount={12} unreadCount={5} disabled={false} onChange={setView} />
  <main className="workspace">
    <DraftsView drafts={drafts} publications={[]} active={active} query="" showArchived={false}
      busy={false} listHidden={false} detailHidden={false} onQuery={setQuery} onFilter={setArchived}
      onSelect={select} onCreate={create} onImport={importMd} onArchive={archive} onUnarchive={restore}>
      <section className="detail-pane">…</section>
    </DraftsView>
  </main>
</div>
```

**Styling idiom: the app's own CSS classes + `--cw-*` tokens.** For your own layout glue use these classes (all in `components/bundle.css`) and never invent a parallel set:

| Family | Classes |
| --- | --- |
| Buttons | `button` + `primary` / `quiet` / `danger`, sizes `small` / `large`, `block`; `icon-button`, `link-button` |
| Form | `field`, `field-label`, `field-help`, `field-error`, `input` (`input mono`), `search-box`, `check`, `segmented` (`segmented full`, buttons with `aria-pressed`) |
| Feedback | `notice` + `info` / `success` / `warning` / `danger` with `notice-body`, `notice-title`, `notice-actions`; `badge` + `accent` / `warning` / `danger`; `save-status` |
| Layout | `app-shell`, `workspace`, `panes`, `list-pane`, `list-head`, `list-scroll`, `list-item`, `row-title`, `row-excerpt`, `row-meta`, `pane-header`, `detail-pane`, `empty-state`, `empty-symbol`, `dialog`, `dialog-actions` |
| Text | `muted`, `small`, `num` (tabular numbers), `kbd` |

Inline values come from tokens: surfaces `--cw-surface-sidebar` → `-list` → `-canvas`, white `--cw-surface-raised` only for things you type into; text `--cw-text`, `--cw-text-secondary`, `--cw-text-tertiary`; one accent `--cw-accent` (fill) / `--cw-accent-text` (text); status `--cw-{success,warning,danger,info}-{text,bg,border}`; spacing `--cw-space-1…16` (4px base); radii `--cw-radius-xs…xl`; type sizes `--cw-text-xs` (12px, the minimum) to `--cw-text-2xl`; fonts `--cw-font-ui`, `--cw-font-mono`.

Rules from the spec: **exactly one `button primary` per region**; panes are separated by surface tone, not cards or heavy borders; icons are Lucide at 14/16/20px. Article content goes through `Markdown` (its own `.markdown` typography) — don't restyle it with shell tokens.

**Where the truth lives.** Read `tokens.css` / `tokens.json` for every token value, `components/bundle.css` for the class rules above, `components/index.d.ts` for props, and `components/<Name>/README.md` for each component's usage. Fonts are the macOS system fonts in `--cw-font-ui` (PingFang SC); other platforms fall back to their sans-serif.

**Desktop bridge.** The real app talks to a local database through `window.workbench`; that bridge does not exist in designs. The components here render without it, but `RecordLink` saving and the Markdown code-copy button report an error when clicked. Use mock data and plain callbacks.
