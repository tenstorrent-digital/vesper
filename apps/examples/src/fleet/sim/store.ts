import { useSyncExternalStore } from "react";

import type { FleetState } from "./types";

import { TICK_MS } from "./derive";
import * as engine from "./engine";

let state: FleetState = engine.createInitialState();
const listeners = new Set<() => void>();
const watchers = new Set<{
  done: (s: FleetState) => boolean;
  run: (s: FleetState) => void;
}>();

function emit() {
  for (const listener of listeners) listener();
  for (const watcher of watchers) {
    if (watcher.done(state)) {
      watchers.delete(watcher);
      watcher.run(state);
    }
  }
}

/** Copy-on-write update: the engine mutates a draft, React sees a new snapshot. */
function update(fn: (draft: FleetState) => void) {
  const draft = structuredClone(state);
  fn(draft);
  state = draft;
  emit();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getState = () => state;

export function useFleet() {
  return useSyncExternalStore(subscribe, getState);
}

/** Run `then` once the fleet reaches a state where `done` holds. */
export function when(
  done: (s: FleetState) => boolean,
  then: (s: FleetState) => void,
) {
  const watcher = { done, run: then };
  watchers.add(watcher);
  return () => watchers.delete(watcher);
}

let timer: ReturnType<typeof setInterval> | null = null;

export function startSimulation() {
  if (timer) return;
  timer = setInterval(() => {
    if (state.live) update((d) => engine.tick(d, Date.now()));
  }, TICK_MS);
}

export const actions = {
  setLive: (live: boolean) =>
    update((d) => {
      d.live = live;
      // catch up immediately so "updated" timestamps don't look stale
      if (live) engine.tick(d, Date.now());
    }),
  cordon: (id: string, reason?: string) =>
    update((d) => engine.cordon(d, id, reason)),
  uncordon: (id: string) => update((d) => engine.uncordon(d, id)),
  drain: (id: string, reason?: string) =>
    update((d) => engine.drain(d, id, reason)),
  reboot: (id: string) => update((d) => engine.reboot(d, id)),
  cancelJob: (id: string) => update((d) => engine.cancelJob(d, id)),
  requeueJob: (id: string) => update((d) => engine.requeue(d, id)),
  acknowledgeAlert: (id: string) =>
    update((d) => engine.acknowledgeAlert(d, id)),
  resolveAlert: (id: string) => update((d) => engine.resolveAlert(d, id)),
  reopenAlert: (id: string) => update((d) => engine.reopenAlert(d, id)),
};
