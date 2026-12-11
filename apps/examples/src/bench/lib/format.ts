const one = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const int = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const date = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const shortDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});

export const NBSP = "\u00a0";
export const DASH = "\u2014";
export const MINUS = "\u2212";

export const fmt1 = (v: number | null | undefined) =>
  v == null ? DASH : one.format(v);
export const fmtInt = (v: number) => int.format(v);
export const fmtUsd = (v: number) => usd.format(v);
export const fmtDate = (iso: string) => date.format(new Date(iso));
export const fmtShortDate = (iso: string) => shortDate.format(new Date(iso));

export function fmtDelta(v: number, digits = 1): string {
  const abs = Math.abs(v).toFixed(digits);
  if (Number(abs) === 0) return `±${abs}`;
  return v > 0 ? `+${abs}` : `${MINUS}${abs}`;
}

export function fmtParams(params: number, active?: number): string {
  const p =
    params >= 100
      ? int.format(params)
      : params % 1 === 0
        ? `${params}`
        : one.format(params);
  return active ? `${p}B${NBSP}(${active}B active)` : `${p}B`;
}

export const fmtContext = (k: number) => `${k}k`;

/** "2.7×" or "62%" */
export function fmtRatio(r: number): string {
  if (r >= 1.05) return `${one.format(r)}×`;
  return `${int.format(r * 100)}%`;
}

export function fmtPercentChange(r: number): string {
  const pct = Math.round((r - 1) * 100);
  return pct >= 0 ? `+${pct}%` : `${MINUS}${Math.abs(pct)}%`;
}

/*
 * Differences and ratios are worked out from the rounded values on screen.
 * Every stated gap can then be checked on paper.
 */
export const r1 = (v: number) => Math.round(v * 10) / 10;
export const r2 = (v: number) => Math.round(v * 100) / 100;
/** a − b, from values shown to one decimal */
export const gap1 = (a: number, b: number) => r1(r1(a) - r1(b));
/** a / b, from prices shown to the cent */
export const priceRatio = (a: number, b: number) => r2(a) / r2(b);

/** the one way prices are compared in sentences: "at 58% of the price", "at 1.7× the price" */
export function atPrice(ratio: number): string {
  return ratio < 1
    ? `at ${fmtRatio(ratio)} of the price`
    : `at ${fmtRatio(ratio)} the price`;
}
