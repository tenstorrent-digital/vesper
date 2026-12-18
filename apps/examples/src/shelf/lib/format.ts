import type { Book, Format } from "../data/types";

export const NBSP = "\u00a0";
const int = new Intl.NumberFormat();

export const num = (n: number) => int.format(Math.round(n));

/** 372 → "6 h 12 m", 25 → "25 min" */
export function duration(minutes: number) {
  const m = Math.round(minutes);
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return `${rest}${NBSP}min`;
  if (rest === 0) return `${h}${NBSP}h`;
  return `${h}${NBSP}h ${rest}${NBSP}m`;
}

/** a position in an audiobook: 372 → "6 h 12 m", 840 → "14 h" */
export function clock(minutes: number) {
  const m = Math.round(minutes);
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return `${rest}${NBSP}m`;
  return rest ? `${h}${NBSP}h ${rest}${NBSP}m` : `${h}${NBSP}h`;
}

export function hoursMinutes(minutes: number) {
  const m = Math.round(minutes);
  return { h: Math.floor(m / 60), m: m % 60 };
}

export function lengthLabel(book: Pick<Book, "format" | "length">) {
  return book.format === "audio"
    ? duration(book.length)
    : `${num(book.length)}${NBSP}pages`;
}

export function unitFor(format: Format, n: number) {
  if (format === "audio") return n === 1 ? "minute" : "minutes";
  return n === 1 ? "page" : "pages";
}

export function amountLabel(format: Format, n: number) {
  return format === "audio"
    ? duration(n)
    : `${num(n)}${NBSP}${unitFor(format, n)}`;
}

export function percent(book: Pick<Book, "position" | "length">) {
  return book.length
    ? Math.min(100, Math.round((book.position / book.length) * 100))
    : 0;
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${num(n)}${NBSP}${n === 1 ? one : many}`;
}
