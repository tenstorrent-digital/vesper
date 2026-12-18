export type Light = "low" | "medium" | "bright" | "direct";

/** Silhouette kinds. Several species can share one. */
export type Form =
  | "split"
  | "blades"
  | "trailing"
  | "fiddle"
  | "rubber"
  | "coins"
  | "oval"
  | "fern"
  | "cactus"
  | "rosette"
  | "zz"
  | "lily"
  | "orchid"
  | "pearls"
  | "grass"
  | "herb";

export type Species = {
  id: string;
  name: string;
  latin: string;
  form: Form;
  /** days between waterings at medium light, in a 15 cm pot, in spring */
  waterDays: number;
  /** days between feeds in the growing season */
  feedDays: number;
  repotMonths: number;
  /** the light it does best in, for the plant tag */
  likes: Light;
};

export const SPECIES: Species[] = [
  {
    id: "monstera",
    name: "Monstera",
    latin: "Monstera deliciosa",
    form: "split",
    waterDays: 8,
    feedDays: 28,
    repotMonths: 24,
    likes: "bright",
  },
  {
    id: "pothos",
    name: "Golden pothos",
    latin: "Epipremnum aureum",
    form: "trailing",
    waterDays: 7,
    feedDays: 28,
    repotMonths: 18,
    likes: "medium",
  },
  {
    id: "snake",
    name: "Snake plant",
    latin: "Dracaena trifasciata",
    form: "blades",
    waterDays: 16,
    feedDays: 56,
    repotMonths: 36,
    likes: "low",
  },
  {
    id: "fiddle",
    name: "Fiddle-leaf fig",
    latin: "Ficus lyrata",
    form: "fiddle",
    waterDays: 8,
    feedDays: 28,
    repotMonths: 24,
    likes: "bright",
  },
  {
    id: "rubber",
    name: "Rubber plant",
    latin: "Ficus elastica",
    form: "rubber",
    waterDays: 9,
    feedDays: 28,
    repotMonths: 24,
    likes: "bright",
  },
  {
    id: "pilea",
    name: "Chinese money plant",
    latin: "Pilea peperomioides",
    form: "coins",
    waterDays: 7,
    feedDays: 28,
    repotMonths: 12,
    likes: "bright",
  },
  {
    id: "calathea",
    name: "Calathea",
    latin: "Goeppertia orbifolia",
    form: "oval",
    waterDays: 5,
    feedDays: 28,
    repotMonths: 18,
    likes: "medium",
  },
  {
    id: "fern",
    name: "Boston fern",
    latin: "Nephrolepis exaltata",
    form: "fern",
    waterDays: 4,
    feedDays: 28,
    repotMonths: 18,
    likes: "medium",
  },
  {
    id: "cactus",
    name: "Cactus",
    latin: "Cereus peruvianus",
    form: "cactus",
    waterDays: 21,
    feedDays: 56,
    repotMonths: 36,
    likes: "direct",
  },
  {
    id: "aloe",
    name: "Aloe",
    latin: "Aloe vera",
    form: "rosette",
    waterDays: 18,
    feedDays: 56,
    repotMonths: 24,
    likes: "direct",
  },
  {
    id: "zz",
    name: "ZZ plant",
    latin: "Zamioculcas zamiifolia",
    form: "zz",
    waterDays: 16,
    feedDays: 56,
    repotMonths: 36,
    likes: "low",
  },
  {
    id: "lily",
    name: "Peace lily",
    latin: "Spathiphyllum wallisii",
    form: "lily",
    waterDays: 6,
    feedDays: 42,
    repotMonths: 18,
    likes: "medium",
  },
  {
    id: "orchid",
    name: "Moth orchid",
    latin: "Phalaenopsis",
    form: "orchid",
    waterDays: 9,
    feedDays: 21,
    repotMonths: 24,
    likes: "bright",
  },
  {
    id: "pearls",
    name: "String of pearls",
    latin: "Curio rowleyanus",
    form: "pearls",
    waterDays: 12,
    feedDays: 42,
    repotMonths: 24,
    likes: "bright",
  },
  {
    id: "spider",
    name: "Spider plant",
    latin: "Chlorophytum comosum",
    form: "grass",
    waterDays: 6,
    feedDays: 28,
    repotMonths: 18,
    likes: "medium",
  },
  {
    id: "basil",
    name: "Basil",
    latin: "Ocimum basilicum",
    form: "herb",
    waterDays: 2,
    feedDays: 14,
    repotMonths: 12,
    likes: "direct",
  },
];

const byId = new Map(SPECIES.map((species) => [species.id, species]));

export function speciesOf(id: string): Species {
  return byId.get(id) ?? SPECIES[0];
}

export const LIGHTS: {
  value: Light;
  label: string;
  short: string;
  help: string;
  /** how much longer (or shorter) the soil is damp */
  factor: number;
}[] = [
  {
    value: "low",
    label: "Low light",
    short: "Low",
    help: "Far from a window, or a north-facing one",
    factor: 1.3,
  },
  {
    value: "medium",
    label: "Medium light",
    short: "Medium",
    help: "A few steps from a bright window",
    factor: 1,
  },
  {
    value: "bright",
    label: "Bright light",
    short: "Bright",
    help: "Near a window, out of direct sun",
    factor: 0.9,
  },
  {
    value: "direct",
    label: "Direct sun",
    short: "Direct",
    help: "A few hours of sun on the leaves",
    factor: 0.75,
  },
];

export function lightOf(value: Light) {
  return LIGHTS.find((light) => light.value === value) ?? LIGHTS[1];
}
