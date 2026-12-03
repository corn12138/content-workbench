import type { Draft, Preparation } from "../shared/contracts";

const key = "cw.lastDraft";

/** The draft to reopen when the drafts page has nothing open: the last one opened, else the latest edited. */
export function initialDraft(drafts: Draft[], rememberedId: string | null): Draft | undefined {
  const active = drafts.filter((draft) => !draft.archived);
  return (
    active.find((draft) => draft.id === rememberedId) ??
    [...active].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
  );
}

/** A per-window convenience only; the library never depends on it, and storage may be unavailable. */
export function rememberedDraft(): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function rememberDraft(id: string) {
  try {
    localStorage.setItem(key, id);
  } catch {
    // Private or blocked storage: reopening falls back to the latest edited draft.
  }
}

/** Platforms with unfinished publishing preparation, per draft, in the order they were last touched. */
export function pendingPlatforms(preparations: Preparation[]) {
  const pending = new Map<string, Preparation["platform"][]>();
  for (const item of [...preparations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))) {
    const platforms = pending.get(item.draftId) ?? [];
    if (!platforms.includes(item.platform)) platforms.push(item.platform);
    pending.set(item.draftId, platforms);
  }
  return pending;
}

/** The app's preparation list after one preparation was stored (or cleared with null). */
export function withPreparation(
  preparations: Preparation[],
  draftId: string,
  platform: Preparation["platform"],
  stored: Preparation | null,
) {
  const others = preparations.filter((item) => !(item.draftId === draftId && item.platform === platform));
  return stored ? [stored, ...others] : others;
}
