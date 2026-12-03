import { MermaidPreview } from "content-workbench-ui";

export const Flowchart = () => (
  <div style={{ width: 560 }}>
    <MermaidPreview source={"flowchart LR\n  写作[写作] --> 预览[预览]\n  预览 --> 发布{发布到}\n  发布 --> 掘金\n  发布 --> X"} />
  </div>
);
export const Sequence = () => (
  <div style={{ width: 560 }}>
    <MermaidPreview source={"sequenceDiagram\n  participant 我\n  participant 工作台\n  我->>工作台: 导入 Markdown\n  工作台-->>我: 保存为稿件"} />
  </div>
);
export const Unsupported = () => (
  <div style={{ width: 560 }}>
    <MermaidPreview source={"%%{init: {'theme': 'dark'}}%%\nflowchart LR\n  A --> B"} />
  </div>
);
