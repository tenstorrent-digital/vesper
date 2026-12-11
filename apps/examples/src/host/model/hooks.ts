import { useEffect, useMemo, useState } from "react";

import type { Party } from "./types";

import {
  planTables,
  tableViews,
  type TablePlan,
  type TableView,
} from "./derive";
import { useRoute, type View } from "./route";
import { isSnapshot, useNight, useNow } from "./store";

// one floor per night and clock, shared by every component, and the plan before
// it, so that the next plan keeps parties on their tables (see planTables)
let last: { night: object; now: number; floor: Floor } | null = null;

// the plan's memory is saved with the night, so that a reload keeps its promises
const PLAN_KEY = "host.plan.v1";
type Memory = Map<string, { tableIds: string[]; at: number }>;
function loadMemory(): Memory | undefined {
  if (isSnapshot) return undefined;
  try {
    const raw = localStorage.getItem(PLAN_KEY);
    return raw
      ? new Map(
          JSON.parse(raw) as [string, { tableIds: string[]; at: number }][],
        )
      : undefined;
  } catch {
    return undefined;
  }
}
function saveMemory(plan: TablePlan) {
  if (isSnapshot) return;
  try {
    const entries = [...plan.byParty].map(([id, entry]) => [
      id,
      { tableIds: entry.tableIds, at: entry.at },
    ]);
    localStorage.setItem(PLAN_KEY, JSON.stringify(entries));
  } catch {
    // storage full or blocked: the plan starts fresh after a reload
  }
}
let memory = loadMemory();

interface Floor {
  parties: Party[];
  now: number;
  views: Map<string, TableView>;
  plan: TablePlan;
  ready: TablePlan["ready"];
}

/** The night, the clock, and what they say about every table, computed once per change. */
export function useFloor(): Floor {
  const night = useNight();
  const now = useNow();
  return useMemo(() => {
    if (last && last.night === night && last.now === now) return last.floor;
    const views = tableViews(night.parties, now);
    // a clock that went back (the night started over) starts the plan fresh
    const previous = last
      ? now >= last.now
        ? last.floor.plan.byParty
        : undefined
      : memory;
    const plan = planTables(night.parties, views, now, { previous });
    const floor = {
      parties: night.parties,
      now,
      views,
      plan,
      ready: plan.ready,
    };
    // a cache that every component shares on purpose (see `last` above)
    // oxlint-disable-next-line react/globals
    last = { night, now, floor };
    // the saved memory seeds only the first plan after a load
    // oxlint-disable-next-line react/globals
    memory = undefined;
    saveMemory(plan);
    return floor;
  }, [night, now]);
}

export function useMedia(query: string) {
  const [matches, setMatches] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const list = matchMedia(query);
    const onChange = () => setMatches(list.matches);
    list.addEventListener("change", onChange);
    onChange();
    return () => list.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

/** The two-pane tablet layout starts here; below it, the phone layout. */
export const WIDE = "(min-width: 1024px)";

/** The view on screen, which is the one in the URL or else the device's own (the floor on a tablet and Tonight on a phone). */
export function useView(): View {
  const route = useRoute();
  const wide = useMedia(WIDE);
  if (route.explicit) return route.view;
  // a party being seated, texted or added belongs to the queue, on any device
  if (route.seat || route.text || route.add) return wide ? "floor" : "waiting";
  return wide ? "floor" : "night";
}
