import { useCallback, useEffect, useRef, useState } from "react";
import { shortcutFor } from "./shortcuts";
import { X } from "lucide-react";
import { LayoutContext, useShellLayout } from "./layout";
import type { Draft, Snapshot, Workflow } from "../shared/contracts";
import { api, errorMessage } from "./api";
import { DraftEditor } from "./DraftEditor";
import { DraftsView } from "./DraftsView";
import { PublishWorkspace } from "./PublishWorkspace";
import { RecordsView } from "./RecordsView";
import { SettingsView } from "./SettingsView";
import { ReadingView } from "./ReadingView";
import { Sidebar, type View } from "./Sidebar";
import { useUpdates } from "./updates/useUpdates";
import { UpdateProgress } from "./updates/UpdateSection";
import { ConfirmDelete } from "./deletion/ConfirmDelete";
import { draftDeleteCopy } from "./deletion/deleteText";
import { useDeleteShortcut } from "./deletion/useDeleteShortcut";
import { initialDraft, pendingPlatforms, rememberDraft, rememberedDraft, withPreparation } from "./lastDraft";

const empty: Snapshot = { drafts: [], publications: [], readings: [] };
const emptyWorkflow: Workflow = { preparations: [], sources: [], feedback: [] };
export interface NoticeAction {
  label: string;
  run: () => void;
}
const noPendingEdits = async () => {};

export function App() {
  const updates = useUpdates();
  const [data, setData] = useState<Snapshot>(empty);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [view, setView] = useState<View>("drafts");
  const [selected, setSelected] = useState<string | null>(null);
  const [editorKey, setEditorKey] = useState(0);
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [notice, setNotice] = useState<{ text: string; action?: NoticeAction }>({ text: "" });
  const [workflow, setWorkflow] = useState<Workflow>(emptyWorkflow);
  const dataRef = useRef(data);
  dataRef.current = data;
  const workflowRef = useRef(workflow);
  workflowRef.current = workflow;
  // Set only by the explicit "新建" action; opening an old untitled draft never steals focus.
  const [freshDraft, setFreshDraft] = useState<string | null>(null);
  const [publishing, setPublishing] = useState<Draft | null>(null);
  const [deleting, setDeleting] = useState<Draft | null>(null);
  const [publishBusy, setPublishBusy] = useState(false);
  const [listCollapsed, setListCollapsed] = useState(false);
  const [draftPane, setDraftPane] = useState<"list" | "detail">("detail");
  const shell = useRef<HTMLDivElement>(null);
  const publishButton = useRef<HTMLButtonElement>(null);
  const layout = useShellLayout(shell);
  const [busy, setBusy] = useState(false);
  // Set after a restore replaced the data and until the restored data has been read back successfully.
  const [restoredUnread, setRestoredUnread] = useState(false);
  const [rereading, setRereading] = useState(false);
  const [closing, setClosing] = useState(false);
  const closeSequence = useRef(0);
  const actionPending = useRef(false);
  // Reopening the last draft is allowed only after an intentional entry (first load, opening the
  // drafts page, a filter back to all drafts) or after a mutation's refresh succeeded. It is never
  // armed by stale data, so a removed or archived draft cannot come back after a failed refresh.
  const reopenPending = useRef(true);
  const flush = useRef<() => Promise<void>>(noPendingEdits);
  const notify = useCallback(
    (message: string, action?: NoticeAction) => setNotice({ text: message, action }),
    [],
  );
  const registerFlush = useCallback((handler: () => Promise<void>) => {
    flush.current = handler;
  }, []);
  const refreshSequence = useRef(0);
  const refresh = useCallback(async () => {
    const sequence = ++refreshSequence.current;
    const [next, nextWorkflow] = await Promise.all([
      api.snapshot(),
      api.workflow(),
    ]);
    // A slower list read cannot replace the newer snapshot loaded after a save or restore.
    if (sequence === refreshSequence.current) {
      setData(next);
      setWorkflow(nextWorkflow);
    }
  }, []);
  const load = useCallback(async () => {
    setLoadError("");
    setLoading(true);
    try {
      await refresh();
    } catch (error) {
      setLoadError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [refresh]);

  useEffect(() => {
    void load();
  }, [load]);
  const latestUpdates = useRef(updates);
  latestUpdates.current = updates;
  useEffect(
    () =>
      api.onBeforeClose((attempt) => {
        const sequence = ++closeSequence.current;
        setClosing(true);
        void flush
          .current()
          .then(async () => {
            const current = latestUpdates.current;
            const version = current.installOnQuit;
            if (!version) return api.finishClose(attempt);
            // All edits are saved; install the downloaded update (after backup) and exit.
            current.beginQuitInstall();
            try {
              await api.finishCloseWithUpdate(attempt, version);
            } catch (error) {
              current.quitInstallFailed(errorMessage(error));
              throw new Error(`升级没有完成，应用保持打开。${errorMessage(error)} 再次退出会直接关闭。`);
            }
          })
          .catch((error) => {
            if (closeSequence.current === sequence) {
              setClosing(false);
              notify("暂未关闭：" + errorMessage(error));
            }
          });
      }),
    [notify],
  );
  useEffect(
    () =>
      api.onCloseCancelled(() => {
        closeSequence.current += 1;
        setClosing(false);
      }),
    [],
  );

  const action = async (task: () => Promise<void>) => {
    // Lock immediately; the inert workspace prevents new edits between flushing and changing views.
    if (actionPending.current) return;
    actionPending.current = true;
    setBusy(true);
    try {
      await flush.current();
      await task();
    } catch (error) {
      notify(errorMessage(error));
    } finally {
      actionPending.current = false;
      setBusy(false);
    }
  };
  const resetEditor = () => {
    // Only clear the old owner's flush after it has saved, before mounting the next editor.
    flush.current = noPendingEdits;
    setEditorKey((value) => value + 1);
  };
  const changeView = (next: View) => {
    if (next === view) return;
    void action(async () => {
      resetEditor();
      setPublishing(null);
      if (next === "drafts") reopenPending.current = true;
      setView(next);
    });
  };
  const closePublishing = () =>
    // Joins the barrier so an unsaved preparation (edited post, pending link) is written first.
    void action(async () => {
      setPublishing(null);
      // The editor remounts behind the workspace, which can take a few frames; keep trying to return
      // focus to the action that opened it, unless the user has already focused something else.
      let frames = 0;
      const restore = () => {
        const target = publishButton.current;
        if (target?.isConnected) {
          target.focus();
          if (document.activeElement === target) return;
        }
        const current = document.activeElement;
        if (current && current !== document.body && current !== target) return;
        if (++frames < 30) requestAnimationFrame(restore);
      };
      requestAnimationFrame(restore);
    });
  const chooseDraft = async (draft: Draft) => {
    await refresh();
    resetEditor();
    setPublishing(null);
    setView("drafts");
    setShowArchived(draft.archived);
    setQuery("");
    setSelected(draft.id);
    setDraftPane("detail");
  };
  const createDraft = () =>
    void action(async () => {
      const draft = await api.saveDraft({ title: "", body: "", project: "" });
      setFreshDraft(draft.id);
      await chooseDraft(draft);
    });
  const importDraft = () =>
    void action(async () => {
      const result = await api.importMarkdown();
      if (!result) return;
      await chooseDraft(result.draft);
      notify(
        [
          result.duplicate ? "这篇文章已经在这里，已为你打开" : "文章已导入",
          ...result.warnings,
        ].join("。"),
      );
    });
  const selectDraft = (draft: Draft) => {
    if (selected === draft.id) {
      setDraftPane("detail");
      return;
    }
    void action(async () => {
      resetEditor();
      setSelected(draft.id);
      setDraftPane("detail");
    });
  };
  const filterDrafts = (archived: boolean) => {
    if (archived === showArchived) return;
    void action(async () => {
      resetEditor();
      setSelected(null);
      if (!archived) reopenPending.current = true;
      setShowArchived(archived);
    });
  };
  const onSaved = (draft: Draft) =>
    setData((current) => ({
      ...current,
      drafts: current.drafts.map((item) =>
        item.id === draft.id ? draft : item,
      ),
    }));
  /**
   * After a successful mutation: read the library again. If that read fails, the mutation still
   * happened, so the stale lists are patched locally, nothing is reopened from them, and the notice
   * offers to read again (never to repeat the mutation).
   */
  const settle = async (
    done: string,
    undo: NoticeAction,
    patch: (data: Snapshot, workflow: Workflow) => [Snapshot, Workflow],
  ) => {
    try {
      await refresh();
    } catch (error) {
      refreshSequence.current += 1; // a slower read that started earlier must not undo the patch
      const [nextData, nextWorkflow] = patch(dataRef.current, workflowRef.current);
      setData(nextData);
      setWorkflow(nextWorkflow);
      notify(`${done}列表暂未刷新：${errorMessage(error)}`, {
        label: "重新读取",
        run: () =>
          void action(async () => {
            await refresh();
            reopenPending.current = true;
            notify(done, undo);
          }),
      });
      return;
    }
    reopenPending.current = true;
    notify(done, undo);
  };
  const archiveDraft = (id: string) =>
    action(async () => {
      await api.archiveDraft(id, true);
      resetEditor();
      setSelected(null);
      // Undo only flips the archive flag back; history and publication records were never touched.
      await settle("已归档。历史版本和发布记录都保留，也可以在“已归档”中找回。", {
        label: "撤销",
        run: () =>
          void action(async () => {
            const draft = data.drafts.find((item) => item.id === id) ?? (await api.snapshot()).drafts.find((item) => item.id === id);
            if (!draft) throw new Error("这篇稿件已不存在。");
            await api.archiveDraft(id, false);
            await chooseDraft({ ...draft, archived: false });
            notify("已撤销归档");
          }),
      }, (current, flow) => [
        { ...current, drafts: current.drafts.map((item) => (item.id === id ? { ...item, archived: true } : item)) },
        flow,
      ]);
    });
  const requestDelete = (draft: Draft) => {
    if (busy || publishBusy || actionPending.current) return;
    setDeleting(draft);
  };
  const deleteDraft = (draft: Draft) =>
    void action(async () => {
      await api.removeDraft(draft.id);
      setDeleting(null);
      if (selected === draft.id) {
        resetEditor();
        setSelected(null);
      }
      if (publishing?.id === draft.id) setPublishing(null);
      // Undo only lifts the hidden marker; nothing is erased until the app opens the library again.
      await settle(`已删除《${draft.title || "未命名稿件"}》。`, {
        label: "撤销",
        run: () =>
          void action(async () => {
            const restored = await api.restoreRemovedDraft(draft.id);
            await chooseDraft(restored);
            notify("已撤销删除");
          }),
      }, (current, flow) => [
        { ...current, drafts: current.drafts.filter((item) => item.id !== draft.id) },
        { ...flow, preparations: flow.preparations.filter((item) => item.draftId !== draft.id) },
      ]);
    });
  const active = data.drafts.find((item) => item.id === selected);
  useDeleteShortcut(
    view === "drafts" && !publishing && active && !loading && !loadError && !restoredUnread
      ? () => requestDelete(active)
      : null,
  );
  const shortcutState = useRef({ blocked: true, createDraft, importDraft });
  shortcutState.current = {
    blocked: busy || publishBusy || loading || !!loadError || restoredUnread || closing,
    createDraft,
    importDraft,
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const shortcut = shortcutFor(event, navigator.platform);
      if (!shortcut || shortcut === "togglePreview") return;
      event.preventDefault();
      const current = shortcutState.current;
      // Never start another operation behind a modal (X confirmation, update progress) or a busy action.
      if (current.blocked || actionPending.current || document.querySelector("dialog[open]")) return;
      if (shortcut === "newDraft") current.createDraft();
      else current.importDraft();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const compact = layout === "compact";
  // Continue where the user left off: with nothing open, the drafts page reopens the last draft
  // (else the latest edited one). Selection only; focus stays where it is and nothing is saved.
  const reopenable =
    view === "drafts" && !selected && !publishing && !showArchived && !query && !compact &&
    !loading && !loadError && !restoredUnread && !busy;
  useEffect(() => {
    // Something is open: an entry that found a draft already open has nothing left to reopen.
    if (selected) reopenPending.current = false;
    if (!reopenable || !reopenPending.current) return;
    reopenPending.current = false;
    const draft = initialDraft(data.drafts, rememberedDraft());
    if (draft) setSelected(draft.id);
  }, [reopenable, data.drafts, selected, view]);
  useEffect(() => {
    if (selected) rememberDraft(selected);
  }, [selected]);
  const unread = data.readings.filter((item) => !item.read).length;

  return (
    <LayoutContext.Provider value={layout}>
      <div className="app-shell" ref={shell} data-layout={layout} inert={closing}>
        <Sidebar
          view={view}
          draftCount={data.drafts.filter((draft) => !draft.archived).length}
          unreadCount={unread}
          disabled={busy || publishBusy || loading || !!loadError}
          onChange={changeView}
        />
        <main className="workspace" aria-busy={loading || busy} inert={busy}>
          {updates.available && view !== "settings" && (
            <div className="update-banner" role="status">
              {updates.installOnQuit
                ? `新版本 ${updates.installOnQuit} 已下载并通过校验，退出应用时会先备份再安装`
                : `新版本 ${updates.available.version} 已就绪`}
              <button
                type="button"
                className="button quiet small"
                disabled={publishBusy}
                onClick={() => changeView("settings")}
              >
                查看更新
              </button>
            </div>
          )}
          {loading ? (
            <div className="empty-state">
              <p>正在打开你的工作台…</p>
            </div>
          ) : loadError ? (
            <div className="empty-state" role="alert">
              <h2>暂时无法读取资料</h2>
              <p>{loadError}</p>
              <button type="button" className="button" onClick={() => void load()}>
                重试
              </button>
            </div>
          ) : restoredUnread && view !== "settings" ? (
            <div className="empty-state" role="alert">
              <h2>资料已恢复，列表暂未刷新</h2>
              <p>恢复已经完成。为避免在旧列表上继续编辑，请先重新读取资料。</p>
              <div className="actions">
                <button
                  type="button"
                  className="button primary"
                  disabled={rereading}
                  aria-busy={rereading}
                  onClick={() => {
                    // Reads data only; the completed restore is never repeated from here.
                    setRereading(true);
                    void refresh()
                      .then(
                        () => setRestoredUnread(false),
                        (error) => notify(errorMessage(error)),
                      )
                      .finally(() => setRereading(false));
                  }}
                >
                  {rereading ? "正在读取…" : "重新读取资料"}
                </button>
              </div>
            </div>
          ) : view === "drafts" && publishing ? (
            <PublishWorkspace
              key={publishing.id}
              draft={publishing}
              preparations={workflow.preparations.filter((item) => item.draftId === publishing.id)}
              onPreparation={(draftId, platform, stored) =>
                setWorkflow((current) => ({
                  ...current,
                  preparations: withPreparation(current.preparations, draftId, platform, stored),
                }))
              }
              registerFlush={registerFlush}
              onClose={closePublishing}
              onRecorded={refresh}
              onBusy={setPublishBusy}
              onViewRecords={() => changeView("feedback")}
              onPrepared={(draft) => {
                onSaved(draft);
                resetEditor();
              }}
              notify={notify}
            />
          ) : view === "drafts" ? (
            <DraftsView
              drafts={data.drafts}
              publications={data.publications}
              pending={pendingPlatforms(workflow.preparations)}
              active={active}
              query={query}
              showArchived={showArchived}
              busy={busy}
              listHidden={compact ? draftPane === "detail" && !!active : listCollapsed}
              detailHidden={compact && (draftPane === "list" || !active)}
              onQuery={setQuery}
              onFilter={filterDrafts}
              onSelect={selectDraft}
              onCreate={createDraft}
              onImport={importDraft}
              onUnarchive={(draft) =>
                void action(async () => {
                  await api.archiveDraft(draft.id, false);
                  await chooseDraft({ ...draft, archived: false });
                })
              }
              onArchive={(draft) => void archiveDraft(draft.id)}
              onDelete={requestDelete}
            >
              {active && !active.archived && (
                <DraftEditor
                  key={active.id + ":" + editorKey}
                  draft={active}
                  focusTitle={freshDraft === active.id}
                  onTitleFocused={() => setFreshDraft(null)}
                  preparing={workflow.preparations.some((item) => item.draftId === active.id)}
                  onSaved={onSaved}
                  onPublish={setPublishing}
                  registerFlush={registerFlush}
                  notify={notify}
                  onRestored={(draft) => {
                    onSaved(draft);
                    resetEditor();
                  }}
                  onArchive={archiveDraft}
                  onDelete={requestDelete}
                  publishedRevisions={data.publications
                    .filter((item) => item.draftId === active.id)
                    .map((item) => item.draftRevision)}
                  compact={compact}
                  listCollapsed={listCollapsed}
                  onToggleList={() => setListCollapsed((value) => !value)}
                  onBack={() => setDraftPane("list")}
                  publishButton={publishButton}
                />
              )}
            </DraftsView>
          ) : view === "feedback" ? (
            <RecordsView
              publications={data.publications}
              drafts={data.drafts}
              feedback={workflow.feedback}
              notify={notify}
              onDrafts={() => changeView("drafts")}
              onOpenDraft={(draft) => void action(() => chooseDraft(draft))}
              onChanged={refresh}
              removedDrafts={workflow.removedDrafts ?? []}
            />
          ) : view === "reading" ? (
            <ReadingView
              items={data.readings}
              onRefresh={refresh}
              onDraft={chooseDraft}
              notify={notify}
              registerFlush={registerFlush}
            />
          ) : (
            <SettingsView
              updates={updates}
              installUpdate={() => void action(updates.install)}
              onRestored={async () => {
                resetEditor();
                setSelected(null);
                setPublishing(null);
                setRestoredUnread(true);
                await refresh();
                setRestoredUnread(false);
              }}
              notify={notify}
            />
          )}
        </main>
        <UpdateProgress updates={updates} />
        {deleting && (
          <ConfirmDelete
            {...draftDeleteCopy(
              deleting,
              data.publications.filter((item) => item.draftId === deleting.id).length,
              workflow.preparations.some((item) => item.draftId === deleting.id),
            )}
            busy={busy}
            onCancel={() => setDeleting(null)}
            onConfirm={() => deleteDraft(deleting)}
          />
        )}
        {notice.text && (
          <div className="toast" role="status">
            <span>{notice.text}</span>
            {notice.action && (
              <button
                type="button"
                className="button small toast-action"
                onClick={() => {
                  const run = notice.action!.run;
                  setNotice({ text: "" });
                  run();
                }}
              >
                {notice.action.label}
              </button>
            )}
            <button
              type="button"
              className="icon-button"
              aria-label="关闭提示"
              onClick={() => setNotice({ text: "" })}
            >
              <X size={15} />
            </button>
          </div>
        )}
      </div>
    </LayoutContext.Provider>
  );
}
