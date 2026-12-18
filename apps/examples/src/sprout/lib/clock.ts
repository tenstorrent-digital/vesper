/**
 * One clock for the whole app. `?now=2026-07-14T08:30` pins it, so every
 * phase (late plants, summer feeding, winter rest) can be reached by URL.
 * A pinned clock still moves forward from the pinned time while the page is
 * open, so events logged in a session keep their order.
 */
const DAY_MS = 86_400_000;

const loadedAt = Date.now();
const pinned = (() => {
  if (typeof location === "undefined") return null;
  const value = new URLSearchParams(location.search).get("now");
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.getTime();
})();

export const clockIsPinned = pinned !== null;

export function now(): Date {
  return pinned === null
    ? new Date()
    : new Date(pinned + (Date.now() - loadedAt));
}

export function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** Whole calendar days from `from` to `to` (local time, DST-safe). */
export function dayDiff(to: Date, from: Date): number {
  return Math.round(
    (startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS,
  );
}

export function sameDay(a: Date, b: Date): boolean {
  return dayDiff(a, b) === 0;
}

export function dayOfYear(date: Date): number {
  return dayDiff(date, new Date(date.getFullYear(), 0, 1));
}

/** Months between two dates, as a person would count them. */
export function monthDiff(to: Date, from: Date): number {
  let months =
    (to.getFullYear() - from.getFullYear()) * 12 +
    (to.getMonth() - from.getMonth());
  if (to.getDate() < from.getDate()) months -= 1;
  return Math.max(0, months);
}

const weekdayLong = new Intl.DateTimeFormat("en-US", { weekday: "long" });
const weekdayShort = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const monthDay = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});
const monthDayYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const fullDate = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});
const time = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});
const monthShort = new Intl.DateTimeFormat("en-US", { month: "short" });

export const format = {
  weekday: (date: Date) => weekdayLong.format(date),
  weekdayShort: (date: Date) => weekdayShort.format(date),
  /** "Oct 18", kept on one line */
  monthDay: (date: Date) => monthDay.format(date).replace(" ", "\u00a0"),
  monthShort: (date: Date) => monthShort.format(date),
  fullDate: (date: Date) => fullDate.format(date),
  time: (date: Date) => time.format(date),
  /** "today", "yesterday", "3 days ago" up to a week, then "Nov 26". */
  ago(date: Date, reference = now()): string {
    const days = dayDiff(reference, date);
    if (days <= 0) return "today";
    if (days === 1) return "yesterday";
    if (days < 7) return `${days} days ago`;
    if (date.getFullYear() !== reference.getFullYear())
      return monthDayYear.format(date);
    return monthDay.format(date).replace(" ", "\u00a0");
  },
  /** "today", "tomorrow", "Sunday" within a week, then "Dec 14". */
  ahead(date: Date, reference = now()): string {
    const days = dayDiff(date, reference);
    if (days <= 0) return "today";
    if (days === 1) return "tomorrow";
    if (days < 7) return weekdayLong.format(date);
    return monthDay.format(date).replace(" ", "\u00a0");
  },
  /** "Today 8:12 AM", "Yesterday 7:40 AM", "Nov 26" */
  logged(date: Date, reference = now()): string {
    const days = dayDiff(reference, date);
    if (days <= 0) return `Today, ${time.format(date)}`;
    if (days === 1) return `Yesterday, ${time.format(date)}`;
    if (date.getFullYear() !== reference.getFullYear())
      return monthDayYear.format(date);
    return monthDay.format(date).replace(" ", "\u00a0");
  },
  months: (count: number) =>
    `${count}\u00a0${count === 1 ? "month" : "months"}`,
  /** a date for an `<input type="date">` */
  isoDay: (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`,
  days: (count: number) => `${count}\u00a0${count === 1 ? "day" : "days"}`,
};
