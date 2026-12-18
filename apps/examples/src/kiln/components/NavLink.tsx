import type { ReactNode } from "react";

import { Typography } from "@tenstorrent/vesper/typography";

/** A plain sans navigation link, in secondary text that turns primary on hover. */
export function NavLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Typography
      as="a"
      href={href}
      variant="label-md"
      className="inline-flex min-h-vesper-8 items-center rounded-vesper-half text-vesper-text-secondary transition-colors duration-150 hover:text-vesper-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vesper-border-focus"
    >
      {children}
    </Typography>
  );
}
