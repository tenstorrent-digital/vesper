import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type SyntheticEvent,
} from "react";

import { Admonition } from "@tenstorrent/vesper/admonition";
import { Badge } from "@tenstorrent/vesper/badge";
import { Button } from "@tenstorrent/vesper/button";
import { Chip } from "@tenstorrent/vesper/chip";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Close, Ellipses, Search } from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { ProgressBar } from "@tenstorrent/vesper/progress-bar";
import { Sheet } from "@tenstorrent/vesper/sheet";
import { Snippet } from "@tenstorrent/vesper/snippet";
import { Table } from "@tenstorrent/vesper/table";
import { Tag } from "@tenstorrent/vesper/tag";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import type { FleetState, Job, JobStatus as Status } from "../sim/types";

import {
  fmtCompact,
  fmtDateTime,
  fmtDuration,
  fmtInt,
  fmtNum,
  fmtPct,
} from "../format";
import {
  href,
  navigate,
  openFromRow,
  replaceParams,
  type Route,
} from "../router";
import { jobProgress, jobRuntime, nodeUtil } from "../sim/derive";
import { useFleet } from "../sim/store";
import { isDialogOpen, isTypingTarget } from "../ui/AppShell";
import {
  DetailList,
  EmptyState,
  PageHeader,
  SortableTh,
  type SortDir,
} from "../ui/layout";
import { useIsPhone } from "../ui/media";
import { useNodeActions } from "../ui/NodeActions";
import { PhoneList, PhoneRow } from "../ui/PhoneList";
import {
  DotTitle,
  Ident,
  JOB_LABEL_MAP,
  JOB_STATE_MAP,
  JobKindTag,
  JobStatus,
  Meter,
  NodeStatus,
} from "../ui/status";

type StatusFilter = "active" | Status | "all";

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: "active", label: "Active" },
  { value: "running", label: "Running" },
  { value: "queued", label: "Queued" },
  { value: "succeeded", label: "Succeeded" },
  { value: "failed", label: "Failed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "all", label: "All" },
];

const matches = (job: Job, f: StatusFilter) =>
  f === "all"
    ? true
    : f === "active"
      ? job.status === "running" || job.status === "queued"
      : job.status === f;

const STATUS_RANK: Record<Status, number> = {
  running: 0,
  queued: 1,
  failed: 2,
  succeeded: 3,
  cancelled: 4,
};

/** Keeps a click on a control or link in a row from also opening the row. */
const stop = (e: SyntheticEvent) => e.stopPropagation();

const SORTERS: Record<string, (a: Job, b: Job, now: number) => number> = {
  status: (a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status],
  name: (a, b) => a.name.localeCompare(b.name),
  owner: (a, b) => a.owner.localeCompare(b.owner),
  progress: (a, b) => (jobProgress(a) ?? -1) - (jobProgress(b) ?? -1),
  runtime: (a, b, now) => jobRuntime(a, now) - jobRuntime(b, now),
  nodes: (a, b) =>
    a.nodes.length * a.cardsPerNode - b.nodes.length * b.cardsPerNode,
};

export function JobsPage({ route, jobId }: { route: Route; jobId?: string }) {
  const state = useFleet();
  const q = route.params.get("q") ?? "";
  const status: StatusFilter =
    STATUS_FILTERS.find((f) => f.value === route.params.get("status"))?.value ??
    "active";
  const kind = route.params.get("kind") ?? "all";
  const sort = route.params.get("sort") ?? "status";
  const dir: SortDir = route.params.get("dir") === "desc" ? "desc" : "asc";
  const searchRef = useRef<HTMLInputElement>(null);
  const isPhone = useIsPhone();
  const [cursor, setCursor] = useState(-1);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const cmp = SORTERS[sort] ?? SORTERS.status;
    return state.jobs
      .filter((j) => matches(j, status))
      .filter((j) => kind === "all" || j.kind === kind)
      .filter(
        (j) =>
          !needle ||
          j.name.includes(needle) ||
          j.id.includes(needle) ||
          j.owner.includes(needle) ||
          j.team.includes(needle) ||
          j.model.toLowerCase().includes(needle) ||
          j.nodes.some((n) => n.includes(needle)),
      )
      .toSorted(
        (a, b) =>
          cmp(a, b, state.now) * (dir === "asc" ? 1 : -1) ||
          (b.startedAt ?? b.submittedAt) - (a.startedAt ?? a.submittedAt),
      );
  }, [state, q, status, kind, sort, dir]);

  const counts = useMemo(() => {
    const c: Record<StatusFilter, number> = {
      active: 0,
      running: 0,
      queued: 0,
      succeeded: 0,
      failed: 0,
      cancelled: 0,
      all: 0,
    };
    for (const job of state.jobs) {
      if (kind !== "all" && job.kind !== kind) continue;
      for (const f of STATUS_FILTERS) if (matches(job, f.value)) c[f.value]++;
    }
    return c;
  }, [state.jobs, kind]);

  // Links to and from the sheet keep the list's filters.
  const listParams = Object.fromEntries(route.params.entries());
  const openJob = (id: string) => navigate(href(`/jobs/${id}`, listParams));
  const closeJob = () => navigate(href("/jobs", listParams));

  // Keep the cursor in range as the list changes.
  const [rowCount, setRowCount] = useState(rows.length);
  if (rowCount !== rows.length) {
    setRowCount(rows.length);
    setCursor((c) => Math.min(c, rows.length - 1));
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isDialogOpen()) return;
      if (isTypingTarget(e.target)) {
        if (e.key === "Escape" && e.target === searchRef.current) {
          if (q) replaceParams({ q: null });
          searchRef.current?.blur();
        }
        return;
      }
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if ((e.key === "j" || e.key === "ArrowDown") && rows.length) {
        e.preventDefault();
        setCursor((c) => Math.min(rows.length - 1, c + 1));
      } else if ((e.key === "k" || e.key === "ArrowUp") && rows.length) {
        e.preventDefault();
        setCursor((c) => Math.max(0, c - 1));
      } else if ((e.key === "Enter" || e.key === "o") && rows[cursor]) {
        if (
          e.key === "Enter" &&
          e.target instanceof Element &&
          e.target.closest("button, a")
        )
          return;
        e.preventDefault();
        openJob(rows[cursor].id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (cursor >= 0)
      document
        .querySelector(`[data-row-index="${cursor}"]`)
        ?.scrollIntoView({ block: "nearest" });
  }, [cursor]);

  const onSort = (key: string) => {
    const nextDir =
      sort === key
        ? dir === "asc"
          ? "desc"
          : "asc"
        : key === "name" || key === "owner" || key === "status"
          ? "asc"
          : "desc";
    replaceParams({
      sort: key === "status" ? null : key,
      dir: nextDir === "asc" ? null : nextDir,
    });
  };

  const selectedJob = jobId
    ? state.jobs.find((j) => j.id === jobId)
    : undefined;
  const running = state.jobs.filter((j) => j.status === "running");
  const cardsInUse = running.reduce(
    (a, j) => a + j.nodes.length * j.cardsPerNode,
    0,
  );
  const filtersActive = q || status !== "active" || kind !== "all";

  return (
    <>
      <PageHeader
        title="Jobs"
        description={`${running.length} running on ${cardsInUse} cards · ${state.jobs.filter((j) => j.status === "queued").length} queued`}
      />

      <div className="mb-vesper-4 flex flex-col gap-vesper-3">
        <div className="flex flex-wrap items-center gap-vesper-3">
          <TextInput
            ref={searchRef}
            type="search"
            name="q"
            autoComplete="off"
            spellCheck={false}
            aria-label="Search jobs"
            placeholder="Search jobs, owners, teams, models, nodes…"
            iconLeft={<Search />}
            value={q}
            onChange={(e) => replaceParams({ q: e.target.value })}
            className="w-full max-w-md"
          />
          <Toggle
            aria-label="Job type"
            value={kind}
            onValueChange={(value) =>
              replaceParams({ kind: value === "all" ? null : value })
            }
            options={[
              { value: "all", text: "All types" },
              { value: "training", text: "Training" },
              { value: "inference", text: "Inference" },
            ]}
          />
        </div>
        <fieldset
          className="flex flex-wrap items-center gap-vesper-2"
          aria-label="Filter by status"
        >
          {STATUS_FILTERS.map((f) => (
            <Chip
              key={f.value}
              size="sm"
              selected={status === f.value}
              onChange={() =>
                replaceParams({ status: f.value === "active" ? null : f.value })
              }
            >
              {f.label}{" "}
              <span
                className={`font-vesper-mono ${status === f.value ? "" : "text-vesper-text-tertiary"}`}
              >
                {counts[f.value]}
              </span>
            </Chip>
          ))}
          {filtersActive && (
            <Button
              size="xs"
              variant="ghost"
              iconLeft={<Close />}
              onClick={() =>
                replaceParams({ q: null, status: null, kind: null })
              }
            >
              Clear filters
            </Button>
          )}
          <Typography
            as="output"
            variant="copy-xs"
            className="ml-auto text-vesper-text-tertiary"
          >
            {rows.length} {rows.length === 1 ? "job" : "jobs"}
          </Typography>
        </fieldset>
      </div>

      {isPhone ? (
        rows.length > 0 && (
          <PhoneList label="Jobs">
            {rows.map((job) => (
              <JobPhoneRow
                key={job.id}
                job={job}
                now={state.now}
                to={href(`/jobs/${job.id}`, listParams)}
              />
            ))}
          </PhoneList>
        )
      ) : (
        <div className="fleet-scroll rounded-vesper-4">
          <Table aria-label="Jobs" className="fleet-table">
            <thead>
              <tr>
                <SortableTh
                  label="Job"
                  sortKey="name"
                  current={sort}
                  dir={dir}
                  onSort={onSort}
                />
                <th scope="col">Type</th>
                <SortableTh
                  label="Owner"
                  sortKey="owner"
                  current={sort}
                  dir={dir}
                  onSort={onSort}
                />
                <SortableTh
                  label="Status"
                  sortKey="status"
                  current={sort}
                  dir={dir}
                  onSort={onSort}
                />
                <SortableTh
                  label="Progress"
                  sortKey="progress"
                  current={sort}
                  dir={dir}
                  onSort={onSort}
                />
                <SortableTh
                  label="Runtime"
                  sortKey="runtime"
                  current={sort}
                  dir={dir}
                  onSort={onSort}
                  align="right"
                />
                <SortableTh
                  label="Nodes"
                  sortKey="nodes"
                  current={sort}
                  dir={dir}
                  onSort={onSort}
                />
                <th scope="col" className="w-10">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((job, index) => (
                <JobRow
                  key={job.id}
                  job={job}
                  index={index}
                  now={state.now}
                  isCursor={index === cursor || job.id === jobId}
                  to={href(`/jobs/${job.id}`, listParams)}
                />
              ))}
            </tbody>
          </Table>
        </div>
      )}
      {rows.length === 0 && (
        <EmptyState
          title="No jobs match"
          action={
            <Button
              size="sm"
              variant="tertiary"
              onClick={() =>
                replaceParams({ q: null, status: null, kind: null })
              }
            >
              Clear filters
            </Button>
          }
        >
          {q ? `Nothing matches “${q}”.` : "No jobs in this state right now."}
        </EmptyState>
      )}

      <JobSheet
        job={selectedJob}
        missingId={jobId && !selectedJob ? jobId : undefined}
        state={state}
        onClose={closeJob}
      />
    </>
  );
}

function JobPhoneRow({ job, now, to }: { job: Job; now: number; to: string }) {
  const pct = jobProgress(job);
  const detail =
    job.status === "running"
      ? `${job.owner} · ${job.nodes.length * job.cardsPerNode} cards · ${fmtDuration(jobRuntime(job, now))}`
      : (job.statusReason ??
        `${job.owner} · ${fmtDuration(jobRuntime(job, now))}`);
  const trailing =
    job.status !== "running"
      ? JOB_LABEL_MAP[job.status]
      : pct !== null
        ? fmtPct(pct, 1)
        : `${fmtCompact(job.tokensPerSec)} tok/s`;
  return (
    <PhoneRow
      href={to}
      title={
        <DotTitle
          state={JOB_STATE_MAP[job.status]}
          status={JOB_LABEL_MAP[job.status]}
        >
          {job.name}
        </DotTitle>
      }
      detail={
        <Typography
          as="span"
          variant="copy-xs"
          className="block truncate text-vesper-text-tertiary"
        >
          {detail}
        </Typography>
      }
      trailing={
        <Typography
          as="span"
          variant="label-sm-mono"
          className={
            job.status === "running" ? "" : "text-vesper-text-secondary"
          }
        >
          {trailing}
        </Typography>
      }
    />
  );
}

function JobRow({
  job,
  index,
  now,
  isCursor,
  to,
}: {
  job: Job;
  index: number;
  now: number;
  isCursor: boolean;
  to: string;
}) {
  const nodeActions = useNodeActions();
  const active = job.status === "running" || job.status === "queued";
  return (
    <tr
      data-clickable
      data-row-index={index}
      data-cursor={isCursor ? "" : undefined}
      onClick={(e) => openFromRow(e, to)}
    >
      {/* the rule counts row headers as controls, and can't find the
          job's name in the link inside */}
      {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
      <th scope="row" className="max-w-72 text-left">
        <div className="flex min-w-0 flex-col gap-vesper-half">
          <a
            className="fleet-row-link min-w-0 truncate"
            href={to}
            onClick={stop}
          >
            <Ident>{job.name}</Ident>
          </a>
          <Typography
            as="span"
            variant="label-xxs-mono"
            translate="no"
            className="truncate text-vesper-text-tertiary"
          >
            {job.id} · {job.model}
          </Typography>
        </div>
      </th>
      <td>
        <JobKindTag kind={job.kind} />
      </td>
      <td>
        <Typography as="span" variant="label-sm">
          {job.owner}
        </Typography>
        <Typography
          as="span"
          variant="label-xxs"
          className="block text-vesper-text-tertiary"
        >
          {job.team}
        </Typography>
      </td>
      <td className="max-w-56">
        <JobStatus job={job} />
        {job.statusReason && job.status !== "succeeded" && (
          <Typography
            as="span"
            variant="copy-xxs"
            className="mt-vesper-half block truncate text-vesper-text-tertiary"
            title={job.statusReason}
          >
            {job.statusReason}
          </Typography>
        )}
      </td>
      <td className="w-56">
        <JobProgressCell job={job} />
      </td>
      <td className="fleet-num">
        <Typography as="span" variant="label-xs-mono">
          {job.status === "queued"
            ? `waiting ${fmtDuration(now - job.submittedAt)}`
            : fmtDuration(jobRuntime(job, now))}
        </Typography>
      </td>
      <td className="max-w-64" onClick={stop}>
        <NodeTags nodes={job.nodes} />
        {job.status === "queued" && (
          <Typography
            as="span"
            variant="label-xxs"
            className="text-vesper-text-tertiary"
          >
            needs {job.requestedNodes} × {job.cardsPerNode} cards
          </Typography>
        )}
      </td>
      <td onClick={stop}>
        <Menu
          as={IconButton}
          size="xs"
          variant="ghost"
          icon={<Ellipses />}
          aria-label={`Actions for ${job.name}`}
          align="end"
          items={[
            { text: "View details", onSelect: () => navigate(to) },
            active
              ? {
                  text: "Cancel job…",
                  style: "danger",
                  onSelect: () => nodeActions.requestCancelJob(job.id),
                }
              : {
                  text: "Resubmit",
                  description: "Resume from last checkpoint",
                  onSelect: () => nodeActions.requeueJob(job.id),
                },
          ]}
        />
      </td>
    </tr>
  );
}

function JobProgressCell({ job }: { job: Job }) {
  const pct = jobProgress(job);
  if (job.kind === "inference") {
    return (
      <Typography
        as="span"
        variant="label-xs-mono"
        className="text-vesper-text-secondary"
      >
        {job.status === "running"
          ? `${fmtCompact(job.tokensPerSec)} tok/s · ${fmtNum(job.requestsPerSec, 1)} req/s`
          : "—"}
      </Typography>
    );
  }
  return (
    <div className="flex flex-col gap-vesper-half">
      <Meter value={pct ?? 0} label={`${job.name} progress`}>
        {fmtPct(pct ?? 0, 1)}
      </Meter>
      <Typography
        as="span"
        variant="label-xxs-mono"
        className="text-vesper-text-tertiary"
      >
        step {fmtInt(job.step)} / {fmtInt(job.totalSteps)}
      </Typography>
    </div>
  );
}

function NodeTags({ nodes, max = 2 }: { nodes: string[]; max?: number }) {
  if (!nodes.length) return null;
  const rest = nodes.slice(max);
  return (
    <div className="flex flex-wrap items-center gap-vesper-1">
      {nodes.slice(0, max).map((id) => (
        <Tag
          key={id}
          as="a"
          href={`#/nodes/${id}`}
          size="sm"
          variant="default"
          translate="no"
          className="no-underline"
        >
          <span className="font-vesper-mono">{id.replace("yyz-", "")}</span>
        </Tag>
      ))}
      {rest.length > 0 && (
        <Tooltip
          wrapWithButton
          content={rest.join(", ")}
          aria-label={`${rest.length} more nodes: ${rest.join(", ")}`}
          className="cursor-default rounded-vesper-half focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
        >
          <Typography
            as="span"
            variant="label-xxs-mono"
            className="text-vesper-text-tertiary"
          >
            +{rest.length}
          </Typography>
        </Tooltip>
      )}
    </div>
  );
}

function JobSheet({
  job,
  missingId,
  state,
  onClose,
}: {
  job?: Job;
  missingId?: string;
  state: FleetState;
  onClose: () => void;
}) {
  const nodeActions = useNodeActions();
  const open = !!job || !!missingId;
  if (!job) {
    return (
      <Sheet
        open={open}
        onOpenChange={(next) => !next && onClose()}
        title="Job not found"
        description={`No job with ID ${missingId}.`}
      >
        <Typography variant="copy-sm">
          It may have aged out of the job history (only the 25 most recent
          finished jobs are kept).
        </Typography>
      </Sheet>
    );
  }
  const pct = jobProgress(job);
  const active = job.status === "running" || job.status === "queued";
  const nodes = job.nodes
    .map((id) => state.nodes.find((n) => n.id === id))
    .filter((n) => !!n);
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={<span className="font-vesper-mono break-all">{job.name}</span>}
      description={`${job.id} · ${job.model} · submitted by ${job.owner}`}
      className="[&>.vesper-sheet-content]:w-[min(calc(100vw-var(--vesper-spacing-12)),36rem)]"
    >
      <div className="flex flex-col gap-vesper-6">
        <div className="flex flex-wrap items-center gap-vesper-2">
          <JobStatus job={job} badge />
          <JobKindTag kind={job.kind} />
          {job.priority !== "normal" && (
            <Badge
              size="sm"
              variant={job.priority === "high" ? "purple" : "contrast"}
              subtle
            >
              {job.priority === "high" ? "High priority" : "Low priority"}
            </Badge>
          )}
          {job.restarts > 0 && (
            <Badge size="sm" variant="warning" subtle>
              {job.restarts} restart{job.restarts > 1 ? "s" : ""}
            </Badge>
          )}
        </div>

        {job.status === "failed" && job.statusReason && (
          <Admonition
            variant="danger"
            subtle
            size="sm"
            cta={{
              children: "Resubmit",
              onClick: () => nodeActions.requeueJob(job.id),
            }}
          >
            {job.statusReason}
          </Admonition>
        )}
        {job.status === "queued" && job.statusReason && (
          <Admonition variant="info" subtle size="sm">
            {job.statusReason}. Queued{" "}
            {fmtDuration(state.now - job.submittedAt)} ago.
          </Admonition>
        )}

        {job.kind === "training" ? (
          <section
            className="flex flex-col gap-vesper-2"
            aria-label="Training progress"
          >
            <div className="flex items-baseline justify-between">
              <Typography
                as="span"
                variant="heading-xl"
                className="tabular-nums"
              >
                {fmtPct(pct ?? 0, 1)}
              </Typography>
              <Typography
                as="span"
                variant="label-sm-mono"
                className="text-vesper-text-secondary"
              >
                step {fmtInt(job.step)} / {fmtInt(job.totalSteps)}
              </Typography>
            </div>
            <ProgressBar
              value={Math.round(pct ?? 0)}
              aria-label="Training progress"
            />
            <div className="grid grid-cols-3 gap-vesper-3 pt-vesper-2">
              <Metric label="Loss" value={fmtNum(job.loss, 3)} />
              <Metric
                label="Last checkpoint"
                value={`step ${fmtInt(Math.floor(job.step / 500) * 500)}`}
              />
              <Metric
                label="ETA"
                value={
                  job.status === "running"
                    ? fmtDuration((job.totalSteps - job.step) * 1000)
                    : "—"
                }
              />
            </div>
          </section>
        ) : (
          <section
            className="grid grid-cols-3 gap-vesper-3"
            aria-label="Serving metrics"
          >
            <Metric
              label="Throughput"
              value={
                job.status === "running"
                  ? `${fmtCompact(job.tokensPerSec)} tok/s`
                  : "—"
              }
            />
            <Metric
              label="Requests"
              value={
                job.status === "running"
                  ? `${fmtNum(job.requestsPerSec, 1)}/s`
                  : "—"
              }
            />
            <Metric
              label="p50 latency"
              value={
                job.status === "running"
                  ? `${Math.round(job.p50LatencyMs)} ms`
                  : "—"
              }
            />
          </section>
        )}

        <DetailList
          items={[
            ["Owner", `${job.owner} (${job.team})`],
            [
              "Resources",
              `${job.requestedNodes} node${job.requestedNodes > 1 ? "s" : ""} × ${job.cardsPerNode} cards`,
            ],
            ["Submitted", fmtDateTime(job.submittedAt)],
            ["Started", job.startedAt ? fmtDateTime(job.startedAt) : "Not yet"],
            [
              "Runtime",
              job.startedAt ? fmtDuration(jobRuntime(job, state.now)) : "—",
            ],
            ...(job.finishedAt
              ? [["Finished", fmtDateTime(job.finishedAt)] as [string, string]]
              : []),
          ]}
        />

        {nodes.length > 0 && (
          <section className="flex flex-col gap-vesper-2">
            <Typography as="h3" variant="label-md-bold">
              {active ? "Running on" : "Ran on"}
            </Typography>
            <ul className="m-0 flex list-none flex-col divide-y divide-vesper-border-tertiary overflow-hidden rounded-vesper-2 border border-vesper-border-tertiary p-0">
              {nodes.map((node) => (
                <li
                  key={node.id}
                  className="fleet-item grid grid-cols-[1fr_auto_var(--vesper-spacing-28)] items-center gap-vesper-3 px-vesper-3 py-vesper-2"
                >
                  <a className="fleet-stretch" href={`#/nodes/${node.id}`}>
                    <Ident>{node.id}</Ident>
                  </a>
                  <NodeStatus node={node} />
                  {active ? (
                    <Meter
                      value={nodeUtil(node)}
                      label={`${node.id} utilization`}
                    >
                      {fmtPct(nodeUtil(node))}
                    </Meter>
                  ) : (
                    <span />
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="flex flex-col gap-vesper-2">
          <Typography as="h3" variant="label-md-bold">
            Logs
          </Typography>
          <Snippet>{`ttctl jobs logs ${job.id} --follow`}</Snippet>
        </section>

        <div className="flex justify-end gap-vesper-3 border-t border-vesper-border-tertiary pt-vesper-4">
          {active ? (
            <Button
              variant="tertiary"
              onClick={() => nodeActions.requestCancelJob(job.id)}
            >
              Cancel job…
            </Button>
          ) : (
            <Button
              variant="subtle"
              onClick={() => nodeActions.requeueJob(job.id)}
            >
              Resubmit
            </Button>
          )}
        </div>
      </div>
    </Sheet>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-vesper-half">
      <Typography
        as="span"
        variant="label-xxs"
        className="text-vesper-text-tertiary"
      >
        {label}
      </Typography>
      <Typography as="span" variant="label-md-mono">
        {value}
      </Typography>
    </div>
  );
}
