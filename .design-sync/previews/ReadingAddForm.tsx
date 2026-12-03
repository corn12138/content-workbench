import { useState } from "react";
import { ReadingAddForm } from "content-workbench-ui";

function Form({ initialUrl = "", initialTitle = "", busy = false, error = "" }: { initialUrl?: string; initialTitle?: string; busy?: boolean; error?: string }) {
  const [url, setUrl] = useState(initialUrl);
  const [title, setTitle] = useState(initialTitle);
  return (
    <div style={{ width: 340 }}>
      <ReadingAddForm
        url={url}
        title={title}
        busy={busy}
        error={error}
        setUrl={setUrl}
        setTitle={setTitle}
        add={async (event) => event.preventDefault()}
        cancel={() => {}}
      />
    </div>
  );
}

export const Empty = () => <Form />;
export const Filled = () => <Form initialUrl="https://www.ruanyifeng.com/blog/2026/11/weekly-issue-370.html" initialTitle="科技爱好者周刊 第 370 期" />;
export const Saving = () => <Form initialUrl="https://sspai.com/post/93012" busy />;
export const Error = () => <Form initialUrl="sspai.com/post" error="请填写以 http:// 或 https:// 开头的完整链接。" />;
