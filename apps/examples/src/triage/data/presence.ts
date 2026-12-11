import { useSyncExternalStore } from "react";

import type { AgentId } from "./types";

import { START_STATE } from "../lib/params";

/**
 * Who has a conversation open right now, and whether they're writing to the
 * customer: the other half of the queue's heartbeat. Mocked, like the clocks.
 */
export interface Presence {
  agent: AgentId;
  replying: boolean;
}

const seeded: Record<string, Presence> = {
  "c-1042": { agent: "tomas", replying: true },
  "c-1052": { agent: "maya", replying: false },
  "c-1031": { agent: "jonah", replying: false },
  "c-1050": { agent: "jonah", replying: false },
};

let presence: Record<string, Presence> =
  START_STATE === "collision"
    ? Object.fromEntries(
        Object.entries(seeded).filter(([id]) => id !== "c-1042"),
      )
    : seeded;
const listeners = new Set<() => void>();

export function leave(id: string) {
  if (!presence[id]) return;
  const { [id]: _gone, ...rest } = presence;
  presence = rest;
  for (const listener of listeners) listener();
}

export function getPresence(id: string | null): Presence | null {
  return id ? (presence[id] ?? null) : null;
}

export function usePresence(id: string | null): Presence | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => (id ? (presence[id] ?? null) : null),
    () => null,
  );
}
