import type { ReactNode } from "react";

import { ArrowDown, ArrowUp } from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";
import { Typography } from "@tenstorrent/vesper/typography";

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <header className="mb-vesper-6 flex flex-wrap items-end justify-between gap-vesper-4">
      <div className="flex min-w-0 flex-col gap-vesper-1">
        {eyebrow}
        <Typography as="h1" variant="heading-lg" className="text-balance">
          {title}
        </Typography>
        {description && (
          <Typography variant="copy-sm" className="text-vesper-text-tertiary">
            {description}
          </Typography>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-vesper-2">
          {actions}
        </div>
      )}
    </header>
  );
}

/** A titled Material surface. */
export function Panel({
  title,
  actions,
  children,
  className = "",
  bodyClassName = "p-vesper-4",
  as = "section",
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  as?: "section" | "div";
}) {
  return (
    <Material as={as} className={`flex min-w-0 flex-col ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-vesper-3 border-b border-vesper-border-tertiary px-vesper-4 py-vesper-3">
          {title && (
            <Typography as="h2" variant="heading-xs">
              {title}
            </Typography>
          )}
          {actions && (
            <div className="flex items-center gap-vesper-2">{actions}</div>
          )}
        </div>
      )}
      <div className={`min-w-0 flex-1 ${bodyClassName}`}>{children}</div>
    </Material>
  );
}

export function StatTile({
  label,
  value,
  unit,
  sub,
  children,
  href,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  sub?: ReactNode;
  children?: ReactNode;
  href?: string;
}) {
  const body = (
    <>
      <Typography
        as="span"
        variant="label-xs"
        className="text-vesper-text-tertiary"
      >
        {label}
      </Typography>
      <div className="flex items-baseline gap-vesper-1">
        <Typography as="span" variant="heading-xl" className="tabular-nums">
          {value}
        </Typography>
        {unit && (
          <Typography
            as="span"
            variant="label-md"
            className="text-vesper-text-tertiary"
          >
            {unit}
          </Typography>
        )}
      </div>
      {sub && (
        <Typography
          as="span"
          variant="copy-xs"
          className="text-vesper-text-secondary tabular-nums"
        >
          {sub}
        </Typography>
      )}
      {children && <div className="mt-auto pt-vesper-2">{children}</div>}
    </>
  );
  const className =
    "flex h-full min-w-0 flex-col gap-vesper-1 p-vesper-3 sm:p-vesper-4 no-underline";
  return href ? (
    <Material as="a" href={href} variant="interactive" className={className}>
      {body}
    </Material>
  ) : (
    <Material className={className}>{body}</Material>
  );
}

export type SortDir = "asc" | "desc";

/** A table header cell that sorts its column. */
export function SortableTh({
  label,
  sortKey,
  current,
  dir,
  onSort,
  align = "left",
}: {
  label: string;
  sortKey: string;
  current: string;
  dir: SortDir;
  onSort: (key: string) => void;
  align?: "left" | "right";
}) {
  const active = current === sortKey;
  const Icon = dir === "asc" ? ArrowUp : ArrowDown;
  const icon = (
    <Icon
      width={12}
      height={12}
      aria-hidden
      className={active ? "opacity-100" : "opacity-0"}
    />
  );
  return (
    <th
      scope="col"
      aria-sort={
        active ? (dir === "asc" ? "ascending" : "descending") : undefined
      }
      className={align === "right" ? "text-right" : undefined}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`-mx-vesper-1 inline-flex cursor-pointer items-center gap-vesper-1 rounded-vesper-1 px-vesper-1 font-[inherit] text-[length:inherit] hover:text-vesper-text-primary focus-visible:shadow-vesper-focus-ring focus-visible:outline-none ${
          active ? "text-vesper-text-primary" : "text-inherit"
        }`}
      >
        {align === "right" && icon}
        {label}
        {align !== "right" && icon}
      </button>
    </th>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-vesper-2 px-vesper-4 py-vesper-12 text-center">
      <Typography as="p" variant="heading-xs" className="text-balance">
        {title}
      </Typography>
      {children && (
        <Typography
          variant="copy-sm"
          className="max-w-md text-vesper-text-tertiary"
        >
          {children}
        </Typography>
      )}
      {action && <div className="mt-vesper-2">{action}</div>}
    </div>
  );
}

/** Two-column definition list for entity details. */
export function DetailList({ items }: { items: Array<[string, ReactNode]> }) {
  return (
    <dl className="grid grid-cols-[max-content_1fr] gap-x-vesper-6 gap-y-vesper-2">
      {items.map(([term, value]) => (
        <div key={term} className="contents">
          <Typography
            as="dt"
            variant="copy-sm"
            className="text-vesper-text-tertiary"
          >
            {term}
          </Typography>
          <Typography as="dd" variant="copy-sm" className="min-w-0 break-words">
            {value}
          </Typography>
        </div>
      ))}
    </dl>
  );
}
