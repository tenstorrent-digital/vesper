import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Chip } from "@tenstorrent/vesper/chip";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import {
  ClockCountdown,
  Menu as MenuIcon,
  Search,
} from "@tenstorrent/vesper/icons";
import { Skeleton } from "@tenstorrent/vesper/skeleton";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Plan } from "../data/types";

import { usePresence } from "../data/presence";
import { agentById, agentOf, ME } from "../data/seed";
import { takeNext } from "../data/store";
import {
  filterRows,
  OPEN_VIEWS,
  useMatchesElsewhere,
  VIEW_LABEL,
  type Row,
} from "../data/views";
import {
  agoShort,
  clockTime,
  long,
  short,
  targetLabel,
  whenFuture,
} from "../lib/format";
import { inboxPath, navigate, type ViewId } from "../lib/router";
import { PLAN_LABEL, STATE_TEXT, TARGET } from "../lib/sla";
import { setUI, useUI } from "../lib/ui";
import {
  AgentAvatar,
  ChannelIcon,
  ClockFace,
  PriorityIcon,
  PRIORITY_LABEL,
  UnassignedAvatar,
} from "./atoms";
import { HorizonCompact } from "./Horizon";

const PLANS: Plan[] = ["enterprise", "pro", "starter"];

function preview(row: Row) {
  const last = row.conversation.messages.findLast(
    (message) => message.kind !== "event",
  );
  if (!last) return "";
  const text = last.body
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[`{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const who =
    last.kind === "note"
      ? "Note: "
      : last.kind === "agent"
        ? `${last.author === ME ? "You" : (agentOf(last.author)?.first ?? "")}: `
        : "";
  return who + text;
}

/** "Today" / "2:00 PM", "Tomorrow" / "9:00 AM", "Mon" / "9:00 AM" */
function splitWhen(ts: number, now: number): [string, string] {
  const text = whenFuture(ts, now);
  if (!text.includes(" ") || /^\d/.test(text)) return ["Today", clockTime(ts)];
  if (text.startsWith("tomorrow ")) return ["Tomorrow", text.slice(9)];
  const [day, ...rest] = text.split(" ");
  return [day, rest.join(" ")];
}

/** a row's clock column: what it says on top, and the time in small type below */
function line(
  top: ReactNode,
  bottom: ReactNode,
  bottomTone = "text-vesper-text-tertiary",
) {
  return (
    <>
      <span className="flex items-center gap-vesper-1">{top}</span>
      <Typography
        as="span"
        variant="label-xs"
        className={`tabular-nums whitespace-nowrap ${bottomTone}`}
      >
        {bottom}
      </Typography>
    </>
  );
}

/** the left column of a row: the reply clock, or what replaced it */
function RowClock({ row, now }: { row: Row; now: number }) {
  const { conversation, clock, customer } = row;
  const target = TARGET[customer.plan];
  // rows write time compactly, all of it: "1h 35m of 1h"
  const compactTarget = `${Math.round(target / 3_600_000)}h`;

  if (clock)
    return line(
      <>
        <ClockFace used={clock.used} state={clock.state} size={12} />
        <Typography
          as="span"
          variant="label-sm-bold"
          className={`tabular-nums whitespace-nowrap ${STATE_TEXT[clock.state]}`}
        >
          {short(clock.left)}
        </Typography>
        <Typography
          as="span"
          variant="label-xs"
          className="text-vesper-text-tertiary"
        >
          {clock.left < 0 ? "over" : "left"}
        </Typography>
      </>,
      `${short(clock.wait)} of ${compactTarget}`,
    );

  // the clock that just stopped: closed into a check, in place
  if (row.lingering && conversation.replyTook !== null) {
    const within = conversation.replyTook <= target;
    const by = conversation.messages.findLast((m) => m.kind === "agent");
    return line(
      <>
        <ClockFace
          used={1}
          state="ok"
          size={12}
          replied={within ? "within" : "late"}
          animate
        />
        <Typography
          as="span"
          variant="label-sm-bold"
          className="whitespace-nowrap text-vesper-text-secondary"
        >
          Replied
        </Typography>
      </>,
      by && by.author !== ME
        ? `by ${agentOf(by.author)?.first ?? "a teammate"}`
        : `in ${short(conversation.replyTook)}`,
    );
  }

  if (conversation.status === "snoozed" && conversation.snoozedUntil) {
    const [day, time] = splitWhen(conversation.snoozedUntil, now);
    return line(
      <>
        <ClockCountdown
          style={{ width: 12, height: 12 }}
          className="text-vesper-icon-tertiary"
          aria-hidden="true"
        />
        <Typography
          as="span"
          variant="label-sm"
          className="whitespace-nowrap text-vesper-text-secondary"
        >
          {day}
        </Typography>
      </>,
      time,
    );
  }

  // waiting and closed rows keep the stopped clock: how long the reply took, red only when it missed
  const at =
    conversation.status === "closed"
      ? conversation.closedAt
      : conversation.repliedAt;
  const took = conversation.replyTook;
  const missed = took !== null && took > target;
  return line(
    <>
      <ClockFace used={1} state="ok" size={12} replied="late" />
      <Typography
        as="span"
        variant="label-sm"
        className="tabular-nums whitespace-nowrap text-vesper-text-secondary"
      >
        {at ? agoShort(at, now) : "—"}
      </Typography>
    </>,
    took !== null ? (
      <span
        title={
          missed
            ? `Replied ${long(took - target)} past the ${targetLabel(target)} target`
            : undefined
        }
      >
        in {short(took)}
      </span>
    ) : conversation.status === "closed" ? (
      "closed"
    ) : (
      "replied"
    ),
    missed ? "text-vesper-text-error" : "text-vesper-text-tertiary",
  );
}

function ConversationRow({
  row,
  now,
  selected,
  view,
}: {
  row: Row;
  now: number;
  selected: boolean;
  view: ViewId;
}) {
  const { conversation, customer } = row;
  const assignee = conversation.assignee
    ? agentById[conversation.assignee]
    : null;
  const ref = useRef<HTMLAnchorElement>(null);
  const here = usePresence(conversation.id);
  const justArrived =
    conversation.arrivedAt !== undefined && now - conversation.arrivedAt < 4000;
  // a teammate's conversation steps down in the shared queue; the clock keeps its color
  const theirs =
    view === "queue" &&
    conversation.assignee !== null &&
    conversation.assignee !== ME;
  const quiet = theirs || row.lingering;

  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  const clockWords = row.clock
    ? row.clock.left < 0
      ? `${long(-row.clock.left)} over its ${targetLabel(row.clock.target)} target`
      : `${long(row.clock.left)} left of its ${targetLabel(row.clock.target)} target`
    : "";

  return (
    <li>
      <a
        ref={ref}
        href={inboxPath(view, conversation.id)}
        aria-current={selected ? "true" : undefined}
        aria-label={`${customer.name}, ${conversation.subject}${clockWords ? `, ${clockWords}` : ""}`}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey) return;
          event.preventDefault();
          navigate(inboxPath(view, conversation.id));
        }}
        className={`row relative grid grid-cols-[5.25rem_minmax(0,1fr)_1.25rem] gap-x-vesper-3 border-b border-vesper-border-tertiary px-vesper-4 py-vesper-3 text-inherit no-underline ${
          selected ? "bg-vesper-tint-neutral-200" : ""
        } ${justArrived ? "arrived" : ""}`}
      >
        {selected && (
          <span
            aria-hidden="true"
            className="absolute top-0 bottom-0 left-0 w-[3px] bg-vesper-background-accent-base"
          />
        )}
        <div className="flex flex-col gap-vesper-2 pt-px">
          <RowClock row={row} now={now} />
        </div>
        <div className="flex min-w-0 flex-col gap-vesper-2">
          <div className="flex min-w-0 items-baseline gap-vesper-2">
            <Typography
              as="span"
              variant={conversation.unread ? "label-md-bold" : "label-md"}
              className={`truncate ${quiet ? "text-vesper-text-tertiary" : ""}`}
              title={customer.name}
            >
              {customer.name}
            </Typography>
            <Typography
              as="span"
              variant="label-xs"
              className="shrink-0 text-vesper-text-tertiary"
            >
              {PLAN_LABEL[customer.plan]}
            </Typography>
          </div>
          <Typography
            as="span"
            variant="label-sm"
            className={`truncate ${quiet ? "text-vesper-text-tertiary" : "text-vesper-text-secondary"}`}
            title={conversation.subject}
          >
            {conversation.subject}
          </Typography>
          <span className="flex min-w-0 items-center gap-vesper-1 text-vesper-icon-tertiary">
            <ChannelIcon channel={conversation.channel} size={12} />
            {here?.replying && here.agent !== ME ? (
              <Typography
                as="span"
                variant="label-xs"
                className="truncate text-vesper-text-secondary"
              >
                {agentById[here.agent].first} is replying
                <span className="typing" aria-hidden="true">
                  <span>.</span>
                  <span>.</span>
                  <span>.</span>
                </span>
              </Typography>
            ) : (
              <Typography
                as="span"
                variant="label-xs"
                className="truncate text-vesper-text-tertiary"
              >
                {preview(row)}
              </Typography>
            )}
          </span>
        </div>
        <div className="flex flex-col items-center gap-vesper-2">
          {assignee ? (
            <span
              title={`Assigned to ${assignee.id === ME ? "you" : assignee.name}${here?.agent === assignee.id ? (here.replying ? ", replying now" : ", has it open") : ""}`}
            >
              <AgentAvatar
                agent={assignee}
                size={20}
                here={here?.agent === assignee.id}
              />
            </span>
          ) : (
            <span title="Unassigned">
              <UnassignedAvatar size={20} />
            </span>
          )}
          <span
            title={`${PRIORITY_LABEL[conversation.priority]} priority`}
            className={quiet ? "opacity-50" : ""}
          >
            <PriorityIcon priority={conversation.priority} size={16} />
          </span>
        </div>
      </a>
    </li>
  );
}

function RowSkeleton() {
  return (
    <li className="grid grid-cols-[5.25rem_minmax(0,1fr)_1.25rem] gap-x-vesper-3 border-b border-vesper-border-tertiary px-vesper-4 py-vesper-3">
      <div className="flex flex-col gap-vesper-2">
        <Skeleton width={60} height={13} />
        <Skeleton width={48} height={12} />
      </div>
      <div className="flex flex-col gap-vesper-2">
        <Skeleton width="60%" height={14} />
        <Skeleton width="85%" height={13} />
        <Skeleton width="70%" height={12} />
      </div>
      <Skeleton shape="circle" size={20} />
    </li>
  );
}

function NoMatches({
  view,
  total,
  now,
}: {
  view: ViewId;
  total: number;
  now: number;
}) {
  const query = useUI((ui) => ui.query);
  const plan = useUI((ui) => ui.plan);
  const elsewhere = useMatchesElsewhere(query, view, now);
  return (
    <div className="flex flex-col">
      <div className="flex flex-col items-start gap-vesper-3 px-vesper-4 py-vesper-6">
        <Typography as="h2" variant="heading-xs">
          {query
            ? `No conversations match “${query}”`
            : `No ${PLAN_LABEL[plan!]} conversations here`}
        </Typography>
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          {query
            ? `Searched ${total} in ${VIEW_LABEL[view]}${plan ? `, ${PLAN_LABEL[plan]} only` : ""}.`
            : `${VIEW_LABEL[view]} has ${total} conversation${total === 1 ? "" : "s"} on other plans.`}
        </Typography>
        <Button
          size="sm"
          variant="ghost"
          className="-ml-vesper-3"
          onClick={() => setUI(query ? { query: "" } : { plan: null })}
        >
          {query ? "Clear search" : "Clear filter"}
        </Button>
      </div>
      {elsewhere.map(({ view: other, rows }) => (
        <section key={other} aria-label={`Matches in ${VIEW_LABEL[other]}`}>
          <Typography
            as="h3"
            variant="label-sm"
            className="px-vesper-4 pb-vesper-2 text-vesper-text-tertiary"
          >
            In {VIEW_LABEL[other]}
          </Typography>
          <ul className="m-0 list-none border-t border-vesper-border-tertiary p-0">
            {rows.slice(0, 5).map((row) => (
              <ConversationRow
                key={row.conversation.id}
                row={row}
                now={now}
                view={other}
                selected={false}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function EmptyState({
  view,
  allOpen,
  snoozed,
  now,
  paneVisible,
}: {
  view: ViewId;
  allOpen: Row[];
  snoozed: Row[];
  now: number;
  /** the conversation pane beside the list shows the details and the action */
  paneVisible: boolean;
}) {
  const nextSnooze = snoozed[0]?.conversation.snoozedUntil ?? null;
  const unassigned = allOpen.filter((row) => !row.conversation.assignee);
  const first = unassigned[0]?.clock;
  if (view === "queue" && paneVisible)
    return (
      <Typography
        variant="copy-sm"
        className="px-vesper-4 py-vesper-8 text-vesper-text-secondary"
      >
        Nothing is waiting on the team.
      </Typography>
    );
  if (view === "mine" && paneVisible && unassigned.length)
    return (
      <div className="flex flex-col items-start gap-vesper-3 px-vesper-4 py-vesper-8">
        <Typography as="h2" variant="heading-xs">
          Nothing assigned to you
        </Typography>
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          <Typography
            as="a"
            href={inboxPath("unassigned")}
            variant="copy-sm"
            onClick={(event: MouseEvent) => {
              event.preventDefault();
              navigate(inboxPath("unassigned"));
            }}
            className="text-vesper-text-link-default underline underline-offset-4"
          >
            {unassigned.length} unassigned
          </Typography>{" "}
          {unassigned.length === 1 ? "is" : "are"} waiting.
        </Typography>
      </div>
    );
  const copy: Record<ViewId, { title: string; body: string }> = {
    queue: {
      title: "Queue clear",
      body: nextSnooze
        ? `Nothing is waiting on the team. ${snoozed.length} snoozed conversation${snoozed.length === 1 ? " comes" : "s come"} back from ${whenFuture(nextSnooze, now)}.`
        : "Nothing is waiting on the team.",
    },
    mine: {
      title: "Nothing assigned to you",
      body: first
        ? `${unassigned.length} unassigned conversation${unassigned.length === 1 ? " is" : "s are"} waiting. The most urgent has ${
            first.left < 0
              ? `gone ${long(-first.left)} past its target`
              : `${long(first.left)} left`
          }.`
        : "Nothing unassigned is waiting either.",
    },
    unassigned: {
      title: "Everything has an owner",
      body: `All ${allOpen.length} open conversations are assigned.`,
    },
    waiting: {
      title: "No replies waiting on customers",
      body: "Conversations you’ve answered wait here until the customer writes back.",
    },
    snoozed: {
      title: "Nothing snoozed",
      body: "Snoozed conversations come back to the queue at the time you pick.",
    },
    closed: {
      title: "Nothing closed yet",
      body: "Closed conversations stay here, and a customer reply reopens them.",
    },
  };
  const { title, body } = copy[view];

  return (
    <div className="flex flex-col items-start gap-vesper-3 px-vesper-4 py-vesper-8">
      <Typography as="h2" variant="heading-xs">
        {title}
      </Typography>
      <Typography
        variant="copy-sm"
        className="max-w-[36ch] text-vesper-text-secondary"
      >
        {body}
      </Typography>
      {view === "queue" && snoozed.length > 0 && (
        <Button
          size="sm"
          variant="tertiary"
          onClick={() => navigate(inboxPath("snoozed"))}
        >
          Show snoozed
        </Button>
      )}
      {view === "mine" && unassigned.length > 0 && !paneVisible && (
        <Button
          size="sm"
          onClick={() => {
            const id = takeNext();
            if (id) navigate(inboxPath("mine", id));
          }}
        >
          Take the next one
        </Button>
      )}
    </div>
  );
}

export function ConversationList({
  view,
  rows,
  allRows,
  openRows,
  snoozedRows,
  now,
  selectedId,
  loading,
  phone,
  paneVisible,
}: {
  view: ViewId;
  /** rows after search and plan filters */
  rows: Row[];
  /** the view's rows before filters */
  allRows: Row[];
  /** every open conversation (for empty states) */
  openRows: Row[];
  snoozedRows: Row[];
  now: number;
  selectedId: string | null;
  loading: boolean;
  phone: boolean;
  paneVisible: boolean;
}) {
  const query = useUI((ui) => ui.query);
  const plan = useUI((ui) => ui.plan);
  const searchFocus = useUI((ui) => ui.searchFocus);
  const searchRef = useRef<HTMLInputElement>(null);
  const timed = OPEN_VIEWS.includes(view);
  const filtered = Boolean(query || plan);

  useEffect(() => {
    if (searchFocus) searchRef.current?.focus();
  }, [searchFocus]);

  // chip counts follow the search: their numbers agree with what the list can show
  // a just-replied row is leaving: it doesn't count, here or in the sidebar
  const counted = allRows.filter((row) => !row.lingering);
  const shown = rows.filter((row) => !row.lingering).length;
  const searched = filterRows(counted, query, null);
  const planCounts: Record<Plan, number> = {
    enterprise: 0,
    pro: 0,
    starter: 0,
  };
  for (const row of searched) planCounts[row.customer.plan]++;

  return (
    <section
      aria-label={VIEW_LABEL[view]}
      className="flex h-full min-h-0 flex-col"
    >
      <header className="flex flex-col gap-vesper-4 px-vesper-4 pt-vesper-4 pb-vesper-4">
        <div className="flex items-center gap-vesper-3">
          {phone && (
            <IconButton
              size="md"
              variant="ghost"
              icon={<MenuIcon />}
              aria-label="Views"
              onClick={() => setUI({ navSheet: true })}
            />
          )}
          <div className="flex min-w-0 flex-1 items-baseline gap-vesper-2">
            <Typography as="h1" variant="heading-sm" className="truncate">
              {VIEW_LABEL[view]}
            </Typography>
            <Typography
              as="span"
              variant="label-md"
              className="shrink-0 tabular-nums whitespace-nowrap text-vesper-text-tertiary"
            >
              {filtered ? `${shown} of ${counted.length}` : counted.length}
            </Typography>
          </div>
          <TextInput
            ref={searchRef}
            size="sm"
            type="search"
            aria-label="Search conversations"
            placeholder="Search"
            iconLeft={<Search />}
            value={query}
            onChange={(event) => setUI({ query: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setUI({ query: "" });
                event.currentTarget.blur();
              }
              if (event.key === "Enter") event.currentTarget.blur();
            }}
            className="w-36 [&_input]:min-w-0"
          />
        </div>

        {timed &&
          (loading ? (
            <div className="flex flex-col gap-vesper-1" aria-hidden="true">
              <Skeleton width="100%" height={48} />
              <Skeleton width="60%" height={12} />
            </div>
          ) : (
            <HorizonCompact
              rows={rows}
              snoozed={view === "queue" && !allRows.length ? snoozedRows : []}
              now={now}
              selectedId={selectedId}
              onSelect={(id) => navigate(inboxPath(view, id))}
            />
          ))}

        {loading ? (
          <div className="flex gap-vesper-2" aria-hidden="true">
            <Skeleton width={96} height={24} />
            <Skeleton width={56} height={24} />
            <Skeleton width={80} height={24} />
          </div>
        ) : (
          allRows.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-vesper-2"
              // a fieldset would announce a form, and these chips filter the list in place
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
              role="group"
              aria-label="Filter by plan"
            >
              {PLANS.map((p) => (
                <Chip
                  key={p}
                  size={phone ? "md" : "sm"}
                  selected={plan === p}
                  disabled={!planCounts[p] && plan !== p}
                  onChange={(selected) => setUI({ plan: selected ? p : null })}
                >
                  {PLAN_LABEL[p]}
                  <span className="ml-vesper-1 tabular-nums opacity-60">
                    {planCounts[p]}
                  </span>
                </Chip>
              ))}
            </div>
          )
        )}
      </header>

      <div className="pane-scroll min-h-0 flex-1 overflow-y-auto">
        {loading ? (
          <ul
            className="m-0 list-none p-0"
            aria-busy="true"
            aria-label="Loading conversations"
          >
            {Array.from({ length: 8 }, (_, i) => (
              <RowSkeleton key={i} />
            ))}
          </ul>
        ) : rows.length ? (
          <ul className="m-0 list-none p-0">
            {rows.map((row) => (
              <ConversationRow
                key={row.conversation.id}
                row={row}
                now={now}
                view={view}
                selected={row.conversation.id === selectedId}
              />
            ))}
          </ul>
        ) : allRows.length ? (
          <NoMatches view={view} total={allRows.length} now={now} />
        ) : (
          <EmptyState
            view={view}
            allOpen={openRows}
            snoozed={snoozedRows}
            now={now}
            paneVisible={paneVisible}
          />
        )}
      </div>
    </section>
  );
}
