import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";

import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Plan } from "../data/types";
import type { Row } from "../data/views";

import { HOUR, MINUTE } from "../lib/clock";
import { long, targetLabel, whenFuture } from "../lib/format";
import { PLAN_LABEL, TARGET, type ClockState } from "../lib/sla";
import { ClockFace } from "./atoms";

/** marks on the horizon: normal is quiet, exceptions are loud */
export const MARK_FILL: Record<ClockState, string> = {
  ok: "var(--vesper-color-border-primary)",
  soon: "var(--vesper-color-background-warning-base)",
  over: "var(--vesper-color-background-error-base)",
};

// the horizon draws in once per page load, never again
let drawn = false;

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    setWidth(node.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function useDrawIn() {
  const [animate] = useState(() => !drawn);
  useEffect(() => {
    drawn = true;
  }, []);
  return animate;
}

/**
 * The next hour is where the decisions are, so it gets 40% of the track.
 * The rest of the window shares the other 60%.
 */
export function scaleX(dt: number, span: number, width: number) {
  const knee = HOUR;
  const share = 0.4;
  const t = Math.max(0, Math.min(span, dt));
  if (t <= knee) return (t / knee) * share * width;
  return (share + ((t - knee) / (span - knee)) * (1 - share)) * width;
}

const TICKS: Record<number, { at: number; label: string }[]> = {
  4: [
    { at: 30 * MINUTE, label: "30m" },
    { at: HOUR, label: "1h" },
    { at: 2 * HOUR, label: "2h" },
    { at: 3 * HOUR, label: "3h" },
  ],
  8: [
    { at: 30 * MINUTE, label: "30 min" },
    { at: HOUR, label: "1 h" },
    { at: 2 * HOUR, label: "2 h" },
    { at: 3 * HOUR, label: "3 h" },
    { at: 4 * HOUR, label: "4 h" },
    { at: 5 * HOUR, label: "5 h" },
    { at: 6 * HOUR, label: "6 h" },
    { at: 7 * HOUR, label: "7 h" },
  ],
};

function whenText(row: Row) {
  const clock = row.clock!;
  return clock.left < 0
    ? `${long(-clock.left)} over`
    : `${long(clock.left)} left`;
}

/** one conversation on the horizon: a clock face when it's urgent, a quiet tick when it isn't */
function Mark({
  row,
  size,
  selected = false,
  delay,
  animate,
  focusable,
  onSelect,
  style,
}: {
  row: Row;
  size: number;
  selected?: boolean;
  delay: number;
  animate: boolean;
  /** a real control with a tooltip (Queue health); otherwise a click target mirrored by the list */
  focusable: boolean;
  onSelect: (id: string) => void;
  style: CSSProperties;
}) {
  const clock = row.clock!;
  const urgent = clock.state !== "ok";
  const look: CSSProperties = {
    ...style,
    width: size,
    height: size,
    animationDelay: animate ? `${delay}ms` : undefined,
  };
  const glyph = urgent ? (
    <ClockFace used={clock.used} state={clock.state} size={size} />
  ) : (
    <span
      className="block rounded-vesper-half"
      style={{
        width: Math.max(3, Math.round(size / 3)),
        height: size,
        margin: "0 auto",
        background: MARK_FILL.ok,
      }}
    />
  );
  const ring = selected
    ? "rounded-full shadow-[0_0_0_2px_var(--vesper-color-background-primary),0_0_0_3.5px_var(--vesper-color-border-strong)]"
    : "";
  const label = `${row.customer.name} · ${whenText(row)}`;

  if (!focusable)
    return (
      <span
        aria-hidden="true"
        title={label}
        onClick={() => onSelect(row.conversation.id)}
        className={`absolute flex cursor-pointer items-center justify-center ${ring} ${animate ? "tick-in" : ""}`}
        style={look}
      >
        {glyph}
      </span>
    );
  return (
    <Tooltip content={label} delayDuration={150}>
      <button
        type="button"
        aria-label={label}
        onClick={() => onSelect(row.conversation.id)}
        className={`absolute flex cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 focus-visible:shadow-vesper-focus-ring focus-visible:outline-none ${animate ? "tick-in" : ""}`}
        style={look}
      >
        {glyph}
      </button>
    </Tooltip>
  );
}

interface Placed {
  row: Row;
  x: number;
  level: number;
}

/** place marks along a track, stacking the ones that would touch */
function place(
  rows: Row[],
  now: number,
  span: number,
  width: number,
  gap: number,
  levels: number,
) {
  const ends: number[] = [];
  const placed: Placed[] = [];
  const sorted = rows.toSorted((a, b) => a.clock!.dueAt - b.clock!.dueAt);
  for (const row of sorted) {
    const x = scaleX(row.clock!.dueAt - now, span, width);
    let level = ends.findIndex((last) => x - last >= gap);
    if (level === -1) {
      level = ends.length < levels ? ends.length : 0;
      ends[level] = x;
    } else ends[level] = x;
    placed.push({ row, x, level });
  }
  return placed;
}

// compact: the list header

const NO_ROWS: Row[] = [];

export function HorizonCompact({
  rows,
  snoozed = NO_ROWS,
  now,
  selectedId,
  onSelect,
}: {
  rows: Row[];
  /** snoozed conversations show where they'll come back, as hollow marks */
  snoozed?: Row[];
  now: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const span = 4 * HOUR;
  const [trackRef, trackWidth] = useWidth<HTMLDivElement>();
  const animate = useDrawIn();
  const timed = rows.filter((row) => row.clock);
  const overdue = timed.filter((row) => row.clock!.left < 0);
  const inWindow = timed.filter(
    (row) => row.clock!.left >= 0 && row.clock!.left <= span,
  );
  const later = timed.length - overdue.length - inWindow.length;
  const SIZE = 12;
  const inner = Math.max(1, trackWidth - SIZE);
  const placed = place(inWindow, now, span, inner, SIZE + 1, 3);
  const returning = snoozed.filter(
    (row) =>
      row.conversation.snoozedUntil !== null &&
      row.conversation.snoozedUntil - now <= span,
  );

  return (
    <div className="grid grid-cols-[2.75rem_1fr_2rem] gap-x-vesper-2">
      {/* past due */}
      <div
        className={`relative h-vesper-12 rounded-vesper-1 border border-dashed ${
          overdue.length
            ? "border-vesper-border-error-subtle"
            : "border-vesper-border-secondary"
        }`}
      >
        {overdue.slice(0, 4).map((row, i) => (
          <Mark
            key={row.conversation.id}
            row={row}
            size={SIZE}
            selected={row.conversation.id === selectedId}
            delay={i * 40}
            animate={animate}
            focusable={false}
            onSelect={onSelect}
            style={{ left: 5 + (i % 2) * 16, top: 4 + Math.floor(i / 2) * 14 }}
          />
        ))}
      </div>
      {/* the next four hours */}
      <div
        ref={trackRef}
        className="horizon-track relative h-vesper-12 rounded-vesper-1 border border-vesper-border-tertiary"
      >
        <span
          aria-hidden="true"
          className="absolute top-0 bottom-0 left-0 w-px bg-vesper-border-primary"
        />
        <span
          aria-hidden="true"
          className="absolute -left-[3px] top-1/2 -mt-[3px] size-1.5 rounded-full bg-vesper-background-accent-base"
        >
          <span className="now-pulse absolute inset-0 rounded-full bg-vesper-background-accent-base" />
        </span>
        {TICKS[4].map((tick) => (
          <span
            key={tick.at}
            aria-hidden="true"
            className={`absolute top-0 bottom-0 w-px ${tick.at < HOUR ? "border-l border-dashed border-vesper-border-tertiary" : "bg-vesper-border-tertiary"}`}
            style={{ left: SIZE / 2 + scaleX(tick.at, span, inner) }}
          />
        ))}
        {trackWidth > 0 &&
          returning.map((row) => (
            <span
              key={row.conversation.id}
              aria-hidden="true"
              title={`${row.customer.name} comes back ${whenFuture(row.conversation.snoozedUntil!, now)}`}
              className="absolute top-[17px] size-3 rounded-full border-[1.5px] border-vesper-border-primary"
              style={{
                left: scaleX(row.conversation.snoozedUntil! - now, span, inner),
              }}
            />
          ))}
        {trackWidth > 0 &&
          placed.map(({ row, x, level }, i) => (
            <Mark
              key={row.conversation.id}
              row={row}
              size={SIZE}
              selected={row.conversation.id === selectedId}
              delay={120 + i * 30}
              animate={animate}
              focusable={false}
              onSelect={onSelect}
              style={{ left: x, top: 3 + level * 14 }}
            />
          ))}
      </div>
      <div className="flex h-vesper-12 items-center">
        {later > 0 && (
          <Typography
            as="span"
            variant="label-xs"
            className="tabular-nums whitespace-nowrap text-vesper-text-tertiary"
            title={`${later} due more than 4 hours from now`}
          >
            +{later}
          </Typography>
        )}
      </div>

      {/* axis */}
      <Typography
        as="span"
        variant="label-xs"
        className={`mt-vesper-1 whitespace-nowrap ${overdue.length ? "text-vesper-text-error" : "text-vesper-text-tertiary"}`}
      >
        {overdue.length} over
      </Typography>
      <div className="relative mt-vesper-1 h-vesper-3" aria-hidden="true">
        <Typography
          as="span"
          variant="label-xs"
          className="absolute left-0 text-vesper-text-secondary"
        >
          Now
        </Typography>
        {trackWidth > 0 &&
          TICKS[4].map((tick) => (
            <Typography
              key={tick.at}
              as="span"
              variant="label-xs"
              className="absolute -translate-x-1/2 tabular-nums whitespace-nowrap text-vesper-text-tertiary"
              style={{ left: SIZE / 2 + scaleX(tick.at, span, inner) }}
            >
              {tick.label}
            </Typography>
          ))}
      </div>
      <span />
    </div>
  );
}

// lanes for Queue health, labeled like a departures board

const PLANS: Plan[] = ["enterprise", "pro", "starter"];
/** label-xs runs about 6.5px a character */
const labelWidth = (text: string) => Math.ceil(text.length * 6.5) + 6;

interface Labeled {
  row: Row;
  x: number;
  level: number;
  label: string | null;
}

/** urgent marks show the customer's name. They take one of two rows, or go unlabeled */
function placeLabeled(
  rows: Row[],
  now: number,
  span: number,
  width: number,
  size: number,
) {
  const ends = [-Infinity, -Infinity];
  const result: Labeled[] = [];
  const sorted = rows.toSorted((a, b) => a.clock!.dueAt - b.clock!.dueAt);
  for (const row of sorted) {
    const x = scaleX(row.clock!.dueAt - now, span, width);
    const text = row.customer.name;
    const end = x + size + 4 + labelWidth(text);
    const level = ends.findIndex((last) => x >= last + 8);
    if (level !== -1 && end <= width + size) {
      ends[level] = end;
      result.push({ row, x, level, label: text });
    } else {
      // no room for a name: the mark alone, on the emptier row
      const fallback = ends[0] <= ends[1] ? 0 : 1;
      ends[fallback] = Math.max(ends[fallback], x + size);
      result.push({ row, x, level: fallback, label: null });
    }
  }
  return result;
}

export function HorizonLanes({
  rows,
  now,
  onSelect,
}: {
  rows: Row[];
  now: number;
  onSelect: (id: string) => void;
}) {
  const span = 8 * HOUR;
  const [trackRef, trackWidth] = useWidth<HTMLDivElement>();
  const animate = useDrawIn();
  const SIZE = 14;
  const inner = Math.max(1, trackWidth - SIZE);
  const ROW_Y = [6, 36];
  const lanes = PLANS.map((plan) => {
    const lane = rows.filter((row) => row.customer.plan === plan && row.clock);
    const overdue = lane.filter((row) => row.clock!.left < 0);
    const inWindow = lane.filter(
      (row) => row.clock!.left >= 0 && row.clock!.left <= span,
    );
    const urgent = inWindow.filter((row) => row.clock!.state !== "ok");
    const calm = inWindow.filter((row) => row.clock!.state === "ok");
    return {
      plan,
      lane,
      overdue,
      later: lane.length - overdue.length - inWindow.length,
      labeled: placeLabeled(urgent, now, span, inner, SIZE),
      ticks: place(calm, now, span, inner, 5, 1),
    };
  });
  // the draw-in numbers the marks lane by lane: the overdue box first, then the
  // track (whose marks show once it has a width)
  const shown = lanes.map(
    ({ overdue, ticks, labeled }) =>
      Math.min(2, overdue.length) +
      (trackWidth > 0 ? ticks.length + labeled.length : 0),
  );
  const starts = shown.map((_, i) =>
    shown.slice(0, i).reduce((sum, count) => sum + count, 0),
  );

  return (
    <div className="grid grid-cols-[7.5rem_9rem_minmax(0,1fr)_2.5rem] items-stretch gap-x-vesper-3 gap-y-vesper-2">
      {/* axis */}
      <span />
      <Typography
        as="span"
        variant="label-xs"
        className="self-end text-vesper-text-tertiary"
      >
        Overdue
      </Typography>
      <div className="relative h-vesper-4" aria-hidden="true">
        <Typography
          as="span"
          variant="label-xs"
          className="absolute bottom-0 left-0 text-vesper-text-secondary"
        >
          Now
        </Typography>
        {trackWidth > 0 &&
          TICKS[8].map((tick) => (
            <Typography
              key={tick.at}
              as="span"
              variant="label-xs"
              className="absolute bottom-0 -translate-x-1/2 tabular-nums whitespace-nowrap text-vesper-text-tertiary"
              style={{ left: SIZE / 2 + scaleX(tick.at, span, inner) }}
            >
              {tick.label}
            </Typography>
          ))}
      </div>
      <Typography
        as="span"
        variant="label-xs"
        className="self-end whitespace-nowrap text-vesper-text-tertiary"
      >
        Later
      </Typography>

      {lanes.map(
        ({ plan, lane, overdue, later, labeled, ticks }, laneIndex) => {
          const start = starts[laneIndex];
          const trackStart = start + Math.min(2, overdue.length);
          return (
            <div key={plan} className="contents">
              <div className="flex flex-col justify-center gap-vesper-1">
                <Typography as="span" variant="label-md">
                  {PLAN_LABEL[plan]}
                </Typography>
                <Typography
                  as="span"
                  variant="label-xs"
                  className="text-vesper-text-tertiary"
                >
                  {targetLabel(TARGET[plan])} target · {lane.length} waiting
                </Typography>
              </div>
              <div className="relative h-vesper-14 rounded-vesper-1 border border-dashed border-vesper-border-secondary">
                {overdue.slice(0, 2).map((row, i) => (
                  <div
                    key={row.conversation.id}
                    className="absolute right-vesper-2 left-vesper-2 flex items-center gap-vesper-1"
                    style={{ top: ROW_Y[i] }}
                  >
                    <Mark
                      row={row}
                      size={SIZE}
                      delay={(start + i) * 30}
                      animate={animate}
                      focusable
                      onSelect={onSelect}
                      style={{ position: "relative" }}
                    />
                    <Typography
                      as="span"
                      variant="label-xs"
                      className="truncate text-vesper-text-primary"
                    >
                      {row.customer.name}
                    </Typography>
                  </div>
                ))}
                {overdue.length > 2 && (
                  <Typography
                    as="span"
                    variant="label-xs"
                    className="absolute right-vesper-2 bottom-vesper-1 text-vesper-text-error"
                  >
                    +{overdue.length - 2}
                  </Typography>
                )}
              </div>
              <div
                ref={laneIndex === 0 ? trackRef : undefined}
                className="horizon-track relative h-vesper-14 rounded-vesper-1 border border-vesper-border-tertiary"
              >
                <span
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 left-0 w-px bg-vesper-border-primary"
                />
                {laneIndex === 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -left-[3px] -top-[3px] size-1.5 rounded-full bg-vesper-background-accent-base"
                  >
                    <span className="now-pulse absolute inset-0 rounded-full bg-vesper-background-accent-base" />
                  </span>
                )}
                {trackWidth > 0 &&
                  TICKS[8].map((tick) => (
                    <span
                      key={tick.at}
                      aria-hidden="true"
                      className={`absolute top-0 bottom-0 w-px ${tick.at < HOUR ? "border-l border-dashed border-vesper-border-tertiary" : "bg-vesper-border-tertiary"}`}
                      style={{ left: SIZE / 2 + scaleX(tick.at, span, inner) }}
                    />
                  ))}
                {trackWidth > 0 &&
                  ticks.map(({ row, x }, i) => (
                    <Mark
                      key={row.conversation.id}
                      row={row}
                      size={SIZE}
                      delay={120 + (trackStart + i) * 25}
                      animate={animate}
                      focusable
                      onSelect={onSelect}
                      style={{ left: x, top: 21 }}
                    />
                  ))}
                {trackWidth > 0 &&
                  labeled.map(({ row, x, level, label }, i) => (
                    <div
                      key={row.conversation.id}
                      className="absolute flex items-center gap-vesper-1"
                      style={{ left: x, top: ROW_Y[level] }}
                    >
                      <Mark
                        row={row}
                        size={SIZE}
                        delay={120 + (trackStart + ticks.length + i) * 25}
                        animate={animate}
                        focusable
                        onSelect={onSelect}
                        style={{ position: "relative" }}
                      />
                      {label && (
                        <Typography
                          as="span"
                          variant="label-xs"
                          className="whitespace-nowrap text-vesper-text-primary"
                          aria-hidden="true"
                        >
                          {label}
                        </Typography>
                      )}
                    </div>
                  ))}
              </div>
              <div className="flex items-center">
                <Typography
                  as="span"
                  variant="label-sm"
                  className={`tabular-nums ${later ? "text-vesper-text-secondary" : "text-vesper-text-tertiary"}`}
                >
                  {later ? `+${later}` : "—"}
                </Typography>
              </div>
            </div>
          );
        },
      )}
    </div>
  );
}
