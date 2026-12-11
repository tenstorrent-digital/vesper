import { addToast, type ToastHandle } from "@tenstorrent/vesper/toast";

import type { AgentId } from "../data/types";
import type { Row } from "../data/views";

import { getPresence } from "../data/presence";
import { agentById, agentOf, customerById, ME } from "../data/seed";
import {
  close,
  finishSending,
  findConversation,
  reopen,
  restore,
  restoreAll,
  sendReply,
  snooze,
  unassignAll,
  wake,
} from "../data/store";
import { DAY, HOUR, now } from "./clock";
import { clockTime, long, whenFuture } from "./format";
import { inboxPath, navigate, type ViewId } from "./router";
import { TARGET } from "./sla";
import { getUI, setUI } from "./ui";

/** how long a sent reply can still be taken back */
export const UNDO_MS = 6000;

/*
 * Every action toast offers one Undo. The most recent one is also on the
 * keyboard (Z, or ⌘Z outside a text field), so a run of E, J, ⌘↵ never needs the mouse.
 */
let lastUndo: { run: () => void; handle: ToastHandle; until: number } | null =
  null;

function undoToast(
  content: string,
  altText: string,
  run: () => void,
  timeout: number,
) {
  const handle = addToast({
    content,
    timeout,
    action: {
      content: (
        <span className="inline-flex items-center gap-vesper-1">
          Undo
          <span
            aria-hidden="true"
            className="kbd-hint inline-flex h-vesper-4 min-w-vesper-4 items-center justify-center rounded-vesper-half border border-current px-vesper-half opacity-60"
          >
            Z
          </span>
        </span>
      ),
      altText,
      handler: () => {
        lastUndo = null;
        handle.dismiss();
        run();
      },
    },
  });
  lastUndo = { run, handle, until: Date.now() + timeout };
}

/** Z: take back the last action, while its toast is up */
export function undoLast(): boolean {
  if (!lastUndo || Date.now() > lastUndo.until) return false;
  const { run, handle } = lastUndo;
  lastUndo = null;
  handle.dismiss();
  run();
  return true;
}

export interface TriageContext {
  view: ViewId;
  /** the rows of the current view, in order, before the action */
  rows: Row[];
  phone: boolean;
}

/** the conversation to show after one leaves the list: the next row, else the previous */
export function neighbour(rows: Row[], id: string): string | null {
  const index = rows.findIndex((row) => row.conversation.id === id);
  if (index === -1) return rows[0]?.conversation.id ?? null;
  return (
    rows[index + 1]?.conversation.id ?? rows[index - 1]?.conversation.id ?? null
  );
}

function advance(context: TriageContext, id: string) {
  if (context.phone) {
    navigate(inboxPath(context.view), { replace: true });
    return;
  }
  navigate(inboxPath(context.view, neighbour(context.rows, id)), {
    replace: true,
  });
}

const nameOf = (id: string) => {
  const conversation = findConversation(id);
  return conversation
    ? customerById[conversation.customerId].name
    : "Conversation";
};

export function closeConversation(
  id: string,
  context: TriageContext,
  options: { confirmed?: boolean } = {},
) {
  const before = findConversation(id);
  if (!before) return;
  const name = nameOf(id);
  // a teammate is writing to this customer right now: ask once, as send does
  const here = getPresence(id);
  if (
    !options.confirmed &&
    before.status !== "closed" &&
    here?.replying &&
    here.agent !== ME
  ) {
    setUI({ confirmClose: id });
    return;
  }
  if (before.status === "closed") {
    reopen(id);
    addToast({ content: `Reopened ${name}`, timeout: 4000 });
    return;
  }
  // closing on a customer who's still waiting deserves a word
  const unanswered = before.status === "open" && before.waitingSince !== null;
  close(id);
  advance(context, id);
  undoToast(
    unanswered ? `Closed ${name} without a reply` : `Closed ${name}`,
    "Reopen it from Closed",
    () => {
      restore(before);
      navigate(inboxPath(context.view, id), { replace: true });
    },
    unanswered ? 8000 : 5000,
  );
}

export function snoozeConversation(
  id: string,
  until: number,
  context: TriageContext,
) {
  const before = findConversation(id);
  if (!before) return;
  const waiting = before.status === "open" && before.waitingSince !== null;
  snooze(id, until);
  advance(context, id);
  undoToast(
    `Snoozed ${nameOf(id)} until ${whenFuture(until, now())}${waiting ? " without a reply" : ""}`,
    "Find it in Snoozed",
    () => {
      restore(before);
      navigate(inboxPath(context.view, id), { replace: true });
    },
    5000,
  );
}

export function wakeConversation(id: string) {
  const before = findConversation(id);
  if (!before) return;
  wake(id);
  navigate(inboxPath("queue", id), { replace: true });
  undoToast(
    `${nameOf(id)} is back in the queue`,
    "Snooze it again from the conversation",
    () => restore(before),
    4000,
  );
}

/** sends a reply and stops the clock, with an Undo toast to take it back */
export function sendAndToast(
  id: string,
  body: string,
  options: {
    andClose: boolean;
    context: TriageContext;
    restoreDraft: (body: string) => void;
  },
) {
  const lingerAt = options.context.rows.find(
    (row) => row.conversation.id === id,
  )?.clock?.dueAt;
  const result = sendReply(id, body);
  if (!result) return;
  const customer = customerById[result.before.customerId];
  if (options.andClose) {
    close(id);
    advance(options.context, id);
  } else if (lingerAt !== undefined) {
    // the row doesn't move, its clock closed into a check, until you move on
    setUI({ linger: { id, dueAt: lingerAt } });
  }
  const timer = window.setTimeout(() => {
    finishSending(id, result.messageId);
    if (getUI().linger?.id === id) setUI({ linger: null });
  }, UNDO_MS);
  // the stopped clock is the confirmation; the toast is only there for Undo
  undoToast(
    options.andClose
      ? `Reply sent to ${customer.contact.name}, conversation closed`
      : `Reply sent to ${customer.contact.name}`,
    "Undo send",
    () => {
      window.clearTimeout(timer);
      restore(result.before, result.logAt);
      setUI({ linger: null });
      options.restoreDraft(body);
      navigate(inboxPath(options.context.view, id), { replace: true });
    },
    UNDO_MS,
  );
}

/** keep a just-answered conversation's row in place: its old deadline sets its spot in the list */
export function lingerAfterReply(id: string) {
  const conversation = findConversation(id);
  if (
    !conversation ||
    conversation.repliedAt === null ||
    conversation.replyTook === null
  )
    return;
  const plan = customerById[conversation.customerId].plan;
  const waitedFrom = conversation.repliedAt - conversation.replyTook;
  setUI({ linger: { id, dueAt: waitedFrom + TARGET[plan] } });
}

/** someone's away: hand their open conversations back to the team */
export function unassignAllAndToast(agent: AgentId) {
  const held = unassignAll(agent);
  if (!held.length) return;
  undoToast(
    `Unassigned ${held.length} of ${agentById[agent].first}’s conversations`,
    `Reassign them to ${agentById[agent].first}`,
    () => restoreAll(held),
    5000,
  );
}

/** a teammate replied to this conversation in the last few minutes (and it wasn't you) */
export function recentTeammateReply(id: string, within = 5 * 60_000) {
  const conversation = findConversation(id);
  const last = conversation?.messages.findLast((m) => m.kind === "agent");
  if (!last || last.author === ME || now() - last.at > within) return null;
  const agent = agentOf(last.author);
  return agent ? { agent, at: last.at } : null;
}

export interface SnoozeOption {
  label: string;
  until: number;
}

/** snooze choices relative to now, from "In 1 hour" to "Next week" */
export function snoozeOptions(t: number): SnoozeOption[] {
  const options: SnoozeOption[] = [{ label: "In 1 hour", until: t + HOUR }];
  const afternoon = new Date(t);
  afternoon.setHours(15, 0, 0, 0);
  if (afternoon.getTime() - t > 90 * 60_000)
    options.push({ label: "This afternoon", until: afternoon.getTime() });

  const morning = new Date(t + DAY);
  morning.setHours(9, 0, 0, 0);
  // Friday and Saturday skip to Monday
  while (morning.getDay() === 0 || morning.getDay() === 6)
    morning.setDate(morning.getDate() + 1);
  const isMonday = morning.getDay() === 1 && morning.getTime() - t > 1.5 * DAY;
  options.push({
    label: isMonday ? "Monday morning" : "Tomorrow morning",
    until: morning.getTime(),
  });

  const nextWeek = new Date(t);
  nextWeek.setDate(nextWeek.getDate() + ((8 - nextWeek.getDay()) % 7 || 7));
  nextWeek.setHours(9, 0, 0, 0);
  if (!isMonday)
    options.push({ label: "Next week", until: nextWeek.getTime() });
  return options;
}

/**
 * When it comes back, and, if the customer is waiting, what their clock will
 * read then: snooze can hide a waiting customer just as close can.
 */
export function snoozeDescription(
  option: SnoozeOption,
  t: number,
  dueAt: number | null,
) {
  const when =
    option.until - t < 12 * HOUR &&
    new Date(option.until).getDate() === new Date(t).getDate()
      ? clockTime(option.until)
      : whenFuture(option.until, t);
  if (dueAt === null) return when;
  const left = dueAt - option.until;
  return `${when} · ${left < 0 ? `${long(-left)} over` : `${long(left)} left`}`;
}
