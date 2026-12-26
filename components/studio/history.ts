import { get, update, del } from "idb-keyval";
import type { Draft } from "./draft";

export type Version = {
  time: number;
  reason: "manual" | "auto" | "restore" | "saved" | "base";
  body: string;
  title: string;
};

function historyKey(owner: string, id: string) {
  return "xf.history.1." + owner + "." + id;
}
export function version(draft: Draft, reason: Version["reason"]): Version {
  return {
    time: Date.now(),
    reason,
    body: draft.body,
    title: draft.meta.title,
  };
}

export async function historyFor(owner: string, id: string) {
  return (await get<Version[]>(historyKey(owner, id))) ?? [];
}

export async function snapshot(
  owner: string,
  draft: Draft,
  reason: Version["reason"],
) {
  const entry = version(draft, reason);
  await update<Version[]>(historyKey(owner, draft.id), (old = []) => {
    if (
      reason === "auto" &&
      old.some((v) => v.title === entry.title && v.body === entry.body)
    )
      return old;
    // Frequent edits shouldn't evict intentionally saved checkpoints.
    const next = [
      entry,
      ...old.filter((v) => v.title !== entry.title || v.body !== entry.body),
    ];
    let auto = 0,
      manual = 0;
    return next.filter((v) =>
      v.reason === "auto" ? ++auto <= 12 : ++manual <= 12,
    );
  });
}

export async function moveHistory(
  owner: string,
  before: string,
  after: string,
) {
  if (before === after) return;
  const old = await historyFor(owner, before);
  if (!old.length) return;
  await update<Version[]>(historyKey(owner, after), (current = []) =>
    [...old, ...current].slice(0, 24),
  );
  await clearHistory(owner, before);
}
export function clearHistory(owner: string, id: string) {
  return del(historyKey(owner, id));
}
