export type Health = "healthy" | "degraded" | "offline";
export type Sched = "schedulable" | "cordoned" | "draining" | "drained";
export type Severity = "critical" | "warning" | "info";
export type IssueKind = "thermal" | "ecc" | "link" | "unreachable" | "psu";

/** Something currently wrong with a node. Issues drive node health. */
export interface Issue {
  id: string;
  kind: IssueKind;
  severity: "critical" | "warning";
  card?: number;
  message: string;
  since: number;
  /** Transient issues clear themselves at this time. */
  clearsAt?: number;
}

export interface Card {
  index: number;
  serial: string;
  /** °C */
  temp: number;
  /** W */
  power: number;
  /** 0 to 100 */
  util: number;
  /** GB */
  memUsed: number;
  jobId: string | null;
  tempHistory: number[];
  utilHistory: number[];
}

export interface NodeEvent {
  id: string;
  ts: number;
  severity: Severity | "ok";
  message: string;
}

export interface FleetNode {
  id: string;
  rack: number;
  slot: number;
  ip: string;
  bmcIp: string;
  firmware: string;
  kmd: string;
  kernel: string;
  sched: Sched;
  schedBy?: string;
  schedReason?: string;
  bootedAt: number;
  rebootingUntil: number | null;
  issues: Issue[];
  cards: Card[];
  events: NodeEvent[];
  utilHistory: number[];
  powerHistory: number[];
  tempHistory: number[];
}

export type JobStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "cancelled";
export type JobKind = "training" | "inference";
export type Priority = "high" | "normal" | "low";

export interface Job {
  id: string;
  name: string;
  kind: JobKind;
  owner: string;
  team: string;
  model: string;
  priority: Priority;
  status: JobStatus;
  nodes: string[];
  requestedNodes: number;
  cardsPerNode: number;
  submittedAt: number;
  startedAt: number | null;
  finishedAt: number | null;
  /** Accumulated run time before the current run (after requeues). */
  restarts: number;
  // training
  step: number;
  totalSteps: number;
  loss: number;
  // inference
  tokensPerSec: number;
  requestsPerSec: number;
  p50LatencyMs: number;
  statusReason?: string;
}

export type AlertStatus = "active" | "acknowledged" | "resolved";

export interface Alert {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  nodeId?: string;
  jobId?: string;
  issueId?: string;
  createdAt: number;
  status: AlertStatus;
  ackBy?: string;
  resolvedAt?: number;
}

export interface FleetState {
  now: number;
  tick: number;
  live: boolean;
  nodes: FleetNode[];
  jobs: Job[];
  alerts: Alert[];
  utilHistory: number[];
  powerHistory: number[];
}
