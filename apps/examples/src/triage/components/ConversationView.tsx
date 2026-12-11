import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Button } from "@tenstorrent/vesper/button";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import {
  ArrowDown,
  ArrowLeft,
  CaretDown,
  Checkmark,
  ClockCountdown,
  Reset,
} from "@tenstorrent/vesper/icons";
import { Menu, type MenuItemProps } from "@tenstorrent/vesper/menu";
import { Skeleton } from "@tenstorrent/vesper/skeleton";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Conversation, Customer, Priority } from "../data/types";

import {
  AGENTS,
  agentById,
  agentOf,
  customerById,
  ME,
  TAGS,
} from "../data/seed";
import {
  assign,
  markRead,
  setPriority,
  toggleTag,
  useStore,
} from "../data/store";
import { nextDeadline } from "../data/views";
import {
  closeConversation,
  snoozeConversation,
  snoozeDescription,
  snoozeOptions,
  wakeConversation,
  type TriageContext,
} from "../lib/actions";
import { now as clockNow } from "../lib/clock";
import {
  agoShort,
  clockTime,
  dayWord,
  durationParts,
  long,
  stamp,
  targetLabel,
} from "../lib/format";
import { inboxPath, navigate } from "../lib/router";
import {
  PLAN_LABEL,
  replyClock,
  STATE_FILL,
  STATE_TEXT,
  TARGET,
} from "../lib/sla";
import { focusComposer, getUI, setUI, useUI, type MenuId } from "../lib/ui";
import {
  AgentAvatar,
  CHANNEL_LABEL,
  ChannelIcon,
  ClockFace,
  Monogram,
  PriorityIcon,
  PRIORITY_LABEL,
  UnassignedAvatar,
} from "./atoms";
import { Composer } from "./Composer";
import { customerAlerts } from "./CustomerPanel";
import { Thread } from "./Thread";

const PRIORITIES: Priority[] = ["urgent", "high", "normal", "low"];

const propertyClass =
  "inline-flex h-vesper-8 max-w-full cursor-pointer items-center gap-vesper-2 rounded-vesper-1 border-0 bg-transparent px-vesper-2 text-vesper-text-primary transition-colors duration-vesper-fast hover:bg-vesper-state-neutral-hover focus-visible:shadow-vesper-focus-ring focus-visible:outline-none data-[popup-open]:bg-vesper-state-neutral-active";

function useMenu(id: Exclude<MenuId, null>) {
  const open = useUI((ui) => ui.menu === id);
  return {
    open,
    onOpenChange: (next: boolean) =>
      setUI({ menu: next ? id : getUI().menu === id ? null : getUI().menu }),
  };
}

// the hero: the reply clock

/** big numbers, small units: "1 h 34 min" reads like a timer */
function Figure({
  ms,
  tone,
  phone,
}: {
  ms: number;
  tone: string;
  phone: boolean;
}) {
  return (
    <>
      {durationParts(ms).map(({ n, u }) => (
        <span key={u} className="inline-flex items-baseline gap-vesper-1">
          <Typography
            as="span"
            variant={phone ? "heading-lg" : "heading-xl"}
            className={`tabular-nums ${tone}`}
          >
            {n}
          </Typography>
          <Typography
            as="span"
            variant="label-lg"
            className="text-vesper-text-tertiary"
          >
            {u}
          </Typography>
        </span>
      ))}
    </>
  );
}

interface ReadoutModel {
  lead?: ReactNode;
  figure: ReactNode;
  word?: string;
  sub: string;
  /** a missed target reads red in words, wherever it appears */
  subTone?: string;
  /** the bar: its fill and where the target is, plus how it looks */
  bar: {
    fill: number;
    target: number;
    color: string;
    stopped?: "within" | "late";
  } | null;
  targetText?: string;
}

/** the readout's word for a person: "you", or a teammate's first name */
function who(author: string) {
  return author === ME ? "you" : (agentOf(author)?.first ?? "the team");
}

function useReadout(
  conversation: Conversation,
  customer: Customer,
  now: number,
  phone: boolean,
): ReadoutModel {
  const clock = replyClock(conversation, customer.plan, now);
  const target = TARGET[customer.plan];
  // the clock-stop moment plays once, right after a reply goes out
  const [justReplied] = useState(
    () =>
      conversation.repliedAt !== null &&
      clockNow() - conversation.repliedAt < 6000,
  );

  if (clock) {
    const max = Math.max(target * 1.2, clock.wait * 1.06);
    return {
      figure: (
        <Figure ms={clock.left} tone={STATE_TEXT[clock.state]} phone={phone} />
      ),
      word: clock.left < 0 ? "over" : "left",
      sub: `Waited ${long(clock.wait)}`,
      bar: {
        fill: clock.wait / max,
        target: target / max,
        color: STATE_FILL[clock.state],
      },
      targetText: `${targetLabel(target)} target`,
    };
  }

  // the stopped clock: it stays with the conversation, through Waiting and into Closed
  const stopped = (took: number, sub: string): ReadoutModel => {
    const within = took <= target;
    const max = Math.max(target * 1.2, took * 1.06);
    return {
      subTone: within ? undefined : "text-vesper-text-error",
      lead: (
        <span
          className={`inline-flex items-center gap-vesper-2 ${justReplied ? "readout-settle" : ""}`}
        >
          <ClockFace
            used={1}
            state="ok"
            size={18}
            replied={within ? "within" : "late"}
            animate={justReplied}
          />
          <Typography
            as="span"
            variant="label-lg"
            className="whitespace-nowrap text-vesper-text-secondary"
          >
            Replied in
          </Typography>
        </span>
      ),
      figure: (
        <Figure ms={took} tone="text-vesper-text-primary" phone={phone} />
      ),
      sub,
      bar: {
        fill: took / max,
        target: target / max,
        color: within
          ? "var(--vesper-color-background-success-base)"
          : "var(--vesper-color-icon-tertiary)",
        stopped: within ? "within" : "late",
      },
      targetText: `${targetLabel(target)} target`,
    };
  };

  if (conversation.status === "pending" && conversation.replyTook !== null) {
    const took = conversation.replyTook;
    const by = conversation.messages.findLast((m) => m.kind === "agent");
    const byline = by && by.author !== ME ? ` · by ${who(by.author)}` : "";
    return stopped(
      took,
      took <= target
        ? `${long(target - took)} to spare${byline}`
        : `${long(took - target)} past the target${byline}`,
    );
  }

  if (conversation.status === "snoozed" && conversation.snoozedUntil) {
    const [time, meridiem] = clockTime(conversation.snoozedUntil).split(" ");
    const snoozedBy = conversation.messages.findLast(
      (m) => m.kind === "event" && m.body.startsWith("snoozed"),
    );
    return {
      lead: (
        <Typography
          as="span"
          variant="label-lg"
          className="whitespace-nowrap text-vesper-text-secondary"
        >
          Back {dayWord(conversation.snoozedUntil, now)} at
        </Typography>
      ),
      figure: (
        <span className="inline-flex items-baseline gap-vesper-1">
          <Typography
            as="span"
            variant={phone ? "heading-lg" : "heading-xl"}
            className="tabular-nums"
          >
            {time}
          </Typography>
          <Typography
            as="span"
            variant="label-lg"
            className="text-vesper-text-tertiary"
          >
            {meridiem}
          </Typography>
        </span>
      ),
      sub: snoozedBy
        ? `Snoozed by ${who(snoozedBy.author)} · ${stamp(snoozedBy.at, now)}`
        : "Snoozed",
      bar: null,
    };
  }

  const closedBy = conversation.messages.findLast(
    (m) => m.kind === "event" && m.body.startsWith("closed"),
  );
  const closedLine = conversation.closedAt
    ? `Closed${closedBy ? ` by ${who(closedBy.author)}` : ""} · ${agoShort(conversation.closedAt, now)}`
    : "Closed";
  if (conversation.replyTook !== null)
    return {
      ...stopped(conversation.replyTook, closedLine),
      subTone: undefined,
    };
  return {
    figure: (
      <Typography
        as="span"
        variant={phone ? "heading-lg" : "heading-xl"}
        className="text-vesper-text-secondary"
      >
        Closed
      </Typography>
    ),
    sub: closedLine.replace(/^Closed · /, ""),
    bar: null,
  };
}

/** the readout goes under the title at every width. A state change never re-wraps the header. */
function Readout({ model }: { model: ReadoutModel }) {
  return (
    <p className="m-0 flex flex-wrap items-baseline gap-x-vesper-2 gap-y-vesper-1">
      {model.lead}
      {model.figure}
      {model.word && (
        <Typography
          as="span"
          variant="label-lg"
          className="text-vesper-text-tertiary"
        >
          {model.word}
        </Typography>
      )}
      <Typography
        as="span"
        variant="label-xs"
        className={`ml-vesper-1 whitespace-nowrap ${model.subTone ?? "text-vesper-text-tertiary"}`}
      >
        {model.sub}
      </Typography>
    </p>
  );
}

/** wait against target, the target marked and named; it freezes when the reply goes out */
function ClockBar({ model }: { model: ReadoutModel }) {
  const bar = model.bar;
  return (
    <div className="flex flex-col gap-vesper-1" aria-hidden="true">
      <div
        className={`relative h-1 rounded-full ${bar ? "bg-vesper-tint-neutral-200" : "border-t border-dashed border-vesper-border-secondary bg-transparent"}`}
      >
        {bar && (
          <>
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min(1, bar.fill) * 100}%`,
                background: bar.color,
              }}
            />
            <span
              className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-vesper-border-strong"
              style={{ left: `${bar.target * 100}%` }}
            />
            {bar.stopped && (
              <span
                className="clock-stop absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-vesper-background-primary"
                style={{ left: `${bar.fill * 100}%`, background: bar.color }}
              />
            )}
          </>
        )}
      </div>
      <div className="relative h-vesper-3">
        {bar && model.targetText && (
          <Typography
            as="span"
            variant="label-xs"
            className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-vesper-text-tertiary"
            style={{ left: `${bar.target * 100}%` }}
          >
            {model.targetText}
          </Typography>
        )}
      </div>
    </div>
  );
}

// the triage toolbar

function Toolbar({
  conversation,
  compact,
  actions,
}: {
  conversation: Conversation;
  compact: boolean;
  /** on phones the actions share the properties' row */
  actions?: ReactNode;
}) {
  const conversations = useStore((state) => state.conversations);
  const assignMenu = useMenu("assign");
  const priorityMenu = useMenu("priority");
  const tagsMenu = useMenu("tags");
  const id = conversation.id;
  const assignee = conversation.assignee
    ? agentById[conversation.assignee]
    : null;

  const assignItems: MenuItemProps[] = [
    ...AGENTS.map((agent) => ({
      text: agent.id === ME ? `${agent.name} (you)` : agent.name,
      description: `${nextDeadline(conversations, agent.id, clockNow())}${agent.onShift ? "" : " · away"}`,
      icon: <AgentAvatar agent={agent} size={20} />,
      style: (conversation.assignee === agent.id
        ? "selected"
        : "default") as MenuItemProps["style"],
      onSelect: () => assign(id, agent.id),
    })),
    {
      text: "Unassigned",
      icon: <UnassignedAvatar size={20} />,
      style: conversation.assignee === null ? "selected" : "default",
      onSelect: () => assign(id, null),
    },
  ];

  const priorityItems: MenuItemProps[] = PRIORITIES.map((priority) => ({
    text: PRIORITY_LABEL[priority],
    icon: <PriorityIcon priority={priority} />,
    style: conversation.priority === priority ? "selected" : "default",
    onSelect: () => setPriority(id, priority),
  }));

  const tagItems: MenuItemProps[] = TAGS.map((tag) => ({
    text: tag,
    style: conversation.tags.includes(tag) ? "selected" : "default",
    onSelect: () => toggleTag(id, tag),
  }));

  const tagLabel = conversation.tags.length
    ? `#${conversation.tags[0]}${conversation.tags.length > 1 ? ` +${conversation.tags.length - 1}` : ""}`
    : "Add tag";
  const caret = !compact && (
    <CaretDown
      style={{ width: 12, height: 12 }}
      className="text-vesper-icon-tertiary"
      aria-hidden="true"
    />
  );

  return (
    <div className="-ml-vesper-2 flex items-center gap-vesper-1">
      <Menu
        items={assignItems}
        width={248}
        {...assignMenu}
        aria-label={`Assignee: ${assignee ? assignee.name : "unassigned"}`}
        title="Assign (A) · take it (I)"
        className={propertyClass}
      >
        {assignee ? (
          <AgentAvatar agent={assignee} size={20} />
        ) : (
          <UnassignedAvatar size={20} />
        )}
        {!compact && (
          <Typography as="span" variant="label-sm" className="truncate">
            {assignee
              ? assignee.id === ME
                ? "You"
                : assignee.name
              : "Unassigned"}
          </Typography>
        )}
        {caret}
      </Menu>
      <Menu
        items={priorityItems}
        width={180}
        {...priorityMenu}
        aria-label={`Priority: ${PRIORITY_LABEL[conversation.priority]}`}
        title="Priority (P)"
        className={propertyClass}
      >
        <PriorityIcon priority={conversation.priority} />
        {!compact && (
          <Typography as="span" variant="label-sm">
            {PRIORITY_LABEL[conversation.priority]}
          </Typography>
        )}
        {caret}
      </Menu>
      <Menu
        items={tagItems}
        width={200}
        {...tagsMenu}
        aria-label={`Tags: ${conversation.tags.join(", ") || "none"}`}
        title="Tags (T)"
        className={`${propertyClass} min-w-0`}
      >
        <Typography
          as="span"
          variant="label-sm"
          className={`truncate ${conversation.tags.length ? "" : "text-vesper-text-tertiary"}`}
        >
          {tagLabel}
        </Typography>
        {caret}
      </Menu>
      {actions && <div className="ml-auto shrink-0">{actions}</div>}
    </div>
  );
}

/** what you do to a conversation: snooze or wake it, close or reopen it */
function Actions({
  conversation,
  context,
  compact,
}: {
  conversation: Conversation;
  context: TriageContext;
  compact: boolean;
}) {
  const snoozeMenu = useMenu("snooze");
  const id = conversation.id;
  const t = clockNow();
  const plan = customerById[conversation.customerId].plan;
  const dueAt = replyClock(conversation, plan, t)?.dueAt ?? null;
  const closed = conversation.status === "closed";
  const snoozed = conversation.status === "snoozed";
  const snoozeItems: MenuItemProps[] = snoozeOptions(t).map((option) => ({
    text: option.label,
    description: snoozeDescription(option, t, dueAt),
    onSelect: () => snoozeConversation(id, option.until, context),
  }));

  return (
    <div className="flex items-center gap-vesper-2">
      {snoozed && !compact ? (
        <Button
          size="sm"
          variant="tertiary"
          iconLeft={<ClockCountdown />}
          onClick={() => wakeConversation(id)}
        >
          Wake now
        </Button>
      ) : (
        !closed &&
        (compact ? (
          <Menu
            as={IconButton}
            size="md"
            variant="tertiary"
            icon={<ClockCountdown />}
            aria-label="Snooze"
            items={snoozeItems}
            width={220}
            align="end"
            {...snoozeMenu}
          />
        ) : (
          <Menu
            as={Button}
            size="sm"
            variant="tertiary"
            iconLeft={<ClockCountdown />}
            items={snoozeItems}
            width={220}
            align="end"
            {...snoozeMenu}
            title="Snooze (S)"
          >
            Snooze
          </Menu>
        ))
      )}
      <Tooltip
        content={closed ? "Reopen · E" : "Close and go to the next · E"}
        delayDuration={300}
      >
        <Button
          size={compact ? "md" : "sm"}
          variant="tertiary"
          iconLeft={closed ? <Reset /> : <Checkmark />}
          onClick={() => closeConversation(id, context)}
        >
          {closed ? "Reopen" : "Close"}
        </Button>
      </Tooltip>
    </div>
  );
}

// the pane

export function ConversationView({
  conversation,
  customer,
  context,
  now,
  phone,
  panelVisible,
  preview = false,
}: {
  conversation: Conversation;
  customer: Customer;
  context: TriageContext;
  now: number;
  phone: boolean;
  /** the customer column is on screen, so the header doesn't repeat the name */
  panelVisible: boolean;
  /** read-only: what "Take the next one" would give you */
  preview?: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const count = conversation.messages.length;
  /** how many messages the thread had last time. With it, a repeat run (StrictMode) doesn't move the scroll. */
  const seen = useRef<number | null>(null);
  const model = useReadout(conversation, customer, now, phone);

  useEffect(() => {
    if (conversation.unread && !preview) {
      const timer = setTimeout(() => markRead(conversation.id), 1200);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [conversation.id, conversation.unread, preview]);

  // open at the customer's latest message; after that, follow new messages to the bottom
  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const last = seen.current;
    seen.current = count;
    if (last === null) {
      const latest = node.querySelector<HTMLElement>("[data-latest-customer]");
      node.scrollTop = latest
        ? latest.getBoundingClientRect().top -
          node.getBoundingClientRect().top +
          node.scrollTop -
          24
        : node.scrollHeight;
    } else if (count > last) {
      node.scrollTop = node.scrollHeight;
    }
  }, [count]);

  const threadBottom = useUI((ui) => ui.threadBottom);
  useEffect(() => {
    if (!threadBottom) return;
    const node = scrollRef.current;
    node?.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [threadBottom]);

  // notes or replies that arrived after the customer's message and sit below the fold
  const latestCustomerAt =
    conversation.messages.findLast((m) => m.kind === "customer")?.at ?? 0;
  const after = conversation.messages.filter(
    (m) => m.at > latestCustomerAt && (m.kind === "note" || m.kind === "agent"),
  );
  const [below, setBelow] = useState(false);
  const checkBelow = () => {
    const node = scrollRef.current;
    if (!node) return;
    setBelow(node.scrollTop + node.clientHeight < node.scrollHeight - 24);
  };
  useEffect(checkBelow, [count]);
  const belowLabel =
    after.length === 0
      ? ""
      : after.every((m) => m.kind === "note")
        ? `${after.length} ${after.length === 1 ? "note" : "notes"} below`
        : `${after.length} ${after.length === 1 ? "message" : "messages"} below`;

  // with the customer panel hidden, its red facts appear next to the name
  const alerts = panelVisible ? [] : customerAlerts(customer);

  const meta = panelVisible ? (
    <div className="flex min-w-0 items-center gap-vesper-2 text-vesper-text-tertiary">
      <ChannelIcon channel={conversation.channel} size={14} />
      <Typography as="span" variant="label-sm">
        {CHANNEL_LABEL[conversation.channel]}
      </Typography>
      <Typography as="span" variant="label-sm-mono" className="tabular-nums">
        #{conversation.number}
      </Typography>
    </div>
  ) : (
    <div className="flex min-w-0 items-center gap-vesper-2 text-vesper-text-tertiary">
      <button
        type="button"
        onClick={() => setUI({ customerSheet: true })}
        className="flex min-w-0 cursor-pointer items-center gap-vesper-2 rounded-vesper-1 border-0 bg-transparent px-vesper-1 py-vesper-1 text-vesper-text-secondary transition-colors duration-vesper-fast hover:bg-vesper-state-neutral-hover hover:text-vesper-text-primary focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
        aria-label={`${customer.name}: customer details`}
      >
        <Monogram name={customer.name} size={20} />
        <Typography
          as="span"
          variant="label-sm"
          className="truncate underline decoration-vesper-border-primary underline-offset-4"
        >
          {customer.name}
        </Typography>
      </button>
      <Typography as="span" variant="label-sm" className="shrink-0">
        {PLAN_LABEL[customer.plan]}
      </Typography>
      {alerts.map((alert) => (
        <button
          key={alert}
          type="button"
          onClick={() => setUI({ customerSheet: true })}
          className="flex min-h-vesper-8 shrink-0 cursor-pointer items-center gap-vesper-1 rounded-vesper-1 border-0 bg-transparent px-vesper-1 py-vesper-1 text-vesper-text-error transition-colors duration-vesper-fast hover:bg-vesper-state-neutral-hover focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
        >
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-vesper-background-error-base"
          />
          <Typography
            as="span"
            variant="label-sm"
            className="whitespace-nowrap"
          >
            {alert}
          </Typography>
        </button>
      ))}
      {!phone && (
        <>
          <span aria-hidden="true">·</span>
          <span
            className="flex shrink-0 items-center text-vesper-icon-tertiary"
            title={CHANNEL_LABEL[conversation.channel]}
          >
            <ChannelIcon channel={conversation.channel} size={14} />
            <span className="sr-only">
              {CHANNEL_LABEL[conversation.channel]}
            </span>
          </span>
          <Typography
            as="span"
            variant="label-sm-mono"
            className="shrink-0 tabular-nums"
          >
            #{conversation.number}
          </Typography>
        </>
      )}
    </div>
  );

  const actions = preview ? null : (
    <Actions conversation={conversation} context={context} compact={phone} />
  );
  // on a phone, the button that wakes a snoozed conversation is next to the time it changes
  const wakeHere =
    phone && !preview && conversation.status === "snoozed" ? (
      <TextButton
        size="sm"
        variant="accent"
        className="-my-vesper-2 min-h-vesper-10 px-vesper-2"
        onClick={() => wakeConversation(conversation.id)}
      >
        Wake now
      </TextButton>
    ) : null;

  return (
    <section
      aria-label={preview ? "Next conversation, preview" : "Conversation"}
      className="flex h-full min-h-0 flex-col"
    >
      <header className="border-b border-vesper-border-tertiary px-vesper-4 pt-vesper-3 pb-vesper-3 lg:px-vesper-6">
        <div className="flex max-w-[48rem] flex-col gap-vesper-3">
          <div className="flex min-h-vesper-8 items-center gap-vesper-2">
            {phone && (
              <IconButton
                size="md"
                variant="ghost"
                icon={<ArrowLeft />}
                aria-label="Back to the list"
                onClick={() => navigate(inboxPath(context.view))}
              />
            )}
            <div className="min-w-0 flex-1">{meta}</div>
            {!phone && actions}
          </div>
          <Typography
            as="h2"
            variant="heading-sm"
            className="min-w-0 text-balance"
          >
            {conversation.subject}
          </Typography>
          <div className="flex flex-wrap items-baseline justify-between gap-x-vesper-3">
            <Readout model={model} />
            {wakeHere}
          </div>
          <ClockBar model={model} />
          {!preview && (
            <Toolbar
              conversation={conversation}
              compact={phone}
              actions={phone ? actions : undefined}
            />
          )}
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={checkBelow}
          className="pane-scroll h-full overflow-y-auto px-vesper-4 py-vesper-6 lg:px-vesper-6"
        >
          <div className={`max-w-[48rem] ${phone ? "pb-vesper-16" : ""}`}>
            <Thread conversation={conversation} customer={customer} now={now} />
          </div>
        </div>
        {below && belowLabel && (
          <button
            type="button"
            onClick={() => {
              const node = scrollRef.current;
              node?.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
            }}
            className="absolute bottom-vesper-3 left-1/2 flex min-h-vesper-8 -translate-x-1/2 cursor-pointer items-center gap-vesper-1 rounded-full border border-vesper-border-secondary bg-vesper-background-primary px-vesper-3 py-vesper-1 text-vesper-text-secondary shadow-vesper-100 transition-colors duration-vesper-fast hover:text-vesper-text-primary focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
          >
            <Typography as="span" variant="label-xs">
              {belowLabel}
            </Typography>
            <ArrowDown style={{ width: 12, height: 12 }} aria-hidden="true" />
          </button>
        )}
      </div>

      {preview ? (
        <div className="flex items-center gap-vesper-4 border-t border-vesper-border-tertiary px-vesper-6 py-vesper-4">
          <Typography
            variant="copy-sm"
            className="min-w-0 flex-1 text-vesper-text-secondary"
          >
            Nobody owns this yet. It’s the most urgent unassigned conversation.
          </Typography>
          <Button
            size="sm"
            onClick={() => {
              assign(conversation.id, ME);
              navigate(inboxPath("mine", conversation.id));
              focusComposer("reply");
            }}
          >
            Take it
          </Button>
        </div>
      ) : (
        <Composer
          conversation={conversation}
          customer={customer}
          context={context}
          phone={phone}
        />
      )}
    </section>
  );
}

export function ConversationSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Loading conversation"
      className="flex h-full flex-col"
    >
      <div className="flex flex-col gap-vesper-3 border-b border-vesper-border-tertiary px-vesper-6 pt-vesper-3 pb-vesper-3">
        <div className="flex h-vesper-8 items-center justify-between">
          <Skeleton width={140} height={16} />
          <Skeleton width={190} height={32} />
        </div>
        <div className="flex items-end justify-between gap-vesper-6">
          <Skeleton width="50%" height={48} />
          <Skeleton width={150} height={56} />
        </div>
        <Skeleton width="100%" height={20} />
        <div className="flex gap-vesper-2">
          <Skeleton width={120} height={32} />
          <Skeleton width={96} height={32} />
          <Skeleton width={96} height={32} />
        </div>
      </div>
      <div className="flex flex-col gap-vesper-6 px-vesper-6 py-vesper-6">
        {[0, 1].map((i) => (
          <div key={i} className="flex gap-vesper-3">
            <Skeleton shape="circle" size={28} />
            <div className="flex flex-1 flex-col gap-vesper-2">
              <Skeleton width={180} height={14} />
              <Skeleton width="90%" height={14} />
              <Skeleton width="75%" height={14} />
              <Skeleton width="60%" height={14} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function NoConversation() {
  return <div className="h-full" aria-hidden="true" />;
}
