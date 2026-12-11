import type {
  Alert,
  Card,
  FleetNode,
  FleetState,
  Issue,
  Job,
  JobKind,
  NodeEvent,
  Priority,
  Severity,
} from "./types";

import {
  CARD_MEM_GB,
  CARDS_PER_NODE,
  CURRENT_USER,
  HISTORY_LEN,
  TICK_MS,
  faultedCards,
  isOnline,
  nodeHealth,
  nodeJobIds,
  nodeMaxTemp,
  nodePower,
  nodeUtil,
} from "./derive";

// Seeded randomness, so a fresh load always starts from the same fleet.

let seed = 0x5eed_f1ee;
function rand() {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (min: number, max: number) => min + rand() * (max - min);
const randInt = (min: number, max: number) => Math.floor(between(min, max + 1));
const pick = <T>(items: readonly T[]): T =>
  items[Math.floor(rand() * items.length)];
const chance = (p: number) => rand() < p;
const noise = (amp: number) => (rand() - 0.5) * 2 * amp;
const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
const hex = (len: number) =>
  Array.from({ length: len }, () => "0123456789abcdef"[randInt(0, 15)]).join(
    "",
  );

let idCounter = 0;
const uid = (prefix: string) => `${prefix}-${(++idCounter).toString(36)}`;

const pushHistory = (arr: number[], value: number) => {
  arr.push(value);
  if (arr.length > HISTORY_LEN) arr.splice(0, arr.length - HISTORY_LEN);
};

// Catalog

const OWNERS = [
  { owner: "a.chen", team: "llm-pretrain" },
  { owner: "m.okafor", team: "llm-pretrain" },
  { owner: "s.patel", team: "inference-platform" },
  { owner: "j.kowalski", team: "inference-platform" },
  { owner: "r.nakamura", team: "speech" },
  { owner: "l.fernandez", team: "vision" },
  { owner: "d.kim", team: "research" },
  { owner: "e.novak", team: "research" },
] as const;

const TRAINING_TEMPLATES = [
  {
    name: "llama-3.1-70b-sft",
    model: "Llama 3.1 70B",
    nodes: 4,
    team: "llm-pretrain",
  },
  {
    name: "qwen2.5-32b-dpo",
    model: "Qwen2.5 32B",
    nodes: 2,
    team: "llm-pretrain",
  },
  {
    name: "mixtral-8x7b-ablation",
    model: "Mixtral 8x7B",
    nodes: 2,
    team: "research",
  },
  {
    name: "falcon3-10b-distill",
    model: "Falcon3 10B",
    nodes: 1,
    team: "research",
  },
  {
    name: "whisper-large-v3-ft",
    model: "Whisper large-v3",
    nodes: 1,
    team: "speech",
  },
  { name: "sdxl-lora-sweep", model: "SDXL 1.0", nodes: 1, team: "vision" },
  {
    name: "r1-distill-qwen-14b-grpo",
    model: "DeepSeek-R1-Distill-Qwen 14B",
    nodes: 2,
    team: "research",
  },
  {
    name: "bge-reranker-contrastive",
    model: "BGE reranker v2",
    nodes: 1,
    team: "research",
  },
  {
    name: "llama-3.2-3b-pretrain-ctx",
    model: "Llama 3.2 3B",
    nodes: 2,
    team: "llm-pretrain",
  },
  { name: "vit-h-14-finetune", model: "ViT-H/14", nodes: 1, team: "vision" },
] as const;

const INFERENCE_TEMPLATES = [
  {
    name: "llama-3.3-70b-instruct",
    model: "Llama 3.3 70B Instruct",
    cards: 8,
    team: "inference-platform",
  },
  {
    name: "qwen2.5-coder-32b",
    model: "Qwen2.5-Coder 32B",
    cards: 4,
    team: "inference-platform",
  },
  {
    name: "whisper-v3-transcribe",
    model: "Whisper large-v3",
    cards: 2,
    team: "speech",
  },
  {
    name: "sdxl-turbo-imagegen",
    model: "SDXL Turbo",
    cards: 2,
    team: "vision",
  },
  {
    name: "bge-m3-embeddings",
    model: "BGE-M3",
    cards: 2,
    team: "inference-platform",
  },
  {
    name: "r1-distill-llama-8b",
    model: "DeepSeek-R1-Distill-Llama 8B",
    cards: 4,
    team: "inference-platform",
  },
] as const;

const ownerForTeam = (team: string) => {
  const candidates = OWNERS.filter((o) => o.team === team);
  return pick(candidates.length ? candidates : OWNERS);
};

// Construction

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

function makeNode(rack: number, slot: number, now: number): FleetNode {
  const id = `yyz-r${rack}-n${String(slot).padStart(2, "0")}`;
  const cards: Card[] = Array.from({ length: CARDS_PER_NODE }, (_, index) => ({
    index,
    serial: `BH${rack}${slot.toString(16)}${index}-${hex(6).toUpperCase()}`,
    temp: 38 + noise(2),
    power: 30,
    util: 0,
    memUsed: 0.4,
    jobId: null,
    tempHistory: [],
    utilHistory: [],
  }));
  return {
    id,
    rack,
    slot,
    ip: `10.40.${rack}.${10 + slot}`,
    bmcIp: `10.41.${rack}.${10 + slot}`,
    firmware: slot === 6 && rack === 2 ? "18.3.0" : "18.4.1",
    kmd: "1.33",
    kernel: "6.8.0-52-generic",
    sched: "schedulable",
    bootedAt: now - between(3, 41) * 24 * HOUR,
    rebootingUntil: null,
    issues: [],
    cards,
    events: [],
    utilHistory: [],
    powerHistory: [],
    tempHistory: [],
  };
}

function addEvent(
  node: FleetNode,
  ts: number,
  severity: NodeEvent["severity"],
  message: string,
) {
  node.events.unshift({ id: uid("ev"), ts, severity, message });
  if (node.events.length > 80) node.events.length = 80;
}

function addAlert(
  state: FleetState,
  alert: Omit<Alert, "id" | "status"> & { status?: Alert["status"] },
) {
  const full: Alert = { id: uid("al"), status: "active", ...alert };
  state.alerts.unshift(full);
  if (state.alerts.length > 120) state.alerts.length = 120;
  return full;
}

function addIssue(
  state: FleetState,
  node: FleetNode,
  issue: Omit<Issue, "id">,
  alertTitle: string,
  alertSeverity: Severity,
) {
  const full: Issue = { id: uid("is"), ...issue };
  node.issues.push(full);
  addEvent(node, issue.since, issue.severity, issue.message);
  addAlert(state, {
    severity: alertSeverity,
    title: alertTitle,
    detail: issue.message,
    nodeId: node.id,
    issueId: full.id,
    createdAt: issue.since,
  });
  return full;
}

function clearIssue(
  state: FleetState,
  node: FleetNode,
  issue: Issue,
  now: number,
  message: string,
) {
  node.issues = node.issues.filter((i) => i.id !== issue.id);
  addEvent(node, now, "ok", message);
  for (const alert of state.alerts) {
    if (alert.issueId === issue.id && alert.status !== "resolved") {
      alert.status = "resolved";
      alert.resolvedAt = now;
    }
  }
}

function makeJob(
  kind: JobKind,
  now: number,
  overrides: Partial<Job> = {},
): Job {
  if (kind === "training") {
    const t = pick(TRAINING_TEMPLATES);
    const { owner } = ownerForTeam(t.team);
    const totalSteps = pick([6000, 8000, 12000, 20000, 30000]);
    return {
      id: `j-${hex(5)}`,
      name: `${t.name}-${pick(["r", "v", "exp"])}${randInt(2, 19)}`,
      kind,
      owner,
      team: t.team,
      model: t.model,
      priority: pick<Priority>(["normal", "normal", "high", "low"]),
      status: "queued",
      nodes: [],
      requestedNodes: t.nodes,
      cardsPerNode: CARDS_PER_NODE,
      submittedAt: now,
      startedAt: null,
      finishedAt: null,
      restarts: 0,
      step: 0,
      totalSteps,
      loss: between(2.4, 3.2),
      tokensPerSec: 0,
      requestsPerSec: 0,
      p50LatencyMs: 0,
      ...overrides,
    };
  }
  const t = pick(INFERENCE_TEMPLATES);
  const { owner } = ownerForTeam(t.team);
  return {
    id: `j-${hex(5)}`,
    name: `${t.name}-serve`,
    kind,
    owner,
    team: t.team,
    model: t.model,
    priority: "high",
    status: "queued",
    nodes: [],
    requestedNodes: 1,
    cardsPerNode: t.cards,
    submittedAt: now,
    startedAt: null,
    finishedAt: null,
    restarts: 0,
    step: 0,
    totalSteps: 0,
    loss: 0,
    tokensPerSec: 0,
    requestsPerSec: 0,
    p50LatencyMs: 0,
    ...overrides,
  };
}

/** Free, healthy card indices on a node that can accept new work. */
function freeCards(node: FleetNode) {
  if (!isOnline(node) || node.sched !== "schedulable") return [];
  const faulted = faultedCards(node);
  return node.cards
    .filter((c) => c.jobId === null && !faulted.has(c.index))
    .map((c) => c.index);
}

function tryStartJob(state: FleetState, job: Job, now: number): boolean {
  const candidates = state.nodes
    .map((node) => ({ node, free: freeCards(node) }))
    .filter(({ free }) => free.length >= job.cardsPerNode)
    // pack inference onto partially-used nodes, spread training across empty ones
    .toSorted((a, b) =>
      job.kind === "inference"
        ? a.free.length - b.free.length
        : b.free.length - a.free.length,
    );
  if (candidates.length < job.requestedNodes) return false;
  const chosen = candidates.slice(0, job.requestedNodes);
  job.nodes = chosen.map(({ node }) => node.id);
  for (const { node, free } of chosen) {
    const cards = free.slice(0, job.cardsPerNode);
    for (const index of cards) node.cards[index].jobId = job.id;
    const range =
      cards.length === CARDS_PER_NODE
        ? "all cards"
        : `cards ${cards.join(", ")}`;
    addEvent(
      node,
      now,
      "info",
      `Job ${job.name} (${job.id}) started on ${range}`,
    );
  }
  job.status = "running";
  job.startedAt = now;
  job.statusReason = undefined;
  if (job.kind === "inference") {
    job.tokensPerSec = between(800, 2400) * job.cardsPerNode;
    job.requestsPerSec = between(4, 30);
    job.p50LatencyMs = between(90, 260);
  }
  return true;
}

function releaseJob(state: FleetState, job: Job) {
  for (const node of state.nodes) {
    for (const card of node.cards) if (card.jobId === job.id) card.jobId = null;
  }
}

function finishJob(
  state: FleetState,
  job: Job,
  status: "succeeded" | "failed" | "cancelled",
  now: number,
  reason?: string,
) {
  releaseJob(state, job);
  job.status = status;
  job.finishedAt = now;
  job.statusReason = reason;
  for (const nodeId of job.nodes) {
    const node = state.nodes.find((n) => n.id === nodeId);
    if (!node) continue;
    const verb =
      status === "succeeded"
        ? "completed"
        : status === "failed"
          ? "failed"
          : "was cancelled";
    addEvent(
      node,
      now,
      status === "failed" ? "warning" : "info",
      `Job ${job.name} (${job.id}) ${verb}`,
    );
  }
}

function requeueJob(state: FleetState, job: Job, now: number, reason: string) {
  releaseJob(state, job);
  for (const nodeId of job.nodes) {
    const node = state.nodes.find((n) => n.id === nodeId);
    if (node)
      addEvent(
        node,
        now,
        "info",
        `Job ${job.name} (${job.id}) evicted: ${reason}`,
      );
  }
  job.status = "queued";
  job.nodes = [];
  job.startedAt = null;
  job.restarts += 1;
  job.statusReason = reason;
  // checkpoints: training resumes from the last checkpoint (every 500 steps)
  if (job.kind === "training") job.step = Math.floor(job.step / 500) * 500;
}

export function createInitialState(): FleetState {
  const now = Date.now();
  const start = now - HISTORY_LEN * TICK_MS;
  const state: FleetState = {
    now: start,
    tick: 0,
    live: true,
    nodes: [],
    jobs: [],
    alerts: [],
    utilHistory: [],
    powerHistory: [],
  };

  for (let rack = 1; rack <= 4; rack++) {
    for (let slot = 1; slot <= 8; slot++)
      state.nodes.push(makeNode(rack, slot, now));
  }
  const node = (id: string) => state.nodes.find((n) => n.id === id)!;

  // Background history for every node.
  for (const n of state.nodes) {
    const t0 = now - 22 * HOUR;
    addEvent(
      n,
      t0 - between(0, 2) * HOUR,
      "ok",
      `Boot completed (kernel ${n.kernel}, tt-kmd ${n.kmd})`,
    );
    addEvent(
      n,
      t0 + between(0, 3) * HOUR,
      "ok",
      "Health check passed (8/8 cards, 4/4 links)",
    );
    if (chance(0.5))
      addEvent(
        n,
        t0 + between(3, 9) * HOUR,
        "info",
        `ECC corrected error on card ${randInt(0, 7)} (GDDR bank ${randInt(0, 7)})`,
      );
    if (chance(0.3))
      addEvent(
        n,
        t0 + between(4, 12) * HOUR,
        "info",
        `eth${randInt(0, 3)} link flapped, recovered in ${randInt(1, 4)}s`,
      );
    addEvent(
      n,
      t0 + between(12, 18) * HOUR,
      "ok",
      "Health check passed (8/8 cards, 4/4 links)",
    );
    n.events.sort((a, b) => b.ts - a.ts);
  }

  // Scenario: what's wrong with the fleet right now.
  {
    const n = node("yyz-r3-n07");
    addIssue(
      state,
      n,
      {
        kind: "unreachable",
        severity: "critical",
        message: "Node stopped responding to heartbeats; BMC reports OS hang",
        since: now - 42 * MINUTE,
      },
      "yyz-r3-n07 is unreachable",
      "critical",
    );
  }
  {
    const n = node("yyz-r4-n02");
    addIssue(
      state,
      n,
      {
        kind: "psu",
        severity: "critical",
        message: "PSU 2 failed; node powered off to protect accelerators",
        since: now - 3 * HOUR - 12 * MINUTE,
      },
      "PSU failure on yyz-r4-n02",
      "critical",
    );
    state.alerts[0].status = "acknowledged";
    state.alerts[0].ackBy = "m.okafor";
    n.sched = "cordoned";
    n.schedBy = "m.okafor";
    n.schedReason = "Waiting on PSU replacement (DC ticket #4471)";
    addEvent(
      n,
      now - 3 * HOUR,
      "info",
      "Cordoned by m.okafor: Waiting on PSU replacement (DC ticket #4471)",
    );
  }
  {
    const n = node("yyz-r1-n04");
    addIssue(
      state,
      n,
      {
        kind: "thermal",
        severity: "warning",
        card: 3,
        message:
          "Card 3 thermal throttling at 94°C (limit 90°C); clocks reduced 35%",
        since: now - 18 * MINUTE,
      },
      "Card 3 on yyz-r1-n04 is thermal throttling",
      "warning",
    );
  }
  {
    const n = node("yyz-r2-n06");
    addIssue(
      state,
      n,
      {
        kind: "ecc",
        severity: "warning",
        card: 6,
        message:
          "Uncorrectable ECC error on card 6 (GDDR bank 5); card removed from scheduling",
        since: now - 2 * HOUR - 5 * MINUTE,
      },
      "Uncorrectable ECC error on yyz-r2-n06 card 6",
      "warning",
    );
    state.alerts[0].status = "acknowledged";
    state.alerts[0].ackBy = "j.kowalski";
  }
  {
    const n = node("yyz-r4-n05");
    addIssue(
      state,
      n,
      {
        kind: "link",
        severity: "warning",
        message:
          "eth2 negotiated 25G instead of 100G; collective bandwidth degraded",
        since: now - 55 * MINUTE,
      },
      "Degraded network link on yyz-r4-n05",
      "warning",
    );
  }
  {
    const n = node("yyz-r2-n03");
    n.sched = "cordoned";
    n.schedBy = "a.chen";
    n.schedReason = "Firmware 18.4.1 rollout canary";
    addEvent(
      n,
      now - 25 * MINUTE,
      "info",
      "Cordoned by a.chen: Firmware 18.4.1 rollout canary",
    );
  }
  addAlert(state, {
    severity: "info",
    title: "Firmware drift: 1 node on 18.3.0",
    detail: "yyz-r2-n06 is running firmware 18.3.0; fleet baseline is 18.4.1",
    nodeId: "yyz-r2-n06",
    createdAt: now - 6 * HOUR,
    status: "acknowledged",
    ackBy: "a.chen",
  });

  // Running work. Created oldest-first so packing is stable.
  const running: Array<[JobKind, Partial<Job>, number]> = [
    [
      "training",
      {
        name: "llama-3.1-70b-sft-r7",
        model: "Llama 3.1 70B",
        owner: "a.chen",
        team: "llm-pretrain",
        requestedNodes: 4,
        totalSteps: 30000,
        step: 21480,
        loss: 1.412,
        priority: "high",
      },
      17 * HOUR,
    ],
    [
      "training",
      {
        name: "qwen2.5-32b-dpo-v3",
        model: "Qwen2.5 32B",
        owner: "m.okafor",
        team: "llm-pretrain",
        requestedNodes: 2,
        totalSteps: 8000,
        step: 7700,
        loss: 0.611,
      },
      5 * HOUR,
    ],
    [
      "training",
      {
        name: "mixtral-8x7b-ablation-exp4",
        model: "Mixtral 8x7B",
        owner: "d.kim",
        team: "research",
        requestedNodes: 2,
        totalSteps: 12000,
        step: 3120,
        loss: 2.077,
      },
      2 * HOUR,
    ],
    [
      "training",
      {
        name: "r1-distill-qwen-14b-grpo-r2",
        model: "DeepSeek-R1-Distill-Qwen 14B",
        owner: "e.novak",
        team: "research",
        requestedNodes: 2,
        totalSteps: 20000,
        step: 9840,
        loss: 0.893,
      },
      7 * HOUR,
    ],
    [
      "training",
      {
        name: "whisper-large-v3-ft-v9",
        model: "Whisper large-v3",
        owner: "r.nakamura",
        team: "speech",
        requestedNodes: 1,
        totalSteps: 6000,
        step: 5410,
        loss: 0.304,
      },
      3 * HOUR,
    ],
    [
      "training",
      {
        name: "sdxl-lora-sweep-exp11",
        model: "SDXL 1.0",
        owner: "l.fernandez",
        team: "vision",
        requestedNodes: 1,
        totalSteps: 6000,
        step: 1210,
        loss: 0.121,
        priority: "low",
      },
      40 * MINUTE,
    ],
    [
      "training",
      {
        name: "llama-3.2-3b-pretrain-ctx-r5",
        model: "Llama 3.2 3B",
        owner: "m.okafor",
        team: "llm-pretrain",
        requestedNodes: 2,
        totalSteps: 20000,
        step: 15022,
        loss: 1.988,
      },
      9 * HOUR,
    ],
    [
      "training",
      {
        name: "falcon3-10b-distill-v2",
        model: "Falcon3 10B",
        owner: "d.kim",
        team: "research",
        requestedNodes: 1,
        totalSteps: 8000,
        step: 2604,
        loss: 1.217,
      },
      90 * MINUTE,
    ],
    [
      "training",
      {
        name: "vit-h-14-finetune-r3",
        model: "ViT-H/14",
        owner: "l.fernandez",
        team: "vision",
        requestedNodes: 1,
        totalSteps: 12000,
        step: 11420,
        loss: 0.402,
      },
      6 * HOUR,
    ],
    [
      "training",
      {
        name: "llama-3.1-8b-sft-v12",
        model: "Llama 3.1 8B",
        owner: "a.chen",
        team: "llm-pretrain",
        requestedNodes: 2,
        totalSteps: 12000,
        step: 6650,
        loss: 1.106,
      },
      4 * HOUR,
    ],
    [
      "training",
      {
        name: "qwen2.5-7b-pretrain-r1",
        model: "Qwen2.5 7B",
        owner: "m.okafor",
        team: "llm-pretrain",
        requestedNodes: 4,
        totalSteps: 30000,
        step: 4410,
        loss: 2.513,
      },
      3 * HOUR,
    ],
    [
      "inference",
      {
        name: "llama-3.3-70b-instruct-serve",
        model: "Llama 3.3 70B Instruct",
        owner: "s.patel",
        team: "inference-platform",
        cardsPerNode: 8,
      },
      4 * 24 * HOUR,
    ],
    [
      "inference",
      {
        name: "llama-3.3-70b-instruct-serve",
        model: "Llama 3.3 70B Instruct",
        owner: "s.patel",
        team: "inference-platform",
        cardsPerNode: 8,
      },
      4 * 24 * HOUR,
    ],
    [
      "inference",
      {
        name: "qwen2.5-coder-32b-serve",
        model: "Qwen2.5-Coder 32B",
        owner: "j.kowalski",
        team: "inference-platform",
        cardsPerNode: 4,
      },
      2 * 24 * HOUR,
    ],
    [
      "inference",
      {
        name: "qwen2.5-coder-32b-serve",
        model: "Qwen2.5-Coder 32B",
        owner: "j.kowalski",
        team: "inference-platform",
        cardsPerNode: 4,
      },
      2 * 24 * HOUR,
    ],
    [
      "inference",
      {
        name: "whisper-v3-transcribe-serve",
        model: "Whisper large-v3",
        owner: "r.nakamura",
        team: "speech",
        cardsPerNode: 2,
      },
      6 * 24 * HOUR,
    ],
    [
      "inference",
      {
        name: "bge-m3-embeddings-serve",
        model: "BGE-M3",
        owner: "s.patel",
        team: "inference-platform",
        cardsPerNode: 2,
      },
      11 * 24 * HOUR,
    ],
    [
      "inference",
      {
        name: "sdxl-turbo-imagegen-serve",
        model: "SDXL Turbo",
        owner: "l.fernandez",
        team: "vision",
        cardsPerNode: 2,
      },
      30 * HOUR,
    ],
    [
      "inference",
      {
        name: "r1-distill-llama-8b-serve",
        model: "DeepSeek-R1-Distill-Llama 8B",
        owner: "j.kowalski",
        team: "inference-platform",
        cardsPerNode: 4,
      },
      3 * 24 * HOUR,
    ],
  ];
  for (const [kind, overrides, age] of running) {
    const job = makeJob(kind, now - age - 4 * MINUTE, overrides);
    state.jobs.push(job);
    tryStartJob(state, job, now - age);
  }
  // Waiting work.
  const queued = makeJob("training", now - 14 * MINUTE, {
    name: "llama-3.1-70b-sft-r8",
    model: "Llama 3.1 70B",
    owner: "a.chen",
    team: "llm-pretrain",
    requestedNodes: 4,
    totalSteps: 30000,
    statusReason: "Waiting for 4 free nodes",
  });
  state.jobs.push(queued);
  state.jobs.push(
    makeJob("training", now - 6 * MINUTE, {
      name: "mixtral-8x7b-ablation-exp5",
      model: "Mixtral 8x7B",
      owner: "d.kim",
      team: "research",
      requestedNodes: 2,
      totalSteps: 12000,
      priority: "low",
      statusReason: "Waiting for 2 free nodes",
    }),
  );

  // Finished work, for history.
  const finished: Array<
    [
      Partial<Job>,
      "succeeded" | "failed" | "cancelled",
      number,
      number,
      string?,
    ]
  > = [
    [
      {
        name: "qwen2.5-32b-dpo-v2",
        model: "Qwen2.5 32B",
        owner: "m.okafor",
        team: "llm-pretrain",
        requestedNodes: 2,
        totalSteps: 8000,
        step: 8000,
        loss: 0.644,
      },
      "succeeded",
      14 * HOUR,
      6 * HOUR,
    ],
    [
      {
        name: "mixtral-8x7b-ablation-exp3",
        model: "Mixtral 8x7B",
        owner: "d.kim",
        team: "research",
        requestedNodes: 2,
        totalSteps: 12000,
        step: 4410,
        loss: 2.31,
      },
      "failed",
      9 * HOUR,
      4 * HOUR,
      "CCL all-reduce timeout on yyz-r4-n05 (eth2 degraded)",
    ],
    [
      {
        name: "sdxl-lora-sweep-exp10",
        model: "SDXL 1.0",
        owner: "l.fernandez",
        team: "vision",
        requestedNodes: 1,
        totalSteps: 6000,
        step: 2200,
        loss: 0.13,
        priority: "low",
      },
      "cancelled",
      3 * HOUR,
      1 * HOUR,
      "Cancelled by l.fernandez",
    ],
    [
      {
        name: "whisper-large-v3-ft-v8",
        model: "Whisper large-v3",
        owner: "r.nakamura",
        team: "speech",
        requestedNodes: 1,
        totalSteps: 6000,
        step: 6000,
        loss: 0.318,
      },
      "succeeded",
      8 * HOUR,
      4 * HOUR,
    ],
    [
      {
        name: "falcon3-10b-distill-v1",
        model: "Falcon3 10B",
        owner: "d.kim",
        team: "research",
        requestedNodes: 1,
        totalSteps: 8000,
        step: 970,
        loss: 2.9,
      },
      "failed",
      5 * HOUR,
      30 * MINUTE,
      "OOM on card 2: activation memory exceeded 32 GB",
    ],
  ];
  for (const [overrides, status, startedAgo, ranFor, reason] of finished) {
    const startedAt = now - startedAgo;
    const nodes = Array.from(
      { length: overrides.requestedNodes ?? 1 },
      () => pick(state.nodes).id,
    );
    state.jobs.push(
      makeJob("training", startedAt - 3 * MINUTE, {
        ...overrides,
        status,
        nodes,
        startedAt,
        finishedAt: startedAt + ranFor,
        statusReason: reason,
      }),
    );
  }
  addAlert(state, {
    severity: "info",
    title: "Job mixtral-8x7b-ablation-exp3 failed",
    detail: "CCL all-reduce timeout on yyz-r4-n05 (eth2 degraded)",
    nodeId: "yyz-r4-n05",
    createdAt: now - 5 * HOUR,
    status: "resolved",
    resolvedAt: now - 4 * HOUR,
  });

  state.alerts.sort((a, b) => b.createdAt - a.createdAt);

  // Warm up metrics so charts have history on first paint. The extra ticks let
  // cards settle from their idle starting values before the visible window.
  const warmup = HISTORY_LEN + 12;
  for (let i = 0; i < warmup; i++)
    tick(state, now - (warmup - 1 - i) * TICK_MS - TICK_MS, { events: false });
  return state;
}

// Simulation step

export function tick(
  state: FleetState,
  now: number,
  opts: { events?: boolean } = {},
) {
  const allowEvents = opts.events ?? true;
  state.now = now;
  state.tick += 1;

  // Reboots finishing.
  for (const node of state.nodes) {
    if (node.rebootingUntil !== null && now >= node.rebootingUntil) {
      node.rebootingUntil = null;
      node.bootedAt = now;
      const cleared = node.issues.filter(
        (i) => i.kind !== "psu" && i.kind !== "ecc",
      );
      for (const issue of cleared)
        clearIssue(
          state,
          node,
          issue,
          now,
          `Cleared after reboot: ${issue.message}`,
        );
      if (node.issues.some((i) => i.kind === "psu")) {
        addEvent(
          node,
          now,
          "critical",
          "Reboot failed: PSU fault persists, node did not power on",
        );
      } else {
        addEvent(
          node,
          now,
          "ok",
          `Boot completed (kernel ${node.kernel}, tt-kmd ${node.kmd}); health check passed`,
        );
      }
    }
  }

  // Transient issues clear on their own, and throttling cards that went idle cool down.
  for (const node of state.nodes) {
    for (const issue of node.issues) {
      if (issue.clearsAt !== undefined && now >= issue.clearsAt) {
        clearIssue(
          state,
          node,
          issue,
          now,
          `Recovered: card ${issue.card} back under thermal limit`,
        );
      } else if (issue.kind === "thermal" && issue.card !== undefined) {
        const card = node.cards[issue.card];
        if (!card.jobId && card.temp < 75) {
          clearIssue(
            state,
            node,
            issue,
            now,
            `Recovered: card ${issue.card} cooled to ${Math.round(card.temp)}°C while idle`,
          );
        }
      }
    }
  }

  // Nodes that went down take their jobs with them.
  for (const job of state.jobs) {
    if (job.status !== "running") continue;
    const down = job.nodes
      .map((id) => state.nodes.find((n) => n.id === id)!)
      .find((n) => !isOnline(n));
    if (!down) continue;
    if (job.kind === "inference" || job.restarts < 3) {
      requeueJob(
        state,
        job,
        now,
        `${down.id} went offline; resuming from checkpoint`,
      );
    } else {
      finishJob(state, job, "failed", now, `${down.id} went offline`);
      addAlert(state, {
        severity: "warning",
        title: `Job ${job.name} failed`,
        detail: `${down.id} went offline while the job was running`,
        jobId: job.id,
        nodeId: down.id,
        createdAt: now,
      });
    }
  }

  // Draining: evict one job per tick, then mark drained.
  for (const node of state.nodes) {
    if (node.sched !== "draining") continue;
    const ids = nodeJobIds(node);
    if (ids.length === 0) {
      node.sched = "drained";
      addEvent(node, now, "ok", "Drain complete: no jobs running");
      continue;
    }
    const job = state.jobs.find((j) => j.id === ids[0]);
    if (job) requeueJob(state, job, now, `${node.id} is draining`);
  }

  // Random life.
  if (allowEvents) randomEvents(state, now);

  // Job progress.
  for (const job of state.jobs) {
    if (job.status !== "running") continue;
    if (job.kind === "training") {
      const throttled = job.nodes.some((id) =>
        state.nodes
          .find((n) => n.id === id)
          ?.issues.some((i) => i.kind === "thermal" || i.kind === "link"),
      );
      job.step = Math.min(
        job.totalSteps,
        job.step + randInt(throttled ? 1 : 2, throttled ? 2 : 4),
      );
      job.loss = Math.max(
        0.05,
        job.loss * (1 - between(0.00002, 0.0002)) + noise(0.004),
      );
      if (job.step >= job.totalSteps) {
        finishJob(state, job, "succeeded", now);
      }
    } else {
      const wave = Math.sin(
        (now / 60_000) * Math.PI * 0.6 + job.id.charCodeAt(3),
      );
      job.requestsPerSec = clamp(
        job.requestsPerSec + noise(1.2) + wave * 0.4,
        2,
        60,
      );
      job.tokensPerSec = clamp(
        job.requestsPerSec * between(70, 95) * (job.cardsPerNode / 2),
        200,
        40000,
      );
      job.p50LatencyMs = clamp(job.p50LatencyMs + noise(8), 60, 420);
    }
  }

  // Scheduling.
  const order: Record<Priority, number> = { high: 0, normal: 1, low: 2 };
  const queue = state.jobs
    .filter((j) => j.status === "queued")
    .toSorted(
      (a, b) =>
        order[a.priority] - order[b.priority] || a.submittedAt - b.submittedAt,
    );
  for (const job of queue) {
    if (!tryStartJob(state, job, now)) {
      job.statusReason =
        job.cardsPerNode === CARDS_PER_NODE
          ? `Waiting for ${job.requestedNodes} free node${job.requestedNodes > 1 ? "s" : ""}`
          : `Waiting for ${job.cardsPerNode} free cards on one node`;
    }
  }

  // Card telemetry.
  for (const node of state.nodes) updateNodeMetrics(state, node, now);

  // Cluster history.
  const online = state.nodes.filter(isOnline);
  const util = online.length
    ? online.reduce((a, n) => a + nodeUtil(n), 0) / online.length
    : 0;
  pushHistory(state.utilHistory, util);
  pushHistory(
    state.powerHistory,
    state.nodes.reduce((a, n) => a + nodePower(n), 0) / 1000,
  );

  // Keep the job list bounded.
  const finishedJobs = state.jobs
    .filter((j) => j.finishedAt !== null)
    .toSorted((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0));
  if (finishedJobs.length > 25) {
    const drop = new Set(finishedJobs.slice(25).map((j) => j.id));
    state.jobs = state.jobs.filter((j) => !drop.has(j.id));
  }
}

function updateNodeMetrics(state: FleetState, node: FleetNode, now: number) {
  const online = isOnline(node);
  const faulted = faultedCards(node);
  for (const card of node.cards) {
    let targetUtil = 0;
    let mem = 0.4;
    if (!online) {
      card.util = 0;
      card.power = 0;
      card.temp += (24 - card.temp) * 0.15;
      card.memUsed = 0;
      pushHistory(card.tempHistory, card.temp);
      pushHistory(card.utilHistory, 0);
      continue;
    }
    if (faulted.has(card.index)) {
      card.util = 0;
      card.power = 18 + noise(1);
      card.temp += (34 - card.temp) * 0.2;
      card.memUsed = 0;
      pushHistory(card.tempHistory, card.temp);
      pushHistory(card.utilHistory, 0);
      continue;
    }
    const job = card.jobId
      ? state.jobs.find((j) => j.id === card.jobId)
      : undefined;
    if (job?.kind === "training") {
      targetUtil = 93 + noise(4);
      mem = 27.5 + (job.name.length % 4) + noise(0.2);
    } else if (job?.kind === "inference") {
      targetUtil = clamp(job.requestsPerSec * 2.4 + 18 + noise(6), 15, 96);
      mem = Math.min(CARD_MEM_GB - 1, 12 + job.cardsPerNode * 2.2 + noise(0.1));
    } else {
      targetUtil = Math.max(0, 1 + noise(1));
    }
    const thermal = node.issues.find(
      (i) => i.kind === "thermal" && i.card === card.index,
    );
    if (thermal) targetUtil *= 0.62;
    card.util = clamp(
      card.util + (targetUtil - card.util) * 0.5 + noise(1.5),
      0,
      100,
    );
    card.memUsed = clamp(mem, 0, CARD_MEM_GB);
    const airflow = (card.index % 4) * 1.3 + (node.slot % 3);
    let targetTemp = 36 + card.util * 0.4 + airflow;
    if (thermal && card.jobId) targetTemp = 94 + noise(1.5);
    card.temp = clamp(
      card.temp + (targetTemp - card.temp) * 0.3 + noise(0.6),
      20,
      105,
    );
    card.power = clamp(28 + card.util * 2.55 + noise(6), 15, 300);
    pushHistory(card.tempHistory, card.temp);
    pushHistory(card.utilHistory, card.util);
  }
  pushHistory(node.utilHistory, nodeUtil(node));
  pushHistory(node.powerHistory, nodePower(node));
  pushHistory(node.tempHistory, nodeMaxTemp(node) ?? 0);
  void now;
}

function randomEvents(state: FleetState, now: number) {
  const online = state.nodes.filter((n) => nodeHealth(n) === "healthy");
  // A card running hot.
  if (chance(0.03) && online.length) {
    const node = pick(online);
    const busy = node.cards.filter((c) => c.jobId);
    if (busy.length) {
      const card = pick(busy);
      const temp = randInt(91, 96);
      addIssue(
        state,
        node,
        {
          kind: "thermal",
          severity: "warning",
          card: card.index,
          message: `Card ${card.index} thermal throttling at ${temp}°C (limit 90°C); clocks reduced ${randInt(20, 40)}%`,
          since: now,
          clearsAt: now + between(35, 90) * 1000,
        },
        `Card ${card.index} on ${node.id} is thermal throttling`,
        "warning",
      );
    }
  }
  if (chance(0.02) && online.length) {
    const node = pick(online);
    addEvent(
      node,
      now,
      "info",
      `ECC corrected error on card ${randInt(0, 7)} (GDDR bank ${randInt(0, 7)})`,
    );
  }
  if (chance(0.012) && online.length) {
    const node = pick(online);
    addEvent(
      node,
      now,
      "info",
      `eth${randInt(0, 3)} link flapped, recovered in ${randInt(1, 4)}s`,
    );
  }
  // Occasional job failure.
  const runningTraining = state.jobs.filter(
    (j) => j.status === "running" && j.kind === "training",
  );
  if (chance(0.002) && runningTraining.length) {
    const job = pick(runningTraining);
    const nodeId = pick(job.nodes);
    const reason = pick([
      `CCL all-reduce timeout on ${nodeId}`,
      `OOM on ${nodeId} card ${randInt(0, 7)}: activation memory exceeded 32 GB`,
      `Loss diverged (NaN) at step ${job.step}`,
    ]);
    finishJob(state, job, "failed", now, reason);
    addAlert(state, {
      severity: "warning",
      title: `Job ${job.name} failed`,
      detail: reason,
      jobId: job.id,
      nodeId,
      createdAt: now,
    });
  }
  // Keep the queue fed.
  const queued = state.jobs.filter((j) => j.status === "queued").length;
  if (queued < 3 && chance(0.06)) {
    state.jobs.push(makeJob(chance(0.75) ? "training" : "inference", now));
  }
}

// Operator actions. Each returns a short description for toasts.

const findNode = (state: FleetState, id: string) => {
  const node = state.nodes.find((n) => n.id === id);
  if (!node) throw new Error(`Unknown node ${id}`);
  return node;
};

export function cordon(
  state: FleetState,
  nodeId: string,
  reason = "Manual cordon",
) {
  const node = findNode(state, nodeId);
  if (node.sched !== "schedulable") return;
  node.sched = "cordoned";
  node.schedBy = CURRENT_USER;
  node.schedReason = reason;
  addEvent(node, state.now, "info", `Cordoned by ${CURRENT_USER}: ${reason}`);
}

export function uncordon(state: FleetState, nodeId: string) {
  const node = findNode(state, nodeId);
  if (node.sched === "schedulable") return;
  node.sched = "schedulable";
  node.schedBy = undefined;
  node.schedReason = undefined;
  addEvent(
    node,
    state.now,
    "info",
    `Uncordoned by ${CURRENT_USER}; node accepts new jobs`,
  );
}

export function drain(
  state: FleetState,
  nodeId: string,
  reason = "Manual drain",
) {
  const node = findNode(state, nodeId);
  if (node.sched === "draining" || node.sched === "drained") return;
  node.sched = "draining";
  node.schedBy = CURRENT_USER;
  node.schedReason = reason;
  addEvent(
    node,
    state.now,
    "info",
    `Drain started by ${CURRENT_USER}: ${reason}`,
  );
}

export function reboot(state: FleetState, nodeId: string) {
  const node = findNode(state, nodeId);
  if (node.rebootingUntil !== null) return;
  addEvent(
    node,
    state.now,
    "warning",
    `Reboot requested by ${CURRENT_USER} via BMC (${node.bmcIp})`,
  );
  // Anything still running on the node stops with it, and the tick loop
  // requeues or fails its jobs.
  node.rebootingUntil = state.now + 16_000;
}

export function cancelJob(state: FleetState, jobId: string) {
  const job = state.jobs.find((j) => j.id === jobId);
  if (!job || (job.status !== "running" && job.status !== "queued")) return;
  finishJob(state, job, "cancelled", state.now, `Cancelled by ${CURRENT_USER}`);
}

export function requeue(state: FleetState, jobId: string) {
  const job = state.jobs.find((j) => j.id === jobId);
  if (!job || job.status === "running" || job.status === "queued") return;
  job.status = "queued";
  job.nodes = [];
  job.startedAt = null;
  job.finishedAt = null;
  job.restarts += 1;
  job.submittedAt = state.now;
  job.statusReason = `Resubmitted by ${CURRENT_USER}`;
  if (job.kind === "training") job.step = Math.floor(job.step / 500) * 500;
}

export function acknowledgeAlert(state: FleetState, alertId: string) {
  const alert = state.alerts.find((a) => a.id === alertId);
  if (!alert || alert.status !== "active") return;
  alert.status = "acknowledged";
  alert.ackBy = CURRENT_USER;
}

export function resolveAlert(state: FleetState, alertId: string) {
  const alert = state.alerts.find((a) => a.id === alertId);
  if (!alert || alert.status === "resolved") return;
  alert.status = "resolved";
  alert.resolvedAt = state.now;
}

/** Undo for resolve: back to acknowledged if it was, otherwise active. */
export function reopenAlert(state: FleetState, alertId: string) {
  const alert = state.alerts.find((a) => a.id === alertId);
  if (!alert || alert.status !== "resolved") return;
  alert.status = alert.ackBy ? "acknowledged" : "active";
  alert.resolvedAt = undefined;
}
