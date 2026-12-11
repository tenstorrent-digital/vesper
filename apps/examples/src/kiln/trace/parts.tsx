import type { CSSProperties } from "react";

import { Badge } from "@tenstorrent/vesper/badge";
import { Typography } from "@tenstorrent/vesper/typography";

import {
  type Bound,
  CATEGORY_META,
  CHIPS,
  formatMs,
  INSIGHT_BY_ID,
  type OpCategory,
  TRACE,
  type TraceOp,
} from "./data";

export const BOUND_META: Record<
  Bound,
  {
    label: string;
    badge: "info" | "warning" | "purple";
    fill: string;
    of: string;
  }
> = {
  compute: {
    label: "compute-bound",
    badge: "info",
    fill: "var(--vesper-color-background-info-base)",
    of: "of peak FLOPs",
  },
  memory: {
    label: "memory-bound",
    badge: "warning",
    fill: "var(--vesper-color-background-warning-base)",
    of: "of DRAM bandwidth",
  },
  sync: {
    label: "waiting on peers",
    badge: "purple",
    fill: "var(--vesper-color-background-brand-purple-base)",
    of: "of link bandwidth",
  },
};

/**
 * A theme-aware fill for an op category. Category colors are a categorical
 * data palette, so they use Vesper's primitives rather than semantic tokens.
 */
export const tint = (category: OpCategory, amount: number) =>
  `color-mix(in srgb, ${CATEGORY_META[category].color} ${amount}%, var(--vesper-color-background-primary))`;

/** fill for a trace bar; time spent waiting on other chips is hatched */
export function barFill(op: TraceOp, emphasis: number) {
  const waitShare = op.waiting / op.duration;
  if (waitShare < 0.05) return tint(op.category, emphasis);
  return `repeating-linear-gradient(-45deg, ${tint(op.category, 18)} 0 3px, transparent 3px 6px) 0 0 / ${waitShare * 100}% 100% no-repeat, ${tint(op.category, emphasis)}`;
}

export const hasSuggestion = (op: TraceOp) =>
  !!op.spec.insight && INSIGHT_BY_ID[op.spec.insight].severity !== "ok";

/** a dot marking ops Kiln has a suggestion for */
export function SuggestionDot({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`size-vesper-2 rounded-full border border-vesper-background-primary bg-vesper-background-inverse-primary ${className}`}
    />
  );
}

/** a thin horizontal meter, read together with the number next to it */
export function MeterBar({
  value,
  fill,
  className = "",
}: {
  value: number;
  fill: string;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`h-vesper-1 overflow-hidden rounded-full bg-vesper-tint-neutral-300 ${className}`}
    >
      <div
        className="h-full rounded-full"
        style={{ width: `${value}%`, background: fill }}
      />
    </div>
  );
}

/** the kernels an op launched, with how close each gets to its limit */
export function KernelList({ op }: { op: TraceOp }) {
  return (
    <ul className="flex flex-col gap-vesper-4">
      {op.spec.kernels.map((kernel) => {
        const bound = BOUND_META[kernel.bound];
        return (
          <li
            key={kernel.name}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-vesper-3 gap-y-vesper-2"
          >
            <div className="flex min-w-0 items-baseline gap-vesper-2">
              <Typography
                as="span"
                variant="label-sm-mono"
                className="truncate"
                translate="no"
              >
                {kernel.name}
              </Typography>
              <Typography
                as="span"
                variant="label-xs-mono"
                className="shrink-0 text-vesper-text-tertiary"
              >
                {formatMs(op.duration * kernel.share)}
              </Typography>
            </div>
            <Badge size="sm" subtle variant={bound.badge}>
              {bound.label}
            </Badge>
            <MeterBar value={kernel.utilisation} fill={bound.fill} />
            <Typography
              as="span"
              variant="label-xs-mono"
              className="text-right whitespace-nowrap text-vesper-text-tertiary"
            >
              {kernel.utilisation}% {bound.of}
            </Typography>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * A static, zoomed-in slice of the trace (no interaction), used to illustrate
 * features with the same data as the viewer.
 */
export function TraceSlice({
  from,
  to,
  highlight,
  marker,
}: {
  from: number;
  to: number;
  /** op name drawn at full strength; everything else is dimmed */
  highlight?: string;
  /** a vertical guide line at this time, with a label */
  marker?: { at: number; label: string };
}) {
  const span = to - from;
  const x = (t: number) => `${((t - from) / span) * 100}%`;

  return (
    <div aria-hidden="true" className="flex flex-col gap-vesper-2">
      {Array.from({ length: CHIPS }, (_, chip) => (
        <div key={chip} className="flex items-center gap-vesper-3">
          <Typography
            as="span"
            variant="label-xs-mono"
            className="w-vesper-12 shrink-0 text-vesper-text-tertiary"
          >
            chip {chip}
          </Typography>
          <div className="relative h-vesper-8 flex-1 overflow-hidden rounded-vesper-1">
            {TRACE.ops
              .filter(
                (op) =>
                  op.chip === chip &&
                  op.start < to &&
                  op.start + op.duration > from,
              )
              .map((op) => {
                const strong = !highlight || op.name === highlight;
                const style: CSSProperties = {
                  left: `calc(${x(Math.max(op.start, from))} + 1px)`,
                  width: `calc(${x(Math.min(op.start + op.duration, to))} - ${x(Math.max(op.start, from))} - 2px)`,
                  background: barFill(op, strong ? 50 : 22),
                  borderBottomColor: CATEGORY_META[op.category].color,
                  opacity: strong ? 1 : 0.7,
                };
                return (
                  <div
                    key={op.id}
                    className="@container absolute inset-y-0 flex items-center rounded-vesper-1 border-b-2"
                    style={style}
                  >
                    <Typography
                      as="span"
                      variant="label-xs-mono"
                      className="truncate px-vesper-2 @max-[3.25rem]:hidden"
                    >
                      {op.name}
                    </Typography>
                  </div>
                );
              })}
            {marker && (
              <span
                className="absolute inset-y-0 w-0 border-l border-dashed border-vesper-border-strong"
                style={{ left: x(marker.at) }}
              />
            )}
          </div>
        </div>
      ))}
      {marker && (
        <div className="flex">
          <div className="w-vesper-12 shrink-0" />
          <div className="relative ml-vesper-3 h-vesper-4 flex-1">
            <Typography
              as="span"
              variant="label-xs-mono"
              className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-vesper-text-secondary"
              style={{ left: x(marker.at) }}
            >
              {marker.label}
            </Typography>
          </div>
        </div>
      )}
    </div>
  );
}
