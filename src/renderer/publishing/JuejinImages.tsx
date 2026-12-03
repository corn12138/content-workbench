import { useRef, useState } from "react";
import { Check, FolderOpen, ImageDown, LoaderCircle, TriangleAlert } from "lucide-react";
import type { Draft, PreparedImage } from "../../shared/contracts";
import { api, errorMessage } from "../api";
import { imageSummary, imagesSettled } from "./imageResults";

export type ImageState = "idle" | "preparing" | "ready" | "attention" | "failed";

/**
 * Local image preparation for Juejin: downloads remote images into the draft and writes numbered
 * upload copies. "已准备" means a local copy exists; uploading to Juejin is still done by the user.
 * Running it again reuses stored images and only retries the failed ones.
 *
 * Stored results only prove the images are saved with the draft. Upload copies are written after
 * that and can fail separately, so a resumed preparation stays unconfirmed (`state` is not "ready")
 * until a check in this workspace succeeds. `state`, `warnings` and `skipped` live in the parent so
 * switching platforms or remounting never erases a failure or a choice.
 *
 * A failed image can be retried on its own (only that one is fetched) or skipped: a skipped image
 * is uploaded by hand on Juejin and no longer holds the step open. Copying is never blocked by images.
 */
export function JuejinImages({
  draft,
  count,
  busy,
  onBusy,
  onPrepared,
  onState,
  state,
  warnings,
  onWarnings,
  skipped,
  onSkipped,
  saved,
}: {
  draft: Draft;
  count: number;
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onPrepared: (draft: Draft) => void;
  onState: (state: ImageState) => void;
  /** Outcome of a check made in this workspace; "ready" only after upload copies were written. */
  state: ImageState;
  warnings: string[];
  onWarnings: (warnings: string[]) => void;
  /** Positions of failed images the user chose to upload by hand. */
  skipped: number[];
  onSkipped: (positions: number[]) => void;
  saved: { images: PreparedImage[]; revision: number | null } | null;
}) {
  const pending = useRef(false);
  const [preparing, setPreparing] = useState(false);
  const [results, setResults] = useState<{ images: PreparedImage[]; revision: number | null } | null>(
    saved && saved.images.length ? saved : null,
  );
  const [error, setError] = useState("");
  const [retrying, setRetrying] = useState<number | null>(null);
  const [folderMessage, setFolderMessage] = useState("");
  const summary = imageSummary(results?.images ?? [], results?.revision ?? null, draft.revision);
  const current = !!results && !summary.stale;
  const settled = current && imagesSettled(results.images, skipped, warnings);
  const confirmed = state === "ready" && settled;
  const skippedImages = current ? results.images.filter((image) => image.status !== "ready" && skipped.includes(image.position)) : [];
  // Saved with the draft, but this workspace has not confirmed the upload copies yet.
  const unconfirmed = summary.allReady && !confirmed && !preparing && !warnings.length;

  /** `only`: retry just that image position; others keep their stored result. */
  const prepare = async (only?: number) => {
    if (pending.current) return;
    pending.current = true;
    onBusy(true);
    setPreparing(true);
    setRetrying(only ?? null);
    onState("preparing");
    setError("");
    onWarnings([]);
    setFolderMessage("");
    try {
      const value = await api.prepareImages(draft.id, draft.revision, only);
      const images = value.images ?? [];
      setResults({ images, revision: value.draft.revision });
      onWarnings(value.warnings);
      onPrepared(value.draft);
      // Skips only apply to images that are still failing; a revision change starts over.
      const nextSkipped =
        value.draft.revision === draft.revision
          ? skipped.filter((position) => position !== only && images.some((i) => i.position === position && i.status !== "ready"))
          : [];
      onSkipped(nextSkipped);
      // A false folder flag means the upload copies were not written; with nothing prepared there are none to write.
      const copies = value.folder !== false || !images.some((image) => image.status === "ready");
      onState(imagesSettled(images, nextSkipped, value.warnings) && copies ? "ready" : "attention");
    } catch (cause) {
      setError(errorMessage(cause));
      onState("failed");
    } finally {
      pending.current = false;
      setPreparing(false);
      setRetrying(null);
      onBusy(false);
    }
  };
  const skip = (position: number) => {
    const next = [...skipped, position];
    onSkipped(next);
    // Finished only if this workspace already checked the copies; a resumed result still needs a check.
    if (state !== "idle" && state !== "preparing" && results && imagesSettled(results.images, next, warnings)) onState("ready");
  };
  const openFolder = () => {
    setFolderMessage("");
    void api.openPreparedImages(draft.id).catch((cause) => setFolderMessage(errorMessage(cause)));
  };

  const label = preparing
    ? "正在准备图片…"
    : !results || summary.stale
      ? `准备 ${count} 张图片`
      : summary.failed - skippedImages.length > 0
        ? `重试失败的 ${summary.failed - skippedImages.length} 张`
        : "重新检查图片";
  return (
    <div className="image-preparation">
      <div className="inline-actions">
        <button
          type="button"
          className="button"
          disabled={busy}
          aria-busy={preparing}
          onClick={() => void prepare()}
        >
          {preparing ? (
            <LoaderCircle size={14} className="spin" aria-hidden="true" />
          ) : (
            <ImageDown size={14} aria-hidden="true" />
          )}
          {label}
        </button>
        {summary.ready > 0 && !summary.stale && (
          <button type="button" className="button quiet" disabled={busy} onClick={openFolder}>
            <FolderOpen size={14} aria-hidden="true" />
            打开图片文件夹
          </button>
        )}
      </div>
      <span className="field-help">
        外链图片会下载并随稿保存，原文可从历史版本找回；已保存的图片直接复用，不会重复下载。
      </span>
      {error && (
        <div className="notice danger" role="alert">
          <TriangleAlert size={15} aria-hidden="true" />
          <div className="notice-body">
            <p>{error}</p>
          </div>
        </div>
      )}
      {results && (
        <div
          className={`notice ${confirmed ? "success" : "warning"}`}
          role={confirmed || unconfirmed ? "status" : "alert"}
        >
          {confirmed ? (
            <Check size={15} aria-hidden="true" />
          ) : (
            <TriangleAlert size={15} aria-hidden="true" />
          )}
          <div className="notice-body">
            <p>
              {unconfirmed
                ? `${summary.ready} 张图片已随稿保存。上次准备的上传副本还没有在这里确认，请点“重新检查图片”（不会重复下载）。`
                : summary.allReady && !confirmed
                  ? `${summary.ready} 张图片已随稿保存，但上传副本没有全部写好，请处理下方提示后重新检查。`
                  : confirmed && skippedImages.length
                    ? `${summary.ready} 张图片已在本地准备好；${skippedImages.length} 张已跳过，需要你在掘金手动上传。`
                    : summary.text}
            </p>
            <ol className="image-results" aria-label="逐张图片结果">
              {results.images.map((image) => (
                <li key={image.position} data-status={image.status}>
                  <span className="num">第 {image.position} 张</span>
                  <span className="image-source" title={image.source}>
                    {image.status === "ready" ? image.filename : image.source}
                  </span>
                  <span
                    className={
                      image.status === "ready"
                        ? "image-ok"
                        : skipped.includes(image.position) && current
                          ? "image-skipped"
                          : "image-failed"
                    }
                  >
                    {image.status === "ready"
                      ? confirmed
                        ? "本地已准备"
                        : "已随稿保存"
                      : skipped.includes(image.position) && current
                        ? `已跳过：${image.source} 需要你在掘金手动上传。`
                        : image.error || "未能准备"}
                  </span>
                  {image.status !== "ready" && current && (
                    <span className="inline-actions image-actions">
                      <button
                        type="button"
                        className="button quiet small"
                        disabled={busy}
                        aria-busy={retrying === image.position}
                        aria-label={`重试第 ${image.position} 张图片`}
                        onClick={() => void prepare(image.position)}
                      >
                        {retrying === image.position ? "正在重试…" : "重试这张"}
                      </button>
                      {!skipped.includes(image.position) && (
                        <button
                          type="button"
                          className="button quiet small"
                          disabled={busy}
                          aria-label={`跳过第 ${image.position} 张图片，稍后在掘金手动上传`}
                          onClick={() => skip(image.position)}
                        >
                          跳过，稍后手动上传
                        </button>
                      )}
                    </span>
                  )}
                </li>
              ))}
            </ol>
            {warnings.map((warning, i) => (
              <p key={i}>{warning}</p>
            ))}
            <p className="muted small">“本地已准备”只表示上传副本在这台电脑上，需在掘金对应位置自行上传。</p>
          </div>
        </div>
      )}
      {folderMessage && (
        <p className="field-error" role="alert">
          {folderMessage}
        </p>
      )}
    </div>
  );
}
