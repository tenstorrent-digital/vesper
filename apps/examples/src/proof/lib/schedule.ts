import { computeIngredients, formatGrams, type Formula } from "./formula";

export type StepKind =
  | "levain"
  | "autolyse"
  | "mix"
  | "fold"
  | "bulk"
  | "preshape"
  | "shape"
  | "retard"
  | "proof"
  | "preheat"
  | "bake"
  | "cool";

export interface StepTemplate {
  id: string;
  kind: StepKind;
  title: string;
  /** minutes from the start of this step until the next one begins */
  durationMin: number;
  /** minutes of hands-on work at the start of the step */
  handsOnMin: number;
  /** what to do */
  instructions: string;
  /** how to tell it's done (watch the dough, not the clock) */
  cue?: string;
  /** step is passive and its duration is driven by fermentation */
  fermentation?: boolean;
  /** used mid-sentence: "Feeding the starter falls at 5:50 AM" */
  doing: string;
}

export interface ScheduledStep extends StepTemplate {
  start: number;
  end: number;
  /** hands-on work that starts during sleeping hours */
  atNight: boolean;
}

export type Unit = "C" | "F";

export interface Timing {
  mode: "ready" | "start";
  /** local datetime string (yyyy-MM-ddTHH:mm) */
  at: string;
  kitchenTempC: number;
  unit: Unit;
  retard: boolean;
  retardHours: number;
}

const MIN = 60_000;
const REFERENCE_TEMP_C = 24;

/** Fermentation slows down ~2x for every 6.5 °C below 24 °C (and speeds up above). */
export function temperatureFactor(tempC: number): number {
  return Math.pow(2, (REFERENCE_TEMP_C - tempC) / 6.5);
}

function levainFactor(f: Formula): number {
  return Math.pow(20 / Math.max(5, f.levain), 0.4);
}

function grainFactor(f: Formula): number {
  return 1 - 0.2 * ((f.wholeWheat + f.rye) / 100);
}

const roundTo5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);

export function bulkMinutes(f: Formula, tempC: number): number {
  return roundTo5(
    300 * temperatureFactor(tempC) * levainFactor(f) * grainFactor(f),
  );
}

const grams = (lines: { name: string; grams: number }[]) =>
  lines
    .map((l) => `${formatGrams(l.grams)} ${l.name.toLowerCase()}`)
    .join(", ");

export function buildSteps(f: Formula, t: Timing): StepTemplate[] {
  const tf = temperatureFactor(t.kitchenTempC);
  const ing = computeIngredients(f, t.unit);
  const temp = (c: number) => formatTemp(c, t.unit);

  const foldCount = f.rye >= 30 ? 2 : f.hydration >= 80 ? 5 : 4;
  const bulk = bulkMinutes(f, t.kitchenTempC);
  const mixRest = 30;
  const foldGap = 30;
  const bulkRest = Math.max(30, bulk - mixRest - foldCount * foldGap);
  const wholeGrain = f.wholeWheat + f.rye >= 40;

  const steps: StepTemplate[] = [
    {
      id: "levain",
      kind: "levain",
      doing: "Feeding the starter",
      title: "Feed the starter",
      durationMin: roundTo5(300 * tf),
      handsOnMin: 5,
      fermentation: true,
      instructions: `Build the levain: ${grams(ing.levainBuild)}. Mix, mark the jar, and keep it somewhere warm.`,
      cue: "Doubled, domed on top, and a spoonful floats in water.",
    },
    {
      id: "autolyse",
      kind: "autolyse",
      doing: "The autolyse",
      title: "Autolyse",
      durationMin: wholeGrain ? 60 : 45,
      handsOnMin: 5,
      instructions: `Mix ${grams(ing.autolyse)} until no dry flour remains. Cover and rest.`,
      cue: "Shaggy dough that has relaxed and smoothed out a bit.",
    },
    {
      id: "mix",
      kind: "mix",
      doing: "Mixing in the levain",
      title: "Mix in levain & salt",
      durationMin: mixRest,
      handsOnMin: 10,
      instructions: `Add ${grams(ing.mix)}. Pinch and fold with wet hands until fully combined, about 5 minutes. Bulk fermentation starts now.`,
      cue: "Dough feels cohesive and a little sticky.",
    },
  ];

  for (let i = 1; i < foldCount; i++) {
    steps.push({
      id: `fold-${i}`,
      kind: "fold",
      doing: `Stretch & fold ${i}`,
      title: `Stretch & fold ${i} of ${foldCount}`,
      durationMin: foldGap,
      handsOnMin: 3,
      instructions:
        "Wet hands. Grab one side, stretch up and fold over. Turn the bowl and repeat on all four sides.",
      cue:
        i === 1
          ? "Dough tears easily. That’s fine, it builds strength with each set."
          : "Dough holds its shape a little longer after each set.",
    });
  }

  steps.push(
    {
      id: `fold-${foldCount}`,
      kind: "fold",
      doing: `Stretch & fold ${foldCount}`,
      title: `Stretch & fold ${foldCount} of ${foldCount}`,
      durationMin: 5,
      handsOnMin: 3,
      instructions:
        "Last set of folds. Tuck the dough into a smooth ball and move it to a clear container so you can see the rise.",
    },
    {
      id: "bulk",
      kind: "bulk",
      doing: "Bulk fermentation",
      title: "Bulk ferment",
      durationMin: Math.max(30, bulkRest - 5 + foldGap),
      handsOnMin: 0,
      fermentation: true,
      instructions:
        "Leave the dough covered. Check it every 30 minutes towards the end.",
      cue: "Risen 50–75%, domed with bubbles on the sides, jiggles when you shake the container.",
    },
  );

  steps.push(
    {
      id: "preshape",
      kind: "preshape",
      doing: "Pre-shaping",
      title: f.loaves > 1 ? `Divide & pre-shape` : "Pre-shape",
      durationMin: 30,
      handsOnMin: 10,
      instructions:
        f.loaves > 1
          ? `Turn out, divide into ${f.loaves} pieces of ~${f.loafWeight} g, and round each loosely. Bench rest uncovered.`
          : "Turn out and round into a loose ball. Bench rest uncovered.",
      cue: "Spread out a little but still holds a round shape.",
    },
    {
      id: "shape",
      kind: "shape",
      doing: "Shaping",
      title: "Shape",
      durationMin: 15,
      handsOnMin: 15,
      instructions:
        "Flour the top, flip, and shape into a tight boule or batard. Into a floured banneton, seam side up.",
      cue: "Taut skin on the surface; it springs back slowly when poked.",
    },
  );

  if (t.retard) {
    steps.push(
      {
        id: "retard",
        kind: "retard",
        doing: "Moving the dough to the fridge",
        title: "Cold retard",
        durationMin: Math.max(60, t.retardHours * 60 - 60),
        handsOnMin: 2,
        instructions: `Cover the bannetons and move them to the fridge (${formatTempRange(3, 5, t.unit)}).`,
        cue: "Flavour develops while you sleep. Timing here is flexible.",
      },
      {
        id: "preheat",
        kind: "preheat",
        doing: "Preheating the oven",
        title: "Preheat oven",
        durationMin: 60,
        handsOnMin: 2,
        instructions: `Dutch oven in, oven to ${temp(250)}. Dough stays in the fridge until the oven is ready.`,
      },
    );
  } else {
    steps.push({
      id: "proof",
      kind: "proof",
      doing: "The final proof",
      title: "Final proof",
      durationMin: roundTo5(120 * tf),
      handsOnMin: 0,
      fermentation: true,
      instructions:
        "Cover and proof at room temperature. Preheat the oven for the last 45 minutes.",
      cue: "A floured finger poke springs back slowly and leaves a small dent.",
    });
  }

  const bakeMin = 45 + (f.loaves - 1) * 55;
  steps.push(
    {
      id: "bake",
      kind: "bake",
      doing: "Baking",
      title: f.loaves > 1 ? `Bake ${f.loaves} loaves` : "Bake",
      durationMin: bakeMin,
      handsOnMin: 5,
      instructions:
        `Score, then bake 20\u00a0min lid on at ${temp(250)}, 25\u00a0min lid off at ${temp(230)}` +
        (f.loaves > 1
          ? `. One at a time: reheat the pot for 10\u00a0minutes between loaves.`
          : "."),
      cue: `Deep brown crust, hollow knock on the bottom, about ${temp(96)} inside.`,
    },
    {
      id: "cool",
      kind: "cool",
      doing: "Cooling",
      title: "Cool before slicing",
      durationMin: 120,
      handsOnMin: 0,
      instructions:
        "Cool on a rack. The crumb is still setting, so don’t cut it yet.",
    },
  );

  return steps;
}

export function isNight(ts: number): boolean {
  const d = new Date(ts);
  const minutes = d.getHours() * 60 + d.getMinutes();
  return minutes >= 23 * 60 || minutes < 6 * 60 + 30;
}

export function parseLocal(value: string): number {
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? Date.now() : t;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function toLocalInput(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** The step whose end is the moment the bread comes out of the oven */
export const OUT_OF_OVEN_STEP = "bake";

export function scheduleFrom(
  steps: StepTemplate[],
  start: number,
): ScheduledStep[] {
  let cursor = start;
  return steps.map((s) => {
    const st = {
      ...s,
      start: cursor,
      end: cursor + s.durationMin * MIN,
      atNight: false,
    };
    st.atNight = s.handsOnMin > 0 && isNight(cursor);
    cursor = st.end;
    return st;
  });
}

export function planSchedule(f: Formula, t: Timing): ScheduledStep[] {
  const steps = buildSteps(f, t);
  const at = parseLocal(t.at);
  if (t.mode === "start") return scheduleFrom(steps, at);
  const untilOut = steps
    .slice(0, steps.findIndex((s) => s.id === OUT_OF_OVEN_STEP) + 1)
    .reduce((sum, s) => sum + s.durationMin, 0);
  return scheduleFrom(steps, at - untilOut * MIN);
}

/**
 * Looks for a cold-retard length that keeps every hands-on step out of sleeping hours
 * (and, when planning backwards, doesn't need a start time in the past).
 * Returns null if the current plan is already fine or nothing better exists.
 */
export function suggestRetard(
  f: Formula,
  t: Timing,
  now = Date.now(),
): number | null {
  const conflicts = (hours: number) => {
    const s = planSchedule(f, { ...t, retard: true, retardHours: hours });
    return (
      s.filter((x) => x.atNight).length +
      (s[0].start < now - 5 * 60_000 ? 100 : 0)
    );
  };
  const current = t.retard ? conflicts(t.retardHours) : Infinity;
  if (current === 0) return null;
  let best: { hours: number; n: number } | null = null;
  for (let h = 8; h <= 24; h++) {
    const n = conflicts(h);
    const dist = Math.abs(h - (t.retard ? t.retardHours : 14));
    if (
      !best ||
      n < best.n ||
      (n === best.n &&
        dist < Math.abs(best.hours - (t.retard ? t.retardHours : 14)))
    ) {
      best = { hours: h, n };
    }
  }
  if (!best || best.n >= current || best.n >= 100) return null;
  return best.hours;
}

export const cToF = (c: number) => Math.round((c * 9) / 5 + 32);
export const fToC = (f: number) => Math.round((((f - 32) * 5) / 9) * 2) / 2;

const tempNumber = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
});

/** "23.5 °C" / "74 °F", with a non-breaking space before the unit */
export function formatTemp(c: number, unit: Unit): string {
  return unit === "C"
    ? `${tempNumber.format(c)}\u00a0°C`
    : `${tempNumber.format(cToF(c))}\u00a0°F`;
}

/** A temperature range, such as 3 to 5 °C (written with an en dash) */
export function formatTempRange(
  lowC: number,
  highC: number,
  unit: Unit,
): string {
  const n = (c: number) => tempNumber.format(unit === "C" ? c : cToF(c));
  return `${n(lowC)}–${n(highC)}\u00a0°${unit}`;
}
