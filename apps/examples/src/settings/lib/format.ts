import { DAY, HOUR, MINUTE } from "./data";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const usd0 = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const integer = new Intl.NumberFormat("en-US");
const dateShort = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});
const dateLong = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const monthYear = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
});
const dateHour = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  timeZoneName: "short",
});
const compact2 = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2,
});

export const money = (n: number) => usd.format(n);
export const money0 = (n: number) => usd0.format(n);
export const short = (n: number) => compact.format(n);
export const short2 = (n: number) => compact2.format(n);
export const int = (n: number) => integer.format(Math.round(n));
export const day = (t: number) => dateShort.format(t);
export const date = (t: number) => {
  const sameYear = new Date(t).getFullYear() === new Date().getFullYear();
  return sameYear ? dateShort.format(t) : dateLong.format(t);
};
export const fullDate = (t: number) => dateLong.format(t);
export const month = (t: number) => monthYear.format(t);
/** "Dec 13, 6 PM EST" */
export const dayTime = (t: number) => dateHour.format(t);

/** "Just now", "2 min ago", "3 hours ago", "Yesterday", "4 days ago", then a date */
export function ago(t: number | null, now = Date.now()) {
  if (t === null) return "Never";
  const d = now - t;
  if (d < MINUTE) return "Just now";
  if (d < HOUR) return `${Math.floor(d / MINUTE)}\u00a0min ago`;
  if (d < DAY) {
    const h = Math.floor(d / HOUR);
    return `${h}\u00a0hour${h === 1 ? "" : "s"} ago`;
  }
  const days = Math.floor(d / DAY);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}\u00a0days ago`;
  return date(t);
}

/** "in 6 days", "in 19 hours", "tomorrow" */
export function until(t: number, now = Date.now()) {
  const d = t - now;
  if (d <= 0) return "now";
  if (d < DAY) {
    const h = Math.max(1, Math.round(d / HOUR));
    return `in ${h}\u00a0hour${h === 1 ? "" : "s"}`;
  }
  const days = Math.round(d / DAY);
  if (days === 1) return "tomorrow";
  return `in ${days}\u00a0days`;
}

export function daysBetween(a: number, b: number) {
  return Math.floor((b - a) / DAY);
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")
  ).toUpperCase();
}

export const HUES = [
  "purple",
  "mint",
  "pink",
  "yellow",
  "sky",
  "stone",
] as const;
export type Hue = (typeof HUES)[number];

export function hueFor(text: string): Hue {
  let h = 0;
  for (const c of text) h = (h * 131 + c.charCodeAt(0)) >>> 0;
  return HUES[h % HUES.length];
}
