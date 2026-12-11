import type { Book, Format, Note, Session, ShelfState } from "./types";

import { addDays, dateKey } from "../lib/dates";
import { catalogById } from "./catalog";

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const finishedOrder: [string, Format][] = [
  ["small-things-like-these", "paper"],
  ["the-left-hand-of-darkness", "paper"],
  ["educated", "audio"],
  ["piranesi", "ebook"],
  ["the-remains-of-the-day", "paper"],
  ["entangled-life", "ebook"],
  ["the-thursday-murder-club", "audio"],
  ["a-wizard-of-earthsea", "paper"],
  ["station-eleven", "ebook"],
  ["the-guns-of-august", "audio"],
  ["crying-in-h-mart", "audio"],
  ["klara-and-the-sun", "paper"],
  ["in-the-woods", "ebook"],
  ["the-year-of-magical-thinking", "paper"],
  ["project-hail-mary", "audio"],
  ["never-let-me-go", "paper"],
  ["sea-of-tranquility", "ebook"],
  ["the-hidden-life-of-trees", "paper"],
  ["pachinko", "ebook"],
  ["the-big-sleep", "paper"],
  ["empire-of-pain", "audio"],
  ["normal-people", "paper"],
  ["annihilation", "paper"],
  ["slouching-towards-bethlehem", "paper"],
  ["the-secret-history", "ebook"],
  ["spqr", "audio"],
  ["stoner", "paper"],
  ["the-fifth-season", "ebook"],
  ["train-dreams", "paper"],
  ["h-is-for-hawk", "paper"],
  ["exhalation", "ebook"],
  ["magpie-murders", "audio"],
  ["the-talented-mr-ripley", "paper"],
  ["bird-by-bird", "paper"],
  ["a-memory-called-empire", "ebook"],
];

const wantList: [string, Format, number][] = [
  ["middlemarch", "paper", 210],
  ["the-power-broker", "paper", 160],
  ["children-of-time", "ebook", 95],
  ["braiding-sweetgrass", "audio", 61],
  ["tomorrow-and-tomorrow-and-tomorrow", "ebook", 40],
  ["intermezzo", "paper", 22],
  ["the-searcher", "audio", 9],
];

let counter = 0;
const nextId = (prefix: string) => `${prefix}${(++counter).toString(36)}`;

export function makeBook(
  catalogId: string,
  format: Format,
  addedAt: string,
): Book {
  const entry = catalogById.get(catalogId);
  if (!entry) throw new Error(`Unknown catalog id ${catalogId}`);
  return {
    id: `${catalogId}-${format}`,
    catalogId,
    title: entry.title,
    author: entry.author,
    genre: entry.genre,
    format,
    length: format === "audio" ? entry.audioMinutes : entry.pages,
    position: 0,
    status: "want",
    addedAt,
  };
}

/** minutes spent on a session of `amount` pages (or audio minutes at 1.25×) */
export function sessionMinutes(format: Format, amount: number) {
  return format === "audio"
    ? Math.round(amount / 1.25)
    : Math.round(amount / 0.8);
}

export function emptyState(): ShelfState {
  return {
    version: 1,
    goal: 40,
    goalSet: false,
    books: [],
    sessions: [],
    notes: [],
  };
}

export function seedState(today = new Date()): ShelfState {
  counter = 0;
  const random = rng(20261204);
  const books: Book[] = [];
  const sessions: Session[] = [];
  const day = (offset: number) => dateKey(addDays(today, offset));

  // finished books, read one after another from 1 January until three days ago
  const yearStart = new Date(today.getFullYear(), 0, 1);
  let start = yearStart;
  const end = addDays(today, -3);
  if ((end.getTime() - start.getTime()) / 864e5 < 120)
    start = addDays(end, -330);
  const days: Date[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);

  const gap = new Set([day(-15), day(-14)]);
  const streak = new Set(Array.from({ length: 13 }, (_, i) => day(-1 - i)));
  const readingDays = days.filter((d) => {
    const key = dateKey(d);
    if (gap.has(key)) return false;
    if (streak.has(key)) return true;
    return random() > 0.17;
  });
  const weights = readingDays.map((d) => {
    const weekend = d.getDay() === 0 || d.getDay() === 6 ? 1.5 : 1;
    const summer =
      d.getMonth() === 7 && d.getDate() > 8 && d.getDate() < 20 ? 2.2 : 1;
    const winter = d.getMonth() === 1 ? 0.7 : 1;
    return (0.55 + random()) * weekend * summer * winter;
  });
  const totalPages = finishedOrder.reduce(
    (sum, [id]) => sum + catalogById.get(id)!.pages,
    0,
  );
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  let bookIndex = 0;
  let consumed = 0; // pages into the current book
  let current = makeBook(...finishedOrder[0], dateKey(addDays(start, -20)));
  for (
    let i = 0;
    i < readingDays.length && bookIndex < finishedOrder.length;
    i++
  ) {
    let budget = (weights[i] / totalWeight) * totalPages;
    const date = dateKey(readingDays[i]);
    while (budget > 0.5 && bookIndex < finishedOrder.length) {
      const pages = catalogById.get(current.catalogId)!.pages;
      if (consumed === 0) current.startedAt = date;
      const take = Math.min(budget, pages - consumed);
      const scale = current.length / pages;
      const from = Math.round(consumed * scale);
      consumed += take;
      budget -= take;
      const to =
        consumed >= pages - 0.5 ? current.length : Math.round(consumed * scale);
      if (to > from) {
        sessions.push({
          id: nextId("s"),
          bookId: current.id,
          date,
          from,
          to,
          minutes: sessionMinutes(current.format, to - from),
        });
      }
      if (consumed >= pages - 0.5) {
        current.status = "finished";
        current.position = current.length;
        current.finishedAt = date;
        current.lastReadAt = date;
        books.push(current);
        bookIndex++;
        consumed = 0;
        const next = finishedOrder[bookIndex];
        if (next)
          current = makeBook(
            next[0],
            next[1],
            dateKey(addDays(readingDays[i], -30)),
          );
      }
    }
  }

  // books in progress, read alongside
  const inProgress: {
    id: string;
    format: Format;
    nights: number[];
    amounts: number[];
  }[] = [
    {
      id: "the-dispossessed",
      format: "paper",
      nights: [-16, -13, -12, -11, -10, -9, -8, -7, -6, -5, -4, -3, -2, -1],
      amounts: [22, 14, 9, 18, 12, 20, 8, 16, 11, 19, 15, 13, 10, 17],
    },
    {
      id: "say-nothing",
      format: "audio",
      nights: [-24, -23, -22, -21, -18, -17, -16, -11, -10, -9, -4, -3, -2],
      amounts: [34, 28, 31, 26, 30, 25, 33, 27, 29, 24, 32, 26, 27],
    },
    {
      id: "an-immense-world",
      format: "ebook",
      nights: [-35, -33, -30, -28, -27, -23, -20, -19, -7],
      amounts: [26, 18, 22, 19, 25, 17, 21, 24, 16],
    },
  ];
  for (const plan of inProgress) {
    const book = makeBook(plan.id, plan.format, day(plan.nights[0] - 12));
    book.status = "reading";
    book.startedAt = day(plan.nights[0]);
    let position = 0;
    plan.nights.forEach((night, i) => {
      const amount = plan.amounts[i];
      sessions.push({
        id: nextId("s"),
        bookId: book.id,
        date: day(night),
        from: position,
        to: position + amount,
        minutes: sessionMinutes(book.format, amount),
      });
      position += amount;
    });
    book.position = position;
    book.lastReadAt = day(plan.nights.at(-1)!);
    books.push(book);
  }

  for (const [id, format, daysAgo] of wantList) {
    books.push(makeBook(id, format, day(-daysAgo)));
  }

  const note = (
    bookId: string,
    kind: Note["kind"],
    text: string,
    at: number | undefined,
    daysAgo: number,
  ): Note => ({
    id: nextId("n"),
    bookId,
    kind,
    text,
    at,
    createdAt: day(-daysAgo),
  });

  const notes: Note[] = [
    note(
      "the-dispossessed-paper",
      "quote",
      "You cannot buy the revolution. You cannot make the revolution. You can only be the revolution. It is in your spirit, or it is nowhere.",
      201,
      1,
    ),
    note(
      "the-dispossessed-paper",
      "note",
      "The wall in the first sentence is doing so much work. Watch for it at the end.",
      1,
      16,
    ),
    note(
      "the-dispossessed-paper",
      "quote",
      "There was a wall. It did not look important.",
      1,
      16,
    ),
    note(
      "say-nothing-audio",
      "note",
      "Keefe holds back who the narrator of the tapes is for a long time. Compare with Empire of Pain’s structure.",
      214,
      9,
    ),
    note(
      "an-immense-world-ebook",
      "quote",
      "Every animal can only tap into a small fraction of reality’s fullness.",
      12,
      33,
    ),
    note(
      "the-left-hand-of-darkness-paper",
      "quote",
      "Light is the left hand of darkness, and darkness the right hand of light.",
      233,
      328,
    ),
    note(
      "the-year-of-magical-thinking-paper",
      "quote",
      "Life changes fast. Life changes in the instant. You sit down to dinner and life as you know it ends.",
      3,
      190,
    ),
    note(
      "slouching-towards-bethlehem-paper",
      "note",
      "“On Keeping a Notebook” is the one to reread every January.",
      131,
      120,
    ),
    note(
      "a-wizard-of-earthsea-paper",
      "quote",
      "To light a candle is to cast a shadow.",
      44,
      250,
    ),
    note(
      "the-remains-of-the-day-paper",
      "note",
      "Stevens never once says what he feels, and the whole book is about what he feels.",
      258,
      270,
    ),
    note(
      "station-eleven-ebook",
      "quote",
      "Because survival is insufficient.",
      58,
      230,
    ),
    note(
      "stoner-paper",
      "quote",
      "In his extreme youth Stoner had thought of love as an absolute state of being to which, if one were lucky, one might find access.",
      194,
      70,
    ),
  ];

  return { version: 1, goal: 40, goalSet: true, books, sessions, notes };
}
