# design-sync notes — 内容工作台

Target: Design System artifact 「内容工作台 · 安静纸面」 (see `artifact.json`). First synced 2026-12-02.

## How this repo is synced

- This is a Tauri desktop **app**, not a component library: there is no `dist/` of components and no Storybook. `.design-sync/ds-package/` is a tiny stand-in package (`package.json` + `index.ts`) that re-exports the self-contained components from `src/renderer/` and imports their stylesheets. The app build never touches it.
- Build/driver always run with `--entry ./.design-sync/ds-package/index.ts --node-modules ./node_modules` from the repo root (`source/`). Without `--entry` the converter finds no component entry: the app's `package.json` has no `main`.
- No `.d.ts` tree exists, so the component list is `componentSrcMap` (explicit), and props come from source via ts-morph. The extractor drops `on*` callbacks and leaves `Draft` / `Reading` / `Library` as unresolved names, so `dtsPropsFor` holds hand-written prop bodies with those shapes inlined from `src/shared/contracts.ts`.
- Per-component usage docs (with `category` frontmatter that sets the group) live in `.design-sync/docs/` (`docsDir`).
- Install: `npm ci` in `source/` (package-lock). Converter deps live in `.ds-sync/`; render check uses `playwright@1.64.0` (pins the cached chromium-1248 under `~/Library/Caches/ms-playwright`).

## Scope decisions

- Included (11): Sidebar, ConfirmDelete, DraftsView, XTextField, XTextStatus, RecordLink, ReadingAddForm, NotesPanel, ReadingList, Markdown (= `MarkdownContent`), MermaidPreview.
- Excluded: every component that calls the desktop bridge `window.workbench` (`src/renderer/api.ts`) during render or on mount — App, DraftEditor, PublishWorkspace, ReaderPane, ReadingView, RecordsView, RecordDetail, SettingsView, FeedPanel, XPublish, XConnection, XWebAssist, JuejinImages, LocalImage, UpdateSection. `api.ts` deliberately has no browser fallback, so they would crash in designs.
- `Markdown` is exported from `markdown/MarkdownContent` instead of `Markdown.tsx`, because `Markdown.tsx` imports `katex.min.css` whose `.ttf` fonts esbuild cannot load in the single-file bundle. Consequence: KaTeX math renders unstyled in the design system (documented in `docs/Markdown.md`).
- Fonts: the UI uses macOS system fonts (PingFang SC, Hiragino Sans GB, SF Mono). The user accepted system-font substitution on other platforms (2026-12-02) → `runtimeFontPrefixes`.
- `docs/design/ui-spec.md` is NOT shipped as a guideline: it names classes like `.btn` that the code does not use (code uses `.button`). `conventions.md` carries the verified vocabulary instead.

## Previews

- All 11 have authored previews in `previews/`. The capture harness freezes the clock at 2024-05-15, so previews build dates with `ago(days)` relative to `Date.now()`; fixed ISO dates make every reading land in 「今天」.
- `ConfirmDelete` opens a native modal dialog → `cardMode: single` with a 640x360 viewport. Wide views use `cardMode: column`.
- `XTextStatus` / `XTextField` readOnly has no visual lock indicator — that is the component, not the preview.

## Known render warns

- `[FONT_MISSING] "Hiragino Sans GB"` — system font, accepted (see above); suppressed via `runtimeFontPrefixes`.

## Re-sync risks

- `dtsPropsFor` duplicates prop types and the `Draft` / `Publication` / `Reading` / `Library` shapes from `src/shared/contracts.ts` and the component sources: when a prop or contract field changes, update `dtsPropsFor` by hand.
- `docs/*.md` quote UI strings (button labels, save-state labels); recheck them when copy changes.
- `ds-package/index.ts` lists components and stylesheets by path: a moved or renamed file breaks the build; a component that starts calling `window.workbench` on render will start crashing its preview.
- The bundle is ~9 MB, mostly Mermaid (dynamic import inlined into the IIFE). Uploading the 9.5 MB `components/bundle.js` failed three times on 2026-12-02 (ECONNRESET / 408) with the built-in Artifact tool; on 2026-12-22 the same file went through on the first try with the claude-artifacts `publish_files` tool, sent in one version with `_ds_sync.json` and `design-system.json`, so the sync is complete. If uploads fail again, try that tool first; leaving MermaidPreview out of `ds-package/index.ts` is the fallback.
