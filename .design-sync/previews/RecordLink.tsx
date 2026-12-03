import { useState } from "react";
import { RecordLink } from "content-workbench-ui";

const draft = {
  id: "d-7f3a",
  title: "用 Tauri 重写桌面工作台的三个月",
  body: "## 为什么重写\n\nElectron 版本的包体有 180MB……",
  project: "工作台",
  revision: 14,
  archived: false,
  createdAt: "2026-09-02T08:12:00.000Z",
  updatedAt: "2026-11-28T13:40:00.000Z",
};
const noop = () => {};
const done = async () => {};

function Link({ platform, initial, primary }: { platform: "juejin" | "x"; initial: string; primary: boolean }) {
  const [url, setUrl] = useState(initial);
  return (
    <div style={{ width: 440 }}>
      <RecordLink
        platform={platform}
        draft={draft}
        busy={false}
        primary={primary}
        onBusy={noop}
        onRecorded={done}
        onViewRecords={noop}
        value={url}
        onChange={setUrl}
      />
    </div>
  );
}

export const Juejin = () => <Link platform="juejin" initial="" primary />;
export const XPost = () => <Link platform="x" initial="https://x.com/contentbench/status/1863021234567890" primary={false} />;
