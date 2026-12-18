import type { ComponentProps, ReactNode } from "react";

import { ArrowRight } from "@tenstorrent/vesper/icons";
import { Typography } from "@tenstorrent/vesper/typography";

import { type TrackId, trackById } from "../data/schedule";
import { type Speaker, initialsOf } from "../data/speakers";
import { linkProps } from "../lib/router";

/** Page container: one width and one gutter for every page. */
export function Container({ className = "", ...props }: ComponentProps<"div">) {
  return (
    <div
      className={`mx-auto w-full max-w-[80rem] px-vesper-4 md:px-vesper-8 ${className}`}
      {...props}
    />
  );
}

/** App page header: an h1 and one line of facts. */
export function PageHeader({
  title,
  facts,
  children,
}: {
  title: ReactNode;
  facts?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-vesper-6 pt-vesper-10 pb-vesper-8 md:flex-row md:items-end md:justify-between md:pt-vesper-16">
      <div className="flex flex-col gap-vesper-2">
        <Typography as="h1" variant="heading-xl" className="section-title">
          {title}
        </Typography>
        {facts && (
          <Typography variant="copy-md" className="text-vesper-text-secondary">
            {facts}
          </Typography>
        )}
      </div>
      {children}
    </header>
  );
}

export function TrackSwatch({ track }: { track?: TrackId }) {
  return (
    <span aria-hidden="true" className="track-swatch" data-track={track} />
  );
}

export function TrackName({ track }: { track?: TrackId }) {
  if (!track) return null;
  return (
    <span className="inline-flex items-center gap-vesper-1" data-track={track}>
      <TrackSwatch track={track} />
      {trackById[track].name}
    </span>
  );
}

const DIE_PX = { xs: 20, md: 40, lg: 64 } as const;
const PINS = [12, 17, 23, 28];

/**
 * A speaker's monogram, drawn as a chip package with pins on every edge and a
 * pin-1 dot in the chamfered corner, and tinted by their track. The app shows
 * it where a photo would go.
 */
export function SpeakerDie({
  speaker,
  size = "md",
}: {
  speaker: Speaker;
  size?: keyof typeof DIE_PX;
}) {
  const px = DIE_PX[size];
  const small = size === "xs";
  // at 20px, four pins a side turn into a gear; two read as a chip
  const pins = small ? [14, 26] : PINS;
  const pin = {
    stroke: "var(--track)",
    strokeWidth: small ? 3 : 1.5,
    strokeLinecap: small ? "butt" : "round",
  } as const;
  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 40 40"
      aria-hidden="true"
      className="flex-none"
      data-track={speaker.track}
    >
      {pins.map((p) => (
        <g key={p}>
          <line x1={p} y1="2.5" x2={p} y2="6" style={pin} />
          <line x1={p} y1="34" x2={p} y2="37.5" style={pin} />
          <line x1="2.5" y1={p} x2="6" y2={p} style={pin} />
          <line x1="34" y1={p} x2="37.5" y2={p} style={pin} />
        </g>
      ))}
      <path
        d="M10 6h22a2 2 0 0 1 2 2v24a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V10Z"
        style={{
          fill: "var(--track-fill)",
          stroke: "var(--track)",
          strokeWidth: 1,
        }}
      />
      <circle
        cx={small ? 12 : 10.5}
        cy={small ? 12 : 10.5}
        r={small ? 2.6 : 1.6}
        style={{ fill: "var(--track)" }}
      />
      {size !== "xs" && (
        <text
          x="20"
          y="21"
          textAnchor="middle"
          dominantBaseline="middle"
          style={{
            fill: "var(--vesper-color-text-primary)",
            fontFamily: "var(--vesper-font-mono)",
            fontSize: 10,
            fontWeight: 500,
            letterSpacing: "0.02em",
          }}
        >
          {initialsOf(speaker.name)}
        </text>
      )}
    </svg>
  );
}

/** Vesper has no bookmark icon. This one follows its 24px outline style. */
export function Bookmark({
  filled = false,
  ...props
}: ComponentProps<"svg"> & { filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        d="M6.5 3.75h11a.75.75 0 0 1 .75.75v15.6a.4.4 0 0 1-.64.32L12 16.25l-5.61 4.17a.4.4 0 0 1-.64-.32V4.5a.75.75 0 0 1 .75-.75Z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
        fill={filled ? "currentColor" : "none"}
      />
    </svg>
  );
}

/** Eyebrow-style group label, used sparingly. */
export function GroupLabel({
  as = "h3",
  children,
  className = "",
}: {
  as?: "h2" | "h3" | "h4" | "p" | "span";
  children: ReactNode;
  className?: string;
}) {
  return (
    <Typography
      as={as}
      variant="label-xs-mono"
      className={`uppercase text-vesper-text-tertiary ${className}`}
    >
      {children}
    </Typography>
  );
}

/** A sentence-case "go somewhere" link with an arrow, for secondary links. */
export function ArrowLink({
  href,
  children,
  className = "",
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Typography
      as="a"
      variant="label-md"
      className={`group inline-flex min-h-vesper-10 items-center gap-vesper-1 rounded-vesper-half text-vesper-text-link-default transition-colors duration-vesper-fast hover:text-vesper-text-link-hover focus-visible:shadow-vesper-focus-ring focus-visible:outline-none ${className}`}
      {...linkProps(href)}
    >
      {children}
      <ArrowRight
        width={16}
        height={16}
        className="transition-transform duration-vesper-fast group-hover:translate-x-0.5"
      />
    </Typography>
  );
}
