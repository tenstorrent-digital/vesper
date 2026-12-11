import type { ReactNode } from "react";

import { ArrowRight } from "@tenstorrent/vesper/icons";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Alert, FleetNode, FleetState } from "../sim/types";

import { fmtAgo, fmtDuration, fmtKw, fmtNum, fmtPct, fmtTemp } from "../format";
import { replaceParams, useRoute } from "../router";
import {
  CLUSTER_NAME,
  cardState,
  clusterSummary,
  jobProgress,
  jobRuntime,
  nodeDisplayStatus,
  nodeMaxTemp,
  nodePower,
  nodeUtil,
  sum,
} from "../sim/derive";
import { useFleet } from "../sim/store";
import { AckButton } from "../ui/alerts";
import {
  PROBLEM,
  RAMP_COLORS,
  cellLook,
  metricScale,
  rackOf,
  type MapMetric,
} from "../ui/heat";
import { EmptyState, PageHeader, Panel, StatTile } from "../ui/layout";
import { useIsPhone } from "../ui/media";
import { Sparkline } from "../ui/Sparkline";
import {
  Ident,
  JobKindTag,
  Meter,
  NODE_FLASH,
  NodeStatus,
  SeverityBadge,
  useFlash,
} from "../ui/status";

const METRICS: Array<{ value: MapMetric; text: string }> = [
  { value: "health", text: "Health" },
  { value: "util", text: "Utilization" },
  { value: "temp", text: "Temperature" },
  { value: "power", text: "Power" },
];

export function OverviewPage() {
  const state = useFleet();
  const route = useRoute();
  const metric: MapMetric =
    METRICS.find((m) => m.value === route.params.get("map"))?.value ?? "health";
  const s = clusterSummary(state);
  const total = state.nodes.length;
  const isPhone = useIsPhone();
  const inference = state.jobs.filter(
    (j) => j.kind === "inference" && j.status === "running",
  ).length;

  return (
    <>
      <PageHeader
        title="Cluster overview"
        description={`${CLUSTER_NAME} · ${total} nodes · ${s.totalCards} Blackhole p150a cards · Toronto DC2, hall B`}
      />

      <div className="grid grid-cols-2 gap-vesper-3 sm:gap-vesper-4 md:grid-cols-3 xl:grid-cols-5">
        <div className="col-span-2 md:col-span-1">
          <StatTile
            label="Healthy nodes"
            value={s.counts.healthy}
            unit={`/ ${total}`}
            href="#/nodes"
            sub={
              <>
                <span
                  className={
                    s.counts.degraded ? "text-vesper-text-warning" : ""
                  }
                >
                  {s.counts.degraded} degraded
                </span>
                {" · "}
                <span
                  className={s.counts.offline ? "text-vesper-text-error" : ""}
                >
                  {s.counts.offline} offline
                </span>
                {" · "}
                {s.cordoned} unschedulable
              </>
            }
          >
            <HealthBar counts={s.counts} total={total} />
          </StatTile>
        </div>
        <StatTile
          label="Utilization"
          value={fmtNum(s.util, 1)}
          unit="%"
          sub={`${s.allocatedCards} of ${s.totalCards} cards busy`}
        >
          <Sparkline
            data={state.utilHistory}
            height={28}
            label="Cluster utilization, last 2.5 minutes"
          />
        </StatTile>
        <StatTile
          label="Power draw"
          value={fmtNum(s.power / 1000, 1)}
          unit="kW"
          sub={`${fmtPct((s.power / s.capacity) * 100)} of ${fmtKw(s.capacity / 1000, 0)}`}
        >
          <Sparkline
            data={state.powerHistory}
            height={28}
            label="Cluster power draw, last 2.5 minutes"
            color="var(--vesper-color-border-brand-purple-base)"
          />
        </StatTile>
        <StatTile
          label="Open alerts"
          value={s.activeAlerts.length}
          href="#/alerts"
          sub={
            <>
              <span className={s.critical ? "text-vesper-text-error" : ""}>
                {s.critical} critical
              </span>
              {" · "}
              <span className={s.warning ? "text-vesper-text-warning" : ""}>
                {s.warning} warning
              </span>
              {" · "}
              {s.unacknowledged} new
            </>
          }
        />
        <StatTile
          label="Jobs running"
          value={s.running}
          href="#/jobs"
          sub={`${s.queued} queued · ${inference} serving`}
        />
      </div>

      <div className="mt-vesper-6 grid grid-cols-1 gap-vesper-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel
          title="Fleet map"
          actions={
            <Toggle
              size={isPhone ? "md" : "sm"}
              aria-label="Fleet map mode"
              options={METRICS}
              value={metric}
              onValueChange={(value) =>
                replaceParams({ map: value === "health" ? null : value })
              }
            />
          }
        >
          <FleetMap state={state} metric={metric} />
        </Panel>
        <AttentionPanel state={state} />
      </div>

      <div className="mt-vesper-6">
        <RunningJobs state={state} />
      </div>
    </>
  );
}

function HealthBar({
  counts,
  total,
}: {
  counts: Record<"healthy" | "degraded" | "offline", number>;
  total: number;
}) {
  const segments = [
    { n: counts.healthy, color: "var(--vesper-color-background-success-base)" },
    {
      n: counts.degraded,
      color: "var(--vesper-color-background-warning-base)",
    },
    { n: counts.offline, color: "var(--vesper-color-background-error-base)" },
  ];
  return (
    <div
      className="flex h-vesper-2 gap-vesper-micro overflow-hidden rounded-vesper-1"
      aria-hidden
    >
      {segments.map((seg, i) =>
        seg.n > 0 ? (
          <div key={i} style={{ flex: seg.n / total, background: seg.color }} />
        ) : null,
      )}
    </div>
  );
}

function FleetMap({ state, metric }: { state: FleetState; metric: MapMetric }) {
  return (
    <div className="flex flex-col gap-vesper-4">
      <div className="grid grid-cols-1 gap-x-vesper-6 gap-y-vesper-4 sm:grid-cols-2">
        {[1, 2, 3, 4].map((rack) => {
          const nodes = rackOf(state.nodes, rack);
          const power = sum(nodes.map(nodePower)) / 1000;
          return (
            <section
              key={rack}
              aria-label={`Rack ${rack}`}
              className="flex min-w-0 flex-col gap-vesper-1"
            >
              <div className="flex items-baseline justify-between px-vesper-1 pb-vesper-1">
                <Typography as="h3" variant="label-sm-bold">
                  Rack {rack}
                </Typography>
                <Typography
                  as="span"
                  variant="label-xxs-mono"
                  className="text-vesper-text-tertiary"
                >
                  {fmtKw(power)}
                </Typography>
              </div>
              {nodes.map((node) => (
                <NodeTile key={node.id} node={node} metric={metric} />
              ))}
            </section>
          );
        })}
      </div>
      <MapLegend metric={metric} />
    </div>
  );
}

function Swatch({ color, hatch }: { color?: string; hatch?: boolean }) {
  return (
    <span
      aria-hidden
      className={`inline-block size-vesper-3 shrink-0 rounded-vesper-half ${hatch ? "fleet-hatch-error" : ""}`}
      style={color ? { background: color } : undefined}
    />
  );
}

function LegendItem({ children }: { children: ReactNode }) {
  return <span className="flex items-center gap-vesper-1">{children}</span>;
}

/** A legend entry's text. */
const legendLabel = (text: string) => (
  <Typography
    as="span"
    variant="label-xxs"
    className="text-vesper-text-secondary"
  >
    {text}
  </Typography>
);

function MapLegend({ metric }: { metric: MapMetric }) {
  return (
    <div className="flex flex-wrap items-center gap-x-vesper-5 gap-y-vesper-2 border-t border-vesper-border-tertiary pt-vesper-3">
      {metric === "health" ? (
        <>
          <LegendItem>
            <Swatch color="var(--vesper-color-tint-neutral-200)" />
            {legendLabel("Idle card")}
          </LegendItem>
          <LegendItem>
            <Swatch color="var(--vesper-color-tint-neutral-400)" />
            {legendLabel("Running a job")}
          </LegendItem>
        </>
      ) : (
        <LegendItem>
          {legendLabel(metricScale(metric).minLabel)}
          <span className="flex gap-vesper-micro">
            {RAMP_COLORS.map((color) => (
              <Swatch key={color} color={color} />
            ))}
          </span>
          {legendLabel(metricScale(metric).maxLabel)}
        </LegendItem>
      )}
      <LegendItem>
        <Swatch color={PROBLEM.warning} />
        {legendLabel("Throttled or hot (≥85°C)")}
      </LegendItem>
      <LegendItem>
        <Swatch color={PROBLEM.error} />
        {legendLabel("Faulted or critical")}
      </LegendItem>
      <LegendItem>
        <Swatch hatch />
        {legendLabel("Node offline")}
      </LegendItem>
    </div>
  );
}

function NodeTile({ node, metric }: { node: FleetNode; metric: MapMetric }) {
  const status = nodeDisplayStatus(node);
  const flash = useFlash(status.key, NODE_FLASH[status.key]);
  const online = status.key !== "offline" && status.key !== "rebooting";
  const cardIssues = node.cards
    .map((card) => ({ card, state: cardState(node, card) }))
    .filter(({ state }) => state === "throttled" || state === "fault")
    .map(
      ({ card, state }) =>
        `card ${card.index} ${state === "fault" ? "faulted" : "throttled"}`,
    );
  const summary = [
    status.label,
    ...(online
      ? [`${fmtPct(nodeUtil(node))} util`, `${fmtTemp(nodeMaxTemp(node))} max`]
      : []),
    ...cardIssues,
  ].join(" · ");
  const short = `n${String(node.slot).padStart(2, "0")}`;
  const problem = status.key === "offline" || status.key === "degraded";

  return (
    <Tooltip content={`${node.id} · ${summary}`} side="top" delayDuration={250}>
      <a
        href={`#/nodes/${node.id}`}
        aria-label={`${node.id}: ${summary}`}
        className={`flex items-center gap-vesper-3 rounded-vesper-1 border px-vesper-2 py-vesper-1 no-underline max-sm:py-vesper-2 transition-colors duration-vesper-fast hover:bg-vesper-state-neutral-hover focus-visible:shadow-vesper-focus-ring focus-visible:outline-none ${
          status.key === "offline"
            ? "border-vesper-border-error-subtle"
            : status.key === "degraded"
              ? "border-vesper-border-warning-subtle"
              : "border-transparent"
        } ${flash}`}
      >
        <span className="flex w-14 shrink-0 items-center" translate="no">
          {status.key === "healthy" ? (
            // healthy nodes don't get a dot, because only exceptions are marked
            <Typography
              as="span"
              variant="label-xxs-mono"
              className="pl-vesper-4 text-vesper-text-tertiary"
            >
              {short}
            </Typography>
          ) : (
            <span
              className={`flex ${problem ? "" : "text-vesper-text-secondary"}`}
            >
              <NodeStatus node={node} label={short} />
            </span>
          )}
        </span>
        <span className="grid flex-1 grid-cols-8 gap-vesper-half">
          {node.cards.map((card) => {
            const look = cellLook(node, card, metric);
            return (
              <span
                key={card.index}
                className={`h-vesper-3 rounded-vesper-half ${look.kind === "hatch-error" ? "fleet-hatch-error" : ""}`}
                style={
                  look.kind === "fill" ? { background: look.color } : undefined
                }
              />
            );
          })}
        </span>
      </a>
    </Tooltip>
  );
}

const SEVERITY_RANK = { critical: 0, warning: 1, info: 2 } as const;

function AttentionPanel({ state }: { state: FleetState }) {
  const open = state.alerts
    .filter((a) => a.status !== "resolved")
    .toSorted(
      (a, b) =>
        SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
        Number(a.status === "acknowledged") -
          Number(b.status === "acknowledged") ||
        b.createdAt - a.createdAt,
    );
  return (
    <Panel
      title="Needs attention"
      bodyClassName="p-0"
      actions={
        <TextButton
          as="a"
          href="#/alerts"
          size="sm"
          variant="subtle"
          iconRight={<ArrowRight />}
          className="fleet-hit"
        >
          All alerts
        </TextButton>
      }
    >
      {open.length === 0 ? (
        <EmptyState title="All clear">
          No open alerts across the fleet.
        </EmptyState>
      ) : (
        <ul className="m-0 list-none divide-y divide-vesper-border-tertiary p-0">
          {open.slice(0, 7).map((alert) => (
            <AttentionItem key={alert.id} alert={alert} now={state.now} />
          ))}
        </ul>
      )}
    </Panel>
  );
}

function AttentionItem({ alert, now }: { alert: Alert; now: number }) {
  const target = alert.nodeId
    ? `#/nodes/${alert.nodeId}`
    : alert.jobId
      ? `#/jobs/${alert.jobId}`
      : "#/alerts";
  return (
    <li className="fleet-item flex gap-vesper-3 px-vesper-4 py-vesper-3">
      <div className="flex min-w-0 flex-1 flex-col gap-vesper-1">
        <div className="flex items-center gap-vesper-2">
          <SeverityBadge severity={alert.severity} />
          <Typography
            as="span"
            variant="label-xxs"
            className="text-vesper-text-tertiary"
          >
            {fmtAgo(alert.createdAt, now)}
            {alert.status === "acknowledged" && ` · Ack’d by ${alert.ackBy}`}
          </Typography>
        </div>
        <a href={target} className="fleet-stretch">
          <Typography as="span" variant="copy-sm-bold" className="block">
            {alert.title}
          </Typography>
        </a>
        <Typography variant="copy-xs" className="text-vesper-text-tertiary">
          {alert.detail}
        </Typography>
      </div>
      {alert.status === "active" && (
        <AckButton alert={alert} className="fleet-above shrink-0 self-start" />
      )}
    </li>
  );
}

function RunningJobs({ state }: { state: FleetState }) {
  const jobs = state.jobs
    .filter((j) => j.status === "running" && j.kind === "training")
    .toSorted((a, b) => (jobProgress(b) ?? 0) - (jobProgress(a) ?? 0));
  return (
    <Panel
      title={`Training runs · ${jobs.length} running`}
      bodyClassName="p-0"
      actions={
        <TextButton
          as="a"
          href="#/jobs"
          size="sm"
          variant="subtle"
          iconRight={<ArrowRight />}
          className="fleet-hit"
        >
          All jobs
        </TextButton>
      }
    >
      <ul className="m-0 grid list-none grid-cols-1 gap-vesper-micro bg-vesper-border-tertiary p-0 md:grid-cols-2 2xl:grid-cols-3">
        {jobs.slice(0, 8).map((job) => {
          const pct = jobProgress(job) ?? 0;
          return (
            <li
              key={job.id}
              className="fleet-item flex flex-col gap-vesper-2 bg-vesper-background-primary px-vesper-4 py-vesper-3"
            >
              <div className="flex min-w-0 items-center justify-between gap-vesper-2">
                <a
                  className="fleet-stretch min-w-0 truncate"
                  href={`#/jobs/${job.id}`}
                >
                  <Ident>{job.name}</Ident>
                </a>
                <JobKindTag kind={job.kind} />
              </div>
              <Meter value={pct} label={`${job.name} progress`}>
                {fmtPct(pct, 1)}
              </Meter>
              <Typography
                variant="copy-xxs"
                className="text-vesper-text-tertiary"
              >
                {job.owner} · {job.nodes.length * job.cardsPerNode} cards on{" "}
                {job.nodes.length} {job.nodes.length === 1 ? "node" : "nodes"} ·
                running {fmtDuration(jobRuntime(job, state.now))}
              </Typography>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
