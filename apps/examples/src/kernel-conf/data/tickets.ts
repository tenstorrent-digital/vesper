export type TierId = "early" | "regular" | "student";

export interface Tier {
  id: TierId;
  name: string;
  price: number;
  total: number;
  sold: number;
  note: string;
}

export const TIERS: readonly Tier[] = [
  {
    id: "early",
    name: "Early bird",
    price: 349,
    total: 200,
    sold: 200,
    note: "Sold out in April. Seats from cancellations go to the waitlist in order.",
  },
  {
    id: "regular",
    name: "Regular",
    price: 549,
    total: 320,
    sold: 187,
    note: "On sale until September 10, or until it sells out.",
  },
  {
    id: "student",
    name: "Student",
    price: 149,
    total: 80,
    sold: 69,
    note: "For full-time students. Bring a student ID to check-in.",
  },
];

export const tierById = Object.fromEntries(
  TIERS.map((tier) => [tier.id, tier]),
) as Record<TierId, Tier>;

/** group discount on regular tickets */
export const GROUP_STEPS = [
  { min: 10, off: 0.2 },
  { min: 5, off: 0.15 },
] as const;

export const groupDiscount = (count: number) =>
  GROUP_STEPS.find((step) => count >= step.min)?.off ?? 0;

export const WAITLIST_AHEAD = 23;

const cad = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
  currencyDisplay: "narrowSymbol",
  maximumFractionDigits: 0,
});
const cadCents = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
  currencyDisplay: "narrowSymbol",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "$549" (whole dollars), or with cents when there are any */
export const money = (value: number) =>
  Number.isInteger(value) ? cad.format(value) : cadCents.format(value);

export interface Sponsor {
  name: string;
  tier: "Host" | "Gold" | "Community";
  blurb: string;
}

export const SPONSORS: readonly Sponsor[] = [
  {
    name: "Lattice Compute",
    tier: "Host",
    blurb: "Compilers for dataflow accelerators",
  },
  { name: "Northlake Silicon", tier: "Gold", blurb: "Inference chips" },
  {
    name: "Opal Systems",
    tier: "Gold",
    blurb: "Accelerator boards and servers",
  },
  { name: "Tessel AI", tier: "Gold", blurb: "Model serving" },
  { name: "Open Tensor Foundation", tier: "Community", blurb: "" },
  { name: "Ferrite Labs", tier: "Community", blurb: "" },
  { name: "Glasswing", tier: "Community", blurb: "" },
  { name: "Halyard", tier: "Community", blurb: "" },
  { name: "Quarry Research", tier: "Community", blurb: "" },
];

/** a tier is running low once 85% of it is sold; the same threshold everywhere */
export const RUNNING_LOW = 0.85;
