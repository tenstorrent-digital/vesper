/**
 * A made-up but internally consistent trace: two transformer layers of a
 * Llama-style model running tensor-parallel across four chips. Chip 2 gets a
 * slightly larger shard, and the other chips wait for it in every all_reduce.
 */

export type OpCategory =
  | "matmul"
  | "attention"
  | "norm"
  | "elementwise"
  | "collective";

export type Bound = "compute" | "memory" | "sync";

export interface Kernel {
  name: string;
  /** fraction of the op's time spent in this kernel */
  share: number;
  bound: Bound;
  /** percent of peak for whatever the kernel is bound by */
  utilisation: number;
}

export interface OpSpec {
  name: string;
  category: OpCategory;
  /** base duration in ms on a balanced chip */
  ms: number;
  kernels: Kernel[];
  insight?: InsightId;
}

export interface TraceOp {
  id: string;
  name: string;
  category: OpCategory;
  chip: number;
  layer: number;
  start: number;
  duration: number;
  /** for collectives: how much of the duration is spent waiting on other chips */
  waiting: number;
  spec: OpSpec;
}

export type InsightId = "softmax" | "fuse" | "imbalance" | "down-proj";

export const CATEGORY_META: Record<
  OpCategory,
  { label: string; color: string }
> = {
  matmul: { label: "Matmul", color: "var(--vesper-color-teal-500)" },
  attention: { label: "Attention", color: "var(--vesper-color-purple-500)" },
  norm: { label: "Norm", color: "var(--vesper-color-mint-500)" },
  elementwise: { label: "Elementwise", color: "var(--vesper-color-amber-500)" },
  collective: { label: "Collective", color: "var(--vesper-color-sky-500)" },
};

const LAYER: OpSpec[] = [
  {
    name: "rms_norm",
    category: "norm",
    ms: 0.9,
    kernels: [
      { name: "reduce_sq_mean", share: 0.55, bound: "memory", utilisation: 72 },
      { name: "scale_mul", share: 0.45, bound: "memory", utilisation: 68 },
    ],
  },
  {
    name: "qkv_proj",
    category: "matmul",
    ms: 5.2,
    kernels: [
      {
        name: "matmul_bf16_tile32",
        share: 0.94,
        bound: "compute",
        utilisation: 78,
      },
      { name: "bias_add", share: 0.06, bound: "memory", utilisation: 61 },
    ],
  },
  {
    name: "rotary_emb",
    category: "elementwise",
    ms: 0.8,
    kernels: [{ name: "rope_fwd", share: 1, bound: "memory", utilisation: 64 }],
  },
  {
    name: "attention",
    category: "attention",
    ms: 8.6,
    insight: "softmax",
    kernels: [
      { name: "qk_matmul", share: 0.28, bound: "compute", utilisation: 71 },
      { name: "softmax_bf16", share: 0.47, bound: "memory", utilisation: 41 },
      { name: "av_matmul", share: 0.25, bound: "compute", utilisation: 69 },
    ],
  },
  {
    name: "o_proj",
    category: "matmul",
    ms: 2.6,
    kernels: [
      {
        name: "matmul_bf16_tile32",
        share: 1,
        bound: "compute",
        utilisation: 82,
      },
    ],
  },
  {
    name: "all_reduce",
    category: "collective",
    ms: 1.6,
    insight: "imbalance",
    kernels: [
      { name: "ccl_ring_reduce", share: 1, bound: "sync", utilisation: 58 },
    ],
  },
  {
    name: "rms_norm",
    category: "norm",
    ms: 0.9,
    kernels: [
      { name: "reduce_sq_mean", share: 0.55, bound: "memory", utilisation: 72 },
      { name: "scale_mul", share: 0.45, bound: "memory", utilisation: 68 },
    ],
  },
  {
    name: "gate_up_proj",
    category: "matmul",
    ms: 7.4,
    kernels: [
      {
        name: "matmul_bf16_tile32",
        share: 1,
        bound: "compute",
        utilisation: 84,
      },
    ],
  },
  {
    name: "silu",
    category: "elementwise",
    ms: 1.5,
    insight: "fuse",
    kernels: [
      { name: "silu_bf16", share: 1, bound: "memory", utilisation: 88 },
    ],
  },
  {
    name: "mul",
    category: "elementwise",
    ms: 1.4,
    insight: "fuse",
    kernels: [
      { name: "eltwise_mul_bf16", share: 1, bound: "memory", utilisation: 87 },
    ],
  },
  {
    name: "down_proj",
    category: "matmul",
    ms: 3.9,
    insight: "down-proj",
    kernels: [
      {
        name: "matmul_bf16_tile64",
        share: 1,
        bound: "compute",
        utilisation: 91,
      },
    ],
  },
  {
    name: "all_reduce",
    category: "collective",
    ms: 1.5,
    insight: "imbalance",
    kernels: [
      { name: "ccl_ring_reduce", share: 1, bound: "sync", utilisation: 58 },
    ],
  },
];

export const CHIPS = 4;
export const LAYERS_SHOWN = 2;
export const FIRST_LAYER = 14;
export const MODEL_LAYERS = 32;
const SLOW_CHIP = 2;
const SLOW_FACTOR = 1.06;
const DISPATCH_GAP = 0.12;

/** deterministic jitter in [-amount, amount] */
function jitter(seed: number, amount: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return (x - Math.floor(x) - 0.5) * 2 * amount;
}

function buildTrace() {
  const ops: TraceOp[] = [];
  const clock = Array.from({ length: CHIPS }, () => 0);
  let seq = 0;

  for (let l = 0; l < LAYERS_SHOWN; l++) {
    const layer = FIRST_LAYER + l;
    LAYER.forEach((spec, index) => {
      if (spec.category === "collective") {
        // every chip leaves the collective together, once the last one arrives
        const lastArrival = Math.max(...clock);
        const end = lastArrival + spec.ms;
        for (let chip = 0; chip < CHIPS; chip++) {
          const start = clock[chip];
          ops.push({
            id: `${layer}-${index}-${chip}`,
            name: spec.name,
            category: spec.category,
            chip,
            layer,
            start,
            duration: end - start,
            waiting: lastArrival - start,
            spec,
          });
          clock[chip] = end + DISPATCH_GAP;
        }
        return;
      }

      for (let chip = 0; chip < CHIPS; chip++) {
        const scale =
          (chip === SLOW_CHIP ? SLOW_FACTOR : 1) *
          (1 + jitter(++seq + chip * 31, 0.035));
        const duration = spec.ms * scale;
        ops.push({
          id: `${layer}-${index}-${chip}`,
          name: spec.name,
          category: spec.category,
          chip,
          layer,
          start: clock[chip],
          duration,
          waiting: 0,
          spec,
        });
        clock[chip] += duration + DISPATCH_GAP;
      }
    });
  }

  return { ops, window: Math.max(...clock) };
}

export const TRACE = buildTrace();

export const LAYER_MS = TRACE.window / LAYERS_SHOWN;
export const STEP_MS = LAYER_MS * MODEL_LAYERS;

export interface OpSummary {
  name: string;
  category: OpCategory;
  calls: number;
  total: number;
  waiting: number;
  share: number;
  spec: OpSpec;
}

/** aggregate time per op name across every chip in the window */
export function summariseOps(): OpSummary[] {
  const byName = new Map<string, OpSummary>();
  let all = 0;
  for (const op of TRACE.ops) {
    all += op.duration;
    const entry = byName.get(op.name) ?? {
      name: op.name,
      category: op.category,
      calls: 0,
      total: 0,
      waiting: 0,
      share: 0,
      spec: op.spec,
    };
    entry.calls += 1;
    entry.total += op.duration;
    entry.waiting += op.waiting;
    byName.set(op.name, entry);
  }
  return [...byName.values()]
    .map((entry) => ({ ...entry, share: (entry.total / all) * 100 }))
    .toSorted((a, b) => b.total - a.total);
}

export interface Insight {
  id: InsightId;
  severity: "high" | "medium" | "ok";
  title: string;
  ops: string[];
  /** estimated ms saved per training step */
  savesMs: number;
  summary: string;
  detail: string;
  fix?: { lang: string; code: string };
  /** op to select when jumping to the timeline */
  focus: { name: string; chip: number };
}

export const INSIGHTS: Insight[] = [
  {
    id: "softmax",
    severity: "high",
    title: "Attention softmax is memory-bound",
    ops: ["attention"],
    savesMs: 98,
    summary:
      "softmax_bf16 writes the full score matrix to DRAM and reads it back. It reaches 41% of DRAM bandwidth and does almost no math.",
    detail:
      "Almost half of attention time is spent moving the score matrix in and out of DRAM. A fused attention kernel keeps scores on-chip, so the softmax never touches DRAM.",
    fix: {
      lang: "diff",
      code: `- scores = (q @ k.transpose(-2, -1)) * self.scale
- probs = scores.softmax(dim=-1)
- out = probs @ v
+ out = F.scaled_dot_product_attention(q, k, v, is_causal=True)`,
    },
    focus: { name: "attention", chip: 0 },
  },
  {
    id: "imbalance",
    severity: "high",
    title: "Chip 2 holds up every all_reduce",
    ops: ["all_reduce"],
    savesMs: 54,
    summary:
      "Chips 0, 1 and 3 wait about 1\u00A0ms per all_reduce for chip 2, which gets 6% more tokens from the sequence sharder.",
    detail:
      "Collectives finish when the slowest chip arrives. Chip 2’s shard is larger, so the other 3 chips sit idle in every all_reduce. Balanced sharding pads the sequence so every chip gets the same number of tokens.",
    fix: {
      lang: "diff",
      code: `  model = shard_model(
      model,
      mesh=mesh,
-     sequence_split="contiguous",
+     sequence_split="balanced",
  )`,
    },
    focus: { name: "all_reduce", chip: 0 },
  },
  {
    id: "fuse",
    severity: "medium",
    title: "Fuse silu and mul",
    ops: ["silu", "mul"],
    savesMs: 44,
    summary:
      "Two elementwise kernels each read and write the whole MLP activation. Fused, the tensor makes one trip through DRAM instead of two.",
    detail:
      "silu and mul are both memory-bound at almost 90% of bandwidth, so they can’t get faster on their own. Fusing them removes a full read and write of the activation tensor.",
    fix: {
      lang: "diff",
      code: `- h = F.silu(self.gate(x)) * self.up(x)
+ h = kiln.ops.swiglu(self.gate(x), self.up(x))`,
    },
    focus: { name: "silu", chip: 1 },
  },
  {
    id: "down-proj",
    severity: "ok",
    title: "down_proj is already compute-bound",
    ops: ["down_proj"],
    savesMs: 0,
    summary:
      "matmul_bf16_tile64 runs at 91% of peak compute. There’s nothing worth changing here.",
    detail:
      "Kiln also tells you what not to touch. This matmul is close to the chip’s limit, so time spent tuning it is better spent on the items above.",
    focus: { name: "down_proj", chip: 0 },
  },
];

export const INSIGHT_BY_ID = Object.fromEntries(
  INSIGHTS.map((insight) => [insight.id, insight]),
) as Record<InsightId, Insight>;

export function findOp(name: string, chip: number) {
  return (
    TRACE.ops.find((op) => op.name === name && op.chip === chip) ?? TRACE.ops[0]
  );
}

const NBSP = "\u00A0";

const msFormats = [
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }),
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }),
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
];

/** milliseconds with precision that shrinks as values grow, e.g. "8.63 ms" */
export const formatMs = (ms: number) =>
  `${msFormats[ms >= 100 ? 0 : ms >= 10 ? 1 : 2].format(ms)}${NBSP}ms`;

/** seconds, e.g. "1.27 s" */
export const formatS = (ms: number) =>
  `${msFormats[2].format(ms / 1000)}${NBSP}s`;

const percent = new Intl.NumberFormat("en-US", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** a value from 0 to 100 as a percentage, e.g. "21.8%" */
export const formatPct = (value: number) => percent.format(value / 100);
