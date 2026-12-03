import { XTextStatus } from "content-workbench-ui";

const long = "写作工作台的第四个版本发布了。".repeat(22);

export const WithinLimit = () => <XTextStatus text="用 Tauri 重写桌面工作台的三个月：包体从 180MB 降到 12MB。" />;
export const Locked = () => <XTextStatus text="本地优先的写作工作台，稿件只保存在你的电脑上。" readOnly />;
export const OverLimit = () => <XTextStatus text={long} />;
export const LocalImage = () => <XTextStatus text="截图见 ![](assets/shot.png)" />;
export const Empty = () => <XTextStatus text="" />;
