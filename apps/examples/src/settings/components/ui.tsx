import type { ReactNode } from "react";

import { Material } from "@tenstorrent/vesper/material";
import { Typography } from "@tenstorrent/vesper/typography";

import { hueFor, initials } from "../lib/format";

export function PageHeader({
  title,
  facts,
  actions,
}: {
  title: string;
  facts: ReactNode;
  /** pass `null` to keep the action row's height when a state has no action */
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-vesper-4 sm:min-h-[4.75rem] sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 flex-col gap-vesper-2">
        <Typography as="h1" variant="heading-lg">
          {title}
        </Typography>
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          {facts}
        </Typography>
      </div>
      {actions !== undefined && (
        <div
          className={`${actions === null ? "hidden sm:flex" : "flex"} min-h-10 shrink-0 items-center gap-vesper-2`}
        >
          {actions}
        </div>
      )}
    </header>
  );
}

/** an outlined panel holding a plain table or list, used for every collection */
export function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <Material variant="outlined" className={`overflow-hidden ${className}`}>
      {children}
    </Material>
  );
}

/** a settings section with its title in a left column on wide screens */
export function SplitSection({
  id,
  title,
  facts,
  children,
}: {
  id?: string;
  title: string;
  facts?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-title` : undefined}
      className="grid gap-vesper-4 border-t border-vesper-border-tertiary py-vesper-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-vesper-12"
    >
      <div className="flex flex-col gap-vesper-1">
        <Typography
          as="h2"
          id={id ? `${id}-title` : undefined}
          variant="heading-sm"
        >
          {title}
        </Typography>
        {facts && (
          <Typography variant="copy-sm" className="text-vesper-text-secondary">
            {facts}
          </Typography>
        )}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** a full-width section: title row with optional actions, then content */
export function Section({
  title,
  facts,
  actions,
  children,
  className = "",
}: {
  title: string;
  facts?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`flex flex-col gap-vesper-4 ${className}`}>
      <div className="flex flex-wrap items-end justify-between gap-vesper-3">
        <div className="flex flex-col gap-vesper-1">
          <Typography as="h2" variant="heading-sm">
            {title}
          </Typography>
          {facts && (
            <Typography
              variant="copy-sm"
              className="text-vesper-text-secondary"
            >
              {facts}
            </Typography>
          )}
        </div>
        {actions && (
          <div className="flex items-center gap-vesper-2">{actions}</div>
        )}
      </div>
      {children}
    </section>
  );
}

export function Field({
  id,
  label,
  help,
  children,
}: {
  id: string;
  label: ReactNode;
  help?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-vesper-2">
      <Typography as="label" htmlFor={id} variant="label-sm">
        {label}
      </Typography>
      {children}
      {help && (
        <Typography
          id={`${id}-help`}
          variant="copy-xs"
          className="text-vesper-text-secondary"
        >
          {help}
        </Typography>
      )}
    </div>
  );
}

/** initials on a tint picked from the name, so people are recognizable at a glance */
export function Initials({
  name,
  size = "md",
}: {
  name: string;
  size?: "sm" | "md" | "lg";
}) {
  const hue = hueFor(name);
  const dims = { sm: "size-6", md: "size-8", lg: "size-16" }[size];
  return (
    <span
      aria-hidden="true"
      className={`${dims} inline-flex shrink-0 items-center justify-center rounded-full vesper-dark:[--initials-mix:42%]`}
      style={{
        background: `color-mix(in oklab, var(--vesper-color-${hue}-500) var(--initials-mix, 22%), var(--vesper-color-background-primary))`,
        boxShadow: `inset 0 0 0 1px color-mix(in oklab, var(--vesper-color-${hue}-500) 30%, transparent)`,
      }}
    >
      <Typography
        as="span"
        variant={
          size === "lg"
            ? "heading-sm"
            : size === "md"
              ? "label-xs-bold"
              : "label-xxs-bold"
        }
        className="text-vesper-text-primary"
      >
        {initials(name)}
      </Typography>
    </span>
  );
}

/** a label/value pair list */
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[max-content_1fr] gap-x-vesper-6 gap-y-vesper-3">
      {items.map(([k, v]) => (
        <div key={k} className="contents">
          <Typography
            as="dt"
            variant="copy-sm"
            className="text-vesper-text-tertiary"
          >
            {k}
          </Typography>
          <Typography as="dd" variant="copy-sm" className="m-0 tabular-nums">
            {v}
          </Typography>
        </div>
      ))}
    </dl>
  );
}

/** column headers for list rows on phones are hidden; this renders the small mono eyebrow */
export function Eyebrow({
  children,
  as = "p",
}: {
  children: ReactNode;
  as?: "p" | "h3";
}) {
  return (
    <Typography
      as={as}
      variant="label-xs-mono"
      className="uppercase text-vesper-text-tertiary"
    >
      {children}
    </Typography>
  );
}
