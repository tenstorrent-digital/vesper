import { DAY, HOUR, MINUTE } from "./clock";

const NBSP = "\u00a0";

/** compact duration for dense rows: 48m, 3h 41m, 1d 2h */
export function short(ms: number): string {
  const abs = Math.abs(ms);
  if (abs < MINUTE) return "<1m";
  const minutes = Math.floor(abs / MINUTE);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return rest ? `${hours}h${NBSP}${rest}m` : `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  const restHours = hours % 24;
  return restHours ? `${days}d${NBSP}${restHours}h` : `${days}d`;
}

/** spelled-out duration for readouts and sentences: 48 min, 3 h 41 min */
export function long(ms: number): string {
  const abs = Math.abs(ms);
  if (abs < MINUTE) return `under 1${NBSP}min`;
  const minutes = Math.floor(abs / MINUTE);
  if (minutes < 60) return `${minutes}${NBSP}min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return rest ? `${hours}${NBSP}h ${rest}${NBSP}min` : `${hours}${NBSP}h`;
  }
  const days = Math.floor(hours / 24);
  const restHours = hours % 24;
  const dayWord = days === 1 ? "day" : "days";
  return restHours
    ? `${days}${NBSP}${dayWord} ${restHours}${NBSP}h`
    : `${days}${NBSP}${dayWord}`;
}

/** a reply target as people say it, such as "1 h" or "24 h" */
export function targetLabel(ms: number): string {
  return `${Math.round(ms / HOUR)}${NBSP}h`;
}

/** a duration as number and unit pairs, for readouts that set the units smaller */
export function durationParts(ms: number): { n: number; u: string }[] {
  const minutes = Math.floor(Math.abs(ms) / MINUTE);
  if (minutes < 60) return [{ n: minutes, u: "min" }];
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return rest
      ? [
          { n: hours, u: "h" },
          { n: rest, u: "min" },
        ]
      : [{ n: hours, u: "h" }];
  }
  const days = Math.floor(hours / 24);
  const restHours = hours % 24;
  const unit = days === 1 ? "day" : "days";
  return restHours
    ? [
        { n: days, u: unit },
        { n: restHours, u: "h" },
      ]
    : [{ n: days, u: unit }];
}

/** compact "how long ago" for rows: 35m ago, 3h ago, Yesterday, Mon, Nov 13 */
export function agoShort(ts: number, now: number): string {
  const diff = now - ts;
  if (diff < MINUTE) return "now";
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m ago`;
  if (diff < 12 * HOUR || sameDay(ts, now))
    return `${Math.floor(diff / HOUR)}h ago`;
  if (sameDay(ts, now - DAY)) return "Yesterday";
  if (diff < 7 * DAY) return dayFormat.format(ts);
  return dateFormat.format(ts);
}

const timeFormat = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});
const hourFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric" });
const dayFormat = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});
const dateYearFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const monthYearFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
});

export function clockTime(ts: number): string {
  return timeFormat.format(ts);
}

/** "2 PM", for axis ticks */
export function hourLabel(ts: number): string {
  return hourFormat.format(ts).replace(" ", NBSP);
}

export function dateShort(ts: number): string {
  return dateFormat.format(ts);
}

function sameDay(a: number, b: number) {
  const x = new Date(a);
  const y = new Date(b);
  return (
    x.getFullYear() === y.getFullYear() &&
    x.getMonth() === y.getMonth() &&
    x.getDate() === y.getDate()
  );
}

export function isToday(ts: number, now: number) {
  return sameDay(ts, now);
}

/** relative up to a week, then absolute */
export function relative(ts: number, now: number): string {
  const diff = now - ts;
  if (diff < MINUTE) return "just now";
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}${NBSP}min ago`;
  if (diff < 12 * HOUR || sameDay(ts, now))
    return `${Math.floor(diff / HOUR)}${NBSP}h ago`;
  if (sameDay(ts, now - DAY)) return "yesterday";
  if (diff < 7 * DAY) return dayFormat.format(ts);
  const sameYear = new Date(ts).getFullYear() === new Date(now).getFullYear();
  return sameYear ? dateFormat.format(ts) : dateYearFormat.format(ts);
}

/** when something comes back: "2:00 PM", "tomorrow 9:00 AM", "Mon 9:00 AM" */
export function whenFuture(ts: number, now: number): string {
  if (sameDay(ts, now)) return clockTime(ts);
  if (sameDay(ts, now + DAY)) return `tomorrow ${clockTime(ts)}`;
  if (ts - now < 7 * DAY) return `${dayFormat.format(ts)} ${clockTime(ts)}`;
  return `${dateFormat.format(ts)} ${clockTime(ts)}`;
}

/** the day something happens, in words: today, tomorrow, Monday, Dec 14 */
export function dayWord(ts: number, now: number): string {
  if (sameDay(ts, now)) return "today";
  if (sameDay(ts, now + DAY)) return "tomorrow";
  if (ts - now < 7 * DAY)
    return new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(ts);
  return dateFormat.format(ts);
}

/** a message timestamp: "10:42 AM" today, "Mon 10:42 AM" this week, "Oct 3" before */
export function stamp(ts: number, now: number): string {
  if (sameDay(ts, now)) return clockTime(ts);
  if (now - ts < 7 * DAY) return `${dayFormat.format(ts)} ${clockTime(ts)}`;
  const sameYear = new Date(ts).getFullYear() === new Date(now).getFullYear();
  return sameYear ? dateFormat.format(ts) : dateYearFormat.format(ts);
}

export function monthYear(isoMonth: string): string {
  const [year, month] = isoMonth.split("-").map(Number);
  return monthYearFormat.format(new Date(year, month - 1, 1));
}

const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2,
});
const plain = new Intl.NumberFormat("en-US");
const percent = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 0,
});

export const formatCompact = (value: number) => compact.format(value);
export const formatNumber = (value: number) => plain.format(value);
export const formatPercent = (share: number) => percent.format(share);

/** local time somewhere: "9:42 AM" */
export function localTime(ts: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(ts);
}

/**
 * Message bodies give times relative to the moment they were written. That
 * keeps them right whatever the clock says. `{time:-15}` is 15 minutes before
 * the message, in the writer's time zone, and `{date:-3}` is three days before it.
 */
export function fillTokens(
  body: string,
  at: number,
  timeZone?: string,
): string {
  return body
    .replace(/\{time:([+-]?\d+)\}/g, (_, minutes: string) => {
      const ts = at + Number(minutes) * MINUTE;
      return new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
        timeZone,
        timeZoneName: timeZone ? "short" : undefined,
      }).format(ts);
    })
    .replace(/\{date:([+-]?\d+)\}/g, (_, days: string) =>
      dateFormat.format(at + Number(days) * DAY),
    );
}
