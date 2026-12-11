import { type Formula } from "./formula";
import { planSchedule, OUT_OF_OVEN_STEP, type Timing } from "./schedule";
import { uid, type Bake, type BakeStep } from "./store";

const MIN = 60_000;

/**
 * Starts a bake at `now` (default: right away). Passing a future time schedules it: the bake
 * waits until then for the first step, feeding the starter.
 */
export function startBake(
  formula: Formula,
  timing: Timing,
  now = Date.now(),
): Bake {
  const scheduled = planSchedule(formula, { ...timing, mode: "start", at: "" });
  // planSchedule falls back to Date.now() for an empty date; re-anchor on `now`
  const offset = now - scheduled[0].start;
  const steps: BakeStep[] = scheduled.map(
    ({ start, end: _end, atNight: _n, ...s }) => ({
      ...s,
      plannedStart: start + offset,
      note: "",
    }),
  );
  const out = steps.find((s) => s.id === OUT_OF_OVEN_STEP)!;
  return {
    id: uid(),
    formula,
    kitchenTempC: timing.kitchenTempC,
    unit: timing.unit,
    startedAt: now,
    plannedOutAt: out.plannedStart + out.durationMin * MIN,
    steps,
  };
}

/** A scheduled bake that hasn't reached its first step yet */
export const isPending = (bake: Bake, now: number) =>
  now < bake.startedAt && bake.steps.every((s) => s.completedAt == null);

/** Moves a scheduled bake (and its plan) so it starts right now */
export function startNow(bake: Bake, now = Date.now()): Bake {
  const shift = now - bake.startedAt;
  return {
    ...bake,
    startedAt: now,
    plannedOutAt: bake.plannedOutAt + shift,
    steps: bake.steps.map((s) => ({
      ...s,
      plannedStart: s.plannedStart + shift,
    })),
  };
}

export interface ProjectedStep {
  step: BakeStep;
  index: number;
  start: number;
  end: number;
  status: "done" | "current" | "upcoming";
}

export interface Projection {
  rows: ProjectedStep[];
  currentIndex: number;
  /** projected out-of-oven time */
  outAt: number;
  /** minutes behind (+) or ahead (-) of the plan */
  drift: number;
  finished: boolean;
}

/** Re-times the rest of the bake from what actually happened so far. */
export function project(bake: Bake, now: number): Projection {
  const currentIndex = bake.steps.findIndex((s) => s.completedAt == null);
  const rows: ProjectedStep[] = [];
  let cursor = bake.startedAt;
  bake.steps.forEach((step, index) => {
    if (step.completedAt != null) {
      rows.push({
        step,
        index,
        start: cursor,
        end: step.completedAt,
        status: "done",
      });
      cursor = step.completedAt;
      return;
    }
    const start = cursor;
    const plannedEnd = start + step.durationMin * MIN;
    const isCurrent = index === currentIndex;
    rows.push({
      step,
      index,
      start,
      end: plannedEnd,
      status: isCurrent ? "current" : "upcoming",
    });
    // an overdue current step pushes everything after it to "now"
    cursor = isCurrent ? Math.max(plannedEnd, now) : plannedEnd;
  });
  const outRow = rows.find((r) => r.step.id === OUT_OF_OVEN_STEP)!;
  return {
    rows,
    currentIndex,
    outAt: outRow.end,
    drift: Math.round((outRow.end - bake.plannedOutAt) / MIN),
    finished: currentIndex === -1,
  };
}

const bulkIndexGuess = (b: Bake) => b.steps.findIndex((s) => s.kind === "bulk");

/** A bake that's mid-way through bulk fermentation, for demos and screenshots. */
export function demoBake(
  formula: Formula,
  timing: Timing,
  now = Date.now(),
): Bake {
  // Work out how long it takes to get to bulk, then start that long ago (+ 25 min into bulk)
  const probe = startBake(formula, timing, now);
  const bi = bulkIndexGuess(probe);
  const toBulk = probe.steps
    .slice(0, bi)
    .reduce((sum, s) => sum + s.durationMin, 0);
  const startedAt = now - (toBulk + 25) * MIN - 12 * MIN;
  const bake = startBake(formula, timing, startedAt);
  let cursor = startedAt;
  const notes: Record<string, string> = {
    levain: "Peaked nicely, passed the float test.",
    mix: "Sticky but came together after ~6 min of pinching.",
    "fold-2": "Already much smoother, holding shape.",
  };
  bake.steps = bake.steps.map((s, i) => {
    if (i >= bi) return s;
    // finish each step a little late, like real life
    const drift = s.kind === "levain" ? 10 : 0;
    cursor += (s.durationMin + drift) * MIN;
    return {
      ...s,
      completedAt: Math.min(cursor, now - 25 * MIN),
      note: notes[s.id] ?? "",
    };
  });
  return bake;
}
