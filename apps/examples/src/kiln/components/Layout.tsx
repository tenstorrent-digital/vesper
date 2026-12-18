import type { ReactNode } from "react";

import { Typography } from "@tenstorrent/vesper/typography";

/** Page-width wrapper shared by every section. */
export function Container({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`mx-auto w-full max-w-6xl px-vesper-5 sm:px-vesper-8 ${className}`}
    >
      {children}
    </div>
  );
}

/** A page section with the page's one vertical rhythm. */
export function Section({
  labelledBy,
  children,
  className = "",
}: {
  labelledBy: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={labelledBy}
      className={`py-vesper-16 lg:py-vesper-24 ${className}`}
    >
      {children}
    </section>
  );
}

/** A section title and an optional lede. */
export function SectionHeading({
  id,
  title,
  children,
  className = "",
}: {
  id: string;
  title: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex max-w-2xl flex-col gap-vesper-4 ${className}`}>
      <Typography
        as="h2"
        id={id}
        variant="heading-xl"
        className="type-fluid-section"
      >
        {title}
      </Typography>
      {children && (
        <Typography variant="copy-lg" className="text-vesper-text-secondary">
          {children}
        </Typography>
      )}
    </div>
  );
}
