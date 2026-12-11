import type { Notes, Party } from "./types";

import { TABLE_BY_ID, ROOM_BY_ID } from "../data/floor";
import { joinedSeats } from "./geometry";

const time = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

/** "7:42" (an evening service, so no AM/PM) */
export const fmtTime = (ms: number) =>
  time
    .formatToParts(ms)
    .filter(
      (part) =>
        part.type === "hour" ||
        part.type === "minute" ||
        part.type === "literal",
    )
    .map((part) => part.value)
    .join("")
    .trim();

/** "7:42 PM", for the header clock */
export const fmtClock = (ms: number) => time.format(ms);

/** "42 min" (durations are always minutes: hosts quote and turn in minutes) */
export const fmtDuration = (minutes: number) => `${minutes}\u00a0min`;

/** "Table 12", "Tables 7 + 8" */
export const tablesLabel = (ids: string[]) =>
  ids.length > 1 ? `Tables ${ids.join(" + ")}` : `Table ${ids[0]}`;

/** "12", "7 + 8" */
export const tablesShort = (ids: string[]) => ids.join(" + ");

export const roomOf = (ids: string[]) => {
  const room = TABLE_BY_ID.get(ids[0])?.room;
  return room ? (ROOM_BY_ID.get(room)?.name ?? "") : "";
};

/** Seats at a table, or at two tables pushed together (which lose the chairs where they touch). */
export const seatsOf = (ids: string[]) => {
  const tables = ids
    .map((id) => TABLE_BY_ID.get(id))
    .filter((table) => table != null);
  if (tables.length === 2) return joinedSeats(tables[0], tables[1]);
  return tables.reduce((sum, table) => sum + table.seats, 0);
};

export const firstName = (party: Party) => party.name.split(" ")[0];

/** Notes as short phrases, the allergy first. */
export function notePhrases(
  notes: Notes,
): { text: string; allergy?: boolean }[] {
  const phrases: { text: string; allergy?: boolean }[] = [];
  if (notes.allergy) phrases.push({ text: notes.allergy, allergy: true });
  if (notes.occasion) phrases.push({ text: notes.occasion });
  if (notes.highChairs)
    phrases.push({
      text:
        notes.highChairs > 1 ? `${notes.highChairs} high chairs` : "High chair",
    });
  if (notes.note) phrases.push({ text: notes.note });
  return phrases;
}

export const ordinal = (n: number) => {
  const rules = new Intl.PluralRules("en-US", { type: "ordinal" });
  const suffix = { one: "st", two: "nd", few: "rd", other: "th" } as Record<
    string,
    string
  >;
  return `${n}${suffix[rules.select(n)] ?? "th"}`;
};

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count}\u00a0${count === 1 ? one : many}`;
