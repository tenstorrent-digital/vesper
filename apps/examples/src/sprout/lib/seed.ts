import {
  feedingSlowed,
  waterInterval,
  type CareEvent,
  type Hemisphere,
  type Health,
  type Note,
  type Plant,
} from "./care";
import { addDays, startOfDay } from "./clock";
import { speciesOf, type Light } from "./species";

/**
 * Mock data, generated relative to "now" so that the states that matter always
 * show. Some plants are due today and two are running late, with one already
 * watered this morning. A feed is due, and a pot is overdue for repotting.
 */
type Seed = {
  id: string;
  name: string;
  species: string;
  room: string;
  light: Light;
  pot: number;
  /** days of water left today: 0 is due, negative is late, "today" was just watered */
  left: number | "today";
  /** days until the next feed is due: 0 is due today */
  feedLeft: number;
  repotDaysAgo?: number;
  addedDaysAgo: number;
  notes?: { daysAgo: number; health: Health | null; text: string }[];
};

const SEEDS: Seed[] = [
  {
    id: "monty",
    name: "Monty",
    species: "monstera",
    room: "Living room",
    light: "bright",
    pot: 24,
    left: 0,
    feedLeft: 12,
    addedDaysAgo: 610,
    notes: [
      {
        daysAgo: 6,
        health: "thriving",
        text: "New leaf unfurling, the first one with real splits.",
      },
      {
        daysAgo: 24,
        health: null,
        text: "Moved it about a metre closer to the window for the winter.",
      },
    ],
  },
  {
    id: "fig",
    name: "Fig",
    species: "fiddle",
    room: "Living room",
    light: "bright",
    pot: 30,
    left: -2,
    feedLeft: 9,
    addedDaysAgo: 1100,
    repotDaysAgo: 790,
    notes: [
      {
        daysAgo: 3,
        health: "struggling",
        text: "Dropped two lower leaves. Probably the draught from the balcony door, so I moved it away.",
      },
      {
        daysAgo: 19,
        health: "okay",
        text: "A few brown spots on one leaf. Watching it.",
      },
    ],
  },
  {
    id: "lily",
    name: "Peace lily",
    species: "lily",
    room: "Living room",
    light: "medium",
    pot: 17,
    left: 1,
    feedLeft: 20,
    addedDaysAgo: 420,
  },
  {
    id: "ruby",
    name: "Ruby",
    species: "rubber",
    room: "Living room",
    light: "medium",
    pot: 21,
    left: 4,
    feedLeft: 5,
    addedDaysAgo: 300,
  },
  {
    id: "abuela",
    name: "Abuela’s pothos cutting",
    species: "pothos",
    room: "Kitchen",
    light: "medium",
    pot: 14,
    left: "today",
    feedLeft: 14,
    addedDaysAgo: 140,
    repotDaysAgo: 40,
    notes: [
      {
        daysAgo: 40,
        health: "thriving",
        text: "The cutting from Abuela’s plant has rooted. Potted it up in fresh mix.",
      },
    ],
  },
  {
    id: "basil",
    name: "Basil",
    species: "basil",
    room: "Kitchen",
    light: "direct",
    pot: 12,
    left: 1,
    feedLeft: 3,
    addedDaysAgo: 60,
  },
  {
    id: "spike",
    name: "Spike",
    species: "cactus",
    room: "Kitchen",
    light: "direct",
    pot: 9,
    left: 9,
    feedLeft: 40,
    addedDaysAgo: 900,
  },
  {
    id: "pearl",
    name: "Pearl",
    species: "pearls",
    room: "Kitchen",
    light: "bright",
    pot: 12,
    left: 3,
    feedLeft: 18,
    addedDaysAgo: 210,
  },
  {
    id: "fern",
    name: "Boston fern",
    species: "fern",
    room: "Bathroom",
    light: "medium",
    pot: 15,
    left: -1,
    feedLeft: 7,
    addedDaysAgo: 380,
    notes: [
      {
        daysAgo: 12,
        health: "okay",
        text: "Shedding a little since the heating came on.",
      },
    ],
  },
  {
    id: "orchid",
    name: "Orchid",
    species: "orchid",
    room: "Bathroom",
    light: "bright",
    pot: 12,
    left: 2,
    feedLeft: 0,
    addedDaysAgo: 500,
    notes: [
      {
        daysAgo: 30,
        health: "thriving",
        text: "Two new flower spikes.",
      },
    ],
  },
  {
    id: "snake",
    name: "Snake plant",
    species: "snake",
    room: "Bedroom",
    light: "low",
    pot: 17,
    left: 11,
    feedLeft: 30,
    addedDaysAgo: 1400,
  },
  {
    id: "calathea",
    name: "Calathea",
    species: "calathea",
    room: "Bedroom",
    light: "medium",
    pot: 15,
    left: 0,
    feedLeft: 11,
    addedDaysAgo: 250,
    notes: [
      {
        daysAgo: 9,
        health: "okay",
        text: "Leaf edges going crispy. Started misting it in the mornings.",
      },
    ],
  },
  {
    id: "aloe",
    name: "Aloe",
    species: "aloe",
    room: "Bedroom",
    light: "bright",
    pot: 14,
    left: 6,
    feedLeft: 25,
    addedDaysAgo: 720,
  },
  {
    id: "pilea",
    name: "Pilea",
    species: "pilea",
    room: "Office",
    light: "bright",
    pot: 12,
    left: 1,
    feedLeft: 6,
    addedDaysAgo: 560,
    repotDaysAgo: 120,
    notes: [
      {
        daysAgo: 15,
        health: "thriving",
        text: "Three pups coming up at the base.",
      },
    ],
  },
  {
    id: "zed",
    name: "Zed",
    species: "zz",
    room: "Office",
    light: "low",
    pot: 19,
    left: 8,
    feedLeft: 35,
    addedDaysAgo: 800,
  },
  {
    id: "spider",
    name: "Spider plant",
    species: "spider",
    room: "Office",
    light: "medium",
    pot: 15,
    left: 2,
    feedLeft: 16,
    addedDaysAgo: 330,
  },
];

/** A small deterministic random generator, so that the history looks the same on every load. */
function random(seed: number) {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function at(day: Date, minutes: number): string {
  const copy = new Date(day);
  copy.setHours(0, minutes, 0, 0);
  return copy.toISOString();
}

export function seedData(
  now: Date,
  hemisphere: Hemisphere,
): { plants: Plant[]; events: CareEvent[]; notes: Note[] } {
  const today = startOfDay(now);
  const plants: Plant[] = [];
  const events: CareEvent[] = [];
  const notes: Note[] = [];
  for (const [index, seed] of SEEDS.entries()) {
    const next = random(index + 7);
    const plant: Plant = {
      id: seed.id,
      name: seed.name,
      speciesId: seed.species,
      room: seed.room,
      light: seed.light,
      potCm: seed.pot,
      addedAt: addDays(today, -seed.addedDaysAgo).toISOString(),
    };
    plants.push(plant);
    const morning = () => 7 * 60 + Math.floor(next() * 120);
    const interval = (date: Date) =>
      waterInterval(plant, date, hemisphere).days;

    // the most recent watering, placed so today's state comes out as planned
    let last: Date;
    if (seed.left === "today") {
      const minutes = Math.min(
        7 * 60 + 42,
        now.getHours() * 60 + now.getMinutes() - 20,
      );
      events.push({
        id: `${seed.id}-w0`,
        plantId: seed.id,
        kind: "water",
        at: at(today, Math.max(0, minutes)),
      });
      last = addDays(today, -interval(today));
    } else {
      last = addDays(today, -(interval(today) - seed.left));
    }

    // walk back through about twelve weeks of waterings, mostly on time
    const start = addDays(today, -Math.min(84, seed.addedDaysAgo));
    let day = last;
    let count = 1;
    while (day >= start) {
      events.push({
        id: `${seed.id}-w${count}`,
        plantId: seed.id,
        kind: "water",
        at: at(day, morning()),
      });
      const roll = next();
      const drift = roll < 0.12 ? -1 : roll < 0.72 ? 0 : roll < 0.9 ? 1 : 2;
      const gap = interval(day) + drift;
      day = addDays(day, -Math.max(1, gap));
      count++;
    }

    // feeding: the last two feeds, placed against this season's feeding interval
    const feedEvery =
      speciesOf(seed.species).feedDays *
      (feedingSlowed(now, hemisphere) ? 2 : 1);
    const fed = addDays(
      today,
      -(feedEvery - Math.min(seed.feedLeft, feedEvery - 1)),
    );
    events.push({
      id: `${seed.id}-f1`,
      plantId: seed.id,
      kind: "feed",
      at: at(fed, morning()),
    });
    events.push({
      id: `${seed.id}-f2`,
      plantId: seed.id,
      kind: "feed",
      at: at(addDays(fed, -feedEvery), morning()),
    });
    if (seed.repotDaysAgo !== undefined) {
      events.push({
        id: `${seed.id}-r1`,
        plantId: seed.id,
        kind: "repot",
        at: at(addDays(today, -seed.repotDaysAgo), 10 * 60),
      });
    }
    for (const [noteIndex, note] of (seed.notes ?? []).entries()) {
      notes.push({
        id: `${seed.id}-n${noteIndex}`,
        plantId: seed.id,
        at: at(addDays(today, -note.daysAgo), 19 * 60 + noteIndex * 7),
        text: note.text,
        health: note.health,
      });
    }
  }
  return { plants, events, notes };
}
