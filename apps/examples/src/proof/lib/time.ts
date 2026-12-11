const MIN = 60_000;

export function formatClock(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

const startOf = (x: Date) =>
  new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();

export function formatDay(ts: number, relativeTo = Date.now()): string {
  const d = new Date(ts);
  const r = new Date(relativeTo);
  const diff = Math.round((startOf(d) - startOf(r)) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return d.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

/** "tomorrow at 5:50 AM", "Sat, Dec 5 at 9:00 AM": for use mid-sentence */
export function formatWhen(ts: number): string {
  const day = formatDay(ts);
  const lower = ["Today", "Tomorrow", "Yesterday"].includes(day)
    ? day.toLowerCase()
    : `on ${day}`;
  return `${lower} at ${formatClock(ts)}`;
}

/** "5:50 AM tomorrow", "9:00 AM on Sat, Dec 5": for use mid-sentence */
export function clockThenDay(ts: number): string {
  const day = formatDay(ts);
  const rel = ["Today", "Tomorrow", "Yesterday"].includes(day)
    ? day.toLowerCase()
    : `on ${day}`;
  return `${formatClock(ts)} ${rel}`;
}

export function formatDayTime(ts: number): string {
  return `${formatDay(ts)} ${formatClock(ts)}`;
}

/** 1h 05m, 45m */
export function formatDuration(minutes: number): string {
  const m = Math.round(minutes);
  if (m < 60) return `${m}\u00a0min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest
    ? `${h}\u00a0h ${String(rest).padStart(2, "0")}\u00a0min`
    : `${h}\u00a0h`;
}

/** H:MM:SS countdown text for a span of milliseconds */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.round(Math.abs(ms) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

export const minutesBetween = (a: number, b: number) =>
  Math.round((b - a) / MIN);
