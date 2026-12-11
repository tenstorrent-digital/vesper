import { useState, type SyntheticEvent } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Ellipses } from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { ShowMore } from "@tenstorrent/vesper/show-more";
import { Table } from "@tenstorrent/vesper/table";
import { Tag } from "@tenstorrent/vesper/tag";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Alert } from "../sim/types";

import { fmtAgo, fmtDateTime } from "../format";
import { navigate, openFromRow, replaceParams, type Route } from "../router";
import { clusterSummary } from "../sim/derive";
import { actions, useFleet } from "../sim/store";
import { AckButton, resolveWithUndo } from "../ui/alerts";
import { EmptyState, PageHeader } from "../ui/layout";
import { Ident, SeverityBadge } from "../ui/status";

const VIEWS = [
  { value: "open", text: "Open" },
  { value: "resolved", text: "Resolved" },
  { value: "all", text: "All" },
];

const EMPTY: Record<string, [string, string]> = {
  open: ["No open alerts", "The fleet is quiet."],
  resolved: [
    "Nothing resolved yet",
    "Alerts you resolve show up here, with who resolved them and when.",
  ],
  all: ["No alerts", "Nothing has fired on this cluster yet."],
};

const RANK = { critical: 0, warning: 1, info: 2 } as const;
const PAGE = 50;

const alertTarget = (alert: Alert) =>
  alert.nodeId
    ? `#/nodes/${alert.nodeId}`
    : alert.jobId
      ? `#/jobs/${alert.jobId}`
      : null;

/** Keeps a click on a control or link in a row from also opening the row. */
const stop = (e: SyntheticEvent) => e.stopPropagation();

export function AlertsPage({ route }: { route: Route }) {
  const state = useFleet();
  const [expanded, setExpanded] = useState(false);
  const view =
    VIEWS.find((v) => v.value === route.params.get("view"))?.value ?? "open";
  const summary = clusterSummary(state);
  const alerts = state.alerts
    .filter((a) =>
      view === "open"
        ? a.status !== "resolved"
        : view === "resolved"
          ? a.status === "resolved"
          : true,
    )
    .toSorted((a, b) =>
      view === "open"
        ? RANK[a.severity] - RANK[b.severity] ||
          Number(a.status === "acknowledged") -
            Number(b.status === "acknowledged") ||
          b.createdAt - a.createdAt
        : b.createdAt - a.createdAt,
    );
  // Show one page at a time, since the table re-renders on every live tick.
  const shown = expanded ? alerts : alerts.slice(0, PAGE);
  const unacked = state.alerts.filter((a) => a.status === "active");

  return (
    <>
      <PageHeader
        title="Alerts"
        description={`${summary.activeAlerts.length} open · ${summary.critical} critical · ${unacked.length} unacknowledged`}
        actions={
          unacked.length > 1 ? (
            <Button
              size="sm"
              variant="tertiary"
              onClick={() =>
                unacked.forEach((a) => actions.acknowledgeAlert(a.id))
              }
            >
              Acknowledge all ({unacked.length})
            </Button>
          ) : undefined
        }
      />
      <Toggle
        aria-label="Alert view"
        value={view}
        onValueChange={(value) =>
          replaceParams({ view: value === "open" ? null : value })
        }
        options={VIEWS}
        className="mb-vesper-4"
      />
      <div className="fleet-scroll rounded-vesper-4">
        <Table aria-label="Alerts" className="fleet-table">
          <thead>
            <tr>
              <th scope="col">Severity</th>
              <th scope="col">Alert</th>
              <th scope="col">Target</th>
              <th scope="col" className="fleet-num">
                Opened
              </th>
              <th scope="col">State</th>
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((alert) => (
              <AlertRow key={alert.id} alert={alert} now={state.now} />
            ))}
          </tbody>
        </Table>
        {alerts.length === 0 && (
          <EmptyState title={EMPTY[view][0]}>{EMPTY[view][1]}</EmptyState>
        )}
      </div>
      {alerts.length > PAGE && (
        <ShowMore
          expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="mt-vesper-3"
        />
      )}
    </>
  );
}

function AlertRow({ alert, now }: { alert: Alert; now: number }) {
  const target = alertTarget(alert);
  return (
    <tr
      data-clickable={target ? "" : undefined}
      onClick={target ? (e) => openFromRow(e, target) : undefined}
    >
      <td className="w-24">
        <SeverityBadge severity={alert.severity} />
      </td>
      <th scope="row" className="max-w-[28rem] text-left whitespace-normal">
        {target ? (
          <a href={target} onClick={stop} className="fleet-row-link">
            <Typography
              as="span"
              variant="copy-sm-bold"
              className="block whitespace-normal"
            >
              {alert.title}
            </Typography>
          </a>
        ) : (
          <Typography
            as="span"
            variant="copy-sm-bold"
            className="block whitespace-normal"
          >
            {alert.title}
          </Typography>
        )}
        <Typography
          as="span"
          variant="copy-xs"
          className="block whitespace-normal text-vesper-text-tertiary"
        >
          {alert.detail}
        </Typography>
      </th>
      <td>
        {alert.nodeId && (
          <Ident
            variant="label-xs-mono"
            className="block text-vesper-text-secondary"
          >
            {alert.nodeId}
          </Ident>
        )}
        {alert.jobId && (
          <Ident
            variant="label-xs-mono"
            className="block text-vesper-text-secondary"
          >
            {alert.jobId}
          </Ident>
        )}
      </td>
      {/* the rule counts table cells as controls, and can't find the text
          nested in this one */}
      {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
      <td className="fleet-num">
        <div className="flex flex-col items-end gap-vesper-1">
          <Typography as="span" variant="label-xs-mono">
            {fmtAgo(alert.createdAt, now)}
          </Typography>
          <Typography
            as="span"
            variant="label-xxs-mono"
            className="text-vesper-text-tertiary"
          >
            <time dateTime={new Date(alert.createdAt).toISOString()}>
              {fmtDateTime(alert.createdAt)}
            </time>
          </Typography>
        </div>
      </td>
      <td>
        {alert.status === "active" && (
          <Tag size="sm" variant="danger-subtle">
            Unacknowledged
          </Tag>
        )}
        {alert.status === "acknowledged" && (
          <Tag size="sm">Ack’d by {alert.ackBy}</Tag>
        )}
        {alert.status === "resolved" && (
          <Tag size="sm" variant="success-subtle">
            Resolved {alert.resolvedAt ? fmtAgo(alert.resolvedAt, now) : ""}
          </Tag>
        )}
      </td>
      <td className="w-20" onClick={stop}>
        <div className="flex justify-end gap-vesper-1">
          {alert.status === "active" && <AckButton alert={alert} />}
          <Menu
            as={IconButton}
            size="sm"
            variant="ghost"
            icon={<Ellipses />}
            aria-label={`More actions for ${alert.title}`}
            align="end"
            width={220}
            items={[
              ...(target
                ? [
                    {
                      text: alert.nodeId ? "Open node" : "Open job",
                      onSelect: () => navigate(target),
                    },
                  ]
                : []),
              alert.status === "resolved"
                ? {
                    text: "Reopen",
                    onSelect: () => actions.reopenAlert(alert.id),
                  }
                : {
                    text: "Resolve",
                    description: "Close it; you can undo",
                    onSelect: () => resolveWithUndo(alert),
                  },
            ]}
          />
        </div>
      </td>
    </tr>
  );
}
