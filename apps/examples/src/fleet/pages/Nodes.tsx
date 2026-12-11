import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type SyntheticEvent,
} from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Checkbox } from "@tenstorrent/vesper/checkbox";
import { Chip } from "@tenstorrent/vesper/chip";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Close, Ellipses, Search } from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";
import { Menu } from "@tenstorrent/vesper/menu";
import { Select } from "@tenstorrent/vesper/select";
import { Table } from "@tenstorrent/vesper/table";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import type { FleetNode, FleetState } from "../sim/types";

import { fmtDuration, fmtNum, fmtPct, fmtTemp, fmtWatts } from "../format";
import { navigate, openFromRow, replaceParams, type Route } from "../router";
import {
  CARD_MEM_GB,
  CARDS_PER_NODE,
  jobsOnNode,
  nodeDisplayStatus,
  nodeHealth,
  nodeMaxTemp,
  nodeMemUsed,
  nodePower,
  nodeUtil,
} from "../sim/derive";
import { useFleet } from "../sim/store";
import { isDialogOpen, isTypingTarget } from "../ui/AppShell";
import { EmptyState, PageHeader, SortableTh, type SortDir } from "../ui/layout";
import { useIsPhone } from "../ui/media";
import { useNodeActions } from "../ui/NodeActions";
import { PhoneList, PhoneRow } from "../ui/PhoneList";
import {
  DotTitle,
  Ident,
  Meter,
  NODE_FLASH,
  NodeStatus,
  nodeStatusState,
  TONE_TEXT,
  tempTone,
  useFlash,
} from "../ui/status";

type StatusFilter =
  | "all"
  | "healthy"
  | "degraded"
  | "offline"
  | "unschedulable";

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "healthy", label: "Healthy" },
  { value: "degraded", label: "Degraded" },
  { value: "offline", label: "Offline" },
  { value: "unschedulable", label: "Cordoned / draining" },
];

const STATUS_RANK: Record<ReturnType<typeof nodeDisplayStatus>["key"], number> =
  {
    offline: 0,
    degraded: 1,
    rebooting: 2,
    draining: 3,
    drained: 4,
    cordoned: 5,
    healthy: 6,
  };

/** Keeps a click on a control or link in a row from also opening the row. */
const stop = (e: SyntheticEvent) => e.stopPropagation();

const matchesStatus = (node: FleetNode, filter: StatusFilter) => {
  if (filter === "all") return true;
  if (filter === "unschedulable") return node.sched !== "schedulable";
  return nodeHealth(node) === filter;
};

const matchesSearch = (node: FleetNode, jobs: Row["jobs"], needle: string) =>
  node.id.includes(needle) ||
  node.ip.includes(needle) ||
  jobs.some(
    (j) =>
      j.name.includes(needle) ||
      j.id.includes(needle) ||
      j.owner.includes(needle),
  ) ||
  node.issues.some((i) => i.message.toLowerCase().includes(needle)) ||
  (node.schedReason ?? "").toLowerCase().includes(needle);

type Row = {
  node: FleetNode;
  util: number;
  temp: number | null;
  power: number;
  mem: number;
  jobs: ReturnType<typeof jobsOnNode>;
};

const SORTERS: Record<string, (a: Row, b: Row) => number> = {
  name: (a, b) => a.node.id.localeCompare(b.node.id),
  status: (a, b) =>
    STATUS_RANK[nodeDisplayStatus(a.node).key] -
    STATUS_RANK[nodeDisplayStatus(b.node).key],
  util: (a, b) => a.util - b.util,
  temp: (a, b) => (a.temp ?? -1) - (b.temp ?? -1),
  power: (a, b) => a.power - b.power,
  mem: (a, b) => a.mem - b.mem,
  jobs: (a, b) => a.jobs.length - b.jobs.length,
  uptime: (a, b) => b.node.bootedAt - a.node.bootedAt,
};

function buildRows(state: FleetState) {
  return state.nodes.map<Row>((node) => ({
    node,
    util: nodeUtil(node),
    temp: nodeMaxTemp(node),
    power: nodePower(node),
    mem: nodeMemUsed(node),
    jobs: jobsOnNode(state, node.id),
  }));
}

export function NodesPage({ route }: { route: Route }) {
  const state = useFleet();
  const nodeActions = useNodeActions();
  const q = route.params.get("q") ?? "";
  const status: StatusFilter =
    STATUS_FILTERS.find((f) => f.value === route.params.get("status"))?.value ??
    "all";
  const rack = route.params.get("rack") ?? "all";
  const sort = route.params.get("sort") ?? "status";
  const dir: SortDir = route.params.get("dir") === "desc" ? "desc" : "asc";

  const searchRef = useRef<HTMLInputElement>(null);
  const isPhone = useIsPhone();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [cursor, setCursor] = useState<number>(-1);

  const allRows = useMemo(() => buildRows(state), [state]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const filtered = allRows.filter(({ node, jobs }) => {
      if (!matchesStatus(node, status)) return false;
      if (rack !== "all" && String(node.rack) !== rack) return false;
      return !needle || matchesSearch(node, jobs, needle);
    });
    const cmp = SORTERS[sort] ?? SORTERS.status;
    return filtered.toSorted((a, b) => {
      const primary = cmp(a, b) * (dir === "asc" ? 1 : -1);
      return primary || a.node.id.localeCompare(b.node.id);
    });
  }, [allRows, q, status, rack, sort, dir]);

  const counts = useMemo(() => {
    const c: Record<StatusFilter, number> = {
      all: 0,
      healthy: 0,
      degraded: 0,
      offline: 0,
      unschedulable: 0,
    };
    const needle = q.trim().toLowerCase();
    for (const { node, jobs } of allRows) {
      if (rack !== "all" && String(node.rack) !== rack) continue;
      if (needle && !matchesSearch(node, jobs, needle)) continue;
      for (const f of STATUS_FILTERS)
        if (matchesStatus(node, f.value)) c[f.value]++;
    }
    return c;
  }, [allRows, rack, q]);

  // Keep the cursor in range as the list changes.
  const [rowCount, setRowCount] = useState(rows.length);
  if (rowCount !== rows.length) {
    setRowCount(rows.length);
    setCursor((c) => (c >= rows.length ? rows.length - 1 : c));
  }

  const onSort = (key: string) => {
    const nextDir =
      sort === key
        ? dir === "asc"
          ? "desc"
          : "asc"
        : key === "name" || key === "status"
          ? "asc"
          : "desc";
    replaceParams({
      sort: key === "status" ? null : key,
      dir: nextDir === "asc" ? null : nextDir,
    });
  };

  const toggle = useCallback(
    (id: string) =>
      setSelected((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      }),
    [],
  );

  const visibleIds = rows.map((r) => r.node.id);
  const selectedVisible = visibleIds.filter((id) => selected.has(id));
  const allSelected =
    visibleIds.length > 0 && selectedVisible.length === visibleIds.length;

  // Keyboard: / search, j/k move, Enter open, x select, Esc clear.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isDialogOpen()) return;
      if (isTypingTarget(e.target)) {
        if (e.key === "Escape" && e.target === searchRef.current) {
          if (q) replaceParams({ q: null });
          searchRef.current?.blur();
        }
        if (
          e.key === "ArrowDown" &&
          e.target === searchRef.current &&
          rows.length
        ) {
          e.preventDefault();
          searchRef.current?.blur();
          setCursor(0);
        }
        return;
      }
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      } else if (e.key === "j" || e.key === "ArrowDown") {
        if (!rows.length) return;
        e.preventDefault();
        setCursor((c) => Math.min(rows.length - 1, c + 1));
      } else if (e.key === "k" || e.key === "ArrowUp") {
        if (!rows.length) return;
        e.preventDefault();
        setCursor((c) => Math.max(0, c - 1));
      } else if ((e.key === "Enter" || e.key === "o") && rows[cursor]) {
        // let focused buttons/links handle their own Enter
        if (
          e.key === "Enter" &&
          e.target instanceof Element &&
          e.target.closest("button, a")
        )
          return;
        e.preventDefault();
        navigate(`/nodes/${rows[cursor].node.id}`);
      } else if (e.key === "x" && rows[cursor]) {
        toggle(rows[cursor].node.id);
      } else if (e.key === "Escape") {
        if (selected.size) setSelected(new Set());
        else setCursor(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rows, cursor, q, selected.size, toggle]);

  // Scroll the cursor row into view.
  useEffect(() => {
    if (cursor < 0) return;
    document
      .querySelector(`[data-row-index="${cursor}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [cursor]);

  const filtersActive = q || status !== "all" || rack !== "all";
  const selectedNodes = state.nodes.filter((n) => selected.has(n.id));

  return (
    <>
      <PageHeader
        title="Nodes"
        description={`${state.nodes.length} servers · ${state.nodes.length * CARDS_PER_NODE} cards · 4 racks`}
      />

      <div className="mb-vesper-4 flex flex-col gap-vesper-3">
        <div className="flex flex-wrap items-center gap-vesper-3">
          <TextInput
            ref={searchRef}
            type="search"
            name="q"
            autoComplete="off"
            spellCheck={false}
            aria-label="Search nodes"
            placeholder="Search nodes, IPs, jobs, owners, issues…"
            iconLeft={<Search />}
            value={q}
            onChange={(e) => replaceParams({ q: e.target.value })}
            className="w-full max-w-md"
          />
          <Select
            aria-label="Rack"
            size="md"
            value={rack}
            onValueChange={(value) =>
              replaceParams({ rack: value === "all" ? null : value })
            }
            options={[
              { value: "all", label: "All racks" },
              ...[1, 2, 3, 4].map((r) => ({
                value: String(r),
                label: `Rack ${r}`,
              })),
            ]}
            className="w-36"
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
                replaceParams({ status: f.value === "all" ? null : f.value })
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
                replaceParams({ q: null, status: null, rack: null })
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
            {rows.length === state.nodes.length
              ? `${rows.length} nodes`
              : `${rows.length} of ${state.nodes.length} nodes`}
          </Typography>
        </fieldset>
      </div>

      {isPhone ? (
        rows.length > 0 && (
          <PhoneList label="Nodes">
            {rows.map((row) => (
              <NodePhoneRow key={row.node.id} row={row} />
            ))}
          </PhoneList>
        )
      ) : (
        <div className="fleet-scroll rounded-vesper-4">
          <Table aria-label="Nodes" className="fleet-table">
            <thead>
              <tr>
                <th scope="col" className="w-8">
                  <Checkbox
                    size="sm"
                    text={
                      <span className="sr-only">Select all visible nodes</span>
                    }
                    checked={allSelected}
                    indeterminate={selectedVisible.length > 0 && !allSelected}
                    onChange={() =>
                      setSelected((prev) => {
                        const next = new Set(prev);
                        if (allSelected)
                          visibleIds.forEach((id) => next.delete(id));
                        else visibleIds.forEach((id) => next.add(id));
                        return next;
                      })
                    }
                    className="gap-0"
                  />
                </th>
                <SortableTh
                  label="Node"
                  sortKey="name"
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
                  label="Utilization"
                  sortKey="util"
                  current={sort}
                  dir={dir}
                  onSort={onSort}
                />
                <SortableTh
                  label="Max temp"
                  sortKey="temp"
                  current={sort}
                  dir={dir}
                  onSort={onSort}
                  align="right"
                />
                <SortableTh
                  label="Power"
                  sortKey="power"
                  current={sort}
                  dir={dir}
                  onSort={onSort}
                  align="right"
                />
                <SortableTh
                  label="Memory"
                  sortKey="mem"
                  current={sort}
                  dir={dir}
                  onSort={onSort}
                  align="right"
                />
                <SortableTh
                  label="Jobs"
                  sortKey="jobs"
                  current={sort}
                  dir={dir}
                  onSort={onSort}
                />
                <SortableTh
                  label="Uptime"
                  sortKey="uptime"
                  current={sort}
                  dir={dir}
                  onSort={onSort}
                  align="right"
                />
                <th scope="col" className="w-10">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <NodeRow
                  key={row.node.id}
                  row={row}
                  index={index}
                  now={state.now}
                  isCursor={index === cursor}
                  isSelected={selected.has(row.node.id)}
                  onToggle={() => toggle(row.node.id)}
                />
              ))}
            </tbody>
          </Table>
        </div>
      )}
      {rows.length === 0 && (
        <EmptyState
          title="No nodes match"
          action={
            <Button
              size="sm"
              variant="tertiary"
              onClick={() =>
                replaceParams({ q: null, status: null, rack: null })
              }
            >
              Clear filters
            </Button>
          }
        >
          {q ? `Nothing matches “${q}”` : "No nodes in this state"}
          {rack !== "all" ? ` in rack ${rack}` : ""}. Try a different filter.
        </EmptyState>
      )}

      {selected.size > 0 &&
        !isPhone && (
          // Sticks to the bottom of the viewport so it never covers the row cursor or the sticky header.
          <Material
            as="section"
            variant="floating"
            aria-label="Bulk actions"
            className="sticky bottom-[calc(var(--vesper-spacing-4)+env(safe-area-inset-bottom))] mt-vesper-3 flex flex-wrap items-center gap-vesper-3 px-vesper-4 py-vesper-2 max-lg:bottom-vesper-20"
          >
            <Typography as="span" variant="label-sm-bold">
              {selected.size} selected
            </Typography>
            <Typography
              as="span"
              variant="label-xs-mono"
              translate="no"
              className="min-w-0 flex-1 truncate text-vesper-text-tertiary"
            >
              {[...selected].join(", ")}
            </Typography>
            <Button
              size="sm"
              variant="tertiary"
              disabled={!selectedNodes.some((n) => n.sched === "schedulable")}
              onClick={() => nodeActions.cordon([...selected])}
            >
              Cordon
            </Button>
            <Button
              size="sm"
              variant="tertiary"
              disabled={!selectedNodes.some((n) => n.sched !== "schedulable")}
              onClick={() => nodeActions.uncordon([...selected])}
            >
              Uncordon
            </Button>
            <Button
              size="sm"
              variant="tertiary"
              disabled={
                !selectedNodes.some(
                  (n) => n.sched !== "draining" && n.sched !== "drained",
                )
              }
              onClick={() =>
                nodeActions.requestDrain(
                  selectedNodes
                    .filter(
                      (n) => n.sched !== "draining" && n.sched !== "drained",
                    )
                    .map((n) => n.id),
                )
              }
            >
              Drain…
            </Button>
            <IconButton
              size="sm"
              variant="ghost"
              icon={<Close />}
              aria-label="Clear selection"
              onClick={() => setSelected(new Set())}
            />
          </Material>
        )}
    </>
  );
}

function NodePhoneRow({ row }: { row: Row }) {
  const { node, util, temp, power, jobs } = row;
  const status = nodeDisplayStatus(node);
  const flash = useFlash(status.key, NODE_FLASH[status.key]);
  const { state, animated } = nodeStatusState(status.key);
  const issue = node.issues[0];
  const detail = issue
    ? issue.message
    : status.key === "rebooting"
      ? "Rebooting via BMC"
      : node.sched !== "schedulable"
        ? `${status.label} by ${node.schedBy}: ${node.schedReason}`
        : `${fmtPct(util)} util · ${fmtWatts(power)} · ${jobs[0]?.name ?? "idle"}`;
  return (
    <PhoneRow
      href={`#/nodes/${node.id}`}
      className={flash}
      title={
        <DotTitle state={state} animated={animated} status={status.label}>
          {node.id}
        </DotTitle>
      }
      detail={
        <Typography
          as="span"
          variant="copy-xs"
          className={`block truncate ${issue ? "text-vesper-text-secondary" : "text-vesper-text-tertiary"}`}
        >
          {detail}
        </Typography>
      }
      trailing={
        <Typography
          as="span"
          variant="label-sm-mono"
          className={TONE_TEXT[tempTone(temp)]}
        >
          <span className="sr-only">Max temperature </span>
          {fmtTemp(temp)}
        </Typography>
      }
    />
  );
}

function NodeRow({
  row,
  index,
  now,
  isCursor,
  isSelected,
  onToggle,
}: {
  row: Row;
  index: number;
  now: number;
  isCursor: boolean;
  isSelected: boolean;
  onToggle: () => void;
}) {
  const { node, util, temp, power, mem, jobs } = row;
  const nodeActions = useNodeActions();
  const status = nodeDisplayStatus(node);
  const flash = useFlash(status.key, NODE_FLASH[status.key]);
  const online = nodeHealth(node) !== "offline";
  const tone = tempTone(temp);
  const issue = node.issues[0];
  const to = `#/nodes/${node.id}`;

  return (
    <tr
      data-clickable
      data-row-index={index}
      data-cursor={isCursor ? "" : undefined}
      className={flash}
      onClick={(e) => openFromRow(e, to)}
    >
      <td onClick={stop}>
        <Checkbox
          size="sm"
          text={<span className="sr-only">Select {node.id}</span>}
          checked={isSelected}
          onChange={onToggle}
          className="gap-0"
        />
      </td>
      {/* the rule counts row headers as controls, and can't find the
          node's name in the link inside */}
      {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
      <th scope="row" className="text-left">
        <div className="flex flex-col gap-vesper-1">
          <a href={to} onClick={stop} className="fleet-row-link w-fit">
            <Ident>{node.id}</Ident>
          </a>
          <Ident variant="label-xxs-mono" className="text-vesper-text-tertiary">
            {node.ip}
          </Ident>
        </div>
      </th>
      <td className="max-w-60">
        <NodeStatus node={node} />
        {(issue || (node.sched !== "schedulable" && node.schedReason)) && (
          <Typography
            as="span"
            variant="copy-xxs"
            className="mt-vesper-half block truncate text-vesper-text-tertiary"
            title={issue?.message ?? node.schedReason}
          >
            {issue
              ? issue.message
              : `${node.sched === "draining" ? "Draining" : "Cordoned"} by ${node.schedBy}: ${node.schedReason}`}
          </Typography>
        )}
      </td>
      <td className="w-40">
        {online ? (
          <Meter value={util} label={`${node.id} utilization`}>
            {fmtPct(util).padStart(4, "\u2007")}
          </Meter>
        ) : (
          <Typography
            as="span"
            variant="label-xs"
            className="text-vesper-text-disabled"
          >
            —
          </Typography>
        )}
      </td>
      <td className="fleet-num">
        <Typography
          as="span"
          variant="label-sm-mono"
          className={TONE_TEXT[tone]}
        >
          {fmtTemp(temp)}
        </Typography>
      </td>
      <td className="fleet-num">
        <Typography as="span" variant="label-sm-mono">
          {online ? fmtWatts(power) : "—"}
        </Typography>
      </td>
      <td className="fleet-num">
        <Typography
          as="span"
          variant="label-xs-mono"
          className="text-vesper-text-secondary"
        >
          {online
            ? `${fmtNum(mem)} / ${CARD_MEM_GB * CARDS_PER_NODE}\u00A0GB`
            : "—"}
        </Typography>
      </td>
      <td className="max-w-48">
        {jobs.length === 0 ? (
          <Typography
            as="span"
            variant="label-xs"
            className="text-vesper-text-tertiary"
          >
            {online ? "Idle" : "—"}
          </Typography>
        ) : (
          <span className="flex min-w-0 items-center gap-vesper-1">
            <Ident variant="label-xs-mono" className="min-w-0 truncate">
              {jobs[0].name}
            </Ident>
            {jobs.length > 1 && (
              <Tooltip
                wrapWithButton
                content={jobs
                  .slice(1)
                  .map((j) => j.name)
                  .join(", ")}
                aria-label={`${jobs.length - 1} more: ${jobs
                  .slice(1)
                  .map((j) => j.name)
                  .join(", ")}`}
                onClick={stop}
                className="fleet-above shrink-0 cursor-default rounded-vesper-half focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
              >
                <Typography
                  as="span"
                  variant="label-xs-mono"
                  className="text-vesper-text-tertiary"
                >
                  +{jobs.length - 1}
                </Typography>
              </Tooltip>
            )}
          </span>
        )}
      </td>
      <td className="fleet-num">
        <Typography
          as="span"
          variant="label-xs-mono"
          className="text-vesper-text-secondary"
        >
          {online ? fmtDuration(now - node.bootedAt) : "—"}
        </Typography>
      </td>
      <td onClick={stop}>
        <Menu
          as={IconButton}
          size="xs"
          variant="ghost"
          icon={<Ellipses />}
          aria-label={`Actions for ${node.id}`}
          align="end"
          width={220}
          items={[
            {
              text: "Open node",
              onSelect: () =>
                openFromRow(
                  { metaKey: false, ctrlKey: false, shiftKey: false },
                  to,
                ),
            },
            node.sched === "schedulable"
              ? {
                  text: "Cordon",
                  description: "Stop scheduling new jobs",
                  onSelect: () => nodeActions.cordon([node.id]),
                }
              : {
                  text: "Uncordon",
                  description: "Allow new jobs again",
                  onSelect: () => nodeActions.uncordon([node.id]),
                },
            {
              text: "Drain…",
              description: "Evict jobs and cordon",
              style:
                node.sched === "draining" || node.sched === "drained"
                  ? "disabled"
                  : "default",
              onSelect: () => nodeActions.requestDrain([node.id]),
            },
            {
              text: "Reboot…",
              description: "Power-cycle via BMC",
              style: node.rebootingUntil !== null ? "disabled" : "danger",
              onSelect: () => nodeActions.requestReboot(node.id),
            },
          ]}
        />
      </td>
    </tr>
  );
}
