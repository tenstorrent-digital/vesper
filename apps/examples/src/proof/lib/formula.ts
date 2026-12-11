/** A bread formula, expressed in baker's percentages (relative to total flour). */
export interface Formula {
  /** id of the preset or saved formula this was based on */
  baseId: string;
  name: string;
  /** total hydration in % of total flour, including the levain's water */
  hydration: number;
  /** salt in % of total flour */
  salt: number;
  /** levain weight in % of total flour (levain is kept at 100% hydration) */
  levain: number;
  /** flour mix in % of total flour; bread flour is the remainder */
  wholeWheat: number;
  rye: number;
  loaves: number;
  /** dough weight per loaf, grams */
  loafWeight: number;
}

export interface SavedFormula extends Formula {
  id: string;
  savedAt: number;
}

export interface Preset extends Formula {
  id: string;
  blurb: string;
}

export const PRESETS: Preset[] = [
  {
    id: "country",
    baseId: "country",
    name: "Country loaf",
    blurb: "Open crumb, mild tang. The everyday loaf.",
    hydration: 75,
    salt: 2,
    levain: 20,
    wholeWheat: 10,
    rye: 5,
    loaves: 2,
    loafWeight: 900,
  },
  {
    id: "whole-wheat",
    baseId: "whole-wheat",
    name: "Half whole wheat",
    blurb: "Nutty and thirsty. Ferments a little faster.",
    hydration: 82,
    salt: 2.1,
    levain: 22,
    wholeWheat: 50,
    rye: 0,
    loaves: 2,
    loafWeight: 900,
  },
  {
    id: "rye",
    baseId: "rye",
    name: "Light rye",
    blurb: "40% rye, dense and sour. Fewer folds.",
    hydration: 78,
    salt: 2,
    levain: 25,
    wholeWheat: 0,
    rye: 40,
    loaves: 1,
    loafWeight: 1000,
  },
  {
    id: "beginner",
    baseId: "beginner",
    name: "First loaf",
    blurb: "Lower hydration, forgiving to shape.",
    hydration: 68,
    salt: 2,
    levain: 20,
    wholeWheat: 0,
    rye: 0,
    loaves: 1,
    loafWeight: 800,
  },
];

const gramsNumber = new Intl.NumberFormat();

/** "1,800 g", with a non-breaking space before the unit */
export const formatGrams = (g: number) =>
  `${gramsNumber.format(Math.round(g))}\u00a0g`;

export const LOAF_WEIGHTS = [500, 650, 800, 900, 1000, 1200];

export function breadFlourPct(f: Formula): number {
  return Math.max(0, 100 - f.wholeWheat - f.rye);
}

export interface IngredientLine {
  key: string;
  name: string;
  pct: number | null;
  grams: number;
  note?: string;
}

export interface Ingredients {
  totalDough: number;
  totalFlour: number;
  /** levain build (feed the starter) */
  levainBuild: IngredientLine[];
  /** autolyse: flours + most of the water */
  autolyse: IngredientLine[];
  /** added at mix time */
  mix: IngredientLine[];
  /** everything in the final dough, for the summary table */
  finalDough: IngredientLine[];
}

const round = (n: number) => Math.round(n);

/**
 * Scales a formula to grams. Hydration is total hydration: the levain's flour and water
 * count towards the total flour and water.
 */
export function computeIngredients(
  f: Formula,
  unit: "C" | "F" = "C",
): Ingredients {
  const h = f.hydration / 100;
  const s = f.salt / 100;
  const totalDough = f.loaves * f.loafWeight;
  const totalFlour = totalDough / (1 + h + s);
  const levain = totalFlour * (f.levain / 100);
  const levainFlour = levain / 2;
  const levainWater = levain / 2;
  const addedFlour = totalFlour - levainFlour;
  const addedWater = totalFlour * h - levainWater;
  const salt = totalFlour * s;

  // Hold back a little water to dissolve the salt at mix time (bassinage).
  const reserve = Math.min(addedWater * 0.06, 40);

  const flourLines: IngredientLine[] = [
    {
      key: "bread",
      name: "Bread flour",
      pct: breadFlourPct(f),
      grams: addedFlour * (breadFlourPct(f) / 100),
    },
    {
      key: "ww",
      name: "Whole wheat flour",
      pct: f.wholeWheat,
      grams: addedFlour * (f.wholeWheat / 100),
    },
    {
      key: "rye",
      name: "Rye flour",
      pct: f.rye,
      grams: addedFlour * (f.rye / 100),
    },
  ].filter((l) => (l.pct ?? 0) > 0);

  // 1:5:5 build, with 10% extra so there's some left to keep the starter going
  const buildTotal = levain * 1.1;
  const seed = buildTotal / 11;

  return {
    totalDough: round(totalDough),
    totalFlour: round(totalFlour),
    levainBuild: [
      { key: "seed", name: "Ripe starter", pct: null, grams: round(seed) },
      {
        key: "lflour",
        name: f.rye >= 30 ? "Rye flour" : "Flour (any mix)",
        pct: null,
        grams: round(seed * 5),
      },
      {
        key: "lwater",
        name: "Water",
        pct: null,
        grams: round(seed * 5),
        note: unit === "C" ? "about 26\u00a0°C" : "about 79\u00a0°F",
      },
    ],
    autolyse: [
      ...flourLines.map((l) => ({ ...l, grams: round(l.grams) })),
      {
        key: "water",
        name: "Water",
        pct: null,
        grams: round(addedWater - reserve),
        note: `hold back ${round(reserve)}\u00a0g`,
      },
    ],
    mix: [
      { key: "levain", name: "Levain", pct: f.levain, grams: round(levain) },
      { key: "salt", name: "Salt", pct: f.salt, grams: round(salt) },
      {
        key: "reserve",
        name: "Reserved water",
        pct: null,
        grams: round(reserve),
      },
    ],
    finalDough: [
      ...flourLines.map((l) => ({ ...l, grams: round(l.grams) })),
      {
        key: "water",
        name: "Water",
        pct: round((addedWater / totalFlour) * 1000) / 10,
        grams: round(addedWater),
      },
      {
        key: "levain",
        name: "Levain (100% hydration)",
        pct: f.levain,
        grams: round(levain),
      },
      { key: "salt", name: "Salt", pct: f.salt, grams: round(salt) },
    ],
  };
}

export function formulaEquals(a: Formula, b: Formula): boolean {
  return (
    a.hydration === b.hydration &&
    a.salt === b.salt &&
    a.levain === b.levain &&
    a.wholeWheat === b.wholeWheat &&
    a.rye === b.rye &&
    a.loaves === b.loaves &&
    a.loafWeight === b.loafWeight
  );
}

export function formulaSummary(f: Formula): string {
  const parts = [`${f.hydration}% water`, `${f.levain}% levain`];
  if (f.wholeWheat) parts.push(`${f.wholeWheat}% WW`);
  if (f.rye) parts.push(`${f.rye}% rye`);
  return parts.join(" · ");
}
