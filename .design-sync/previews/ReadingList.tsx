import { useState } from "react";
import { ReadingList } from "content-workbench-ui";

// Dates relative to now, so the 今天 / 昨天 / 近 7 天 groups always show.
const ago = (days: number, hours = 0) => new Date(Date.now() - days * 864e5 - hours * 36e5).toISOString();

const library = {
  feeds: [
    { id: "f-ryf", enabled: true, url: "https://www.ruanyifeng.com/blog/atom.xml", title: "阮一峰的网络日志", checkedAt: ago(0, 1), etag: null, lastModified: null, error: null },
    { id: "f-sspai", enabled: true, url: "https://sspai.com/feed", title: "少数派", checkedAt: ago(0, 1), etag: null, lastModified: null, error: null },
  ],
  items: [
    { feedId: "f-ryf", key: "k1", readingId: "r1", title: "科技爱好者周刊 第 370 期", url: "https://www.ruanyifeng.com/blog/2026/11/weekly-issue-370.html", summary: "", publishedAt: ago(0, 2) },
    { feedId: "f-sspai", key: "k2", readingId: "r2", title: "我如何用纯文本管理一年的阅读笔记", url: "https://sspai.com/post/93012", summary: "", publishedAt: ago(1, 3) },
    { feedId: "f-sspai", key: "k3", readingId: "r3", title: "macOS 上值得一试的本地优先应用", url: "https://sspai.com/post/92877", summary: "", publishedAt: ago(4) },
  ],
};
const readings = [
  { id: "r1", url: "https://www.ruanyifeng.com/blog/2026/11/weekly-issue-370.html", title: "科技爱好者周刊 第 370 期", note: "", read: false, createdAt: ago(0, 1), updatedAt: ago(0, 1) },
  { id: "r2", url: "https://sspai.com/post/93012", title: "我如何用纯文本管理一年的阅读笔记", note: "每条笔记写成一句结论加一个出处。", read: true, createdAt: ago(1, 2), updatedAt: ago(1, 1) },
  { id: "r3", url: "https://sspai.com/post/92877", title: "macOS 上值得一试的本地优先应用", note: "", read: true, createdAt: ago(4), updatedAt: ago(4) },
  { id: "r4", url: "https://overreacted.io/the-two-reacts/", title: "The Two Reacts", note: "客户端与服务端组件的分工，可以写一篇读后感。", read: true, createdAt: ago(40), updatedAt: ago(39) },
];

const header = (
  <div className="pane-header">
    <h1>阅读</h1>
    <button type="button" className="button small">添加</button>
  </div>
);

function List({ composing, initialFilter = "all", selected = "r2" }: { composing?: Set<string>; initialFilter?: "all" | "unread" | "notes"; selected?: string }) {
  const [filter, setFilter] = useState(initialFilter);
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("");
  const [selectedId, setSelectedId] = useState(selected);
  const visible = readings.filter((r) =>
    (filter === "all" || (filter === "unread" ? !r.read : !!r.note.trim())) &&
    r.title.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div className="list-pane" style={{ height: 520, width: 320 }}>
      <ReadingList
        visible={visible}
        total={readings.length}
        library={library}
        selectedId={selectedId}
        filter={filter}
        setFilter={setFilter}
        query={query}
        setQuery={setQuery}
        source={source}
        setSource={setSource}
        unread={readings.filter((r) => !r.read).length}
        select={async (item) => setSelectedId(item.id)}
        busy={false}
        tools={null}
        header={header}
        composing={composing}
        onCompose={() => {}}
        onDelete={() => {}}
      />
    </div>
  );
}

export const AllArticles = () => <List />;
export const WithNotes = () => <List initialFilter="notes" />;
export const Composing = () => <List initialFilter="notes" composing={new Set(["r2"])} />;
