import { Button } from "@tenstorrent/vesper/button";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { CaretDown, Menu as MenuIcon } from "@tenstorrent/vesper/icons";
import { Menu, type MenuItemProps } from "@tenstorrent/vesper/menu";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Agent } from "../data/types";

import { AgentAvatar, ClockFace, UnassignedAvatar } from "../components/atoms";
import { HorizonCompact, HorizonLanes, MARK_FILL } from "../components/Horizon";
import { usePresence } from "../data/presence";
import { AGENTS, agentById, ME } from "../data/seed";
import { assign, useStore } from "../data/store";
import { buildRows, nextDeadline, type Row } from "../data/views";
import { unassignAllAndToast } from "../lib/actions";
import { formatPercent, isToday, long } from "../lib/format";
import { inboxPath, navigate } from "../lib/router";
import { PLAN_LABEL, STATE_TEXT, type ClockState } from "../lib/sla";
import { setUI } from "../lib/ui";

function clockWords(row: Row) {
  const clock = row.clock!;
  return clock.left < 0
    ? `${long(-clock.left)} over`
    : `${long(clock.left)} left`;
}

function open(id: string) {
  navigate(inboxPath("queue", id));
}

/** when the first (most urgent) conversation in a list is due, or never for an empty list */
function nextDue(list: Row[]) {
  return list[0]?.clock?.dueAt ?? Infinity;
}

function Bucket({
  value,
  label,
  state,
}: {
  value: number;
  label: string;
  state: ClockState;
}) {
  const loud = value > 0 && state !== "ok";
  return (
    <div className="flex flex-col justify-end gap-vesper-2">
      <Typography
        as="span"
        variant={state === "ok" ? "heading-lg" : "heading-xl"}
        className={`tabular-nums ${loud ? STATE_TEXT[state] : "text-vesper-text-tertiary"}`}
      >
        {value}
      </Typography>
      <span className="flex items-center gap-vesper-2">
        {state === "ok" ? (
          <span
            aria-hidden="true"
            className="h-vesper-3 w-1 rounded-vesper-half"
            style={{ background: MARK_FILL.ok }}
          />
        ) : (
          <ClockFace
            used={state === "over" ? 1 : 0.8}
            state={state}
            size={12}
          />
        )}
        <Typography
          as="span"
          variant="label-sm"
          className="text-vesper-text-secondary"
        >
          {label}
        </Typography>
      </span>
    </div>
  );
}

/** assign straight from the page: the same list as the conversation header */
function AssignCell({
  row,
  nextFor,
  compact = false,
}: {
  row: Row;
  nextFor: (agent: string) => string;
  /** phones: the avatar alone, still a tap to reassign */
  compact?: boolean;
}) {
  const { conversation } = row;
  const assignee = conversation.assignee
    ? agentById[conversation.assignee]
    : null;
  const here = usePresence(conversation.id);
  const items: MenuItemProps[] = [
    ...AGENTS.map((agent) => ({
      text: agent.id === ME ? `${agent.name} (you)` : agent.name,
      description: `${nextFor(agent.id)}${agent.onShift ? "" : " · away"}`,
      icon: <AgentAvatar agent={agent} size={20} />,
      style: (conversation.assignee === agent.id
        ? "selected"
        : "default") as MenuItemProps["style"],
      onSelect: () => assign(conversation.id, agent.id),
    })),
    {
      text: "Unassigned",
      icon: <UnassignedAvatar size={20} />,
      style: conversation.assignee === null ? "selected" : "default",
      onSelect: () => assign(conversation.id, null),
    },
  ];
  return (
    <Menu
      items={items}
      width={248}
      align="end"
      aria-label={
        assignee ? `Assigned to ${assignee.name}; reassign` : "Assign"
      }
      className="inline-flex h-vesper-8 max-w-full cursor-pointer items-center gap-vesper-2 justify-self-end rounded-vesper-1 border-0 bg-transparent px-vesper-2 transition-colors duration-vesper-fast hover:bg-vesper-state-neutral-hover focus-visible:shadow-vesper-focus-ring focus-visible:outline-none data-[popup-open]:bg-vesper-state-neutral-active"
    >
      {assignee ? (
        <AgentAvatar
          agent={assignee}
          size={20}
          here={here?.agent === assignee.id}
        />
      ) : (
        <UnassignedAvatar size={20} />
      )}
      {!compact && (
        <Typography
          as="span"
          variant="label-sm"
          className={`truncate ${assignee ? "text-vesper-text-secondary" : "text-vesper-text-primary"}`}
        >
          {assignee ? (assignee.id === ME ? "You" : assignee.name) : "Assign…"}
          {assignee && here?.agent === assignee.id && here.replying && (
            <span className="text-vesper-text-tertiary"> · replying</span>
          )}
        </Typography>
      )}
      <CaretDown
        style={{ width: 12, height: 12 }}
        className="shrink-0 text-vesper-icon-tertiary"
        aria-hidden="true"
      />
    </Menu>
  );
}

function AtRiskList({
  rows,
  nextFor,
  phone,
}: {
  rows: Row[];
  nextFor: (agent: string) => string;
  phone: boolean;
}) {
  if (!rows.length)
    return (
      <Typography variant="copy-sm" className="text-vesper-text-secondary">
        Nothing is overdue or due within 30 minutes.
      </Typography>
    );
  return (
    <ul className="m-0 list-none border-t border-vesper-border-tertiary p-0">
      {rows.map((row) => {
        const { conversation, customer, clock } = row;
        return (
          <li
            key={conversation.id}
            className={`row grid items-center gap-x-vesper-2 border-b border-vesper-border-tertiary ${phone ? "grid-cols-[minmax(0,1fr)_auto]" : "grid-cols-[minmax(0,1fr)_12rem]"}`}
          >
            <a
              href={inboxPath("queue", conversation.id)}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey) return;
                event.preventDefault();
                open(conversation.id);
              }}
              className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-x-vesper-4 rounded-vesper-1 px-vesper-2 py-vesper-3 text-inherit no-underline focus-visible:shadow-vesper-focus-ring focus-visible:outline-none max-md:grid-cols-[7rem_minmax(0,1fr)]"
            >
              <span className="flex items-center gap-vesper-2">
                <ClockFace used={clock!.used} state={clock!.state} size={14} />
                <Typography
                  as="span"
                  variant="label-sm-bold"
                  className={`tabular-nums whitespace-nowrap ${STATE_TEXT[clock!.state]}`}
                >
                  {clockWords(row)}
                </Typography>
              </span>
              <span className="flex min-w-0 flex-col gap-vesper-1">
                <span className="flex min-w-0 items-baseline gap-vesper-2">
                  <Typography as="span" variant="label-md" className="truncate">
                    {customer.name}
                  </Typography>
                  <Typography
                    as="span"
                    variant="label-xs"
                    className="shrink-0 text-vesper-text-tertiary"
                  >
                    {PLAN_LABEL[customer.plan]}
                  </Typography>
                </span>
                <Typography
                  as="span"
                  variant="label-sm"
                  className="truncate text-vesper-text-secondary"
                >
                  {conversation.subject}
                </Typography>
              </span>
            </a>
            <AssignCell row={row} nextFor={nextFor} compact={phone} />
          </li>
        );
      })}
    </ul>
  );
}

/** each open conversation as a small mark, most urgent first */
function Plate({ rows }: { rows: Row[] }) {
  return (
    <span
      className="flex flex-wrap items-center gap-vesper-1"
      aria-hidden="true"
    >
      {rows.map((row) =>
        row.clock!.state === "ok" ? (
          <span
            key={row.conversation.id}
            title={`${row.customer.name} · ${clockWords(row)}`}
            className="h-vesper-3 w-1 rounded-vesper-half"
            style={{ background: MARK_FILL.ok }}
          />
        ) : (
          <span
            key={row.conversation.id}
            title={`${row.customer.name} · ${clockWords(row)}`}
          >
            <ClockFace
              used={row.clock!.used}
              state={row.clock!.state}
              size={12}
            />
          </span>
        ),
      )}
    </span>
  );
}

function TeamRow({ agent, rows }: { agent: Agent | null; rows: Row[] }) {
  const first = rows[0];
  const away = agent !== null && !agent.onShift;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-vesper-4 gap-y-vesper-2 border-b border-vesper-border-tertiary py-vesper-3 last:border-0">
      <span className="flex min-w-0 items-center gap-vesper-2">
        {agent ? (
          <span className={away ? "opacity-50" : ""}>
            <AgentAvatar agent={agent} size={24} />
          </span>
        ) : (
          <UnassignedAvatar size={24} />
        )}
        <Typography as="span" variant="label-md" className="truncate">
          {agent
            ? agent.id === ME
              ? `${agent.name} (you)`
              : agent.name
            : "Unassigned"}
        </Typography>
        {away && (
          <Typography
            as="span"
            variant="label-xs"
            className="shrink-0 text-vesper-text-tertiary"
          >
            Away
          </Typography>
        )}
      </span>
      {away && rows.length > 0 ? (
        <Button
          size="xs"
          variant="tertiary"
          onClick={() => unassignAllAndToast(agent.id)}
        >
          Unassign all
        </Button>
      ) : (
        <Typography
          as="span"
          variant="label-sm"
          className="text-right tabular-nums text-vesper-text-secondary"
        >
          {rows.length} open
        </Typography>
      )}
      <Plate rows={rows} />
      <Typography
        as="span"
        variant="label-xs"
        className={`text-right tabular-nums whitespace-nowrap ${first ? STATE_TEXT[first.clock!.state] : "text-vesper-text-tertiary"}`}
      >
        {first
          ? `${away ? `${rows.length} open · ` : ""}next ${clockWords(first)}`
          : "—"}
      </Typography>
    </li>
  );
}

export function HealthPage({ now, phone }: { now: number; phone: boolean }) {
  const conversations = useStore((state) => state.conversations);
  const replyLog = useStore((state) => state.replyLog);
  const rows = buildRows(conversations, "queue", now);
  const overdue = rows.filter((row) => row.clock!.state === "over");
  const soon = rows.filter((row) => row.clock!.state === "soon");
  const onTrack = rows.length - overdue.length - soon.length;
  const atRisk = [...overdue, ...soon];
  const unassigned = rows.filter((row) => !row.conversation.assignee);
  const onShift = AGENTS.filter((agent) => agent.onShift).length;

  // who needs a look first: anyone away still holding conversations, then everyone
  // (the shared pile included) by their next deadline
  const team: { agent: Agent | null; rows: Row[] }[] = [
    { agent: null, rows: unassigned },
    ...AGENTS.map((agent) => ({
      agent,
      rows: rows.filter((row) => row.conversation.assignee === agent.id),
    })),
  ];
  const awayHolding = team.filter(
    ({ agent, rows: held }) => agent && !agent.onShift && held.length,
  );
  const others = team
    .filter((entry) => !awayHolding.includes(entry))
    .toSorted((a, b) => nextDue(a.rows) - nextDue(b.rows));
  const nextFor = (agent: string) => nextDeadline(conversations, agent, now);

  const today = replyLog.filter((log) => isToday(log.at, now));
  const within = today.filter((log) => log.withinTarget).length;
  const sorted = today.map((log) => log.tookMin).toSorted((a, b) => a - b);
  const median = sorted.length
    ? sorted[Math.floor((sorted.length - 1) / 2)]
    : null;
  const closedToday = conversations.filter(
    (c) =>
      c.status === "closed" && c.closedAt !== null && isToday(c.closedAt, now),
  ).length;
  const newToday = conversations.filter((c) =>
    isToday(c.createdAt, now),
  ).length;

  return (
    <div className="pane-scroll h-full overflow-y-auto">
      <div className="mx-auto flex max-w-[76rem] flex-col gap-vesper-12 px-vesper-4 py-vesper-6 lg:px-vesper-8 lg:py-vesper-8">
        <header className="flex items-start gap-vesper-3">
          {phone && (
            <IconButton
              size="md"
              variant="ghost"
              icon={<MenuIcon />}
              aria-label="Views"
              onClick={() => setUI({ navSheet: true })}
            />
          )}
          <div className="flex flex-col gap-vesper-2">
            <Typography as="h1" variant="heading-lg">
              Queue health
            </Typography>
            <Typography
              variant="copy-sm"
              className="text-balance text-vesper-text-secondary"
            >
              {rows.length} waiting on the team · {unassigned.length} unassigned
              · {onShift} of {AGENTS.length} on shift
            </Typography>
          </div>
        </header>

        <section
          aria-labelledby="due-title"
          className="flex flex-col gap-vesper-6"
        >
          <h2 id="due-title" className="sr-only">
            When each conversation is due
          </h2>
          <div
            className={`flex items-end gap-y-vesper-6 ${phone ? "gap-x-vesper-6" : "flex-wrap gap-x-vesper-16"}`}
          >
            <Bucket value={overdue.length} label="Overdue" state="over" />
            <Bucket
              value={soon.length}
              label="Due within 30 min"
              state="soon"
            />
            <Bucket value={onTrack} label="On track" state="ok" />
          </div>
          {phone ? (
            <HorizonCompact
              rows={rows}
              now={now}
              selectedId={null}
              onSelect={open}
            />
          ) : (
            <HorizonLanes rows={rows} now={now} onSelect={open} />
          )}
        </section>

        <div className="grid grid-cols-1 gap-vesper-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section
            aria-labelledby="risk-title"
            className="flex flex-col gap-vesper-4"
          >
            <div className="flex items-baseline gap-vesper-2">
              <Typography as="h2" id="risk-title" variant="heading-sm">
                Overdue or due within 30 min
              </Typography>
              <Typography
                as="span"
                variant="label-md"
                className="tabular-nums text-vesper-text-tertiary"
              >
                {atRisk.length}
              </Typography>
            </div>
            <AtRiskList rows={atRisk} nextFor={nextFor} phone={phone} />
          </section>

          <div className="flex flex-col gap-vesper-12">
            <section
              aria-labelledby="team-title"
              className="flex flex-col gap-vesper-4"
            >
              <Typography as="h2" id="team-title" variant="heading-sm">
                Who’s handling what
              </Typography>
              <ul className="m-0 list-none p-0">
                {[...awayHolding, ...others].map(({ agent, rows: held }) => (
                  <TeamRow
                    key={agent?.id ?? "unassigned"}
                    agent={agent}
                    rows={held}
                  />
                ))}
              </ul>
            </section>

            <section
              aria-labelledby="today-title"
              className="flex flex-col gap-vesper-4"
            >
              <Typography as="h2" id="today-title" variant="heading-sm">
                Today
              </Typography>
              <dl className="m-0 grid grid-cols-[1fr_max-content] gap-x-vesper-6 gap-y-vesper-3">
                {(
                  [
                    [
                      "Replies within target",
                      today.length
                        ? `${formatPercent(within / today.length)} · ${within} of ${today.length}`
                        : "—",
                    ],
                    [
                      "Median reply time",
                      median !== null ? long(median * 60_000) : "—",
                    ],
                    ["New conversations", String(newToday)],
                    ["Closed", String(closedToday)],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="contents">
                    <Typography
                      as="dt"
                      variant="label-sm"
                      className="text-vesper-text-secondary"
                    >
                      {label}
                    </Typography>
                    <Typography
                      as="dd"
                      variant="label-sm"
                      className="m-0 text-right tabular-nums"
                    >
                      {value}
                    </Typography>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
