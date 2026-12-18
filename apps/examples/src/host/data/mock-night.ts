/**
 * Tonight's mock service, with the reservation book and the walk-ins. A
 * minute-by-minute run of the floor from the first seating up to `now` keeps
 * the tables, the waitlist and the night's numbers in agreement at any time of
 * the evening.
 *
 * Mock data for the demo. Replace with the restaurant's reservation and
 * waitlist feeds. Names and numbers are invented; phone numbers use the
 * 555-01xx range, which is reserved for fiction.
 */

import type { NightState, Notes, Party } from "../model/types";

import {
  MIN,
  SERVICE,
  planQuote,
  planTables,
  serviceTime,
  tableViews,
  turnTarget,
} from "../model/derive";

/** Reservations booked for each 15-minute slot tonight. */
const BOOKED: [string, number][] = [
  ["17:00", 2],
  ["17:15", 1],
  ["17:30", 3],
  ["17:45", 2],
  ["18:00", 3],
  ["18:15", 3],
  ["18:30", 4],
  ["18:45", 3],
  ["19:00", 4],
  ["19:15", 3],
  ["19:30", 4],
  ["19:45", 3],
  ["20:00", 5],
  ["20:15", 4],
  ["20:30", 3],
  ["20:45", 2],
  ["21:00", 2],
  ["21:15", 1],
  ["21:30", 1],
];

/** Expected walk-ins per 15 minutes, by the hour they arrive. */
const WALK_IN_RATE: [number, number][] = [
  [17, 0.6],
  [18, 1.4],
  [19, 2.6],
  [20, 1.6],
  [21, 0.6],
];

const FIRST = [
  "Ada",
  "Maja",
  "Tomás",
  "Priya",
  "Wen",
  "Kwame",
  "Leila",
  "Jonas",
  "Sofia",
  "Mateo",
  "Hana",
  "Ravi",
  "Ingrid",
  "Diego",
  "Amara",
  "Felix",
  "Yuki",
  "Omar",
  "Chloe",
  "Nikolai",
  "Aisha",
  "Lucas",
  "Mei",
  "Samuel",
  "Zara",
  "Elena",
  "Kofi",
  "Isabel",
  "Theo",
  "Noor",
  "Mateus",
  "Freya",
  "Arjun",
  "Camille",
  "Bruno",
  "Sakura",
  "Idris",
  "Lena",
  "Rafael",
  "Nadia",
  "Oscar",
  "Inès",
  "Malik",
  "Greta",
  "Hugo",
  "Anya",
  "Dev",
  "Rosa",
  "Ezra",
  "Lila",
  "Tariq",
  "Astrid",
  "Joaquín",
  "Chiara",
  "Emeka",
  "Signe",
  "Rohan",
  "Beatriz",
  "Kenji",
  "Marta",
  "Yusuf",
  "Ilse",
  "Dmitri",
  "Paloma",
  "Kwabena",
  "Saoirse",
  "Anders",
  "Lucía",
  "Hamid",
  "Esther",
  "Viktor",
  "Nkechi",
  "Pablo",
  "Mirela",
  "Soren",
  "Fatima",
  "Callum",
  "Ines",
  "Kaito",
  "Odette",
  "Bilal",
  "Henrik",
  "Daria",
  "Teodor",
  "Ama",
  "Cyrus",
  "Linnea",
  "Matteo",
  "Zainab",
  "Florian",
];
const LAST = [
  "Okafor",
  "Lindqvist",
  "García",
  "Nair",
  "Zhang",
  "Mensah",
  "Haddad",
  "Becker",
  "Rossi",
  "Herrera",
  "Sato",
  "Iyer",
  "Johansson",
  "Ortega",
  "Diallo",
  "Wagner",
  "Tanaka",
  "Farouk",
  "Martin",
  "Volkov",
  "Rahman",
  "Silva",
  "Chen",
  "Abebe",
  "Khan",
  "Petrova",
  "Asante",
  "Navarro",
  "Dubois",
  "Hassan",
  "Costa",
  "Nilsson",
  "Mehta",
  "Laurent",
  "Moretti",
  "Kimura",
  "Bello",
  "Fischer",
  "Ramos",
  "Aziz",
  "Eriksson",
  "Moreau",
  "Osei",
  "Kowalski",
  "Brennan",
  "Novak",
  "Pillai",
  "Ruiz",
  "Adeyemi",
  "Lund",
  "Quintero",
  "Halvorsen",
  "Mbatha",
  "Castellanos",
  "Yilmaz",
  "O'Connell",
  "Ferreira",
  "Nakamura",
  "Achterberg",
  "Sokolova",
  "Delacroix",
  "Bhatt",
  "Okonkwo",
  "Varga",
  "Sandoval",
  "Kristiansen",
  "Mwangi",
  "Leclerc",
  "Ibarra",
  "Takahashi",
  "Fitzgerald",
  "Banerjee",
  "Dimitrov",
  "Cardoso",
  "Hoffmann",
  "Amadi",
  "Lambert",
  "Szabo",
  "Rinaldi",
  "Park",
  "Gallagher",
  "Chaudhry",
  "Andersen",
  "Marchetti",
  "Owusu",
  "Petersen",
  "Salazar",
  "Vasquez",
  "Engström",
  "Duarte",
];
const LONG_NAME = "Alexandra Papadopoulou-Whitfield";

const ALLERGIES = [
  "Peanut allergy",
  "Shellfish allergy",
  "Tree nut allergy",
  "Celiac, no gluten",
  "Dairy allergy",
  "Sesame allergy",
];
const OTHER_NOTES = [
  "Window table if possible",
  "Uses a wheelchair, needs step-free access",
  "Prefers a booth",
  "Quiet table, please",
  "Bringing their own cake",
  "Asked for the patio",
];

/** A small seeded random generator (mulberry32), so that every load builds the same night. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** minutes before the host notices a table has been cleared */
const HOST_NOTICE_MIN = 4;

interface Plan {
  arriveAt: number;
  noShow: boolean;
  orderDelay: number;
  dessertFrac: number | null;
  turnFrac: number;
  clearDelay: number;
  returnDelay: number;
  patience: number;
}

interface Planned {
  orderedAt: number;
  dessertAt: number | null;
  leaveAt: number;
}

// every time the night records is a whole minute, as a host would read it
const minute = (time: number) => Math.floor(time / MIN) * MIN;

export function mockNight(now: number, seed = 2944): NightState {
  const random = seeded(seed);
  const between = (low: number, high: number) => low + random() * (high - low);
  const weighted = (weights: [number, number][]) => {
    const total = weights.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = random() * total;
    for (const [value, weight] of weights) {
      roll -= weight;
      if (roll <= 0) return value;
    }
    return weights[weights.length - 1][0];
  };
  const poisson = (lambda: number) => {
    const limit = Math.exp(-lambda);
    let count = 0;
    let product = random();
    while (product > limit) {
      count++;
      product *= random();
    }
    return count;
  };

  const first = FIRST.toSorted(() => random() - 0.5);
  const last = LAST.toSorted(() => random() - 0.5);
  // every party gets a first name and a surname no one else has tonight
  let nameIndex = 0;
  const nextName = () => {
    const i = nameIndex++;
    return `${first[i % first.length]} ${last[(i * 37) % last.length]}`;
  };
  const phones = new Set<string>();
  const nextPhone = () => {
    let phone = "";
    do {
      phone = `(415) 555-01${String(Math.floor(random() * 100)).padStart(2, "0")}`;
    } while (phones.has(phone) && phones.size < 100);
    phones.add(phone);
    return phone;
  };
  const notesFor = (size: number): Notes => {
    const notes: Notes = {};
    if (random() < 0.14)
      notes.allergy = ALLERGIES[Math.floor(random() * ALLERGIES.length)];
    const occasion = random();
    if (occasion < 0.07) notes.occasion = "Birthday";
    else if (occasion < 0.1) notes.occasion = "Anniversary";
    if (size >= 3 && random() < 0.12) notes.highChairs = random() < 0.2 ? 2 : 1;
    if (random() < 0.1)
      notes.note = OTHER_NOTES[Math.floor(random() * OTHER_NOTES.length)];
    return notes;
  };
  const planFor = (arriveAt: number, noShow = false): Plan => {
    const camper = random() < 0.1;
    return {
      arriveAt,
      noShow,
      orderDelay: between(6, 14),
      dessertFrac: random() < 0.65 ? between(0.66, 0.8) : null,
      turnFrac: camper ? between(1.15, 1.4) : between(0.82, 1.12),
      clearDelay: random() < 0.12 ? between(9, 16) : between(2, 7),
      returnDelay: between(2, 8),
      patience: between(12, 30),
    };
  };

  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  const at = (hhmm: string) => {
    const [hour, minute] = hhmm.split(":").map(Number);
    return serviceTime(day.getTime(), [hour, minute]);
  };

  const parties: Party[] = [];
  const plans = new Map<string, Plan>();
  const planned = new Map<string, Planned>();

  // the reservation book
  let reservationCount = 0;
  for (const [hhmm, count] of BOOKED) {
    for (let i = 0; i < count; i++) {
      const size = weighted([
        [1, 2],
        [2, 42],
        [3, 12],
        [4, 25],
        [5, 6],
        [6, 7],
        [7, 1],
        [8, 2],
        [10, 1],
      ]);
      const time = at(hhmm);
      const roll = random();
      const offset =
        roll < 0.7
          ? between(-12, 2)
          : roll < 0.88
            ? between(2, 9)
            : between(10, 24);
      const id = `r${String(++reservationCount).padStart(2, "0")}`;
      parties.push({
        id,
        kind: "reservation",
        name: hhmm === "20:00" && i === 2 ? LONG_NAME : nextName(),
        size,
        phone: nextPhone(),
        notes: notesFor(size),
        status: "booked",
        time,
      });
      plans.set(id, planFor(time + offset * MIN, random() < 0.05));
    }
  }

  // walk-ins, who only exist once they arrive
  const walkIns: { id: string; size: number; arriveAt: number }[] = [];
  const firstSeating = serviceTime(day.getTime(), SERVICE.firstSeating);
  const lastSeating = serviceTime(day.getTime(), SERVICE.lastSeating);
  for (let slot = firstSeating; slot < lastSeating; slot += 15 * MIN) {
    const hour = new Date(slot).getHours();
    const rate = WALK_IN_RATE.find(([h]) => h === hour)?.[1] ?? 0.3;
    const count = poisson(rate);
    for (let i = 0; i < count; i++) {
      walkIns.push({
        id: `w${String(walkIns.length + 1).padStart(2, "0")}`,
        size: weighted([
          [1, 6],
          [2, 54],
          [3, 14],
          [4, 18],
          [5, 4],
          [6, 4],
        ]),
        arriveAt: slot + random() * 15 * MIN,
      });
    }
  }
  walkIns.sort((a, b) => a.arriveAt - b.arriveAt);
  for (const walkIn of walkIns) plans.set(walkIn.id, planFor(walkIn.arriveAt));

  const seat = (party: Party, tableIds: string[], time: number) => {
    const plan = plans.get(party.id);
    if (!plan) return;
    const target = turnTarget(party.size) * MIN;
    party.status = "seated";
    party.seatedAt = time;
    party.tableIds = tableIds;
    party.holdTableIds = undefined;
    planned.set(party.id, {
      orderedAt: time + plan.orderDelay * MIN,
      dessertAt:
        plan.dessertFrac == null ? null : time + target * plan.dessertFrac,
      leaveAt: time + target * plan.turnFrac,
    });
  };

  // run the floor, one minute at a time
  let nextWalkIn = 0;
  for (let t = firstSeating; t <= minute(now); t += MIN) {
    for (const party of parties) {
      const plan = plans.get(party.id);
      if (!plan) continue;
      const course = planned.get(party.id);
      if (party.status === "seated" && course) {
        if (party.orderedAt == null && course.orderedAt <= t)
          party.orderedAt = minute(course.orderedAt);
        if (
          party.dessertAt == null &&
          course.dessertAt != null &&
          course.dessertAt <= t
        )
          party.dessertAt = minute(course.dessertAt);
        if (course.leaveAt <= t) {
          party.status = "done";
          party.leftAt = minute(course.leaveAt);
        }
      }
      if (
        party.status === "done" &&
        party.clearedAt == null &&
        party.leftAt != null
      ) {
        const clearedAt = minute(party.leftAt + plan.clearDelay * MIN);
        if (clearedAt <= t) party.clearedAt = clearedAt;
      }
      if (party.status === "booked" && party.time != null) {
        if (plan.noShow) {
          if (t >= party.time + 20 * MIN) {
            party.status = "noshow";
            party.removedAt = party.time + 20 * MIN;
          }
        } else if (plan.arriveAt <= t) {
          party.status = "waiting";
          party.arrivedAt = minute(plan.arriveAt);
        }
      }
      if (
        party.kind === "walkin" &&
        party.status === "waiting" &&
        party.textedAt == null &&
        party.arrivedAt != null &&
        t - party.arrivedAt > ((party.quote ?? 0) + plan.patience) * MIN
      ) {
        party.status = "left";
        party.removedAt = t;
      }
    }

    while (nextWalkIn < walkIns.length && walkIns[nextWalkIn].arriveAt <= t) {
      const walkIn = walkIns[nextWalkIn++];
      const views = tableViews(parties, t);
      const quote = planQuote(
        planTables(parties, views, t),
        walkIn.size,
      ).minutes;
      parties.push({
        id: walkIn.id,
        kind: "walkin",
        name:
          walkIn.id === "w03"
            ? LONG_NAME.replace("Alexandra", "Constantine")
            : nextName(),
        size: walkIn.size,
        phone: nextPhone(),
        notes: notesFor(walkIn.size),
        status: "waiting",
        arrivedAt: minute(walkIn.arriveAt),
        quote: Math.max(5, quote),
      });
    }

    // the host handles two seatings or texts a minute at most, in queue order
    // and only at tables that were cleared at least a few minutes ago (they
    // have to notice)
    const views = tableViews(parties, t);
    for (const party of parties) {
      if (
        party.clearedAt == null ||
        t - party.clearedAt >= HOST_NOTICE_MIN * MIN
      )
        continue;
      for (const id of party.tableIds ?? []) {
        const view = views.get(id);
        if (view?.status === "free")
          views.set(id, { ...view, status: "clearing" });
      }
    }
    // the host follows the app's own plan
    const plan = planTables(parties, views, t, { quotes: false });
    let actions = 0;
    for (const party of plan.order) {
      if (actions >= 2) break;
      if (party.status !== "waiting") continue;
      const timing = plans.get(party.id);
      if (!timing) continue;
      if (party.textedAt != null) {
        if (
          t >= party.textedAt + timing.returnDelay * MIN &&
          party.holdTableIds
        ) {
          seat(party, party.holdTableIds, t);
          actions++;
        }
        continue;
      }
      const tables = plan.ready.get(party.id);
      if (!tables) continue;
      if (party.kind === "reservation") seat(party, tables, t);
      else {
        party.textedAt = t;
        party.holdTableIds = tables;
      }
      actions++;
    }
  }

  const dayKey = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
  return { version: 1, day: dayKey, parties };
}
