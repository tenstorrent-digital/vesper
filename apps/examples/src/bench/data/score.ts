import {
  HARDWARE,
  MODELS,
  SUITES,
  type Model,
  type Scores,
  type Suite,
  type SuiteId,
  type TaskFilter,
  type TaskId,
  type Version,
} from "./models";

export const TASK_SUITES: Record<TaskId, SuiteId[]> = {
  knowledge: ["mmlu"],
  math: ["gsm8k", "math"],
  code: ["humaneval"],
  chat: ["mtbench"],
  long: ["longctx"],
};

export const TASK_IDS: TaskId[] = ["knowledge", "math", "code", "chat", "long"];

export const SUITE_BY_ID = Object.fromEntries(
  SUITES.map((suite) => [suite.id, suite]),
) as Record<SuiteId, Suite>;

/** scores on a 0-100 scale (MT-Bench x10) */
export function points(suite: SuiteId, value: number): number {
  return SUITE_BY_ID[suite].scale === 10 ? value * 10 : value;
}

/** half-width of the 95% confidence interval, in points */
export function ci(suite: SuiteId, value: number): number {
  const def = SUITE_BY_ID[suite];
  if (def.scale === 10) return 2.0;
  const p = value / 100;
  return 1.96 * Math.sqrt((p * (1 - p)) / (def.n ?? 1000)) * 100;
}

export function current(model: Model): Version {
  return model.versions[model.versions.length - 1];
}

export function taskScore(scores: Scores, task: TaskId): number | null {
  const values = TASK_SUITES[task].map((id) => scores[id]);
  if (values.some((v) => v === null)) return null;
  return (
    TASK_SUITES[task].reduce(
      (sum, id) => sum + points(id, scores[id] as number),
      0,
    ) / TASK_SUITES[task].length
  );
}

/** CI of a task score: suites averaged, so errors add in quadrature */
export function taskCi(scores: Scores, task: TaskId): number | null {
  const ids = TASK_SUITES[task];
  if (ids.some((id) => scores[id] === null)) return null;
  const sq = ids.reduce(
    (sum, id) => sum + ci(id, points(id, scores[id] as number)) ** 2,
    0,
  );
  return Math.sqrt(sq) / ids.length;
}

export function score(scores: Scores, task: TaskFilter): number | null {
  if (task !== "all") return taskScore(scores, task);
  const values = TASK_IDS.map((t) => taskScore(scores, t)).filter(
    (v): v is number => v !== null,
  );
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function scoreCi(scores: Scores, task: TaskFilter): number | null {
  if (task !== "all") return taskCi(scores, task);
  const values = TASK_IDS.map((t) => taskCi(scores, t)).filter(
    (v): v is number => v !== null,
  );
  return Math.sqrt(values.reduce((a, b) => a + b * b, 0)) / values.length;
}

/** tasks the model couldn't be measured on (context under 32k) */
export function missingTasks(model: Model): TaskId[] {
  const scores = current(model).scores;
  return TASK_IDS.filter((t) => taskScore(scores, t) === null);
}

export function throughput(
  model: Model,
  version: Version = current(model),
): number {
  return HARDWARE[model.hardware].batch * version.tps;
}

/** blended $ per 1M tokens, from the hardware's hourly rate and measured throughput */
export function price(model: Model, tps: number = current(model).tps): number {
  const hw = HARDWARE[model.hardware];
  return (hw.rate * 1e6) / (3600 * hw.batch * tps);
}

export interface Row {
  model: Model;
  version: Version;
  score: number | null;
  ci: number | null;
  rank: number | null;
  price: number;
  tps: number;
}

export function rows(task: TaskFilter): Row[] {
  const list = MODELS.map((model) => {
    const version = current(model);
    return {
      model,
      version,
      score: score(version.scores, task),
      ci: scoreCi(version.scores, task),
      rank: null as number | null,
      price: price(model),
      tps: version.tps,
    };
  });
  const ranked = list
    .filter((row) => row.score !== null)
    .toSorted((a, b) => (b.score as number) - (a.score as number));
  ranked.forEach((row, i) => (row.rank = i + 1));
  return list;
}

export function ranked(task: TaskFilter): Row[] {
  return rows(task)
    .filter((row) => row.rank !== null)
    .toSorted((a, b) => (a.rank as number) - (b.rank as number));
}

export type Axis = "price" | "speed";

/**
 * Pareto frontier: models that no other model beats on both quality and the
 * chosen axis (cheaper, or faster).
 */
export function frontier(task: TaskFilter, axis: Axis): Row[] {
  return frontierOf(ranked(task), axis);
}

/** the frontier of any set of ranked rows, e.g. after filtering */
export function frontierOf(list: Row[], axis: Axis): Row[] {
  return list
    .filter((row) => !dominator(row, list, axis))
    .toSorted((a, b) => (axis === "price" ? a.price - b.price : b.tps - a.tps));
}

/** the closest model that is better on quality and on the axis */
export function dominator(row: Row, list: Row[], axis: Axis): Row | null {
  const better = list.filter(
    (other) =>
      other !== row &&
      (other.score as number) >= (row.score as number) &&
      (axis === "price" ? other.price <= row.price : other.tps >= row.tps) &&
      ((other.score as number) > (row.score as number) ||
        (axis === "price" ? other.price < row.price : other.tps > row.tps)),
  );
  if (!better.length) return null;
  // the cheapest (or fastest) of the models that dominate it reads best
  return better.toSorted((a, b) =>
    axis === "price" ? a.price - b.price : b.tps - a.tps,
  )[0];
}

export interface Answer {
  leader: Row;
  second: Row | null;
  /** the lead is inside the combined 95% interval */
  tied: boolean;
  /** cheapest model that costs less than the leader and scores within `within` points */
  value: Row | null;
  /** when nothing qualifies: the best model that costs less than the leader */
  nextCheaper: Row | null;
}

export function answer(list: Row[], within = 5): Answer | null {
  if (!list.length) return null;
  const [leader, second] = list as [Row, Row | undefined];
  const lead = leader.score as number;
  const tied =
    !!second &&
    lead - (second.score as number) <=
      Math.sqrt((leader.ci ?? 0) ** 2 + (second.ci ?? 0) ** 2);
  const cheaper = list.filter(
    (row) => row !== leader && row.price < leader.price,
  );
  const value =
    cheaper
      .filter((row) => lead - (row.score as number) <= within)
      .toSorted((a, b) => a.price - b.price)[0] ?? null;
  const nextCheaper = value ? null : (cheaper[0] ?? null);
  return { leader, second: second ?? null, tied, value, nextCheaper };
}

export interface Change {
  suite: SuiteId;
  from: number;
  to: number;
  delta: number;
  /** half-width of the CI for the difference */
  noise: number;
  significant: boolean;
}

export function changes(from: Scores, to: Partial<Scores>): Change[] {
  return SUITES.flatMap((suite) => {
    const a = from[suite.id];
    const b = to[suite.id];
    if (a == null || b == null) return [];
    const pa = points(suite.id, a);
    const pb = points(suite.id, b);
    const noise = Math.sqrt(ci(suite.id, pa) ** 2 + ci(suite.id, pb) ** 2);
    // the delta is taken from the values shown, to one decimal
    const delta = Math.round(pb * 10) / 10 - Math.round(pa * 10) / 10;
    return [
      {
        suite: suite.id,
        from: pa,
        to: pb,
        delta,
        noise,
        significant: Math.abs(delta) > noise,
      },
    ];
  });
}

/** best value of a suite across models */
export function suiteLeader(suite: SuiteId): { model: Model; value: number } {
  let best: { model: Model; value: number } | null = null;
  for (const model of MODELS) {
    const value = current(model).scores[suite];
    if (value === null) continue;
    if (!best || value > best.value) best = { model, value };
  }
  return best!;
}

export function suiteRank(
  model: Model,
  suite: SuiteId,
): { rank: number; of: number } | null {
  const mine = current(model).scores[suite];
  if (mine === null) return null;
  const values = MODELS.map((m) => current(m).scores[suite]).filter(
    (v): v is number => v !== null,
  );
  return { rank: values.filter((v) => v > mine).length + 1, of: values.length };
}

/** the score gap between two rows is inside their combined 95% interval */
export function withinNoise(a: Row, b: Row): boolean {
  return (
    Math.abs((a.score as number) - (b.score as number)) <=
    Math.sqrt((a.ci ?? 0) ** 2 + (b.ci ?? 0) ** 2)
  );
}

/** CI half-width of a binomial suite after `n` items */
export function ciAt(value: number, n: number): number {
  const p = value / 100;
  return 1.96 * Math.sqrt((p * (1 - p)) / Math.max(1, n)) * 100;
}

/**
 * The app's one rank rule: 1 + the number of models clearly ahead (outside the
 * combined 95% interval). Models that share a rank are tied, written "=2".
 */
export function fairRanks(
  list: Row[],
): Map<string, { rank: number; tied: boolean }> {
  const scored = list.filter((r) => r.score !== null);
  const ranks = new Map<string, number>();
  for (const row of scored) {
    const ahead = scored.filter(
      (o) =>
        o !== row &&
        (o.score as number) > (row.score as number) &&
        !withinNoise(o, row),
    ).length;
    ranks.set(row.model.id, ahead + 1);
  }
  const counts = new Map<number, number>();
  ranks.forEach((r) => counts.set(r, (counts.get(r) ?? 0) + 1));
  return new Map(
    [...ranks].map(([id, rank]) => [
      id,
      { rank, tied: (counts.get(rank) ?? 0) > 1 },
    ]),
  );
}

export const rankLabel = (r: { rank: number; tied: boolean } | undefined) =>
  r ? `${r.tied ? "=" : ""}${r.rank}` : "\u2014";
