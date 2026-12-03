import test from "node:test";
import assert from "node:assert/strict";
import { initialDraft, pendingPlatforms } from "../src/renderer/lastDraft";
import { nextStep, type NextStepInput } from "../src/renderer/publishing/nextStep";
import { repeatsTitle } from "../src/renderer/publishing/text";
import type { Draft, Preparation } from "../src/shared/contracts";

const draft = (id: string, updatedAt: string, archived = false): Draft => ({
  id,
  title: id,
  body: "",
  project: "",
  revision: 1,
  archived,
  createdAt: updatedAt,
  updatedAt,
});

test("drafts page reopens the remembered draft, else the latest edited, never an archived one", () => {
  const drafts = [
    draft("old", "2026-11-01T00:00:00Z"),
    draft("new", "2026-11-03T00:00:00Z"),
    draft("archived", "2026-11-05T00:00:00Z", true),
  ];
  assert.equal(initialDraft(drafts, "old")?.id, "old");
  assert.equal(initialDraft(drafts, null)?.id, "new");
  // A remembered draft that was archived or deleted falls back instead of reopening it.
  assert.equal(initialDraft(drafts, "archived")?.id, "new");
  assert.equal(initialDraft(drafts, "gone")?.id, "new");
  assert.equal(initialDraft([draft("a", "2026-11-01T00:00:00Z", true)], null), undefined);
});

test("unfinished preparations are listed per draft, most recently touched platform first", () => {
  const prep = (draftId: string, platform: "x" | "juejin", updatedAt: string) =>
    ({ draftId, platform, updatedAt }) as Preparation;
  const pending = pendingPlatforms([
    prep("a", "juejin", "2026-11-01T00:00:00Z"),
    prep("a", "x", "2026-11-02T00:00:00Z"),
    prep("b", "juejin", "2026-11-01T00:00:00Z"),
  ]);
  assert.deepEqual(pending.get("a"), ["x", "juejin"]);
  assert.deepEqual(pending.get("b"), ["juejin"]);
  assert.equal(pending.get("c"), undefined);
});

const base: NextStepInput = {
  platform: "juejin",
  stale: false,
  needsAcknowledgement: false,
  imagesPending: 0,
  copied: false,
  pendingUrl: "",
};

test("next step follows the Juejin sequence and never calls a copy a publication", () => {
  assert.match(nextStep({ ...base, stale: true })!, /核对原稿/);
  assert.match(nextStep({ ...base, needsAcknowledgement: true, imagesPending: 2 })!, /敏感/);
  assert.match(nextStep({ ...base, imagesPending: 2 })!, /准备 2 张图片/);
  assert.match(nextStep(base)!, /复制正文并打开掘金/);
  const afterCopy = nextStep({ ...base, copied: true })!;
  assert.match(afterCopy, /完成发布后.*记录文章链接/);
  assert.doesNotMatch(afterCopy, /已发布|发布成功/);
  assert.match(nextStep({ ...base, copied: true, pendingUrl: "https://juejin.cn/post/1" })!, /保存到发布记录/);
});

test("next step for X: web path guides, API path defers to its own confirmation states", () => {
  const x = { ...base, platform: "x" as const, xMode: "web" as const };
  assert.match(nextStep({ ...x, xTextEmpty: true })!, /写好短帖/);
  assert.match(nextStep(x)!, /由你在网页中发布/);
  assert.match(nextStep({ ...x, pendingUrl: "https://x.com/a/status/1" })!, /保存到发布记录/);
  assert.match(nextStep({ ...x, stale: true })!, /核对原稿/);
  assert.equal(nextStep({ ...x, xMode: "api" }), null);
});

test("a body that opens with the title as a level-one heading is reported for Juejin", () => {
  assert.equal(repeatsTitle("备份设计", "# 备份设计\n\n正文"), true);
  assert.equal(repeatsTitle("备份设计", "\n\n#  备份设计  \n正文"), true);
  assert.equal(repeatsTitle("备份设计", "## 备份设计\n正文"), false);
  assert.equal(repeatsTitle("备份设计", "# 另一个标题\n正文"), false);
  assert.equal(repeatsTitle("", "# \n正文"), false);
});
