import type { ComponentProps, ReactNode } from "react";

import { ArrowRight } from "@tenstorrent/vesper/icons";
import { Typography } from "@tenstorrent/vesper/typography";

import { Link } from "../lib/router";

/** a calm pulsing accent dot for something being measured right now */
export function LiveDot({ className = "" }: { className?: string }) {
  return (
    <span
      className={`live-dot relative inline-flex size-vesper-2 shrink-0 ${className}`}
      aria-hidden="true"
    >
      <span className="absolute inset-0 rounded-full bg-vesper-background-accent-base" />
    </span>
  );
}

/** the one link style for "go somewhere" actions: sans, accent, arrow */
export function ArrowLink({
  href,
  children,
  ...props
}: { href: string; children: ReactNode } & Omit<ComponentProps<"a">, "href">) {
  return (
    <Typography
      as={Link}
      href={href}
      variant="label-sm"
      className="focus-ring -my-vesper-2 inline-flex items-center gap-vesper-1 rounded-vesper-half py-vesper-2 whitespace-nowrap text-vesper-text-link-default no-underline hover:text-vesper-text-link-hover"
      {...props}
    >
      {children}
      <ArrowRight width={14} height={14} aria-hidden="true" />
    </Typography>
  );
}
