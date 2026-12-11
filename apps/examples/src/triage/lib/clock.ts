import { useSyncExternalStore } from "react";

/*
 * One clock for the whole app. `?now=2026-12-04T11:20` starts it at that moment
 * (local time) so every phase of the queue can be shot. It keeps ticking from there.
 */
const params = new URLSearchParams(window.location.search);
const nowParam = params.get("now");
const parsed = nowParam ? Date.parse(nowParam) : Number.NaN;

/** the clock was set from the URL: screenshots, so no live arrivals */
export const CLOCK_SET = !Number.isNaN(parsed);
const offset = CLOCK_SET ? parsed - Date.now() : 0;

export function now(): number {
  return Date.now() + offset;
}

const TICK_MS = 5000;
let current = now();
const listeners = new Set<() => void>();

setInterval(() => {
  current = now();
  for (const listener of listeners) listener();
}, TICK_MS);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** the current time, re-rendering every few seconds */
export function useNow(): number {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => current,
  );
}

/** refresh the shared tick right away, after an action that depends on the time */
export function bumpClock() {
  current = now();
  for (const listener of listeners) listener();
}

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
