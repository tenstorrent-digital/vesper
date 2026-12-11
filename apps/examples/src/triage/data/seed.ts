import type {
  Agent,
  AgentId,
  Channel,
  Conversation,
  Customer,
  Message,
  MessageKind,
  Priority,
  ReplyLog,
  SavedReply,
  Status,
} from "./types";

import { DAY, HOUR, MINUTE } from "../lib/clock";

export const ME: AgentId = "priya";

export const AGENTS: Agent[] = [
  {
    id: "priya",
    name: "Priya Raman",
    first: "Priya",
    initials: "PR",
    hue: "purple",
    role: "Support engineer",
    onShift: true,
  },
  {
    id: "tomas",
    name: "Tomás Ruiz",
    first: "Tomás",
    initials: "TR",
    hue: "sky",
    role: "Support engineer",
    onShift: true,
  },
  {
    id: "maya",
    name: "Maya Okafor",
    first: "Maya",
    initials: "MO",
    hue: "pink",
    role: "Support lead",
    onShift: true,
  },
  {
    id: "jonah",
    name: "Jonah Weiss",
    first: "Jonah",
    initials: "JW",
    hue: "mint",
    role: "Support engineer",
    onShift: true,
  },
  {
    id: "elif",
    name: "Elif Demir",
    first: "Elif",
    initials: "ED",
    hue: "yellow",
    role: "Support engineer",
    onShift: false,
  },
];

export const agentById = Object.fromEntries(
  AGENTS.map((agent) => [agent.id, agent]),
) as Record<AgentId, Agent>;

/** the teammate who wrote a message, or nothing when a customer wrote it */
export function agentOf(author: string): Agent | undefined {
  return AGENTS.find((agent) => agent.id === author);
}

/** a deterministic, quiet error-rate history with the recent hours overridden */
function hourly(base: number, recent: number[] = []): number[] {
  const values = Array.from({ length: 24 }, (_, i) =>
    Number((base * (0.55 + ((i * 37) % 11) / 12)).toFixed(2)),
  );
  recent.forEach((value, i) => {
    values[24 - recent.length + i] = value;
  });
  return values;
}

type CustomerSeed = Omit<Customer, "usage"> & {
  usage: { used: number; limit: number };
};

const customerSeeds: CustomerSeed[] = [
  {
    id: "halcyon",
    name: "Halcyon Health",
    plan: "enterprise",
    domain: "halcyonhealth.com",
    since: "2022-03",
    seats: 38,
    contact: {
      name: "Dana Whitfield",
      first: "Dana",
      role: "Platform lead",
      email: "dana@halcyonhealth.com",
      city: "Boston",
      timeZone: "America/New_York",
    },
    usage: { used: 1_420_000, limit: 2_000_000 },
    rateLimit: 600,
    errors: [
      {
        status: null,
        code: "webhook_delivery_failed",
        count: 312,
        lastSeenMin: 2,
      },
      { status: 429, code: "rate_limit_exceeded", count: 4, lastSeenMin: 190 },
    ],
    hourly: hourly(0.2, [14.8, 21.6]),
  },
  {
    id: "northwind",
    name: "Northwind Logistics",
    plan: "enterprise",
    domain: "northwind.io",
    since: "2021-11",
    seats: 64,
    contact: {
      name: "Aiko Tanaka",
      first: "Aiko",
      role: "Staff engineer",
      email: "aiko.tanaka@northwind.io",
      city: "Seattle",
      timeZone: "America/Los_Angeles",
    },
    usage: { used: 3_910_000, limit: 5_000_000 },
    rateLimit: 600,
    errors: [
      {
        status: 429,
        code: "rate_limit_exceeded",
        count: 1204,
        lastSeenMin: 2,
      },
      { status: 413, code: "payload_too_large", count: 3, lastSeenMin: 310 },
    ],
    hourly: hourly(0.3, [6.1, 8.4]),
  },
  {
    id: "ferro",
    name: "Ferro Freight",
    plan: "enterprise",
    domain: "ferrofreight.de",
    since: "2023-06",
    seats: 22,
    contact: {
      name: "Lukas Brandt",
      first: "Lukas",
      role: "Head of engineering",
      email: "lukas@ferrofreight.de",
      city: "Hamburg",
      timeZone: "Europe/Berlin",
    },
    usage: { used: 612_000, limit: 1_500_000 },
    rateLimit: 400,
    errors: [
      {
        status: 429,
        code: "concurrency_limit_exceeded",
        count: 88,
        lastSeenMin: 41,
      },
    ],
    hourly: hourly(0.25, [0.4, 2.6, 1.1]),
  },
  {
    id: "bramble",
    name: "Bramble & Co",
    plan: "enterprise",
    domain: "brambleco.com",
    since: "2024-01",
    seats: 15,
    contact: {
      name: "Hannah Osei",
      first: "Hannah",
      role: "Product manager",
      email: "hannah@brambleco.com",
      city: "London",
      timeZone: "Europe/London",
    },
    usage: { used: 281_000, limit: 1_000_000 },
    rateLimit: 400,
    errors: [],
    hourly: hourly(0.15),
  },
  {
    id: "atlas",
    name: "Atlas Insurance Group",
    plan: "enterprise",
    domain: "atlasins.com",
    since: "2020-09",
    seats: 120,
    contact: {
      name: "Rafael Moreno",
      first: "Rafael",
      role: "Procurement manager",
      email: "rafael.moreno@atlasins.com",
      city: "Madrid",
      timeZone: "Europe/Madrid",
    },
    usage: { used: 4_620_000, limit: 6_000_000 },
    rateLimit: 1200,
    errors: [
      { status: 401, code: "invalid_api_key", count: 3, lastSeenMin: 960 },
    ],
    hourly: hourly(0.1),
  },
  {
    id: "quill",
    name: "Quill Accounting",
    plan: "pro",
    domain: "quill.app",
    since: "2023-02",
    seats: 6,
    contact: {
      name: "Marco Bellini",
      first: "Marco",
      role: "Founder",
      email: "marco@quill.app",
      city: "Milan",
      timeZone: "Europe/Rome",
    },
    usage: { used: 128_400, limit: 200_000 },
    rateLimit: 120,
    errors: [],
    hourly: hourly(0.2),
  },
  {
    id: "lumen",
    name: "Lumen Analytics",
    plan: "pro",
    domain: "lumenanalytics.co",
    since: "2022-08",
    seats: 9,
    contact: {
      name: "Grace Liu",
      first: "Grace",
      role: "Backend engineer",
      email: "grace@lumenanalytics.co",
      city: "Toronto",
      timeZone: "America/Toronto",
    },
    usage: { used: 176_300, limit: 200_000 },
    rateLimit: 120,
    errors: [
      { status: 400, code: "invalid_request", count: 57, lastSeenMin: 12 },
    ],
    hourly: hourly(0.3, [2.9, 3.4, 3.1, 2.7]),
  },
  {
    id: "tandem",
    name: "Tandem Legal",
    plan: "pro",
    domain: "tandemlegal.se",
    since: "2023-09",
    seats: 11,
    contact: {
      name: "Sofia Lindqvist",
      first: "Sofia",
      role: "Operations director",
      email: "sofia@tandemlegal.se",
      city: "Stockholm",
      timeZone: "Europe/Stockholm",
    },
    usage: { used: 92_100, limit: 200_000 },
    rateLimit: 120,
    errors: [],
    hourly: hourly(0.1),
  },
  {
    id: "saltmarsh",
    name: "Saltmarsh Studio",
    plan: "pro",
    domain: "saltmarsh.studio",
    since: "2024-05",
    seats: 4,
    contact: {
      name: "Ben Archer",
      first: "Ben",
      role: "Developer",
      email: "ben@saltmarsh.studio",
      city: "Bristol",
      timeZone: "Europe/London",
    },
    usage: { used: 44_800, limit: 200_000 },
    rateLimit: 120,
    errors: [
      { status: 401, code: "invalid_api_key", count: 19, lastSeenMin: 126 },
    ],
    hourly: hourly(0.2, [4.2, 0.6, 0.3]),
  },
  {
    id: "orbital",
    name: "Orbital Expenses",
    plan: "pro",
    domain: "orbitalexpenses.jp",
    since: "2023-11",
    seats: 7,
    contact: {
      name: "Kenji Mori",
      first: "Kenji",
      role: "CTO",
      email: "kenji@orbitalexpenses.jp",
      city: "Tokyo",
      timeZone: "Asia/Tokyo",
    },
    usage: { used: 151_200, limit: 200_000 },
    rateLimit: 120,
    errors: [
      {
        status: 422,
        code: "language_not_detected",
        count: 64,
        lastSeenMin: 9,
      },
    ],
    hourly: hourly(0.3, [1.2, 1.6, 1.8]),
  },
  {
    id: "copperline",
    name: "Copperline",
    plan: "pro",
    domain: "copperline.eu",
    since: "2025-10",
    seats: 5,
    contact: {
      name: "Inês Duarte",
      first: "Inês",
      role: "Engineering manager",
      email: "ines@copperline.eu",
      city: "Lisbon",
      timeZone: "Europe/Lisbon",
    },
    usage: { used: 12_600, limit: 200_000 },
    rateLimit: 120,
    errors: [],
    hourly: hourly(0.1),
  },
  {
    id: "ledgerly",
    name: "Ledgerly",
    plan: "pro",
    domain: "ledgerly.com",
    since: "2022-01",
    seats: 13,
    contact: {
      name: "Owen Price",
      first: "Owen",
      role: "Senior engineer",
      email: "owen@ledgerly.com",
      city: "Denver",
      timeZone: "America/Denver",
    },
    usage: { used: 188_900, limit: 200_000 },
    rateLimit: 120,
    errors: [
      { status: 504, code: "gateway_timeout", count: 36, lastSeenMin: 14 },
    ],
    hourly: hourly(0.2, [5.2, 6.4, 0.4, 0.3, 5.8]),
  },
  {
    id: "fable",
    name: "Fable Books",
    plan: "pro",
    domain: "fablebooks.com",
    since: "2024-09",
    seats: 3,
    contact: {
      name: "Nora Quinn",
      first: "Nora",
      role: "Developer",
      email: "nora@fablebooks.com",
      city: "Dublin",
      timeZone: "Europe/Dublin",
    },
    usage: { used: 61_000, limit: 200_000 },
    rateLimit: 120,
    errors: [],
    hourly: hourly(0.15),
  },
  {
    id: "wren",
    name: "Wren Procurement",
    plan: "pro",
    domain: "wrenprocure.com",
    since: "2024-03",
    seats: 18,
    contact: {
      name: "Adebayo Okonkwo",
      first: "Adebayo",
      role: "IT lead",
      email: "adebayo@wrenprocure.com",
      city: "Lagos",
      timeZone: "Africa/Lagos",
    },
    usage: { used: 103_000, limit: 200_000 },
    rateLimit: 120,
    errors: [],
    hourly: hourly(0.1),
  },
  {
    id: "greywater",
    name: "Greywater Utilities",
    plan: "pro",
    domain: "greywater.fr",
    since: "2023-04",
    seats: 8,
    contact: {
      name: "Claire Dubois",
      first: "Claire",
      role: "Integration engineer",
      email: "c.dubois@greywater.fr",
      city: "Lyon",
      timeZone: "Europe/Paris",
    },
    usage: { used: 77_500, limit: 200_000 },
    rateLimit: 120,
    errors: [
      {
        status: 400,
        code: "invalid_signature_header",
        count: 6,
        lastSeenMin: 175,
      },
    ],
    hourly: hourly(0.1, [0.9, 0.2, 0.1]),
  },
  {
    id: "kite",
    name: "Kite Taxes",
    plan: "starter",
    domain: "kitetaxes.com",
    since: "2025-04",
    seats: 2,
    contact: {
      name: "Ravi Shah",
      first: "Ravi",
      role: "Founder",
      email: "ravi@kitetaxes.com",
      city: "Austin",
      timeZone: "America/Chicago",
    },
    usage: { used: 8_200, limit: 10_000 },
    rateLimit: 30,
    errors: [],
    hourly: hourly(0.2),
  },
  {
    id: "juniper",
    name: "Juniper Tutoring",
    plan: "starter",
    domain: "junipertutoring.com",
    since: "2025-08",
    seats: 1,
    contact: {
      name: "Emma Clarke",
      first: "Emma",
      role: "Owner",
      email: "emma@junipertutoring.com",
      city: "Auckland",
      timeZone: "Pacific/Auckland",
    },
    usage: { used: 1_900, limit: 10_000 },
    rateLimit: 30,
    errors: [
      {
        status: null,
        code: "webhook_delivery_failed",
        count: 26,
        lastSeenMin: 1270,
      },
    ],
    hourly: hourly(0.1),
  },
  {
    id: "paperplane",
    name: "Paperplane HR",
    plan: "starter",
    domain: "paperplanehr.com",
    since: "2025-01",
    seats: 3,
    contact: {
      name: "Tom Becker",
      first: "Tom",
      role: "Co-founder",
      email: "tom@paperplanehr.com",
      city: "Berlin",
      timeZone: "Europe/Berlin",
    },
    usage: { used: 4_100, limit: 10_000 },
    rateLimit: 30,
    errors: [],
    hourly: hourly(0.1),
  },
  {
    id: "mos",
    name: "Mo’s Bakery Supply",
    plan: "starter",
    domain: "mosbakery.com",
    since: "2025-06",
    seats: 1,
    contact: {
      name: "Mo Haddad",
      first: "Mo",
      role: "Owner",
      email: "mo@mosbakery.com",
      city: "Detroit",
      timeZone: "America/Detroit",
    },
    usage: { used: 2_600, limit: 10_000 },
    rateLimit: 30,
    errors: [],
    hourly: hourly(0.1),
  },
  {
    id: "ostrich",
    name: "Ostrich Labs",
    plan: "starter",
    domain: "ostrichlabs.dev",
    since: "2025-02",
    seats: 2,
    contact: {
      name: "Yuki Sato",
      first: "Yuki",
      role: "Architect",
      email: "yuki@ostrichlabs.dev",
      city: "Osaka",
      timeZone: "Asia/Tokyo",
    },
    usage: { used: 9_400, limit: 10_000 },
    rateLimit: 30,
    errors: [
      { status: 413, code: "payload_too_large", count: 14, lastSeenMin: 482 },
    ],
    hourly: hourly(0.2, [3.1, 0.3, 0.2, 0.2, 0.3, 0.2, 0.1, 0.2, 0.3]),
  },
  {
    id: "tworivers",
    name: "Two Rivers Co-op",
    plan: "starter",
    domain: "tworivers.coop",
    since: "2024-11",
    seats: 2,
    contact: {
      name: "Pat Nguyen",
      first: "Pat",
      role: "Treasurer",
      email: "pat@tworivers.coop",
      city: "Portland",
      timeZone: "America/Los_Angeles",
    },
    usage: { used: 3_300, limit: 10_000 },
    rateLimit: 30,
    errors: [],
    hourly: hourly(0.1),
  },
  {
    id: "sampatel",
    name: "Sam Patel",
    plan: "starter",
    domain: "sampatel.dev",
    since: "2025-09",
    seats: 1,
    contact: {
      name: "Sam Patel",
      first: "Sam",
      role: "Independent developer",
      email: "sam@sampatel.dev",
      city: "Leicester",
      timeZone: "Europe/London",
    },
    usage: { used: 310, limit: 10_000 },
    rateLimit: 30,
    errors: [],
    hourly: hourly(0.05),
  },
  {
    id: "bluebird",
    name: "Bluebird Invoicing",
    plan: "starter",
    domain: "bluebirdinvoicing.com",
    since: "2024-07",
    seats: 2,
    contact: {
      name: "Lena Fischer",
      first: "Lena",
      role: "Developer",
      email: "lena@bluebirdinvoicing.com",
      city: "Vienna",
      timeZone: "Europe/Vienna",
    },
    usage: { used: 6_700, limit: 10_000 },
    rateLimit: 30,
    errors: [],
    hourly: hourly(0.1),
  },
  // these teams only appear when a conversation arrives live
  {
    id: "meridian",
    name: "Meridian Freight",
    plan: "enterprise",
    domain: "meridianfreight.com",
    since: "2021-05",
    seats: 41,
    contact: {
      name: "Jo Lindgren",
      first: "Jo",
      role: "Engineering director",
      email: "jo.lindgren@meridianfreight.com",
      city: "Chicago",
      timeZone: "America/Chicago",
    },
    usage: { used: 2_240_000, limit: 3_000_000 },
    rateLimit: 800,
    errors: [{ status: 504, code: "job_timeout", count: 47, lastSeenMin: 1 }],
    hourly: hourly(0.2, [0.3, 7.9]),
  },
  {
    id: "larkspur",
    name: "Larkspur Payroll",
    plan: "pro",
    domain: "larkspurpayroll.com",
    since: "2024-02",
    seats: 6,
    contact: {
      name: "Amara Diallo",
      first: "Amara",
      role: "Developer",
      email: "amara@larkspurpayroll.com",
      city: "Montréal",
      timeZone: "America/Toronto",
    },
    usage: { used: 70_400, limit: 200_000 },
    rateLimit: 120,
    errors: [],
    hourly: hourly(0.1),
  },
  {
    id: "tidewater",
    name: "Tidewater Books",
    plan: "starter",
    domain: "tidewaterbooks.com",
    since: "2025-07",
    seats: 1,
    contact: {
      name: "Iris Walsh",
      first: "Iris",
      role: "Owner",
      email: "iris@tidewaterbooks.com",
      city: "Halifax",
      timeZone: "America/Halifax",
    },
    usage: { used: 1_200, limit: 10_000 },
    rateLimit: 30,
    errors: [],
    hourly: hourly(0.05),
  },
];

export const CUSTOMERS: Customer[] = customerSeeds;
export const customerById = Object.fromEntries(
  CUSTOMERS.map((customer) => [customer.id, customer]),
) as Record<string, Customer>;

/** days into the current billing cycle, per customer (cycles renew every 30 days) */
export const CYCLE_DAY: Record<string, number> = {
  halcyon: 16,
  northwind: 23,
  ferro: 11,
  bramble: 8,
  atlas: 21,
  quill: 19,
  lumen: 26,
  tandem: 14,
  saltmarsh: 9,
  orbital: 22,
  copperline: 3,
  ledgerly: 27,
  fable: 12,
  wren: 15,
  greywater: 13,
  kite: 24,
  juniper: 6,
  paperplane: 18,
  mos: 10,
  ostrich: 28,
  tworivers: 12,
  sampatel: 5,
  bluebird: 20,
  meridian: 17,
  larkspur: 13,
  tidewater: 9,
};

export const TAGS = [
  "billing",
  "rate-limits",
  "webhooks",
  "auth",
  "sdk",
  "parsing",
  "timeouts",
  "limits",
  "compliance",
  "docs",
  "bug",
  "feature-request",
] as const;

export const SAVED_REPLIES: SavedReply[] = [
  {
    id: "webhook-retries",
    title: "Webhook retries",
    tags: ["webhooks"],
    body: "Hi {first_name},\n\nFailed webhook deliveries retry automatically with exponential backoff for up to 72 hours: after 1 minute, 5 minutes, 30 minutes, 2 hours, then every 6 hours. As soon as your endpoint returns a 2xx, queued deliveries go out in order, so nothing is lost.\n\nYou can also replay any delivery from Dashboard → Webhooks → Deliveries.",
  },
  {
    id: "rate-limits",
    title: "How rate limits work",
    tags: ["rate-limits"],
    body: "Hi {first_name},\n\nRate limits are enforced per organization, not per key: every key in {company} shares {rate_limit} requests per minute. Requests above that return 429 with a `Retry-After` header.\n\nIf you need more headroom for a known peak, tell me the expected volume and dates and I’ll raise the limit for your organization.",
  },
  {
    id: "rotate-key",
    title: "Rotate an API key without downtime",
    tags: ["auth"],
    body: "Hi {first_name},\n\nCreate a second key in Dashboard → API keys, deploy it, then revoke the old one. Both keys work until you revoke, so there’s no gap. If a key was exposed, revoke it as soon as the new one is live; I can also check the logs for any calls made with it.",
  },
  {
    id: "duplicate-charge",
    title: "Refund a duplicate charge",
    tags: ["billing"],
    body: "Hi {first_name},\n\nSorry about that. I can see the duplicate charge and I’ve refunded it in full. It should appear on your statement within 5–10 business days, and you’ll get a refund receipt by email.",
  },
  {
    id: "request-id",
    title: "Ask for a request ID",
    tags: ["bug"],
    body: "Hi {first_name},\n\nCould you send the request ID from one of the failing calls? It starts with `req_` and comes back in the `X-Request-Id` response header. With it I can pull the exact log line and see what happened.",
  },
  {
    id: "incident",
    title: "Known incident",
    tags: ["bug"],
    body: "Hi {first_name},\n\nWe’re seeing this too and the team is on it. Updates are posted at status.kestrel.dev, and I’ll follow up here as soon as it’s resolved.",
  },
  {
    id: "invoices",
    title: "Download invoices",
    tags: ["billing"],
    body: "Hi {first_name},\n\nInvoices are in Dashboard → Settings → Billing → Invoices. Each one has a PDF download, and you can add a billing contact there so they’re emailed automatically every month.",
  },
  {
    id: "close-no-reply",
    title: "Close after no reply",
    tags: [],
    body: "Hi {first_name},\n\nI’m closing this for now since we haven’t heard back. Just reply to this email to reopen it, and it’ll come straight back to us.",
  },
];

// conversations

type MessageSeed = [
  kind: MessageKind,
  author: string,
  minutesAgo: number,
  body: string,
  attachments?: { name: string; size: string }[],
];

interface ConversationSeed {
  number: number;
  customerId: string;
  subject: string;
  channel: Channel;
  status: Status;
  priority: Priority;
  tags: string[];
  assignee: AgentId | null;
  unread?: boolean;
  /** pending: minutes since our reply; snoozed: minutes until it returns (negative = from now); closed: minutes ago */
  snoozeFor?: "this-afternoon" | "monday";
  closedMinAgo?: number;
  messages: MessageSeed[];
}

const conversationSeeds: ConversationSeed[] = [
  // waiting on us
  {
    number: 1042,
    customerId: "halcyon",
    subject: "Webhooks stopped after we rotated our signing secret",
    channel: "email",
    status: "open",
    priority: "urgent",
    tags: ["webhooks"],
    assignee: "tomas",
    messages: [
      [
        "customer",
        "Dana Whitfield",
        95,
        "Hi team,\n\nSince about {time:-15} we haven’t received a single `document.parsed` webhook. Jobs are completing (we can see them in the dashboard), but nothing reaches our endpoint.\n\nThe only change on our side: we rotated the webhook signing secret this morning. Our endpoint returns 200 to the test ping from the dashboard.\n\nRequest ID from one of the affected jobs: `req_8f3K2mQx91`\n\nThis is blocking claims intake for two hospital groups, so we’d appreciate eyes on it quickly.\n\nDana",
      ],
      ["event", "tomas", 88, "took this conversation"],
      ["event", "tomas", 87, "set priority to Urgent"],
      [
        "note",
        "tomas",
        71,
        "Delivery logs show every attempt since the rotation failing with `signature_mismatch` on our side: the delivery workers still sign with the old secret. Looks like the secret cache never picked up the rotation. Raised it in #eng-webhooks. @Maya FYI.",
      ],
      [
        "note",
        "maya",
        34,
        "Eng confirmed it: after last week’s deploy the secret cache TTL is 24 h instead of 5 min. The fix is rolling out now. Failed deliveries retry for 72 h, so nothing is lost. @Tomás can you let Dana know?",
      ],
    ],
  },
  {
    number: 1039,
    customerId: "quill",
    subject: "Charged twice for this month’s Pro plan",
    channel: "chat",
    status: "open",
    priority: "high",
    tags: ["billing"],
    assignee: null,
    messages: [
      [
        "customer",
        "Marco Bellini",
        262,
        "hi! we were charged $399 twice on {date:-3}, card ending 4412",
      ],
      [
        "customer",
        "Marco Bellini",
        261,
        "statement attached. can you refund one of them? our accountant closes the books on monday",
        [{ name: "card-statement.pdf", size: "184 KB" }],
      ],
      ["customer", "Marco Bellini", 140, "any update on this?"],
    ],
  },
  {
    number: 1047,
    customerId: "northwind",
    subject: "429s on /v2/parse while we’re under our limit",
    channel: "email",
    status: "open",
    priority: "high",
    tags: ["rate-limits"],
    assignee: "priya",
    messages: [
      [
        "customer",
        "Aiko Tanaka",
        48,
        "Hi Kestrel support,\n\nFor the last hour or so about 8% of our calls to `/v2/parse` return `429 rate_limit_exceeded`. Our own metrics put us at roughly 410 requests per minute, and our contract says 600.\n\nWe run three keys: `prod-us`, `prod-eu` and `batch`. Are limits enforced per key or per organization? If it’s per organization, the nightly batch might be eating our headroom.\n\nOne example from a few minutes ago:\n\n```\nPOST /v2/parse  429  req_2Lq9VxT0aa\nx-ratelimit-limit: 600\nx-ratelimit-remaining: 0\nretry-after: 7\n```\n\nThanks,\nAiko",
      ],
      ["event", "priya", 40, "took this conversation"],
    ],
  },
  {
    number: 1031,
    customerId: "lumen",
    subject: "Python SDK 3.2: TypeError in parse_async",
    channel: "email",
    status: "open",
    priority: "normal",
    tags: ["sdk", "bug"],
    assignee: "jonah",
    messages: [
      [
        "customer",
        "Grace Liu",
        221,
        "Hey folks,\n\nAfter upgrading `kestrel-python` from 3.1.4 to 3.2.0, every call to `parse_async` fails before it leaves our process:\n\n```\nTypeError: parse_async() got an unexpected keyword argument 'callback_url'\n  File \"ingest/worker.py\", line 88, in submit\n    job = client.documents.parse_async(file, callback_url=CALLBACK)\n```\n\nThe changelog doesn’t mention a rename. Did `callback_url` move? We’ve pinned 3.1.4 for now, but we’d like the retry fixes in 3.2.\n\nGrace",
      ],
      ["event", "jonah", 200, "took this conversation"],
      [
        "note",
        "jonah",
        190,
        "Reproduced. 3.2.0 renamed it to `webhook_url` and dropped the alias. Asked the SDK team whether 3.2.1 can bring the alias back.",
      ],
    ],
  },
  {
    number: 1050,
    customerId: "ferro",
    subject: "Higher concurrency for month-end close",
    channel: "chat",
    status: "open",
    priority: "high",
    tags: ["rate-limits"],
    assignee: null,
    messages: [
      [
        "customer",
        "Lukas Brandt",
        37,
        "Hello, our month-end close starts this evening and we’ll push about 3× our normal volume for 48 hours.",
      ],
      [
        "customer",
        "Lukas Brandt",
        36,
        "Can you raise our concurrency limit from 20 to 60 parallel jobs until Monday? Last month we hit `concurrency_limit_exceeded` a lot.",
      ],
      [
        "customer",
        "Lukas Brandt",
        22,
        "The run starts at 18:00 our time, so an answer before then would help a lot.",
      ],
    ],
  },
  {
    number: 1033,
    customerId: "tandem",
    subject: "Signed DPA needed before our renewal",
    channel: "email",
    status: "open",
    priority: "normal",
    tags: ["compliance"],
    assignee: "maya",
    messages: [
      [
        "customer",
        "Sofia Lindqvist",
        214,
        "Hello,\n\nOur renewal is coming up at the end of the month, and our procurement team needs a signed Data Processing Agreement before they can approve it. Could you send your DPA for e-signature, along with the current list of sub-processors?\n\nKind regards,\nSofia Lindqvist\nOperations Director, Tandem Legal",
      ],
      ["event", "maya", 205, "took this conversation"],
    ],
  },
  {
    number: 1052,
    customerId: "atlas",
    subject: "12-month usage report for our procurement review",
    channel: "email",
    status: "open",
    priority: "low",
    tags: ["billing"],
    assignee: "maya",
    messages: [
      [
        "customer",
        "Rafael Moreno",
        15,
        "Hi,\n\nFor our Q4 procurement review I need a usage report for the last 12 months: pages processed per month and per API key, ideally as CSV. Is that something you can export for us?\n\nThank you,\nRafael",
      ],
    ],
  },
  {
    number: 1055,
    customerId: "bramble",
    subject: "Tables in scanned PDFs come back as plain text",
    channel: "email",
    status: "open",
    priority: "normal",
    tags: ["parsing"],
    assignee: null,
    unread: true,
    messages: [
      [
        "customer",
        "Hannah Osei",
        6,
        "Hi,\n\nWe’re piloting table extraction on scanned supplier invoices. Native PDFs work great, but on scans the line-item tables come back as one long `text` block instead of `tables[]`. Two examples attached, both scanned at 300 dpi.\n\nIs there a setting for scanned documents we’re missing?\n\nHannah",
        [
          { name: "invoice-scan-0412.pdf", size: "2.1 MB" },
          { name: "invoice-scan-0419.pdf", size: "1.8 MB" },
        ],
      ],
    ],
  },
  {
    number: 1036,
    customerId: "saltmarsh",
    subject: "Rotating an exposed API key",
    channel: "chat",
    status: "open",
    priority: "normal",
    tags: ["auth"],
    assignee: "elif",
    messages: [
      [
        "customer",
        "Ben Archer",
        131,
        "quick one: what’s the safest way to rotate our API key? it ended up in a public gist for about 10 minutes",
      ],
      [
        "customer",
        "Ben Archer",
        130,
        "gist is deleted already, but i’d rather rotate",
      ],
      ["event", "elif", 125, "took this conversation"],
    ],
  },
  {
    number: 1044,
    customerId: "orbital",
    subject: "Japanese receipts return empty line items",
    channel: "email",
    status: "open",
    priority: "high",
    tags: ["parsing"],
    assignee: null,
    messages: [
      [
        "customer",
        "Kenji Mori",
        62,
        'Hello Kestrel team,\n\nReceipts in Japanese return `line_items: []`, even though `total` and `merchant` come back correctly. English receipts from the same scanner are fine, and we set `language: "ja"` explicitly.\n\nSample request: `req_5Hn0pWc7Rz`\n\nBest regards,\nKenji Mori',
      ],
    ],
  },
  {
    number: 1007,
    customerId: "kite",
    subject: "Upgrading to Pro in the middle of a billing cycle",
    channel: "email",
    status: "open",
    priority: "normal",
    tags: ["billing"],
    assignee: null,
    messages: [
      [
        "customer",
        "Ravi Shah",
        1351,
        "Hi there,\n\nIf I upgrade from Starter to Pro halfway through my billing cycle, do I pay for both plans that month? Trying to work out the best time to switch before tax season.\n\nThanks!\nRavi",
      ],
    ],
  },
  {
    number: 1012,
    customerId: "juniper",
    subject: "Webhook test event gets a 404",
    channel: "email",
    status: "open",
    priority: "normal",
    tags: ["webhooks"],
    assignee: "tomas",
    messages: [
      [
        "customer",
        "Emma Clarke",
        1265,
        "Hello,\n\nWhen I click “Send test event” in the dashboard, my endpoint logs a 404, but the same URL opens fine in my browser: `https://junipertutoring.com/api/kestrel-hook`\n\nAm I missing a trailing slash or something?\n\nEmma",
      ],
      ["event", "tomas", 300, "took this conversation"],
    ],
  },
  {
    number: 1053,
    customerId: "copperline",
    subject: "Do you offer EU data residency?",
    channel: "chat",
    status: "open",
    priority: "normal",
    tags: ["compliance"],
    assignee: "tomas",
    messages: [
      [
        "customer",
        "Inês Duarte",
        25,
        "Hi! Do you offer EU data residency? Our legal team asks whether documents are processed and stored only in the EU.",
      ],
      ["customer", "Inês Duarte", 24, "We’re on Pro, if that matters."],
    ],
  },
  {
    number: 1049,
    customerId: "ledgerly",
    subject: "Bulk endpoint times out after 30 seconds",
    channel: "email",
    status: "open",
    priority: "high",
    tags: ["timeouts"],
    assignee: "jonah",
    messages: [
      [
        "customer",
        "Owen Price",
        41,
        "Our nightly job sends batches of about 400 documents to `/v2/parse/bulk`. Since yesterday, roughly 1 in 10 batches fails with `504 Gateway Timeout` after exactly 30 seconds. Smaller batches of 50 are fine.\n\nIs there a size or time limit on the bulk endpoint we should know about? Request IDs: `req_9Tz1kd02Lm`, `req_9Tz1kd8QpA`\n\nOwen",
      ],
      ["event", "jonah", 30, "took this conversation"],
    ],
  },
  {
    number: 1019,
    customerId: "paperplane",
    subject: "Where do I download invoices?",
    channel: "email",
    status: "open",
    priority: "low",
    tags: ["billing"],
    assignee: null,
    messages: [
      [
        "customer",
        "Tom Becker",
        1180,
        "Hello,\n\nWhere can I download our invoices as PDFs? Our bookkeeper needs last month’s.\n\nThanks,\nTom",
      ],
    ],
  },
  {
    number: 1025,
    customerId: "mos",
    subject: "Nonprofit or community pricing?",
    channel: "email",
    status: "open",
    priority: "low",
    tags: ["billing"],
    assignee: "elif",
    messages: [
      [
        "customer",
        "Mo Haddad",
        720,
        "Hi,\n\nWe’re a small family business and we also run a food bank on weekends. Do you have nonprofit or community pricing? Even a few hundred free pages a month would help.\n\nMo",
      ],
    ],
  },
  {
    number: 1028,
    customerId: "ostrich",
    subject: "413 on PDFs over 25 MB",
    channel: "chat",
    status: "open",
    priority: "normal",
    tags: ["limits"],
    assignee: "priya",
    messages: [
      [
        "customer",
        "Yuki Sato",
        481,
        "hi, uploads over ~25 MB fail with `413 payload_too_large`",
      ],
      [
        "customer",
        "Yuki Sato",
        480,
        "our architecture drawings are 30–40 MB PDFs. is the limit configurable on starter, or do we need to split the files?",
      ],
    ],
  },
  {
    number: 1056,
    customerId: "fable",
    subject: "Confidence scores are always 1.0",
    channel: "email",
    status: "open",
    priority: "normal",
    tags: ["parsing", "bug"],
    assignee: null,
    unread: true,
    messages: [
      [
        "customer",
        "Nora Quinn",
        12,
        "Hi,\n\nEvery field in our parse results has `confidence: 1.0`, even ones that are clearly wrong (a 7 read as a 1 on a blurry ISBN). Is confidence scoring turned off for our account? We use it to send low-confidence documents to manual review.\n\nNora",
      ],
    ],
  },
  {
    number: 1041,
    customerId: "wren",
    subject: "SAML SSO for the dashboard",
    channel: "email",
    status: "open",
    priority: "low",
    tags: ["feature-request"],
    assignee: "priya",
    messages: [
      [
        "customer",
        "Adebayo Okonkwo",
        90,
        "Good morning,\n\nDoes the Kestrel dashboard support SAML SSO? Our security policy requires SSO for every SaaS tool with access to supplier data. We use Okta.\n\nRegards,\nAdebayo",
      ],
    ],
  },
  {
    number: 1034,
    customerId: "tworivers",
    subject: "Dashboard locked after password attempts",
    channel: "email",
    status: "open",
    priority: "normal",
    tags: ["auth"],
    assignee: "elif",
    messages: [
      [
        "customer",
        "Pat Nguyen",
        180,
        "I typed my password wrong a few times and now the dashboard says my account is locked for security. How do I unlock it? The API still works, it’s just the dashboard.\n\nPat",
      ],
    ],
  },
  {
    number: 1054,
    customerId: "sampatel",
    subject: "Is the free tier gone?",
    channel: "chat",
    status: "open",
    priority: "low",
    tags: ["billing"],
    assignee: null,
    messages: [
      [
        "customer",
        "Sam Patel",
        31,
        "hey, is the free tier gone? the pricing page only shows Starter now",
      ],
      [
        "customer",
        "Sam Patel",
        30,
        "i only parse about 50 receipts a month for a side project",
      ],
    ],
  },
  {
    number: 1022,
    customerId: "bluebird",
    subject: "Line-item totals off by one cent",
    channel: "email",
    status: "open",
    priority: "normal",
    tags: ["parsing", "bug"],
    assignee: "jonah",
    messages: [
      [
        "customer",
        "Lena Fischer",
        300,
        "Hello,\n\nThe `line_items[].total` values sometimes differ from the printed totals by €0.01, for example 19.99 instead of 20.00. It looks like a rounding step. Is this expected?\n\nExample: `req_3Bq8nXv41e`\n\nThanks,\nLena",
      ],
    ],
  },
  {
    number: 1038,
    customerId: "greywater",
    subject: "Docs example uses a deprecated signature header",
    channel: "email",
    status: "open",
    priority: "low",
    tags: ["docs"],
    assignee: "maya",
    messages: [
      [
        "customer",
        "Claire Dubois",
        165,
        "Hi,\n\nThe webhook example in your docs still verifies `X-Kestrel-Signature`, but the changelog says it was replaced by `Kestrel-Signature-256` in October. Could you update the example? We almost shipped the old one.\n\nClaire",
      ],
    ],
  },

  // waiting on the customer
  {
    number: 1043,
    customerId: "atlas",
    subject: "Rotating our SAML certificate",
    channel: "email",
    status: "pending",
    priority: "normal",
    tags: ["auth"],
    assignee: "priya",
    messages: [
      [
        "customer",
        "Rafael Moreno",
        70,
        "Hello,\n\nOur IT team rotates the Okta signing certificate tonight. Do we need to upload the new certificate to Kestrel, or is it read from our metadata URL?\n\nRafael",
      ],
      ["event", "priya", 62, "took this conversation"],
      [
        "agent",
        "priya",
        35,
        "Hi Rafael,\n\nKestrel reads the certificate from your metadata URL every hour, so there’s nothing to upload. If you’d like it picked up immediately after the rotation, use Dashboard → Settings → SSO → Refresh metadata.\n\nPriya",
      ],
    ],
  },
  {
    number: 1048,
    customerId: "kite",
    subject: "Receipt for last year’s annual plan",
    channel: "email",
    status: "pending",
    priority: "low",
    tags: ["billing"],
    assignee: "jonah",
    messages: [
      [
        "customer",
        "Ravi Shah",
        190,
        "Hi, could you resend the receipt for our annual plan from last year? Our accountant can’t find it.\n\nRavi",
      ],
      [
        "agent",
        "jonah",
        64,
        "Hi Ravi,\n\nI’ve resent the receipt to ravi@kitetaxes.com. You can also download it any time from Dashboard → Settings → Billing → Invoices.\n\nJonah",
      ],
    ],
  },
  {
    number: 1040,
    customerId: "copperline",
    subject: "Signature verification fails after the header change",
    channel: "email",
    status: "pending",
    priority: "normal",
    tags: ["webhooks"],
    assignee: "tomas",
    messages: [
      [
        "customer",
        "Inês Duarte",
        185,
        "Since we switched to `Kestrel-Signature-256`, verification fails for about half our events. We compute HMAC-SHA256 over the raw body.\n\nInês",
      ],
      [
        "agent",
        "tomas",
        124,
        "Hi Inês,\n\nThe new header signs `timestamp.body`, not the body alone. The timestamp is the `t=` part of the header. That explains the half that fail: events retried after a delay get a new timestamp. Docs: kestrel.dev/docs/webhooks#verify\n\nTomás",
      ],
    ],
  },
  {
    number: 1037,
    customerId: "fable",
    subject: "Invoice shows EUR instead of GBP",
    channel: "email",
    status: "pending",
    priority: "low",
    tags: ["billing"],
    assignee: "maya",
    messages: [
      [
        "customer",
        "Nora Quinn",
        360,
        "Our latest invoice is in EUR, but we’re billed in GBP. Can you reissue it?\n\nNora",
      ],
      [
        "agent",
        "maya",
        301,
        "Hi Nora,\n\nI’ve reissued the invoice in GBP and voided the EUR one. The new PDF is in Dashboard → Settings → Billing. Could you confirm it looks right?\n\nMaya",
      ],
    ],
  },
  {
    number: 1035,
    customerId: "northwind",
    subject: "Pagination on the jobs list endpoint",
    channel: "email",
    status: "pending",
    priority: "normal",
    tags: ["docs"],
    assignee: "priya",
    messages: [
      [
        "customer",
        "Aiko Tanaka",
        260,
        "Is `GET /v2/jobs` cursor-paginated? We see duplicates when jobs complete while we page through.\n\nAiko",
      ],
      [
        "agent",
        "priya",
        171,
        "Hi Aiko,\n\nYes. Pass the `next_cursor` from each response as `cursor`, and sort by `created_at`, which never changes. Sorting by `updated_at` causes the duplicates you’re seeing.\n\nPriya",
      ],
    ],
  },
  {
    number: 1030,
    customerId: "saltmarsh",
    subject: "Sandbox keys return 401",
    channel: "chat",
    status: "pending",
    priority: "normal",
    tags: ["auth"],
    assignee: "elif",
    messages: [
      [
        "customer",
        "Ben Archer",
        1650,
        "sandbox keys give me 401 on api.kestrel.dev",
      ],
      [
        "agent",
        "elif",
        1440,
        "Hi Ben! Sandbox keys only work against sandbox.kestrel.dev. Switch the base URL and you should be set.",
      ],
    ],
  },

  // snoozed
  {
    number: 1032,
    customerId: "ostrich",
    subject: "When does SDK 3.3 ship streaming uploads?",
    channel: "chat",
    status: "snoozed",
    priority: "low",
    tags: ["sdk"],
    assignee: "priya",
    snoozeFor: "this-afternoon",
    messages: [
      [
        "customer",
        "Yuki Sato",
        1500,
        "when does sdk 3.3 ship? we need streaming uploads for big files",
      ],
      [
        "agent",
        "priya",
        1380,
        "Hi Yuki, 3.3 is planned for tomorrow afternoon. I’ll message you as soon as it’s on PyPI.",
      ],
      ["event", "priya", 1379, "snoozed this until the release"],
    ],
  },
  {
    number: 1026,
    customerId: "bramble",
    subject: "Pilot check-in",
    channel: "email",
    status: "snoozed",
    priority: "normal",
    tags: [],
    assignee: "maya",
    snoozeFor: "monday",
    messages: [
      [
        "customer",
        "Hannah Osei",
        2900,
        "Thanks for the onboarding call! We’ll run the pilot this week and report back.\n\nHannah",
      ],
      [
        "agent",
        "maya",
        2880,
        "Great, talk soon. I’ll check in on Monday.\n\nMaya",
      ],
    ],
  },
  {
    number: 1018,
    customerId: "northwind",
    subject: "Contract renewal call",
    channel: "email",
    status: "snoozed",
    priority: "normal",
    tags: ["billing"],
    assignee: "maya",
    snoozeFor: "monday",
    messages: [
      [
        "customer",
        "Aiko Tanaka",
        4400,
        "Our renewal is in January. Can we set up a call to talk about volume pricing?\n\nAiko",
      ],
      [
        "agent",
        "maya",
        4300,
        "Hi Aiko, sure. I’ve sent an invite for Monday morning.\n\nMaya",
      ],
    ],
  },

  // closed today
  {
    number: 1051,
    customerId: "ledgerly",
    subject: "Read-only API keys for analysts",
    channel: "email",
    status: "closed",
    priority: "normal",
    tags: ["auth"],
    assignee: "jonah",
    closedMinAgo: 118,
    messages: [
      [
        "customer",
        "Owen Price",
        260,
        "Can we create API keys that can read results but not submit documents?",
      ],
      [
        "agent",
        "jonah",
        231,
        "Hi Owen, yes: create a key with the `results:read` scope in Dashboard → API keys.\n\nJonah",
      ],
      ["customer", "Owen Price", 125, "Perfect, that works. Thanks!"],
      ["event", "jonah", 118, "closed this conversation"],
    ],
  },
  {
    number: 1045,
    customerId: "fable",
    subject: "What do the rate limit headers mean?",
    channel: "chat",
    status: "closed",
    priority: "low",
    tags: ["rate-limits"],
    assignee: "priya",
    closedMinAgo: 52,
    messages: [
      [
        "customer",
        "Nora Quinn",
        150,
        "what’s the difference between x-ratelimit-remaining and retry-after?",
      ],
      [
        "agent",
        "priya",
        118,
        "Remaining is how many requests you have left this minute. Retry-After only appears on a 429 and tells you how many seconds to wait.",
      ],
      ["customer", "Nora Quinn", 60, "makes sense, thanks"],
      ["event", "priya", 52, "closed this conversation"],
    ],
  },
  {
    number: 1046,
    customerId: "saltmarsh",
    subject: "IP allowlist for webhooks",
    channel: "email",
    status: "closed",
    priority: "normal",
    tags: ["webhooks"],
    assignee: "tomas",
    closedMinAgo: 31,
    messages: [
      [
        "customer",
        "Ben Archer",
        170,
        "Which IP addresses do webhooks come from? Our firewall needs an allowlist.",
      ],
      [
        "agent",
        "tomas",
        128,
        "Hi Ben, they’re listed at kestrel.dev/ips, and the list is also served as JSON there.\n\nTomás",
      ],
      ["event", "tomas", 31, "closed this conversation"],
    ],
  },
  {
    number: 1029,
    customerId: "copperline",
    subject: "VAT number on invoices",
    channel: "email",
    status: "closed",
    priority: "low",
    tags: ["billing"],
    assignee: "maya",
    closedMinAgo: 165,
    messages: [
      [
        "customer",
        "Inês Duarte",
        240,
        "Please add our VAT number PT514238109 to invoices.",
      ],
      [
        "agent",
        "maya",
        200,
        "Done, Inês. It’s on every invoice from now on.\n\nMaya",
      ],
      ["event", "maya", 165, "closed this conversation"],
    ],
  },

  // older history, for each customer's past conversations
  {
    number: 988,
    customerId: "halcyon",
    subject: "SAML login loop after an IdP change",
    channel: "email",
    status: "closed",
    priority: "high",
    tags: ["auth"],
    assignee: "tomas",
    closedMinAgo: 21 * 1440,
    messages: [
      [
        "customer",
        "Dana Whitfield",
        21 * 1440 + 300,
        "Users loop back to the login page after we moved to a new IdP tenant.",
      ],
      [
        "agent",
        "tomas",
        21 * 1440 + 200,
        "The entity ID changed with the tenant. I’ve updated it on our side; please try again.",
      ],
      ["event", "tomas", 21 * 1440, "closed this conversation"],
    ],
  },
  {
    number: 951,
    customerId: "halcyon",
    subject: "Raise the page limit for open enrollment",
    channel: "email",
    status: "closed",
    priority: "normal",
    tags: ["limits"],
    assignee: "maya",
    closedMinAgo: 64 * 1440,
    messages: [
      [
        "customer",
        "Dana Whitfield",
        64 * 1440 + 500,
        "Open enrollment doubles our volume in November. Can we raise the monthly page limit to 2M?",
      ],
      [
        "agent",
        "maya",
        64 * 1440 + 100,
        "Done: your limit is 2M pages from this cycle.",
      ],
      ["event", "maya", 64 * 1440, "closed this conversation"],
    ],
  },
  {
    number: 870,
    customerId: "halcyon",
    subject: "Billing address on invoices",
    channel: "email",
    status: "closed",
    priority: "low",
    tags: ["billing"],
    assignee: "jonah",
    closedMinAgo: 151 * 1440,
    messages: [
      [
        "customer",
        "Dana Whitfield",
        151 * 1440 + 400,
        "Please change our billing address to 100 Summer St, Boston.",
      ],
      [
        "agent",
        "jonah",
        151 * 1440 + 60,
        "Updated. Future invoices will show the new address.",
      ],
      ["event", "jonah", 151 * 1440, "closed this conversation"],
    ],
  },
  {
    number: 962,
    customerId: "northwind",
    subject: "Concurrency raise for peak season",
    channel: "email",
    status: "closed",
    priority: "normal",
    tags: ["rate-limits"],
    assignee: "priya",
    closedMinAgo: 40 * 1440,
    messages: [
      [
        "customer",
        "Aiko Tanaka",
        40 * 1440 + 400,
        "Could we get 80 concurrent jobs from November through January?",
      ],
      ["agent", "priya", 40 * 1440 + 90, "Raised to 80 until January 31."],
      ["event", "priya", 40 * 1440, "closed this conversation"],
    ],
  },
  {
    number: 901,
    customerId: "northwind",
    subject: "Webhook retries during your deploy",
    channel: "email",
    status: "closed",
    priority: "normal",
    tags: ["webhooks"],
    assignee: "tomas",
    closedMinAgo: 95 * 1440,
    messages: [
      [
        "customer",
        "Aiko Tanaka",
        95 * 1440 + 300,
        "We got duplicate webhooks around your deploy last night.",
      ],
      [
        "agent",
        "tomas",
        95 * 1440 + 100,
        "Deliveries are at-least-once; dedupe on `event.id`. Sorry for the noise.",
      ],
      ["event", "tomas", 95 * 1440, "closed this conversation"],
    ],
  },
  {
    number: 1003,
    customerId: "quill",
    subject: "Receipt OCR misses the tip line",
    channel: "chat",
    status: "closed",
    priority: "normal",
    tags: ["parsing"],
    assignee: "jonah",
    closedMinAgo: 30 * 1440,
    messages: [
      [
        "customer",
        "Marco Bellini",
        30 * 1440 + 200,
        "restaurant receipts lose the tip line",
      ],
      [
        "agent",
        "jonah",
        30 * 1440 + 50,
        "Fixed in model v14, which is live now. Re-run them and the tip shows up as `gratuity`.",
      ],
      ["event", "jonah", 30 * 1440, "closed this conversation"],
    ],
  },
  {
    number: 991,
    customerId: "lumen",
    subject: "Migrating to SDK 3.0",
    channel: "email",
    status: "closed",
    priority: "low",
    tags: ["sdk"],
    assignee: "jonah",
    closedMinAgo: 22 * 1440,
    messages: [
      [
        "customer",
        "Grace Liu",
        22 * 1440 + 300,
        "Anything we should know before moving from 2.x to 3.0?",
      ],
      [
        "agent",
        "jonah",
        22 * 1440 + 120,
        "The migration guide covers it; the main change is async clients.",
      ],
      ["event", "jonah", 22 * 1440, "closed this conversation"],
    ],
  },
  {
    number: 1011,
    customerId: "ferro",
    subject: "German VAT IDs read as invoice numbers",
    channel: "chat",
    status: "closed",
    priority: "normal",
    tags: ["parsing"],
    assignee: "maya",
    closedMinAgo: 12 * 1440,
    messages: [
      [
        "customer",
        "Lukas Brandt",
        12 * 1440 + 200,
        "USt-IdNr values land in invoice_number",
      ],
      [
        "agent",
        "maya",
        12 * 1440 + 60,
        "Thanks, Lukas. Fixed in today’s model update.",
      ],
      ["event", "maya", 12 * 1440, "closed this conversation"],
    ],
  },
  {
    number: 997,
    customerId: "bramble",
    subject: "Onboarding call follow-up",
    channel: "email",
    status: "closed",
    priority: "low",
    tags: [],
    assignee: "maya",
    closedMinAgo: 33 * 1440,
    messages: [
      [
        "customer",
        "Hannah Osei",
        33 * 1440 + 300,
        "Could you share the slides from the onboarding call?",
      ],
      ["agent", "maya", 33 * 1440 + 100, "Attached. Ping me any time."],
      ["event", "maya", 33 * 1440, "closed this conversation"],
    ],
  },
  {
    number: 1009,
    customerId: "atlas",
    subject: "Add a second billing contact",
    channel: "email",
    status: "closed",
    priority: "low",
    tags: ["billing"],
    assignee: "elif",
    closedMinAgo: 18 * 1440,
    messages: [
      [
        "customer",
        "Rafael Moreno",
        18 * 1440 + 200,
        "Please add finance@atlasins.com as a billing contact.",
      ],
      [
        "agent",
        "elif",
        18 * 1440 + 40,
        "Added. They’ll get every invoice from now on.",
      ],
      ["event", "elif", 18 * 1440, "closed this conversation"],
    ],
  },
  {
    number: 979,
    customerId: "orbital",
    subject: "Yen totals off by 100×",
    channel: "email",
    status: "closed",
    priority: "high",
    tags: ["parsing", "bug"],
    assignee: "tomas",
    closedMinAgo: 45 * 1440,
    messages: [
      [
        "customer",
        "Kenji Mori",
        45 * 1440 + 300,
        "Totals in JPY are multiplied by 100.",
      ],
      [
        "agent",
        "tomas",
        45 * 1440 + 100,
        "JPY has no minor unit; fixed, and affected results were reprocessed.",
      ],
      ["event", "tomas", 45 * 1440, "closed this conversation"],
    ],
  },
  {
    number: 940,
    customerId: "tandem",
    subject: "Data retention settings",
    channel: "email",
    status: "closed",
    priority: "low",
    tags: ["compliance"],
    assignee: "maya",
    closedMinAgo: 70 * 1440,
    messages: [
      [
        "customer",
        "Sofia Lindqvist",
        70 * 1440 + 300,
        "Can documents be deleted automatically after 30 days?",
      ],
      [
        "agent",
        "maya",
        70 * 1440 + 100,
        "Yes: Settings → Data retention → 30 days.",
      ],
      ["event", "maya", 70 * 1440, "closed this conversation"],
    ],
  },
];

/** first replies sent earlier today: minutes ago, agent, minutes taken, target minutes */
const replyLogSeeds: [number, AgentId, number, number][] = [
  [35, "priya", 35, 60],
  [64, "jonah", 126, 240],
  [124, "tomas", 61, 240],
  [171, "priya", 89, 240],
  [118, "priya", 32, 240],
  [128, "tomas", 42, 240],
  [231, "jonah", 29, 240],
  [200, "maya", 40, 240],
  [146, "maya", 71, 60],
  [96, "jonah", 18, 60],
  [80, "tomas", 27, 1440],
  [52, "maya", 22, 240],
  [22, "jonah", 9, 60],
  [9, "tomas", 14, 240],
];

let messageCounter = 0;
const messageId = () => `m${++messageCounter}`;

function build(seed: ConversationSeed, now: number): Conversation {
  const messages: Message[] = seed.messages.map(
    ([kind, author, minutesAgo, body, attachments]) => ({
      id: messageId(),
      kind,
      author,
      at: now - minutesAgo * MINUTE,
      body,
      attachments,
    }),
  );
  const lastAgent = messages.findLast((message) => message.kind === "agent");
  const firstWaiting = messages.find(
    (message) =>
      message.kind === "customer" && (!lastAgent || message.at > lastAgent.at),
  );
  const firstCustomer = messages.find((message) => message.kind === "customer");
  const beforeReply = lastAgent
    ? messages.find(
        (message) => message.kind === "customer" && message.at < lastAgent.at,
      )
    : undefined;

  return {
    id: `c-${seed.number}`,
    number: seed.number,
    customerId: seed.customerId,
    subject: seed.subject,
    channel: seed.channel,
    status: seed.status,
    priority: seed.priority,
    tags: seed.tags,
    assignee: seed.assignee,
    waitingSince:
      seed.status === "open" && firstWaiting ? firstWaiting.at : null,
    repliedAt: lastAgent ? lastAgent.at : null,
    replyTook: lastAgent && beforeReply ? lastAgent.at - beforeReply.at : null,
    snoozedUntil:
      seed.status === "snoozed" ? snoozeTime(seed.snoozeFor, now) : null,
    closedAt:
      seed.status === "closed" && seed.closedMinAgo !== undefined
        ? now - seed.closedMinAgo * MINUTE
        : null,
    createdAt: firstCustomer ? firstCustomer.at : now,
    unread: seed.unread ?? false,
    messages,
  };
}

/** this afternoon at 2 PM (or three hours from now, if it's later), or next Monday at 9 AM */
export function snoozeTime(
  kind: "this-afternoon" | "monday" | undefined,
  now: number,
): number {
  const date = new Date(now);
  if (kind === "monday") {
    const days = (8 - date.getDay()) % 7 || 7;
    date.setDate(date.getDate() + days);
    date.setHours(9, 0, 0, 0);
    return date.getTime();
  }
  date.setHours(14, 0, 0, 0);
  return date.getTime() > now + 30 * MINUTE ? date.getTime() : now + 3 * HOUR;
}

export function seedConversations(now: number): Conversation[] {
  messageCounter = 0;
  return conversationSeeds.map((seed) => build(seed, now));
}

export function seedReplyLog(now: number): ReplyLog[] {
  return replyLogSeeds.map(([minutesAgo, agent, tookMin, targetMin]) => ({
    at: now - minutesAgo * MINUTE,
    agent,
    tookMin,
    withinTarget: tookMin <= targetMin,
  }));
}

// live arrivals: new conversations and customer replies

export type Arrival =
  | {
      kind: "new";
      number: number;
      customerId: string;
      subject: string;
      channel: Channel;
      priority: Priority;
      tags: string[];
      messages: string[];
    }
  | { kind: "reply"; conversationId: string; body: string };

export const ARRIVALS: Arrival[] = [
  {
    kind: "new",
    number: 1057,
    customerId: "meridian",
    subject: "Parse jobs stuck in “queued” for 20+ minutes",
    channel: "email",
    priority: "urgent",
    tags: ["timeouts"],
    messages: [
      "Hi,\n\nSince about 20 minutes ago every job we submit sits in `queued` and never starts. Status page says all systems operational. Example job: `job_7Rk2mVv0Pq`.\n\nWe process freight manifests in real time, so trucks are waiting at the dock.\n\nJo Lindgren",
    ],
  },
  {
    kind: "reply",
    conversationId: "c-1043",
    body: "Thanks Priya, the refresh worked for our admins.\n\nOne more question: can we enforce SSO for every user, or is it opt-in per user?\n\nRafael",
  },
  {
    kind: "new",
    number: 1058,
    customerId: "larkspur",
    subject: "Can results come back as CSV?",
    channel: "chat",
    priority: "normal",
    tags: ["feature-request"],
    messages: [
      "hi! is there a way to get results as CSV instead of JSON? our payroll import only takes CSV",
    ],
  },
  {
    kind: "new",
    number: 1059,
    customerId: "tidewater",
    subject: "Change the email on my account",
    channel: "email",
    priority: "low",
    tags: [],
    messages: [
      "Hello,\n\nI’d like to move my account to iris@tidewaterbooks.ca. How do I change the login email?\n\nIris",
    ],
  },
];

export const DAY_MS = DAY;
