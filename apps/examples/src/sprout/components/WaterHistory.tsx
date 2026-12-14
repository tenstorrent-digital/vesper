import { useId, useState, type ReactNode } from "react";

import { Typography } from "@tenstorrent/vesper/typography";

import {
  eventsFor,
  HEALTH,
  moistureHistory,
  waterStatus,
  type CareEvent,
  type Health,
  type Hemisphere,
  type Note,
  type Plant,
} from "../lib/care";
import { addDays, dayDiff, format, startOfDay } from "../lib/clock";
import { useWidth } from "../lib/hooks";
import { CARE_COLOR } from "./CareIcon";

const LABEL = {
  fontFamily: "var(--vesper-font-sans)",
  fontSize: 12,
  fill: "var(--vesper-color-text-tertiary)",
  fontVariantNumeric: "tabular-nums",
} as const;

const LEVEL: Record<Health, number> = { thriving: 0, okay: 1, struggling: 2 };

type Picked =
  | { kind: "water"; index: number }
  | { kind: "note"; id: string }
  | null;

/**
 * The soil's water level over the last eight weeks, drawn as a sawtooth that
 * refills at each watering and falls to empty by the due day. Hatching marks days it sat
 * dry past due; the dashed line is the days ahead, and a due plant shows a
 * ghost of its next cycle that watering turns to water, in place. Health from
 * the notes runs in a labeled lane right under it, on the same time axis, so
 * care and condition line up. The window is fixed per plant, so nothing
 * rescales when it's watered.
 */
export function WaterHistory({
  plant,
  events,
  notes,
  hemisphere,
  at,
}: {
  plant: Plant;
  events: CareEvent[];
  notes: Note[];
  hemisphere: Hemisphere;
  at: Date;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const uid = useId().replace(/:/g, "");
  const hatch = `hatch${uid}`;
  const clip = `clip${uid}`;
  const [picked, setPicked] = useState<Picked>(null);

  const history = moistureHistory(plant, events, at, hemisphere);
  const status = waterStatus(plant, events, at, hemisphere);
  const past = 56;
  const from = -past;
  const to = Math.min(23, status.interval + 2);

  const plantNotes = notes
    .filter((note) => note.plantId === plant.id)
    .map((note) => ({ note, day: dayDiff(new Date(note.at), at) }))
    .filter((entry) => entry.day >= from && entry.day <= 0)
    .toSorted((a, b) => a.day - b.day);
  const healthNotes = plantNotes.flatMap((entry) =>
    entry.note.health ? [{ ...entry, health: entry.note.health }] : [],
  );

  const hasHealth = healthNotes.length > 0;
  const gutter = hasHealth ? 72 : 0;
  const top = 20;
  const chart = 104;
  const bottom = top + chart;
  const ROW = 16;
  const healthTop = bottom + 10;
  const lane = (hasHealth ? healthTop + ROW * 3 : bottom) + 14;
  const axis = lane + 22;
  const height = axis + 4;
  const x = (day: number) =>
    gutter + ((day - from) / (to - from)) * (width - gutter);
  const y = (level: number) => top + (1 - level) * chart;
  const healthY = (health: Health) => healthTop + ROW / 2 + LEVEL[health] * ROW;

  const line = history.points
    .map(
      (point, index) =>
        `${index ? "L" : "M"}${x(point.day).toFixed(1)} ${y(point.level).toFixed(1)}`,
    )
    .join("");
  const first = history.points[0];
  const last = history.points.at(-1);
  const area =
    first && last
      ? `${line}L${x(last.day).toFixed(1)} ${bottom}L${x(first.day).toFixed(1)} ${bottom}Z`
      : "";

  const visible = history.waterings.filter(
    (mark) => mark.day >= from && mark.day <= 0,
  );
  const lateCount = visible.filter((mark) => mark.lateBy > 0).length;

  const care = [
    ...eventsFor(events, plant.id, "feed").map((event) => ({
      kind: "feed" as const,
      day: dayDiff(new Date(event.at), at),
      id: event.id,
    })),
    ...eventsFor(events, plant.id, "repot").map((event) => ({
      kind: "repot" as const,
      day: dayDiff(new Date(event.at), at),
      id: event.id,
    })),
  ].filter((mark) => mark.day >= from && mark.day <= 0);
  const kinds = new Set(care.map((mark) => mark.kind));
  const untagged = plantNotes.filter((entry) => !entry.note.health);

  // the health step line: flat until the next note, then a step to its level
  const steps = healthNotes
    .map((entry, index) => {
      const health = entry.health;
      const next = healthNotes[index + 1];
      const end = next ? x(next.day) : x(0);
      return `${index ? "L" : "M"}${x(entry.day).toFixed(1)} ${healthY(health)}H${end.toFixed(1)}${next ? `V${healthY(next.health)}` : ""}`;
    })
    .join("");

  // date ticks every two weeks back from today
  const ticks = [];
  for (let day = -14; day >= from + 3; day -= 14) ticks.push(day);
  const due = status.daysLeft;
  // a weekday only within the coming week, a date after that
  const dueDate = addDays(startOfDay(at), due);
  const dueLabel = `Due ${due <= 6 ? format.weekdayShort(dueDate) : format.monthDay(dueDate)}`;

  let readout: ReactNode = (
    <>
      {`${visible.length} waterings in ${past / 7} weeks`}
      {lateCount > 0 ? (
        <span className="text-vesper-text-warning">{` · ${lateCount} late`}</span>
      ) : (
        " · none late"
      )}
    </>
  );
  if (picked?.kind === "water" && visible[picked.index]) {
    const mark = visible[picked.index];
    readout = (
      <>
        {`Watered ${format.monthDay(new Date(mark.event.at))}`}
        {mark.lateBy > 0 ? (
          <span className="text-vesper-text-warning">{` · ${format.days(mark.lateBy)} late`}</span>
        ) : (
          " · on time"
        )}
      </>
    );
  } else if (picked?.kind === "note") {
    const entry = plantNotes.find((item) => item.note.id === picked.id);
    if (entry) {
      readout = (
        <>
          {format.monthDay(new Date(entry.note.at))}
          {entry.note.health &&
            ` · ${HEALTH.find((item) => item.value === entry.note.health)?.label}`}
          {` · ${entry.note.text}`}
        </>
      );
    }
  }

  return (
    <div className="flex flex-col gap-vesper-3">
      <Typography
        variant="label-sm"
        className="min-h-[1em] truncate whitespace-nowrap text-vesper-text-secondary"
        aria-live="polite"
      >
        {readout}
      </Typography>

      <div ref={ref} className="w-full" onPointerLeave={() => setPicked(null)}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            // an inline drawing can't be an <img>: role="img" names it as one image
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
            role="img"
            aria-label={`Water level over the last ${past / 7} weeks. ${visible.length} waterings, ${lateCount} late.`}
            style={{ display: "block", overflow: "visible" }}
          >
            <defs>
              <pattern
                id={hatch}
                width="4"
                height="4"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect
                  width="1.5"
                  height="4"
                  style={{
                    fill: "var(--vesper-color-background-warning-base)",
                  }}
                />
              </pattern>
              <clipPath id={clip}>
                <rect
                  x={gutter}
                  y="0"
                  width={Math.max(0, x(0) - gutter)}
                  height={height}
                />
              </clipPath>
            </defs>

            <line
              x1={gutter}
              x2={width}
              y1={bottom}
              y2={bottom}
              style={{ stroke: "var(--vesper-color-border-secondary)" }}
            />

            <g clipPath={`url(#${clip})`}>
              <path
                d={area}
                style={{ fill: "var(--sprout-water-soft)", opacity: 0.35 }}
              />
              <path
                d={line}
                style={{
                  fill: "none",
                  stroke: "var(--sprout-water)",
                  strokeWidth: 1.5,
                  strokeLinejoin: "round",
                }}
              />
              {history.dry.map((spell) => (
                <rect
                  key={spell.from}
                  x={x(spell.from)}
                  width={Math.max(0, x(Math.min(spell.to, 0)) - x(spell.from))}
                  y={bottom - 8}
                  height={8}
                  style={{ fill: `url(#${hatch})` }}
                />
              ))}
            </g>

            {/* a due plant's next cycle, as it would run if watered now */}
            {status.daysLeft <= 0 && !status.wateredToday && (
              <path
                d={`M${x(0)} ${y(0)}L${x(0)} ${y(1)}L${x(status.interval)} ${y(0)}`}
                style={{
                  fill: "none",
                  stroke: "var(--vesper-color-tint-neutral-400)",
                  strokeWidth: 1.5,
                  strokeDasharray: "2 3",
                }}
              />
            )}

            {/* the days ahead */}
            {history.projection.length > 1 && (
              <path
                d={`M${x(history.projection[0].day)} ${y(history.projection[0].level)}L${x(history.projection[1].day)} ${y(history.projection[1].level)}`}
                style={{
                  fill: "none",
                  stroke: "var(--sprout-water)",
                  strokeWidth: 1.5,
                  strokeDasharray: "3 3",
                }}
              />
            )}
            {due > 0 && due <= to && (
              <>
                <line
                  x1={x(due)}
                  x2={x(due)}
                  y1={bottom - 4}
                  y2={bottom + 4}
                  style={{ stroke: "var(--sprout-water)", strokeWidth: 1.5 }}
                />
                <text
                  x={width}
                  y={axis}
                  textAnchor="end"
                  style={{
                    ...LABEL,
                    fill: "var(--vesper-color-text-secondary)",
                  }}
                >
                  {dueLabel}
                </text>
              </>
            )}

            {/* today */}
            <line
              x1={x(0)}
              x2={x(0)}
              y1={top - 4}
              y2={axis - 14}
              style={{
                stroke: "var(--vesper-color-border-strong)",
                strokeWidth: 1,
                strokeDasharray: "2 3",
              }}
            />
            <text
              x={x(0)}
              y={top - 8}
              textAnchor="middle"
              style={{ ...LABEL, fill: "var(--vesper-color-text-primary)" }}
            >
              Today
            </text>

            {/* waterings: points you can pick */}
            {visible.map((mark, index) => (
              <g key={mark.event.id}>
                <rect
                  x={x(mark.day) - 3.5}
                  y={y(1) - 3.5}
                  width="7"
                  height="7"
                  transform={`rotate(45 ${x(mark.day)} ${y(1)})`}
                  style={{
                    fill:
                      picked?.kind === "water" && picked.index === index
                        ? "var(--vesper-color-icon-primary)"
                        : "var(--sprout-water)",
                  }}
                />
                <rect
                  x={x(mark.day) - 12}
                  y={top - 4}
                  width="24"
                  height={chart + 8}
                  tabIndex={0}
                  // an SVG mark can't be a <button>, and its hit area has the button role
                  // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                  role="button"
                  aria-label={`Watered ${format.monthDay(new Date(mark.event.at))}${mark.lateBy ? `, ${format.days(mark.lateBy)} late` : ", on time"}`}
                  className="sprout-svg-focus"
                  style={{ fill: "transparent", cursor: "pointer" }}
                  onPointerEnter={() => setPicked({ kind: "water", index })}
                  onFocus={() => setPicked({ kind: "water", index })}
                  onBlur={() => setPicked(null)}
                  onClick={() => setPicked({ kind: "water", index })}
                />
              </g>
            ))}

            {/* feeds and repots */}
            {care.map((mark) => (
              <rect
                key={mark.id}
                x={x(mark.day) - 3.5}
                y={lane - 3.5}
                width="7"
                height="7"
                transform={
                  mark.kind === "feed"
                    ? `rotate(45 ${x(mark.day)} ${lane})`
                    : undefined
                }
                style={{ fill: CARE_COLOR[mark.kind] }}
              />
            ))}

            {ticks.map((day) => (
              <g key={day}>
                <line
                  x1={x(day)}
                  x2={x(day)}
                  y1={bottom}
                  y2={bottom + 4}
                  style={{ stroke: "var(--vesper-color-border-secondary)" }}
                />
                <text x={x(day)} y={axis} textAnchor="middle" style={LABEL}>
                  {format.monthDay(addDays(startOfDay(at), day))}
                </text>
              </g>
            ))}

            {/* untagged notes: small ticks on the care lane */}
            {untagged.map(({ note, day }) => (
              <g key={note.id}>
                <rect
                  x={x(day) - 0.75}
                  y={lane - 4}
                  width="1.5"
                  height="8"
                  style={{ fill: "var(--vesper-color-icon-tertiary)" }}
                />
                <rect
                  x={x(day) - 12}
                  y={lane - 12}
                  width="24"
                  height="24"
                  tabIndex={0}
                  // an SVG mark can't be a <button>, and its hit area has the button role
                  // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                  role="button"
                  aria-label={`Note, ${format.monthDay(new Date(note.at))}: ${note.text}`}
                  className="sprout-svg-focus"
                  style={{ fill: "transparent", cursor: "pointer" }}
                  onPointerEnter={() =>
                    setPicked({ kind: "note", id: note.id })
                  }
                  onFocus={() => setPicked({ kind: "note", id: note.id })}
                  onBlur={() => setPicked(null)}
                  onClick={() => setPicked({ kind: "note", id: note.id })}
                />
              </g>
            ))}

            {/* health from the notes: a labeled lane right under the water */}
            {hasHealth && (
              <g>
                {(["thriving", "okay", "struggling"] as Health[]).map(
                  (level, index) => (
                    <g key={level}>
                      {index % 2 === 0 && (
                        <rect
                          x={gutter}
                          y={healthTop + index * ROW}
                          width={Math.max(0, x(0) - gutter)}
                          height={ROW}
                          style={{
                            fill: "var(--vesper-color-tint-neutral-100)",
                          }}
                        />
                      )}
                      <text
                        x={gutter - 8}
                        y={healthTop + index * ROW + ROW / 2 + 4}
                        textAnchor="end"
                        style={LABEL}
                      >
                        {HEALTH.find((item) => item.value === level)?.label}
                      </text>
                    </g>
                  ),
                )}
                <path
                  d={steps}
                  style={{
                    fill: "none",
                    stroke: "var(--vesper-color-icon-secondary)",
                    strokeWidth: 1.5,
                  }}
                />
                {healthNotes.map(({ note, day, health }) => {
                  const active =
                    picked?.kind === "note" && picked.id === note.id;
                  const cx = x(day);
                  const cy = healthY(health);
                  return (
                    <g key={note.id}>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={active ? 4 : 3}
                        style={{
                          fill: active
                            ? "var(--vesper-color-icon-primary)"
                            : "var(--vesper-color-icon-secondary)",
                          stroke: "var(--vesper-color-background-primary)",
                          strokeWidth: 1.5,
                        }}
                      />
                      <rect
                        x={cx - 12}
                        y={healthTop - 2}
                        width="24"
                        height={ROW * 3 + 4}
                        tabIndex={0}
                        // an SVG mark can't be a <button>, and its hit area has the button role
                        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                        role="button"
                        aria-label={`Note, ${format.monthDay(new Date(note.at))}, ${note.health}: ${note.text}`}
                        className="sprout-svg-focus"
                        style={{ fill: "transparent", cursor: "pointer" }}
                        onPointerEnter={() =>
                          setPicked({ kind: "note", id: note.id })
                        }
                        onFocus={() => setPicked({ kind: "note", id: note.id })}
                        onBlur={() => setPicked(null)}
                        onClick={() => setPicked({ kind: "note", id: note.id })}
                      />
                    </g>
                  );
                })}
              </g>
            )}
          </svg>
        )}
      </div>

      <Legend
        kinds={kinds}
        dry={history.dry.length > 0}
        notes={untagged.length > 0}
      />
    </div>
  );
}

function Legend({
  kinds,
  dry,
  notes,
}: {
  kinds: Set<"feed" | "repot">;
  dry: boolean;
  notes: boolean;
}) {
  const items = [
    {
      key: "water",
      label: "Watered",
      mark: (
        <span
          className="size-[7px] rotate-45"
          style={{ background: "var(--sprout-water)" }}
        />
      ),
    },
    kinds.has("feed") && {
      key: "feed",
      label: "Fed",
      mark: (
        <span
          className="size-[7px] rotate-45"
          style={{ background: CARE_COLOR.feed }}
        />
      ),
    },
    kinds.has("repot") && {
      key: "repot",
      label: "Repotted",
      mark: (
        <span className="size-[7px]" style={{ background: CARE_COLOR.repot }} />
      ),
    },
    dry && {
      key: "dry",
      label: "Dry past due",
      mark: <span className="sprout-hatch-warning h-[8px] w-[12px]" />,
    },
    notes && {
      key: "note",
      label: "Note",
      mark: (
        <span
          className="h-[8px] w-[1.5px]"
          style={{ background: "var(--vesper-color-icon-tertiary)" }}
        />
      ),
    },
  ].filter((item) => item !== false);
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-vesper-4 gap-y-vesper-2 p-0">
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-vesper-2">
          {item.mark}
          <Typography
            as="span"
            variant="label-sm"
            className="text-vesper-text-tertiary"
          >
            {item.label}
          </Typography>
        </li>
      ))}
    </ul>
  );
}
