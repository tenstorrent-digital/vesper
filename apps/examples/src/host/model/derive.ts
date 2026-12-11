/**
 * Every number the app shows is computed here, from the parties and the clock.
 * The rules are listed in design/decisions.md, in the design lab's copy of this
 * app. Keep the two in step.
 */

import type { Party, Table } from "./types";

import { JOINS, TABLES, TABLE_BY_ID } from "../data/floor";
import { joinedSeats } from "./geometry";

export const MIN = 60_000;

/** Service hours, as [hour, minute] on the service day. */
export const SERVICE = {
  firstSeating: [17, 0] as const,
  lastSeating: [21, 45] as const,
  close: [22, 30] as const,
};

/** Turn-time target by party size, in minutes. */
export const turnTarget = (size: number) =>
  size <= 2 ? 75 : size <= 4 ? 90 : size <= 6 ? 105 : 120;

export type Stage = "seated" | "ordered" | "dessert";
export const STAGES: Stage[] = ["seated", "ordered", "dessert"];
export const STAGE_LABEL: Record<Stage, string> = {
  seated: "Seated",
  ordered: "Ordered",
  dessert: "Dessert",
};
/** The least time a party at each stage still needs, in minutes. */
export const STAGE_MIN_LEFT: Record<Stage, number> = {
  seated: 45,
  ordered: 25,
  dessert: 12,
};
/** minutes to clear and reset a table after a party leaves */
export const CLEAR_MIN = 5;
/** a table is "free soon" when it should be ready within this many minutes */
export const FREE_SOON_MIN = 20;
/** a reservation turns amber this many minutes after its time */
export const LATE_GRACE_MIN = 10;
/** how long a texted party's table stays held; after that the text has had no reply */
export const HOLD_MIN = 10;
/** a dirty table turns amber after this many minutes */
export const DIRTY_OVERDUE_MIN = 10;
/** reservations due within this many minutes count against a walk-in's quote */
export const QUOTE_LOOKAHEAD_MIN = 45;

export const stageOf = (party: Party): Stage =>
  party.dessertAt != null
    ? "dessert"
    : party.orderedAt != null
      ? "ordered"
      : "seated";

/** Whole minutes between two times, each rounded down to its minute first, so "7:32 to 7:40" is always 8. */
export const minutesSince = (from: number, now: number) =>
  Math.max(0, Math.floor(now / MIN) - Math.floor(from / MIN));

/** Party sizes grouped by the table they need: 2-tops, 4-tops, 6-tops, 7+. */
export type SizeClass = 2 | 4 | 6 | 8;
export const sizeClass = (size: number): SizeClass =>
  size <= 2 ? 2 : size <= 4 ? 4 : size <= 6 ? 6 : 8;
export const SIZE_CLASSES: {
  cls: SizeClass;
  label: string;
  example: number;
}[] = [
  { cls: 2, label: "1–2", example: 2 },
  { cls: 4, label: "3–4", example: 4 },
  { cls: 6, label: "5–6", example: 6 },
  { cls: 8, label: "7+", example: 8 },
];

// tables

export type TableStatus = "free" | "held" | Stage | "clearing";

export interface TableView {
  table: Table;
  status: TableStatus;
  /** the party at the table, the party it's held for, or the party that just left it */
  party?: Party;
  /** other tables pushed together with this one for the same party */
  joined: string[];
  /** minutes since seated, since the party left (clearing) or since the text (held) */
  minutes: number;
  /** turn target for the party at the table */
  target?: number;
  /** when the table should be ready for the next party */
  readyAt: number;
  freeSoon: boolean;
  /** minutes past the turn target (0 when not over) */
  overBy: number;
  dirtyOverdue: boolean;
}

const otherTables = (party: Party, table: Table) =>
  (party.tableIds ?? party.holdTableIds ?? []).filter((id) => id !== table.id);

export function tableViews(
  parties: Party[],
  now: number,
): Map<string, TableView> {
  const seatedAt = new Map<string, Party>();
  const dirtyAt = new Map<string, Party>();
  const heldAt = new Map<string, Party>();
  for (const party of parties) {
    if (party.status === "seated") {
      for (const id of party.tableIds ?? []) seatedAt.set(id, party);
    } else if (party.status === "done" && party.clearedAt == null) {
      for (const id of party.tableIds ?? []) {
        const previous = dirtyAt.get(id);
        if (!previous || (previous.leftAt ?? 0) < (party.leftAt ?? 0))
          dirtyAt.set(id, party);
      }
    } else if (party.status === "waiting" && party.textedAt != null) {
      for (const id of party.holdTableIds ?? []) heldAt.set(id, party);
    }
  }

  const views = new Map<string, TableView>();
  for (const table of TABLES) {
    const seated = seatedAt.get(table.id);
    const dirty = dirtyAt.get(table.id);
    const held = heldAt.get(table.id);
    if (seated && seated.seatedAt != null) {
      const stage = stageOf(seated);
      const target = turnTarget(seated.size);
      const minutes = minutesSince(seated.seatedAt, now);
      const leaveAt = Math.max(
        seated.seatedAt + target * MIN,
        now + STAGE_MIN_LEFT[stage] * MIN,
      );
      const readyAt = leaveAt + CLEAR_MIN * MIN;
      views.set(table.id, {
        table,
        status: stage,
        party: seated,
        joined: otherTables(seated, table),
        minutes,
        target,
        readyAt,
        freeSoon: readyAt - now <= FREE_SOON_MIN * MIN,
        overBy: Math.max(0, minutes - target),
        dirtyOverdue: false,
      });
    } else if (dirty && dirty.leftAt != null) {
      const minutes = minutesSince(dirty.leftAt, now);
      views.set(table.id, {
        table,
        status: "clearing",
        party: dirty,
        joined: otherTables(dirty, table),
        minutes,
        readyAt: Math.max(now, dirty.leftAt + CLEAR_MIN * MIN),
        freeSoon: true,
        overBy: 0,
        dirtyOverdue: minutes >= DIRTY_OVERDUE_MIN,
      });
    } else if (held && held.textedAt != null) {
      views.set(table.id, {
        table,
        status: "held",
        party: held,
        joined: otherTables(held, table),
        minutes: minutesSince(held.textedAt, now),
        readyAt: now,
        freeSoon: false,
        overBy: 0,
        dirtyOverdue: false,
      });
    } else {
      views.set(table.id, {
        table,
        status: "free",
        joined: [],
        minutes: 0,
        readyAt: now,
        freeSoon: false,
        overBy: 0,
        dirtyOverdue: false,
      });
    }
  }
  return views;
}

/** How many tables are in each status. The counts add up to every table. */
export function statusCounts(views: Map<string, TableView>) {
  const counts: Record<TableStatus, number> = {
    free: 0,
    held: 0,
    seated: 0,
    ordered: 0,
    dessert: 0,
    clearing: 0,
  };
  let soon = 0;
  for (const view of views.values()) {
    counts[view.status]++;
    if (view.freeSoon) soon++;
  }
  return { counts, soon };
}

// seating units: single tables and joined pairs

export interface Unit {
  id: string;
  tableIds: string[];
  seats: number;
  join: boolean;
}

const seatsOf = (id: string) => TABLE_BY_ID.get(id)?.seats ?? 0;

export const UNITS: Unit[] = [
  ...TABLES.map((table) => ({
    id: table.id,
    tableIds: [table.id],
    seats: table.seats,
    join: false,
  })),
  ...JOINS.flatMap(([a, b]) => {
    const tableA = TABLE_BY_ID.get(a);
    const tableB = TABLE_BY_ID.get(b);
    if (!tableA || !tableB) return [];
    // pushing tables together loses the chairs on the sides that touch
    return [
      {
        id: `${a}+${b}`,
        tableIds: [a, b],
        seats: joinedSeats(tableA, tableB),
        join: true,
      },
    ];
  }),
];

/** Joined tables only make sense when each table alone is too small. */
const joinNeeded = (unit: Unit, size: number) =>
  !unit.join || unit.tableIds.every((id) => seatsOf(id) < size);

/**
 * One fit rule for the plan, the quotes and the seat panel. A table fits with
 * no more than 2 empty seats, and two tables pushed together fit when each
 * alone is too small, with no more than 4 empty.
 */
export const fits = (unit: Unit, size: number) =>
  unit.seats >= size &&
  (unit.join
    ? joinNeeded(unit, size) && unit.seats - size <= 4
    : unit.seats - size <= 2);

// the queue

/** Everyone waiting for a table: arrived reservations by booking time, then walk-ins by join time. */
export function waitingQueue(parties: Party[]): Party[] {
  return parties
    .filter((party) => party.status === "waiting")
    .toSorted((a, b) => {
      if (a.kind !== b.kind) return a.kind === "reservation" ? -1 : 1;
      const keyA =
        a.kind === "reservation" ? (a.time ?? 0) : (a.arrivedAt ?? 0);
      const keyB =
        b.kind === "reservation" ? (b.time ?? 0) : (b.arrivedAt ?? 0);
      return keyA - keyB;
    });
}

/** The walk-in waitlist, in the order they joined. */
export const waitlist = (parties: Party[]) =>
  parties
    .filter((party) => party.kind === "walkin" && party.status === "waiting")
    .toSorted((a, b) => (a.arrivedAt ?? 0) - (b.arrivedAt ?? 0));

// seating parties

export interface Candidate {
  id: string;
  tableIds: string[];
  seats: number;
  join: boolean;
  readyAt: number;
  /** every table is free now (or held for this party) */
  now: boolean;
  emptySeats: number;
  best: boolean;
}

/** Tables that could take a party: free now, and the ones that free up within half an hour. */
export function seatCandidates(
  party: Party,
  views: Map<string, TableView>,
  now: number,
): { available: Candidate[]; soon: Candidate[]; soonAll: Candidate[] } {
  const usable = (id: string) => {
    const view = views.get(id);
    return (
      view?.status === "free" ||
      (view?.status === "held" && view.party?.id === party.id)
    );
  };
  const blocked = (id: string) => {
    const view = views.get(id);
    return view?.status === "held" && view.party?.id !== party.id;
  };
  const fitting = UNITS.filter(
    (unit) => unit.seats >= party.size && joinNeeded(unit, party.size),
  );
  const toCandidate = (unit: Unit): Candidate => ({
    id: unit.id,
    tableIds: unit.tableIds,
    seats: unit.seats,
    join: unit.join,
    readyAt: Math.max(
      ...unit.tableIds.map((id) => views.get(id)?.readyAt ?? now),
    ),
    now: unit.tableIds.every(usable),
    emptySeats: unit.seats - party.size,
    best: false,
  });
  const available = fitting
    .filter((unit) => unit.tableIds.every(usable))
    .map(toCandidate)
    .toSorted(
      (a, b) =>
        Number(b.tableIds.some((id) => views.get(id)?.status === "held")) -
          Number(a.tableIds.some((id) => views.get(id)?.status === "held")) ||
        a.emptySeats - b.emptySeats ||
        Number(a.join) - Number(b.join) ||
        Number.parseInt(a.id, 10) - Number.parseInt(b.id, 10),
    );
  if (available[0]) available[0].best = true;
  const soonAll = fitting
    .filter(
      (unit) =>
        !unit.tableIds.every(usable) &&
        !unit.tableIds.some(blocked) &&
        unit.seats - party.size <= 4,
    )
    .map(toCandidate)
    .filter((candidate) => candidate.readyAt - now <= 30 * MIN)
    .toSorted((a, b) => a.readyAt - b.readyAt || a.emptySeats - b.emptySeats);
  return { available, soon: soonAll.slice(0, 4), soonAll };
}

// the plan: which table each party is headed for

export interface Quote {
  /** rounded up to 5 minutes; 0 means a table is free for them now */
  minutes: number;
  /** when the table this quote counts on should be ready */
  at: number;
  /** parties ahead of a new party that need a table of the same size */
  ahead: number;
  /** false when no table comes up before the last seating */
  tonight: boolean;
}

export interface PlanEntry {
  party: Party;
  tableIds: string[];
  /** when they should sit down there */
  at: number;
}

export interface TablePlan {
  /** the table each waiting or due party is headed for */
  byParty: Map<string, PlanEntry>;
  /** the next party each table is kept for */
  byTable: Map<string, PlanEntry>;
  /** the wait for a new walk-in of each size, read back from the plan */
  quotes: Map<SizeClass, Quote>;
  /** waiting parties whose table is free right now */
  ready: Map<string, string[]>;
  /** everyone in the plan, in the order they're served */
  order: Party[];
}

/** a booking this close may keep a table that's free now; further out it may not */
export const PROTECT_MIN = 15;

/**
 * Who goes first. Texted parties lead (their tables are held), then arrived
 * reservations by booking time. Reservations due in the next 45 minutes come
 * next, by booking time (placed at their booking times before any walk-in),
 * and walk-ins come last, by join time.
 */
export function rankOf(party: Party, now: number): [number, number] {
  if (party.kind === "walkin") return [2, party.arrivedAt ?? 0];
  if (party.status === "booked")
    return [
      (party.time ?? 0) <= now + QUOTE_LOOKAHEAD_MIN * MIN ? 1 : 3,
      party.time ?? 0,
    ];
  return [0, party.time ?? 0];
}
export const isAhead = (a: Party, b: Party, now: number) => {
  const [ra, ta] = rankOf(a, now);
  const [rb, tb] = rankOf(b, now);
  return ra < rb || (ra === rb && ta < tb);
};

/** The room a note requests, if any ("Asked for the patio"). */
const roomAsked = (party: Party) => {
  const note = party.notes.note?.toLowerCase() ?? "";
  return note.includes("patio") ? "patio" : note.includes("bar") ? "bar" : null;
};

function servingOrder(parties: Party[], now: number, until?: number): Party[] {
  // bookings due in the next 45 minutes, and (for a forecast) every one before `until`
  const due = (time: number) =>
    time <= now + QUOTE_LOOKAHEAD_MIN * MIN || (until != null && time < until);
  return parties
    .filter(
      (party) =>
        party.status === "waiting" ||
        (party.status === "booked" && due(party.time ?? 0)),
    )
    .toSorted((a, b) => {
      const [ra, ta] = rankOf(a, now);
      const [rb, tb] = rankOf(b, now);
      return ra - rb || ta - tb;
    });
}

/** True when score `a` is lower than score `b` at the first key where they differ. */
const better = (a: number[], b: number[]) => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i];
  return false;
};

/** One pass of the plan, optionally with one more walk-in after everyone. */
function runPlan(
  parties: Party[],
  views: Map<string, TableView>,
  now: number,
  extra?: Party,
  previous?: Map<string, Pick<PlanEntry, "tableIds" | "at">>,
  until?: number,
) {
  const byParty = new Map<string, PlanEntry>();
  const byTable = new Map<string, PlanEntry>();
  const busy = new Map<string, number>();
  for (const view of views.values()) busy.set(view.table.id, view.readyAt);
  const keep = (entry: PlanEntry) => {
    byParty.set(entry.party.id, entry);
    for (const id of entry.tableIds)
      if (!byTable.has(id)) byTable.set(id, entry);
  };
  const occupy = (ids: string[], from: number, size: number) => {
    for (const id of ids)
      busy.set(id, from + (turnTarget(size) + CLEAR_MIN) * MIN);
  };
  const readyAt = (unit: Unit) =>
    Math.max(now, ...unit.tableIds.map((id) => busy.get(id) ?? now));

  const order = servingOrder(parties, now, until);
  if (extra) {
    // a new walk-in joins after everyone already in the plan
    order.push(extra);
  }
  // the tables the last plan gave each party, by place in line: taking a table
  // a party further down was headed for counts the wait it would cost them, so
  // that a change moves the fewest parties (a freed table adds room instead of
  // reshuffling everyone after it)
  const claims = new Map<
    string,
    { index: number; from: number; until: number }[]
  >();
  order.forEach((party, index) => {
    const entry = previous?.get(party.id);
    if (!entry) return;
    const until = entry.at + (turnTarget(party.size) + CLEAR_MIN) * MIN;
    for (const id of entry.tableIds)
      claims.set(id, [
        ...(claims.get(id) ?? []),
        { index, from: entry.at, until },
      ]);
  });
  const costToLater = (
    unit: Unit,
    index: number,
    from: number,
    size: number,
  ) => {
    const until = from + (turnTarget(size) + CLEAR_MIN) * MIN;
    let cost = 0;
    for (const id of unit.tableIds)
      for (const claim of claims.get(id) ?? [])
        if (claim.index > index && claim.from < until && claim.until > from)
          cost = Math.max(cost, until - claim.from);
    return cost;
  };
  for (const party of order) {
    if (party.textedAt != null && party.holdTableIds?.length) {
      keep({ party, tableIds: party.holdTableIds, at: now });
      occupy(party.holdTableIds, now, party.size);
    }
  }
  for (const [index, party] of order.entries()) {
    if (byParty.has(party.id)) continue;
    const booked = party.status === "booked" && party.time != null;
    const due = Math.max(now, party.time ?? now);
    const room = roomAsked(party);
    // lower is better, key by key: a reservation not here yet takes the table
    // ready closest to (not after) its booking time, leaving tables free now to
    // walk-ins. Everyone else takes the first one ready. Then the room a note
    // requests, fewer seats, and one table before a pair.
    // a booking more than 15 minutes out doesn't hold a table that's free now:
    // that table goes to a party here, and the booking takes one that frees by its time
    const canHoldFree = !booked || due <= now + PROTECT_MIN * MIN;
    const score = (unit: Unit, at: number, penalty: number) => {
      // a pair with one half free now keeps that half too
      const freeNow = unit.tableIds.some((id) => (busy.get(id) ?? now) <= now);
      const onTime = booked && at <= due && (!freeNow || canHoldFree);
      const inRoom =
        room && TABLE_BY_ID.get(unit.tableIds[0])?.room === room ? 0 : 1;
      // a booking takes, among the tables ready by its time, the best fit (so a
      // table freeing early never pushes anyone later), then the latest ready
      return onTime
        ? [0, penalty, unit.seats, inRoom, -at, unit.join ? 1 : 0]
        : [
            booked ? (freeNow && !canHoldFree ? 2 : 1) : 0,
            at + penalty,
            inRoom,
            unit.seats,
            unit.join ? 1 : 0,
          ];
    };
    const before = previous?.get(party.id);
    const ownId = before?.tableIds.join("+");
    let best: {
      unit: Unit;
      at: number;
      counted: number;
      score: number[];
    } | null = null;
    for (const unit of UNITS) {
      if (!fits(unit, party.size)) continue;
      const at = readyAt(unit);
      const sitAt = Math.max(at, booked ? due : now);
      // someone further down was headed here: it counts the wait it costs them
      const penalty =
        unit.id === ownId ? 0 : costToLater(unit, index, sitAt, party.size);
      const unitScore = score(unit, at, penalty);
      if (!best || better(unitScore, best.score))
        best = {
          unit,
          at,
          counted: Math.max(at + penalty, booked ? due : now),
          score: unitScore,
        };
    }
    // a party keeps the table it was planned for unless another is ready at
    // least 5 minutes sooner
    if (before && best && ownId !== best.unit.id) {
      const unit = UNITS.find((candidate) => candidate.id === ownId);
      if (unit && fits(unit, party.size)) {
        const ready = readyAt(unit);
        const keepAt = Math.max(ready, booked ? due : now);
        if (best.counted + 5 * MIN > keepAt)
          best = { unit, at: ready, counted: keepAt, score: [] };
      }
    }
    if (!best) continue;
    const at = Math.max(best.at, booked ? due : now);
    keep({ party, tableIds: best.unit.tableIds, at });
    occupy(best.unit.tableIds, at, party.size);
  }
  return { byParty, byTable, order };
}

/**
 * One plan for the whole floor, which the quotes, the floor, the rows and the
 * seat panel all read. In serving order, each party takes the table that fits
 * them and comes up first (a reservation is seated at its booking time at the
 * earliest), and that table is busy for their turn. A new walk-in's quote is
 * read back the same way, by adding one to the plan.
 */
export function planTables(
  parties: Party[],
  views: Map<string, TableView>,
  now: number,
  options: {
    quotes?: boolean;
    previous?: Map<string, Pick<PlanEntry, "tableIds" | "at">>;
    /** plan every booking before this time too (a forecast), not just the next 45 minutes' */
    until?: number;
  } = {},
): TablePlan {
  const previous = options.previous;
  const { byParty, byTable, order } = runPlan(
    parties,
    views,
    now,
    undefined,
    previous,
    options.until,
  );
  const lastSeating = serviceTime(now, SERVICE.lastSeating);
  const quotes = new Map<SizeClass, Quote>();
  for (const { cls, example } of options.quotes === false ? [] : SIZE_CLASSES) {
    const extra: Party = {
      id: `quote-${cls}`,
      kind: "walkin",
      name: "New walk-in",
      size: example,
      phone: "",
      notes: {},
      status: "waiting",
      arrivedAt: now,
    };
    const trial = runPlan(parties, views, now, extra, previous);
    const at = trial.byParty.get(extra.id)?.at ?? lastSeating + MIN;
    const before = trial.order.slice(0, trial.order.indexOf(extra));
    quotes.set(cls, {
      minutes: Math.ceil((at - now) / MIN / 5) * 5,
      at,
      ahead: before.filter((party) => sizeClass(party.size) === cls).length,
      tonight: at <= lastSeating,
    });
  }
  const ready = new Map<string, string[]>();
  for (const party of order) {
    if (party.status !== "waiting") continue;
    const entry = byParty.get(party.id);
    if (
      entry &&
      entry.at <= now &&
      entry.tableIds.every((id) => {
        const view = views.get(id);
        return (
          view?.status === "free" ||
          (view?.status === "held" && view.party?.id === party.id)
        );
      })
    )
      ready.set(party.id, entry.tableIds);
  }
  return { byParty, byTable, quotes, ready, order };
}

/** The quote for a new party of any size, from the plan. */
export const planQuote = (plan: TablePlan, size: number) =>
  plan.quotes.get(sizeClass(size)) as Quote;

/** A party as they'd rank once they're at the stand (a booked reservation being seated has arrived). */
const asArrived = (party: Party): Party =>
  party.status === "booked" ? { ...party, status: "waiting" } : party;

/** How a quote reads, the same on the board and in a preview: "Now", "45 min" or "Not tonight". */
export const quoteText = (quote: Quote) =>
  !quote.tonight
    ? "Not tonight"
    : quote.minutes
      ? `${quote.minutes} min`
      : "Now";

export interface SeatEffect {
  /** waits on the quote board that go up by 5 minutes or more (or stop being tonight) */
  quotes: { label: string; before: string; after: string }[];
  /** everyone who waits longer because of this seat: what they lose and whether they're ahead, plus their next table */
  bumped: {
    party: Party;
    ahead: boolean;
    lost: string[];
    nextAt: number | null;
  }[];
}

/** What putting a party at these tables does: to the waits, and to anyone the tables were kept for. */
export function seatEffect(
  party: Party,
  tableIds: string[],
  parties: Party[],
  now: number,
  current: TablePlan,
): SeatEffect {
  const before = current;
  const seated = parties.map((other) =>
    other.id === party.id
      ? {
          ...other,
          status: "seated" as const,
          seatedAt: now,
          tableIds,
          holdTableIds: undefined,
        }
      : other,
  );
  const after = planTables(seated, tableViews(seated, now), now, {
    previous: before.byParty,
  });
  const quotes = SIZE_CLASSES.flatMap(({ cls, label }) => {
    const was = before.quotes.get(cls);
    const will = after.quotes.get(cls);
    if (!was || !will) return [];
    const worse =
      (was.tonight && !will.tonight) ||
      (will.tonight && will.minutes - was.minutes >= 5);
    return worse
      ? [{ label, before: quoteText(was), after: quoteText(will) }]
      : [];
  });
  // everyone who ends up waiting longer because of this seat, down the chain:
  // their table goes later by 5 minutes or more, or they lose a table that's free now
  const me = asArrived(party);
  const bumped = before.order
    .filter((other) => other.id !== party.id)
    .flatMap((other) => {
      const was = before.byParty.get(other.id);
      if (!was) return [];
      const will = after.byParty.get(other.id);
      const later =
        !will ||
        will.at - was.at >= 5 * MIN ||
        (was.at <= now && will.at > now);
      return later
        ? [
            {
              party: other,
              ahead: isAhead(other, me, now),
              lost: was.tableIds,
              nextAt: will?.at ?? null,
            },
          ]
        : [];
    })
    .slice(0, 2);
  return { quotes, bumped };
}

/** The other parties these tables are kept for (if any), whether each is ahead of this party, and the pair they're kept as. */
export function keptFor(
  party: Party,
  tableIds: string[],
  plan: TablePlan,
  now: number,
) {
  const me = asArrived(party);
  const others: {
    party: Party;
    at: number;
    ahead: boolean;
    tableIds: string[];
  }[] = [];
  for (const id of tableIds) {
    const entry = plan.byTable.get(id);
    if (
      entry &&
      entry.party.id !== party.id &&
      !others.some((other) => other.party.id === entry.party.id)
    )
      others.push({
        party: entry.party,
        at: entry.at,
        ahead: isAhead(entry.party, me, now),
        tableIds: entry.tableIds,
      });
  }
  return others;
}

// rows

export interface WaitInfo {
  /** walk-ins: since they joined; reservations: since their booking time (or arrival, if later) */
  waited: number;
  quote: number;
  /** a walk-in past its quote, or a reservation kept waiting 10 minutes or more */
  late: boolean;
  overBy: number;
  /** minutes since the text, when texted */
  textedFor?: number;
  noReply: boolean;
}

export function waitInfo(party: Party, now: number): WaitInfo {
  const reservation = party.kind === "reservation";
  const from = reservation
    ? Math.max(party.arrivedAt ?? now, party.time ?? now)
    : (party.arrivedAt ?? now);
  const waited = minutesSince(from, now);
  const quote = party.quote ?? 0;
  const textedFor =
    party.textedAt != null ? minutesSince(party.textedAt, now) : undefined;
  const overBy = reservation ? 0 : Math.max(0, waited - quote);
  return {
    waited,
    quote,
    late: reservation ? waited >= LATE_GRACE_MIN : overBy > 0,
    overBy,
    textedFor,
    noReply: textedFor != null && textedFor >= HOLD_MIN,
  };
}

/**
 * Planned pairs the floor links. Such a pair isn't pushed together yet, its
 * party is next at each half, and one half is free, dirty or freeing.
 */
export function linkedPairs(
  plan: TablePlan,
  views: Map<string, TableView>,
): string[][] {
  const opening = (id: string) => {
    const half = views.get(id);
    return (
      half?.status === "free" ||
      half?.status === "clearing" ||
      Boolean(half?.freeSoon)
    );
  };
  const pairs = new Map<string, string[]>();
  for (const entry of plan.byParty.values()) {
    const [a, b] = entry.tableIds;
    if (
      !b ||
      entry.party.status === "seated" ||
      views.get(a)?.joined.includes(b)
    )
      continue;
    if (
      !entry.tableIds.every(
        (id) => plan.byTable.get(id)?.party.id === entry.party.id,
      )
    )
      continue;
    if (entry.tableIds.some(opening))
      pairs.set(entry.tableIds.join("+"), entry.tableIds);
  }
  return [...pairs.values()];
}

/**
 * A party in the plan with no table before the last seating: none comes up,
 * or the one that does is after it.
 */
export function noTableTonight(party: Party, plan: TablePlan, now: number) {
  if (
    plan.ready.has(party.id) ||
    !plan.order.some((other) => other.id === party.id)
  )
    return false;
  const entry = plan.byParty.get(party.id);
  return !entry || entry.at > serviceTime(now, SERVICE.lastSeating);
}

/** How many minutes after their quote ends the plan gives a walk-in a table (0 when it's within the quote). */
export function pastQuote(party: Party, plan: TablePlan) {
  const entry = plan.byParty.get(party.id);
  if (party.kind !== "walkin" || !entry || party.arrivedAt == null) return 0;
  const quoteEnd = party.arrivedAt + (party.quote ?? 0) * MIN;
  return Math.max(0, Math.ceil((entry.at - quoteEnd) / MIN));
}

/**
 * When the plan gives a party a table noticeably later than they were told. For
 * a walk-in that's 5 minutes or more past their quote. For a reservation it's
 * 15 minutes or more after its booking (or its arrival, when that was later).
 */
export function slipOf(
  party: Party,
  plan: TablePlan,
  views: Map<string, TableView>,
  now: number,
) {
  const entry = plan.byParty.get(party.id);
  // nothing to report when their table is free now, or when there's none before the last seating
  if (!entry || entry.at <= now || noTableTonight(party, plan, now))
    return undefined;
  // a booking more than 15 minutes out isn't planned onto a table that's free now
  // (see rankOf), so while one that fits sits free and kept for no one, its
  // planned time is a placeholder and doesn't mean a delay
  if (
    party.status === "booked" &&
    (party.time ?? 0) > now + PROTECT_MIN * MIN &&
    freeTableFits(party, plan, views)
  )
    return undefined;
  if (party.kind === "walkin") {
    const past = pastQuote(party, plan);
    return past >= 5
      ? {
          tableIds: entry.tableIds,
          at: entry.at,
          minutes: past,
          phrase: "past the quote",
        }
      : undefined;
  }
  const booked = party.time ?? entry.at;
  const arrivedLate = party.arrivedAt != null && party.arrivedAt > booked;
  const from = arrivedLate ? (party.arrivedAt ?? booked) : booked;
  const minutes = Math.ceil((entry.at - from) / MIN);
  return minutes >= 15
    ? {
        tableIds: entry.tableIds,
        at: entry.at,
        minutes,
        phrase: arrivedLate ? "after they arrived" : "after the booking",
      }
    : undefined;
}
export type Slip = NonNullable<ReturnType<typeof slipOf>>;

/** A table (or pair) that fits the party, free now and kept for no one in the plan. */
export function freeTableFits(
  party: Party,
  plan: TablePlan,
  views: Map<string, TableView>,
) {
  return UNITS.some(
    (unit) =>
      fits(unit, party.size) &&
      unit.tableIds.every(
        (id) => views.get(id)?.status === "free" && !plan.byTable.has(id),
      ),
  );
}

/** The words for a party with no table, before the last seating and after it. */
export const noTableWords = (now: number) =>
  now > serviceTime(now, SERVICE.lastSeating)
    ? "No table tonight"
    : "No table before the 9:45 last seating";

/** A planned time after the last seating, which the floor shows in amber. */
export const afterLastSeating = (at: number, now: number) =>
  at > serviceTime(now, SERVICE.lastSeating);

/** Minutes a booked reservation is past its time (0 when not late). */
export const lateBy = (party: Party, now: number) =>
  party.status === "booked" && party.time != null && now > party.time
    ? minutesSince(party.time, now)
    : 0;

// the night

export function serviceTime(
  day: number,
  [hour, minute]: readonly [number, number],
) {
  const date = new Date(day);
  date.setHours(hour, minute, 0, 0);
  return date.getTime();
}

export interface Slot {
  start: number;
  end: number;
  /** guests seated in this slot (past and current slots) */
  seated: number;
  /** guests booked to arrive in this slot who aren't seated yet */
  booked: number;
  past: boolean;
  current: boolean;
}

export interface TurnRow {
  label: string;
  target: number;
  average: number | null;
  count: number;
}

export interface NightStats {
  coversSoFar: number;
  partiesSoFar: number;
  /** guests in reservations that haven't arrived */
  coversToCome: number;
  reservationsToCome: number;
  /** reservations that have arrived and are waiting for a table */
  reservationsHere: number;
  seatedGuests: number;
  seatedTables: number;
  /** seats in the room as it's set up now (pushing tables together loses chairs) */
  seatsNow: number;
  waitlistCount: number;
  longestWait: number;
  /** everyone waiting for a table now: arrived reservations and walk-ins */
  waitingNow: number;
  turns: TurnRow[];
  slots: Slot[];
  rush: {
    start: number;
    end: number;
    parties: number;
    covers: number;
    /** within the next hour, when the shortfall below means something */
    near: boolean;
    /** parties that need a table before the rush ends: waiting now plus booked */
    needing: number;
    /** tables free now or ready before the rush ends, each counted once */
    tablesReady: number;
    /** parties waiting now or booked before the rush ends that the plan still has waiting at its end */
    stranded: Party[];
    short: number;
  } | null;
}

const sum = (values: number[]) =>
  values.reduce((total, value) => total + value, 0);

export function nightStats(
  parties: Party[],
  views: Map<string, TableView>,
  now: number,
  plan: TablePlan,
): NightStats {
  const seatedTonight = parties.filter(
    (party) => party.seatedAt != null && party.seatedAt <= now,
  );
  const toCome = parties.filter(
    (party) => party.kind === "reservation" && party.status === "booked",
  );
  const seatedNow = parties.filter((party) => party.status === "seated");
  const waiting = waitlist(parties);

  const done = parties.filter(
    (party) =>
      party.status === "done" && party.leftAt != null && party.seatedAt != null,
  );
  const turns: TurnRow[] = SIZE_CLASSES.map(({ cls, label, example }) => {
    const rows = done.filter((party) => sizeClass(party.size) === cls);
    const minutes = rows.map(
      (party) => ((party.leftAt ?? 0) - (party.seatedAt ?? 0)) / MIN,
    );
    return {
      label,
      target: turnTarget(example),
      average: rows.length ? Math.round(sum(minutes) / rows.length) : null,
      count: rows.length,
    };
  });

  const first = serviceTime(now, SERVICE.firstSeating);
  const last = serviceTime(now, SERVICE.lastSeating);
  const slots: Slot[] = [];
  for (let start = first; start <= last; start += 15 * MIN) {
    const end = start + 15 * MIN;
    slots.push({
      start,
      end,
      seated: sum(
        seatedTonight
          .filter(
            (party) =>
              (party.seatedAt ?? 0) >= start && (party.seatedAt ?? 0) < end,
          )
          .map((party) => party.size),
      ),
      booked: sum(
        toCome
          .filter(
            (party) => (party.time ?? 0) >= start && (party.time ?? 0) < end,
          )
          .map((party) => party.size),
      ),
      past: end <= now,
      current: start <= now && now < end,
    });
  }

  let rush: NightStats["rush"] = null;
  const upcoming = slots.filter((slot) => slot.end > now);
  for (let i = 0; i < upcoming.length; i++) {
    const window = upcoming.slice(i, i + 2);
    const start = window[0].start;
    const end = window[window.length - 1].end;
    const arriving = toCome.filter(
      (party) => (party.time ?? 0) >= start && (party.time ?? 0) < end,
    );
    const covers = sum(arriving.map((party) => party.size));
    if (covers > 0 && (!rush || covers > rush.covers)) {
      // a shortfall is only counted for a rush in the next hour: further out,
      // tables turn more than once and the count would mean nothing
      const near = start - now <= 60 * MIN;
      const needing =
        waitingQueue(parties).length +
        toCome.filter((party) => (party.time ?? 0) < end).length;
      // each table counts once: free now, or ready before the rush ends
      const tablesReady = [...views.values()].filter(
        (view) => view.readyAt <= end,
      ).length;
      rush = {
        start,
        end,
        parties: arriving.length,
        covers,
        near,
        needing,
        tablesReady,
        stranded: [],
        short: 0,
      };
    }
  }
  if (rush?.near) {
    // who's still waiting when the rush ends comes from the plan run out to then
    // (from the plan on screen, so it agrees with the rows) and not from a count
    // of tables
    const end = rush.end;
    const forecast = planTables(parties, views, now, {
      previous: plan.byParty,
      until: end,
      quotes: false,
    });
    rush.stranded = forecast.order.filter((party) => {
      const entry = forecast.byParty.get(party.id);
      return (
        (party.status === "waiting" || (party.time ?? 0) < end) &&
        (!entry || entry.at > end)
      );
    });
    rush.short = rush.stranded.length;
  }

  return {
    coversSoFar: sum(seatedTonight.map((party) => party.size)),
    partiesSoFar: seatedTonight.length,
    coversToCome: sum(toCome.map((party) => party.size)),
    reservationsToCome: toCome.length,
    reservationsHere: parties.filter(
      (party) => party.kind === "reservation" && party.status === "waiting",
    ).length,
    seatedGuests: sum(seatedNow.map((party) => party.size)),
    seatedTables: new Set(seatedNow.flatMap((party) => party.tableIds ?? []))
      .size,
    seatsNow: (() => {
      let seats = TABLES.reduce((total, table) => total + table.seats, 0);
      const counted = new Set<string>();
      for (const view of views.values()) {
        const other = view.joined[0];
        if (!other || counted.has(view.table.id)) continue;
        const otherTable = TABLE_BY_ID.get(other);
        if (!otherTable) continue;
        counted.add(view.table.id).add(other);
        seats -=
          view.table.seats +
          otherTable.seats -
          joinedSeats(view.table, otherTable);
      }
      return seats;
    })(),
    waitlistCount: waiting.length,
    longestWait: Math.max(
      0,
      ...waiting.map((party) => minutesSince(party.arrivedAt ?? now, now)),
    ),
    waitingNow: waitingQueue(parties).length,
    turns,
    slots,
    rush,
  };
}
