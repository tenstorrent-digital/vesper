export type Plan = "enterprise" | "pro" | "starter";
export type Channel = "email" | "chat";
export type Priority = "urgent" | "high" | "normal" | "low";
export type Status = "open" | "pending" | "snoozed" | "closed";
export type AgentId = "priya" | "tomas" | "maya" | "jonah" | "elif";
export type Hue = "purple" | "pink" | "sky" | "mint" | "yellow";

export interface Agent {
  id: AgentId;
  name: string;
  first: string;
  initials: string;
  hue: Hue;
  role: string;
  onShift: boolean;
}

export interface ErrorStat {
  /** HTTP status, or null for webhook delivery failures */
  status: number | null;
  code: string;
  count: number;
  /** minutes ago */
  lastSeenMin: number;
}

export interface Customer {
  id: string;
  name: string;
  plan: Plan;
  domain: string;
  /** ISO month the team became a customer, e.g. "2022-03" */
  since: string;
  seats: number;
  contact: {
    name: string;
    first: string;
    role: string;
    email: string;
    city: string;
    timeZone: string;
  };
  usage: { used: number; limit: number };
  rateLimit: number;
  /** errors in the last 24 hours, from the API logs */
  errors: ErrorStat[];
  /** error rate per hour (percent), oldest first, 24 values */
  hourly: number[];
}

export type MessageKind = "customer" | "agent" | "note" | "event";

export interface Attachment {
  name: string;
  size: string;
}

export interface Message {
  id: string;
  kind: MessageKind;
  /** agent id for agent/note/event, contact name for customer */
  author: string;
  at: number;
  body: string;
  attachments?: Attachment[];
  /** a reply inside its undo window hasn't really left yet */
  sending?: boolean;
}

export interface Conversation {
  id: string;
  number: number;
  customerId: string;
  subject: string;
  channel: Channel;
  status: Status;
  priority: Priority;
  tags: string[];
  assignee: AgentId | null;
  /** when the oldest unanswered customer message arrived; null when nothing is waiting on us */
  waitingSince: number | null;
  /** when we last replied (pending conversations) */
  repliedAt: number | null;
  /** how long the last reply took, for "Replied in 31 min" */
  replyTook: number | null;
  snoozedUntil: number | null;
  closedAt: number | null;
  createdAt: number;
  unread: boolean;
  messages: Message[];
  /** set briefly when a conversation arrives live, for a one-time highlight */
  arrivedAt?: number;
}

export interface SavedReply {
  id: string;
  title: string;
  body: string;
  tags: string[];
}

/** one first reply sent today, for the "within target" figure */
export interface ReplyLog {
  at: number;
  agent: AgentId;
  withinTarget: boolean;
  tookMin: number;
}
