/** An example app, served by this zone at `/examples/<path>`. */
export interface Example {
  /** The folder in `src`, and the path the example runs at under `/examples` */
  path: string;
  name: string;
  /** The kind of screen, from the design skill's screen types */
  kind: string;
  /** What the app does, in one plain sentence */
  description: string;
  /** Built by an agent with only the design skill, or in the design lab, where the skill came from */
  origin: "skill" | "lab";
}

export const EXAMPLES: Example[] = [
  {
    path: "settings",
    name: "Settings",
    kind: "Settings",
    description:
      "Account settings for an inference cloud: API keys, usage and billing, the team and alerts.",
    origin: "skill",
  },
  {
    path: "sprout",
    name: "Sprout",
    kind: "Consumer app",
    description:
      "A plant care companion: what needs water today, logging with undo, and a schedule that follows the seasons.",
    origin: "skill",
  },
  {
    path: "shelf",
    name: "Shelf",
    kind: "Consumer app",
    description:
      "A reading companion for the last minutes before sleep: log tonight's pages, and watch the year's shelf fill.",
    origin: "skill",
  },
  {
    path: "kernel-conf",
    name: "Kernel Conf",
    kind: "Marketing site",
    description:
      "A conference site with the schedule drawn as a profiler trace, and a live mode for the two days of the event.",
    origin: "skill",
  },
  {
    path: "bench",
    name: "Bench",
    kind: "Dashboard",
    description:
      "Compare open-weight models: a leaderboard with confidence intervals, model pages and the quality-to-price frontier.",
    origin: "skill",
  },
  {
    path: "triage",
    name: "Triage",
    kind: "Workbench",
    description:
      "A keyboard-first support inbox, sorted by the time left before each plan's reply target.",
    origin: "skill",
  },
  {
    path: "host",
    name: "Host",
    kind: "Tablet app",
    description:
      "A restaurant host stand: the floor plan, the waitlist and reservations, and seating each party.",
    origin: "skill",
  },
  {
    path: "fleet",
    name: "Fleet",
    kind: "Console",
    description:
      "An operations console for an AI cluster of 32 servers: problems first, a rack map and node details.",
    origin: "lab",
  },
  {
    path: "playground",
    name: "Playground",
    kind: "Workbench",
    description:
      "An LLM playground: streaming chat with stats for each response, sampling parameters, code view and compare.",
    origin: "lab",
  },
  {
    path: "proof",
    name: "Proof",
    kind: "Consumer app",
    description:
      "A sourdough bake planner: pick a formula, choose when the bread comes out, and follow the timed steps.",
    origin: "lab",
  },
  {
    path: "kiln",
    name: "Kiln",
    kind: "Marketing page",
    description:
      "A landing page for an open-source profiler for machine learning workloads on AI accelerators.",
    origin: "lab",
  },
  {
    path: "pulse",
    name: "Pulse",
    kind: "Instrument",
    description:
      "A drum machine for the browser: 16 steps, 8 synthesized tracks and a shortcut for everything.",
    origin: "lab",
  },
];
