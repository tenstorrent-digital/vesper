import { useId } from "react";

import type { TableStatus } from "../model/derive";

const LEVEL: Partial<Record<TableStatus, number>> = {
  seated: 1,
  ordered: 2 / 3,
  dessert: 1 / 3,
};

/**
 * A tiny table for legends, drawn with the floor's own marks. It has an outline
 * and two chairs, a fill whose height is the meal stage, hatching for needs
 * clearing, a dash for held, and an amber ring for over time.
 */
export function StatusGlyph({
  status,
  late = false,
}: {
  status: TableStatus | "late";
  late?: boolean;
}) {
  const id = useId().replaceAll(":", "");
  const occupied =
    status === "seated" || status === "ordered" || status === "dessert";
  const level = (status !== "late" && LEVEL[status]) || 0;
  const stroke =
    status === "late" || late
      ? "var(--vesper-color-border-warning-base)"
      : status === "free"
        ? "var(--vesper-color-icon-tertiary)"
        : status === "held"
          ? "var(--vesper-color-border-strong)"
          : status === "clearing"
            ? "var(--vesper-color-border-primary)"
            : "var(--vesper-color-stone-400)";
  const chair = occupied
    ? "var(--vesper-color-stone-500)"
    : "var(--vesper-color-background-primary)";
  const chairStroke = occupied
    ? "var(--vesper-color-stone-500)"
    : "var(--vesper-color-border-secondary)";
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <clipPath id={`${id}-clip`}>
          <circle cx="9" cy="9" r="5.5" />
        </clipPath>
        <pattern
          id={`${id}-hatch`}
          width="3"
          height="3"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="3"
            style={{
              stroke: "var(--vesper-color-stone-500)",
              strokeWidth: 1.2,
            }}
          />
        </pattern>
      </defs>
      <rect
        x="6"
        y="0.5"
        width="6"
        height="2"
        rx="0.5"
        style={{ fill: chair, stroke: chairStroke, strokeWidth: 0.75 }}
      />
      <rect
        x="6"
        y="15.5"
        width="6"
        height="2"
        rx="0.5"
        style={{ fill: chair, stroke: chairStroke, strokeWidth: 0.75 }}
      />
      <circle
        cx="9"
        cy="9"
        r="5.5"
        style={{ fill: "var(--vesper-color-background-primary)" }}
      />
      {level > 0 && (
        <rect
          x="3.5"
          y={3.5 + 11 * (1 - level)}
          width="11"
          height={11 * level}
          clipPath={`url(#${id}-clip)`}
          style={{ fill: "var(--vesper-color-stone-400)" }}
        />
      )}
      {status === "clearing" && (
        <circle cx="9" cy="9" r="5.5" style={{ fill: `url(#${id}-hatch)` }} />
      )}
      <circle
        cx="9"
        cy="9"
        r="5.5"
        style={{
          fill: "none",
          stroke,
          strokeWidth:
            status === "late" || late
              ? 1.75
              : status === "free" || status === "held"
                ? 1.25
                : 1,
          strokeDasharray: status === "held" ? "2.2 1.6" : undefined,
        }}
      />
    </svg>
  );
}
