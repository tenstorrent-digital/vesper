import { useSyncExternalStore } from "react";

import type {
  AgentId,
  Conversation,
  Message,
  Priority,
  ReplyLog,
} from "./types";

import { bumpClock, MINUTE, now } from "../lib/clock";
import { whenFuture } from "../lib/format";
import { RESET, START_STATE } from "../lib/params";
import { replyClock, TARGET } from "../lib/sla";
import {
  agentById,
  ARRIVALS,
  customerById,
  ME,
  seedConversations,
  seedReplyLog,
} from "./seed";

interface State {
  conversations: Conversation[];
  replyLog: ReplyLog[];
  /** how many of the live arrivals have happened */
  arrivals: number;
  savedAt: number;
}

const KEY = "triage-v3:data";
const VERSION = 4;
/** demo states ("?state=empty" and friends) never touch saved data */
const PERSIST = START_STATE === null;

function fresh(t: number): State {
  return {
    conversations: seedConversations(t),
    replyLog: seedReplyLog(t),
    arrivals: 0,
    savedAt: t,
  };
}

/** move every timestamp by `delta`: a stale session then picks up where it left off */
function shift(state: State, delta: number): State {
  const move = (ts: number | null) => (ts === null ? null : ts + delta);
  return {
    ...state,
    savedAt: state.savedAt + delta,
    replyLog: state.replyLog.map((log) => ({ ...log, at: log.at + delta })),
    conversations: state.conversations.map((conversation) => ({
      ...conversation,
      waitingSince: move(conversation.waitingSince),
      repliedAt: move(conversation.repliedAt),
      snoozedUntil: move(conversation.snoozedUntil),
      closedAt: move(conversation.closedAt),
      createdAt: conversation.createdAt + delta,
      arrivedAt: undefined,
      messages: conversation.messages.map((message) => ({
        ...message,
        at: message.at + delta,
      })),
    })),
  };
}

function load(): State {
  const t = now();
  let state: State | null = null;
  if (!RESET) {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { version: number; state: State };
        if (saved.version === VERSION) state = saved.state;
      }
    } catch {
      state = null;
    }
  }
  if (state) {
    // time stands still while nobody's looking: keep every clock where it was
    const away = t - state.savedAt;
    if (Math.abs(away) > 30 * MINUTE) state = shift(state, away);
    // a reply that was inside its undo window when the page closed has gone by now
    state = {
      ...state,
      conversations: state.conversations.map((conversation) =>
        conversation.messages.some((m) => m.sending)
          ? {
              ...conversation,
              messages: conversation.messages.map((m) => ({
                ...m,
                sending: false,
              })),
            }
          : conversation,
      ),
    };
  } else {
    state = fresh(t);
  }
  if (START_STATE === "empty")
    state = {
      ...state,
      conversations: state.conversations.filter(
        (conversation) => conversation.status !== "open",
      ),
    };
  if (START_STATE === "mine-empty")
    state = {
      ...state,
      conversations: state.conversations.map((conversation) =>
        conversation.status === "open" && conversation.assignee === ME
          ? { ...conversation, assignee: "jonah" }
          : conversation,
      ),
    };
  return state;
}

let state: State = load();
const listeners = new Set<() => void>();
// the clock's first tick predates the seed by a few milliseconds; catch it up
bumpClock();

function persist() {
  if (!PERSIST) return;
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ version: VERSION, state: { ...state, savedAt: now() } }),
    );
  } catch {
    // storage full or blocked: the demo still works for this session
  }
}

function set(next: State) {
  state = next;
  persist();
  bumpClock();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useStore<T>(selector: (state: State) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(state),
  );
}

export const getState = () => state;

// helpers

let counter = 0;
const uid = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${(++counter).toString(36)}`;

function event(body: string): Message {
  return { id: uid("e"), kind: "event", author: ME, at: now(), body };
}

function patch(
  id: string,
  update: (conversation: Conversation) => Conversation,
) {
  set({
    ...state,
    conversations: state.conversations.map((conversation) =>
      conversation.id === id ? update(conversation) : conversation,
    ),
  });
}

export function findConversation(id: string | null) {
  return id ? state.conversations.find((c) => c.id === id) : undefined;
}

const PRIORITY_LABEL: Record<Priority, string> = {
  urgent: "Urgent",
  high: "High",
  normal: "Normal",
  low: "Low",
};

/** first unanswered customer message, if the customer is waiting on us */
function waitingSinceOf(conversation: Conversation): number | null {
  const lastAgent = conversation.messages.findLast(
    (message) => message.kind === "agent",
  );
  const firstWaiting = conversation.messages.find(
    (message) =>
      message.kind === "customer" && (!lastAgent || message.at > lastAgent.at),
  );
  return firstWaiting ? firstWaiting.at : null;
}

// triage actions

export function assign(id: string, agent: AgentId | null) {
  patch(id, (conversation) => {
    if (conversation.assignee === agent) return conversation;
    const text =
      agent === ME
        ? "took this conversation"
        : agent
          ? `assigned this to ${agentById[agent].name}`
          : "unassigned this conversation";
    return {
      ...conversation,
      assignee: agent,
      messages: [...conversation.messages, event(text)],
    };
  });
}

export function setPriority(id: string, priority: Priority) {
  patch(id, (conversation) =>
    conversation.priority === priority
      ? conversation
      : {
          ...conversation,
          priority,
          messages: [
            ...conversation.messages,
            event(`set priority to ${PRIORITY_LABEL[priority]}`),
          ],
        },
  );
}

export function toggleTag(id: string, tag: string) {
  patch(id, (conversation) => ({
    ...conversation,
    tags: conversation.tags.includes(tag)
      ? conversation.tags.filter((t) => t !== tag)
      : [...conversation.tags, tag],
  }));
}

export function snooze(id: string, until: number) {
  patch(id, (conversation) => ({
    ...conversation,
    status: "snoozed",
    snoozedUntil: until,
    messages: [
      ...conversation.messages,
      event(`snoozed this until ${whenFuture(until, now())}`),
    ],
  }));
}

export function close(id: string) {
  patch(id, (conversation) => ({
    ...conversation,
    status: "closed",
    closedAt: now(),
    unread: false,
    messages: [...conversation.messages, event("closed this conversation")],
  }));
}

export function reopen(id: string) {
  patch(id, (conversation) => ({
    ...conversation,
    status: "open",
    closedAt: null,
    snoozedUntil: null,
    waitingSince: waitingSinceOf(conversation) ?? now(),
    messages: [...conversation.messages, event("reopened this conversation")],
  }));
}

export function markRead(id: string) {
  const conversation = findConversation(id);
  if (conversation?.unread) patch(id, (c) => ({ ...c, unread: false }));
}

/** sends a reply and stops the clock; returns what the undo needs */
export function sendReply(id: string, body: string) {
  const before = findConversation(id);
  if (!before) return null;
  const t = now();
  const customer = customerById[before.customerId];
  const clock = replyClock(before, customer.plan, t);
  const message: Message = {
    id: uid("m"),
    kind: "agent",
    author: ME,
    at: t,
    body,
    sending: true,
  };
  const took = clock ? clock.wait : null;
  const log: ReplyLog | null = clock
    ? {
        at: t,
        agent: ME,
        tookMin: Math.round(clock.wait / MINUTE),
        withinTarget: clock.wait <= TARGET[customer.plan],
      }
    : null;
  set({
    ...state,
    replyLog: log ? [...state.replyLog, log] : state.replyLog,
    conversations: state.conversations.map((conversation) =>
      conversation.id === id
        ? {
            ...conversation,
            // replying to a closed conversation reopens it, waiting on the customer
            status: "pending" as const,
            closedAt: null,
            waitingSince: null,
            repliedAt: t,
            replyTook: took,
            unread: false,
            assignee: conversation.assignee ?? ME,
            messages: [...conversation.messages, message],
          }
        : conversation,
    ),
  });
  return {
    before,
    messageId: message.id,
    logAt: log?.at ?? null,
    took,
    withinTarget: log?.withinTarget ?? true,
  };
}

/** the undo window closed: the reply has really gone */
export function finishSending(id: string, messageId: string) {
  const conversation = findConversation(id);
  if (!conversation?.messages.some((m) => m.id === messageId && m.sending))
    return;
  patch(id, (c) => ({
    ...c,
    messages: c.messages.map((m) =>
      m.id === messageId ? { ...m, sending: false } : m,
    ),
  }));
}

/** a snoozed conversation comes back to the queue now */
export function wake(id: string) {
  patch(id, (conversation) => ({
    ...conversation,
    status: "open",
    snoozedUntil: null,
    waitingSince: waitingSinceOf(conversation) ?? now(),
    messages: [...conversation.messages, event("woke this conversation")],
  }));
}

/** hand back everything someone holds (when they're away); returns the snapshots for undo */
export function unassignAll(agent: AgentId): Conversation[] {
  const held = state.conversations.filter(
    (c) => c.status === "open" && c.assignee === agent,
  );
  if (!held.length) return [];
  set({
    ...state,
    conversations: state.conversations.map((conversation) =>
      held.includes(conversation)
        ? {
            ...conversation,
            assignee: null,
            messages: [
              ...conversation.messages,
              event(`unassigned this from ${agentById[agent].name}`),
            ],
          }
        : conversation,
    ),
  });
  return held;
}

/** undo for several conversations at once */
export function restoreAll(snapshots: Conversation[]) {
  const byId = new Map(snapshots.map((c) => [c.id, c]));
  set({
    ...state,
    conversations: state.conversations.map((c) => byId.get(c.id) ?? c),
  });
}

/** a teammate's reply lands (the other end of a collision) */
export function teammateReply(
  id: string,
  agent: AgentId,
  body: string,
  at = now(),
) {
  const before = findConversation(id);
  if (!before || before.status !== "open") return;
  const customer = customerById[before.customerId];
  const clock = replyClock(before, customer.plan, at);
  set({
    ...state,
    replyLog: clock
      ? [
          ...state.replyLog,
          {
            at,
            agent,
            tookMin: Math.round(clock.wait / MINUTE),
            withinTarget: clock.wait <= TARGET[customer.plan],
          },
        ]
      : state.replyLog,
    conversations: state.conversations.map((conversation) =>
      conversation.id === id
        ? {
            ...conversation,
            status: "pending",
            waitingSince: null,
            repliedAt: at,
            replyTook: clock ? clock.wait : null,
            messages: [
              ...conversation.messages,
              { id: uid("m"), kind: "agent", author: agent, at, body },
            ],
          }
        : conversation,
    ),
  });
}

export const TOMAS_REPLY =
  "Hi Dana,\n\nFound it: after your rotation, our delivery workers kept signing with the old secret because of a caching bug on our side. The fix is live, and every delivery that failed since the rotation is being retried now, oldest first. You should see them arriving over the next 15 minutes.\n\nSorry for the disruption. I’ll watch the retries and confirm here once the backlog is clear.\n\nTomás";

export function addNote(id: string, body: string) {
  patch(id, (conversation) => ({
    ...conversation,
    messages: [
      ...conversation.messages,
      { id: uid("n"), kind: "note", author: ME, at: now(), body },
    ],
  }));
}

/** undo: put a conversation back exactly as it was (and drop the reply it logged) */
export function restore(snapshot: Conversation, logAt?: number | null) {
  set({
    ...state,
    replyLog:
      logAt === undefined || logAt === null
        ? state.replyLog
        : state.replyLog.filter((log) => log.at !== logAt),
    conversations: state.conversations.map((conversation) =>
      conversation.id === snapshot.id ? snapshot : conversation,
    ),
  });
}

export function resetDemo() {
  set(fresh(now()));
}

// time passing: snoozes wake up, customers write in

export function wakeSnoozed() {
  const t = now();
  const due = state.conversations.filter(
    (conversation) =>
      conversation.status === "snoozed" &&
      conversation.snoozedUntil !== null &&
      conversation.snoozedUntil <= t,
  );
  if (!due.length) return;
  set({
    ...state,
    conversations: state.conversations.map((conversation) =>
      due.includes(conversation)
        ? {
            ...conversation,
            status: "open",
            waitingSince: conversation.snoozedUntil,
            snoozedUntil: null,
            unread: true,
          }
        : conversation,
    ),
  });
}

/** the next live arrival, if any are left; returns a line for the screen reader */
export function arrive(): string | null {
  const next = ARRIVALS[state.arrivals];
  if (!next) return null;
  const t = now();
  if (next.kind === "new") {
    const customer = customerById[next.customerId];
    const conversation: Conversation = {
      id: `c-${next.number}`,
      number: next.number,
      customerId: next.customerId,
      subject: next.subject,
      channel: next.channel,
      status: "open",
      priority: next.priority,
      tags: next.tags,
      assignee: null,
      waitingSince: t,
      repliedAt: null,
      replyTook: null,
      snoozedUntil: null,
      closedAt: null,
      createdAt: t,
      unread: true,
      arrivedAt: t,
      messages: next.messages.map((body, i) => ({
        id: uid("m"),
        kind: "customer",
        author: customer.contact.name,
        at: t + i,
        body,
      })),
    };
    set({
      ...state,
      arrivals: state.arrivals + 1,
      conversations: [...state.conversations, conversation],
    });
    return `New conversation from ${customer.name}`;
  }
  const target = state.conversations.find((c) => c.id === next.conversationId);
  if (!target || target.status === "closed") {
    set({ ...state, arrivals: state.arrivals + 1 });
    return arrive();
  }
  const customer = customerById[target.customerId];
  set({
    ...state,
    arrivals: state.arrivals + 1,
    conversations: state.conversations.map((conversation) =>
      conversation.id === target.id
        ? {
            ...conversation,
            status: "open",
            snoozedUntil: null,
            waitingSince: conversation.waitingSince ?? t,
            unread: true,
            arrivedAt: t,
            messages: [
              ...conversation.messages,
              {
                id: uid("m"),
                kind: "customer",
                author: customer.contact.name,
                at: t,
                body: next.body,
              },
            ],
          }
        : conversation,
    ),
  });
  return `${customer.contact.name} replied`;
}

/** "Take the next one": the most urgent unassigned conversation becomes mine */
export function takeNext(): string | null {
  const t = now();
  const candidates = state.conversations
    .filter((c) => c.status === "open" && c.assignee === null)
    .map((c) => ({
      c,
      due: replyClock(c, customerById[c.customerId].plan, t)?.dueAt ?? Infinity,
    }))
    .toSorted((a, b) => a.due - b.due);
  const next = candidates[0]?.c;
  if (!next) return null;
  assign(next.id, ME);
  return next.id;
}

// "?state=collision": Tomás answered Halcyon 20 seconds ago, while you were writing to Dana
if (START_STATE === "collision")
  teammateReply("c-1042", "tomas", TOMAS_REPLY, now() - 20_000);
