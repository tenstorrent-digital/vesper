import { useId, type KeyboardEvent } from "react";

import type { Table } from "../model/types";

import {
  BAR_COUNTER,
  FLOOR_SIZE,
  ROOMS,
  TABLES,
  TABLE_BY_ID,
} from "../data/floor";
import {
  HOLD_MIN,
  LATE_GRACE_MIN,
  STAGE_LABEL,
  afterLastSeating,
  lateBy,
  linkedPairs,
  minutesSince,
  type TablePlan,
  type TableView,
} from "../model/derive";
import { fmtTime } from "../model/format";
import { chairsOf, joinedChairs, type Chair } from "../model/geometry";

const SEAT_GAP = 5;
const SEAT_T = 6;
const SEAT_L = 18;
const PAD = 8;

/** How full a table is drawn for each stage of the meal: it drains toward free. */
export const STAGE_LEVEL: Record<string, number> = {
  seated: 1,
  ordered: 2 / 3,
  dessert: 1 / 3,
};

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function chairRect(table: Table, chair: Chair): Box {
  const { w, h } = table;
  switch (chair.side) {
    case "top":
      return {
        x: table.x + chair.offset - SEAT_L / 2,
        y: table.y - h / 2 - SEAT_GAP - SEAT_T,
        w: SEAT_L,
        h: SEAT_T,
      };
    case "bottom":
      return {
        x: table.x + chair.offset - SEAT_L / 2,
        y: table.y + h / 2 + SEAT_GAP,
        w: SEAT_L,
        h: SEAT_T,
      };
    case "left":
      return {
        x: table.x - w / 2 - SEAT_GAP - SEAT_T,
        y: table.y + chair.offset - SEAT_L / 2,
        w: SEAT_T,
        h: SEAT_L,
      };
    default:
      return {
        x: table.x + w / 2 + SEAT_GAP,
        y: table.y + chair.offset - SEAT_L / 2,
        w: SEAT_T,
        h: SEAT_L,
      };
  }
}

/** A piece of the floor drawing, either a table or two tables pushed together for one party. */
interface Piece {
  key: string;
  tables: Table[];
  view: TableView;
  chairs: { table: Table; chair: Chair }[];
  body: Box & { round: boolean };
}

function pieceOf(tables: Table[], view: TableView): Piece {
  const chairs =
    tables.length === 2
      ? (() => {
          const [a, b] = joinedChairs(tables[0], tables[1]);
          return [
            ...a.map((chair) => ({ table: tables[0], chair })),
            ...b.map((chair) => ({ table: tables[1], chair })),
          ];
        })()
      : chairsOf(tables[0]).map((chair) => ({ table: tables[0], chair }));
  const left = Math.min(...tables.map((t) => t.x - t.w / 2));
  const right = Math.max(...tables.map((t) => t.x + t.w / 2));
  const top = Math.min(...tables.map((t) => t.y - t.h / 2));
  const bottom = Math.max(...tables.map((t) => t.y + t.h / 2));
  return {
    key: tables.map((t) => t.id).join("+"),
    tables,
    view,
    chairs,
    body: {
      x: left,
      y: top,
      w: right - left,
      h: bottom - top,
      round: tables[0].shape === "round",
    },
  };
}

const OCCUPIED = new Set(["seated", "ordered", "dessert"]);

/** soon: free by then; late: over time (with the ring); after: after the last seating (no ring) */
export function metaFor(
  view: TableView,
  now?: number,
): { text: string; tone?: "soon" | "late" | "after" } | null {
  switch (view.status) {
    case "free":
      return null;
    case "held": {
      const left =
        HOLD_MIN -
        (now != null && view.party?.textedAt != null
          ? minutesSince(view.party.textedAt, now)
          : view.minutes);
      return left > 0
        ? { text: `${left}m left` }
        : { text: "No reply", tone: "late" };
    }
    case "clearing":
      return {
        text: `${view.minutes}m`,
        tone: view.dirtyOverdue ? "late" : undefined,
      };
    default:
      // over the turn: amber; about to free, show when (in amber if it's over)
      if (view.freeSoon)
        return {
          text: fmtTime(view.readyAt),
          tone: view.overBy > 0 ? "late" : "soon",
        };
      if (view.overBy > 0) return { text: `${view.minutes}m`, tone: "late" };
      return { text: `${view.minutes}m` };
  }
}

/** roughly how wide 11px Inter Tight runs, per character */
const CHAR_W = 5.2;
/** and 12px, a little generously, for names that must clear an outline */
const META_CHAR_W = 6.2;

/**
 * Who a free, dirty or freeing table is kept for, in the plan, on one line:
 * the surname, and a booking time for a reservation that isn't here yet
 * ("Vasquez 7:45"). On a four-top or bigger the time stays and the name
 * shortens. On a small table the name stays and the time goes. A late booking
 * is amber. Both halves of a planned pair say it when the floor links them,
 * even when one half isn't freeing yet.
 */
function keptLabel(
  view: TableView,
  width: number,
  now: number,
  plan?: TablePlan,
  pairViews?: Map<string, TableView>,
  linked?: Set<string>,
): { text: string; late: boolean } | null {
  if (!plan) return null;
  const entry = plan.byTable.get(view.table.id);
  if (!entry || entry.party.status === "seated" || view.status === "held")
    return null;
  // a pair gets a label only where the floor links it; otherwise it's in the sheet
  if (entry.tableIds.length > 1 && !linked?.has(entry.tableIds.join("+")))
    return null;
  // a pair gets its label once either half is free, dirty or freeing, the same as a table on its own
  const opening = (id: string) => {
    const half = id === view.table.id ? view : undefined;
    return half
      ? half.status === "free" || half.status === "clearing" || half.freeSoon
      : false;
  };
  const pairOpening =
    entry.tableIds.length > 1 &&
    entry.tableIds.some(
      (id) =>
        opening(id) ||
        pairViews?.get(id)?.status === "free" ||
        pairViews?.get(id)?.status === "clearing" ||
        pairViews?.get(id)?.freeSoon,
    );
  if (!(opening(view.table.id) || pairOpening)) return null;
  const last = entry.party.name.split(" ").slice(-1)[0] ?? entry.party.name;
  const booked = entry.party.status === "booked" && entry.party.time != null;
  const late = booked && lateBy(entry.party, now) >= LATE_GRACE_MIN;
  const time = booked ? ` ${fmtTime(entry.party.time ?? now)}` : "";
  const fit = Math.floor((width - 8) / CHAR_W);
  const room = fit - time.length;
  if (room >= last.length) return { text: `${last}${time}`, late };
  if (time && (width >= 56 || room >= 5))
    return { text: `${last.slice(0, Math.max(2, room - 1))}…${time}`, late };
  return {
    text: last.length <= fit ? last : `${last.slice(0, Math.max(3, fit - 1))}…`,
    late,
  };
}

export function describeTable(view: TableView): string {
  const { table, status, party, minutes } = view;
  const ids = [table.id, ...view.joined];
  const base =
    ids.length > 1 ? `Tables ${ids.join(" and ")}` : `Table ${table.id}`;
  const allergy = party?.notes.allergy
    ? `, ${party.notes.allergy.toLowerCase()}`
    : "";
  switch (status) {
    case "free":
      return `${base}, ${table.seats} seats, free`;
    case "held":
      return `${base}, held for ${party?.name}`;
    case "clearing":
      return `${base}, needs clearing for ${minutes} minutes`;
    default:
      return `${base}, ${STAGE_LABEL[status].toLowerCase()}, ${party?.name}, party of ${party?.size}${allergy}, seated ${minutes} minutes${
        view.overBy
          ? `, ${view.overBy} over the turn`
          : view.freeSoon
            ? `, free around ${fmtTime(view.readyAt)}`
            : ""
      }`;
  }
}

/** The allergy mark, which is Vesper's warning icon (the same mark the rows use). */
function AllergyMark({ x, y }: { x: number; y: number }) {
  return (
    <g
      className="floor-allergy"
      transform={`translate(${x} ${y}) scale(0.55)`}
      aria-hidden="true"
    >
      <path d="M13.0423 16.3788V17.4091L12.5259 17.9242H11.4932L10.9769 17.4091V16.3788L11.4932 15.8636H12.5259L13.0423 16.3788Z" />
      <path d="M13.3005 8.13636L12.7841 14.3182L12.2678 14.8333H11.7514L11.235 14.3182L10.7187 8.13636L11.235 7.62121H12.7841L13.3005 8.13636Z" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M22 17.7522L20.4096 20.5H3.57229L2 17.7844L10.5018 3.5H13.5173L22 17.7522ZM3.19712 17.7914L4.16832 19.4697H19.8135L20.8029 17.7592L12.9294 4.5303H11.0898L3.19712 17.7914Z"
      />
    </g>
  );
}

interface FloorPlanProps {
  views: Map<string, TableView>;
  /** who each table is kept for */
  plan?: TablePlan;
  /** while seating: tables that fit within half an hour, which show when they're ready */
  showReady?: Set<string>;
  now: number;
  onSelect: (tableId: string) => void;
  /** in the seat flow: tables that can't take the party fade back */
  dimmed?: (tableId: string) => boolean;
  /** the tables picked in the seat flow (two when they'd be pushed together) */
  selected?: string[];
  /** tables a party was just seated at, for the settle animation */
  settling?: string[];
  label: string;
}

const NO_TABLES: string[] = [];

export function FloorPlan({
  views,
  plan,
  showReady,
  now,
  onSelect,
  dimmed,
  selected = NO_TABLES,
  settling = NO_TABLES,
  label,
}: FloorPlanProps) {
  const id = useId().replaceAll(":", "");
  const hatch = `${id}-hatch`;

  // one piece per party: joined tables are drawn as the one table they make
  const pieces: Piece[] = [];
  const done = new Set<string>();
  for (const table of TABLES) {
    if (done.has(table.id)) continue;
    const view = views.get(table.id);
    if (!view) continue;
    const other = view.joined[0] ? TABLE_BY_ID.get(view.joined[0]) : undefined;
    const tables = other ? [table, other] : [table];
    for (const t of tables) done.add(t.id);
    pieces.push(pieceOf(tables, view));
  }
  // tables the plan will push together for a party not seated yet: a link between
  // them, when they're both kept for that party next
  const linkedIds = plan ? linkedPairs(plan, views) : [];
  const linked = new Set(linkedIds.map((ids) => ids.join("+")));
  const plannedPairs = linkedIds.map((ids) =>
    ids
      .map((tableId) => TABLE_BY_ID.get(tableId))
      .filter((t): t is Table => Boolean(t)),
  );
  const pairView = selected.length === 2 ? views.get(selected[0]) : undefined;
  const selectedPair = pairView
    ? pieceOf(
        selected
          .map((tableId) => TABLE_BY_ID.get(tableId))
          .filter((t): t is Table => Boolean(t)),
        pairView,
      )
    : null;

  const onKey = (event: KeyboardEvent<SVGGElement>, tableId: string) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(tableId);
    }
  };

  return (
    <svg
      className="floor block h-full w-full"
      viewBox={`${-PAD} ${-PAD} ${FLOOR_SIZE.w + PAD * 2} ${FLOOR_SIZE.h + PAD * 2}`}
      preserveAspectRatio="xMidYMid meet"
      // one drawing of table buttons, named as a group (an SVG can't be a fieldset)
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      aria-label={label}
    >
      <defs>
        <pattern
          id={hatch}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line x1="0" y1="0" x2="0" y2="6" className="floor-hatch-line" />
        </pattern>
        {pieces.map((piece) => (
          <clipPath key={piece.key} id={`${id}-clip-${piece.key}`}>
            <rect
              x={piece.body.x}
              y={piece.body.y}
              width={piece.body.w}
              height={piece.body.h}
              rx={
                piece.body.round ? Math.min(piece.body.w, piece.body.h) / 2 : 6
              }
            />
          </clipPath>
        ))}
      </defs>

      {ROOMS.map((room) => (
        <g key={room.id}>
          <rect
            className="floor-room"
            x={room.x}
            y={room.y}
            width={room.w}
            height={room.h}
            rx={12}
          />
          <text className="floor-room-label" x={room.x + 14} y={room.y + 22}>
            {room.name}
          </text>
        </g>
      ))}
      <rect
        className="floor-counter"
        x={BAR_COUNTER.x}
        y={BAR_COUNTER.y}
        width={BAR_COUNTER.w}
        height={BAR_COUNTER.h}
        rx={4}
      />

      {plannedPairs.map(([a, b]) => {
        const horizontal = Math.abs(a.x - b.x) >= Math.abs(a.y - b.y);
        const [first, second] = horizontal
          ? a.x < b.x
            ? [a, b]
            : [b, a]
          : a.y < b.y
            ? [a, b]
            : [b, a];
        return horizontal ? (
          <line
            key={`${a.id}+${b.id}`}
            className="floor-pair-link"
            x1={first.x + first.w / 2 + 3}
            x2={second.x - second.w / 2 - 3}
            y1={first.y}
            y2={second.y}
          />
        ) : (
          <line
            key={`${a.id}+${b.id}`}
            className="floor-pair-link"
            x1={first.x}
            x2={second.x}
            y1={first.y + first.h / 2 + 3}
            y2={second.y - second.h / 2 - 3}
          />
        );
      })}

      {pieces.map((piece) => {
        const { view, body } = piece;
        const occupied = OCCUPIED.has(view.status);
        const level = occupied ? (STAGE_LEVEL[view.status] ?? 0) : 0;
        const guests = occupied ? (view.party?.size ?? 0) : 0;
        let meta = metaFor(view, now);
        const entry = plan?.byTable.get(piece.tables[0].id);
        const pairPlanned =
          entry &&
          linked.has(entry.tableIds.join("+")) &&
          entry.party.status !== "seated";
        if (occupied && showReady?.has(piece.tables[0].id))
          // while seating, a lit table says when it's ready: amber when it's over
          // time, or (without the over-time ring) ready only after the last seating
          meta = {
            text: fmtTime(view.readyAt),
            tone:
              view.overBy > 0
                ? "late"
                : afterLastSeating(view.readyAt, now)
                  ? "after"
                  : "soon",
          };
        const late =
          view.overBy > 0 || view.dirtyOverdue || meta?.tone === "late";
        const cx = body.x + body.w / 2;
        const cy = body.y + body.h / 2;
        const rx = body.round ? Math.min(body.w, body.h) / 2 : 6;
        const first = piece.tables[0].id;
        const ids = piece.tables.map((t) => t.id);
        const isSelected = selected.length === 1 && ids.includes(selected[0]);
        const held = view.status === "held" && view.party;
        const outerX = body.x - SEAT_GAP - SEAT_T;
        const outerY = body.y - SEAT_GAP - SEAT_T;
        const outerW = body.w + 2 * (SEAT_GAP + SEAT_T);
        const outerH = body.h + 2 * (SEAT_GAP + SEAT_T);
        return (
          <g
            key={piece.key}
            className="floor-table"
            data-status={view.status}
            data-late={late}
            data-dim={dimmed ? ids.every((tableId) => dimmed(tableId)) : false}
            data-selected={isSelected}
            data-settling={ids.some((tableId) => settling.includes(tableId))}
            // a table is drawn in SVG, where a `<button>` can't go
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
            role="button"
            tabIndex={0}
            aria-label={describeTable(view)}
            aria-pressed={selected.length ? isSelected : undefined}
            onClick={() => onSelect(first)}
            onKeyDown={(event) => onKey(event, first)}
          >
            <rect
              className="floor-hit"
              x={outerX - 4}
              y={outerY - 4}
              width={outerW + 8}
              height={outerH + 8}
            />
            {piece.chairs.map(({ table, chair }, i) => {
              const box = chairRect(table, chair);
              // the chair's place in the settle animation
              const order: React.CSSProperties & Record<"--i", number> = {
                "--i": i,
              };
              return (
                <rect
                  key={`${table.id}-${i}`}
                  className="floor-seat"
                  data-filled={i < guests}
                  style={order}
                  x={box.x}
                  y={box.y}
                  width={box.w}
                  height={box.h}
                  rx={2}
                />
              );
            })}
            <rect
              className="floor-body"
              x={body.x}
              y={body.y}
              width={body.w}
              height={body.h}
              rx={rx}
            />
            {level > 0 && (
              <rect
                className="floor-level"
                clipPath={`url(#${id}-clip-${piece.key})`}
                x={body.x}
                y={body.y + body.h * (1 - level)}
                width={body.w}
                height={body.h * level}
              />
            )}
            {view.status === "clearing" && (
              <rect
                x={body.x}
                y={body.y}
                width={body.w}
                height={body.h}
                rx={rx}
                style={{ fill: `url(#${hatch})` }}
              />
            )}
            <rect
              className="floor-outline"
              x={body.x}
              y={body.y}
              width={body.w}
              height={body.h}
              rx={rx}
            />
            <rect
              className="floor-ring"
              x={outerX - 3}
              y={outerY - 3}
              width={outerW + 6}
              height={outerH + 6}
              rx={10}
            />
            <rect
              className="floor-focus"
              x={outerX - 3}
              y={outerY - 3}
              width={outerW + 6}
              height={outerH + 6}
              rx={10}
            />
            {(() => {
              // the lines under the number: the state, then who the table is kept for
              const lines: { text: string; tone?: string; kept?: boolean }[] =
                [];
              // the width there is for the bottom line, which is less on a circle (it narrows toward its edge)
              const width = body.round ? body.w * 0.86 : body.w;
              if (held && view.party) {
                // the name, in the 12 px meta size, fits inside the table's outline
                const fit = Math.floor((body.w - 12) / META_CHAR_W);
                const last =
                  view.party.name.split(" ").slice(-1)[0] ?? view.party.name;
                lines.push({
                  text:
                    last.length <= fit
                      ? last
                      : `${last.slice(0, Math.max(3, fit - 1))}…`,
                });
              }
              if (meta) lines.push({ text: meta.text, tone: meta.tone });
              const kept = held
                ? null
                : keptLabel(view, width, now, plan, views, linked);
              if (kept && pairPlanned && entry && entry.at > now) {
                // a linked pair: the time it's ready as a pair, not this half's own
                const ready = {
                  text: fmtTime(entry.at),
                  tone: afterLastSeating(entry.at, now) ? "after" : "soon",
                };
                if (lines.length) lines[lines.length - 1] = ready;
                else lines.push(ready);
              }
              if (kept)
                lines.push({
                  text: kept.text,
                  kept: true,
                  tone: kept.late ? "late" : undefined,
                });
              const shown = lines.slice(0, 2);
              // three lines sit a little higher on a round table, where it's wider
              const top =
                cy +
                5 -
                shown.length * 7 -
                (body.round && shown.length === 2 ? (body.w < 60 ? 4 : 2) : 0);
              // the fill's top edge, where it crosses a line of text, gets a plate under that line
              const edge =
                level > 0 && level < 1 ? body.y + body.h * (1 - level) : null;
              const numberCrossed =
                edge != null && edge > top - 13 && edge < top + 2;
              const number = ids.join("+");
              return (
                <>
                  {numberCrossed && (
                    <rect
                      className="floor-plate"
                      x={cx - (number.length * 9) / 2 - 3}
                      y={top - 13}
                      width={number.length * 9 + 6}
                      height={16}
                      rx={3}
                    />
                  )}
                  <text
                    className="floor-number"
                    textAnchor="middle"
                    x={cx}
                    y={top}
                  >
                    {number}
                  </text>
                  {shown.map((line, i) => {
                    const baseline = top + 14 + i * 13;
                    const crossed =
                      edge != null &&
                      edge > baseline - 11 &&
                      edge < baseline + 3;
                    const charW = line.kept ? CHAR_W : META_CHAR_W - 0.6;
                    return (
                      <g key={i}>
                        {(line.kept || crossed) && (
                          // a plate behind the line, so hatching and the fill's edge don't run through it
                          <rect
                            className="floor-plate"
                            x={cx - (line.text.length * charW) / 2 - 3}
                            y={baseline - (line.kept ? 9.5 : 10.5)}
                            width={line.text.length * charW + 6}
                            height={line.kept ? 12.5 : 13.5}
                            rx={3}
                          />
                        )}
                        <text
                          className={
                            line.kept ? "floor-meta floor-kept" : "floor-meta"
                          }
                          data-tone={line.tone}
                          textAnchor="middle"
                          x={cx}
                          y={top + 14 + i * 13}
                        >
                          {line.text}
                        </text>
                      </g>
                    );
                  })}
                </>
              );
            })()}
            {occupied && view.party?.notes.allergy && (
              <AllergyMark
                x={body.round ? cx + body.w * 0.18 : body.x + body.w - 15}
                y={body.round ? cy - body.h * 0.42 : body.y + 3}
              />
            )}
          </g>
        );
      })}

      {selectedPair && (
        <rect
          className="floor-ring floor-ring-pair"
          x={selectedPair.body.x - SEAT_GAP - SEAT_T - 3}
          y={selectedPair.body.y - SEAT_GAP - SEAT_T - 3}
          width={selectedPair.body.w + 2 * (SEAT_GAP + SEAT_T) + 6}
          height={selectedPair.body.h + 2 * (SEAT_GAP + SEAT_T) + 6}
          rx={10}
        />
      )}
    </svg>
  );
}
