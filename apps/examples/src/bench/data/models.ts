/*
 * Mock evaluation data for Bench. Everything is measured "in house" on
 * Tenstorrent hardware; prices are derived from hardware hourly rates and
 * measured throughput so cost, speed and size stay consistent.
 */

export type SuiteId =
  | "mmlu"
  | "gsm8k"
  | "math"
  | "humaneval"
  | "mtbench"
  | "longctx";
export type TaskId = "knowledge" | "math" | "code" | "chat" | "long";
export type TaskFilter = "all" | TaskId;

export interface Suite {
  id: SuiteId;
  name: string;
  task: TaskId;
  detail: string;
  /** number of items, for binomial confidence intervals */
  n?: number;
  /** MT-Bench is a 0-10 judge score */
  scale?: 10;
}

export const SUITES: readonly Suite[] = [
  {
    id: "mmlu",
    name: "MMLU",
    task: "knowledge",
    detail: "5-shot · 14,042 items",
    n: 14042,
  },
  {
    id: "gsm8k",
    name: "GSM8K",
    task: "math",
    detail: "8-shot · 1,319 problems",
    n: 1319,
  },
  {
    id: "math",
    name: "MATH",
    task: "math",
    detail: "4-shot · 5,000 problems",
    n: 5000,
  },
  {
    id: "humaneval",
    name: "HumanEval",
    task: "code",
    detail: "pass@1 · 164 problems",
    n: 164,
  },
  {
    id: "mtbench",
    name: "MT-Bench",
    task: "chat",
    detail: "80 prompts · judge × 10",
    scale: 10,
  },
  {
    id: "longctx",
    name: "Needle 32k",
    task: "long",
    detail: "500 probes at 32k",
    n: 500,
  },
];

export const TASKS: readonly { id: TaskFilter; name: string; short: string }[] =
  [
    { id: "all", name: "All tasks", short: "All" },
    { id: "knowledge", name: "Knowledge", short: "Knowledge" },
    { id: "math", name: "Math", short: "Math" },
    { id: "code", name: "Code", short: "Code" },
    { id: "chat", name: "Chat", short: "Chat" },
    { id: "long", name: "Long context", short: "Long" },
  ];

export type Scores = Record<SuiteId, number | null>;

export type HardwareId = "n300" | "loudbox" | "galaxy";

export interface Hardware {
  id: HardwareId;
  name: string;
  detail: string;
  /** $ per hour for the whole system */
  rate: number;
  /** concurrent users the benchmark serves */
  batch: number;
}

export const HARDWARE: Record<HardwareId, Hardware> = {
  n300: {
    id: "n300",
    name: "n300",
    detail: "1 card · 2 Wormhole chips",
    rate: 0.95,
    batch: 32,
  },
  loudbox: {
    id: "loudbox",
    name: "LoudBox",
    detail: "4 n300 cards · 8 Wormhole chips",
    rate: 3.6,
    batch: 64,
  },
  galaxy: {
    id: "galaxy",
    name: "Galaxy",
    detail: "32 Wormhole chips",
    rate: 11.5,
    batch: 128,
  },
};

export type Vendor =
  | "meta"
  | "qwen"
  | "deepseek"
  | "google"
  | "mistral"
  | "microsoft"
  | "tii";

export const VENDORS: Record<Vendor, string> = {
  meta: "Meta",
  qwen: "Alibaba Qwen",
  deepseek: "DeepSeek",
  google: "Google",
  mistral: "Mistral AI",
  microsoft: "Microsoft",
  tii: "TII",
};

export type LicenseId =
  | "apache"
  | "mit"
  | "llama"
  | "gemma"
  | "qwen"
  | "deepseek"
  | "falcon";

export const LICENSES: Record<
  LicenseId,
  { name: string; full: string; permissive: boolean }
> = {
  apache: { name: "Apache 2.0", full: "Apache License 2.0", permissive: true },
  mit: { name: "MIT", full: "MIT License", permissive: true },
  llama: { name: "Llama", full: "Llama Community License", permissive: false },
  gemma: { name: "Gemma", full: "Gemma Terms of Use", permissive: false },
  qwen: { name: "Qwen", full: "Qwen License Agreement", permissive: false },
  deepseek: {
    name: "DeepSeek",
    full: "DeepSeek Model License",
    permissive: false,
  },
  falcon: { name: "Falcon", full: "TII Falcon License 2.0", permissive: false },
};

export interface Version {
  version: string;
  /** ISO date the measurement finished */
  date: string;
  note: string;
  scores: Scores;
  /** decode tokens per second per user, at the hardware's batch size */
  tps: number;
  /** time to first token on a 2,048-token prompt, ms */
  ttft: number;
}

export interface LiveRun {
  version: string;
  note: string;
  startedMinutesAgo: number;
  /** projected decode speed for the new build */
  tps: number;
  ttft: number;
  done: Partial<Scores>;
  /** `value` is the share correct so far, in percent */
  running: {
    suite: SuiteId;
    completed: number;
    total: number;
    perSecond: number;
    value: number;
  };
  queued: SuiteId[];
}

export interface Model {
  id: string;
  name: string;
  family: string;
  vendor: Vendor;
  license: LicenseId;
  /** billions of parameters */
  params: number;
  /** active parameters for mixture-of-experts models */
  activeParams?: number;
  /** context window in thousands of tokens */
  context: number;
  hardware: HardwareId;
  released: string;
  versions: Version[];
  live?: LiveRun;
}

const s = (
  mmlu: number,
  gsm8k: number,
  math: number,
  humaneval: number,
  mtbench: number,
  longctx: number | null,
): Scores => ({ mmlu, gsm8k, math, humaneval, mtbench, longctx });

export const MODELS: Model[] = [
  {
    id: "llama-3.2-3b",
    name: "Llama 3.2 3B",
    family: "Llama 3.2",
    vendor: "meta",
    license: "llama",
    params: 3.2,
    context: 128,
    hardware: "n300",
    released: "2024-09-25",
    versions: [
      {
        version: "v1.0",
        date: "2025-01-08",
        note: "BF16 weights on one n300.",
        scores: s(63.4, 77.7, 48.0, 58.5, 7.1, 63.2),
        tps: 88,
        ttft: 38,
      },
    ],
  },
  {
    id: "llama-3.1-8b",
    name: "Llama 3.1 8B",
    family: "Llama 3.1",
    vendor: "meta",
    license: "llama",
    params: 8.0,
    context: 128,
    hardware: "n300",
    released: "2024-07-23",
    versions: [
      {
        version: "v1.0",
        date: "2024-11-12",
        note: "BF16 weights on one n300.",
        scores: s(69.2, 84.1, 51.4, 71.9, 7.9, 76.4),
        tps: 44,
        ttft: 70,
      },
      {
        version: "v1.1",
        date: "2025-03-04",
        note: "Paged KV cache and prefix caching.",
        scores: s(69.4, 84.5, 51.9, 72.6, 7.9, 77.0),
        tps: 52,
        ttft: 62,
      },
    ],
  },
  {
    id: "llama-3.1-70b",
    name: "Llama 3.1 70B",
    family: "Llama 3.1",
    vendor: "meta",
    license: "llama",
    params: 70.6,
    context: 128,
    hardware: "galaxy",
    released: "2024-07-23",
    versions: [
      {
        version: "v1.0",
        date: "2025-02-10",
        note: "BF16 weights, tensor parallel over 32 chips.",
        scores: s(83.7, 95.3, 68.0, 80.5, 8.7, 85.6),
        tps: 26,
        ttft: 260,
      },
      {
        version: "v1.1",
        date: "2025-04-22",
        note: "BFP8 MLP weights and a fused decode attention kernel.",
        scores: s(83.6, 95.1, 66.1, 80.5, 8.7, 85.4),
        tps: 34,
        ttft: 240,
      },
    ],
  },
  {
    id: "llama-3.3-70b",
    name: "Llama 3.3 70B",
    family: "Llama 3.3",
    vendor: "meta",
    license: "llama",
    params: 70.6,
    context: 128,
    hardware: "galaxy",
    released: "2024-12-06",
    versions: [
      {
        version: "v1.0",
        date: "2025-03-05",
        note: "BF16 weights, tensor parallel over 32 chips.",
        scores: s(86.1, 95.6, 77.9, 88.4, 8.9, 87.3),
        tps: 27,
        ttft: 255,
      },
      {
        version: "v1.1",
        date: "2025-04-22",
        note: "BFP8 MLP weights and a fused decode attention kernel.",
        scores: s(86.0, 95.4, 77.0, 88.4, 8.9, 87.1),
        tps: 36,
        ttft: 232,
      },
    ],
  },
  {
    id: "qwen-2.5-7b",
    name: "Qwen 2.5 7B",
    family: "Qwen 2.5",
    vendor: "qwen",
    license: "apache",
    params: 7.6,
    context: 128,
    hardware: "n300",
    released: "2024-09-19",
    versions: [
      {
        version: "v1.0",
        date: "2024-11-20",
        note: "BF16 weights on one n300.",
        scores: s(74.3, 91.4, 75.8, 84.1, 8.3, 73.0),
        tps: 49,
        ttft: 71,
      },
      {
        version: "v1.1",
        date: "2025-04-02",
        note: "Paged KV cache and prefix caching.",
        scores: s(74.2, 91.6, 75.5, 84.8, 8.3, 71.8),
        tps: 55,
        ttft: 58,
      },
    ],
  },
  {
    id: "qwen-2.5-72b",
    name: "Qwen 2.5 72B",
    family: "Qwen 2.5",
    vendor: "qwen",
    license: "qwen",
    params: 72.7,
    context: 128,
    hardware: "galaxy",
    released: "2024-09-19",
    versions: [
      {
        version: "v1.0",
        date: "2025-02-26",
        note: "BF16 weights, tensor parallel over 32 chips.",
        scores: s(86.1, 95.8, 83.1, 86.6, 9.1, 82.6),
        tps: 31,
        ttft: 255,
      },
    ],
    live: {
      version: "v1.1",
      note: "BFP8 MLP weights and a fused decode attention kernel.",
      startedMinutesAgo: 47,
      tps: 39,
      ttft: 236,
      done: { mmlu: 86.0, gsm8k: 95.6, mtbench: 9.1 },
      running: {
        suite: "math",
        completed: 3212,
        total: 5000,
        perSecond: 0.8,
        value: 84.0,
      },
      queued: ["humaneval", "longctx"],
    },
  },
  {
    id: "qwen-2.5-coder-32b",
    name: "Qwen 2.5 Coder 32B",
    family: "Qwen 2.5 Coder",
    vendor: "qwen",
    license: "apache",
    params: 32.5,
    context: 128,
    hardware: "loudbox",
    released: "2024-11-12",
    versions: [
      {
        version: "v1.0",
        date: "2025-01-21",
        note: "BF16 weights over 8 chips.",
        scores: s(75.1, 91.1, 57.2, 92.7, 8.4, 74.0),
        tps: 36,
        ttft: 190,
      },
    ],
  },
  {
    id: "mistral-small-24b",
    name: "Mistral Small 24B",
    family: "Mistral Small 3",
    vendor: "mistral",
    license: "apache",
    params: 23.6,
    context: 32,
    hardware: "loudbox",
    released: "2025-01-30",
    versions: [
      {
        version: "v1.0",
        date: "2025-02-03",
        note: "BF16 weights over 8 chips.",
        scores: s(81.0, 92.1, 70.4, 84.1, 8.1, 73.2),
        tps: 46,
        ttft: 140,
      },
      {
        version: "v1.1",
        date: "2025-02-19",
        note: "Chat template fix: system prompts were dropped on multi-turn requests.",
        scores: s(81.0, 92.3, 70.6, 84.8, 8.4, 73.5),
        tps: 46,
        ttft: 140,
      },
    ],
  },
  {
    id: "mixtral-8x22b",
    name: "Mixtral 8x22B",
    family: "Mixtral",
    vendor: "mistral",
    license: "apache",
    params: 141,
    activeParams: 39,
    context: 64,
    hardware: "galaxy",
    released: "2024-04-17",
    versions: [
      {
        version: "v1.0",
        date: "2024-12-02",
        note: "BF16 weights, experts sharded over 32 chips.",
        scores: s(77.8, 88.4, 49.8, 75.0, 8.6, 76.2),
        tps: 38,
        ttft: 210,
      },
    ],
  },
  {
    id: "deepseek-v3",
    name: "DeepSeek V3",
    family: "DeepSeek V3",
    vendor: "deepseek",
    license: "deepseek",
    params: 671,
    activeParams: 37,
    context: 128,
    hardware: "galaxy",
    released: "2024-12-26",
    versions: [
      {
        version: "v1.0",
        date: "2025-03-28",
        note: "FP8 weights, expert parallel over 32 chips.",
        scores: s(88.4, 96.5, 87.3, 90.2, 9.2, 89.1),
        tps: 17,
        ttft: 410,
      },
      {
        version: "v1.1",
        date: "2025-05-20",
        note: "Multi-token prediction drafts for speculative decoding.",
        scores: s(88.5, 96.4, 87.1, 90.2, 9.2, 89.3),
        tps: 21,
        ttft: 380,
      },
    ],
  },
  {
    id: "deepseek-r1-distill-32b",
    name: "DeepSeek R1 Distill 32B",
    family: "DeepSeek R1 Distill",
    vendor: "deepseek",
    license: "mit",
    params: 32.8,
    context: 128,
    hardware: "loudbox",
    released: "2025-01-20",
    versions: [
      {
        version: "v1.0",
        date: "2025-02-14",
        note: "BF16 weights over 8 chips. Reasoning traces count toward output tokens.",
        scores: s(82.1, 94.6, 89.4, 85.2, 8.2, 66.5),
        tps: 35,
        ttft: 192,
      },
    ],
  },
  {
    id: "gemma-2-9b",
    name: "Gemma 2 9B",
    family: "Gemma 2",
    vendor: "google",
    license: "gemma",
    params: 9.2,
    context: 8,
    hardware: "n300",
    released: "2024-06-27",
    versions: [
      {
        version: "v1.0",
        date: "2024-10-30",
        note: "BF16 weights on one n300.",
        scores: s(71.3, 84.7, 44.3, 40.2, 8.1, null),
        tps: 44,
        ttft: 75,
      },
    ],
  },
  {
    id: "gemma-2-27b",
    name: "Gemma 2 27B",
    family: "Gemma 2",
    vendor: "google",
    license: "gemma",
    params: 27.2,
    context: 8,
    hardware: "loudbox",
    released: "2024-06-27",
    versions: [
      {
        version: "v1.0",
        date: "2025-01-14",
        note: "BF16 weights over 8 chips.",
        scores: s(75.3, 87.4, 50.0, 51.8, 8.6, null),
        tps: 37,
        ttft: 170,
      },
      {
        version: "v1.1",
        date: "2025-03-18",
        note: "Fused attention kernel. Logit soft-capping moved to the host.",
        scores: s(75.0, 86.9, 45.6, 49.4, 8.1, null),
        tps: 41,
        ttft: 162,
      },
      {
        version: "v1.2",
        date: "2025-05-06",
        note: "Soft-capping restored on device; keeps the fused kernel.",
        scores: s(75.2, 87.6, 50.2, 51.8, 8.6, null),
        tps: 40,
        ttft: 165,
      },
    ],
  },
  {
    id: "phi-4",
    name: "Phi-4 14B",
    family: "Phi-4",
    vendor: "microsoft",
    license: "mit",
    params: 14.7,
    context: 16,
    hardware: "loudbox",
    released: "2024-12-12",
    versions: [
      {
        version: "v1.0",
        date: "2025-01-29",
        note: "BF16 weights over 8 chips.",
        scores: s(84.8, 92.1, 80.4, 82.6, 8.5, null),
        tps: 62,
        ttft: 95,
      },
    ],
  },
  {
    id: "falcon-3-10b",
    name: "Falcon 3 10B",
    family: "Falcon 3",
    vendor: "tii",
    license: "falcon",
    params: 10.3,
    context: 32,
    hardware: "n300",
    released: "2024-12-17",
    versions: [
      {
        version: "v1.0",
        date: "2025-01-10",
        note: "BF16 weights on one n300.",
        scores: s(73.1, 83.1, 42.0, 73.8, 7.7, 61.0),
        tps: 41,
        ttft: 80,
      },
    ],
  },
];

export const MODEL_BY_ID: Record<string, Model> = Object.fromEntries(
  MODELS.map((model) => [model.id, model]),
);

/** the date the leaderboard was last refreshed */
export const UPDATED = "2025-06-12T09:40:00";
