import type { Conversation, Plan } from "../data/types";

import { HOUR, MINUTE } from "./clock";

/** reply-time targets per plan */
export const TARGET: Record<Plan, number> = {
  enterprise: 1 * HOUR,
  pro: 4 * HOUR,
  starter: 24 * HOUR,
};

export const PLAN_LABEL: Record<Plan, string> = {
  enterprise: "Enterprise",
  pro: "Pro",
  starter: "Starter",
};

/** due soon: this much time or less left before the target */
export const SOON = 30 * MINUTE;

export type ClockState = "ok" | "soon" | "over";

export interface ReplyClock {
  wait: number;
  target: number;
  left: number;
  dueAt: number;
  /** share of the target used, 0 to 1+ */
  used: number;
  state: ClockState;
}

export function clockState(left: number): ClockState {
  if (left < 0) return "over";
  if (left <= SOON) return "soon";
  return "ok";
}

/** the reply clock of a conversation that's waiting on us, or null */
export function replyClock(
  conversation: Conversation,
  plan: Plan,
  now: number,
): ReplyClock | null {
  if (conversation.status !== "open" || conversation.waitingSince === null)
    return null;
  const target = TARGET[plan];
  // whole minutes, once: waited + left always add up to the target wherever they're shown
  const wait =
    Math.floor(Math.max(0, now - conversation.waitingSince) / MINUTE) * MINUTE;
  const left = target - wait;
  return {
    wait,
    target,
    left,
    dueAt: conversation.waitingSince + target,
    used: wait / target,
    state: clockState(left),
  };
}

export const STATE_TEXT: Record<ClockState, string> = {
  ok: "text-vesper-text-secondary",
  soon: "text-vesper-text-warning",
  over: "text-vesper-text-error",
};

export const STATE_FILL: Record<ClockState, string> = {
  ok: "var(--vesper-color-icon-tertiary)",
  soon: "var(--vesper-color-background-warning-base)",
  over: "var(--vesper-color-background-error-base)",
};
