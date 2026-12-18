import type { ReactNode } from "react";

import { ProgressBar } from "@tenstorrent/vesper/progress-bar";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Book } from "../data/types";

import { formatDate, relativeDays } from "../lib/dates";
import {
  clock,
  hoursMinutes,
  lengthLabel,
  NBSP,
  num,
  percent,
} from "../lib/format";
import {
  bookPace,
  finishDate,
  finishPhrase,
  rateLabel,
  rhythmLabel,
} from "../lib/stats";
import { href } from "../router";
import { useShelf } from "../store";
import { CurveSpark } from "./charts";
import { Cover } from "./Cover";
import { HeadphonesIcon, PaperbackIcon, TabletIcon } from "./icons";

export function PageHeader({
  title,
  facts,
  actions,
}: {
  title: ReactNode;
  facts?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-vesper-6 gap-y-vesper-4">
      <div className="flex min-w-0 flex-col gap-vesper-2">
        <Typography as="h1" variant="heading-lg">
          {title}
        </Typography>
        {facts && (
          <Typography
            variant="copy-sm"
            className="tabular-nums text-vesper-text-secondary"
          >
            {facts}
          </Typography>
        )}
      </div>
      {actions && (
        <div className="flex items-center gap-vesper-2">{actions}</div>
      )}
    </header>
  );
}

export function SectionTitle({
  children,
  aside,
  id,
}: {
  children: ReactNode;
  aside?: ReactNode;
  id?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-vesper-4">
      <Typography as="h2" id={id} variant="heading-sm">
        {children}
      </Typography>
      {aside}
    </div>
  );
}

/** "2 behind pace" is the exception and gets the warning color; ahead or on pace is plain text */
export function PaceClaim({ diff }: { diff: number }) {
  if (diff < 0)
    return (
      <span className="text-vesper-text-warning">
        {-diff} {diff === -1 ? "book" : "books"} behind pace
      </span>
    );
  return (
    <span className="text-vesper-text-primary">
      {diff > 0
        ? `${diff} ${diff === 1 ? "book" : "books"} ahead of pace`
        : "On pace"}
    </span>
  );
}

/** goal progress with a tick where an even pace would be today */
export function GoalBar({
  finished,
  goal,
  expected,
}: {
  finished: number;
  goal: number;
  expected: number;
}) {
  return (
    <div className="relative">
      <ProgressBar
        value={Math.min(100, (finished / goal) * 100)}
        size="sm"
        className="progress-neutral"
        aria-label={`${finished} of ${goal} books`}
      />
      <span
        aria-hidden="true"
        title="Where an even pace would be today"
        className="absolute -top-vesper-1 -bottom-vesper-1 w-[2px] rounded-[1px] bg-vesper-border-strong"
        style={{ left: `${Math.min(100, (expected / goal) * 100)}%` }}
      />
    </div>
  );
}

export function FormatIcon({
  format,
  size = 14,
}: {
  format: Book["format"];
  size?: number;
}) {
  const props = {
    width: size,
    height: size,
    className: "shrink-0 text-vesper-icon-tertiary",
  };
  if (format === "audio") return <HeadphonesIcon {...props} />;
  if (format === "ebook") return <TabletIcon {...props} />;
  return <PaperbackIcon {...props} />;
}

export function positionLabel(book: Book) {
  if (book.format === "audio")
    return `${clock(book.position)} of ${clock(book.length)}`;
  return `p. ${book.position} of ${book.length}`;
}

/** a book in a list: cover, title, author and format, then what matters for its shelf */
export function BookRow({
  book,
  trailing,
}: {
  book: Book;
  trailing?: ReactNode;
}) {
  const state = useShelf();
  const pace =
    book.status === "reading" ? bookPace(book, state.sessions) : null;
  const right =
    book.status === "reading" ? (
      <div className="flex w-20 flex-col items-end gap-vesper-2 sm:w-auto sm:flex-row sm:items-center sm:gap-vesper-5">
        <span className="max-md:hidden">
          <CurveSpark book={book} sessions={state.sessions} />
        </span>
        <div className="flex w-20 flex-col items-end gap-vesper-2 sm:w-64">
          <ProgressBar
            value={percent(book)}
            size="sm"
            className="progress-neutral"
            aria-label={`${percent(book)}% read`}
          />
          <Typography
            as="span"
            variant="copy-xs"
            className="text-right tabular-nums text-vesper-text-secondary"
          >
            <span className="whitespace-nowrap sm:hidden">
              {pace?.daysLeft
                ? `Ends ${finishDate(pace.daysLeft, true)}`
                : `${percent(book)}%`}
            </span>
            <span className="max-sm:hidden">{paceLine(book, pace)}</span>
          </Typography>
        </div>
      </div>
    ) : book.status === "finished" ? (
      <Typography
        as="span"
        variant="label-sm"
        className="whitespace-nowrap tabular-nums text-vesper-text-tertiary"
      >
        {formatDate(book.finishedAt!)}
      </Typography>
    ) : (
      <Typography
        as="span"
        variant="label-sm"
        className="whitespace-nowrap text-vesper-text-tertiary"
      >
        Added {relativeDays(book.addedAt)}
      </Typography>
    );
  return (
    <div className="relative flex items-center gap-vesper-2 border-b border-vesper-border-tertiary last:border-0">
      <a
        href={href.book(book.id)}
        className="focus-ring row-hover flex min-w-0 flex-1 items-center gap-vesper-3 rounded-vesper-2 px-vesper-2 py-vesper-3"
      >
        <Cover book={book} size="sm" />
        <span className="flex min-w-0 flex-1 flex-col gap-vesper-1">
          <Typography
            as="span"
            variant="copy-md-bold"
            className="line-clamp-2"
            title={book.title}
          >
            {book.title}
          </Typography>
          <span className="flex min-w-0 items-center gap-vesper-2">
            <FormatIcon format={book.format} />
            <Typography
              as="span"
              variant="copy-sm"
              className="truncate text-vesper-text-tertiary"
            >
              {book.author} · {lengthLabel(book)}
            </Typography>
          </span>
        </span>
        <span className="shrink-0">{right}</span>
      </a>
      {trailing}
    </div>
  );
}

/** a big audiobook position: numbers large, units one step down */
export function HmReadout({
  minutes,
  variant,
}: {
  minutes: number;
  variant: "display-sm" | "heading-xl";
}) {
  const { h, m } = hoursMinutes(minutes);
  const unit = "text-vesper-text-tertiary";
  const cls =
    variant === "display-sm"
      ? "[font-size:clamp(2.75rem,12vw,3.5rem)]"
      : undefined;
  return (
    <span className="inline-flex items-baseline gap-vesper-1">
      {h > 0 && (
        <>
          <Typography as="span" variant={variant} className={cls}>
            {h}
          </Typography>
          <Typography
            as="span"
            variant="heading-sm"
            className={`${unit} mr-vesper-2`}
          >
            h
          </Typography>
        </>
      )}
      <Typography as="span" variant={variant} className={cls}>
        {m}
      </Typography>
      <Typography as="span" variant="heading-sm" className={unit}>
        m
      </Typography>
    </span>
  );
}

/**
 * "183 pages to go at 14.6 a night · finish around Dec 17": the rate (and how
 * often you pick the book up, when it isn't most nights) stated so the date can be checked.
 */
export function paceLine(book: Book, pace: ReturnType<typeof bookPace>) {
  const audio = book.format === "audio";
  const remaining = Math.max(0, book.length - book.position);
  let line = audio
    ? `${clock(remaining)} to go`
    : `${num(remaining)}${NBSP}pages to go`;
  if (pace && pace.perNight > 0) {
    line += ` at ${rateLabel(pace.perNight, audio)} a night`;
    const rhythm = rhythmLabel(pace.share);
    if (rhythm) line += `, ${rhythm}`;
  }
  if (pace?.daysLeft)
    line += ` · ${audio ? "ends" : "finish"} ${finishPhrase(pace.daysLeft)}`;
  return line;
}
