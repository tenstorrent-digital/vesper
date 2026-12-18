import { useSyncExternalStore } from "react";

import { MODEL_BY_ID } from "../data/models";

/* models picked for comparison: from leaderboard checkboxes, and remembered for the nav */

const listeners = new Set<() => void>();
let picked: string[] = [];
let last: string[] = [];
let lastTask: string | null = null;

export const MAX_COMPARE = 3;

export function usePicked(): string[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => picked,
    () => picked,
  );
}

export function togglePicked(id: string) {
  picked = picked.includes(id)
    ? picked.filter((p) => p !== id)
    : picked.length < MAX_COMPARE
      ? [...picked, id]
      : picked;
  listeners.forEach((l) => l());
}

export function clearPicked() {
  picked = [];
  listeners.forEach((l) => l());
}

export function parseCompare(param: string | null): string[] {
  if (!param) return [];
  return [...new Set(param.split(","))]
    .filter((id) => MODEL_BY_ID[id])
    .slice(0, MAX_COMPARE);
}

export function rememberCompare(ids: string[], task: string | null = null) {
  last = ids;
  lastTask = task;
}

export function compareHref(ids: string[], task?: string | null): string {
  const params = new URLSearchParams();
  if (ids.length) params.set("models", ids.join(","));
  if (task && task !== "all") params.set("task", task);
  const q = params.toString().replace(/%2C/g, ",");
  return q ? `/compare?${q}` : "/compare";
}

export function lastCompareHref(task?: string | null): string {
  return compareHref(last, task ?? lastTask);
}
