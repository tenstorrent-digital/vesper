import { useEffect, useState } from "react";

import { PRESETS, type Formula, type SavedFormula } from "./formula";
import { toLocalInput, type StepTemplate, type Timing } from "./schedule";

export interface BakeStep extends StepTemplate {
  plannedStart: number;
  completedAt?: number;
  note: string;
}

export interface Bake {
  id: string;
  formula: Formula;
  kitchenTempC: number;
  unit: "C" | "F";
  startedAt: number;
  plannedOutAt: number;
  steps: BakeStep[];
}

export type Rating = "brick" | "okay" | "good" | "great";

export interface JournalEntry {
  id: string;
  name: string;
  formula: Formula;
  kitchenTempC: number;
  startedAt: number;
  finishedAt: number;
  rating: Rating;
  notes: string;
  stepNotes: { title: string; note: string }[];
}

export const RATINGS: { value: Rating; text: string }[] = [
  { value: "brick", text: "Brick" },
  { value: "okay", text: "Okay" },
  { value: "good", text: "Good" },
  { value: "great", text: "Great" },
];

function read<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw != null) return JSON.parse(raw) as T;
  } catch {
    // ignore unreadable storage
  }
  return fallback();
}

/** useState that is mirrored to localStorage */
export function useStored<T>(key: string, fallback: () => T) {
  const [value, setValue] = useState<T>(() => read(key, fallback));
  useEffect(() => {
    try {
      if (value === null || value === undefined) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // storage full or blocked: the app still works for this session
    }
  }, [key, value]);
  return [value, setValue] as const;
}

export const KEYS = {
  formula: "proof:formula",
  timing: "proof:timing",
  saved: "proof:saved-formulas",
  bake: "proof:active-bake",
  journal: "proof:journal",
  prefs: "proof:prefs",
};

export function defaultTiming(): Timing {
  // The first 10 AM that leaves enough time for a full overnight bake (~30 h)
  const d = new Date(Date.now() + 30 * 3_600_000);
  if (d.getHours() >= 10) d.setDate(d.getDate() + 1);
  d.setHours(10, 0, 0, 0);
  return {
    mode: "ready",
    at: toLocalInput(d.getTime()),
    kitchenTempC: 23,
    unit: "C",
    retard: true,
    retardHours: 14,
  };
}

export function defaultFormula(): Formula {
  const { id: _id, blurb: _blurb, ...f } = PRESETS[0];
  return f;
}

export interface Prefs {
  chime: boolean;
  keepAwake: boolean;
  /** single-key shortcuts (D, U, +, N, 1 to 3), which can be turned off (WCAG 2.1.4) */
  shortcuts?: boolean;
}

export const defaultPrefs = (): Prefs => ({
  chime: true,
  keepAwake: true,
  shortcuts: true,
});

export function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

const DAY = 86_400_000;

const strip = ({
  id: _i,
  blurb: _b,
  ...f
}: (typeof PRESETS)[number]): Formula => f;

export function seedJournal(): JournalEntry[] {
  const now = Date.now();
  const country = PRESETS[0];
  const ww = PRESETS[1];
  return [
    {
      id: "seed-3",
      name: "Half whole wheat",
      formula: strip(ww),
      kitchenTempC: 21,
      startedAt: now - 6 * DAY,
      finishedAt: now - 5 * DAY,
      rating: "great",
      notes:
        "Best crumb yet. Extra 30 min of bulk because the kitchen was cold, and it paid off. Ear on both loaves.",
      stepNotes: [
        {
          title: "Bulk ferment",
          note: "Only 40% risen at the planned time, gave it another 35 min.",
        },
        {
          title: "Shape",
          note: "Dough was strong, held a tight batard easily.",
        },
      ],
    },
    {
      id: "seed-2",
      name: "Country loaf",
      formula: { ...strip(country), hydration: 80 },
      kitchenTempC: 25,
      startedAt: now - 13 * DAY,
      finishedAt: now - 12 * DAY,
      rating: "okay",
      notes:
        "Pushed hydration to 80%. Spread a bit in the oven; slightly over-proofed. Tasty, though.",
      stepNotes: [
        {
          title: "Mix in levain & salt",
          note: "Very slack, took longer to come together.",
        },
        { title: "Bake", note: "Pale bottom, try the lower rack next time." },
      ],
    },
    {
      id: "seed-1",
      name: "First loaf",
      formula: strip(PRESETS[3]),
      kitchenTempC: 22,
      startedAt: now - 27 * DAY,
      finishedAt: now - 26 * DAY,
      rating: "brick",
      notes:
        "Starter wasn’t ready. Dense, gummy middle. Lesson: do the float test.",
      stepNotes: [
        { title: "Feed the starter", note: "Barely rose. Should have waited." },
      ],
    },
  ];
}

export type { SavedFormula };
