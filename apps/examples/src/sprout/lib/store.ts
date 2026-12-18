import { useSyncExternalStore } from "react";

import {
  waterStatus,
  type CareEvent,
  type CareKind,
  type Health,
  type Hemisphere,
  type Note,
  type Plant,
} from "./care";
import { now } from "./clock";
import { seedData } from "./seed";

export type Data = {
  version: 1;
  plants: Plant[];
  events: CareEvent[];
  notes: Note[];
  hemisphere: Hemisphere;
  /** rooms in the order you walk through the home */
  roomOrder?: string[];
};

/**
 * Demo states are reachable by URL (`?state=empty|loading|error|done`), and
 * any URL with `?now=` or `?state=` runs on in-memory data so it never
 * overwrites the plants saved in this browser.
 */
export type Mode = "normal" | "empty" | "loading" | "error" | "done";

const KEY = "sprout-v3:garden";
const params = new URLSearchParams(location.search);
const requested = params.get("state");

/** Blocked storage (or saved data that can't be read) is the real error state. */
let unreadable = false;
try {
  const saved = localStorage.getItem(KEY);
  if (saved) JSON.parse(saved);
} catch {
  unreadable = true;
}

export const mode: Mode =
  requested === "empty" ||
  requested === "loading" ||
  requested === "error" ||
  requested === "done"
    ? requested
    : unreadable
      ? "error"
      : "normal";
const ephemeral = params.has("now") || params.has("state");

let counter = 0;
export function makeId(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36)}`;
}

/** A first guess from the time zone, which can be changed in settings. */
function guessHemisphere(): Hemisphere {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
    const south =
      /^(Australia|Antarctica)\//.test(zone) ||
      /^Pacific\/(Auckland|Chatham|Fiji|Tongatapu|Noumea|Efate)$/.test(zone) ||
      /^America\/(Sao_Paulo|Argentina|Buenos_Aires|Santiago|Montevideo|Asuncion|La_Paz|Lima|Punta_Arenas)/.test(
        zone,
      ) ||
      /^Africa\/(Johannesburg|Maputo|Harare|Windhoek|Lusaka|Gaborone|Maseru|Mbabane|Blantyre|Lubumbashi)$/.test(
        zone,
      ) ||
      /^Indian\/(Antananarivo|Mauritius|Reunion)$/.test(zone);
    return south ? "south" : "north";
  } catch {
    return "north";
  }
}

function fresh(): Data {
  const hemisphere = guessHemisphere();
  const seeded = seedData(now(), hemisphere);
  return {
    version: 1,
    hemisphere,
    ...seeded,
    roomOrder: ["Living room", "Kitchen", "Bathroom", "Bedroom", "Office"],
  };
}

function load(): Data {
  if (mode === "empty" || mode === "error")
    return {
      version: 1,
      hemisphere: "north",
      plants: [],
      events: [],
      notes: [],
    };
  if (unreadable) return fresh();
  if (ephemeral || params.has("reset")) return fresh();
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) {
      const parsed: Data = JSON.parse(saved);
      if (parsed.version === 1 && Array.isArray(parsed.plants)) return parsed;
    }
  } catch {
    // unreadable or blocked storage gets fresh demo data
  }
  return fresh();
}

let data = load();
if (mode === "done") {
  // the moment after the morning round: everything due has been watered
  const at = new Date(now().getTime() - 25 * 60_000).toISOString();
  const due = data.plants.filter((plant) => {
    const status = waterStatus(plant, data.events, now(), data.hemisphere);
    return status.state === "due" || status.state === "late";
  });
  data = {
    ...data,
    events: [
      ...data.events,
      ...due.map((plant) => ({
        id: makeId("e"),
        plantId: plant.id,
        kind: "water" as const,
        at,
      })),
    ],
  };
}

const listeners = new Set<() => void>();

function persist() {
  if (ephemeral || mode === "error") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // storage full or blocked: the session keeps working in memory
  }
}

function update(next: (current: Data) => Data) {
  data = next(data);
  persist();
  for (const listener of listeners) listener();
}

export function useData(): Data {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => data,
  );
}

export function getData(): Data {
  return data;
}

// actions

export function logCare(
  plantIds: string[],
  kind: CareKind,
  at: Date = now(),
): CareEvent[] {
  const created = plantIds.map((plantId) => ({
    id: makeId("e"),
    plantId,
    kind,
    at: at.toISOString(),
  }));
  update((current) => ({
    ...current,
    events: [...current.events, ...created],
  }));
  return created;
}

export function removeEvents(ids: string[]): CareEvent[] {
  const removed = data.events.filter((event) => ids.includes(event.id));
  update((current) => ({
    ...current,
    events: current.events.filter((event) => !ids.includes(event.id)),
  }));
  return removed;
}

/** Move a logged care event or a note to another day, keeping its time of day. */
export function redate(
  id: string,
  day: Date,
): { id: string; at: string } | null {
  const target =
    data.events.find((event) => event.id === id) ??
    data.notes.find((note) => note.id === id);
  if (!target) return null;
  const previous = { id, at: target.at };
  const original = new Date(target.at);
  const moved = new Date(day);
  moved.setHours(original.getHours(), original.getMinutes(), 0, 0);
  setDate(id, moved.toISOString());
  return previous;
}

export function setDate(id: string, at: string) {
  update((current) => ({
    ...current,
    events: current.events.map((event) =>
      event.id === id ? { ...event, at } : event,
    ),
    notes: current.notes.map((note) =>
      note.id === id ? { ...note, at } : note,
    ),
  }));
}

export function restoreEvents(events: CareEvent[]) {
  update((current) => ({
    ...current,
    events: [...current.events, ...events],
  }));
}

export type PlantInput = Omit<Plant, "id" | "addedAt">;

export function addPlant(input: PlantInput, lastWatered: Date | null): Plant {
  const plant: Plant = {
    ...input,
    id: makeId("p"),
    addedAt: now().toISOString(),
  };
  update((current) => ({
    ...current,
    plants: [...current.plants, plant],
    events: lastWatered
      ? [
          ...current.events,
          {
            id: makeId("e"),
            plantId: plant.id,
            kind: "water",
            at: lastWatered.toISOString(),
          },
        ]
      : current.events,
  }));
  return plant;
}

export function updatePlant(id: string, patch: Partial<PlantInput>) {
  update((current) => ({
    ...current,
    plants: current.plants.map((plant) =>
      plant.id === id ? { ...plant, ...patch } : plant,
    ),
  }));
}

export function deletePlant(id: string) {
  update((current) => ({
    ...current,
    plants: current.plants.filter((plant) => plant.id !== id),
    events: current.events.filter((event) => event.plantId !== id),
    notes: current.notes.filter((note) => note.plantId !== id),
  }));
}

export function addNote(plantId: string, text: string, health: Health | null) {
  const note: Note = {
    id: makeId("n"),
    plantId,
    at: now().toISOString(),
    text,
    health,
  };
  update((current) => ({ ...current, notes: [...current.notes, note] }));
  return note;
}

export function deleteNote(id: string): Note | undefined {
  const removed = data.notes.find((note) => note.id === id);
  update((current) => ({
    ...current,
    notes: current.notes.filter((note) => note.id !== id),
  }));
  return removed;
}

export function restoreNote(note: Note) {
  update((current) => ({ ...current, notes: [...current.notes, note] }));
}

export function setHemisphere(hemisphere: Hemisphere) {
  update((current) => ({ ...current, hemisphere }));
}

/** Rooms in walking order: the saved order first, then any new rooms as they appear. */
export function roomsOf(
  plants: Plant[],
  order: string[] = data.roomOrder ?? [],
): string[] {
  const present = new Set(plants.map((plant) => plant.room));
  return [
    ...order.filter((room) => present.has(room)),
    ...[...present].filter((room) => !order.includes(room)),
  ];
}

export function moveRoom(room: string, by: -1 | 1) {
  update((current) => {
    const rooms = roomsOf(current.plants, current.roomOrder ?? []);
    const from = rooms.indexOf(room);
    const to = from + by;
    if (from < 0 || to < 0 || to >= rooms.length) return current;
    const next = [...rooms];
    [next[from], next[to]] = [next[to], next[from]];
    return { ...current, roomOrder: next };
  });
}

/** Undo the most recent care of one kind logged today. */
export function undoToday(plantId: string, kind: CareKind) {
  const today = now().toDateString();
  const latest = data.events
    .filter(
      (event) =>
        event.plantId === plantId &&
        event.kind === kind &&
        new Date(event.at).toDateString() === today,
    )
    .toSorted((a, b) => b.at.localeCompare(a.at))[0];
  if (latest) removeEvents([latest.id]);
}
