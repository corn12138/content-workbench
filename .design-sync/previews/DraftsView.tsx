import { useState } from "react";
import { DraftsView } from "content-workbench-ui";

const ago = (days: number, hours = 0) => new Date(Date.now() - days * 864e5 - hours * 36e5).toISOString();

const drafts = [
  { id: "d1", title: "用 Tauri 重写桌面工作台的三个月", body: "## 为什么重写\n\nElectron 版本的包体有 180MB，冷启动要 3 秒。", project: "工作台", revision: 14, archived: false, createdAt: ago(90), updatedAt: ago(0, 1) },
  { id: "d2", title: "周末读书笔记：《写作是门手艺》", body: "好的句子先删再写。作者把修改分成三遍：结构、段落、句子。", project: "读书", revision: 5, archived: false, createdAt: ago(14), updatedAt: ago(2) },
  { id: "d3", title: "", body: "", project: "", revision: 1, archived: false, createdAt: ago(0, 3), updatedAt: ago(0, 3) },
  { id: "d4", title: "2025 年度回顾", body: "这一年做了三个开源项目。", project: "随笔", revision: 9, archived: true, createdAt: ago(340), updatedAt: ago(330) },
];
const publications = [
  { id: "p1", draftId: "d1", draftRevision: 12, title: drafts[0].title, platform: "juejin" as const, url: "https://juejin.cn/post/7301234567890", confirmedAt: ago(8), confirmation: "manual" as const },
];
const pending = new Map([["d2", ["x" as const]]]);

const Detail = ({ title }: { title: string }) => (
  <section className="detail-pane empty-state" style={{ flex: 1 }}>
    <h2>{title}</h2>
    <p>编辑器在这里显示（DraftsView 的 children）。</p>
  </section>
);

function View({ list, initialActive, initialArchived = false }: { list: typeof drafts; initialActive?: string; initialArchived?: boolean }) {
  const [query, setQuery] = useState("");
  const [archived, setArchived] = useState(initialArchived);
  const [activeId, setActiveId] = useState(initialActive);
  const active = list.find((d) => d.id === activeId);
  const noop = () => {};
  return (
    <div style={{ display: "flex", height: 480, width: 760 }}>
      <DraftsView
        drafts={list}
        publications={publications}
        pending={pending}
        active={active}
        query={query}
        showArchived={archived}
        busy={false}
        listHidden={false}
        detailHidden={false}
        onQuery={setQuery}
        onFilter={setArchived}
        onSelect={(d) => setActiveId(d.id)}
        onCreate={noop}
        onImport={noop}
        onUnarchive={noop}
        onArchive={noop}
        onDelete={noop}
      >
        <Detail title={active?.title || "未命名稿件"} />
      </DraftsView>
    </div>
  );
}

export const List = () => <View list={drafts} initialActive="d1" />;
export const Archived = () => <View list={drafts} initialActive="d4" initialArchived />;
export const FirstRun = () => <View list={[]} />;
