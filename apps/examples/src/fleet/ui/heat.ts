import type { Card, FleetNode } from "../sim/types";

import { cardState, TEMP_CRIT, TEMP_WARN } from "../sim/derive";

export type MapMetric = "health" | "util" | "temp" | "power";

/**
 * The map is there to show exceptions, so the normal state is quiet. Metrics
 * use a calm ramp from neutral to mid-teal, and only problems get saturated
 * semantic color (amber for throttled or hot cards, red for faulted or offline
 * ones).
 */
const RAMP = [
  "var(--vesper-color-tint-neutral-200)",
  "var(--vesper-color-teal-100)",
  "var(--vesper-color-teal-200)",
  "var(--vesper-color-teal-300)",
  "var(--vesper-color-teal-400)",
];

type Scale = { min: number; max: number; minLabel: string; maxLabel: string };

const SCALES: Record<Exclude<MapMetric, "health">, Scale> = {
  util: { min: 0, max: 100, minLabel: "0%", maxLabel: "100%" },
  temp: {
    min: 30,
    max: TEMP_WARN,
    minLabel: "30°C",
    maxLabel: `${TEMP_WARN}°C`,
  },
  power: { min: 0, max: 300, minLabel: "0 W", maxLabel: "300 W" },
};

export const metricScale = (metric: Exclude<MapMetric, "health">) =>
  SCALES[metric];
export const RAMP_COLORS = RAMP;

export const PROBLEM = {
  warning: "var(--vesper-color-background-warning-base)",
  error: "var(--vesper-color-background-error-base)",
};

export type CellLook =
  | { kind: "fill"; color: string }
  | { kind: "hatch-error" }
  | { kind: "empty" };

const rampColor = (value: number, { min, max }: Scale) => {
  const t = Math.min(0.999, Math.max(0, (value - min) / (max - min)));
  return RAMP[Math.floor(t * RAMP.length)];
};

/** How one card is drawn in the given mode. Problems look the same in every mode. */
export function cellLook(
  node: FleetNode,
  card: Card,
  metric: MapMetric,
): CellLook {
  const state = cardState(node, card);
  if (state === "offline") return { kind: "hatch-error" };
  if (state === "fault") return { kind: "fill", color: PROBLEM.error };
  if (state === "throttled") return { kind: "fill", color: PROBLEM.warning };
  if (card.temp >= TEMP_CRIT) return { kind: "fill", color: PROBLEM.error };
  if (card.temp >= TEMP_WARN) return { kind: "fill", color: PROBLEM.warning };
  if (metric === "health") {
    // quiet occupancy: allocated cards one step darker than idle ones
    return {
      kind: "fill",
      color: card.jobId
        ? "var(--vesper-color-tint-neutral-400)"
        : "var(--vesper-color-tint-neutral-200)",
    };
  }
  const value =
    metric === "util" ? card.util : metric === "temp" ? card.temp : card.power;
  return { kind: "fill", color: rampColor(value, SCALES[metric]) };
}

export const rackOf = (nodes: FleetNode[], rack: number) =>
  nodes.filter((n) => n.rack === rack).toSorted((a, b) => a.slot - b.slot);
