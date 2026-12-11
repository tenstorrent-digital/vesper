import type { Mixer } from "./audio/engine";

import {
  PRESETS,
  STEPS,
  TRACKS,
  clonePattern,
  emptyPattern,
  emptyRow,
  presetById,
  randomPattern,
  randomRow,
  rotateRow,
  type Pattern,
  type Step,
  type TrackId,
} from "./patterns";

export const BPM_MIN = 60;
export const BPM_MAX = 200;
export const SWING_MIN = 50;
export const SWING_MAX = 75;

export interface SeqState {
  pattern: Pattern;
  bpm: number;
  swing: number;
  mixer: Mixer;
  master: number;
  /** The preset the pattern was loaded from, until it's edited */
  presetId: string | null;
  /** Earlier patterns, most recent last */
  past: Pattern[];
}

export type Action =
  | {
      type: "setStep";
      track: TrackId;
      step: number;
      value: Step;
      record?: boolean;
    }
  | { type: "checkpoint" }
  | { type: "loadPreset"; id: string }
  | { type: "clear" }
  | { type: "randomize" }
  | { type: "undo" }
  | { type: "clearTrack"; track: TrackId }
  | { type: "randomizeTrack"; track: TrackId }
  | { type: "rotateTrack"; track: TrackId; by: number }
  | { type: "fillTrack"; track: TrackId; every: number }
  | { type: "setBpm"; bpm: number }
  | { type: "setSwing"; swing: number }
  | { type: "setVolume"; track: TrackId; volume: number }
  | { type: "toggleMute"; track: TrackId }
  | { type: "toggleSolo"; track: TrackId }
  | { type: "setMaster"; volume: number };

const HISTORY = 60;

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Math.round(n)));

const defaultMixer = (): Mixer =>
  Object.fromEntries(
    TRACKS.map((t) => [t.id, { volume: 80, mute: false, solo: false }]),
  ) as Mixer;

export const initialState = (): SeqState => {
  const preset = PRESETS[0];
  return {
    pattern: clonePattern(preset.pattern),
    bpm: preset.bpm,
    swing: preset.swing,
    mixer: defaultMixer(),
    master: 80,
    presetId: preset.id,
    past: [],
  };
};

/** Pushes the current pattern onto the undo stack and swaps in a new one */
const withPattern = (
  state: SeqState,
  pattern: Pattern,
  presetId: string | null = null,
): SeqState => ({
  ...state,
  pattern,
  presetId,
  past: [...state.past, state.pattern].slice(-HISTORY),
});

const withRow = (state: SeqState, track: TrackId, row: Step[]) =>
  withPattern(state, { ...state.pattern, [track]: row });

export function reducer(state: SeqState, action: Action): SeqState {
  switch (action.type) {
    case "checkpoint":
      return { ...state, past: [...state.past, state.pattern].slice(-HISTORY) };
    case "setStep": {
      if (state.pattern[action.track][action.step] === action.value)
        return state;
      const row = [...state.pattern[action.track]];
      row[action.step] = action.value;
      const pattern = { ...state.pattern, [action.track]: row };
      return action.record === false
        ? { ...state, pattern, presetId: null }
        : withPattern(state, pattern);
    }
    case "loadPreset": {
      const preset = presetById(action.id);
      if (!preset) return state;
      return {
        ...withPattern(state, clonePattern(preset.pattern), preset.id),
        bpm: preset.bpm,
        swing: preset.swing,
      };
    }
    case "clear":
      return withPattern(state, emptyPattern());
    case "randomize":
      return withPattern(state, randomPattern());
    case "undo": {
      const previous = state.past.at(-1);
      if (!previous) return state;
      return {
        ...state,
        pattern: previous,
        presetId: null,
        past: state.past.slice(0, -1),
      };
    }
    case "clearTrack":
      return withRow(state, action.track, emptyRow());
    case "randomizeTrack":
      return withRow(state, action.track, randomRow(action.track));
    case "rotateTrack":
      return withRow(
        state,
        action.track,
        rotateRow(state.pattern[action.track], action.by),
      );
    case "fillTrack":
      return withRow(
        state,
        action.track,
        Array.from({ length: STEPS }, (_, i): Step =>
          i % action.every === 0 ? (i % 4 === 0 ? 2 : 1) : 0,
        ),
      );
    case "setBpm":
      return { ...state, bpm: clamp(action.bpm, BPM_MIN, BPM_MAX) };
    case "setSwing":
      return { ...state, swing: clamp(action.swing, SWING_MIN, SWING_MAX) };
    case "setVolume":
      return {
        ...state,
        mixer: {
          ...state.mixer,
          [action.track]: {
            ...state.mixer[action.track],
            volume: clamp(action.volume, 0, 100),
          },
        },
      };
    case "toggleMute": {
      const ch = state.mixer[action.track];
      return {
        ...state,
        mixer: { ...state.mixer, [action.track]: { ...ch, mute: !ch.mute } },
      };
    }
    case "toggleSolo": {
      const ch = state.mixer[action.track];
      return {
        ...state,
        mixer: { ...state.mixer, [action.track]: { ...ch, solo: !ch.solo } },
      };
    }
    case "setMaster":
      return { ...state, master: clamp(action.volume, 0, 100) };
  }
}

/* persistence */

const STORAGE_KEY = "pulse:v1";

const isStep = (n: unknown): n is Step => n === 0 || n === 1 || n === 2;

/** Loads saved state, ignoring anything malformed. A `?preset=<id>` in the URL overrides it. */
export function loadState(): SeqState {
  const base = initialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<SeqState>;
      for (const t of TRACKS) {
        const row = saved.pattern?.[t.id];
        if (Array.isArray(row) && row.length === STEPS && row.every(isStep)) {
          base.pattern[t.id] = row;
        }
        const ch = saved.mixer?.[t.id];
        if (ch && typeof ch.volume === "number") {
          base.mixer[t.id] = {
            volume: clamp(ch.volume, 0, 100),
            mute: Boolean(ch.mute),
            solo: Boolean(ch.solo),
          };
        }
      }
      if (typeof saved.bpm === "number")
        base.bpm = clamp(saved.bpm, BPM_MIN, BPM_MAX);
      if (typeof saved.swing === "number")
        base.swing = clamp(saved.swing, SWING_MIN, SWING_MAX);
      if (typeof saved.master === "number")
        base.master = clamp(saved.master, 0, 100);
      base.presetId =
        typeof saved.presetId === "string" ? saved.presetId : null;
    }
  } catch {
    // corrupt or unavailable storage: start fresh
  }

  // `?preset=<id>` loads a preset, unless it's the one you were already editing
  const params = new URLSearchParams(window.location.search);
  const fromUrl = params.get("preset");
  if (fromUrl === "empty") {
    base.pattern = emptyPattern();
    base.presetId = null;
  } else if (fromUrl !== base.presetId) {
    const preset = presetById(fromUrl);
    if (preset) {
      base.pattern = clonePattern(preset.pattern);
      base.bpm = preset.bpm;
      base.swing = preset.swing;
      base.presetId = preset.id;
    }
  }
  return base;
}

export function saveState(state: SeqState) {
  try {
    const { pattern, bpm, swing, mixer, master, presetId } = state;
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ pattern, bpm, swing, mixer, master, presetId }),
    );
  } catch {
    // storage full or blocked; the session keeps working
  }
}
