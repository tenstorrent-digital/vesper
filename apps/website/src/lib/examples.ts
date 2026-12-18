/** An example app from `apps/examples`, served at `/examples/<path>`. */
export interface Example {
  /** The path the example runs at under `/examples`, and its preview's file name */
  path: string;
  name: string;
  /** What the app does, in one plain sentence */
  description: string;
}

/**
 * The example apps in `apps/examples`, in the order the `/examples` page lists
 * them. Each has a preview in each theme at
 * `public/images/examples/<path>-{light,dark}.webp`
 */
export const EXAMPLES: Example[] = [
  {
    path: "fleet",
    name: "Fleet",
    description:
      "An operations console for an AI cluster of 32 servers: problems first, a rack map and node details.",
  },
  {
    path: "bench",
    name: "Bench",
    description:
      "Compare open-weight models: a leaderboard with confidence intervals, model pages and the quality-to-price frontier.",
  },
  {
    path: "playground",
    name: "Playground",
    description:
      "An LLM playground: streaming chat with stats for each response, sampling parameters, code view and compare.",
  },
  {
    path: "triage",
    name: "Triage",
    description:
      "A keyboard-first support inbox, sorted by the time left before each plan's reply target.",
  },
  {
    path: "settings",
    name: "Settings",
    description:
      "Account settings for an inference cloud: API keys, usage and billing, the team and alerts.",
  },
  {
    path: "host",
    name: "Host",
    description:
      "A restaurant host stand: the floor plan, the waitlist and reservations, and seating each party.",
  },
  {
    path: "sprout",
    name: "Sprout",
    description:
      "A plant care companion: what needs water today, logging with undo, and a schedule that follows the seasons.",
  },
  {
    path: "shelf",
    name: "Shelf",
    description:
      "A reading companion for the last minutes before sleep: log tonight's pages, and watch the year's shelf fill.",
  },
  {
    path: "proof",
    name: "Proof",
    description:
      "A sourdough bake planner: pick a formula, choose when the bread comes out, and follow the timed steps.",
  },
  {
    path: "pulse",
    name: "Pulse",
    description:
      "A drum machine for the browser: 16 steps, 8 synthesized tracks and a shortcut for everything.",
  },
  {
    path: "kiln",
    name: "Kiln",
    description:
      "A landing page for an open-source profiler for machine learning workloads on AI accelerators.",
  },
  {
    path: "kernel-conf",
    name: "Kernel Conf",
    description:
      "A conference site with the schedule drawn as a profiler trace, and a live mode for the two days of the event.",
  },
];
