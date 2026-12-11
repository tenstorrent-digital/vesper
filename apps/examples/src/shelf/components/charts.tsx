import { useState } from "react";

import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Book, Note, Session } from "../data/types";

import {
  addDays,
  dateKey,
  daysBetween,
  formatDate,
  monthLong,
  monthShort,
  parseKey,
  startOfToday,
  todayKey,
} from "../lib/dates";
import { clock, duration, num, NBSP } from "../lib/format";
import { finishDate } from "../lib/stats";

/** fill for a night, by minutes read: one neutral ink at rising strength */
function nightFill(minutes: number | undefined) {
  if (!minutes) return "var(--vesper-color-tint-neutral-200)";
  // a typical evening (30 to 60 minutes) sits in the middle; only long nights go dark
  if (minutes < 30)
    return "color-mix(in srgb, var(--vesper-color-icon-secondary) 20%, transparent)";
  if (minutes < 60)
    return "color-mix(in srgb, var(--vesper-color-icon-secondary) 34%, transparent)";
  if (minutes < 90)
    return "color-mix(in srgb, var(--vesper-color-icon-secondary) 52%, transparent)";
  return "color-mix(in srgb, var(--vesper-color-icon-secondary) 74%, transparent)";
}

const weekdayNarrow = new Intl.DateTimeFormat(undefined, { weekday: "narrow" });

/** the last two weeks of nights, with tonight still open */
export function NightsStrip({
  nights,
  count = 14,
}: {
  nights: Map<string, number>;
  count?: number;
}) {
  const today = startOfToday();
  const days = Array.from({ length: count }, (_, i) =>
    addDays(today, i - count + 1),
  );
  return (
    <div
      // drawn from many small squares, which an <img> can't hold: with the
      // role and its label, screen readers read the strip as one picture
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="img"
      aria-label={`Nights read in the last ${count} days`}
      className="grid gap-vesper-1"
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      {days.map((d) => {
        const key = dateKey(d);
        const minutes = nights.get(key);
        const isToday = key === todayKey();
        return (
          <div key={key} className="flex flex-col items-center gap-vesper-2">
            <span
              className="block aspect-square w-full max-w-7 rounded-[3px]"
              title={`${formatDate(key)}: ${minutes ? duration(minutes) : "no reading"}`}
              style={
                isToday && !minutes
                  ? {
                      boxShadow:
                        "inset 0 0 0 1.5px var(--vesper-color-border-strong)",
                      borderRadius: 3,
                    }
                  : {
                      background: minutes
                        ? "color-mix(in srgb, var(--vesper-color-icon-secondary) 62%, transparent)"
                        : "var(--vesper-color-tint-neutral-200)",
                    }
              }
            />
            <Typography
              as="span"
              variant="label-xxs"
              className={
                isToday
                  ? "text-vesper-text-primary"
                  : "text-vesper-text-tertiary"
              }
            >
              {weekdayNarrow.format(d)}
            </Typography>
          </div>
        );
      })}
    </div>
  );
}

export function NightsLegend() {
  const steps = [0, 15, 45, 75, 100];
  return (
    <div className="flex items-center gap-vesper-2">
      <Typography
        as="span"
        variant="label-xs"
        className="text-vesper-text-tertiary"
      >
        Less
      </Typography>
      {steps.map((m) => (
        <span
          key={m}
          className="block size-vesper-3 rounded-[2px]"
          style={{ background: nightFill(m) }}
        />
      ))}
      <Typography
        as="span"
        variant="label-xs"
        className="text-vesper-text-tertiary"
      >
        90{NBSP}min or more
      </Typography>
    </div>
  );
}

/** every night of the year, one row per month */
export function NightsCalendar({
  nights,
  year,
}: {
  nights: Map<string, number>;
  year: number;
}) {
  const today = todayKey();
  const months = Array.from({ length: 12 }, (_, m) => m);
  return (
    <div
      className="flex flex-col gap-vesper-1"
      // drawn from many small squares, which an <img> can't hold: with the
      // role and its label, screen readers read the calendar as one picture
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="img"
      aria-label={`Nights read in ${year}`}
    >
      <div
        className="grid items-center gap-vesper-2"
        style={{ gridTemplateColumns: "2rem 1fr" }}
        aria-hidden="true"
      >
        <span />
        <div
          className="grid gap-[2px]"
          style={{ gridTemplateColumns: "repeat(31, minmax(0, 1fr))" }}
        >
          {Array.from({ length: 31 }, (_, i) => (
            <Typography
              key={i}
              as="span"
              variant="label-xxs"
              className="text-center tabular-nums text-vesper-text-tertiary"
            >
              {i === 0 || i === 14 || i === 30 ? i + 1 : ""}
            </Typography>
          ))}
        </div>
      </div>
      {months.map((m) => {
        const first = new Date(year, m, 1);
        const days = new Date(year, m + 1, 0).getDate();
        return (
          <div
            key={m}
            className="grid items-center gap-vesper-2"
            style={{ gridTemplateColumns: "2rem 1fr" }}
          >
            <Typography
              as="span"
              variant="label-xs"
              className="text-vesper-text-tertiary"
            >
              {monthShort.format(first)}
            </Typography>
            <div
              className="grid gap-[2px]"
              style={{ gridTemplateColumns: "repeat(31, minmax(0, 1fr))" }}
            >
              {Array.from({ length: days }, (_, i) => {
                const key = dateKey(new Date(year, m, i + 1));
                const future = key > today;
                const minutes = nights.get(key);
                return (
                  <span
                    key={key}
                    className="block aspect-square rounded-[2px]"
                    title={
                      future
                        ? undefined
                        : `${formatDate(key)}: ${minutes ? duration(minutes) : "no reading"}`
                    }
                    style={
                      key === today
                        ? {
                            boxShadow:
                              "inset 0 0 0 1.5px var(--vesper-color-border-strong)",
                          }
                        : {
                            background: future
                              ? "transparent"
                              : nightFill(minutes),
                            opacity: future ? 0 : 1,
                          }
                    }
                  />
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** pages per month as bars; hovering or focusing a bar sets the readout */
export function MonthBars({
  months,
  year,
  forecast,
}: {
  months: { pages: number; minutes: number; books: number }[];
  year: number;
  /** pages still to come this month, from the books you're reading */
  forecast: { remaining: number; daysLeft: number };
}) {
  const now = startOfToday();
  const current = now.getFullYear() === year ? now.getMonth() : 11;
  const [active, setActive] = useState(current);
  const day = now.getFullYear() === year ? now.getDate() : 31;
  const daysInMonth = new Date(year, current + 1, 0).getDate();
  const projected = months[current].pages + forecast.remaining;
  const max = Math.max(1, projected, ...months.map((m) => m.pages));
  const a = months[active];
  return (
    <div className="flex flex-col gap-vesper-4">
      <div
        className="flex flex-wrap items-baseline gap-x-vesper-3 gap-y-vesper-1"
        aria-live="polite"
      >
        <Typography as="span" variant="copy-sm-bold">
          {monthLong.format(new Date(year, active, 1))}
        </Typography>
        <Typography
          as="span"
          variant="copy-sm"
          className="tabular-nums text-vesper-text-secondary"
        >
          {num(a.pages)}
          {NBSP}pages{active === current && day < daysInMonth ? " so far" : ""}{" "}
          · {a.books} {a.books === 1 ? "book" : "books"}
          {a.minutes > 0 && ` · ${duration(a.minutes)} listened`}
        </Typography>
        {active === current && day < daysInMonth && (
          <Typography
            as="span"
            variant="copy-sm"
            className="w-full tabular-nums text-vesper-text-tertiary"
          >
            About {num(projected)} pages by{" "}
            {monthShort.format(new Date(year, current, 1))} {daysInMonth}, at
            your current books’ pace
          </Typography>
        )}
      </div>
      <div
        className="grid h-36 items-end gap-vesper-1"
        style={{ gridTemplateColumns: "repeat(12, minmax(0, 1fr))" }}
      >
        {months.map((m, i) => {
          const future = i > current;
          const isActive = i === active;
          return (
            <button
              key={i}
              type="button"
              aria-label={`${monthLong.format(new Date(year, i, 1))}: ${m.pages} pages, ${m.books} books`}
              aria-pressed={isActive}
              disabled={future}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => setActive(i)}
              className="focus-ring group flex h-full flex-col justify-end rounded-[3px]"
            >
              {i === current && !future ? (
                // the month in progress: what's read so far, inside a dashed outline of where it's heading
                <span
                  className="relative block w-full rounded-t-[3px] border border-b-0 border-dashed border-vesper-border-secondary"
                  style={{ height: `${Math.max(2, (projected / max) * 100)}%` }}
                  title={`About ${num(projected)} pages by the end of the month at this pace`}
                >
                  <span
                    className="absolute inset-x-[-1px] bottom-0 block rounded-t-[3px] transition-colors duration-vesper-fast"
                    style={{
                      height: `${Math.min(100, (m.pages / Math.max(1, projected)) * 100)}%`,
                      background: isActive
                        ? "var(--vesper-color-icon-secondary)"
                        : "var(--vesper-color-tint-neutral-400)",
                    }}
                  />
                </span>
              ) : (
                <span
                  className="block w-full rounded-t-[3px] transition-colors duration-vesper-fast"
                  style={{
                    height: future
                      ? 2
                      : `${Math.max(2, (m.pages / max) * 100)}%`,
                    background: future
                      ? "var(--vesper-color-tint-neutral-200)"
                      : isActive
                        ? "var(--vesper-color-icon-secondary)"
                        : "var(--vesper-color-tint-neutral-400)",
                  }}
                />
              )}
            </button>
          );
        })}
      </div>
      <div
        className="grid gap-vesper-1"
        style={{ gridTemplateColumns: "repeat(12, minmax(0, 1fr))" }}
      >
        {months.map((_, i) => (
          <Typography
            key={i}
            as="span"
            variant="label-xs"
            className={`text-center ${i === active ? "text-vesper-text-primary" : "text-vesper-text-tertiary"}`}
          >
            {monthShort.format(new Date(year, i, 1)).slice(0, 1)}
          </Typography>
        ))}
      </div>
    </div>
  );
}

/**
 * How you moved through one book: your position over time, with saved quotes
 * marked on the line. While you're still reading, a dashed run goes on to the
 * last page at your pace.
 */
export function ReadingCurve({
  book,
  sessions,
  notes,
  daysLeft,
}: {
  book: Book;
  sessions: Session[];
  notes: Note[];
  daysLeft?: number | null;
}) {
  const own = sessions
    .filter((s) => s.bookId === book.id)
    .toSorted((a, b) => (a.date < b.date ? -1 : 1));
  if (own.length < 2) return null;
  const audio = book.format === "audio";
  const start = own[0].date;
  const today = todayKey();
  const projected =
    !book.finishedAt && daysLeft
      ? dateKey(addDays(startOfToday(), daysLeft))
      : null;
  const end = book.finishedAt ?? projected ?? today;
  const span = Math.max(1, daysBetween(start, end));
  const W = 600;
  const H = 140;
  const x = (key: string) => Math.min(W, (daysBetween(start, key) / span) * W);
  const y = (pos: number) => H - (Math.min(pos, book.length) / book.length) * H;
  const step = Math.min(6, W / span / 2);
  let pos = own[0].from;
  let d = `M${x(start).toFixed(1)},${y(pos).toFixed(1)}`;
  for (const s of own) {
    d += `L${x(s.date).toFixed(1)},${y(pos).toFixed(1)}L${Math.min(W, x(s.date) + step).toFixed(1)},${y(s.to).toFixed(1)}`;
    pos = s.to;
  }
  const lastX = book.finishedAt
    ? Math.min(W, x(own.at(-1)!.date) + step)
    : x(today);
  d += `L${lastX.toFixed(1)},${y(pos).toFixed(1)}`;
  const area = `${d}L${lastX.toFixed(1)},${H}L0,${H}Z`;
  // a saved passage is marked on the line, on the night you reached its page
  const marks = notes
    .filter(
      (n) =>
        n.bookId === book.id && n.at !== undefined && n.at <= book.position,
    )
    .map((n) => ({
      note: n,
      date: own.find((s) => s.to >= n.at!)?.date ?? start,
    }));
  const nightsCount = new Set(own.map((s) => s.date)).size;
  const fmt = (p: number) => (audio ? clock(p) : `p.${NBSP}${p}`);

  return (
    <figure className="m-0 flex flex-col gap-vesper-2">
      <Typography
        as="span"
        variant="label-xs"
        className="tabular-nums text-vesper-text-tertiary"
      >
        {audio
          ? `${clock(book.length)} (end)`
          : `p.${NBSP}${book.length} (end)`}
      </Typography>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="block h-36 w-full overflow-hidden"
          // an inline chart, which an <img> can't draw: with the role and its
          // label, screen readers read the chart as one picture
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
          role="img"
          aria-label={`Progress from ${formatDate(start)} to ${formatDate(end)} over ${nightsCount} nights`}
        >
          <line
            x1="0"
            x2={W}
            y1="0.5"
            y2="0.5"
            style={{
              stroke: "var(--vesper-color-border-tertiary)",
              strokeDasharray: "2 4",
            }}
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={area}
            style={{ fill: "var(--vesper-color-tint-neutral-200)" }}
          />
          <path
            d={d}
            vectorEffect="non-scaling-stroke"
            style={{
              fill: "none",
              stroke: "var(--vesper-color-icon-primary)",
              strokeWidth: 1.5,
              strokeLinejoin: "round",
            }}
          />
          {projected && (
            <path
              d={`M${lastX.toFixed(1)},${y(pos).toFixed(1)}L${W},0`}
              vectorEffect="non-scaling-stroke"
              style={{
                fill: "none",
                stroke: "var(--vesper-color-icon-tertiary)",
                strokeWidth: 1.5,
                strokeDasharray: "4 4",
              }}
            />
          )}
          <line
            x1="0"
            x2={W}
            y1={H - 0.5}
            y2={H - 0.5}
            vectorEffect="non-scaling-stroke"
            style={{ stroke: "var(--vesper-color-border-secondary)" }}
          />
        </svg>
        {marks.map(({ note: n, date }) => (
          <Tooltip
            key={n.id}
            content={`${n.kind === "quote" ? "Quote" : "Note"} · ${fmt(n.at!)}`}
            delayDuration={150}
          >
            <a
              href={`#/notes`}
              aria-label={`${n.kind === "quote" ? "Quote" : "Note"} at ${fmt(n.at!)}`}
              className="focus-ring absolute flex size-vesper-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
              style={{
                left: `${(Math.min(W, x(date) + step) / W) * 100}%`,
                top: `${(y(n.at!) / H) * 100}%`,
              }}
            >
              <span className="block size-[7px] rounded-full border-[1.5px] border-vesper-background-primary bg-vesper-icon-primary" />
            </a>
          </Tooltip>
        ))}
      </div>
      <figcaption className="flex justify-between gap-vesper-4">
        <Typography
          as="span"
          variant="label-xs"
          className="tabular-nums text-vesper-text-tertiary"
        >
          {formatDate(start)}
        </Typography>
        <Typography
          as="span"
          variant="label-xs"
          className="tabular-nums text-vesper-text-tertiary"
        >
          {book.finishedAt
            ? `Finished ${formatDate(end)}`
            : projected
              ? `Today ${fmt(book.position)} · ${audio ? "ends" : "last page"} around ${finishDate(daysLeft!)}`
              : `Today · ${fmt(book.position)}`}
        </Typography>
      </figcaption>
    </figure>
  );
}

export const monthName = (key: string) => monthLong.format(parseKey(key));

/** a book's reading curve at row size: where you've been, no axes */
export function CurveSpark({
  book,
  sessions,
  width = 140,
  height = 28,
}: {
  book: Book;
  sessions: Session[];
  width?: number;
  height?: number;
}) {
  const own = sessions
    .filter((s) => s.bookId === book.id)
    .toSorted((a, b) => (a.date < b.date ? -1 : 1));
  if (own.length < 2) return null;
  const start = own[0].date;
  const span = Math.max(1, daysBetween(start, todayKey()));
  const x = (key: string) => (daysBetween(start, key) / span) * width;
  const y = (pos: number) => height - 1 - (pos / book.length) * (height - 2);
  let pos = own[0].from;
  let d = `M0,${y(pos).toFixed(1)}`;
  for (const s of own) {
    d += `L${x(s.date).toFixed(1)},${y(pos).toFixed(1)}L${x(s.date).toFixed(1)},${y(s.to).toFixed(1)}`;
    pos = s.to;
  }
  d += `L${width},${y(pos).toFixed(1)}`;
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className="block shrink-0"
    >
      <line
        x1="0"
        x2={width}
        y1="0.5"
        y2="0.5"
        style={{
          stroke: "var(--vesper-color-border-tertiary)",
          strokeDasharray: "2 3",
        }}
      />
      <path
        d={`${d}L${width},${height}L0,${height}Z`}
        style={{ fill: "var(--vesper-color-tint-neutral-200)" }}
      />
      <path
        d={d}
        style={{
          fill: "none",
          stroke: "var(--vesper-color-icon-secondary)",
          strokeWidth: 1.25,
        }}
      />
    </svg>
  );
}
