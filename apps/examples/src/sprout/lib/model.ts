/**
 * Sprout's model. Every number the app shows (intervals, due dates, late days,
 * water left, counts) is derived here from the stored plants, care logs and
 * notes, so a figure can't disagree with itself across screens.
 */
import {
  dayFromParts,
  dayOf,
  formatDay,
  monthOfDay,
  today as todayDay,
  yearOfDay,
} from "./clock";

// types

export type GrowthForm =
  | "split"
  | "upright"
  | "trailing"
  | "fern"
  | "tree"
  | "broadleaf"
  | "round"
  | "coin"
  | "succulent"
  | "cactus"
  | "palm";

export type Light = "low" | "medium" | "bright" | "direct";

export type CareKind = "water" | "feed" | "repot";

export type Condition = "thriving" | "okay" | "struggling";

export type Species = {
  id: string;
  /** common name, e.g. "Monstera" */
  name: string;
  /** botanical name */
  latin: string;
  form: GrowthForm;
  /** days between waterings in summer, in a 15 cm pot */
  summerDays: number;
};

export type Plant = {
  id: string;
  name: string;
  speciesId: string;
  room: string;
  light: Light;
  /** pot diameter in cm */
  potCm: number;
  /** ISO timestamp */
  addedAt: string;
};

export type CareEvent = {
  id: string;
  plantId: string;
  kind: CareKind;
  /** ISO timestamp */
  at: string;
};

export type Note = {
  id: string;
  plantId: string;
  /** ISO timestamp */
  at: string;
  text: string;
  condition?: Condition;
};

export type Garden = {
  plants: Plant[];
  events: CareEvent[];
  notes: Note[];
};

// species

export const SPECIES: readonly Species[] = [
  {
    id: "monstera",
    name: "Monstera",
    latin: "Monstera deliciosa",
    form: "split",
    summerDays: 8,
  },
  {
    id: "pothos",
    name: "Golden pothos",
    latin: "Epipremnum aureum",
    form: "trailing",
    summerDays: 7,
  },
  {
    id: "philodendron",
    name: "Heartleaf philodendron",
    latin: "Philodendron hederaceum",
    form: "trailing",
    summerDays: 7,
  },
  {
    id: "string-of-pearls",
    name: "String of pearls",
    latin: "Curio rowleyanus",
    form: "trailing",
    summerDays: 12,
  },
  {
    id: "hoya",
    name: "Wax plant",
    latin: "Hoya carnosa",
    form: "trailing",
    summerDays: 10,
  },
  {
    id: "snake-plant",
    name: "Snake plant",
    latin: "Dracaena trifasciata",
    form: "upright",
    summerDays: 14,
  },
  {
    id: "zz",
    name: "ZZ plant",
    latin: "Zamioculcas zamiifolia",
    form: "upright",
    summerDays: 14,
  },
  {
    id: "fiddle-leaf-fig",
    name: "Fiddle-leaf fig",
    latin: "Ficus lyrata",
    form: "tree",
    summerDays: 7,
  },
  {
    id: "rubber-plant",
    name: "Rubber plant",
    latin: "Ficus elastica",
    form: "tree",
    summerDays: 8,
  },
  {
    id: "boston-fern",
    name: "Boston fern",
    latin: "Nephrolepis exaltata",
    form: "fern",
    summerDays: 4,
  },
  {
    id: "maidenhair-fern",
    name: "Maidenhair fern",
    latin: "Adiantum raddianum",
    form: "fern",
    summerDays: 3,
  },
  {
    id: "spider-plant",
    name: "Spider plant",
    latin: "Chlorophytum comosum",
    form: "fern",
    summerDays: 7,
  },
  {
    id: "peace-lily",
    name: "Peace lily",
    latin: "Spathiphyllum wallisii",
    form: "broadleaf",
    summerDays: 5,
  },
  {
    id: "calathea",
    name: "Calathea orbifolia",
    latin: "Goeppertia orbifolia",
    form: "round",
    summerDays: 5,
  },
  {
    id: "prayer-plant",
    name: "Prayer plant",
    latin: "Maranta leuconeura",
    form: "round",
    summerDays: 6,
  },
  {
    id: "alocasia",
    name: "Elephant ear",
    latin: "Alocasia × amazonica",
    form: "broadleaf",
    summerDays: 6,
  },
  {
    id: "orchid",
    name: "Moth orchid",
    latin: "Phalaenopsis",
    form: "broadleaf",
    summerDays: 7,
  },
  {
    id: "pilea",
    name: "Chinese money plant",
    latin: "Pilea peperomioides",
    form: "coin",
    summerDays: 7,
  },
  {
    id: "peperomia",
    name: "Baby rubber plant",
    latin: "Peperomia obtusifolia",
    form: "coin",
    summerDays: 9,
  },
  {
    id: "aloe",
    name: "Aloe vera",
    latin: "Aloe barbadensis",
    form: "succulent",
    summerDays: 14,
  },
  {
    id: "jade",
    name: "Jade plant",
    latin: "Crassula ovata",
    form: "succulent",
    summerDays: 14,
  },
  {
    id: "barrel-cactus",
    name: "Golden barrel cactus",
    latin: "Echinocactus grusonii",
    form: "cactus",
    summerDays: 18,
  },
  {
    id: "parlor-palm",
    name: "Parlor palm",
    latin: "Chamaedorea elegans",
    form: "palm",
    summerDays: 7,
  },
];

const speciesById = new Map(SPECIES.map((species) => [species.id, species]));

export function speciesOf(plant: Pick<Plant, "speciesId">): Species {
  return speciesById.get(plant.speciesId) ?? SPECIES[0];
}

export const LIGHT_LABEL: Record<Light, string> = {
  low: "Low light",
  medium: "Medium light",
  bright: "Bright indirect",
  direct: "Direct sun",
};

export const LIGHTS: readonly Light[] = ["low", "medium", "bright", "direct"];

export const CONDITION_LABEL: Record<Condition, string> = {
  thriving: "Thriving",
  okay: "Okay",
  struggling: "Struggling",
};

export const CARE_PAST: Record<CareKind, string> = {
  water: "Watered",
  feed: "Fed",
  repot: "Repotted",
};

// seasons

export type Season = "winter" | "spring" | "summer" | "autumn";

/** How much slower soil dries than in summer. */
export const SEASON_FACTOR: Record<Season, number> = {
  summer: 1,
  spring: 1.2,
  autumn: 1.2,
  winter: 1.5,
};

export const SEASON_LABEL: Record<Season, string> = {
  winter: "Winter",
  spring: "Spring",
  summer: "Summer",
  autumn: "Autumn",
};

/** Meteorological seasons, northern hemisphere. */
export function seasonOf(day: number): Season {
  const month = monthOfDay(day);
  if (month === 11 || month <= 1) return "winter";
  if (month <= 4) return "spring";
  if (month <= 7) return "summer";
  return "autumn";
}

/** The first day of the season after the one `day` is in. */
export function nextSeasonStart(day: number): { day: number; season: Season } {
  const year = yearOfDay(day);
  const month = monthOfDay(day);
  const starts: { month: number; season: Season }[] = [
    { month: 2, season: "spring" },
    { month: 5, season: "summer" },
    { month: 8, season: "autumn" },
    { month: 11, season: "winter" },
  ];
  const next = starts.find((start) => start.month > month);
  if (next)
    return { day: dayFromParts(year, next.month, 1), season: next.season };
  return { day: dayFromParts(year + 1, 2, 1), season: "spring" };
}

/** The first day of the season `day` is in. */
export function seasonStart(day: number): number {
  const year = yearOfDay(day);
  const month = monthOfDay(day);
  const startMonth = [11, 11, 2, 2, 2, 5, 5, 5, 8, 8, 8, 11][month];
  // January and February belong to the winter that started last December
  const startYear = month <= 1 ? year - 1 : year;
  return dayFromParts(startYear, startMonth, 1);
}

// schedule

const REFERENCE_POT_CM = 15;

/** Bigger pots have more soil and dry slower. A 15 cm pot is 1. */
export function potFactor(potCm: number): number {
  return Math.sqrt(potCm / REFERENCE_POT_CM);
}

/** Whole days between waterings for a plant in a season. */
export function intervalFor(
  plant: Pick<Plant, "speciesId" | "potCm">,
  season: Season,
): number {
  const species = speciesOf(plant);
  return Math.max(
    1,
    Math.round(
      species.summerDays * potFactor(plant.potCm) * SEASON_FACTOR[season],
    ),
  );
}

/** Each factor of a plant's current interval, for showing the arithmetic. */
export function scheduleBreakdown(
  plant: Pick<Plant, "speciesId" | "potCm">,
  day: number = todayDay(),
) {
  const species = speciesOf(plant);
  const season = seasonOf(day);
  return {
    species,
    summerDays: species.summerDays,
    potCm: plant.potCm,
    potFactor: potFactor(plant.potCm),
    season,
    seasonFactor: SEASON_FACTOR[season],
    interval: intervalFor(plant, season),
    summerInterval: intervalFor(plant, "summer"),
    winterInterval: intervalFor(plant, "winter"),
    next: nextSeasonStart(day),
  };
}

/** Share of a full watering that dries out on `day`. */
function dryRate(plant: Pick<Plant, "speciesId" | "potCm">, day: number) {
  return 1 / intervalFor(plant, seasonOf(day));
}

/** Days of the plant's watering events, oldest first. */
export function waterDays(
  events: readonly CareEvent[],
  plantId: string,
): number[] {
  return events
    .filter((event) => event.plantId === plantId && event.kind === "water")
    .map((event) => dayOf(new Date(event.at)))
    .toSorted((a, b) => a - b);
}

/** The first day after watering on `wateredOn` that the plant has no water left. */
export function dueAfter(
  plant: Pick<Plant, "speciesId" | "potCm">,
  wateredOn: number,
): number {
  let left = 1;
  let day = wateredOn;
  // a year is far beyond any interval; it only guards the loop
  while (left > 1e-9 && day < wateredOn + 366) {
    left -= dryRate(plant, day);
    day += 1;
  }
  return day;
}

/** Water left (0 to 1) at the start of `day`, after watering on `wateredOn`. */
export function waterLeftOn(
  plant: Pick<Plant, "speciesId" | "potCm">,
  wateredOn: number,
  day: number,
): number {
  let left = 1;
  for (let d = wateredOn; d < day; d++) left -= dryRate(plant, d);
  return Math.max(0, left);
}

export type WaterState = {
  /** the day of the last watering, if any */
  lastWatered: number | null;
  /** the first day with no water left */
  due: number;
  /** water left at the start of today, 0 to 1 */
  left: number;
  /** days past due, 0 when not late */
  late: number;
  /** days until due, 0 when due today or late */
  until: number;
  /** the current interval in days */
  interval: number;
};

/** Where a plant is in its watering cycle on `day`, counting waterings up to `upTo`. */
export function waterState(
  plant: Plant,
  events: readonly CareEvent[],
  day: number = todayDay(),
  upTo: number = day,
): WaterState {
  const watered = waterDays(events, plant.id).filter((d) => d <= upTo);
  const lastWatered = watered.length ? watered[watered.length - 1] : null;
  const interval = intervalFor(plant, seasonOf(day));
  if (lastWatered === null) {
    return { lastWatered, due: day, left: 0, late: 0, until: 0, interval };
  }
  const due = dueAfter(plant, lastWatered);
  return {
    lastWatered,
    due,
    left: waterLeftOn(plant, lastWatered, day),
    late: Math.max(0, day - due),
    until: Math.max(0, due - day),
    interval,
  };
}

// today

export type TodayRow = {
  plant: Plant;
  /** state as of this morning, before anything logged today */
  morning: WaterState;
  /** the watering logged today, if any */
  wateredToday: CareEvent | null;
  /** state now, after today's logs */
  current: WaterState;
};

/**
 * The plants that were due today or earlier as of this morning, late first
 * (most late days first), then by name. A logged watering leaves its row in
 * place, so the next row never shifts under a thumb.
 */
export function todayRows(
  garden: Garden,
  day: number = todayDay(),
): TodayRow[] {
  return garden.plants
    .map((plant) => {
      const morning = waterState(plant, garden.events, day, day - 1);
      const wateredToday =
        garden.events
          .filter(
            (event) =>
              event.plantId === plant.id &&
              event.kind === "water" &&
              dayOf(new Date(event.at)) === day,
          )
          .toSorted((a, b) => b.at.localeCompare(a.at))[0] ?? null;
      return {
        plant,
        morning,
        wateredToday,
        current: waterState(plant, garden.events, day),
      };
    })
    .filter(
      (row) =>
        row.morning.due <= day &&
        // a plant added today with today's watering wasn't due this morning
        !(row.morning.lastWatered === null && row.wateredToday),
    )
    .toSorted(
      (a, b) =>
        b.morning.late - a.morning.late ||
        a.plant.name.localeCompare(b.plant.name),
    );
}

export type UpcomingDay = {
  day: number;
  plants: { plant: Plant; state: WaterState }[];
};

/**
 * The next `span` days after today, each with the plants due that day, from
 * the current logs. Only plants still waiting on Today's list are left out,
 * and a plant watered today shows on its new day.
 */
export function upcoming(
  garden: Garden,
  span = 7,
  day: number = todayDay(),
): UpcomingDay[] {
  const waiting = new Set(
    todayRows(garden, day)
      .filter((row) => !row.wateredToday)
      .map((row) => row.plant.id),
  );
  const states = garden.plants
    .filter((plant) => !waiting.has(plant.id))
    .map((plant) => ({ plant, state: waterState(plant, garden.events, day) }));
  return Array.from({ length: span }, (_, i) => {
    const d = day + i + 1;
    return {
      day: d,
      plants: states
        .filter((entry) => entry.state.due === d)
        .toSorted((a, b) => a.plant.name.localeCompare(b.plant.name)),
    };
  });
}

// phrasing (one phrase per kind of number)

/** When a plant needs water next: "2 days late", "Due today", "Tomorrow", "In 3 days", "Fri 25 Dec". */
export function dueLabel(state: WaterState, day: number = todayDay()): string {
  if (state.late > 0)
    return `${state.late}\u00a0${state.late === 1 ? "day" : "days"} late`;
  const until = state.due - day;
  if (until <= 0) return "Due today";
  if (until === 1) return "Tomorrow";
  if (until < 7) return `In ${until}\u00a0days`;
  return formatDay(state.due);
}

/** The same, always relative, for a hero that shows the date beside it: "In 15 days". */
export function dueRelative(
  state: WaterState,
  day: number = todayDay(),
): string {
  const until = state.due - day;
  return until >= 7 ? `In ${until}\u00a0days` : dueLabel(state, day);
}

/** Where a plant stands, as the end of a sentence: "is now 9 days late", "is now due Fri 25 Dec". */
export function standing(state: WaterState, day: number = todayDay()): string {
  if (state.late > 0)
    return `is now ${state.late}\u00a0${state.late === 1 ? "day" : "days"} late`;
  const until = state.due - day;
  if (until <= 0) return "is now due today";
  if (until === 1) return "is now due tomorrow";
  return `is now due ${formatDay(state.due)}`;
}

// per-plant summaries

export function eventsOf(garden: Garden, plantId: string): CareEvent[] {
  return garden.events
    .filter((event) => event.plantId === plantId)
    .toSorted((a, b) => b.at.localeCompare(a.at));
}

export function notesOf(garden: Garden, plantId: string): Note[] {
  return garden.notes
    .filter((note) => note.plantId === plantId)
    .toSorted((a, b) => b.at.localeCompare(a.at));
}

/** The latest condition set on a note, and when. */
export function conditionOf(
  garden: Garden,
  plantId: string,
): { condition: Condition; since: number } | null {
  const notes = notesOf(garden, plantId).filter((note) => note.condition);
  if (!notes.length) return null;
  const latest = notes[0];
  return { condition: latest.condition!, since: dayOf(new Date(latest.at)) };
}

/** The day of the most recent event of a kind. */
export function lastOf(
  garden: Garden,
  plantId: string,
  kind: CareKind,
): number | null {
  const event = eventsOf(garden, plantId).find((e) => e.kind === kind);
  return event ? dayOf(new Date(event.at)) : null;
}

/** How late each watering was against the cycle before it (negative is early). */
export function wateringLateness(plant: Plant, events: readonly CareEvent[]) {
  const watered = [...new Set(waterDays(events, plant.id))];
  return watered.slice(1).map((day, i) => ({
    day,
    late: day - dueAfter(plant, watered[i]),
  }));
}

/** Rooms in use, in the order they were first used. */
export function roomsOf(garden: Garden): string[] {
  return [...new Set(garden.plants.map((plant) => plant.room))];
}
