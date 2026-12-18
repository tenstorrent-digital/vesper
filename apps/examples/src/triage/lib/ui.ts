import { useSyncExternalStore } from "react";

import type { Plan } from "../data/types";

import { START_OPEN, START_PLAN, START_QUERY } from "./params";

export type MenuId = "assign" | "snooze" | "tags" | "priority" | null;
export type ModalId = "shortcuts" | "replies" | null;
export type ComposerMode = "reply" | "note";

export interface UIState {
  menu: MenuId;
  modal: ModalId;
  composerMode: ComposerMode;
  /** bumped to ask the composer to take focus */
  composerFocus: number;
  /** bumped to ask the search field to take focus */
  searchFocus: number;
  customerSheet: boolean;
  navSheet: boolean;
  query: string;
  plan: Plan | null;
  /** a saved reply waiting to be inserted into the composer */
  insert: { text: string; n: number } | null;
  /**
   * a conversation that just got its reply stays in its row, clock stopped,
   * until you move on or the undo window closes; `dueAt` keeps its place
   */
  linger: { id: string; dueAt: number } | null;
  /** E on a conversation a teammate is replying to asks once */
  confirmClose: string | null;
  /** bumped to scroll the open thread to its newest message */
  threadBottom: number;
}

const startMenu =
  START_OPEN === "assign" ||
  START_OPEN === "snooze" ||
  START_OPEN === "tags" ||
  START_OPEN === "priority"
    ? START_OPEN
    : null;

let ui: UIState = {
  menu: startMenu,
  modal:
    START_OPEN === "shortcuts" || START_OPEN === "replies" ? START_OPEN : null,
  composerMode: START_OPEN === "note" ? "note" : "reply",
  composerFocus: START_OPEN === "note" ? 1 : 0,
  searchFocus: 0,
  customerSheet: START_OPEN === "customer",
  navSheet: START_OPEN === "nav",
  query: START_QUERY,
  plan:
    START_PLAN === "enterprise" ||
    START_PLAN === "pro" ||
    START_PLAN === "starter"
      ? START_PLAN
      : null,
  insert: null,
  linger: null,
  confirmClose: null,
  threadBottom: 0,
};

const listeners = new Set<() => void>();

export function setUI(
  next: Partial<UIState> | ((current: UIState) => Partial<UIState>),
) {
  const patch = typeof next === "function" ? next(ui) : next;
  ui = { ...ui, ...patch };
  for (const listener of listeners) listener();
}

export const getUI = () => ui;

export function useUI<T>(selector: (state: UIState) => T): T {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => selector(ui),
    () => selector(ui),
  );
}

export function focusComposer(mode: ComposerMode) {
  setUI((current) => ({
    composerMode: mode,
    composerFocus: current.composerFocus + 1,
  }));
}
