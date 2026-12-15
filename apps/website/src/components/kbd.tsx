import type { ReactNode } from "react";

import { Typography } from "@tenstorrent/vesper/typography";

import { cn } from "@/lib/tailwind/cn";

/** a key on the keyboard, eg. in a shortcut */
export function Kbd({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <Typography
      as="kbd"
      variant="label-xs-mono"
      className={cn(
        "rounded-vesper-1 border-vesper-border-secondary text-vesper-text-secondary",
        "px-vesper-1 inline-flex min-w-5 items-center justify-center border",
        className,
      )}
    >
      {children}
    </Typography>
  );
}
