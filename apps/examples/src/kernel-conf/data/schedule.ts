export type TrackId = "compilers" | "kernels" | "hardware" | "systems";
export type RoomId = "hall-a" | "room-b";
export type Format =
  | "keynote"
  | "talk"
  | "workshop"
  | "lightning"
  | "panel"
  | "break"
  | "social";
export type Level = "Introductory" | "Intermediate" | "Deep dive";

export interface Track {
  id: TrackId;
  name: string;
  blurb: string;
}

export const TRACKS: readonly Track[] = [
  {
    id: "compilers",
    name: "Compilers",
    blurb: "IRs, lowering, fusion, scheduling and the passes in between.",
  },
  {
    id: "kernels",
    name: "Kernels",
    blurb:
      "Hand-written and generated kernels: matmul, attention, quantized math.",
  },
  {
    id: "hardware",
    name: "Hardware",
    blurb:
      "Accelerator architecture, memory systems, networks on chip and bring-up.",
  },
  {
    id: "systems",
    name: "Systems",
    blurb:
      "Runtimes, profilers, collectives and the framework glue around them.",
  },
];

export const trackById = Object.fromEntries(
  TRACKS.map((track) => [track.id, track]),
) as Record<TrackId, Track>;

export interface Room {
  id: RoomId;
  name: string;
  seats: number;
  note: string;
}

export const ROOMS: readonly Room[] = [
  {
    id: "hall-a",
    name: "Hall A",
    seats: 600,
    note: "Main hall, ground floor. Keynotes and talks.",
  },
  {
    id: "room-b",
    name: "Room B",
    seats: 120,
    note: "Upstairs, past registration. Workshops and lightning talks.",
  },
];

export const roomById = Object.fromEntries(
  ROOMS.map((room) => [room.id, room]),
) as Record<RoomId, Room>;

export interface Day {
  id: 1 | 2;
  date: string; // ISO date in Toronto
  short: string;
  long: string;
}

export const DAYS: readonly Day[] = [
  {
    id: 1,
    date: "2026-09-17",
    short: "Thu 17",
    long: "Thursday, September 17",
  },
  {
    id: 2,
    date: "2026-09-18",
    short: "Fri 18",
    long: "Friday, September 18",
  },
];

/** The time axis every trace shares, in minutes after midnight. */
export const AXIS = { from: 8 * 60, to: 18 * 60 + 30 };

export interface Session {
  id: string;
  day: 1 | 2;
  /** null when the session spans both rooms (breaks, meals) */
  room: RoomId | null;
  start: number;
  end: number;
  format: Format;
  title: string;
  /** a label of one to three words for the trace */
  short: string;
  track?: TrackId;
  level?: Level;
  speakers: string[];
  abstract?: string;
  seats?: number;
}

const t = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

type Row = [
  id: string,
  day: 1 | 2,
  room: RoomId | null,
  start: string,
  end: string,
  format: Format,
  title: string,
  short: string,
  track?: TrackId,
  level?: Level,
  speakers?: string[],
  abstract?: string,
  seats?: number,
];

const ROWS: Row[] = [
  // Day 1
  [
    "d1-breakfast",
    1,
    null,
    "08:00",
    "09:00",
    "break",
    "Registration and breakfast",
    "Breakfast",
  ],
  [
    "d1-keynote",
    1,
    "hall-a",
    "09:00",
    "09:40",
    "keynote",
    "The compiler is the product",
    "Keynote",
    "compilers",
    "Introductory",
    ["priya-raman"],
    "Accelerators ship with a compiler whether the vendor admits it or not. Priya walks through five years of watching hardware teams discover this late, what it cost them, and what a team that plans the compiler first looks like.",
  ],
  [
    "d1-mlir-tiling",
    1,
    "hall-a",
    "09:50",
    "10:20",
    "talk",
    "Tiling is a scheduling problem: three years of lowering through MLIR",
    "Tiling",
    "compilers",
    "Deep dive",
    ["tomas-havel"],
    "Tile sizes picked by heuristics left 30% of peak on the table for our convolution-heavy models. This talk shows how treating tiling as a scheduling problem, with a cost model fed by real traces, changed which passes we run and in what order.",
  ],
  [
    "d1-ws-first-kernel",
    1,
    "room-b",
    "09:50",
    "11:20",
    "workshop",
    "Write your first tile kernel in 90 minutes",
    "First tile kernel",
    "kernels",
    "Introductory",
    ["amara-okafor", "lin-zhou"],
    "Start from an empty file and finish with a working, tested elementwise kernel and a tiled matmul. You'll read the hardware's memory hierarchy off a diagram, then write code that respects it. Bring a laptop; the environment runs in a browser.",
    40,
  ],
  [
    "d1-matmul-tuesdays",
    1,
    "hall-a",
    "10:20",
    "10:50",
    "talk",
    "Why our matmul was 40% slower on Tuesdays",
    "Matmul",
    "kernels",
    "Intermediate",
    ["diego-ferreira"],
    "A performance regression that only showed up in the weekly benchmark run turned out to be a DRAM refresh interaction, a thermal policy and a test-ordering bug, all at once. A detective story with traces.",
  ],
  ["d1-coffee-1", 1, null, "10:50", "11:10", "break", "Coffee", "Coffee"],
  [
    "d1-sparse-attention",
    1,
    "hall-a",
    "11:10",
    "11:40",
    "talk",
    "Sparse attention without the sparse tears",
    "Sparse",
    "kernels",
    "Deep dive",
    ["hana-sato"],
    "Block-sparse attention is easy to describe and painful to make fast. Hana covers the layouts, the masking tricks and the load-balancing scheme that got a block-sparse kernel within 8% of dense throughput at 25% density.",
  ],
  [
    "d1-lightning-compilers",
    1,
    "room-b",
    "11:30",
    "12:10",
    "lightning",
    "Lightning talks: compilers",
    "Lightning",
    "compilers",
    "Intermediate",
    ["yusuf-demir", "ingrid-solberg", "kwame-asante", "mei-tanaka"],
    "Four ten-minute talks: a pattern-rewrite DSL in 200 lines, dead-code elimination for dynamic shapes, a bisection tool for miscompiles, and what we learned porting a backend to a new IR.",
  ],
  [
    "d1-noc",
    1,
    "hall-a",
    "11:40",
    "12:10",
    "talk",
    "Designing a network on chip for 120 cores",
    "NoC",
    "hardware",
    "Deep dive",
    ["rafael-mendes"],
    "Two rings, a torus or a mesh? The trade-offs behind the interconnect on a 120-core accelerator, measured against the traffic real models generate, including the pathological all-to-all case.",
  ],
  ["d1-lunch", 1, null, "12:10", "13:20", "break", "Lunch", "Lunch"],
  [
    "d1-fusion",
    1,
    "hall-a",
    "13:20",
    "13:50",
    "talk",
    "Fusion heuristics that survive contact with real models",
    "Fusion",
    "compilers",
    "Intermediate",
    ["sofia-lindqvist"],
    "Greedy fusion looks great on ResNet and falls apart on mixture-of-experts. Sofia compares four fusion strategies across 40 open models and proposes a simple cost model that holds up.",
  ],
  [
    "d1-ws-profiling",
    1,
    "room-b",
    "13:20",
    "14:50",
    "workshop",
    "Profiling a transformer block, op by op",
    "Profiling workshop",
    "systems",
    "Intermediate",
    ["noor-haddad"],
    "Capture a trace of one transformer block, find the three ops that matter, and fix one of them. You'll leave with a checklist you can run on your own model on Monday.",
    40,
  ],
  [
    "d1-sram",
    1,
    "hall-a",
    "13:50",
    "14:20",
    "talk",
    "SRAM is the new HBM",
    "SRAM",
    "hardware",
    "Intermediate",
    ["elena-petrova"],
    "When most of a model fits in on-chip SRAM across a few dozen chips, the bottleneck moves. What changes for compilers, kernels and system design when DRAM bandwidth stops being the first constraint.",
  ],
  [
    "d1-collectives",
    1,
    "hall-a",
    "14:20",
    "14:50",
    "talk",
    "Deterministic collectives across 32 chips",
    "Collectives",
    "systems",
    "Deep dive",
    ["marcus-bell"],
    "Bit-for-bit reproducible all-reduce without giving up bandwidth: the ordering guarantees, the fixed-point accumulation trick, and the bug that took three weeks to find.",
  ],
  ["d1-coffee-2", 1, null, "14:50", "15:10", "break", "Coffee", "Coffee"],
  [
    "d1-autotuning",
    1,
    "hall-a",
    "15:10",
    "15:40",
    "talk",
    "Autotuning on a budget",
    "Tuning",
    "kernels",
    "Intermediate",
    ["aditi-kulkarni"],
    "Exhaustive search over kernel configurations doesn't fit in CI. A Bayesian search seeded from similar shapes finds 95% of the best configuration in 4% of the trials.",
  ],
  [
    "d1-ws-first-pr",
    1,
    "room-b",
    "15:10",
    "16:40",
    "workshop",
    "Contributing to an open compiler: from issue to merged PR",
    "Your first PR",
    "compilers",
    "Introductory",
    ["jonas-weber", "tomas-havel"],
    "Maintainers pair with you on a real good-first-issue: build the project, reproduce the bug, write the test and open the pull request. Several past attendees are now regular contributors.",
    40,
  ],
  [
    "d1-riscv",
    1,
    "hall-a",
    "15:40",
    "16:10",
    "talk",
    "Small RISC-V cores as data movers",
    "RISC-V",
    "hardware",
    "Intermediate",
    ["chen-wei"],
    "Why an accelerator might put five tiny RISC-V cores next to every compute engine, and how the software splits work between moving data and doing math.",
  ],
  [
    "d1-panel",
    1,
    "hall-a",
    "16:10",
    "16:50",
    "panel",
    "Panel: what should be open in an AI stack?",
    "Panel",
    "systems",
    "Introductory",
    ["priya-raman", "jonas-weber", "elena-petrova", "kwame-asante"],
    "Compilers, kernels, firmware, ISA specs, weights. Four people who ship different layers argue about which ones need to be open for the rest to matter.",
  ],
  [
    "d1-reception",
    1,
    null,
    "17:00",
    "18:30",
    "social",
    "Reception in the Turntable",
    "Reception",
  ],

  // Day 2
  [
    "d2-breakfast",
    2,
    null,
    "08:30",
    "09:15",
    "break",
    "Breakfast",
    "Breakfast",
  ],
  [
    "d2-keynote",
    2,
    "hall-a",
    "09:15",
    "09:55",
    "keynote",
    "Hardware people and compiler people should eat lunch together",
    "Keynote",
    "hardware",
    "Introductory",
    ["elena-petrova"],
    "The most expensive bugs in an accelerator project live between two teams' org charts. Stories, and a few concrete habits, from twenty years of co-designing chips and the software that runs on them.",
  ],
  [
    "d2-test-suite",
    2,
    "hall-a",
    "10:05",
    "10:35",
    "talk",
    "A tour of a kernel library's test suite",
    "Tests",
    "kernels",
    "Introductory",
    ["lin-zhou"],
    "How do you test 3,000 kernels across six data types and four chip generations without a week-long CI run? Golden files, property tests, tolerances that mean something, and sharding.",
  ],
  [
    "d2-ws-bringup",
    2,
    "room-b",
    "10:05",
    "11:35",
    "workshop",
    "Bring-up on a new board: firmware to first matmul",
    "Board bring-up",
    "hardware",
    "Deep dive",
    ["rafael-mendes", "ingrid-solberg"],
    "Hands-on with a development board: flash firmware, read telemetry, run the first diagnostics and then the first matmul. Boards are provided and stay in the room.",
    24,
  ],
  [
    "d2-quant",
    2,
    "hall-a",
    "10:35",
    "11:05",
    "talk",
    "Quantization formats you'll ship in 2027",
    "Quant",
    "kernels",
    "Intermediate",
    ["hana-sato", "aditi-kulkarni"],
    "Block floating point, microscaling and 4-bit formats: what each costs in kernel complexity and what it buys in accuracy, measured on open models.",
  ],
  ["d2-coffee-1", 2, null, "11:05", "11:25", "break", "Coffee", "Coffee"],
  [
    "d2-graph-capture",
    2,
    "hall-a",
    "11:25",
    "11:55",
    "talk",
    "Graph capture is lying to you",
    "Graphs",
    "compilers",
    "Intermediate",
    ["mei-tanaka"],
    "Captured graphs silently drop data-dependent control flow, aliasing and side effects. A catalogue of the ways it goes wrong and the guards that catch each one.",
  ],
  [
    "d2-lightning-kernels",
    2,
    "room-b",
    "11:45",
    "12:25",
    "lightning",
    "Lightning talks: kernels",
    "Lightning",
    "kernels",
    "Intermediate",
    ["diego-ferreira", "noor-haddad", "yusuf-demir", "amara-okafor"],
    "Four ten-minute talks: a softmax that never overflows, a layout visualizer, writing kernels on a train with no internet, and the one-line change that doubled a reduction.",
  ],
  [
    "d2-memory-planning",
    2,
    "hall-a",
    "11:55",
    "12:25",
    "talk",
    "Memory planning for long-context inference",
    "Memory",
    "systems",
    "Deep dive",
    ["marcus-bell"],
    "At a million tokens the KV cache is the program. Static memory planning, paging and the eviction policies that keep latency flat as contexts grow.",
  ],
  ["d2-lunch", 2, null, "12:25", "13:35", "break", "Lunch", "Lunch"],
  [
    "d2-polyhedral",
    2,
    "hall-a",
    "13:35",
    "14:05",
    "talk",
    "Polyhedral compilation, revisited",
    "Polyhedral",
    "compilers",
    "Deep dive",
    ["tomas-havel"],
    "The polyhedral model fell out of fashion for good reasons. Some of those reasons no longer hold on dataflow accelerators. Here's which ideas are worth taking back.",
  ],
  [
    "d2-ws-custom-op",
    2,
    "room-b",
    "13:35",
    "15:05",
    "workshop",
    "Writing a custom op end to end in PyTorch",
    "Custom op",
    "systems",
    "Intermediate",
    ["noor-haddad", "jonas-weber"],
    "Register an op, write its kernel, give it a backward pass and make it work under graph capture. You'll leave with a template repository you can copy.",
    40,
  ],
  [
    "d2-thermal",
    2,
    "hall-a",
    "14:05",
    "14:35",
    "talk",
    "Thermal limits are a software problem",
    "Thermal",
    "hardware",
    "Intermediate",
    ["chen-wei"],
    "When a chip throttles, the schedule you compiled is no longer the schedule that runs. Power-aware scheduling, and why the compiler should know the cooling budget.",
  ],
  [
    "d2-reproducing",
    2,
    "hall-a",
    "14:35",
    "15:05",
    "talk",
    "Open weights, open kernels: reproducing a large model's inference",
    "Repro",
    "kernels",
    "Intermediate",
    ["kwame-asante"],
    "Matching published output token for token on different hardware took four months. What diverged, how to measure it and when bitwise agreement is worth chasing.",
  ],
  ["d2-coffee-2", 2, null, "15:05", "15:25", "break", "Coffee", "Coffee"],
  [
    "d2-fuzzing",
    2,
    "hall-a",
    "15:25",
    "15:55",
    "talk",
    "Fuzzing compilers with tensors that make sense",
    "Fuzzing",
    "compilers",
    "Intermediate",
    ["ingrid-solberg"],
    "Random programs find parser bugs. Shape-aware, type-aware generators find miscompiles. A fuzzer that found 41 bugs in two open compilers, and how to point it at yours.",
  ],
  [
    "d2-office-hours",
    2,
    "room-b",
    "15:25",
    "16:25",
    "workshop",
    "Maintainers' office hours",
    "Office hours",
    "systems",
    "Introductory",
    ["jonas-weber", "lin-zhou", "mei-tanaka"],
    "Bring a bug, a design question or a half-finished patch. Maintainers of four open compiler and kernel projects sit at numbered tables.",
    60,
  ],
  [
    "d2-closing-keynote",
    2,
    "hall-a",
    "15:55",
    "16:35",
    "keynote",
    "Ten years of accelerator compilers, and the next ten",
    "Keynote",
    "compilers",
    "Introductory",
    ["sofia-lindqvist"],
    "What the last decade of ML compilers got right, what we keep reinventing, and three bets for the next one.",
  ],
  [
    "d2-closing",
    2,
    "hall-a",
    "16:35",
    "16:50",
    "break",
    "Closing remarks",
    "Closing",
  ],
];

export const SESSIONS: readonly Session[] = ROWS.map(
  ([
    id,
    day,
    room,
    start,
    end,
    format,
    title,
    short,
    track,
    level,
    speakers,
    abstract,
    seats,
  ]) => ({
    id,
    day,
    room,
    start: t(start),
    end: t(end),
    format,
    title,
    short,
    track,
    level,
    speakers: speakers ?? [],
    abstract,
    seats,
  }),
);

export const sessionById = Object.fromEntries(
  SESSIONS.map((session) => [session.id, session]),
) as Record<string, Session>;

/** sessions people attend (not breaks or meals) */
export const isTalk = (session: Session) =>
  session.format !== "break" && session.format !== "social";

export const FORMAT_LABEL: Record<Format, string> = {
  keynote: "Keynote",
  talk: "Talk",
  workshop: "Workshop",
  lightning: "Lightning talks",
  panel: "Panel",
  break: "Break",
  social: "Reception",
};

export const formatTime = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

export const overlaps = (a: Session, b: Session) =>
  a.day === b.day && a.start < b.end && b.start < a.end;
