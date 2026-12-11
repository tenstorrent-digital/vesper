/**
 * Demo data for Sprout, mocked on the client as the brief asked. This module
 * generates a realistic collection relative to a given day. Each plant's care
 * history follows its computed schedule with human slips (a day or two late,
 * now and then early). There are also a few notes, feeds through the growing
 * season and two repots. Replace it with real data by replacing this module.
 */
import { dayFromParts, isoAt, yearOfDay } from "./clock";
import {
  type CareEvent,
  type Condition,
  type Garden,
  type Light,
  type Note,
  type Plant,
  dueAfter,
} from "./model";

type SeedPlant = {
  id: string;
  name: string;
  speciesId: string;
  room: string;
  light: Light;
  potCm: number;
  /** days since it joined the collection */
  addedAgo: number;
  /** days until it's due today (negative: that many days late), which sets its last watering */
  dueIn: number;
  /** the hour this person usually waters it */
  hour: number;
  /** fed only every other month (slow growers) */
  sparseFeeding?: boolean;
  repotAgo?: number;
  notes?: { ago: number; text: string; condition?: Condition }[];
};

const PLANTS: SeedPlant[] = [
  {
    id: "fernando",
    name: "Fernando",
    speciesId: "boston-fern",
    room: "Bathroom",
    light: "medium",
    potCm: 18,
    addedAgo: 260,
    dueIn: -2,
    hour: 8,
    notes: [
      {
        ago: 41,
        text: "Fronds crisping at the back. Moved him next to the shower for the humidity.",
        condition: "struggling",
      },
      {
        ago: 16,
        text: "Fresh fiddleheads coming up from the crown.",
        condition: "okay",
      },
    ],
  },
  {
    id: "orbi",
    name: "Orbi",
    speciesId: "calathea",
    room: "Bedroom",
    light: "medium",
    potCm: 14,
    addedAgo: 150,
    dueIn: -1,
    hour: 19,
    notes: [
      {
        ago: 26,
        text: "Leaf edges browning. Switched to filtered water.",
        condition: "struggling",
      },
      {
        ago: 3,
        text: "Two more brown edges this week. The air is dry since the heating came on; the newest leaf is clean though.",
        condition: "struggling",
      },
    ],
  },
  {
    id: "lily",
    name: "Peace lily",
    speciesId: "peace-lily",
    room: "Office",
    light: "low",
    potCm: 17,
    addedAgo: 520,
    dueIn: 0,
    hour: 9,
    notes: [
      {
        ago: 38,
        text: "Drooped hard on Sunday and perked up within an hour of watering.",
        condition: "okay",
      },
    ],
  },
  {
    id: "pip",
    name: "Pip",
    speciesId: "pilea",
    room: "Kitchen",
    light: "bright",
    potCm: 12,
    addedAgo: 95,
    dueIn: 0,
    hour: 8,
  },
  {
    id: "goldie",
    name: "Goldie",
    speciesId: "pothos",
    room: "Kitchen",
    light: "medium",
    potCm: 12,
    addedAgo: 610,
    dueIn: 1,
    hour: 8,
    repotAgo: 53,
    notes: [
      {
        ago: 53,
        text: "Repotted from 10 cm into 12 cm. Trimmed two leggy vines and put the cuttings in water.",
        condition: "okay",
      },
      {
        ago: 20,
        text: "Cuttings have roots about 2 cm long.",
        condition: "thriving",
      },
    ],
  },
  {
    id: "monty",
    name: "Monty",
    speciesId: "monstera",
    room: "Living room",
    light: "bright",
    potCm: 24,
    addedAgo: 430,
    dueIn: 3,
    hour: 19,
    repotAgo: 75,
    notes: [
      {
        ago: 75,
        text: "Moved up to a 24 cm pot with chunky aroid mix. Roots were circling the old one.",
        condition: "okay",
      },
      {
        ago: 12,
        text: "New leaf unfurled with full fenestrations, the biggest one yet.",
        condition: "thriving",
      },
    ],
  },
  {
    id: "figaro",
    name: "Figaro",
    speciesId: "fiddle-leaf-fig",
    room: "Living room",
    light: "bright",
    potCm: 30,
    addedAgo: 380,
    dueIn: 5,
    hour: 19,
    notes: [
      {
        ago: 59,
        text: "Dropped two lower leaves a week after the heating came on.",
        condition: "struggling",
      },
      {
        ago: 31,
        text: "Moved a metre away from the radiator. No drops since.",
        condition: "okay",
      },
      {
        ago: 7,
        text: "New leaf at the top, about hand-sized.",
        condition: "thriving",
      },
    ],
  },
  {
    id: "pearl",
    name: "String of pearls",
    speciesId: "string-of-pearls",
    room: "Living room",
    light: "bright",
    potCm: 10,
    addedAgo: 200,
    dueIn: 9,
    hour: 19,
    notes: [
      {
        ago: 14,
        text: "A few pearls shrivelled at the top. Too much sun, or too little water?",
        condition: "okay",
      },
    ],
  },
  {
    id: "sansa",
    name: "Sansa",
    speciesId: "snake-plant",
    room: "Bedroom",
    light: "low",
    potCm: 15,
    addedAgo: 760,
    dueIn: 8,
    hour: 19,
    sparseFeeding: true,
    notes: [
      {
        ago: 71,
        text: "New pup coming up beside the main clump.",
        condition: "thriving",
      },
    ],
  },
  {
    id: "zed",
    name: "Zed",
    speciesId: "zz",
    room: "Office",
    light: "low",
    potCm: 18,
    addedAgo: 330,
    dueIn: 6,
    hour: 9,
    sparseFeeding: true,
    notes: [
      { ago: 66, text: "Two new stems this autumn.", condition: "thriving" },
    ],
  },
  {
    id: "spike",
    name: "Spike",
    speciesId: "barrel-cactus",
    room: "Kitchen",
    light: "direct",
    potCm: 10,
    addedAgo: 900,
    dueIn: 4,
    hour: 8,
    sparseFeeding: true,
  },
];

/** Deterministic, so that the demo looks the same on every run. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

/** A person waters mostly on time, sometimes a day or two late and now and then early. */
function slip(next: () => number): number {
  const roll = next();
  if (roll < 0.62) return 0;
  if (roll < 0.8) return 1;
  if (roll < 0.88) return 2;
  return -1;
}

/** Demo plants joined at most this long ago, and their history starts on the day they joined. */
const MAX_AGE_DAYS = 400;

export function seedGarden(today: number): Garden {
  const plants: Plant[] = [];
  const events: CareEvent[] = [];
  const notes: Note[] = [];
  let counter = 0;
  const id = (prefix: string) => `${prefix}-${(counter++).toString(36)}`;

  PLANTS.forEach((seed, index) => {
    const next = random(index * 97 + 13);
    const added = today - Math.min(seed.addedAgo, MAX_AGE_DAYS);
    const plant: Plant = {
      id: seed.id,
      name: seed.name,
      speciesId: seed.speciesId,
      room: seed.room,
      light: seed.light,
      potCm: seed.potCm,
      addedAt: isoAt(added, 12),
    };
    plants.push(plant);

    // the last watering: the latest day whose cycle ends `dueIn` days from today
    let last = today;
    while (last > today - 60 && dueAfter(plant, last) > today + seed.dueIn)
      last--;

    // waterings, walking back from the last one
    const start = added;
    const watered: number[] = [last];
    while (true) {
      const later = watered[watered.length - 1];
      const late = slip(next);
      // the latest earlier day whose cycle runs out `late` days before `later`
      let earlier = later - 1;
      while (earlier > start - 60 && dueAfter(plant, earlier) + late > later)
        earlier--;
      if (earlier < start) break;
      watered.push(earlier);
    }
    for (const day of watered) {
      events.push({
        id: id("w"),
        plantId: plant.id,
        kind: "water",
        at: isoAt(day, seed.hour, Math.floor(next() * 40)),
      });
    }

    // feeds once a month through the growing season (April to September)
    const year = yearOfDay(today);
    const months = seed.sparseFeeding ? [4, 6, 8] : [3, 4, 5, 6, 7, 8];
    const offset = Math.floor(next() * 8);
    for (const feedYear of [year - 1, year]) {
      for (const month of months) {
        const day = dayFromParts(feedYear, month, 18 + offset);
        if (day >= start && day < today) {
          events.push({
            id: id("f"),
            plantId: plant.id,
            kind: "feed",
            at: isoAt(day, seed.hour, 45),
          });
        }
      }
    }

    if (seed.repotAgo !== undefined) {
      events.push({
        id: id("r"),
        plantId: plant.id,
        kind: "repot",
        at: isoAt(today - seed.repotAgo, 11, 20),
      });
    }

    for (const note of seed.notes ?? []) {
      notes.push({
        id: id("n"),
        plantId: plant.id,
        at: isoAt(today - note.ago, seed.hour, 50),
        text: note.text,
        condition: note.condition,
      });
    }
  });

  return { plants, events, notes };
}

/** Example species to start from on an empty collection. */
export const STARTER_SPECIES = [
  "monstera",
  "pothos",
  "snake-plant",
  "peace-lily",
];
