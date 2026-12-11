import type { ComponentProps } from "react";

import { Typography } from "@tenstorrent/vesper/typography";

/** Kiln's mark: a kiln arch with three trace lanes inside it. */
export function KilnMark(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        d="M4 21V11a8 8 0 0 1 16 0v10"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect
        x="8"
        y="11"
        width="8"
        height="2"
        rx="1"
        fill="var(--color-heat-1)"
      />
      <rect
        x="8"
        y="14.5"
        width="5.5"
        height="2"
        rx="1"
        fill="var(--color-heat-2)"
      />
      <rect
        x="8"
        y="18"
        width="3"
        height="2"
        rx="1"
        fill="var(--color-heat-3)"
      />
    </svg>
  );
}

export function KilnLogo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-vesper-2 ${className}`}>
      <KilnMark className="size-vesper-6 text-vesper-icon-primary" />
      <Typography as="span" variant="heading-sm" translate="no">
        kiln
      </Typography>
    </span>
  );
}
