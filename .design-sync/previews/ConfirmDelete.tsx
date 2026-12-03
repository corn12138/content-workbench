import { ConfirmDelete } from "content-workbench-ui";

const noop = () => {};

export const DeleteDraft = () => (
  <ConfirmDelete
    title="删除《用 Tauri 重写桌面工作台的三个月》？"
    lines={[
      "稿件和全部 14 个历史版本会从这台电脑上删除，之后的备份也不再包含它。",
      "删除后可以在提示中立即撤销。",
    ]}
    confirmLabel="删除稿件"
    onConfirm={noop}
    onCancel={noop}
  />
);

export const DeleteFeed = () => (
  <ConfirmDelete
    title="删除订阅「阮一峰的网络日志」？"
    lines={[
      "订阅和它收录的 42 篇文章会被删除，删除后无法撤销。",
      "3 篇写过笔记的文章会保留，正文缓存删除后仍可打开原文。",
      "其他订阅也收录的文章不受影响。只想停止更新时，可以选择“取消订阅”。",
    ]}
    confirmLabel="删除订阅"
    onConfirm={noop}
    onCancel={noop}
  >
    <label className="check">
      <input type="checkbox" />
      同时删除写过笔记的 3 篇文章
    </label>
  </ConfirmDelete>
);

export const Busy = () => (
  <ConfirmDelete
    title="移除《周末读书笔记》的发布记录？"
    lines={["只删除这条本地记录和 2 条反馈记录，不会删除线上作品，也不会改动稿件。删除后无法撤销。"]}
    confirmLabel="移除记录"
    busy
    onConfirm={noop}
    onCancel={noop}
  />
);
