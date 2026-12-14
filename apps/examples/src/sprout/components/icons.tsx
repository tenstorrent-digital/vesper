import type { SVGProps } from "react";

/**
 * Icons Vesper doesn't have, drawn in its language: a 24×24 grid, 1.5-unit
 * lines, square ends, corners cut at 45°.
 */
type IconProps = SVGProps<SVGSVGElement>;

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  xmlns: "http://www.w3.org/2000/svg",
  "aria-hidden": true,
} as const;

const DROP = "M12 2.6L17.8 10L19.2 13.4V16.4L16 20.8H8L4.8 16.4V13.4L6.2 10Z";

export function Droplet(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path
        d={DROP}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

export function DropletSolid(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d={DROP} fill="currentColor" />
    </svg>
  );
}

export function Leaf(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path
        d="M4.2 19.8L4.2 12.6L8.4 6L14.4 3.6H20.4V9.6L18 15.6L11.4 19.8Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="miter"
      />
      <path
        d="M3 21L15 9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="square"
      />
    </svg>
  );
}

export function Sun(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path
        d="M10.2 7.6H13.8L16.4 10.2V13.8L13.8 16.4H10.2L7.6 13.8V10.2Z"
        fill="currentColor"
      />
      <path
        d="M12 2V4.6M12 19.4V22M2 12H4.6M19.4 12H22M4.9 4.9L6.7 6.7M17.3 17.3L19.1 19.1M4.9 19.1L6.7 17.3M17.3 6.7L19.1 4.9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="square"
      />
    </svg>
  );
}

/** Plant food: a scatter of granules. */
export function Granules(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path
        d="M7 3.5L10.5 7L7 10.5L3.5 7Z M16.5 6L19.5 9L16.5 12L13.5 9Z M10.5 13L14 16.5L10.5 20L7 16.5Z M18 16L20 18L18 20L16 18Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Repotting: a pot with an arrow up, into the next size. */
export function PotUp(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path
        d="M3.5 12.5H20.5V15H3.5Z M5 15.75H19L17.4 21.5H6.6Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="miter"
      />
      <path
        d="M12 9V2.75M8.75 5.75L12 2.5L15.25 5.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="square"
      />
    </svg>
  );
}

/** Notes in the journal. */
export function Pen(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path
        d="M15.5 4L20 8.5L8.5 20H4V15.5Z M13 6.5L17.5 11"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

/** Sprout's mark: a seedling. */
export function SproutMark(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path
        d="M12 21.5V12.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="square"
      />
      <path d="M11.4 13.2L3.6 11.4L2.4 6.6L4.8 4.8L9 6Z" fill="currentColor" />
      <path
        d="M12.6 11.6L13.8 5.4L18.6 2.4L21.6 3L21.6 7.8L18 11.4Z"
        fill="currentColor"
      />
    </svg>
  );
}
