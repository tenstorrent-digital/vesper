/**
 * Which sheet or dialog is open. One at a time, opened from any screen, and
 * from `?open=` on load so each can be shot:
 * `/examples/sprout/plants?open=add`,
 * `/examples/sprout?state=empty&open=add&species=monstera`,
 * `/examples/sprout/plants/monty?open=edit`, `?open=note`, `?open=remove`.
 */
import { useSyncExternalStore } from "react";

export type Overlay =
  | { kind: "add"; speciesId?: string }
  | { kind: "edit"; plantId: string }
  | { kind: "note"; plantId: string }
  | { kind: "remove"; plantId: string };

let overlay: Overlay | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function openOverlay(next: Overlay) {
  overlay = next;
  emit();
}

export function closeOverlay() {
  overlay = null;
  emit();
}

export function useOverlay(): Overlay | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => overlay,
  );
}

/** Opens what `?open=` asks for, once, given the plant the page shows. */
export function openFromUrl(plantId: string | null) {
  const params = new URLSearchParams(window.location.search);
  const open = params.get("open");
  if (!open) return;
  if (open === "add")
    openOverlay({ kind: "add", speciesId: params.get("species") ?? undefined });
  else if (plantId && (open === "edit" || open === "note" || open === "remove"))
    openOverlay({ kind: open, plantId });
}
