import type { Card, FleetNode, FleetState, Health, Job } from "./types";

export const CLUSTER_NAME = "yyz-01";
export const CURRENT_USER = "k.ito";
export const CARDS_PER_NODE = 8;
export const CARD_MODEL = "Blackhole p150a";
export const CARD_MEM_GB = 32;
export const CARD_TDP_W = 300;
export const HOST_POWER_W = 420;
export const NODE_MAX_POWER_W = CARDS_PER_NODE * CARD_TDP_W + 600;
export const TEMP_WARN = 85;
export const TEMP_CRIT = 95;
export const TICK_MS = 2500;
export const HISTORY_LEN = 60;

export const nodeHealth = (node: FleetNode): Health => {
  if (node.rebootingUntil !== null) return "offline";
  if (node.issues.some((i) => i.severity === "critical")) return "offline";
  if (node.issues.length > 0) return "degraded";
  return "healthy";
};

export const isOnline = (node: FleetNode) => nodeHealth(node) !== "offline";

export const faultedCards = (node: FleetNode) =>
  new Set(
    node.issues.flatMap((i) =>
      i.kind === "ecc" && i.card !== undefined ? [i.card] : [],
    ),
  );

export const nodeUtil = (node: FleetNode) =>
  isOnline(node) ? avg(node.cards.map((c) => c.util)) : 0;

export const nodePower = (node: FleetNode) =>
  isOnline(node) ? HOST_POWER_W + sum(node.cards.map((c) => c.power)) : 0;

export const nodeMaxTemp = (node: FleetNode) =>
  isOnline(node) ? Math.max(...node.cards.map((c) => c.temp)) : null;

export const nodeMemUsed = (node: FleetNode) =>
  isOnline(node) ? sum(node.cards.map((c) => c.memUsed)) : 0;

export const nodeJobIds = (node: FleetNode) =>
  Array.from(
    new Set(node.cards.map((c) => c.jobId).filter((id): id is string => !!id)),
  );

export const jobsOnNode = (state: FleetState, nodeId: string) =>
  state.jobs.filter(
    (j) =>
      (j.status === "running" || j.status === "queued") &&
      j.nodes.includes(nodeId),
  );

export const cardState = (
  node: FleetNode,
  card: Card,
): "ok" | "throttled" | "fault" | "offline" => {
  if (!isOnline(node)) return "offline";
  if (node.issues.some((i) => i.kind === "ecc" && i.card === card.index))
    return "fault";
  if (node.issues.some((i) => i.kind === "thermal" && i.card === card.index))
    return "throttled";
  return "ok";
};

export type NodeDisplayStatus = {
  key:
    | "healthy"
    | "degraded"
    | "offline"
    | "rebooting"
    | "draining"
    | "drained"
    | "cordoned";
  label: string;
};

/** The one status shown in lists: health first, then scheduling state. */
export const nodeDisplayStatus = (node: FleetNode): NodeDisplayStatus => {
  if (node.rebootingUntil !== null)
    return { key: "rebooting", label: "Rebooting" };
  const health = nodeHealth(node);
  if (health === "offline") return { key: "offline", label: "Offline" };
  if (health === "degraded") return { key: "degraded", label: "Degraded" };
  if (node.sched === "draining") return { key: "draining", label: "Draining" };
  if (node.sched === "drained") return { key: "drained", label: "Drained" };
  if (node.sched === "cordoned") return { key: "cordoned", label: "Cordoned" };
  return { key: "healthy", label: "Healthy" };
};

export const clusterSummary = (state: FleetState) => {
  const counts = { healthy: 0, degraded: 0, offline: 0 };
  let cordoned = 0;
  for (const node of state.nodes) {
    counts[nodeHealth(node)]++;
    if (node.sched !== "schedulable") cordoned++;
  }
  const online = state.nodes.filter(isOnline);
  const util = avg(online.flatMap((n) => n.cards.map((c) => c.util)));
  const power = sum(state.nodes.map(nodePower));
  const capacity = state.nodes.length * NODE_MAX_POWER_W;
  const allocatedCards = state.nodes
    .filter(isOnline)
    .reduce((acc, n) => acc + n.cards.filter((c) => c.jobId).length, 0);
  const totalCards = state.nodes.length * CARDS_PER_NODE;
  const activeAlerts = state.alerts.filter((a) => a.status !== "resolved");
  return {
    counts,
    cordoned,
    util,
    power,
    capacity,
    allocatedCards,
    totalCards,
    activeAlerts,
    critical: activeAlerts.filter((a) => a.severity === "critical").length,
    warning: activeAlerts.filter((a) => a.severity === "warning").length,
    unacknowledged: state.alerts.filter((a) => a.status === "active").length,
    running: state.jobs.filter((j) => j.status === "running").length,
    queued: state.jobs.filter((j) => j.status === "queued").length,
  };
};

export const jobProgress = (job: Job) =>
  job.kind === "training" && job.totalSteps > 0
    ? (job.step / job.totalSteps) * 100
    : null;

export const jobRuntime = (job: Job, now: number) =>
  job.startedAt === null ? 0 : (job.finishedAt ?? now) - job.startedAt;

export const jobEta = (job: Job) => {
  if (job.kind !== "training" || job.status !== "running") return null;
  // ~0.4 steps/s per tick on average
  return ((job.totalSteps - job.step) / 1.0) * 1000;
};

export function avg(values: number[]) {
  return values.length === 0 ? 0 : sum(values) / values.length;
}

export function sum(values: number[]) {
  let total = 0;
  for (const v of values) total += v;
  return total;
}
