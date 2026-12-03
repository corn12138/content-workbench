import { useState } from "react";
import { XTextField } from "content-workbench-ui";

const HELP = "长文默认只带入标题，可补充简介或文章链接。只复制这段文字，不拆分、不带图片，原稿不变。";

function Field({ initial, readOnly }: { initial: string; readOnly?: boolean }) {
  const [text, setText] = useState(initial);
  return (
    <div style={{ width: 460 }}>
      <XTextField text={text} setText={setText} readOnly={readOnly} help={HELP} />
    </div>
  );
}

export const Editing = () => (
  <Field initial={"用 Tauri 重写桌面工作台的三个月：包体从 180MB 降到 12MB，启动快了一倍。\n\n全文 → https://juejin.cn/post/7301234567890"} />
);
export const Empty = () => <Field initial="" />;
export const Locked = () => <Field initial="本地优先的写作工作台，稿件只保存在你的电脑上。" readOnly />;
