import { useId, useMemo, useState } from "react";

import { Typography } from "@tenstorrent/vesper/typography";

import { dateNumberOfDay, dayOf, formatDay, formatMonth } from "../lib/clock";
import { useElementWidth } from "../lib/hooks";
import {
  type CareEvent,
  type Condition,
  type Garden,
  type Plant,
  CONDITION_LABEL,
  SEASON_LABEL,
  dueAfter,
  intervalFor,
  seasonOf,
  waterDays,
  waterLeftOn,
} from "../lib/model";

const BACK = 84; // 12 weeks of history

const TOP = 20; // room for season labels
const WATER_H = 92;
const CARE_Y = TOP + WATER_H + 36;
const COND_TOP = CARE_Y + 40;
const COND_STEP = 16;
const AXIS_Y = COND_TOP + COND_STEP * 2 + 28;
const HEIGHT = AXIS_Y + 4;

const CONDITION_ROW: Record<Condition, number> = {
  thriving: 0,
  okay: 1,
  struggling: 2,
};
const LABEL = {
  fill: "var(--vesper-color-text-tertiary)",
  font: "400 11px var(--vesper-font-sans)",
} as const;
const HALO = {
  stroke: "var(--vesper-color-background-primary)",
  strokeWidth: 3,
  paintOrder: "stroke",
} as const;
const NEUTRAL = "var(--vesper-color-stone-600)";
const AMBER = "var(--vesper-color-background-warning-base)";

type Mark = { key: string; text: string };

function lateness(late: number) {
  if (late > 0) return `${late} ${late === 1 ? "day" : "days"} late`;
  if (late < 0) return `${-late} ${late === -1 ? "day" : "days"} early`;
  return "on time";
}

/** Rough width of an 11px label, for keeping labels apart. */
const textWidth = (text: string) => text.length * 6.2;

/**
 * Draws a plant's watering history as the water left over the last 12 weeks
 * (each jump is a watering), with dry days hatched in amber and the days ahead
 * projected as a dashed line to the due day. It looks ahead one full interval
 * plus 3 days, so that a watering never rescales it. Feeds (circles) and
 * repots (squares) sit on a lane below, and condition check-ins from notes on
 * a lane of their own.
 */
export function HistoryChart({
  plant,
  garden,
  day,
}: {
  plant: Plant;
  garden: Garden;
  day: number;
}) {
  const [setRef, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<Mark | null>(null);
  const hatchId = useId().replace(/:/g, "");
  const ahead = Math.min(28, intervalFor(plant, seasonOf(day)) + 3);

  const data = useMemo(() => {
    const from = day - BACK;
    const to = day + ahead;
    const watered = [...new Set(waterDays(garden.events, plant.id))];
    // water left at the start of each day, and whether it was watered that day
    const points: { day: number; before: number; after: number }[] = [];
    for (let d = from; d <= day; d++) {
      const prior = watered.filter((w) => w < d);
      const last = prior.length ? prior[prior.length - 1] : null;
      const before = last === null ? 0 : waterLeftOn(plant, last, d);
      points.push({ day: d, before, after: watered.includes(d) ? 1 : before });
    }
    // dry spells: days past due before the next watering (or today)
    const dry: { from: number; to: number }[] = [];
    watered.forEach((w, i) => {
      const due = dueAfter(plant, w);
      const end = i + 1 < watered.length ? watered[i + 1] : day + 1;
      // the current spell ends at today's line: past it, the chart is projection
      if (due < end && end > from)
        dry.push({ from: Math.max(due, from), to: Math.min(end, day) });
    });
    const lastWatered = watered.findLast((w) => w <= day) ?? null;
    const due = lastWatered === null ? day : dueAfter(plant, lastWatered);
    const waterings = watered
      .map((w, i) => ({
        day: w,
        late: i === 0 ? null : w - dueAfter(plant, watered[i - 1]),
      }))
      .filter((w) => w.day >= from && w.day <= day);
    const care = garden.events
      .filter(
        (e): e is CareEvent => e.plantId === plant.id && e.kind !== "water",
      )
      .map((e) => ({ ...e, day: dayOf(new Date(e.at)) }))
      .filter((e) => e.day >= from && e.day <= day);
    const checks = garden.notes
      .filter((n) => n.plantId === plant.id && n.condition)
      .map((n) => ({ day: dayOf(new Date(n.at)), condition: n.condition! }))
      .toSorted((a, b) => a.day - b.day);
    const carried = checks.findLast((c) => c.day < from) ?? null;
    const inRange = checks.filter((c) => c.day >= from && c.day <= day);
    const seasons: { day: number; label: string }[] = [];
    for (let d = from + 1; d <= to; d++) {
      if (seasonOf(d) !== seasonOf(d - 1))
        seasons.push({ day: d, label: SEASON_LABEL[seasonOf(d)] });
    }
    const months: number[] = [];
    for (let d = from; d <= to; d++)
      if (dateNumberOfDay(d) === 1) months.push(d);
    const late = waterings.filter((w) => w.late !== null && w.late > 0).length;
    return {
      from,
      to,
      points,
      dry,
      due,
      lastWatered,
      waterings,
      care,
      carried,
      inRange,
      seasons,
      months,
      late,
    };
  }, [plant, garden, day, ahead]);

  const { from, to } = data;
  const plotW = Math.max(0, width);
  const x = (d: number) => ((d - from) / (to - from)) * plotW;
  const y = (left: number) => TOP + (1 - left) * WATER_H;
  const condY = (c: Condition) => COND_TOP + CONDITION_ROW[c] * COND_STEP;
  // a mark's hit area, kept inside the plot
  const hit = (cx: number, half: number) => {
    const left = Math.max(0, cx - half);
    return { x: left, width: Math.min(plotW, cx + half) - left };
  };

  // the water line: drains day by day, jumps to full on a watering day
  let line = "";
  data.points.forEach((p, i) => {
    line += `${i ? "L" : "M"}${x(p.day).toFixed(1)},${y(p.before).toFixed(1)}`;
    if (p.after !== p.before)
      line += `L${x(p.day).toFixed(1)},${y(p.after).toFixed(1)}`;
  });
  const leftToday = data.points.at(-1)!.after;
  const area = `${line}L${x(day).toFixed(1)},${y(0)}L${x(from)},${y(0)}Z`;
  const projectionEnd = Math.min(data.due, to);
  const projectionLeft =
    data.due > to && data.lastWatered !== null
      ? waterLeftOn(plant, data.lastWatered, to)
      : 0;

  // condition steps, carried in from before the range; a level's segment is amber while struggling
  const steps: { day: number; condition: Condition }[] = [
    ...(data.carried ? [{ day: from, condition: data.carried.condition }] : []),
    ...data.inRange,
  ];
  const segments = steps.map((s, i) => ({
    from: s.day,
    to: i + 1 < steps.length ? steps[i + 1].day : day,
    condition: s.condition,
  }));

  // labels on the axis row: "Today" wins, months that would touch it drop out
  const todaySpan = [x(day) - 16, x(day) + 16];
  const monthLabels = data.months.filter((m) => {
    const a = x(m);
    const b = a + textWidth(formatMonth(m));
    return b < plotW && (b < todaySpan[0] - 4 || a > todaySpan[1] + 4);
  });

  const summary = `${data.waterings.length} ${data.waterings.length === 1 ? "watering" : "waterings"} in 12 weeks${data.late ? `, ${data.late} late` : ""}`;
  const show = (mark: Mark) => () => setActive(mark);
  const hide = () => setActive(null);
  const markProps = (mark: Mark) => ({
    className: "mark-button",
    tabIndex: 0,
    role: "button" as const,
    "aria-label": mark.text,
    onMouseEnter: show(mark),
    onMouseLeave: hide,
    onFocus: show(mark),
    onBlur: hide,
    onClick: show(mark),
  });

  return (
    <figure className="m-0">
      <figcaption className="flex min-h-vesper-6 items-center">
        <Typography
          as="span"
          variant="label-sm"
          className="truncate whitespace-nowrap text-vesper-text-secondary"
          aria-live="polite"
        >
          {active ? active.text : summary}
        </Typography>
      </figcaption>
      <div ref={setRef} className="mt-vesper-2 w-full">
        {plotW > 0 && (
          <svg
            width={plotW}
            height={HEIGHT}
            // the chart is one SVG, named as a group of focusable marks (a
            // fieldset would announce a form)
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
            role="group"
            aria-label={`Watering history for ${plant.name}`}
            className="block overflow-visible"
          >
            <defs>
              <pattern
                id={hatchId}
                width="4"
                height="4"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width="1.5" height="4" style={{ fill: AMBER }} />
              </pattern>
            </defs>

            {/* season starts: the label is right of its line, or left of it near the edge */}
            {data.seasons.map((s) => {
              const right = x(s.day) + 4 + textWidth(s.label) < plotW;
              return (
                <g key={s.day}>
                  <line
                    x1={x(s.day)}
                    x2={x(s.day)}
                    y1={TOP - 14}
                    y2={y(0)}
                    style={{ stroke: "var(--vesper-color-border-secondary)" }}
                  />
                  <text
                    x={right ? x(s.day) + 4 : x(s.day) - 4}
                    y={TOP - 6}
                    textAnchor={right ? "start" : "end"}
                    style={LABEL}
                  >
                    {s.label}
                  </text>
                </g>
              );
            })}
            {/* today */}
            <line
              x1={x(day)}
              x2={x(day)}
              y1={TOP - 4}
              y2={AXIS_Y - 12}
              style={{ stroke: "var(--vesper-color-border-primary)" }}
            />

            {/* water left */}
            <line
              x1={0}
              x2={plotW}
              y1={y(0)}
              y2={y(0)}
              style={{ stroke: "var(--vesper-color-border-secondary)" }}
            />
            <path
              d={area}
              style={{ fill: "var(--vesper-color-tint-neutral-200)" }}
            />
            {data.dry.map((spell) => (
              <rect
                key={spell.from}
                x={x(spell.from)}
                y={y(0) - 10}
                width={Math.max(2, x(spell.to) - x(spell.from))}
                height={10}
                style={{ fill: `url(#${hatchId})` }}
              />
            ))}
            <path
              d={line}
              style={{
                fill: "none",
                stroke: NEUTRAL,
                strokeWidth: 1.5,
                strokeLinejoin: "bevel",
              }}
            />
            {data.due > day && (
              <path
                d={`M${x(day)},${y(leftToday)}L${x(projectionEnd)},${y(projectionLeft)}`}
                style={{
                  fill: "none",
                  stroke: NEUTRAL,
                  strokeWidth: 1.5,
                  strokeDasharray: "3 3",
                }}
              />
            )}
            {data.due <= to && (
              <g>
                <circle
                  cx={x(data.due)}
                  cy={y(0)}
                  r={3}
                  style={{
                    fill: "var(--vesper-color-background-primary)",
                    stroke: NEUTRAL,
                    strokeWidth: 1.5,
                  }}
                />
                {data.due > day && (
                  <text
                    x={
                      x(data.due) + 6 + 22 < plotW
                        ? x(data.due) + 6
                        : x(data.due) - 6
                    }
                    y={y(0) + 13}
                    textAnchor={x(data.due) + 6 + 22 < plotW ? "start" : "end"}
                    style={{
                      fill: "var(--vesper-color-text-secondary)",
                      font: "500 11px var(--vesper-font-sans)",
                    }}
                  >
                    Due
                  </text>
                )}
              </g>
            )}
            {data.waterings.map((w) => {
              const mark = {
                key: `w${w.day}`,
                text: `Watered ${formatDay(w.day)}${w.late === null ? "" : `, ${lateness(w.late)}`}`,
              };
              return (
                <g key={mark.key} {...markProps(mark)}>
                  <rect
                    {...hit(x(w.day), 9)}
                    y={TOP}
                    height={WATER_H}
                    style={{ fill: "transparent" }}
                  />
                  <rect
                    className="mark-focus"
                    x={x(w.day) - 3}
                    y={TOP - 2}
                    width={6}
                    height={WATER_H + 4}
                    rx={2}
                    style={{
                      fill: "none",
                      stroke:
                        active?.key === mark.key
                          ? "var(--vesper-color-border-strong)"
                          : "none",
                      strokeWidth: 1,
                    }}
                  />
                </g>
              );
            })}

            {/* feeds and repots */}
            <text x={0} y={CARE_Y - 12} style={LABEL}>
              Fed ● and repotted ■
            </text>
            <line
              x1={0}
              x2={x(day)}
              y1={CARE_Y}
              y2={CARE_Y}
              style={{ stroke: "var(--vesper-color-border-tertiary)" }}
            />
            {data.care.map((event) => {
              const mark = {
                key: event.id,
                text: `${event.kind === "feed" ? "Fed" : "Repotted"} ${formatDay(event.day)}`,
              };
              const ring =
                active?.key === mark.key
                  ? "var(--vesper-color-border-strong)"
                  : "var(--vesper-color-background-primary)";
              return (
                <g key={event.id} {...markProps(mark)}>
                  <rect
                    {...hit(x(event.day), 10)}
                    y={CARE_Y - 10}
                    height={20}
                    style={{ fill: "transparent" }}
                  />
                  {event.kind === "feed" ? (
                    <circle
                      className="mark-focus"
                      cx={x(event.day)}
                      cy={CARE_Y}
                      r={4}
                      style={{ fill: NEUTRAL, stroke: ring, strokeWidth: 1.5 }}
                    />
                  ) : (
                    <rect
                      className="mark-focus"
                      x={x(event.day) - 4}
                      y={CARE_Y - 4}
                      width={8}
                      height={8}
                      style={{ fill: NEUTRAL, stroke: ring, strokeWidth: 1.5 }}
                    />
                  )}
                </g>
              );
            })}

            {/* condition, from notes */}
            <text x={0} y={COND_TOP - 16} style={LABEL}>
              How it’s doing, from notes
            </text>
            {(["thriving", "okay", "struggling"] as const).map((c) => (
              <line
                key={c}
                x1={0}
                x2={x(day)}
                y1={condY(c)}
                y2={condY(c)}
                style={{ stroke: "var(--vesper-color-border-tertiary)" }}
              />
            ))}
            {segments.map((seg, i) => (
              <g key={`${seg.from}-${i}`}>
                {i > 0 && (
                  <line
                    x1={x(seg.from)}
                    x2={x(seg.from)}
                    y1={condY(segments[i - 1].condition)}
                    y2={condY(seg.condition)}
                    style={{
                      stroke: "var(--vesper-color-stone-500)",
                      strokeWidth: 1.5,
                    }}
                  />
                )}
                <line
                  x1={x(seg.from)}
                  x2={x(seg.to)}
                  y1={condY(seg.condition)}
                  y2={condY(seg.condition)}
                  style={{
                    stroke:
                      seg.condition === "struggling"
                        ? AMBER
                        : "var(--vesper-color-stone-500)",
                    strokeWidth: 1.5,
                  }}
                />
              </g>
            ))}
            {(["thriving", "okay", "struggling"] as const).map((c) => (
              <text
                key={c}
                x={0}
                y={condY(c) + 4}
                style={{ ...LABEL, ...HALO }}
              >
                {CONDITION_LABEL[c]}
              </text>
            ))}
            {data.inRange.map((check, i) => {
              const mark = {
                key: `c${check.day}-${i}`,
                text: `${CONDITION_LABEL[check.condition]}, ${formatDay(check.day)}`,
              };
              const ring =
                active?.key === mark.key
                  ? "var(--vesper-color-border-strong)"
                  : "var(--vesper-color-background-primary)";
              return (
                <g key={mark.key} {...markProps(mark)}>
                  <rect
                    {...hit(x(check.day), 10)}
                    y={condY(check.condition) - 10}
                    height={20}
                    style={{ fill: "transparent" }}
                  />
                  <circle
                    className="mark-focus"
                    cx={x(check.day)}
                    cy={condY(check.condition)}
                    r={4}
                    style={{
                      fill: check.condition === "struggling" ? AMBER : NEUTRAL,
                      stroke: ring,
                      strokeWidth: 1.5,
                    }}
                  />
                </g>
              );
            })}

            {/* axis row: months and today */}
            {monthLabels.map((m) => (
              <g key={m}>
                <line
                  x1={x(m)}
                  x2={x(m)}
                  y1={AXIS_Y - 14}
                  y2={AXIS_Y - 10}
                  style={{ stroke: "var(--vesper-color-border-primary)" }}
                />
                <text x={x(m)} y={AXIS_Y + 2} style={LABEL}>
                  {formatMonth(m)}
                </text>
              </g>
            ))}
            <text
              x={Math.min(Math.max(x(day), 16), plotW - 16)}
              y={AXIS_Y + 2}
              textAnchor="middle"
              style={{
                fill: "var(--vesper-color-text-secondary)",
                font: "500 11px var(--vesper-font-sans)",
              }}
            >
              Today
            </text>
          </svg>
        )}
      </div>
      <Typography
        variant="copy-xs"
        className="mt-vesper-3 text-vesper-text-tertiary"
      >
        Line: water left in the pot, refilled at each watering. Hatched: dry
        days past due. Dashed: the days until it’s due.
      </Typography>
    </figure>
  );
}
