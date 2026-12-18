import type { ComponentProps } from "react";

import { Warning } from "@tenstorrent/vesper/icons";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Notes } from "../model/types";

import { notePhrases } from "../model/format";

/** Host's mark: a table seen from above, with its four chairs. */
export function HostMark(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path d="M8.5 7h7L17 8.5v7L15.5 17h-7L7 15.5v-7Z" fill="currentColor" />
      <path
        d="M9 3h6v1.5H9V3Zm0 16.5h6V21H9v-1.5ZM3 9h1.5v6H3V9Zm16.5 0H21v6h-1.5V9Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** The party size, the first thing a host needs to seat anyone. */
export function PartySize({
  size,
  small = false,
}: {
  size: number;
  small?: boolean;
}) {
  return (
    <span
      aria-label={`Party of ${size}`}
      className={`bg-vesper-tint-neutral-200 rounded-vesper-2 inline-flex shrink-0 items-center justify-center ${
        small ? "size-vesper-8" : "size-vesper-10"
      }`}
    >
      <Typography
        as="span"
        aria-hidden
        variant={small ? "label-lg-bold" : "heading-sm"}
        className="tabular-nums"
      >
        {size}
      </Typography>
    </span>
  );
}

/** A party's notes on one line, the allergy first and in full weight. */
export function NotesLine({
  notes,
  className = "",
}: {
  notes: Notes;
  className?: string;
}) {
  const phrases = notePhrases(notes);
  if (!phrases.length) return null;
  return (
    <Typography
      variant="copy-xs"
      className={`text-vesper-text-tertiary min-w-0 ${className}`}
    >
      {phrases.map((phrase, i) => (
        <span key={phrase.text}>
          {i > 0 && " · "}
          {phrase.allergy ? (
            <Typography
              as="span"
              variant="copy-xs-bold"
              className="text-vesper-text-primary"
            >
              <Warning
                width={13}
                height={13}
                aria-hidden
                className="mr-vesper-1 inline-block align-[-2px]"
              />
              {phrase.text}
            </Typography>
          ) : (
            phrase.text
          )}
        </span>
      ))}
    </Typography>
  );
}

/** A section label inside a panel: small, mono, uppercase, quiet. */
export function GroupLabel({
  children,
  as = "h3",
  className = "",
}: {
  children: React.ReactNode;
  as?: "h2" | "h3" | "p";
  className?: string;
}) {
  return (
    <Typography
      as={as}
      variant="label-xs-mono"
      className={`text-vesper-text-tertiary uppercase ${className}`}
    >
      {children}
    </Typography>
  );
}
