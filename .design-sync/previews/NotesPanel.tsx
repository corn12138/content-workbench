import { useState } from "react";
import { NotesPanel } from "content-workbench-ui";

const base = {
  id: "r-91c2",
  url: "https://sspai.com/post/93012",
  title: "我如何用纯文本管理一年的阅读笔记",
  note: "",
  read: true,
  createdAt: "2026-11-20T02:10:00.000Z",
  updatedAt: "2026-11-21T09:30:00.000Z",
};
const NOTE = "作者把每条笔记都写成「一句结论 + 一个出处」，回头检索时只看第一句就够了。\n\n可以用在工作台：阅读笔记转稿件时，默认保留出处链接。";

function Panel({ note, saveState, saveError = "" }: { note: string; saveState: "saved" | "pending" | "saving" | "error"; saveError?: string }) {
  const [record, setRecord] = useState({ ...base, note });
  return (
    <div style={{ display: "flex", height: 460, width: 340 }}>
      <NotesPanel
        record={record}
        source="少数派"
        busy={false}
        saveState={saveState}
        saveError={saveError}
        focusToken={0}
        edit={setRecord}
        flush={async () => {}}
        convert={async () => {}}
        close={() => {}}
      />
    </div>
  );
}

export const Saved = () => <Panel note={NOTE} saveState="saved" />;
export const Empty = () => <Panel note="" saveState="saved" />;
export const Saving = () => <Panel note={NOTE} saveState="saving" />;
export const SaveFailed = () => <Panel note={NOTE} saveState="error" saveError="笔记没有保存。" />;
