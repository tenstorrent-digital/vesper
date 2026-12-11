import { Typography } from "@tenstorrent/vesper/typography";

import {
  linkedPairs,
  statusCounts,
  type TablePlan,
  type TableStatus,
  type TableView,
} from "../model/derive";
import { fmtTime } from "../model/format";
import { StatusGlyph } from "../ui/StatusGlyph";

const ITEMS: { status: TableStatus; label: string }[] = [
  { status: "free", label: "Free" },
  { status: "seated", label: "Seated" },
  { status: "ordered", label: "Ordered" },
  { status: "dessert", label: "Dessert" },
  { status: "clearing", label: "Needs clearing" },
  { status: "held", label: "Held" },
];

/**
 * The floor's statuses, which are also its legend: each fill, with how many
 * tables have it (the counts add up to every table).
 */
export function FloorCounts({
  views,
  compact = false,
}: {
  views: Map<string, TableView>;
  compact?: boolean;
}) {
  const { counts } = statusCounts(views);
  return (
    <ul
      aria-label="Tables by status"
      className={`m-0 flex list-none flex-wrap items-center p-0 ${compact ? "gap-x-vesper-4 gap-y-vesper-3" : "gap-x-vesper-5 gap-y-vesper-2"}`}
    >
      {ITEMS.map(({ status, label }) => (
        <li key={status} className="gap-vesper-2 flex items-center">
          <StatusGlyph status={status} />
          <Typography
            as="span"
            variant="label-sm"
            className="text-vesper-text-secondary whitespace-nowrap"
          >
            {label}
          </Typography>
          <Typography
            as="span"
            variant="label-sm-bold"
            className="tabular-nums"
          >
            {counts[status]}
          </Typography>
        </li>
      ))}
    </ul>
  );
}

/** The key for the floor's other marks: over time, free-by times, minutes seated, tables to be pushed together. */
export function FloorKey({
  views,
  plan,
  fadedFor,
}: {
  views: Map<string, TableView>;
  plan?: TablePlan;
  /** in the seat flow: what the faded tables mean */
  fadedFor?: string;
}) {
  const pairs = plan ? linkedPairs(plan, views).length > 0 : false;
  const all = [...views.values()];
  // parties over time, so two tables pushed together count once, like their outline
  const over = new Set(
    all
      .filter((view) => view.overBy > 0 || view.dirtyOverdue)
      .map((view) => [view.table.id, ...view.joined].toSorted().join("+")),
  ).size;
  // samples come from the floor itself, so that the key matches what's drawn
  const seated = all.find(
    (view) =>
      view.target != null &&
      !view.freeSoon &&
      !view.overBy &&
      view.minutes >= 10,
  );
  const soon = all
    .filter((view) => view.freeSoon && view.status !== "clearing")
    .toSorted((a, b) => a.readyAt - b.readyAt)[0];
  return (
    <ul
      aria-label="Key"
      className="gap-x-vesper-5 gap-y-vesper-2 m-0 flex list-none flex-wrap items-center p-0"
    >
      <li className="gap-vesper-2 flex items-center">
        <StatusGlyph status="late" />
        <Typography
          as="span"
          variant="label-sm"
          className="text-vesper-text-secondary whitespace-nowrap"
        >
          Over time
        </Typography>
        <Typography
          as="span"
          variant="label-sm-bold"
          className={`tabular-nums ${over ? "text-vesper-text-warning" : ""}`}
        >
          {over}
        </Typography>
      </li>
      {seated && (
        <li className="gap-vesper-2 flex items-center">
          <Typography as="span" variant="label-sm" className="tabular-nums">
            {seated.minutes}m
          </Typography>
          <Typography
            as="span"
            variant="label-sm"
            className="text-vesper-text-secondary whitespace-nowrap"
          >
            Minutes seated
          </Typography>
        </li>
      )}
      {soon && (
        <li className="gap-vesper-2 flex items-center">
          <Typography
            as="span"
            variant="label-sm-bold"
            className="tabular-nums"
          >
            {fmtTime(soon.readyAt)}
          </Typography>
          <Typography
            as="span"
            variant="label-sm"
            className="text-vesper-text-secondary whitespace-nowrap"
          >
            Free by then
          </Typography>
        </li>
      )}
      {pairs && (
        <li className="gap-vesper-2 flex items-center">
          <svg width="22" height="10" viewBox="0 0 22 10" aria-hidden="true">
            <rect
              x="0.5"
              y="0.5"
              width="7"
              height="9"
              rx="1.5"
              style={{
                fill: "var(--vesper-color-background-primary)",
                stroke: "var(--vesper-color-icon-tertiary)",
              }}
            />
            <rect
              x="14.5"
              y="0.5"
              width="7"
              height="9"
              rx="1.5"
              style={{
                fill: "var(--vesper-color-background-primary)",
                stroke: "var(--vesper-color-icon-tertiary)",
              }}
            />
            <line
              x1="9.5"
              x2="12.5"
              y1="5"
              y2="5"
              style={{
                stroke: "var(--vesper-color-icon-tertiary)",
                strokeWidth: 3,
                strokeLinecap: "round",
              }}
            />
          </svg>
          <Typography
            as="span"
            variant="label-sm"
            className="text-vesper-text-secondary whitespace-nowrap"
          >
            Pushed together next
          </Typography>
        </li>
      )}
      {fadedFor && (
        <li className="gap-vesper-2 flex items-center">
          <span className="opacity-30">
            <StatusGlyph status="ordered" />
          </span>
          <Typography
            as="span"
            variant="label-sm"
            className="text-vesper-text-secondary whitespace-nowrap"
          >
            {fadedFor}
          </Typography>
        </li>
      )}
    </ul>
  );
}
