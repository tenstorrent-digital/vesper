import { useSyncExternalStore } from "react";

const KEY = "kernel-conf-saved";
const listeners = new Set<() => void>();

const read = (): string[] => {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(value)
      ? value.filter((id) => typeof id === "string")
      : [];
  } catch {
    return [];
  }
};

let saved = read();

const write = (next: string[]) => {
  saved = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage can be full or blocked; the in-memory list still works
  }
  listeners.forEach((listener) => listener());
};

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === KEY) {
      saved = read();
      listeners.forEach((listener) => listener());
    }
  });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Saved session ids, persisted in localStorage and synced across tabs. */
export function useSaved() {
  return useSyncExternalStore(subscribe, () => saved);
}

export const isSaved = (id: string) => saved.includes(id);

export function toggleSaved(id: string) {
  write(
    saved.includes(id) ? saved.filter((item) => item !== id) : [...saved, id],
  );
}
