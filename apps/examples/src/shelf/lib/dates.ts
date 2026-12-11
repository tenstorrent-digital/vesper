export const pad = (n: number) => String(n).padStart(2, "0");

/** local calendar date as yyyy-mm-dd */
export function dateKey(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number) {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  return next;
}

export function todayKey() {
  return dateKey(new Date());
}

/** today's date, at local midnight */
export function startOfToday() {
  return parseKey(todayKey());
}

/** the current calendar year */
export function thisYear() {
  return new Date().getFullYear();
}

export function daysBetween(a: string, b: string) {
  return Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 864e5);
}

const shortDate = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
});
const longDate = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "long" });
export const monthShort = new Intl.DateTimeFormat(undefined, {
  month: "short",
});
export const monthLong = new Intl.DateTimeFormat(undefined, { month: "long" });

export function formatDate(key: string, withYear = false) {
  const d = parseKey(key);
  if (withYear || d.getFullYear() !== new Date().getFullYear())
    return longDate.format(d);
  return shortDate.format(d);
}

/** "tonight", "last night", "on Tuesday", "on Nov 21" */
export function savedWhen(key: string) {
  const night = formatNight(key);
  if (night === "Tonight") return "tonight";
  if (night === "Last night") return "last night";
  return `on ${night}`;
}

export function formatNight(key: string) {
  const diff = daysBetween(key, todayKey());
  if (diff === 0) return "Tonight";
  if (diff === 1) return "Last night";
  if (diff > 1 && diff < 7) return weekday.format(parseKey(key));
  return formatDate(key);
}

export function relativeDays(key: string) {
  const diff = daysBetween(key, todayKey());
  if (diff === 0) return "today";
  if (diff === 1) return "yesterday";
  if (diff < 7) return `${diff} days ago`;
  return formatDate(key);
}
