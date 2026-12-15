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
        "bg-vesper-background-primary border rounded-vesper-1 border-vesper-border-secondary text-vesper-text-secondary border-b-vesper-strong",
        "px-vesper-1 py-vesper-half inline-flex min-w-5 items-center justify-center",
        className,
      )}
    >
      {children}
    </Typography>
  );
}
