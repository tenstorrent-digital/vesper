// All formatting goes through Intl with the user's locale (`undefined`).
// Units are joined with a no-break space so values never wrap mid-quantity.

const NBSP = "\u00A0";
const numberFormats = new Map<string, Intl.NumberFormat>();

function nf(options: Intl.NumberFormatOptions) {
  const key = JSON.stringify(options);
  let format = numberFormats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(undefined, options);
    numberFormats.set(key, format);
  }
  return format;
}

/** A plain number with a fixed number of decimals. */
export const fmtNum = (v: number, digits = 0) =>
  nf({ minimumFractionDigits: digits, maximumFractionDigits: digits }).format(
    v,
  );

export const fmtInt = (n: number) => fmtNum(n, 0);

/** 0 to 100 in, "83%" out. */
export const fmtPct = (v: number, digits = 0) =>
  nf({
    style: "percent",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(v / 100);

export const fmtTemp = (v: number | null) =>
  v === null
    ? "—"
    : nf({ style: "unit", unit: "celsius", maximumFractionDigits: 0 }).format(
        v,
      );

export const fmtWatts = (w: number) =>
  w >= 1000 ? `${fmtNum(w / 1000, 2)}${NBSP}kW` : `${fmtNum(w)}${NBSP}W`;

export const fmtKw = (kw: number, digits = 1) =>
  `${fmtNum(kw, digits)}${NBSP}kW`;

export const fmtGb = (gb: number, digits = 1) =>
  nf({
    style: "unit",
    unit: "gigabyte",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(gb);

export const fmtCompact = (n: number) =>
  nf({ notation: "compact", maximumFractionDigits: 1 }).format(n);

/** 3d 4h, 2h 05m, 4m 12s: compact operator notation, locale-independent by design. */
export function fmtDuration(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}d${NBSP}${h}h`;
  if (h > 0) return `${h}h${NBSP}${String(m).padStart(2, "0")}m`;
  if (m > 0) return `${m}m${NBSP}${String(sec).padStart(2, "0")}s`;
  return `${sec}s`;
}

const relative = new Intl.RelativeTimeFormat(undefined, {
  style: "narrow",
  numeric: "auto",
});

export function fmtAgo(ts: number, now: number) {
  const diff = Math.max(0, now - ts);
  if (diff < 10_000) return relative.format(0, "second");
  if (diff < 60_000) return relative.format(-Math.floor(diff / 1000), "second");
  if (diff < 3_600_000)
    return relative.format(-Math.floor(diff / 60_000), "minute");
  if (diff < 86_400_000)
    return relative.format(-Math.floor(diff / 3_600_000), "hour");
  return relative.format(-Math.floor(diff / 86_400_000), "day");
}

const clock = new Intl.DateTimeFormat(undefined, {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
const dateTime = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export const fmtClock = (ts: number) => clock.format(ts);
export const fmtDateTime = (ts: number) => dateTime.format(ts);
