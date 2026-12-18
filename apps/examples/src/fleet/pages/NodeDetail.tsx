import { useEffect, useState, type ReactNode } from "react";

import { Admonition } from "@tenstorrent/vesper/admonition";
import { Badge } from "@tenstorrent/vesper/badge";
import { Button } from "@tenstorrent/vesper/button";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import {
  ArrowLeft,
  CaretLeft,
  CaretRight,
  Ellipses,
} from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";
import { Menu } from "@tenstorrent/vesper/menu";
import { ShowMore } from "@tenstorrent/vesper/show-more";
import { Snippet } from "@tenstorrent/vesper/snippet";
import { Table } from "@tenstorrent/vesper/table";
import {
  TabPanel,
  TabsList,
  TabsRoot,
  TabTrigger,
} from "@tenstorrent/vesper/tabs";
import { Tag } from "@tenstorrent/vesper/tag";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { addToast } from "@tenstorrent/vesper/toast";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import type {
  Card,
  FleetNode,
  FleetState,
  Issue,
  Job,
  NodeEvent,
} from "../sim/types";

import {
  fmtAgo,
  fmtClock,
  fmtCompact,
  fmtDateTime,
  fmtDuration,
  fmtGb,
  fmtNum,
  fmtPct,
  fmtTemp,
  fmtWatts,
} from "../format";
import { navigate, openFromRow, replaceParams, type Route } from "../router";
import {
  CARD_MEM_GB,
  CARD_MODEL,
  CARD_TDP_W,
  CARDS_PER_NODE,
  TEMP_WARN,
  cardState,
  jobProgress,
  jobRuntime,
  nodeHealth,
  nodeMaxTemp,
  nodeMemUsed,
  nodePower,
  nodeUtil,
} from "../sim/derive";
import { useFleet } from "../sim/store";
import { isDialogOpen, isTypingTarget } from "../ui/AppShell";
import { DetailList, EmptyState, Panel, StatTile } from "../ui/layout";
import { useNodeActions } from "../ui/NodeActions";
import { Sparkline } from "../ui/Sparkline";
import {
  EventSeverity,
  Ident,
  JobKindTag,
  JobStatus,
  Meter,
  NodeStatus,
  TONE_TEXT,
  tempTone,
} from "../ui/status";

const TABS = ["cards", "jobs", "events"] as const;
type Tab = (typeof TABS)[number];

async function copy(text: string) {
  try {
    if (!navigator.clipboard) throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(text);
    addToast({
      variant: "success",
      timeout: 3000,
      content: `Copied “${text}”`,
    });
  } catch {
    addToast({
      variant: "warning",
      timeout: 6000,
      content: `Couldn’t copy to the clipboard. Select “${text}” and copy it manually.`,
    });
  }
}

export function NodeDetailPage({
  nodeId,
  route,
}: {
  nodeId: string;
  route: Route;
}) {
  const state = useFleet();
  const nodeActions = useNodeActions();
  const index = state.nodes.findIndex((n) => n.id === nodeId);
  const node = state.nodes[index];
  const tab: Tab = TABS.find((t) => t === route.params.get("tab")) ?? "cards";
  const prev =
    state.nodes[(index - 1 + state.nodes.length) % state.nodes.length];
  const next = state.nodes[(index + 1) % state.nodes.length];

  useEffect(() => {
    if (!node) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        isTypingTarget(e.target) ||
        isDialogOpen()
      )
        return;
      if (e.key === "[")
        navigate(`/nodes/${prev.id}${tab !== "cards" ? `?tab=${tab}` : ""}`);
      else if (e.key === "]")
        navigate(`/nodes/${next.id}${tab !== "cards" ? `?tab=${tab}` : ""}`);
      else if (e.key === "c") {
        if (node.sched === "schedulable") nodeActions.cordon([node.id]);
        else nodeActions.uncordon([node.id]);
      } else if (
        e.key === "d" &&
        node.sched !== "draining" &&
        node.sched !== "drained"
      ) {
        e.preventDefault();
        nodeActions.requestDrain([node.id]);
      } else if (e.key === "r" && node.rebootingUntil === null) {
        e.preventDefault();
        nodeActions.requestReboot(node.id);
      } else if (e.key === "Escape") navigate("/nodes");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [node, prev, next, tab, nodeActions]);

  if (!node) {
    return (
      <EmptyState
        title={`No node called ${nodeId}`}
        action={
          <TextButton as="a" href="#/nodes" iconLeft={<ArrowLeft />}>
            All nodes
          </TextButton>
        }
      >
        It may have been decommissioned, or the link has a typo.
      </EmptyState>
    );
  }

  const online = nodeHealth(node) !== "offline";
  const jobs = state.jobs.filter((j) => j.nodes.includes(node.id));
  const activeJobs = jobs.filter(
    (j) => j.status === "running" || j.status === "queued",
  );
  const maxTemp = nodeMaxTemp(node);
  const draining = node.sched === "draining" || node.sched === "drained";
  // the most likely next step gets the slightly stronger (subtle) button
  const likely = node.issues.some((i) => i.kind === "unreachable")
    ? "reboot"
    : nodeHealth(node) === "degraded" && !draining
      ? "drain"
      : null;

  return (
    <>
      <div className="mb-vesper-4 flex items-center justify-between gap-vesper-3">
        <TextButton
          as="a"
          href="#/nodes"
          size="sm"
          variant="subtle"
          iconLeft={<ArrowLeft />}
          className="fleet-hit"
        >
          All nodes
        </TextButton>
        <div className="flex items-center gap-vesper-1">
          <Typography
            as="span"
            variant="copy-xxs"
            className="mr-vesper-1 hidden text-vesper-text-tertiary sm:inline"
          >
            Rack {node.rack} · slot {node.slot}
          </Typography>
          <Tooltip content={`Previous: ${prev.id} ( [ )`}>
            <IconButton
              as="a"
              href={`#/nodes/${prev.id}`}
              size="xs"
              variant="tertiary"
              icon={<CaretLeft />}
              aria-label={`Previous node, ${prev.id}`}
            />
          </Tooltip>
          <Tooltip content={`Next: ${next.id} ( ] )`}>
            <IconButton
              as="a"
              href={`#/nodes/${next.id}`}
              size="xs"
              variant="tertiary"
              icon={<CaretRight />}
              aria-label={`Next node, ${next.id}`}
            />
          </Tooltip>
        </div>
      </div>

      <header className="mb-vesper-6 flex flex-wrap items-start justify-between gap-vesper-4">
        <div className="flex min-w-0 flex-col gap-vesper-2">
          <div className="flex flex-wrap items-center gap-vesper-3">
            <Typography
              as="h1"
              variant="heading-lg"
              translate="no"
              className="font-vesper-mono tracking-vesper-tight text-balance"
            >
              {node.id}
            </Typography>
            <NodeStatus node={node} badge />
          </div>
          <div className="flex flex-wrap items-center gap-vesper-2">
            <Tag size="sm">
              {CARDS_PER_NODE}× {CARD_MODEL}
            </Tag>
            <Tag size="sm" translate="no">
              {node.ip}
            </Tag>
            <Tag
              size="sm"
              variant={
                node.firmware === "18.4.1" ? "default" : "warning-subtle"
              }
            >
              fw {node.firmware}
            </Tag>
            <Typography
              as="span"
              variant="copy-xs"
              className="text-vesper-text-tertiary"
            >
              {node.rebootingUntil !== null
                ? "Rebooting now"
                : online
                  ? `Up ${fmtDuration(state.now - node.bootedAt)}`
                  : "Down"}
            </Typography>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-vesper-2">
          {node.sched === "schedulable" ? (
            <Tooltip content="Stop placing new jobs here (c)">
              <Button
                variant="tertiary"
                onClick={() => nodeActions.cordon([node.id])}
              >
                Cordon
              </Button>
            </Tooltip>
          ) : (
            <Tooltip content="Allow new jobs again (c)">
              <Button
                variant="tertiary"
                onClick={() => nodeActions.uncordon([node.id])}
              >
                Uncordon
              </Button>
            </Tooltip>
          )}
          {/* Neutral buttons: color is reserved for the confirm step inside each dialog.
              Unavailable actions are hidden rather than disabled, and the status explains why. */}
          {!draining && (
            <Tooltip content="Evict jobs and cordon (d)">
              <Button
                variant={likely === "drain" ? "subtle" : "tertiary"}
                onClick={() => nodeActions.requestDrain([node.id])}
              >
                Drain…
              </Button>
            </Tooltip>
          )}
          {node.rebootingUntil === null && (
            <Tooltip content="Power-cycle via BMC (r)">
              <Button
                variant={likely === "reboot" ? "subtle" : "tertiary"}
                onClick={() => nodeActions.requestReboot(node.id)}
              >
                Reboot…
              </Button>
            </Tooltip>
          )}
          <Menu
            as={IconButton}
            variant="ghost"
            icon={<Ellipses />}
            aria-label="More node actions"
            align="end"
            width={240}
            items={[
              {
                text: "Copy SSH command",
                onSelect: () => void copy(`ssh sre@${node.ip}`),
              },
              {
                text: "Copy hostname",
                onSelect: () => void copy(node.id),
              },
              {
                text: "Open BMC console",
                description: "Requires the infra-admin role",
                style: "locked",
                onSelect: () => {},
              },
              {
                text: "Update firmware",
                description: "Rollout is managed by a.chen",
                style: "locked",
                onSelect: () => {},
              },
            ]}
          />
        </div>
      </header>

      <NodeNotices node={node} now={state.now} activeJobs={activeJobs.length} />

      <div className="mb-vesper-6 grid grid-cols-1 gap-vesper-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Utilization"
          value={online ? fmtNum(nodeUtil(node)) : "—"}
          unit={online ? "%" : undefined}
          sub={`${node.cards.filter((c) => c.jobId).length} of ${CARDS_PER_NODE} cards allocated`}
        >
          <Sparkline
            data={node.utilHistory}
            min={0}
            max={100}
            label={`${node.id} utilization history`}
          />
        </StatTile>
        <StatTile
          label="Power draw"
          value={online ? fmtNum(nodePower(node) / 1000, 2) : "—"}
          unit={online ? "kW" : undefined}
          sub={`Cards ${fmtWatts(node.cards.reduce((a, c) => a + c.power, 0))} · host ${fmtWatts(online ? 420 : 0)}`}
        >
          <Sparkline
            data={node.powerHistory}
            min={0}
            label={`${node.id} power history`}
            color="var(--vesper-color-border-brand-purple-base)"
          />
        </StatTile>
        <StatTile
          label="Hottest card"
          value={
            <span className={TONE_TEXT[tempTone(maxTemp)]}>
              {fmtTemp(maxTemp)}
            </span>
          }
          sub={
            online
              ? `Card ${node.cards.reduce((hot, c) => (c.temp > hot.temp ? c : hot)).index} · warn at ${TEMP_WARN}°C`
              : "No telemetry"
          }
        >
          <Sparkline
            data={node.tempHistory}
            min={20}
            max={100}
            threshold={TEMP_WARN}
            label={`${node.id} max temperature history`}
            color={
              tempTone(maxTemp) === "default"
                ? "var(--vesper-color-border-success-base)"
                : "var(--vesper-color-border-warning-base)"
            }
          />
        </StatTile>
        <StatTile
          label="Accelerator memory"
          value={online ? fmtNum(nodeMemUsed(node)) : "—"}
          unit={`/ ${CARD_MEM_GB * CARDS_PER_NODE} GB`}
          sub="GDDR6 across 8 cards"
        >
          <Meter
            value={(nodeMemUsed(node) / (CARD_MEM_GB * CARDS_PER_NODE)) * 100}
            label={`${node.id} memory used`}
          />
        </StatTile>
      </div>

      <div className="flex flex-col gap-vesper-6">
        <TabsRoot
          variant="secondary"
          value={tab}
          onValueChange={(value) =>
            replaceParams({ tab: value === "cards" ? null : value })
          }
        >
          <TabsList aria-label="Node details">
            <TabTrigger value="cards">Cards ({CARDS_PER_NODE})</TabTrigger>
            <TabTrigger value="jobs">Jobs ({activeJobs.length})</TabTrigger>
            <TabTrigger value="events">
              Events ({node.events.length})
            </TabTrigger>
          </TabsList>
          <TabPanel value="cards" className="pt-vesper-4">
            <CardsGrid node={node} state={state} />
          </TabPanel>
          <TabPanel value="jobs" className="pt-vesper-4">
            <NodeJobs jobs={jobs} node={node} now={state.now} />
          </TabPanel>
          <TabPanel value="events" className="pt-vesper-4">
            <EventLog
              events={node.events}
              now={state.now}
              filter={route.params.get("events") ?? "all"}
            />
          </TabPanel>
        </TabsRoot>

        <div className="grid grid-cols-1 gap-vesper-4 lg:grid-cols-2">
          <Panel title="Details">
            <DetailList
              items={[
                ["Rack / slot", `r${node.rack} / ${node.slot}`],
                [
                  "IP",
                  <span key="ip" className="font-vesper-mono" translate="no">
                    {node.ip}
                  </span>,
                ],
                [
                  "BMC",
                  <span key="bmc" className="font-vesper-mono" translate="no">
                    {node.bmcIp}
                  </span>,
                ],
                ["Firmware", `tt-firmware ${node.firmware}`],
                ["Driver", `tt-kmd ${node.kmd}`],
                ["Kernel", node.kernel],
                ["Booted", online ? fmtDateTime(node.bootedAt) : "—"],
                [
                  "Scheduling",
                  node.sched === "schedulable"
                    ? "Accepting jobs"
                    : `${node.sched[0].toUpperCase()}${node.sched.slice(1)} by ${node.schedBy}`,
                ],
              ]}
            />
          </Panel>
          <div className="flex flex-col gap-vesper-4">
            <Panel title="Shell">
              <div className="flex flex-col gap-vesper-2">
                <Snippet>{`ssh sre@${node.ip}`}</Snippet>
                <Snippet>{`tt-smi -s --host ${node.id}`}</Snippet>
              </div>
            </Panel>
          </div>
        </div>
      </div>
    </>
  );
}

function NodeNotices({
  node,
  now,
  activeJobs,
}: {
  node: FleetNode;
  now: number;
  activeJobs: number;
}) {
  const nodeActions = useNodeActions();
  const notices = [];
  if (node.rebootingUntil !== null) {
    notices.push(
      <Admonition key="reboot" variant="info" subtle size="sm">
        Rebooting via BMC. Expected back in about{" "}
        {Math.max(1, Math.ceil((node.rebootingUntil - now) / 1000))}s.
      </Admonition>,
    );
  }
  for (const issue of node.issues)
    notices.push(
      <IssueNotice key={issue.id} node={node} issue={issue} now={now} />,
    );
  if (node.sched !== "schedulable" && node.rebootingUntil === null) {
    notices.push(
      <Admonition
        key="sched"
        variant="secondary"
        subtle
        size="sm"
        cta={{
          children: "Uncordon",
          onClick: () => nodeActions.uncordon([node.id]),
        }}
      >
        {node.sched === "draining"
          ? activeJobs > 0
            ? `Draining: evicting ${activeJobs} remaining job${activeJobs === 1 ? "" : "s"}.`
            : "Draining: waiting for the last job to stop."
          : node.sched === "drained"
            ? "Drained: no jobs running, nothing new will be scheduled."
            : "Cordoned: running jobs continue, nothing new will be scheduled."}{" "}
        {node.schedBy}: “{node.schedReason}”
      </Admonition>,
    );
  }
  if (!notices.length) return null;
  return (
    <div className="mb-vesper-6 flex flex-col gap-vesper-2">{notices}</div>
  );
}

function IssueNotice({
  node,
  issue,
  now,
}: {
  node: FleetNode;
  issue: Issue;
  now: number;
}) {
  const nodeActions = useNodeActions();
  const since = `Since ${fmtAgo(issue.since, now)}.`;
  const canDrain = node.sched !== "draining" && node.sched !== "drained";
  if (issue.kind === "unreachable") {
    if (node.rebootingUntil !== null) return null;
    return (
      <Admonition
        variant="danger"
        subtle
        size="sm"
        cta={{
          children: "Reboot via BMC…",
          onClick: () => nodeActions.requestReboot(node.id),
        }}
      >
        {issue.message}. {since} A power cycle usually clears an OS hang.
      </Admonition>
    );
  }
  if (issue.kind === "psu") {
    return (
      <Admonition variant="danger" subtle size="sm">
        {issue.message}. {since} Needs a hardware swap; rebooting won’t help.
      </Admonition>
    );
  }
  return (
    <Admonition
      variant="warning"
      subtle
      size="sm"
      cta={
        canDrain
          ? {
              children: "Drain node…",
              onClick: () => nodeActions.requestDrain([node.id]),
            }
          : undefined
      }
    >
      {issue.message}. {since}
      {issue.clearsAt ? " Usually recovers on its own." : ""}
    </Admonition>
  );
}

function CardsGrid({ node, state }: { node: FleetNode; state: FleetState }) {
  return (
    <ul className="m-0 grid list-none grid-cols-1 gap-vesper-3 p-0 sm:grid-cols-2 xl:grid-cols-4">
      {node.cards.map((card) => (
        <CardTile
          key={card.index}
          node={node}
          card={card}
          job={state.jobs.find((j) => j.id === card.jobId)}
        />
      ))}
    </ul>
  );
}

const CARD_BADGE = {
  ok: null,
  throttled: { variant: "warning", text: "Throttled" },
  fault: { variant: "danger", text: "Faulted" },
  offline: { variant: "contrast", text: "No telemetry" },
} as const;

// Problems use semantic borders. `border-strong` is reserved for selection and emphasis.
const CARD_BORDER = {
  ok: "",
  throttled: "border-vesper-border-warning-subtle",
  fault: "border-vesper-border-error-subtle",
  offline: "",
} as const;

function CardTile({
  node,
  card,
  job,
}: {
  node: FleetNode;
  card: Card;
  job?: Job;
}) {
  const cs = cardState(node, card);
  const badge = CARD_BADGE[cs];
  const live = cs === "ok" || cs === "throttled";
  const tone = live ? tempTone(card.temp) : "default";
  const muted = cs === "offline" ? "text-vesper-text-disabled" : "";
  return (
    <Material
      as="li"
      className={`flex flex-col gap-vesper-3 p-vesper-4 ${CARD_BORDER[cs]} ${muted}`}
    >
      <div className="flex items-start justify-between gap-vesper-2">
        <div className="flex flex-col gap-vesper-half">
          <Typography as="h2" variant="label-md-bold">
            Card {card.index}
          </Typography>
          <Ident
            variant="label-xxs-mono"
            className={muted || "text-vesper-text-tertiary"}
          >
            {card.serial}
          </Ident>
        </div>
        {badge && (
          <Badge size="sm" variant={badge.variant} subtle>
            {badge.text}
          </Badge>
        )}
      </div>
      <div className="flex items-end justify-between gap-vesper-3">
        <Typography as="span" variant="heading-md" className={TONE_TEXT[tone]}>
          {live ? fmtTemp(card.temp) : "—"}
        </Typography>
        <div className="w-24">
          <Sparkline
            data={card.tempHistory}
            min={20}
            max={100}
            height={28}
            threshold={TEMP_WARN}
            label={`Card ${card.index} temperature history`}
            color={
              tone === "default"
                ? "var(--vesper-color-border-success-base)"
                : "var(--vesper-color-border-warning-base)"
            }
          />
        </div>
      </div>
      <div className="flex flex-col gap-vesper-2">
        <MetricRow label="Util">
          <Meter
            value={live ? card.util : 0}
            label={`Card ${card.index} utilization`}
          >
            {live ? fmtPct(card.util) : "—"}
          </Meter>
        </MetricRow>
        <MetricRow label="Mem">
          <Meter
            value={(card.memUsed / CARD_MEM_GB) * 100}
            label={`Card ${card.index} memory`}
            tone={card.memUsed / CARD_MEM_GB > 0.95 ? "warning" : "default"}
          >
            {live ? fmtGb(card.memUsed) : "—"}
          </Meter>
        </MetricRow>
        <MetricRow label="Power">
          <Meter
            value={(card.power / CARD_TDP_W) * 100}
            label={`Card ${card.index} power`}
          >
            {live || cs === "fault" ? fmtWatts(card.power) : "—"}
          </Meter>
        </MetricRow>
      </div>
      <div className="mt-auto min-w-0 border-t border-vesper-border-tertiary pt-vesper-2">
        {job ? (
          <a
            className="fleet-row-link block min-w-0 truncate rounded-vesper-half text-vesper-text-secondary focus-visible:shadow-vesper-focus-ring"
            href={`#/jobs/${job.id}`}
          >
            <Ident variant="label-xs-mono">{job.name}</Ident>
          </a>
        ) : (
          <Typography
            as="span"
            variant="label-xs"
            className={muted || "text-vesper-text-tertiary"}
          >
            {cs === "fault"
              ? "Removed from scheduling"
              : cs === "offline"
                ? "Node down"
                : "Idle"}
          </Typography>
        )}
      </div>
    </Material>
  );
}

function MetricRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[var(--vesper-spacing-10)_1fr] items-center gap-vesper-2">
      <Typography
        as="span"
        variant="label-xxs"
        className="text-vesper-text-tertiary"
      >
        {label}
      </Typography>
      {children}
    </div>
  );
}

function NodeJobs({
  jobs,
  node,
  now,
}: {
  jobs: Job[];
  node: FleetNode;
  now: number;
}) {
  if (!jobs.length) {
    return (
      <EmptyState title="No jobs">
        Nothing has run on {node.id} recently.
      </EmptyState>
    );
  }
  const sorted = jobs.toSorted(
    (a, b) =>
      Number(b.status === "running") - Number(a.status === "running") ||
      (b.startedAt ?? 0) - (a.startedAt ?? 0),
  );
  return (
    <div className="fleet-scroll rounded-vesper-4">
      <Table aria-label={`Jobs on ${node.id}`} className="fleet-table">
        <thead>
          <tr>
            <th scope="col">Job</th>
            <th scope="col">Type</th>
            <th scope="col">Status</th>
            <th scope="col">Cards here</th>
            <th scope="col">Progress</th>
            <th scope="col" className="fleet-num">
              Runtime
            </th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((job) => {
            const cards = node.cards
              .filter((c) => c.jobId === job.id)
              .map((c) => c.index);
            const pct = jobProgress(job);
            const to = `#/jobs/${job.id}`;
            return (
              <tr
                key={job.id}
                data-clickable
                onClick={(e) => openFromRow(e, to)}
              >
                {/* the rule counts row headers as controls, and can't find
                    the job's name in the link inside */}
                {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
                <th scope="row" className="text-left">
                  <div className="flex flex-col gap-vesper-half">
                    <a
                      className="fleet-row-link w-fit"
                      href={to}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Ident>{job.name}</Ident>
                    </a>
                    <Typography
                      as="span"
                      variant="label-xxs"
                      className="text-vesper-text-tertiary"
                    >
                      {job.owner} · {job.team}
                    </Typography>
                  </div>
                </th>
                <td>
                  <JobKindTag kind={job.kind} />
                </td>
                <td>
                  <JobStatus job={job} />
                </td>
                <td>
                  <Typography as="span" variant="label-xs-mono">
                    {job.status === "running"
                      ? cards.length === CARDS_PER_NODE
                        ? "all 8"
                        : cards.join(", ")
                      : "—"}
                  </Typography>
                </td>
                <td className="w-48">
                  {pct !== null ? (
                    <Meter value={pct} label={`${job.name} progress`}>
                      {fmtPct(pct)}
                    </Meter>
                  ) : (
                    <Typography
                      as="span"
                      variant="label-xs-mono"
                      className="text-vesper-text-secondary"
                    >
                      {job.status === "running"
                        ? `${fmtCompact(job.tokensPerSec)} tok/s`
                        : "—"}
                    </Typography>
                  )}
                </td>
                <td className="fleet-num">
                  <Typography as="span" variant="label-xs-mono">
                    {fmtDuration(jobRuntime(job, now))}
                  </Typography>
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </div>
  );
}

const EVENT_PAGE = 30;

function EventLog({
  events,
  now,
  filter,
}: {
  events: NodeEvent[];
  now: number;
  filter: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const all =
    filter === "problems"
      ? events.filter(
          (e) => e.severity === "warning" || e.severity === "critical",
        )
      : events;
  // Long logs render a page at a time, since the list re-renders on every live tick.
  const shown = expanded ? all : all.slice(0, EVENT_PAGE);
  return (
    <div className="flex flex-col gap-vesper-3">
      <Toggle
        size="sm"
        aria-label="Event filter"
        value={filter === "problems" ? "problems" : "all"}
        onValueChange={(value) =>
          replaceParams({ events: value === "all" ? null : value })
        }
        options={[
          { value: "all", text: `All (${events.length})` },
          { value: "problems", text: "Warnings & errors" },
        ]}
        className="self-start"
      />
      {all.length === 0 ? (
        <EmptyState title="No warnings or errors">
          This node’s event log is clean.
        </EmptyState>
      ) : (
        <Material
          as="ol"
          className="m-0 list-none divide-y divide-vesper-border-tertiary p-0"
        >
          {shown.map((event) => (
            <li
              key={event.id}
              className="grid grid-cols-[auto_1fr] items-baseline gap-x-vesper-4 gap-y-vesper-1 px-vesper-4 py-vesper-2 sm:grid-cols-[var(--vesper-spacing-32)_var(--vesper-spacing-20)_1fr_auto]"
            >
              <Typography
                as="span"
                variant="label-xs-mono"
                className="text-vesper-text-tertiary"
              >
                <time dateTime={new Date(event.ts).toISOString()}>
                  {now - event.ts < 86_400_000
                    ? fmtClock(event.ts)
                    : fmtDateTime(event.ts)}
                </time>
              </Typography>
              <EventSeverity severity={event.severity} />
              <Typography
                as="span"
                variant="copy-sm"
                className="col-span-2 sm:col-span-1"
              >
                {event.message}
              </Typography>
              <Typography
                as="span"
                variant="label-xxs-mono"
                className="hidden text-vesper-text-tertiary sm:inline"
              >
                {fmtAgo(event.ts, now)}
              </Typography>
            </li>
          ))}
        </Material>
      )}
      {all.length > EVENT_PAGE && (
        <ShowMore
          expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="self-start"
        />
      )}
    </div>
  );
}
