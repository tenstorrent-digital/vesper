/**
 * One clock for the whole app. `?now=2026-12-10T08:30` in the URL sets it,
 * so every phase of the schedule (a summer week, a late plant) can be shot.
 *
 * Dates are handled as local calendar days ("day numbers"): whole days since
 * 1 Jan 1970 in the person's own time zone, so DST never shifts a due date.
 */

const MS_PER_DAY = 86_400_000;

function readClockParam(): Date | null {
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("now");
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const fixedNow = readClockParam();
// a fixed clock still ticks, so "just now" and times stay believable
const startedAt = Date.now();

/** The current moment, from `?now=` when it's set. */
export function now(): Date {
  if (!fixedNow) return new Date();
  return new Date(fixedNow.getTime() + (Date.now() - startedAt));
}

/** Whether the URL sets the clock. */
export const clockIsFixed = fixedNow !== null;

/** The local calendar day of a moment, as a day number. */
export function dayOf(date: Date): number {
  return Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY,
  );
}

/** Today's day number. */
export function today(): number {
  return dayOf(now());
}

/** A day number back to a Date at local midnight. */
export function dateOfDay(day: number): Date {
  const utc = new Date(day * MS_PER_DAY);
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
}

/** Month (0 to 11) of a day number. */
export function monthOfDay(day: number): number {
  return new Date(day * MS_PER_DAY).getUTCMonth();
}

/** Day of the month (1 to 31) of a day number. */
export function dateNumberOfDay(day: number): number {
  return new Date(day * MS_PER_DAY).getUTCDate();
}

/** The day number for a given year, month (0 to 11) and date. */
export function dayFromParts(
  year: number,
  month: number,
  date: number,
): number {
  return Math.floor(Date.UTC(year, month, date) / MS_PER_DAY);
}

/** Year of a day number. */
export function yearOfDay(day: number): number {
  return new Date(day * MS_PER_DAY).getUTCFullYear();
}

/** An ISO timestamp for a day number at a local time of day. */
export function isoAt(day: number, hours: number, minutes = 0): string {
  const date = dateOfDay(day);
  date.setHours(hours, minutes, 0, 0);
  return date.toISOString();
}

const LOCALE = "en-GB";

// month and weekday names are spelled out here, because Intl's en-GB writes "Sept"
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_LONG = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function parts(day: number) {
  const date = new Date(day * MS_PER_DAY);
  return {
    weekday: date.getUTCDay(),
    date: date.getUTCDate(),
    month: date.getUTCMonth(),
    year: date.getUTCFullYear(),
  };
}

const time = new Intl.DateTimeFormat(LOCALE, {
  hour: "numeric",
  minute: "2-digit",
});

/** "Fri 18 Dec" */
export function formatDay(day: number): string {
  const p = parts(day);
  return `${WEEKDAYS[p.weekday]} ${p.date}\u00a0${MONTHS[p.month]}`;
}

/** "18 Dec"; the year only when the date is more than half a year away */
export function formatDate(day: number): string {
  const p = parts(day);
  return Math.abs(day - today()) < 183
    ? `${p.date}\u00a0${MONTHS[p.month]}`
    : `${p.date}\u00a0${MONTHS[p.month]} ${p.year}`;
}

/** "Thursday 10 December" */
export function formatLongDay(day: number): string {
  const p = parts(day);
  return `${WEEKDAYS_LONG[p.weekday]} ${p.date} ${MONTHS_LONG[p.month]}`;
}

/** "Thu" */
export function formatWeekday(day: number): string {
  return WEEKDAYS[parts(day).weekday];
}

/** "Dec" */
export function formatMonth(day: number): string {
  return MONTHS[parts(day).month];
}

/** "08:12" */
export function formatTime(iso: string): string {
  return time.format(new Date(iso));
}

/** "1 day", "3 days" */
export function days(count: number): string {
  return `${count}\u00a0${count === 1 ? "day" : "days"}`;
}

/**
 * When something happened, said one way everywhere (lists scan as a column):
 * "Today", "Yesterday", then "Wed 2 Dec" ("Wed 5 Nov 2025" more than half a
 * year back).
 */
export function formatPast(day: number): string {
  const ago = today() - day;
  if (ago <= 0) return "Today";
  if (ago === 1) return "Yesterday";
  if (ago >= 183) return `${formatDay(day)} ${parts(day).year}`;
  return formatDay(day);
}
