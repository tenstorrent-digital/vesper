import type { ReactNode } from "react";

import { Typography } from "@tenstorrent/vesper/typography";

import { DAY } from "../lib/data";
import { day, dayTime, int, money0 } from "../lib/format";
import { CYCLE_DAYS, whenReaches, type Usage } from "../lib/usage";

/**
 * Fourteen days of requests as tiny bars, on one linear scale shared by every
 * row, so keys compare. Today's bar is darker. Idle days are a baseline tick.
 */
export function Activity({
  values,
  max,
  label,
  now,
}: {
  values: number[];
  max: number;
  label: string;
  now: number;
}) {
  const w = 4;
  const gap = 2;
  const h = 18;
  const scale = (v: number) => (v <= 0 ? 1 : Math.max(4, (v / max) * h));
  const width = values.length * (w + gap) - gap;
  return (
    <svg
      width={width}
      height={h}
      viewBox={`0 0 ${width} ${h}`}
      // an inline drawing can't be an <img>: role="img" names it as one image
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="img"
      aria-label={label}
      className="shrink-0"
    >
      {values.map((v, i) => {
        const bh = scale(v);
        const today = i === values.length - 1;
        return (
          <rect
            key={i}
            x={i * (w + gap)}
            y={h - bh}
            width={w}
            height={bh}
            rx={v === 0 ? 0 : 1}
            style={{
              fill:
                v === 0
                  ? "var(--vesper-color-border-secondary)"
                  : today
                    ? "var(--vesper-color-icon-primary)"
                    : "var(--vesper-color-icon-secondary)",
            }}
          >
            <title>{`${day(now - (values.length - 1 - i) * DAY)}: ${int(v)} requests`}</title>
          </rect>
        );
      })}
    </svg>
  );
}

const NO_MARKS: number[] = [];

/** usage against a limit; turns amber at 85% and red at 95%, with tick marks for thresholds */
export function Meter({
  value,
  max,
  projected,
  marks = NO_MARKS,
  size = "md",
}: {
  value: number;
  max: number;
  projected?: number;
  marks?: number[];
  size?: "md" | "lg";
}) {
  const share = Math.min(1, value / max);
  const proj = projected === undefined ? 0 : Math.min(1, projected / max);
  const fill =
    share >= 0.95
      ? "--vesper-color-background-error-base"
      : share >= 0.85
        ? "--vesper-color-background-warning-base"
        : "--vesper-color-text-secondary";
  return (
    <div
      className={`relative ${size === "lg" ? "h-vesper-3" : "h-vesper-2"} rounded-vesper-1 bg-vesper-tint-neutral-300`}
      aria-hidden="true"
    >
      {projected !== undefined && proj > share && (
        <div
          className="absolute inset-y-0 left-0 rounded-vesper-1"
          style={{
            width: `${proj * 100}%`,
            background:
              "color-mix(in oklab, var(--vesper-color-text-secondary) 28%, transparent)",
          }}
        />
      )}
      <div
        className="absolute inset-y-0 left-0 rounded-vesper-1"
        style={{ width: `${share * 100}%`, background: `var(${fill})` }}
      />
      {marks.map((mark) => (
        <span
          key={mark}
          className="absolute -top-vesper-1 -bottom-vesper-1 w-px bg-vesper-border-strong"
          style={{ left: `${(mark / max) * 100}%` }}
        />
      ))}
    </div>
  );
}

// a day of the cycle as a left offset across the chart
const px = (d: number) => `${(d / CYCLE_DAYS) * 100}%`;

/**
 * The billing cycle as a chart of cumulative spend to now, with last cycle as a
 * ghost line and a dashed projection to the end of the cycle. Lines mark the
 * alert thresholds and the hard limit, with the days each threshold was or will
 * be crossed. Paths are drawn in a stretched SVG. Dots and labels are HTML on
 * top so they never distort.
 */
export function SpendChart({
  usage,
  thresholds,
  previewing = false,
}: {
  usage: Usage;
  thresholds: number[];
  /** the limit shown isn't saved yet: alerts spend already passed would fire on save */
  previewing?: boolean;
}) {
  const limit = usage.limit;
  const top = Math.max(
    limit * 1.1,
    usage.projected * 1.04,
    usage.lastCycle[CYCLE_DAYS - 1] * 1.04,
  );
  const W = 1000;
  const H = 200;
  const x = (d: number) => (d / CYCLE_DAYS) * W;
  const y = (v: number) => H - (v / top) * H;
  const py = (v: number) => `${(1 - v / top) * 100}%`;

  const points: [number, number][] = [[0, usage.fee]];
  usage.cumulative.forEach((v, i) => {
    points.push([i === usage.cumulative.length - 1 ? usage.elapsed : i + 1, v]);
  });
  const path = (pts: [number, number][]) =>
    pts
      .map(
        ([d, v], i) => `${i ? "L" : "M"}${x(d).toFixed(1)},${y(v).toFixed(1)}`,
      )
      .join("");
  const line = path(points);
  const area = `${line}L${x(usage.elapsed)},${H}L0,${H}Z`;
  const ghost = path([
    [0, usage.fee],
    ...usage.lastCycle.map((v, i) => [i + 1, v] as [number, number]),
  ]);

  const now = points[points.length - 1];
  const cross = usage.crossesLimitAt;
  const crossFuture =
    cross !== null && cross > usage.elapsed && cross <= CYCLE_DAYS;
  const projEnd: [number, number] = [CYCLE_DAYS, usage.projected];
  const atCross: [number, number] | null = crossFuture ? [cross, limit] : null;

  // where each alert threshold was or will be crossed
  const marks = thresholds
    .filter((pct) => pct < 100)
    .map((pct) => {
      const amount = (limit * pct) / 100;
      const when = whenReaches(usage, amount);
      return when ? { pct, amount, ...when } : null;
    })
    .filter((m) => m !== null);

  const ticks = [0, 10, 20, CYCLE_DAYS];

  return (
    <div className="flex flex-col gap-vesper-2">
      <div className="relative h-[13rem] sm:h-[15rem] lg:h-[17.5rem]">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
          // an inline drawing can't be an <img>: role="img" names it as one image
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
          role="img"
          aria-label={`Spend this cycle: ${money0(usage.spent)} so far, ${money0(usage.projected)} projected, against a ${money0(limit)} limit`}
        >
          <defs>
            <linearGradient id="spend-fill" x1="0" x2="0" y1="0" y2="1">
              <stop
                offset="0"
                style={{
                  stopColor: "var(--vesper-color-icon-secondary)",
                  stopOpacity: 0.16,
                }}
              />
              <stop
                offset="1"
                style={{
                  stopColor: "var(--vesper-color-icon-secondary)",
                  stopOpacity: 0.02,
                }}
              />
            </linearGradient>
          </defs>
          {/* the rest of the cycle */}
          <rect
            x={x(usage.elapsed)}
            y={0}
            width={Math.max(0, W - x(usage.elapsed))}
            height={H}
            style={{ fill: "var(--vesper-color-tint-neutral-100)" }}
          />
          {thresholds.map((pct) => (
            <line
              key={pct}
              x1={0}
              x2={W}
              y1={y((limit * pct) / 100)}
              y2={y((limit * pct) / 100)}
              vectorEffect="non-scaling-stroke"
              style={{
                stroke:
                  pct >= 100
                    ? "var(--vesper-color-border-strong)"
                    : "var(--vesper-color-border-secondary)",
                strokeWidth: 1,
                strokeDasharray: pct >= 100 ? undefined : "3 4",
              }}
            />
          ))}
          <line
            x1={0}
            x2={W}
            y1={H}
            y2={H}
            vectorEffect="non-scaling-stroke"
            style={{
              stroke: "var(--vesper-color-border-secondary)",
              strokeWidth: 1,
            }}
          />
          {/* last cycle */}
          <path
            d={ghost}
            vectorEffect="non-scaling-stroke"
            style={{
              fill: "none",
              stroke: "var(--vesper-color-border-primary)",
              strokeWidth: 1,
              strokeLinejoin: "round",
            }}
          />
          <path d={area} style={{ fill: "url(#spend-fill)" }} />
          <path
            d={line}
            vectorEffect="non-scaling-stroke"
            style={{
              fill: "none",
              stroke: "var(--vesper-color-icon-primary)",
              strokeWidth: 2,
              strokeLinejoin: "round",
            }}
          />
          {/* projection: from now to the limit, where requests pause */}
          <path
            d={`M${x(now[0])},${y(now[1])}L${x((atCross ?? projEnd)[0])},${y((atCross ?? projEnd)[1])}`}
            vectorEffect="non-scaling-stroke"
            style={{
              fill: "none",
              stroke: atCross
                ? "var(--vesper-color-icon-warning)"
                : "var(--vesper-color-icon-secondary)",
              strokeWidth: 1.5,
              strokeDasharray: "4 4",
            }}
          />
          <line
            x1={x(usage.elapsed)}
            x2={x(usage.elapsed)}
            y1={0}
            y2={H}
            vectorEffect="non-scaling-stroke"
            style={{
              stroke: "var(--vesper-color-border-primary)",
              strokeWidth: 1,
            }}
          />
        </svg>

        {/* the outage: from the limit crossing to the end of the cycle, requests are paused */}
        {crossFuture && (
          <div
            className="absolute right-0 bottom-0 border-l border-dashed border-vesper-icon-warning"
            style={{
              left: px(cross),
              top: py(limit),
              background:
                "repeating-linear-gradient(135deg, color-mix(in oklab, var(--vesper-color-icon-warning) 45%, transparent) 0 1px, transparent 1px 6px)",
            }}
          >
            {CYCLE_DAYS - cross >= 0.6 && (
              <Typography
                as="span"
                variant="label-xs-bold"
                className="absolute top-vesper-2 right-vesper-1 hidden rounded-vesper-half bg-vesper-background-primary px-vesper-1 py-vesper-half whitespace-nowrap text-vesper-text-warning sm:block"
              >
                Paused ~{Math.round((CYCLE_DAYS - cross) * 24)}&nbsp;h
              </Typography>
            )}
          </div>
        )}

        {/* threshold labels at the left end of their lines */}
        {thresholds.map((pct) => {
          const amount = (limit * pct) / 100;
          return (
            <Typography
              key={pct}
              as="span"
              variant="label-xs"
              className={`absolute left-0 -translate-y-[calc(100%+4px)] whitespace-nowrap tabular-nums ${
                pct >= 100
                  ? "text-vesper-text-secondary"
                  : "text-vesper-text-tertiary"
              }`}
              style={{ top: py(amount) }}
            >
              {pct >= 100
                ? `Limit ${money0(amount)}`
                : `${pct}% alert · ${money0(amount)}`}
            </Typography>
          );
        })}

        {/* alert crossings: the same ring for sent and expected */}
        {marks.map((m) => (
          <span key={m.pct}>
            <span
              className="absolute size-vesper-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-vesper-icon-secondary bg-vesper-background-primary"
              style={{ left: px(m.d), top: py(m.amount) }}
            />
            <Typography
              as="span"
              variant="label-xs"
              className={`absolute translate-y-vesper-1 whitespace-nowrap tabular-nums text-vesper-text-secondary ${
                m.d > CYCLE_DAYS * 0.8
                  ? "-translate-x-[calc(100%+8px)]"
                  : "translate-x-vesper-2"
              }`}
              style={{ left: px(m.d), top: py(m.amount) }}
            >
              {m.past
                ? previewing
                  ? "Fires when you save"
                  : `Sent ${day(usage.cycleStart + m.d * DAY)}`
                : `~${day(usage.cycleStart + m.d * DAY)}`}
            </Typography>
          </span>
        ))}

        {crossFuture && (
          <span
            className="absolute size-vesper-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-vesper-background-primary bg-vesper-icon-warning"
            style={{ left: px(cross), top: py(limit) }}
            title={`Pauses ~${dayTime(usage.cycleStart + cross * DAY)}`}
          />
        )}

        <span
          className="live-dot absolute size-vesper-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-vesper-background-primary bg-vesper-icon-primary"
          style={{ left: px(now[0]), top: py(now[1]) }}
        />
      </div>
      <div className="relative h-vesper-4">
        {ticks.map((d) => (
          <Typography
            key={d}
            as="span"
            variant="label-xs"
            className={`absolute top-0 whitespace-nowrap tabular-nums text-vesper-text-tertiary ${
              d === 0
                ? ""
                : d === CYCLE_DAYS
                  ? "-translate-x-full"
                  : "-translate-x-1/2"
            } ${Math.abs(d - usage.elapsed) < 3 ? "invisible" : ""}`}
            style={{ left: px(d) }}
          >
            {day(usage.cycleStart + d * DAY - (d === CYCLE_DAYS ? DAY : 0))}
          </Typography>
        ))}
        <Typography
          as="span"
          variant="label-xs-bold"
          className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-vesper-text-primary"
          style={{ left: px(usage.elapsed) }}
        >
          Today
        </Typography>
      </div>
      <div className="flex flex-wrap items-center gap-x-vesper-4 gap-y-vesper-1">
        <Legend
          swatch={<span className="h-0.5 w-vesper-4 bg-vesper-icon-primary" />}
          text="This cycle"
        />
        <Legend
          swatch={
            <span className="w-vesper-4 border-t-[1.5px] border-dashed border-vesper-icon-secondary" />
          }
          text="Projected"
        />
        <Legend
          swatch={<span className="h-px w-vesper-4 bg-vesper-border-primary" />}
          text="Last cycle"
        />
      </div>
    </div>
  );
}

function Legend({ swatch, text }: { swatch: ReactNode; text: string }) {
  return (
    <span className="inline-flex items-center gap-vesper-2">
      {swatch}
      <Typography
        as="span"
        variant="label-xs"
        className="text-vesper-text-tertiary"
      >
        {text}
      </Typography>
    </span>
  );
}

/** spend split into parts, each with its categorical color */
export function SplitBar({
  parts,
}: {
  parts: { id: string; share: number; color: string }[];
}) {
  return (
    <div
      className="flex h-vesper-2 gap-px overflow-hidden rounded-vesper-1 bg-vesper-tint-neutral-200"
      aria-hidden="true"
    >
      {parts.map((p) => (
        <span
          key={p.id}
          style={{ width: `${p.share * 100}%`, background: p.color }}
        />
      ))}
    </div>
  );
}
