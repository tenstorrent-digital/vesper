import { useMemo } from "react";

import type { ViewId } from "../lib/router";
import type { Conversation, Customer, Plan } from "./types";

import { short } from "../lib/format";
import { VIEWS } from "../lib/router";
import { replyClock, type ReplyClock } from "../lib/sla";
import { ME, customerById } from "./seed";
import { useStore } from "./store";

export interface Row {
  conversation: Conversation;
  customer: Customer;
  clock: ReplyClock | null;
  /** just replied: stays in place with its clock stopped */
  lingering?: boolean;
}

export type Linger = { id: string; dueAt: number } | null;

export const VIEW_LABEL: Record<ViewId, string> = {
  queue: "Queue",
  mine: "Assigned to me",
  unassigned: "Unassigned",
  waiting: "Waiting on customer",
  snoozed: "Snoozed",
  closed: "Closed",
};

/** the views where conversations wait on us, sorted by time left */
export const OPEN_VIEWS: ViewId[] = ["queue", "mine", "unassigned"];

function inView(conversation: Conversation, view: ViewId) {
  switch (view) {
    case "queue":
      return conversation.status === "open";
    case "mine":
      return conversation.status === "open" && conversation.assignee === ME;
    case "unassigned":
      return conversation.status === "open" && conversation.assignee === null;
    case "waiting":
      return conversation.status === "pending";
    case "snoozed":
      return conversation.status === "snoozed";
    default:
      return conversation.status === "closed";
  }
}

export function matches(
  row: Pick<Row, "conversation" | "customer">,
  query: string,
) {
  if (!query) return true;
  const q = query.toLowerCase().replace(/^#/, "");
  const { conversation, customer } = row;
  return (
    conversation.subject.toLowerCase().includes(q) ||
    customer.name.toLowerCase().includes(q) ||
    customer.contact.name.toLowerCase().includes(q) ||
    String(conversation.number).includes(q) ||
    conversation.tags.some((tag) => tag.includes(q)) ||
    conversation.messages.some(
      (message) =>
        message.kind !== "event" && message.body.toLowerCase().includes(q),
    )
  );
}

export function buildRows(
  conversations: Conversation[],
  view: ViewId,
  now: number,
  linger: Linger = null,
): Row[] {
  const lingerHere = (conversation: Conversation) =>
    linger !== null &&
    conversation.id === linger.id &&
    OPEN_VIEWS.includes(view) &&
    conversation.status === "pending";
  const rows: Row[] = conversations
    .filter(
      (conversation) => inView(conversation, view) || lingerHere(conversation),
    )
    .map((conversation) => {
      const customer = customerById[conversation.customerId];
      return {
        conversation,
        customer,
        clock: replyClock(conversation, customer.plan, now),
        lingering: lingerHere(conversation),
      };
    });
  const due = (row: Row) =>
    row.lingering ? linger!.dueAt : (row.clock?.dueAt ?? Infinity);
  switch (view) {
    case "waiting":
      return rows.toSorted(
        (a, b) =>
          (b.conversation.repliedAt ?? 0) - (a.conversation.repliedAt ?? 0),
      );
    case "snoozed":
      return rows.toSorted(
        (a, b) =>
          (a.conversation.snoozedUntil ?? 0) -
          (b.conversation.snoozedUntil ?? 0),
      );
    case "closed":
      return rows.toSorted(
        (a, b) =>
          (b.conversation.closedAt ?? 0) - (a.conversation.closedAt ?? 0),
      );
    default:
      return rows.toSorted((a, b) => due(a) - due(b));
  }
}

export function filterRows(rows: Row[], query: string, plan: Plan | null) {
  return rows.filter(
    (row) => (!plan || row.customer.plan === plan) && matches(row, query),
  );
}

export function useViewRows(view: ViewId, now: number, linger: Linger = null) {
  const conversations = useStore((state) => state.conversations);
  return useMemo(
    () => buildRows(conversations, view, now, linger),
    [conversations, view, now, linger],
  );
}

/** what a search finds in the other views, for "no results" */
export function useMatchesElsewhere(
  query: string,
  current: ViewId,
  now: number,
) {
  const conversations = useStore((state) => state.conversations);
  return useMemo(() => {
    if (!query) return [];
    const found: { view: ViewId; rows: Row[] }[] = [];
    for (const view of ["queue", "waiting", "snoozed", "closed"] as ViewId[]) {
      if (view === current) continue;
      const rows = buildRows(conversations, view, now).filter((row) =>
        matches(row, query),
      );
      if (rows.length) found.push({ view, rows });
    }
    return found;
  }, [conversations, query, current, now]);
}

export function useCounts() {
  const conversations = useStore((state) => state.conversations);
  return useMemo(() => {
    const counts: Record<ViewId, number> = {
      queue: 0,
      mine: 0,
      unassigned: 0,
      waiting: 0,
      snoozed: 0,
      closed: 0,
    };
    for (const conversation of conversations)
      for (const view of VIEWS) if (inView(conversation, view)) counts[view]++;
    return counts;
  }, [conversations]);
}

/** a teammate's most urgent open conversation, as the assign menus show it: "next 35m over" */
export function nextDeadline(
  conversations: Conversation[],
  agent: string,
  now: number,
): string {
  let best: ReplyClock | null = null;
  for (const conversation of conversations) {
    if (conversation.status !== "open" || conversation.assignee !== agent)
      continue;
    const clock = replyClock(
      conversation,
      customerById[conversation.customerId].plan,
      now,
    );
    if (clock && (!best || clock.dueAt < best.dueAt)) best = clock;
  }
  if (!best) return "nothing open";
  return best.left < 0
    ? `next ${short(-best.left)} over`
    : `next ${short(best.left)} left`;
}
