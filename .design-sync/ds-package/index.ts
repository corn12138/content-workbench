// Design-sync entry for 内容工作台. Re-exports only components that render
// without the desktop bridge (window.workbench) on mount; see ../NOTES.md.
import "../../src/renderer/styles.css";
import "../../src/renderer/publishing/publishing.css";
// Markdown.tsx also imports katex.min.css, whose .ttf fonts the single-file
// bundle cannot load: take MarkdownContent and its own stylesheets instead.
import "../../src/renderer/markdown/markdown.css";
import "../../src/renderer/markdown/article-theme.css";

export { Sidebar } from "../../src/renderer/Sidebar";
export { ConfirmDelete } from "../../src/renderer/deletion/ConfirmDelete";
export { XTextField, XTextStatus } from "../../src/renderer/publishing/XTextField";
export { RecordLink } from "../../src/renderer/publishing/RecordLink";
export { ReadingAddForm } from "../../src/renderer/reading/ReadingAddForm";
export { NotesPanel } from "../../src/renderer/reading/NotesPanel";
export { ReadingList } from "../../src/renderer/reading/ReadingList";
export { DraftsView } from "../../src/renderer/DraftsView";
export { MarkdownContent as Markdown } from "../../src/renderer/markdown/MarkdownContent";
export { MermaidPreview } from "../../src/renderer/markdown/MermaidPreview";
