export const STEPS = 16;

/** 0 = off, 1 = hit, 2 = accented hit */
export type Step = 0 | 1 | 2;

export type TrackId =
  | "kick"
  | "snare"
  | "clap"
  | "closedHat"
  | "openHat"
  | "tom"
  | "rim"
  | "cowbell";

export interface TrackDef {
  id: TrackId;
  name: string;
  short: string;
  /** Vesper primitive palette used for the track's pads */
  hue: "mint" | "pink" | "purple" | "yellow" | "amber" | "teal" | "sky" | "red";
}

export const TRACKS: readonly TrackDef[] = [
  { id: "kick", name: "Kick", short: "BD", hue: "mint" },
  { id: "snare", name: "Snare", short: "SD", hue: "pink" },
  { id: "clap", name: "Clap", short: "CP", hue: "purple" },
  { id: "closedHat", name: "Closed hat", short: "CH", hue: "yellow" },
  { id: "openHat", name: "Open hat", short: "OH", hue: "amber" },
  { id: "tom", name: "Tom", short: "LT", hue: "teal" },
  { id: "rim", name: "Rim", short: "RS", hue: "sky" },
  { id: "cowbell", name: "Cowbell", short: "CB", hue: "red" },
];

export type Pattern = Record<TrackId, Step[]>;

export const emptyRow = (): Step[] => Array.from({ length: STEPS }, () => 0);

export const emptyPattern = (): Pattern =>
  Object.fromEntries(TRACKS.map((t) => [t.id, emptyRow()])) as Pattern;

/** Parses a 16-character row: `x` accent, `o` hit, anything else off */
const row = (s: string): Step[] =>
  Array.from({ length: STEPS }, (_, i) => {
    const c = s[i];
    return c === "x" ? 2 : c === "o" ? 1 : 0;
  });

const pattern = (rows: Partial<Record<TrackId, string>>): Pattern => {
  const p = emptyPattern();
  for (const { id } of TRACKS) {
    const s = rows[id];
    if (s !== undefined) p[id] = row(s);
  }
  return p;
};

export interface Preset {
  id: string;
  name: string;
  bpm: number;
  swing: number;
  pattern: Pattern;
}

export const PRESETS: readonly Preset[] = [
  {
    id: "four-on-the-floor",
    name: "Four on the floor",
    bpm: 124,
    swing: 54,
    pattern: pattern({
      kick: "x...x...x...x...",
      clap: "....x.......x...",
      closedHat: "o..oo..oo..oo..o",
      openHat: "..x...x...x...x.",
      rim: "...........o....",
    }),
  },
  {
    id: "boom-bap",
    name: "Boom bap",
    bpm: 90,
    swing: 62,
    pattern: pattern({
      kick: "x.....o..x....o.",
      snare: "....x.......x...",
      closedHat: "x.o.x.o.x.o.x.oo",
      openHat: "..............o.",
      rim: ".......o........",
    }),
  },
  {
    id: "breakbeat",
    name: "Breakbeat",
    bpm: 138,
    swing: 50,
    pattern: pattern({
      kick: "x.x.......xo....",
      snare: "....x..o.o..x..o",
      closedHat: "o.o.o.o.o.o.o.o.",
      openHat: "..........o.....",
      tom: "..............o.",
    }),
  },
  {
    id: "trap",
    name: "Trap",
    bpm: 140,
    swing: 50,
    pattern: pattern({
      kick: "x......o..x.....",
      snare: "........x.......",
      clap: "........x.......",
      closedHat: "x.o.x.o.xooox.oo",
      openHat: "...............o",
      tom: "...........o.o..",
    }),
  },
  {
    id: "electro",
    name: "Electro",
    bpm: 128,
    swing: 50,
    pattern: pattern({
      kick: "x.....x...x..o..",
      clap: "....x.......x...",
      closedHat: "oooxoooxoooxooox",
      tom: ".............o.o",
      cowbell: "x..o..o...x..o..",
    }),
  },
  {
    id: "dembow",
    name: "Dembow",
    bpm: 96,
    swing: 50,
    pattern: pattern({
      kick: "x...x...x...x...",
      snare: "...x..o....x..o.",
      closedHat: "o.o.o.o.o.o.o.o.",
      rim: "...o..x....o..x.",
      tom: "......o.......o.",
    }),
  },
];

export const presetById = (id: string | null) =>
  PRESETS.find((p) => p.id === id) ?? null;

export const clonePattern = (p: Pattern): Pattern =>
  Object.fromEntries(TRACKS.map((t) => [t.id, [...p[t.id]]])) as Pattern;

/**
 * Per-track hit probability per step position. These odds keep random
 * patterns musical. Kicks favour downbeats and hats stay busy, while snares and
 * claps favour the backbeat.
 */
const DENSITY: Record<TrackId, (i: number) => number> = {
  kick: (i) => (i === 0 ? 1 : i % 4 === 0 ? 0.45 : i % 2 === 0 ? 0.2 : 0.1),
  snare: (i) => (i === 4 || i === 12 ? 0.9 : i % 2 === 1 ? 0.12 : 0.05),
  clap: (i) => (i === 4 || i === 12 ? 0.45 : 0.03),
  closedHat: (i) => (i % 2 === 0 ? 0.85 : 0.4),
  openHat: (i) => (i % 4 === 2 ? 0.3 : 0.03),
  tom: (i) => (i >= 12 ? 0.22 : 0.05),
  rim: (i) => (i % 2 === 1 ? 0.16 : 0.04),
  cowbell: (i) => (i % 3 === 0 ? 0.12 : 0.03),
};

export const randomRow = (id: TrackId): Step[] =>
  Array.from({ length: STEPS }, (_, i) => {
    if (Math.random() >= DENSITY[id](i)) return 0;
    return Math.random() < (i % 4 === 0 ? 0.5 : 0.15) ? 2 : 1;
  });

export const randomPattern = (): Pattern => {
  const p = Object.fromEntries(
    TRACKS.map((t) => [t.id, randomRow(t.id)]),
  ) as Pattern;
  // an open hat on the same step as a closed hat gets choked, so drop the closed one
  p.closedHat = p.closedHat.map((s, i) => (p.openHat[i] ? 0 : s));
  return p;
};

export const rotateRow = (r: Step[], by: number): Step[] =>
  r.map((_, i) => r[(i - by + STEPS) % STEPS]);

export const isPatternEmpty = (p: Pattern) =>
  TRACKS.every((t) => p[t.id].every((s) => s === 0));
