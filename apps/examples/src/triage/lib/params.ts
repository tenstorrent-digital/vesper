import { CLOCK_SET } from "./clock";

/*
 * Screenshot and demo states, read once at load:
 *   ?state=empty | mine-empty | loading | logs-error | collision
 *   ?open=shortcuts | replies | assign | snooze | tags | priority | customer | nav | note | command
 *   ?q=webhook  ?plan=enterprise  ?reset  ?live=0
 */
const params = new URLSearchParams(window.location.search);

export type StartState =
  | "empty"
  | "mine-empty"
  | "loading"
  | "logs-error"
  | "collision"
  | null;
export type StartOpen =
  | "shortcuts"
  | "replies"
  | "assign"
  | "snooze"
  | "tags"
  | "priority"
  | "customer"
  | "nav"
  | "note"
  | null;

export const START_STATE = (params.get("state") as StartState) ?? null;
export const START_OPEN = (params.get("open") as StartOpen) ?? null;
export const START_QUERY = params.get("q") ?? "";
export const START_PLAN = params.get("plan");
export const RESET = params.has("reset");
/** new conversations and customer replies arrive on their own, unless the clock is pinned */
export const LIVE = !CLOCK_SET && params.get("live") !== "0";
