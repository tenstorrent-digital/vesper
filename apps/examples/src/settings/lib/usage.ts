import { DAY, PLANS, seeded, type PlanId, type State } from "./data";

export const CYCLE_DAYS = 30;
/** blended list price, dollars per million tokens */
const LIST_PRICE_PER_M = 0.62;
const TOKENS_PER_REQUEST = 1_150;

export type Usage = {
  cycleStart: number;
  cycleEnd: number;
  /** fractional days elapsed in the cycle */
  elapsed: number;
  /** cumulative spend at the end of each elapsed day, the last one partial */
  cumulative: number[];
  /** last cycle's cumulative spend per day, 30 values, ending at its invoice amount */
  lastCycle: number[];
  /** what last cycle had spent by this point */
  lastAtThisPoint: number;
  spent: number;
  /** plan fee, charged at the start of the cycle */
  fee: number;
  /** usage spend per day at the current pace */
  rate: number;
  projected: number;
  limit: number;
  /** day offset (fractional) when the projection reaches the limit, or null */
  crossesLimitAt: number | null;
  tokens: number;
  requests: number;
  projectedTokens: number;
  projectedRequests: number;
};

/** daily usage spend (before the plan fee), deterministic per cycle */
function dailySpend(cycleStart: number, days: number, base = 88) {
  const rand = seeded(Math.floor(cycleStart / DAY));
  return Array.from({ length: days }, (_, i) => {
    const weekday = new Date(cycleStart + i * DAY).getDay();
    const weekend = weekday === 0 || weekday === 6 ? 0.55 : 1;
    const trend = 0.86 + (i / CYCLE_DAYS) * 0.32;
    return base * weekend * trend * (0.82 + rand() * 0.36);
  });
}

function accumulate(values: number[], start: number) {
  let sum = start;
  return values.map((v) => (sum += v));
}

/** day offset at which a cumulative series (one value per day end) reaches an amount */
export function dayReaching(series: number[], amount: number, start = 0) {
  let prev = start;
  for (let i = 0; i < series.length; i++) {
    if (series[i] >= amount)
      return i + (amount - prev) / (series[i] - prev || 1);
    prev = series[i];
  }
  return null;
}

export function computeUsage(
  state: State,
  now = Date.now(),
  limit = state.spendLimit,
): Usage {
  const plan = PLANS.find((p) => p.id === state.plan)!;
  const cycleStart = state.cycleStart;
  const cycleEnd = cycleStart + CYCLE_DAYS * DAY;
  const elapsed = Math.min(
    CYCLE_DAYS,
    Math.max(0.05, (now - cycleStart) / DAY),
  );
  const whole = Math.ceil(elapsed);
  const daily = dailySpend(cycleStart, whole).map((v) => v * plan.discount);
  // today only counts the hours so far
  daily[whole - 1] *= elapsed - (whole - 1);
  const cumulative = accumulate(daily, plan.fee);
  const spent = cumulative[cumulative.length - 1];
  const usageSpent = spent - plan.fee;
  const rate = usageSpent / elapsed;
  const projected = plan.fee + rate * CYCLE_DAYS;

  let crossesLimitAt: number | null = null;
  if (spent >= limit) crossesLimitAt = dayReaching(cumulative, limit, plan.fee);
  else if (projected > limit && rate > 0)
    crossesLimitAt = (limit - plan.fee) / rate;

  // last cycle, scaled so it ends at the last invoice
  const lastStart = cycleStart - CYCLE_DAYS * DAY;
  const lastRaw = accumulate(dailySpend(lastStart, CYCLE_DAYS, 80), 0);
  const lastTotal = state.invoices[0]?.amount ?? lastRaw[lastRaw.length - 1];
  const scale = (lastTotal - plan.fee) / lastRaw[lastRaw.length - 1];
  const lastCycle = lastRaw.map((v) => plan.fee + v * scale);
  const i = Math.floor(elapsed);
  const before = i === 0 ? plan.fee : lastCycle[i - 1];
  const after = lastCycle[Math.min(i, CYCLE_DAYS - 1)];
  const lastAtThisPoint = before + (after - before) * (elapsed - i);

  const listSpent = usageSpent / plan.discount;
  const tokens = (listSpent / LIST_PRICE_PER_M) * 1_000_000;
  const requests = tokens / TOKENS_PER_REQUEST;
  const toEnd = CYCLE_DAYS / elapsed;
  return {
    cycleStart,
    cycleEnd,
    elapsed,
    cumulative,
    lastCycle,
    lastAtThisPoint,
    spent,
    fee: plan.fee,
    rate,
    projected,
    limit,
    crossesLimitAt,
    tokens,
    requests,
    projectedTokens: tokens * toEnd,
    projectedRequests: requests * toEnd,
  };
}

/** when spend reaches an amount: in the past (from the data) or projected at the current pace */
export function whenReaches(usage: Usage, amount: number) {
  if (usage.spent >= amount) {
    const d = dayReaching(usage.cumulative, amount, usage.fee);
    return d === null ? null : { past: true, d };
  }
  if (usage.rate <= 0) return null;
  const d = (amount - usage.fee) / usage.rate;
  return d > CYCLE_DAYS ? null : { past: false, d };
}

/** what this cycle would cost on another plan, at the current rate */
export function projectedOn(planId: PlanId, state: State, usage: Usage) {
  const current = PLANS.find((p) => p.id === state.plan)!;
  const next = PLANS.find((p) => p.id === planId)!;
  const usageList = (usage.projected - current.fee) / current.discount;
  return next.fee + usageList * next.discount;
}

/** usage spend this cycle per live key, split by each key's recent activity */
export function spendByKey(state: State, usage: Usage) {
  const live = state.keys.filter(
    (k) => k.revokedAt === null && k.env === "live",
  );
  const weights = live.map((k) => k.activity.reduce((a, b) => a + b, 0));
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  const usageSpent = usage.spent - usage.fee;
  return new Map(live.map((k, i) => [k.id, (usageSpent * weights[i]) / total]));
}
