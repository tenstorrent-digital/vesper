import { addDays, dayDiff, dayOfYear, monthDiff, startOfDay } from "./clock";
import { lightOf, speciesOf, type Light } from "./species";

export type Hemisphere = "north" | "south";
export type CareKind = "water" | "feed" | "repot";
export type Health = "thriving" | "okay" | "struggling";

export type Plant = {
  id: string;
  name: string;
  speciesId: string;
  room: string;
  light: Light;
  /** pot diameter across the top, in centimeters */
  potCm: number;
  addedAt: string;
};

export type CareEvent = {
  id: string;
  plantId: string;
  kind: CareKind;
  at: string;
};

export type Note = {
  id: string;
  plantId: string;
  at: string;
  text: string;
  health: Health | null;
};

export const HEALTH: { value: Health; label: string }[] = [
  { value: "thriving", label: "Thriving" },
  { value: "okay", label: "Okay" },
  { value: "struggling", label: "Struggling" },
];

// season

/**
 * How much longer the soil is damp than in spring: about 1.25× in mid
 * winter, 0.8× in mid summer, following the length of the day.
 */
export function seasonFactor(date: Date, hemisphere: Hemisphere): number {
  const midWinter = hemisphere === "north" ? 15 : 197;
  const phase = ((dayOfYear(date) - midWinter) / 365.25) * 2 * Math.PI;
  return 1.025 + 0.225 * Math.cos(phase);
}

export type Season = "Winter" | "Spring" | "Summer" | "Autumn";

export function seasonOf(date: Date, hemisphere: Hemisphere): Season {
  const month = date.getMonth();
  const north: Season =
    month === 11 || month <= 1
      ? "Winter"
      : month <= 4
        ? "Spring"
        : month <= 7
          ? "Summer"
          : "Autumn";
  if (hemisphere === "north") return north;
  const flip: Record<Season, Season> = {
    Winter: "Summer",
    Summer: "Winter",
    Spring: "Autumn",
    Autumn: "Spring",
  };
  return flip[north];
}

/** Feeding slows to half in the dark months. */
export function feedingSlowed(date: Date, hemisphere: Hemisphere): boolean {
  return seasonFactor(date, hemisphere) > 1.12;
}

export function potFactor(cm: number): number {
  return Math.min(1.45, Math.max(0.75, Math.sqrt(cm / 15)));
}

// watering interval, with its math shown

export type IntervalPart = { label: string; days: number };

/** Round a list of values so the rounded values add up to `target`. */
function roundToSum(values: number[], target: number): number[] {
  const floors = values.map(Math.floor);
  let missing = target - floors.reduce((sum, value) => sum + value, 0);
  const order = values
    .map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .toSorted((a, b) => b.rest - a.rest);
  const result = [...floors];
  for (const { index } of order) {
    if (missing <= 0) break;
    result[index] += 1;
    missing -= 1;
  }
  for (const { index } of order.toReversed()) {
    if (missing >= 0) break;
    result[index] -= 1;
    missing += 1;
  }
  return result;
}

export function waterInterval(
  plant: Pick<Plant, "speciesId" | "light" | "potCm">,
  date: Date,
  hemisphere: Hemisphere,
): { days: number; parts: IntervalPart[] } {
  const species = speciesOf(plant.speciesId);
  const base = species.waterDays;
  const afterPot = base * potFactor(plant.potCm);
  const afterLight = afterPot * lightOf(plant.light).factor;
  const exact = afterLight * seasonFactor(date, hemisphere);
  const days = Math.max(1, Math.round(exact));
  const [baseDays, potDays, lightDays, seasonDays] = roundToSum(
    [base, afterPot - base, afterLight - afterPot, exact - afterLight],
    days,
  );
  return {
    days,
    parts: [
      { label: species.name, days: baseDays },
      { label: `${plant.potCm}\u00a0cm pot`, days: potDays },
      { label: lightOf(plant.light).label, days: lightDays },
      { label: seasonOf(date, hemisphere), days: seasonDays },
    ],
  };
}

// status

export type WaterState = "late" | "due" | "soon" | "later";

export type WaterStatus = {
  interval: number;
  last: Date | null;
  daysSince: number | null;
  /** negative when late */
  daysLeft: number;
  due: Date;
  state: WaterState;
  wateredToday: boolean;
  /** watered today and it was due: it belongs on today's list */
  doneToday: boolean;
};

export function eventsFor(
  events: CareEvent[],
  plantId: string,
  kind: CareKind,
): CareEvent[] {
  return events
    .filter((event) => event.plantId === plantId && event.kind === kind)
    .toSorted((a, b) => b.at.localeCompare(a.at));
}

export function waterStatus(
  plant: Plant,
  events: CareEvent[],
  at: Date,
  hemisphere: Hemisphere,
): WaterStatus {
  const interval = waterInterval(plant, at, hemisphere).days;
  const waterings = eventsFor(events, plant.id, "water");
  const today = startOfDay(at);
  if (!waterings.length) {
    return {
      interval,
      last: null,
      daysSince: null,
      daysLeft: 0,
      due: today,
      state: "due",
      wateredToday: false,
      doneToday: false,
    };
  }
  const last = new Date(waterings[0].at);
  const daysSince = dayDiff(at, last);
  const daysLeft = interval - daysSince;
  const wateredToday = daysSince === 0;
  const previous = waterings[1] ? new Date(waterings[1].at) : null;
  const doneToday =
    wateredToday && (previous === null || dayDiff(at, previous) >= interval);
  return {
    interval,
    last,
    daysSince,
    daysLeft,
    due: addDays(startOfDay(last), interval),
    state:
      daysLeft < 0
        ? "late"
        : daysLeft === 0
          ? "due"
          : daysLeft === 1
            ? "soon"
            : "later",
    wateredToday,
    doneToday,
  };
}

/** Day offsets (0 = today) on which the plant comes due within `span` days. */
export function dueOffsets(status: WaterStatus, span: number): number[] {
  const offsets: number[] = [];
  let next = status.wateredToday
    ? status.interval
    : Math.max(0, status.daysLeft);
  while (next < span) {
    offsets.push(next);
    next += status.interval;
  }
  return offsets;
}

export type FeedStatus = {
  interval: number;
  last: Date | null;
  daysSince: number | null;
  due: boolean;
  fedToday: boolean;
  slowed: boolean;
};

export function feedStatus(
  plant: Plant,
  events: CareEvent[],
  at: Date,
  hemisphere: Hemisphere,
): FeedStatus {
  const species = speciesOf(plant.speciesId);
  const slowed = feedingSlowed(at, hemisphere);
  const interval = species.feedDays * (slowed ? 2 : 1);
  const feeds = eventsFor(events, plant.id, "feed");
  const last = feeds[0] ? new Date(feeds[0].at) : null;
  const daysSince = last ? dayDiff(at, last) : null;
  return {
    interval,
    last,
    daysSince,
    due: daysSince === null ? false : daysSince >= interval,
    fedToday: daysSince === 0,
    slowed,
  };
}

export type RepotStatus = {
  last: Date;
  months: number;
  every: number;
  due: boolean;
  repotted: boolean;
};

export function repotStatus(
  plant: Plant,
  events: CareEvent[],
  at: Date,
): RepotStatus {
  const species = speciesOf(plant.speciesId);
  const repots = eventsFor(events, plant.id, "repot");
  const last = repots[0] ? new Date(repots[0].at) : new Date(plant.addedAt);
  const months = monthDiff(at, last);
  return {
    last,
    months,
    every: species.repotMonths,
    due: months >= species.repotMonths,
    repotted: repots.length > 0,
  };
}

/** When to repot: spring is the time, so "now" in spring and "in spring" otherwise. */
export function repotWhen(at: Date, hemisphere: Hemisphere): string {
  const season = seasonOf(at, hemisphere);
  return season === "Spring"
    ? "Repot now"
    : season === "Winter"
      ? "Repot in spring"
      : "Repot next spring";
}

export function latestHealth(notes: Note[], plantId: string): Note | null {
  return (
    notes
      .filter((note) => note.plantId === plantId && note.health)
      .toSorted((a, b) => b.at.localeCompare(a.at))[0] ?? null
  );
}

// water history, for the drawing

export type MoisturePoint = { day: number; level: number };
export type DrySpell = { from: number; to: number };

/**
 * The soil's water level over time, in days relative to `at` (negative is the
 * past): 1 right after watering, falling to 0 over that day's interval.
 */
export function moistureHistory(
  plant: Plant,
  events: CareEvent[],
  at: Date,
  hemisphere: Hemisphere,
): {
  points: MoisturePoint[];
  waterings: { day: number; event: CareEvent; lateBy: number }[];
  dry: DrySpell[];
  projection: MoisturePoint[];
} {
  const waterings = eventsFor(events, plant.id, "water").toReversed();
  const dayOf = (iso: string) =>
    (new Date(iso).getTime() - at.getTime()) / 86_400_000;
  const points: MoisturePoint[] = [];
  const dry: DrySpell[] = [];
  const marks: { day: number; event: CareEvent; lateBy: number }[] = [];
  const nowDay = 0;
  for (const [index, event] of waterings.entries()) {
    const day = dayOf(event.at);
    const date = new Date(event.at);
    const interval = waterInterval(plant, date, hemisphere).days;
    const nextEvent = waterings[index + 1];
    const next = nextEvent ? dayOf(nextEvent.at) : nowDay;
    // late in calendar days, the same way the schedule counts it
    const late = nextEvent
      ? dayDiff(new Date(nextEvent.at), date) - interval
      : dayDiff(at, date) - waterInterval(plant, at, hemisphere).days;
    const previous = marks.at(-1);
    const lateBy = previous
      ? Math.max(
          0,
          dayDiff(date, new Date(previous.event.at)) -
            waterInterval(plant, new Date(previous.event.at), hemisphere).days,
        )
      : 0;
    marks.push({ day, event, lateBy });
    points.push({ day, level: 1 });
    const empty = day + interval;
    if (next <= empty) {
      points.push({ day: next, level: 1 - (next - day) / interval });
    } else {
      points.push({ day: empty, level: 0 });
      points.push({ day: next, level: 0 });
    }
    // every run past the due day is hatched, so that the drawing matches the "late" count
    if (late > 0) dry.push({ from: Math.min(empty, next), to: next });
  }
  const last = marks.at(-1);
  const projection: MoisturePoint[] = [];
  if (last) {
    const interval = waterInterval(plant, at, hemisphere).days;
    const level = Math.max(0, 1 - (nowDay - last.day) / interval);
    projection.push({ day: nowDay, level });
    if (level > 0) projection.push({ day: last.day + interval, level: 0 });
  }
  return { points, waterings: marks, dry, projection };
}
