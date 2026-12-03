import { Markdown } from "content-workbench-ui";

const ARTICLE = `# 用 Tauri 重写桌面工作台的三个月

Electron 版本的包体有 **180MB**，冷启动要 3 秒。换成 Tauri 之后，安装包降到 *12MB*。

## 迁移清单

- [x] 稿件与历史版本
- [x] 发布记录
- [ ] 阅读订阅的 OPML 导入

> 本地优先：稿件、图片和历史版本只保存在这台电脑上。

| 指标 | Electron | Tauri |
| --- | --- | --- |
| 安装包 | 180 MB | 12 MB |
| 冷启动 | 3.1 s | 1.4 s |
`;

const CODE = `## 读取稿件

\`\`\`ts
export async function loadDraft(id: string) {
  const draft = await api.draft(id);
  return draft ?? null;
}
\`\`\`

行内代码用 \`api.draft()\`，链接写成 [Tauri 文档](https://tauri.app)。
`;

export const Article = () => (
  <div style={{ width: 620 }}>
    <Markdown text={ARTICLE} />
  </div>
);
export const CodeAndLinks = () => (
  <div style={{ width: 620 }}>
    <Markdown text={CODE} />
  </div>
);
