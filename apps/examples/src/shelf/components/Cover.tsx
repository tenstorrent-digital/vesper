import type { CSSProperties } from "react";

import { Typography } from "@tenstorrent/vesper/typography";

import type { Book, Genre } from "../data/types";

export const genreColor = (genre: Genre) => `var(--genre-${genre})`;

type CoverSize = "xs" | "sm" | "md" | "lg";

const WIDTH: Record<CoverSize, number> = { xs: 28, sm: 44, md: 112, lg: 176 };

/**
 * A type-only cover in the manner of a classic Penguin paperback: genre color
 * bands above and below a paper band carrying the title. Audiobooks are square.
 */
export function Cover({
  book,
  size,
  className = "",
  fluid = false,
}: {
  book: Pick<Book, "title" | "author" | "genre" | "format">;
  size: CoverSize;
  className?: string;
  /** fill the parent's width instead of a fixed width */
  fluid?: boolean;
}) {
  const square = book.format === "audio";
  const width = WIDTH[size];
  const showText = size === "md" || size === "lg";
  const style: CSSProperties = {
    width: fluid ? "100%" : width,
    aspectRatio: square ? "1 / 1" : "2 / 3",
    containerType: "inline-size",
  };
  const band = genreColor(book.genre);
  const small = size === "xs" || size === "sm";
  const bandFlex = square
    ? small
      ? "0 0 34%"
      : "0 0 26%"
    : small
      ? "0 0 36%"
      : "0 0 30%";
  return (
    <div
      aria-hidden="true"
      className={`relative flex shrink-0 flex-col overflow-hidden ${size === "xs" ? "rounded-[3px]" : "rounded-vesper-1"} ${className}`}
      style={style}
    >
      <div style={{ background: band, flex: bandFlex }} />
      <div
        className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[6cqw] overflow-hidden px-[9cqw] text-center"
        style={{ background: "var(--cover-paper)" }}
      >
        {showText && (
          <>
            <span
              className="line-clamp-3 font-medium"
              style={{
                color: "var(--cover-ink)",
                fontSize: size === "lg" ? "11cqw" : "10.5cqw",
                lineHeight: 1.08,
                letterSpacing: "-0.01em",
                textWrap: "balance",
              }}
            >
              {book.title}
            </span>
            <span
              className="line-clamp-1"
              style={{
                color: "var(--cover-ink-2)",
                fontSize: size === "lg" ? "6.4cqw" : "7.5cqw",
                lineHeight: 1.1,
              }}
            >
              {book.author}
            </span>
          </>
        )}
      </div>
      <div style={{ background: band, flex: bandFlex }} />
      {/* a hairline on top of the bands, so that the paper never melts into the page */}
      <span className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_var(--vesper-color-alpha-contrast-200)]" />
      {/* binding: a faint fold along the left edge of print books */}
      {!square && (
        <span
          className="pointer-events-none absolute inset-y-0 left-[4%] w-px"
          style={{ background: "var(--vesper-color-alpha-black-100)" }}
        />
      )}
    </div>
  );
}

export function GenreSwatch({ genre }: { genre: Genre }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-vesper-2 shrink-0 rounded-[2px]"
      style={{ background: genreColor(genre) }}
    />
  );
}

export function GenreLabel({ genre, label }: { genre: Genre; label: string }) {
  return (
    <span className="inline-flex items-center gap-vesper-2">
      <GenreSwatch genre={genre} />
      <Typography
        as="span"
        variant="copy-sm"
        className="text-vesper-text-secondary"
      >
        {label}
      </Typography>
    </span>
  );
}
