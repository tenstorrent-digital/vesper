import { useEffect, useState, useSyncExternalStore } from "react";

import { MODEL_BY_ID, type Model, type SuiteId } from "../data/models";

/* pinned favorites, saved in this browser */

const KEY = "bench-pins";
const DEFAULT_PINS = ["llama-3.3-70b", "qwen-2.5-7b"];
const pinListeners = new Set<() => void>();

function read(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_PINS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id) => typeof id === "string" && MODEL_BY_ID[id])
      : DEFAULT_PINS;
  } catch {
    return DEFAULT_PINS;
  }
}

let pins = typeof window === "undefined" ? DEFAULT_PINS : read();

export function usePins(): string[] {
  return useSyncExternalStore(
    (l) => {
      pinListeners.add(l);
      return () => pinListeners.delete(l);
    },
    () => pins,
    () => DEFAULT_PINS,
  );
}

export function togglePin(id: string) {
  pins = pins.includes(id) ? pins.filter((p) => p !== id) : [...pins, id];
  try {
    localStorage.setItem(KEY, JSON.stringify(pins));
  } catch {
    /* private mode: pins last for this session */
  }
  pinListeners.forEach((l) => l());
}

/* the live measurement of a new build, simulated from page load */

const loadedAt = Date.now();

export interface LiveState {
  value: number;
  completed: number;
  total: number;
  suite: SuiteId;
  secondsLeft: number;
  startedMinutesAgo: number;
}

export function liveState(model: Model, now: number): LiveState | null {
  const live = model.live;
  if (!live) return null;
  const elapsed = (now - loadedAt) / 1000;
  const { running } = live;
  const completed = Math.min(
    running.total - 1,
    Math.floor(running.completed + elapsed * running.perSecond),
  );
  return {
    value: running.value,
    completed,
    total: running.total,
    suite: running.suite,
    secondsLeft: (running.total - completed) / running.perSecond,
    startedMinutesAgo: live.startedMinutesAgo + Math.floor(elapsed / 60),
  };
}

/** re-renders every `ms` while mounted */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}
