/**
 * Regression tests for the interaction-refinement review (docs/claude-interaction-refinement-followup.md,
 * F1–F4). They render the real App / PublishWorkspace in jsdom against a MOCK desktop bridge
 * (tests/support/dom.ts) and drive actual clicks and typing. Injected failures are labelled
 * “测试注入”. Nothing here touches native code, files, the network or a platform account.
 */
import { after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import type { Draft, Preparation, PreparedImage, Snapshot, Workflow } from "../src/shared/contracts";
import { button, click, closeDom, fakeBridge, installBridge, settle, text, type } from "./support/dom";

// One MOCK bridge for the file (api.ts reads window.workbench once); tests swap its handlers.
const handlers: Record<string, (...args: never[]) => unknown> = {};
const { bridge, calls } = fakeBridge(handlers);
installBridge(bridge);

const { act, createElement } = await import("react");
const { createRoot } = await import("react-dom/client");
const { App } = await import("../src/renderer/App");
const { PublishWorkspace } = await import("../src/renderer/PublishWorkspace");

const injected = () => Promise.reject(new Error("读取失败（测试注入）"));
const draft = (id: string, title: string, updatedAt: string, body = "正文内容。"): Draft => ({
  id,
  title,
  body,
  project: "",
  revision: 3,
  archived: false,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt,
});
const A = draft("a", "第一篇：要删除或归档的稿件", "2026-11-29T10:00:00.000Z");
const B = draft("b", "第二篇：留下的稿件", "2026-11-20T10:00:00.000Z");
const snapshot = (drafts: Draft[]): Snapshot => ({ drafts, publications: [], readings: [] });
const workflow = (preparations: Preparation[] = []): Workflow => ({ preparations, sources: [], feedback: [] });
const preparation = (draftId: string, platform: "x" | "juejin", extra: Partial<Preparation> = {}): Preparation => ({
  draftId,
  platform,
  revision: 3,
  contentHash: "",
  xText: platform === "x" ? "短帖" : null,
  xMode: platform === "x" ? "web" : null,
  pendingUrl: "",
  images: [],
  imagesRevision: null,
  updatedAt: "2026-11-30T00:00:00.000Z",
  ...extra,
});

let root: ReturnType<typeof createRoot> | null = null;
async function render(element: ReturnType<typeof createElement>) {
  const container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root!.render(element));
  await settle();
}
after(closeDom);
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  localStorage.clear();
  for (const key of Object.keys(handlers)) delete handlers[key];
  for (const key of Object.keys(calls)) delete calls[key];
});

/**
 * Base MOCK library: the given drafts and preparations; reading data is empty. Preparations are
 * stateful like the real store (save replaces, clear removes), so later reads stay consistent.
 */
function library(drafts = [A, B], preparations: Preparation[] = []) {
  let stored = [...preparations];
  handlers.snapshot = () => Promise.resolve(snapshot(drafts));
  handlers.workflow = () => Promise.resolve(workflow(stored));
  handlers.library = () => Promise.resolve({ feeds: [], items: [] });
  handlers.revisions = () => Promise.resolve([]);
  handlers.savePreparation = (input: never) => {
    const { draftId, platform, xText, pendingUrl } = input as Preparation;
    const saved = preparation(draftId, platform, { xText, pendingUrl });
    stored = [saved, ...stored.filter((p) => !(p.draftId === draftId && p.platform === platform))];
    return Promise.resolve(saved);
  };
  handlers.clearPreparation = (draftId: never, platform: never) => {
    stored = stored.filter((p) => !(p.draftId === draftId && p.platform === platform));
    return Promise.resolve();
  };
}
const openTitle = () => document.querySelector<HTMLTextAreaElement>(".title-input")?.value;

// ---------- F1: a removed or archived draft is never reopened from stale data ----------

for (const failing of ["snapshot", "workflow"] as const) {
  test(`F1: delete, then the ${failing} read fails — the deleted draft is not reopened`, async () => {
    library();
    handlers.removeDraft = () => Promise.resolve();
    await render(createElement(App));
    assert.equal(openTitle(), A.title, "normal start reopens the latest edited draft");

    // From here on the next read fails (测试注入).
    handlers[failing] = injected;
    await click(button("删除稿件…"));
    await click(button("删除稿件", document.querySelector("dialog.confirm-delete")!));

    assert.equal(calls.removeDraft?.length, 1, "the deletion ran exactly once");
    assert.notEqual(openTitle(), A.title, "the deleted draft must not come back from the old snapshot");
    assert.equal(openTitle(), undefined, "nothing is auto-opened from data that failed to refresh");
    assert.doesNotMatch(
      document.querySelector(".list-scroll")?.textContent ?? "",
      /第一篇/,
      "the stale list is patched",
    );
    assert.match(text(), /已删除《第一篇：要删除或归档的稿件》。列表暂未刷新/);

    // Recovery reads again; it never repeats the deletion.
    library([B]);
    await click(button("重新读取"));
    assert.equal(calls.removeDraft?.length, 1);
    assert.equal(openTitle(), B.title, "a successful read restores normal navigation");
    assert.match(text(), /已删除《第一篇/);
    assert.ok(button("撤销"), "undo is offered once the list is current");
  });

  test(`F1: archive, then the ${failing} read fails — the archived draft is not reopened`, async () => {
    library();
    handlers.archiveDraft = () => Promise.resolve();
    await render(createElement(App));
    assert.equal(openTitle(), A.title);

    handlers[failing] = injected;
    await click(button("归档稿件"));

    assert.deepEqual(calls.archiveDraft, [["a", true]], "archived exactly once");
    assert.notEqual(openTitle(), A.title, "the archived draft must not be reopened for editing");
    assert.equal(openTitle(), undefined, "nothing is auto-opened from data that failed to refresh");
    assert.match(text(), /已归档。.*列表暂未刷新/);
    assert.match(button("已归档").textContent ?? "", /1/, "the stale list counts it as archived");
  });
}

test("F1: normal reopening still works on start and when coming back to Drafts", async () => {
  library();
  localStorage.setItem("cw.lastDraft", "b");
  await render(createElement(App));
  assert.equal(openTitle(), B.title, "the remembered draft opens on start");
  await click(button("阅读"));
  await click(button("稿件"));
  assert.equal(openTitle(), B.title, "coming back to Drafts shows it again");
});

// ---------- F2: the 待发布 badge follows saved preparation without a restart ----------

const listText = () => document.querySelector(".list-scroll")?.textContent ?? "";

test("F2: a saved X preparation shows its badge as soon as the user returns to editing", async () => {
  library([A]);
  await render(createElement(App));
  assert.doesNotMatch(listText(), /待发布/);

  await click(button("准备发布"));
  await click(document.querySelector<HTMLButtonElement>('.platform-tile[data-platform="x"]')!);
  await type(document.querySelector("textarea")!, "用 Tauri 重写的三个月，一段短帖。");
  await click(button("返回编辑"));

  assert.equal(calls.savePreparation?.length, 1, "the barrier saved the edited post once");
  assert.match(listText(), /待发布 · X/, "the badge appears without another workflow read");
  assert.equal(calls.workflow?.length, 1, "no extra read was needed (only the initial load)");

  // Leaving and re-entering Drafts keeps it.
  await click(button("阅读"));
  await click(button("稿件"));
  assert.match(listText(), /待发布 · X/);
});

test("F2: a failed save keeps the text, blocks leaving and shows no badge", async () => {
  library([A]);
  handlers.savePreparation = () => Promise.reject(new Error("写入失败（测试注入）"));
  await render(createElement(App));
  await click(button("准备发布"));
  await click(document.querySelector<HTMLButtonElement>('.platform-tile[data-platform="x"]')!);
  const post = "这段短帖不能因为保存失败而丢失。";
  await type(document.querySelector("textarea")!, post);
  await click(button("返回编辑"));

  assert.ok(document.querySelector(".publish-workspace"), "still in preparation after the failed save");
  assert.equal(document.querySelector("textarea")?.value, post, "the input is kept");
  assert.match(text(), /写入失败（测试注入）/);
});

test("F2: recording the link completes the preparation and clears its badge", async () => {
  library([A], [preparation("a", "x")]);
  handlers.recordPublication = () =>
    Promise.resolve({ id: "p1", draftId: "a", draftRevision: 3, title: A.title, platform: "x", url: "", confirmedAt: "", confirmation: "manual" });
  await render(createElement(App));
  assert.match(listText(), /待发布 · X/);

  await click(button("继续准备发布"));
  await type(document.querySelector<HTMLInputElement>('input[aria-label="已发布的作品链接"]')!, "https://x.com/someone/status/1863021234567890");
  await click(button("保存到发布记录"));
  assert.deepEqual(calls.clearPreparation, [["a", "x"]]);
  await click(button("返回编辑"));
  assert.doesNotMatch(listText(), /待发布/);
});

// ---------- F3: stored image results do not prove the upload copies exist ----------

const IMAGE_BODY = "正文\n\n![示意图](https://example.com/a.png)\n";
const readyImage: PreparedImage = { position: 1, source: "example.com/a.png", filename: "01-图片.png", status: "ready", error: null };

function workspace(saved: Preparation[], extra: Partial<Parameters<typeof PublishWorkspace>[0]> = {}) {
  const imageDraft = { ...A, body: IMAGE_BODY };
  return createElement(PublishWorkspace, {
    draft: imageDraft,
    preparations: saved,
    onClose: () => {},
    onRecorded: () => Promise.resolve(),
    onPrepared: () => {},
    onBusy: () => {},
    onViewRecords: () => {},
    notify: () => {},
    registerFlush: () => {},
    ...extra,
  });
}
const nextStepText = () => document.querySelector(".next-step")?.textContent ?? "";

test("F3: resumed image results stay unconfirmed until rechecked, and a copy failure survives a platform switch", async () => {
  await render(workspace([preparation("a", "juejin", { images: [readyImage], imagesRevision: 3 })]));
  assert.match(text(), /上传副本还没有在这里确认/);
  const itemLabel = () => document.querySelector(".image-results li")?.lastElementChild?.textContent;
  assert.equal(itemLabel(), "已随稿保存", "nothing claims the upload copies exist yet");
  assert.match(nextStepText(), /准备 1 张图片/, "the step is not complete");

  // Recheck: images are stored, but writing the upload folder fails (测试注入).
  handlers.prepareImages = () =>
    Promise.resolve({ draft: { ...A, body: IMAGE_BODY }, count: 1, images: [readyImage], folder: false, warnings: ["图片已随稿保存，但上传副本未能写入：无法创建图片文件夹。（测试注入）"] });
  await click(button("重新检查图片"));
  assert.match(text(), /上传副本未能写入/);
  assert.match(nextStepText(), /准备 1 张图片/);

  // Switching X → 掘金 remounts the image panel; the failure must still be shown.
  await click(document.querySelector<HTMLButtonElement>('.platform-tile[data-platform="x"]')!);
  await click(document.querySelector<HTMLButtonElement>('.platform-tile[data-platform="juejin"]')!);
  assert.match(text(), /上传副本未能写入/);
  assert.match(nextStepText(), /准备 1 张图片/);

  // A successful retry confirms the copies and completes the step.
  handlers.prepareImages = () =>
    Promise.resolve({ draft: { ...A, body: IMAGE_BODY }, count: 1, images: [readyImage], folder: true, warnings: [] });
  await click(button("重新检查图片"));
  assert.equal(itemLabel(), "本地已准备");
  assert.doesNotMatch(text(), /上传副本未能写入/);
  assert.doesNotMatch(nextStepText(), /准备 1 张图片/);
  assert.equal(calls.prepareImages?.length, 2, "only the two explicit checks ran");
});

// ---------- F4: a recorded link is a terminal state ----------

for (const auxiliaryFails of [false, true]) {
  test(`F4: after recording the Juejin link the next step never asks to publish or record again${auxiliaryFails ? " (refresh fails afterwards)" : ""}`, async () => {
    handlers.recordPublication = () =>
      Promise.resolve({ id: "p1", draftId: "a", draftRevision: 3, title: A.title, platform: "juejin", url: "", confirmedAt: "", confirmation: "manual" });
    handlers.clearPreparation = () => Promise.resolve();
    await render(
      workspace([], {
        draft: A,
        onRecorded: auxiliaryFails ? injected : () => Promise.resolve(),
      }),
    );
    await type(document.querySelector<HTMLInputElement>('input[aria-label="已发布的作品链接"]')!, "https://juejin.cn/post/7430123456789012345");
    await click(button("保存到发布记录"));

    assert.match(text(), /已保存到发布记录/);
    assert.match(nextStepText(), /已保存到发布记录/);
    assert.doesNotMatch(nextStepText(), /复制正文|完成发布|记录文章链接/);
  });
}

test("F4: the same holds for the X web path", async () => {
  handlers.recordPublication = () =>
    Promise.resolve({ id: "p2", draftId: "a", draftRevision: 3, title: A.title, platform: "x", url: "", confirmedAt: "", confirmation: "manual" });
  handlers.clearPreparation = () => Promise.resolve();
  await render(workspace([preparation("a", "x")], { draft: A }));
  await type(document.querySelector<HTMLInputElement>('input[aria-label="已发布的作品链接"]')!, "https://x.com/someone/status/1863021234567890");
  await click(button("保存到发布记录"));
  assert.match(nextStepText(), /已保存到发布记录/);
  assert.doesNotMatch(nextStepText(), /复制短帖|记录链接|作品链接保存/);
});

// ---------- ui-spec §7.1: an edit conflict never overwrites silently ----------

test("Conflict: a save refused as stale shows the conflict banner; only “保留我的修改” saves, on top of the latest version", async () => {
  const { DRAFT_CONFLICT } = await import("../src/renderer/useDraftEditor");
  const { readFileSync } = await import("node:fs");
  assert.ok(readFileSync("src-tauri/src/store/drafts.rs", "utf8").includes(`DRAFT_CONFLICT: &str = "${DRAFT_CONFLICT}"`));

  library([A]);
  const elsewhere = { ...A, revision: 5, body: "另一处保存的内容。", updatedAt: "2026-11-30T09:00:00.000Z" };
  // MOCK store: the draft was saved elsewhere at revision 5, so saves based on revision 3 are refused.
  handlers.saveDraft = (input: never) => {
    const { expectedRevision, title, body, project } = input as { expectedRevision: number; title: string; body: string; project: string };
    if (expectedRevision !== 5) return Promise.reject(new Error(DRAFT_CONFLICT));
    return Promise.resolve({ ...elsewhere, title, body, project, revision: 6 });
  };
  await render(createElement(App));

  const mine = "我在这里写的新段落。";
  await type(document.querySelector<HTMLTextAreaElement>(".body-editor")!, mine);
  await click(button("阅读")); // leaving flushes; the refused save must keep us here
  assert.match(text(), /这篇稿件在别处有更新/);
  assert.equal(document.querySelector<HTMLTextAreaElement>(".body-editor")?.value, mine, "the input is kept");
  assert.ok((calls.saveDraft ?? []).every(([input]) => (input as { expectedRevision: number }).expectedRevision === 3),
    "nothing was saved over the newer version");

  // History can be looked at during the conflict, but not restored from.
  await click(button("查看历史版本"));
  assert.ok(document.querySelector(".history-panel"));
  assert.equal(button("恢复这个版本").disabled, true);
  await click(button("关闭"));

  handlers.snapshot = () => Promise.resolve(snapshot([elsewhere]));
  await click(button("保留我的修改"));
  const last = calls.saveDraft!.at(-1)![0] as { expectedRevision: number; body: string };
  assert.equal(last.expectedRevision, 5, "saved on top of the version stored elsewhere");
  assert.equal(last.body, mine);
  assert.doesNotMatch(text(), /这篇稿件在别处有更新/);
});

// ---------- ui-spec §5.2: a failed image can be retried alone or skipped ----------

test("Juejin images: retry one image by position; skipping the last failure completes the step", async () => {
  const body = "正文\n\n![架构图](https://img.example.com/a.png)\n\n![流程图](https://img.example.com/diagram.png)\n";
  const twoImages = { ...A, body };
  const ok: PreparedImage = { position: 1, source: "img.example.com/a.png", filename: "01-图片.png", status: "ready", error: null };
  const failed: PreparedImage = { position: 2, source: "img.example.com/diagram.png", filename: null, status: "failed", error: "连接超时（测试注入）" };
  handlers.prepareImages = () => Promise.resolve({ draft: twoImages, count: 1, images: [ok, failed], folder: true, warnings: [] });
  await render(workspace([], { draft: twoImages }));

  await click(button("准备 2 张图片"));
  assert.match(text(), /连接超时（测试注入）/);
  assert.match(nextStepText(), /准备 2 张图片/, "a failed image keeps the step open");

  await click(button("重试这张"));
  assert.deepEqual(calls.prepareImages!.at(-1), ["a", 3, 2], "only the second image is retried");

  await click(button("跳过，稍后手动上传"));
  const skippedRow = document.querySelector('.image-results li[data-status="failed"]')?.textContent ?? "";
  assert.match(skippedRow, /img\.example\.com\/diagram\.png/, "the skipped row still says which image");
  assert.match(skippedRow, /已跳过，需要你在掘金手动上传/);
  assert.match(text(), /1 张已跳过，需要你在掘金手动上传/);
  assert.doesNotMatch(nextStepText(), /准备 \d 张图片/, "the step is complete once every failure is handled");
  assert.equal(calls.prepareImages!.length, 2, "skipping does not run another preparation");
});

test("Juejin images: skipping on a resumed result does not claim the upload copies exist", async () => {
  const body = "![流程图](https://img.example.com/diagram.png)\n\n![架构图](assets/aaaa.png)\n";
  const resumed = { ...A, body };
  const ready: PreparedImage = { position: 2, source: "已随稿保存的图片", filename: "02-图片.png", status: "ready", error: null };
  const failed: PreparedImage = { position: 1, source: "img.example.com/diagram.png", filename: null, status: "failed", error: "连接超时" };
  await render(workspace([preparation("a", "juejin", { images: [failed, ready], imagesRevision: 3 })], { draft: resumed }));
  await click(button("跳过，稍后手动上传"));
  assert.match(nextStepText(), /准备 2 张图片/, "still needs one check in this workspace");
});
