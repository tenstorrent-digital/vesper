import type { Book, Genre, Session, ShelfState } from "../data/types";

import { addDays, dateKey, daysBetween, parseKey, todayKey } from "./dates";

export function nightsRead(sessions: Session[]) {
  const nights = new Map<string, number>();
  for (const s of sessions)
    nights.set(s.date, (nights.get(s.date) ?? 0) + s.minutes);
  return nights;
}

/** consecutive nights read, ending tonight (if logged) or last night */
export function streak(sessions: Session[]) {
  const nights = nightsRead(sessions);
  const today = new Date();
  const tonight = nights.has(dateKey(today));
  let count = 0;
  let d = tonight ? today : addDays(today, -1);
  while (nights.has(dateKey(d))) {
    count++;
    d = addDays(d, -1);
  }
  return { count, tonight };
}

export function longestStreak(sessions: Session[], year: number) {
  const keys = [...nightsRead(sessions).keys()]
    .filter((k) => k.startsWith(String(year)))
    .toSorted();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const k of keys) {
    run = prev && daysBetween(prev, k) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}

export function finishedIn(books: Book[], year: number) {
  return books
    .filter(
      (b) => b.status === "finished" && b.finishedAt?.startsWith(String(year)),
    )
    .toSorted((a, b) => (a.finishedAt! < b.finishedAt! ? -1 : 1));
}

export function goalPace(goal: number, finished: number, now = new Date()) {
  const start = new Date(now.getFullYear(), 0, 1);
  const end = new Date(now.getFullYear() + 1, 0, 1);
  const total = (end.getTime() - start.getTime()) / 864e5;
  const elapsed = (now.getTime() - start.getTime()) / 864e5;
  const expected = (goal * elapsed) / total;
  const daysLeft = Math.ceil(total - elapsed);
  return {
    expected,
    diff: Math.round(finished - expected),
    behind: Math.max(0, -Math.round(finished - expected)),
    left: Math.max(0, goal - finished),
    daysLeft,
    yearShare: elapsed / total,
  };
}

/** nothing logged yet this year: don't talk about pace */
export function freshYear(state: ShelfState, year = new Date().getFullYear()) {
  return (
    !state.sessions.some((s) => s.date.startsWith(String(year))) &&
    finishedIn(state.books, year).length === 0
  );
}

/** nights to cover an amount at a rate: the one rounding rule for every estimate */
export const nightsFor = (amount: number, perNight: number) =>
  perNight > 0 && amount > 0 ? Math.max(1, Math.round(amount / perNight)) : 0;

/**
 * A book's own rate is everything logged for it divided by the nights you
 * read it, so that the reader can check it against the page ("204 pages in 14 nights").
 * `share` is how often you pick it up (nights read ÷ days since you started),
 * which turns reading nights into calendar days for an honest finish date.
 */
export function bookPace(book: Book, sessions: Session[]) {
  const own = sessions.filter((s) => s.bookId === book.id);
  if (!own.length) return null;
  const nights = new Set(own.map((s) => s.date)).size;
  const amount = own.reduce((sum, s) => sum + (s.to - s.from), 0);
  const perNight = amount / Math.max(1, nights);
  const remaining = Math.max(0, book.length - book.position);
  const first = own.reduce(
    (min, s) => (s.date < min ? s.date : min),
    own[0].date,
  );
  const span = Math.max(1, daysBetween(first, todayKey()));
  const share = Math.min(1, nights / span);
  const nightsLeft = nightsFor(remaining, perNight) || null;
  return {
    perNight,
    nightsLeft,
    share,
    /** calendar days until the last page, at this rate and this rhythm */
    daysLeft: nightsLeft
      ? Math.max(1, Math.round(nightsLeft / Math.max(0.05, share)))
      : null,
    remaining,
  };
}

/** how often you pick a book up, in words; nothing when it's most nights */
export function rhythmLabel(share: number) {
  if (share >= 0.95) return null;
  if (share >= 0.55) return "most nights";
  if (share >= 0.38) return "about every other night";
  if (share >= 0.22) return "about twice a week";
  return "about once a week";
}

/** "Dec 17" within three weeks, then "early January", "mid January", "late January" */
export function finishDate(daysLeft: number, short = false) {
  const d = addDays(new Date(), daysLeft);
  if (daysLeft <= 21)
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
    }).format(d);
  const part = d.getDate() <= 10 ? "early" : d.getDate() <= 20 ? "mid" : "late";
  return `${part} ${new Intl.DateTimeFormat(undefined, { month: short ? "short" : "long" }).format(d)}`;
}

/** "around Dec 17" for a day, "in late January" for a part of a month */
export const finishPhrase = (daysLeft: number) =>
  `${daysLeft <= 21 ? "around" : "in"} ${finishDate(daysLeft)}`;

/**
 * The month in progress, forecast from the books you're actually reading: each
 * book's pages a day (its rate × how often you pick it up) until its last page,
 * then your usual per-book rate for whatever you start next.
 */
export function monthForecast(state: ShelfState) {
  const now = new Date();
  const daysInMonth = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0,
  ).getDate();
  const daysLeft = Math.max(0, daysInMonth - now.getDate());
  const usual = usualBookPace(state).pages;
  let pages = 0;
  for (const b of state.books) {
    if (b.status !== "reading" || b.format === "audio") continue;
    const p = bookPace(b, state.sessions);
    if (!p) continue;
    const perDay = p.perNight * p.share;
    const until = Math.min(daysLeft, p.daysLeft ?? daysLeft);
    pages += perDay * until;
    // a finished book's nights go to the next one, at your usual rate
    if (until < daysLeft) pages += usual * p.share * (daysLeft - until);
  }
  return { remaining: Math.round(pages), daysLeft };
}

/** "14.6" pages or "29 m": the rate as the reader can check it */
export function rateLabel(perNight: number, audio: boolean) {
  if (audio) return `${Math.round(perNight)}\u00a0m`;
  const r = Math.round(perNight * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

/** the middle value of a list, or `fallback` when the list is empty */
function median(xs: number[], fallback: number) {
  if (!xs.length) return fallback;
  const sorted = xs.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * How fast one book of yours usually goes, as the median nightly rate of the
 * books you finished this year (pages for print and minutes for audio). Used
 * for books you haven't started.
 */
export function usualBookPace(state: ShelfState) {
  const year = String(new Date().getFullYear());
  const rates = { print: [] as number[], audio: [] as number[] };
  for (const b of state.books) {
    if (b.status !== "finished" || !b.finishedAt?.startsWith(year)) continue;
    const p = bookPace({ ...b, position: b.length }, state.sessions);
    if (p) (b.format === "audio" ? rates.audio : rates.print).push(p.perNight);
  }
  return {
    pages: Math.round(median(rates.print, 25)),
    minutes: Math.round(median(rates.audio, 30)),
  };
}

export function perMonth(state: ShelfState, year: number) {
  const months = Array.from({ length: 12 }, () => ({
    pages: 0,
    minutes: 0,
    books: 0,
  }));
  const formatOf = new Map(state.books.map((b) => [b.id, b.format]));
  for (const s of state.sessions) {
    if (!s.date.startsWith(String(year))) continue;
    const m = parseKey(s.date).getMonth();
    if (formatOf.get(s.bookId) === "audio") months[m].minutes += s.to - s.from;
    else months[m].pages += s.to - s.from;
  }
  for (const b of finishedIn(state.books, year))
    months[parseKey(b.finishedAt!).getMonth()].books++;
  return months;
}

export function topAuthors(books: Book[], limit = 5) {
  const map = new Map<
    string,
    { author: string; count: number; titles: string[]; genre: Genre }
  >();
  for (const b of books) {
    const entry = map.get(b.author) ?? {
      author: b.author,
      count: 0,
      titles: [],
      genre: b.genre,
    };
    entry.count++;
    entry.titles.push(b.title);
    map.set(b.author, entry);
  }
  return [...map.values()]
    .toSorted((a, b) => b.count - a.count || a.author.localeCompare(b.author))
    .slice(0, limit);
}

export function genreCounts(books: Book[]) {
  const map = new Map<Genre, number>();
  for (const b of books) map.set(b.genre, (map.get(b.genre) ?? 0) + 1);
  return [...map.entries()].toSorted((a, b) => b[1] - a[1]);
}

export function isToday(key: string) {
  return key === todayKey();
}

/**
 * "Your pace", the one model behind every estimate that isn't about one book:
 * your usual night over the last 30 nights, pages for print and minutes for
 * audio.
 */
export function readerPace(state: ShelfState) {
  const cutoff = dateKey(addDays(new Date(), -30));
  const formatOf = new Map(state.books.map((b) => [b.id, b.format]));
  const acc = {
    pages: 0,
    pageNights: new Set<string>(),
    minutes: 0,
    audioNights: new Set<string>(),
  };
  for (const s of state.sessions) {
    if (s.date < cutoff) continue;
    if (formatOf.get(s.bookId) === "audio") {
      acc.minutes += s.to - s.from;
      acc.audioNights.add(s.date);
    } else {
      acc.pages += s.to - s.from;
      acc.pageNights.add(s.date);
    }
  }
  const nights = new Set([...acc.pageNights, ...acc.audioNights]).size;
  return {
    /** pages per night you read print, over the last 30 nights */
    pages: Math.round(
      acc.pageNights.size ? acc.pages / acc.pageNights.size : 25,
    ),
    /** minutes per night you listened, over the last 30 nights */
    minutes: Math.round(
      acc.audioNights.size ? acc.minutes / acc.audioNights.size : 30,
    ),
    /** share of the last 30 nights with any print reading */
    printShare: acc.pageNights.size / 30,
    nights,
  };
}

/** books you'll have finished by Dec 31 if the books you're reading keep their rhythm */
export function yearForecast(state: ShelfState) {
  const now = new Date();
  const year = now.getFullYear();
  const toYearEnd = daysBetween(dateKey(now), `${year}-12-31`);
  let count = finishedIn(state.books, year).length;
  for (const b of state.books) {
    if (b.status !== "reading") continue;
    const p = bookPace(b, state.sessions);
    if (p?.daysLeft && p.daysLeft <= toYearEnd) count++;
  }
  return count;
}
