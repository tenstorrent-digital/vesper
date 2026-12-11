/**
 * The garden store saves plants, care logs and notes in localStorage.
 *
 * - First run (or untouched demo data from an earlier day) gets demo data
 *   generated relative to today. Once someone logs anything, the data is theirs
 *   and is never shifted: time passing is what the app is about.
 * - URL states never touch saved data: `?now=` (a fixed clock), `?state=empty`
 *   (first run), `?state=all-watered` (today's round done) and
 *   `?state=nothing-due` (a quiet morning) run in memory.
 */
import { useSyncExternalStore } from "react";

import { clockIsFixed, isoAt, now, today } from "./clock";
import {
  type CareEvent,
  type CareKind,
  type Condition,
  type Garden,
  type Note,
  type Plant,
  todayRows,
} from "./model";
import { seedGarden } from "./seed";

const STORAGE_KEY = "sprout-garden";
const VERSION = 1;

type Saved = {
  version: number;
  garden: Garden;
  /** still the untouched demo data */
  pristine: boolean;
  /** the day the demo data was generated for */
  anchoredOn: number;
};

const params =
  typeof window === "undefined"
    ? new URLSearchParams()
    : new URLSearchParams(window.location.search);
export const urlState = params.get("state");
/** In-memory only: a URL state or a fixed clock is a preview, not the person's data. */
const ephemeral = clockIsFixed || urlState !== null;

function fresh(): Saved {
  const day = today();
  return {
    version: VERSION,
    garden: seedGarden(day),
    pristine: true,
    anchoredOn: day,
  };
}

function load(): Saved {
  if (urlState === "empty") {
    return {
      version: VERSION,
      garden: { plants: [], events: [], notes: [] },
      pristine: false,
      anchoredOn: today(),
    };
  }
  if (ephemeral) return fresh();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved: Saved = JSON.parse(raw);
      const stale = saved.pristine && saved.anchoredOn !== today();
      if (saved.version === VERSION && !stale) return saved;
    }
  } catch {
    // unreadable data falls back to fresh demo data
  }
  return fresh();
}

let saved = load();
const listeners = new Set<() => void>();

function persist() {
  if (ephemeral) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // storage full or blocked: the session keeps working in memory
  }
}

function commit(garden: Garden) {
  saved = { ...saved, garden, pristine: false };
  persist();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The current garden, re-rendered when it changes. */
export function useGarden(): Garden {
  return useSyncExternalStore(subscribe, () => saved.garden);
}

export function getGarden(): Garden {
  return saved.garden;
}

const newId = (prefix: string) =>
  `${prefix}-${typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10)}`;

// care logs

/** Logs watering, feeding or repotting now. */
export function logCare(plantId: string, kind: CareKind): CareEvent {
  const event: CareEvent = {
    id: newId(kind[0]),
    plantId,
    kind,
    at: now().toISOString(),
  };
  const garden = saved.garden;
  commit({ ...garden, events: [...garden.events, event] });
  return event;
}

export function removeEvent(eventId: string): CareEvent | undefined {
  const garden = saved.garden;
  const event = garden.events.find((e) => e.id === eventId);
  if (!event) return undefined;
  commit({ ...garden, events: garden.events.filter((e) => e.id !== eventId) });
  return event;
}

export function restoreEvent(event: CareEvent) {
  const garden = saved.garden;
  if (garden.events.some((e) => e.id === event.id)) return;
  commit({ ...garden, events: [...garden.events, event] });
}

// plants

export type PlantInput = Pick<
  Plant,
  "name" | "speciesId" | "room" | "light" | "potCm"
>;

export function addPlant(input: PlantInput, lastWatered: number): Plant {
  const plant: Plant = {
    ...input,
    id: newId("p"),
    addedAt: now().toISOString(),
  };
  const water: CareEvent = {
    id: newId("w"),
    plantId: plant.id,
    kind: "water",
    at: lastWatered === today() ? now().toISOString() : isoAt(lastWatered, 9),
  };
  const garden = saved.garden;
  commit({
    ...garden,
    plants: [...garden.plants, plant],
    events: [...garden.events, water],
  });
  return plant;
}

export function updatePlant(plantId: string, input: PlantInput) {
  const garden = saved.garden;
  commit({
    ...garden,
    plants: garden.plants.map((plant) =>
      plant.id === plantId ? { ...plant, ...input } : plant,
    ),
  });
}

export function removePlant(plantId: string) {
  const garden = saved.garden;
  commit({
    plants: garden.plants.filter((plant) => plant.id !== plantId),
    events: garden.events.filter((event) => event.plantId !== plantId),
    notes: garden.notes.filter((note) => note.plantId !== plantId),
  });
}

// notes

export function addNote(
  plantId: string,
  text: string,
  condition?: Condition,
): Note {
  const note: Note = {
    id: newId("n"),
    plantId,
    at: now().toISOString(),
    text,
    condition,
  };
  const garden = saved.garden;
  commit({ ...garden, notes: [...garden.notes, note] });
  return note;
}

export function removeNote(noteId: string): Note | undefined {
  const garden = saved.garden;
  const note = garden.notes.find((n) => n.id === noteId);
  if (!note) return undefined;
  commit({ ...garden, notes: garden.notes.filter((n) => n.id !== noteId) });
  return note;
}

export function restoreNote(note: Note) {
  const garden = saved.garden;
  if (garden.notes.some((n) => n.id === note.id)) return;
  commit({ ...garden, notes: [...garden.notes, note] });
}

// demo

/** Replaces everything with fresh demo data for today. */
export function resetDemo() {
  saved = fresh();
  persist();
  for (const listener of listeners) listener();
}

// `?state=all-watered`: today's round is done (in memory)
if (urlState === "all-watered") {
  for (const row of todayRows(saved.garden)) logCare(row.plant.id, "water");
}

// `?state=nothing-due`: a quiet morning, because today's plants were watered last night (in memory)
if (urlState === "nothing-due") {
  const yesterday = today() - 1;
  const events = todayRows(saved.garden).map((row) => ({
    id: newId("w"),
    plantId: row.plant.id,
    kind: "water" as const,
    at: isoAt(yesterday, 19, 30),
  }));
  saved = {
    ...saved,
    garden: { ...saved.garden, events: [...saved.garden.events, ...events] },
  };
}
