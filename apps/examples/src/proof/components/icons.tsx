import type { ComponentProps } from "react";

// Vesper's icon set has no moon/thermometer/snowflake/bread glyphs, so the few
// Proof needs are drawn here in the same 24px, thin-line style.
export { ModeDark as Moon } from "@tenstorrent/vesper/icons";

type P = ComponentProps<"svg">;

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  xmlns: "http://www.w3.org/2000/svg",
};

export const Thermometer = (props: P) => (
  <svg {...base} {...props}>
    <path d="M10 13.5V5a2 2 0 1 1 4 0v8.5a4 4 0 1 1-4 0Z" />
    <path d="M12 9v6.5" />
    <circle cx="12" cy="16.5" r="1.4" fill="currentColor" />
  </svg>
);

export const Snowflake = (props: P) => (
  <svg {...base} {...props}>
    <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" />
    <path d="m9.5 4.5 2.5 2 2.5-2M9.5 19.5l2.5-2 2.5 2" />
  </svg>
);

/** Proof's mark: a scored boule */
export const Loaf = (props: P) => (
  <svg {...base} strokeWidth={1.5} {...props}>
    <path d="M3 15.5C3 10.25 7 6 12 6s9 4.25 9 9.5c0 1.4-1.1 2.5-2.5 2.5h-13A2.5 2.5 0 0 1 3 15.5Z" />
    <path d="M8 10.5c1.5 1.2 2.4 2.8 2.6 4.6M13.4 8.6c1.4 1 2.4 2.5 2.8 4.2" />
  </svg>
);
