import type { ComponentProps } from "react";

/*
 * Vesper's icon set has no play, keyboard, shuffle, speaker or metronome
 * glyphs, so these are drawn here to match its 24px, currentColor style.
 */

type IconProps = ComponentProps<"svg">;

const base = (props: IconProps): IconProps => ({
  viewBox: "0 0 24 24",
  fill: "currentColor",
  "aria-hidden": true,
  focusable: false,
  ...props,
});

export const PlayIcon = (props: IconProps) => (
  <svg {...base(props)}>
    <path d="M7 4.8v14.4a1 1 0 0 0 1.52.85l11.5-7.2a1 1 0 0 0 0-1.7L8.52 3.95A1 1 0 0 0 7 4.8Z" />
  </svg>
);

export const ShuffleIcon = (props: IconProps) => (
  <svg
    {...base(props)}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 7h3.5c4.5 0 6.5 10 11 10H21" />
    <path d="M3 17h3.5c1.8 0 3.1-1.6 4.2-3.6M13.3 9.6C14.4 8.1 15.6 7 17.5 7H21" />
    <path d="m18.5 4.5 2.5 2.5-2.5 2.5M18.5 14.5l2.5 2.5-2.5 2.5" />
  </svg>
);

export const KeyboardIcon = (props: IconProps) => (
  <svg
    {...base(props)}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.6}
    strokeLinecap="round"
  >
    <rect x="2.5" y="6" width="19" height="12" rx="2" />
    <path
      d="M6 9.5h.01M9 9.5h.01M12 9.5h.01M15 9.5h.01M18 9.5h.01M6.5 12.5h.01M17.5 12.5h.01M8.5 15h7"
      strokeWidth={2}
    />
  </svg>
);

export const SpeakerIcon = (props: IconProps) => (
  <svg
    {...base(props)}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.7}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" fill="currentColor" />
    <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
  </svg>
);

export const MetronomeIcon = (props: IconProps) => (
  <svg
    {...base(props)}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.7}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M9.5 3.5h5l4 17h-13l4-17Z" />
    <path d="M12 16 17 6.5M7.2 15.5h9.6" />
  </svg>
);
