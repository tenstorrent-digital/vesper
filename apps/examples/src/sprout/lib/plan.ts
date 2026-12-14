import type { DayPlan } from "../components/WeekStrip";

import {
  dueOffsets,
  feedStatus,
  waterStatus,
  type FeedStatus,
  type Plant,
  type WaterStatus,
} from "./care";
import { addDays, startOfDay } from "./clock";
import { speciesOf, type Species } from "./species";
import { roomsOf, type Data } from "./store";

export type PlantState = {
  plant: Plant;
  species: Species;
  water: WaterStatus;
  feed: FeedStatus;
};

export function plantStates(data: Data, at: Date): PlantState[] {
  return data.plants.map((plant) => ({
    plant,
    species: speciesOf(plant.speciesId),
    water: waterStatus(plant, data.events, at, data.hemisphere),
    feed: feedStatus(plant, data.events, at, data.hemisphere),
  }));
}

/** On today's list: due, late, or watered today because it was due. */
export function onTodaysList(state: PlantState): boolean {
  return (
    state.water.doneToday ||
    (!state.water.wateredToday &&
      (state.water.state === "due" || state.water.state === "late"))
  );
}

export function waterListFor(
  states: PlantState[],
  offset: number,
): PlantState[] {
  if (offset === 0) return states.filter(onTodaysList);
  return states.filter((state) =>
    dueOffsets(state.water, offset + 1).includes(offset),
  );
}

export function feedListFor(
  states: PlantState[],
  offset: number,
): PlantState[] {
  return states.filter((state) => {
    const { feed } = state;
    if (feed.daysSince === null) return false;
    if (offset === 0) return feed.due || feed.fedToday;
    if (feed.due || feed.fedToday) return false;
    return feed.interval - feed.daysSince === offset;
  });
}

/** Late first (latest first), then due, then done, with rooms in walking order. */
export function sortForRound(states: PlantState[], rooms: string[]) {
  const rank = (state: PlantState) =>
    state.water.wateredToday ? 2 : state.water.state === "late" ? 0 : 1;
  return states.toSorted(
    (a, b) =>
      rank(a) - rank(b) ||
      (rank(a) === 0 ? a.water.daysLeft - b.water.daysLeft : 0) ||
      rooms.indexOf(a.plant.room) - rooms.indexOf(b.plant.room) ||
      a.plant.name.localeCompare(b.plant.name),
  );
}

export function weekPlan(states: PlantState[], at: Date, span = 7): DayPlan[] {
  const today = startOfDay(at);
  return Array.from({ length: span }, (_, offset) => {
    const marks =
      offset === 0
        ? states.filter(onTodaysList).map((state) => ({
            id: state.plant.id,
            state: state.water.wateredToday
              ? ("done" as const)
              : state.water.state === "late"
                ? ("late" as const)
                : ("pending" as const),
          }))
        : waterListFor(states, offset).map((state) => ({
            id: state.plant.id,
            state: "pending" as const,
          }));
    // late first, then pending, then done, so that the strip reads left to right
    const order = { late: 0, pending: 1, done: 2 };
    return {
      offset,
      date: addDays(today, offset),
      marks: marks.toSorted((a, b) => order[a.state] - order[b.state]),
    };
  });
}

export function roomOrder(data: Data): string[] {
  return roomsOf(data.plants, data.roomOrder ?? []);
}

/** How much water is left in the soil, from 1 (just watered) to 0 (due or late). */
export function waterLeft(state: PlantState): number {
  return Math.max(0, Math.min(1, state.water.daysLeft / state.water.interval));
}

/**
 * Going away until `back` days from today: the plants that are dry before
 * you're home. A plant watered today only counts if its interval is shorter
 * than the trip.
 */
export function awayList(states: PlantState[], back: number): PlantState[] {
  return states.filter((state) =>
    state.water.wateredToday
      ? state.water.interval < back
      : state.water.daysLeft < back,
  );
}

/** Plants that are dry again before you're back, even if watered just before you leave. */
export function needSitter(states: PlantState[], back: number): PlantState[] {
  return states.filter((state) => state.water.interval < back);
}

/**
 * The visits a plant-sitter makes, assuming you water everything that's due
 * before you leave: day offsets 1 to back − 1, each with its plants.
 */
export function sitterVisits(
  states: PlantState[],
  back: number,
): { offset: number; plants: PlantState[] }[] {
  const visits = new Map<number, PlantState[]>();
  for (const state of states) {
    const { water } = state;
    const wateredBeforeLeaving = water.wateredToday || water.daysLeft < back;
    let next = wateredBeforeLeaving ? water.interval : water.daysLeft;
    while (next < back) {
      if (next >= 1) visits.set(next, [...(visits.get(next) ?? []), state]);
      next += water.interval;
    }
  }
  return [...visits.entries()]
    .toSorted((a, b) => a[0] - b[0])
    .map(([offset, plants]) => ({ offset, plants }));
}

export type Pose = "upright" | "due" | "late";

export function poseOf(state: PlantState): Pose {
  if (state.water.wateredToday) return "upright";
  if (state.water.state === "late") return "late";
  if (state.water.state === "due") return "due";
  return "upright";
}
