/**
 * The night's state, the clock, and the actions that change them.
 *
 * The clock is the service clock. It's real time during service and otherwise
 * 7:40 PM today (mid-rush), and `?now=19:40` (or a full ISO time) sets it for
 * a session without saving anything. Without `?now`, the night is saved in
 * localStorage and the clock keeps running across reloads on the same day.
 */
import { useSyncExternalStore } from "react";

import type { NightState, Notes, Party } from "./types";

import { mockNight } from "../data/mock-night";
import { MIN, SERVICE, serviceTime, type Stage } from "./derive";

const KEY = "host.night.v1";
const DEMO_START: [number, number] = [19, 40];

interface Saved {
  state: NightState;
  offset: number;
}

const dayKey = (time: number) => {
  const date = new Date(time);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

function parseNow(value: string | null): number | null {
  if (!value) return null;
  const clock = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (clock) {
    const date = new Date();
    date.setHours(Number(clock[1]), Number(clock[2]), 0, 0);
    return date.getTime();
  }
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : time;
}

function defaultStart(): number {
  const real = Date.now();
  if (
    real >= serviceTime(real, SERVICE.firstSeating) &&
    real <= serviceTime(real, SERVICE.close)
  )
    return real;
  return serviceTime(real, DEMO_START);
}

const fixedStart = parseNow(new URLSearchParams(location.search).get("now"));
/** a `?now` session is a snapshot: it's never saved */
export const isSnapshot = fixedStart != null;

let offset = 0;
let state: NightState;

function seedAt(start: number) {
  offset = start - Date.now();
  state = mockNight(start);
}

function save() {
  if (isSnapshot) return;
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ state, offset } satisfies Saved),
    );
  } catch {
    // storage full or blocked: the night still works for this session
  }
}

function load(): boolean {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return false;
    const saved = JSON.parse(raw) as Saved;
    const now = Date.now() + saved.offset;
    if (
      saved.state?.version !== 1 ||
      saved.state.day !== dayKey(now) ||
      now > serviceTime(now, SERVICE.close) + 60 * MIN
    )
      return false;
    offset = saved.offset;
    state = saved.state;
    return true;
  } catch {
    return false;
  }
}

if (fixedStart != null) seedAt(fixedStart);
else if (!load()) {
  seedAt(defaultStart());
  save();
}

// subscriptions

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

function commit(next: NightState) {
  state = next;
  save();
  for (const listener of listeners) listener();
}

export const useNight = () => useSyncExternalStore(subscribe, () => state);

/** The service clock, to the millisecond. */
export const clockNow = () => Date.now() + offset;

/**
 * The time an action records is the current minute, like every other time in
 * the night. A party seated at 7:40:35 counts at 7:40 everywhere (covers and
 * minutes seated).
 */
const stamp = () => Math.floor(clockNow() / MIN) * MIN;

// the clock re-renders the app once a minute, on the minute
let minute = Math.floor(clockNow() / MIN) * MIN;
const clockListeners = new Set<() => void>();
setInterval(() => {
  const next = Math.floor(clockNow() / MIN) * MIN;
  if (next === minute) return;
  minute = next;
  for (const listener of clockListeners) listener();
}, 1000);

/** The service clock, on the minute. It re-renders when the minute changes. */
export const useNow = () =>
  useSyncExternalStore(
    (listener) => {
      clockListeners.add(listener);
      return () => {
        clockListeners.delete(listener);
      };
    },
    () => minute,
  );

// actions

export const getParty = (id: string) =>
  state.parties.find((party) => party.id === id);

function update(
  id: string,
  change: (party: Party) => Party,
): Party | undefined {
  const before = getParty(id);
  if (!before) return undefined;
  commit({
    ...state,
    parties: state.parties.map((party) =>
      party.id === id ? change(party) : party,
    ),
  });
  return before;
}

export interface WalkInInput {
  name: string;
  size: number;
  phone: string;
  notes: Notes;
  quote: number;
}

/**
 * Each action returns the party as it was before, so the caller can offer Undo
 * with `restore`.
 */
export const actions = {
  seat(id: string, tableIds: string[]) {
    const now = stamp();
    return update(id, (party) => ({
      ...party,
      status: "seated",
      arrivedAt: party.arrivedAt ?? now,
      seatedAt: now,
      tableIds,
      holdTableIds: undefined,
    }));
  },
  setStage(id: string, stage: Stage) {
    const now = stamp();
    return update(id, (party) => ({
      ...party,
      orderedAt: stage === "seated" ? undefined : (party.orderedAt ?? now),
      dessertAt: stage === "dessert" ? (party.dessertAt ?? now) : undefined,
    }));
  },
  /** the party got up; the table now needs clearing */
  leave(id: string) {
    return update(id, (party) => ({
      ...party,
      status: "done",
      leftAt: stamp(),
    }));
  },
  clear(id: string) {
    return update(id, (party) => ({ ...party, clearedAt: stamp() }));
  },
  text(id: string, tableIds: string[]) {
    return update(id, (party) => ({
      ...party,
      textedAt: stamp(),
      holdTableIds: tableIds,
    }));
  },
  releaseHold(id: string) {
    return update(id, (party) => ({
      ...party,
      textedAt: undefined,
      holdTableIds: undefined,
    }));
  },
  arrived(id: string) {
    return update(id, (party) => ({
      ...party,
      status: "waiting",
      arrivedAt: stamp(),
    }));
  },
  noShow(id: string) {
    return update(id, (party) => ({
      ...party,
      status: "noshow",
      removedAt: stamp(),
    }));
  },
  removeFromWaitlist(id: string) {
    return update(id, (party) => ({
      ...party,
      status: "left",
      removedAt: stamp(),
      holdTableIds: undefined,
    }));
  },
  addWalkIn(input: WalkInInput): Party {
    const party: Party = {
      id: `w${Date.now().toString(36)}`,
      kind: "walkin",
      status: "waiting",
      arrivedAt: stamp(),
      ...input,
    };
    commit({ ...state, parties: [...state.parties, party] });
    return party;
  },
  /** put a party back the way it was (Undo) */
  restore(before: Party) {
    if (getParty(before.id)) update(before.id, () => before);
    else commit({ ...state, parties: [...state.parties, before] });
  },
  /** forget a party that was just added (Undo for adding a walk-in) */
  forget(id: string) {
    commit({
      ...state,
      parties: state.parties.filter((party) => party.id !== id),
    });
  },
  /** start the demo night over */
  reset() {
    seedAt(fixedStart ?? defaultStart());
    minute = Math.floor(clockNow() / MIN) * MIN;
    commit(state);
    for (const listener of clockListeners) listener();
  },
};
