/**
 * One plain sentence for the publishing rail: what to do next. It is derived only from local state
 * and never claims more than happened: copying or opening a browser is not publication, and only a
 * recorded link (or an API receipt, shown by the X panel itself) completes the task.
 */
export interface NextStepInput {
  platform: "juejin" | "x";
  stale: boolean;
  /** Sensitive text found and not yet acknowledged (Juejin copy is blocked until then). */
  needsAcknowledgement: boolean;
  /** Images in the article that still need local preparation for Juejin. */
  imagesPending: number;
  copied: boolean;
  pendingUrl: string;
  xMode?: "web" | "api";
  xTextEmpty?: boolean;
  /** The link for this platform was saved to the publishing records in this workspace. */
  recorded?: boolean;
}

export function nextStep(input: NextStepInput): string | null {
  // Terminal: nothing is left to publish or record; later copy/open/refresh failures do not undo it.
  if (input.recorded) return "已保存到发布记录。可以查看发布记录，或返回编辑";
  if (input.stale) return "核对原稿的修改，确认后再继续";
  const hasLink = input.pendingUrl.trim().length > 0;
  if (input.platform === "juejin") {
    if (input.needsAcknowledgement) return "确认正文中的敏感内容可以公开";
    if (input.imagesPending > 0) return `在本机准备 ${input.imagesPending} 张图片，稍后在掘金按编号上传`;
    if (hasLink) return "把填好的文章链接保存到发布记录";
    if (!input.copied) return "复制正文并打开掘金，在网页中完成发布";
    return "在掘金完成发布后，回到这里记录文章链接";
  }
  // The API path shows its own account, confirmation and receipt states.
  if (input.xMode === "api") return null;
  if (input.xTextEmpty) return "在左侧写好短帖";
  if (hasLink) return "把填好的作品链接保存到发布记录";
  return "复制短帖并打开 X，由你在网页中发布，再回来记录链接";
}
