import { useSyncExternalStore } from "react";

/** which dialog is open, shared so any screen (or a URL) can open one */
export type Dialog =
  | { kind: "log"; bookId: string }
  | { kind: "note"; bookId: string; noteKind?: "quote" | "note" }
  | { kind: "add"; query?: string }
  | { kind: "goal" }
  | null;

let dialog: Dialog = null;
const listeners = new Set<() => void>();

export function openDialog(next: Dialog) {
  dialog = next;
  listeners.forEach((l) => l());
}

export const closeDialog = () => openDialog(null);

export function useDialog() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => dialog,
  );
}
