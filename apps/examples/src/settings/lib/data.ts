// Mock data for the settings app. Everything is generated relative to "now" so
// relative times ("2 min ago", "expires in 6 days") read correctly on any day.

export const DAY = 86_400_000;
export const HOUR = 3_600_000;
export const MINUTE = 60_000;

export type Scope =
  | "inference"
  | "models:read"
  | "fine-tune"
  | "usage:read"
  | "admin";
export type KeyEnv = "live" | "test";

export const SCOPES: { value: Scope; label: string; description: string }[] = [
  {
    value: "inference",
    label: "Inference",
    description: "Chat, completions and embeddings",
  },
  {
    value: "models:read",
    label: "Models: read",
    description: "List models and deployments",
  },
  {
    value: "fine-tune",
    label: "Fine-tuning",
    description: "Create and manage fine-tuning jobs",
  },
  {
    value: "usage:read",
    label: "Usage: read",
    description: "Read usage and billing data",
  },
  {
    value: "admin",
    label: "Admin",
    description: "Manage keys, members and billing",
  },
];

export type ApiKey = {
  id: string;
  name: string;
  env: KeyEnv;
  /** the visible start of the secret, e.g. tt_live_4fQa */
  prefix: string;
  scopes: Scope[];
  createdAt: number;
  createdBy: string;
  lastUsedAt: number | null;
  expiresAt: number | null;
  /** requests per day, oldest first, last 14 days */
  activity: number[];
  revokedAt: number | null;
};

export type Role = "owner" | "admin" | "developer" | "billing" | "viewer";

export const ROLES: { value: Role; label: string; description: string }[] = [
  {
    value: "owner",
    label: "Owner",
    description: "Everything, including deleting the organization",
  },
  {
    value: "admin",
    label: "Admin",
    description: "Manage keys, members, billing and alerts",
  },
  {
    value: "developer",
    label: "Developer",
    description: "Create keys and call the API",
  },
  {
    value: "billing",
    label: "Billing",
    description: "View usage, invoices and payment details",
  },
  {
    value: "viewer",
    label: "Viewer",
    description: "Read-only access to usage and keys",
  },
];

export type Member = {
  id: string;
  name: string;
  email: string;
  role: Role;
  joinedAt: number;
  lastActiveAt: number;
};

export type Invite = {
  id: string;
  email: string;
  role: Role;
  sentAt: number;
  expiresAt: number;
};

export type PlanId = "developer" | "team" | "scale";

export type Plan = {
  id: PlanId;
  name: string;
  fee: number;
  /** token quota per cycle */
  tokens: number;
  /** requests per cycle */
  requests: number;
  /** multiplier on list price */
  discount: number;
  summary: string;
};

export const PLANS: Plan[] = [
  {
    id: "developer",
    name: "Developer",
    fee: 0,
    tokens: 200_000_000,
    requests: 500_000,
    discount: 1,
    summary:
      "No monthly fee. List prices, up to 200M tokens and 500K requests a month.",
  },
  {
    id: "team",
    name: "Team",
    fee: 99,
    tokens: 4_000_000_000,
    requests: 6_000_000,
    discount: 0.9,
    summary:
      "$99 a month. 10% off usage, up to 4B tokens and 6M requests a month.",
  },
  {
    id: "scale",
    name: "Scale",
    fee: 499,
    tokens: 20_000_000_000,
    requests: 30_000_000,
    discount: 0.75,
    summary:
      "$499 a month. 25% off usage, up to 20B tokens and 30M requests a month.",
  },
];

export type ModelSpend = {
  id: string;
  name: string;
  /** share of usage spend */
  share: number;
  logo: "llama" | "deepseek" | "qwen" | "openai";
  /** categorical color: no teal (accent) or amber (warning) */
  hue: "purple" | "pink" | "sky" | "stone";
};

export const MODEL_SPEND: ModelSpend[] = [
  {
    id: "llama-3.3-70b",
    name: "Llama 3.3 70B Instruct",
    share: 0.46,
    logo: "llama",
    hue: "sky",
  },
  {
    id: "deepseek-r1",
    name: "DeepSeek R1",
    share: 0.29,
    logo: "deepseek",
    hue: "purple",
  },
  {
    id: "qwen-2.5-coder",
    name: "Qwen 2.5 Coder 32B",
    share: 0.17,
    logo: "qwen",
    hue: "pink",
  },
  {
    id: "gpt-oss-120b",
    name: "gpt-oss-120b",
    share: 0.08,
    logo: "openai",
    hue: "stone",
  },
];

export type Invoice = {
  id: string;
  number: string;
  periodStart: number;
  periodEnd: number;
  amount: number;
  status: "paid" | "refunded";
};

export type Card = {
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  name: string;
};

export type Threshold = {
  id: string;
  percent: number;
  email: boolean;
  webhook: boolean;
};

export type Webhook = {
  id: string;
  url: string;
  events: ("spend.threshold" | "requests.failed")[];
  createdAt: number;
  lastDelivery: { status: number; at: number } | null;
  /** consecutive failed deliveries */
  failures: number;
};

export type Profile = {
  name: string;
  email: string;
  avatar: string | null;
  passwordChangedAt: number;
  twoFactor: {
    enabled: boolean;
    method: "app" | null;
    recoveryCodesLeft: number;
  };
  createdAt: number;
};

export type State = {
  version: number;
  profile: Profile;
  keys: ApiKey[];
  members: Member[];
  invites: Invite[];
  plan: PlanId;
  spendLimit: number;
  card: Card;
  billingEmail: string;
  invoices: Invoice[];
  cycleStart: number;
  thresholds: Threshold[];
  failedRequests: {
    enabled: boolean;
    rate: string;
    window: string;
    email: boolean;
    webhook: boolean;
  };
  recipients: string[];
  webhooks: Webhook[];
};

export const STATE_VERSION = 3;

/** deterministic pseudo-random numbers, so the mock data is stable between reloads */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function activity(base: number, seed: number, quietFrom = 14) {
  const rand = seeded(seed);
  return Array.from({ length: 14 }, (_, i) => {
    if (i >= quietFrom) return 0;
    const weekday = (i + 3) % 7 < 5 ? 1 : 0.45;
    return Math.round(base * weekday * (0.75 + rand() * 0.5));
  });
}

function startOfDay(t: number) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function makeKeySecret(env: KeyEnv) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint32Array(32);
  crypto.getRandomValues(bytes);
  const body = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `tt_${env}_${body}`;
}

function cardExpiringNextMonth(now: number): Card {
  const exp = new Date(now);
  exp.setDate(1);
  exp.setMonth(exp.getMonth() + 1);
  return {
    brand: "Visa",
    last4: "4242",
    expMonth: exp.getMonth() + 1,
    expYear: exp.getFullYear(),
    name: "Maya Okafor",
  };
}

export function seed(now = Date.now()): State {
  // the billing cycle is anchored to the day the org upgraded, 18 days ago
  const cycleStart = startOfDay(now - 18 * DAY);
  const month = (offset: number) => {
    const start = new Date(cycleStart);
    start.setMonth(start.getMonth() - offset);
    const end = new Date(start);
    end.setMonth(end.getMonth() + 1);
    return { start: start.getTime(), end: end.getTime() - DAY };
  };
  const amounts = [1742.18, 1566.4, 1903.77, 1288.02, 964.5, 612.3];
  return {
    version: STATE_VERSION,
    profile: {
      name: "Maya Okafor",
      email: "maya@acmerobotics.ai",
      avatar: null,
      passwordChangedAt: now - 94 * DAY,
      twoFactor: { enabled: true, method: "app", recoveryCodesLeft: 8 },
      createdAt: now - 612 * DAY,
    },
    keys: [
      {
        id: "key_prod",
        name: "prod-inference",
        env: "live",
        prefix: "tt_live_4fQa",
        scopes: ["inference", "models:read"],
        createdAt: now - 214 * DAY,
        createdBy: "Maya Okafor",
        lastUsedAt: now - 2 * MINUTE,
        expiresAt: null,
        activity: activity(41_200, 7),
        revokedAt: null,
      },
      {
        id: "key_eval",
        name: "eval-harness",
        env: "live",
        prefix: "tt_live_Hn2x",
        scopes: ["inference", "usage:read"],
        createdAt: now - 84 * DAY,
        createdBy: "Priya Raman",
        lastUsedAt: now - 3 * HOUR - 12 * MINUTE,
        expiresAt: now + 6 * DAY + 4 * HOUR,
        activity: activity(5_800, 11),
        revokedAt: null,
      },
      {
        id: "key_ci",
        name: "ci-smoke-tests",
        env: "test",
        prefix: "tt_test_9pWc",
        scopes: ["inference"],
        createdAt: now - 121 * DAY,
        createdBy: "Daniel Hsu",
        lastUsedAt: now - 26 * HOUR,
        expiresAt: now + 244 * DAY,
        activity: activity(640, 23),
        revokedAt: null,
      },
      {
        id: "key_billing",
        name: "billing-export",
        env: "live",
        prefix: "tt_live_Rk7e",
        scopes: ["usage:read"],
        createdAt: now - 9 * DAY,
        createdBy: "Lena Fischer",
        lastUsedAt: null,
        expiresAt: now + 81 * DAY,
        activity: activity(0, 3),
        revokedAt: null,
      },
      {
        id: "key_notebook",
        name: "research-notebooks",
        env: "live",
        prefix: "tt_live_cT3m",
        scopes: ["inference", "fine-tune"],
        createdAt: now - 301 * DAY,
        createdBy: "Tomás Ibarra",
        lastUsedAt: now - 118 * DAY,
        expiresAt: null,
        activity: activity(0, 5),
        revokedAt: null,
      },
      {
        id: "key_old",
        name: "prod-inference-2025",
        env: "live",
        prefix: "tt_live_Za0b",
        scopes: ["inference", "models:read"],
        createdAt: now - 520 * DAY,
        createdBy: "Maya Okafor",
        lastUsedAt: now - 215 * DAY,
        expiresAt: null,
        activity: activity(0, 9),
        revokedAt: now - 210 * DAY,
      },
    ],
    members: [
      {
        id: "m_maya",
        name: "Maya Okafor",
        email: "maya@acmerobotics.ai",
        role: "owner",
        joinedAt: now - 612 * DAY,
        lastActiveAt: now,
      },
      {
        id: "m_daniel",
        name: "Daniel Hsu",
        email: "daniel.hsu@acmerobotics.ai",
        role: "admin",
        joinedAt: now - 540 * DAY,
        lastActiveAt: now - 40 * MINUTE,
      },
      {
        id: "m_priya",
        name: "Priya Raman",
        email: "priya@acmerobotics.ai",
        role: "developer",
        joinedAt: now - 300 * DAY,
        lastActiveAt: now - 3 * HOUR,
      },
      {
        id: "m_tomas",
        name: "Tomás Ibarra",
        email: "tomas.ibarra@acmerobotics.ai",
        role: "developer",
        joinedAt: now - 410 * DAY,
        lastActiveAt: now - 2 * DAY,
      },
      {
        id: "m_lena",
        name: "Lena Fischer",
        email: "lena.fischer@acmerobotics.ai",
        role: "billing",
        joinedAt: now - 190 * DAY,
        lastActiveAt: now - 6 * DAY,
      },
      {
        id: "m_jordan",
        name: "Jordan Kim",
        email: "jkim@northwind.dev",
        role: "viewer",
        joinedAt: now - 150 * DAY,
        lastActiveAt: now - 47 * DAY,
      },
    ],
    invites: [
      {
        id: "i_sam",
        email: "sam.oduya@acmerobotics.ai",
        role: "developer",
        sentAt: now - 2 * DAY,
        expiresAt: now + 5 * DAY,
      },
      {
        id: "i_alex",
        email: "alex@northwind.dev",
        role: "viewer",
        sentAt: now - 6 * DAY - 5 * HOUR,
        expiresAt: now + 19 * HOUR,
      },
    ],
    plan: "team",
    spendLimit: 2000,
    card: cardExpiringNextMonth(now),
    billingEmail: "billing@acmerobotics.ai",
    invoices: amounts.map((amount, i) => {
      const { start, end } = month(i + 1);
      return {
        id: `inv_${i}`,
        number: `TT-${new Date(end).getFullYear()}-${String(4821 - i * 37).padStart(5, "0")}`,
        periodStart: start,
        periodEnd: end,
        amount,
        status: i === 3 ? "refunded" : "paid",
      } satisfies Invoice;
    }),
    cycleStart,
    thresholds: [
      { id: "t50", percent: 50, email: true, webhook: false },
      { id: "t80", percent: 80, email: true, webhook: true },
      { id: "t100", percent: 100, email: true, webhook: true },
    ],
    failedRequests: {
      enabled: true,
      rate: "5",
      window: "15",
      email: true,
      webhook: true,
    },
    recipients: ["maya@acmerobotics.ai", "billing@acmerobotics.ai"],
    webhooks: [
      {
        id: "wh_ops",
        url: "https://hooks.acmerobotics.ai/tt-alerts",
        events: ["spend.threshold", "requests.failed"],
        createdAt: now - 160 * DAY,
        lastDelivery: { status: 200, at: now - 3 * HOUR },
        failures: 0,
      },
      {
        id: "wh_slack",
        url: "https://hooks.slack.com/services/T024BE7LD/B07Q1M2/xg81",
        events: ["spend.threshold"],
        createdAt: now - 70 * DAY,
        lastDelivery: { status: 410, at: now - 22 * MINUTE },
        failures: 4,
      },
    ],
  };
}
