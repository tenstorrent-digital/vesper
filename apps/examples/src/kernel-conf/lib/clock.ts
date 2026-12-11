import { useEffect, useState } from "react";

import { DAYS } from "../data/schedule";

/**
 * The site runs on a mocked clock so the 2026 edition is always ahead of us:
 * it starts at Tuesday, June 2, 2026, 10:00 in Toronto and ticks in real time
 * from there. `?now=2026-09-17T11:20` starts it elsewhere (any Toronto local
 * time), e.g. during the event to see the playhead and the now/next board.
 */
const TORONTO_OFFSET = "-04:00"; // Toronto is on EDT from March 8 to November 1, 2026, which spans the site's dates
const DEFAULT_START = "2026-06-02T10:00";

const parseLocal = (value: string) => {
  const ms = Date.parse(
    `${value.length === 16 ? `${value}:00` : value}${TORONTO_OFFSET}`,
  );
  return Number.isNaN(ms) ? null : ms;
};

const requested =
  typeof window !== "undefined"
    ? new URLSearchParams(window.location.search).get("now")
    : null;
const start: number =
  (requested ? parseLocal(requested) : null) ?? parseLocal(DEFAULT_START)!;
const skew = start - Date.now();

export const now = () => Date.now() + skew;

export const CFP_CLOSES = parseLocal("2026-06-12T23:59")!;
export const EVENT_STARTS = parseLocal("2026-09-17T09:00")!;
/** ticket sales close a week before the event */
export const SALES_CLOSE = parseLocal("2026-09-10T23:59")!;
export const EVENT_ENDS = parseLocal("2026-09-18T17:00")!;

/** Toronto wall-clock parts for an instant */
export function torontoParts(ms: number) {
  const local = new Date(ms - 4 * 3600_000);
  const date = local.toISOString().slice(0, 10);
  const minutes = local.getUTCHours() * 60 + local.getUTCMinutes();
  return { date, minutes };
}

/** The conference day (1 or 2) for an instant, or null outside the event. */
export function eventDayAt(ms: number) {
  const { date } = torontoParts(ms);
  return DAYS.find((day) => day.date === date)?.id ?? null;
}

/** Re-render every `interval` ms with the mocked time. */
export function useNow(interval = 30_000) {
  const [time, setTime] = useState(now);
  useEffect(() => {
    const id = window.setInterval(() => setTime(now()), interval);
    return () => window.clearInterval(id);
  }, [interval]);
  return time;
}

/** Split a duration into whole days, hours, minutes and seconds. */
export function splitDuration(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  weekday: "long",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});

/** "Tuesday, June 2" for a Toronto instant */
export function formatTorontoDate(ms: number) {
  return dateFormat.format(new Date(ms - 4 * 3600_000));
}
