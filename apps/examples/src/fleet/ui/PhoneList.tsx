import type { ReactNode } from "react";

import { Material } from "@tenstorrent/vesper/material";

/** The phone layout for lists, a bordered box of two-line rows. */
export function PhoneList({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <Material
      as="ul"
      aria-label={label}
      className="m-0 list-none divide-y divide-vesper-border-tertiary overflow-hidden p-0"
    >
      {children}
    </Material>
  );
}

/**
 * A two-line row that's a link from edge to edge. The title is on the first
 * line and the one detail that matters most on the second, with a key number
 * on the right. The detail should truncate to one line (`block truncate`).
 */
export function PhoneRow({
  href,
  title,
  detail,
  trailing,
  className = "",
}: {
  href: string;
  title: ReactNode;
  detail: ReactNode;
  trailing?: ReactNode;
  className?: string;
}) {
  return (
    <li
      className={`fleet-item flex min-h-vesper-14 items-center gap-vesper-3 px-vesper-4 py-vesper-3 ${className}`}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-vesper-1">
        <a href={href} className="fleet-stretch min-w-0">
          {title}
        </a>
        <div className="min-w-0">{detail}</div>
      </div>
      {trailing !== undefined && (
        <div className="shrink-0 text-right">{trailing}</div>
      )}
    </li>
  );
}
