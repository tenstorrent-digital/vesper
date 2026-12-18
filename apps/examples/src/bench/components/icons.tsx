import type { ComponentProps } from "react";

/* Vesper has no pin icon; these follow its 24px, angular, currentColor style */

export function Pin(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M8 2h8v1.5h-1.25v6.1l3.75 3.65V15H12.75v7h-1.5v-7H5.5v-1.75l3.75-3.65V3.5H8V2Zm2.75 1.5v6.73L7.3 13.5h9.4l-3.45-3.27V3.5h-2.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function PinSolid(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        d="M8 2h8v1.5h-1.25v6.1l3.75 3.65V15H12.75v7h-1.5v-7H5.5v-1.75l3.75-3.65V3.5H8V2Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** the Bench mark: a stepped frontier rising to the right */
export function BenchMark(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        d="M3 20h4v-5h5v-5h5V5h4"
        style={{
          stroke: "currentColor",
          strokeWidth: 2,
          strokeLinejoin: "miter",
        }}
      />
      <circle
        cx="7"
        cy="15"
        r="1.75"
        style={{ fill: "var(--vesper-color-icon-accent)" }}
      />
      <circle
        cx="12"
        cy="10"
        r="1.75"
        style={{ fill: "var(--vesper-color-icon-accent)" }}
      />
      <circle
        cx="17"
        cy="5"
        r="1.75"
        style={{ fill: "var(--vesper-color-icon-accent)" }}
      />
    </svg>
  );
}
