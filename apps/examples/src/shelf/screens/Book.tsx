import { Button } from "@tenstorrent/vesper/button";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Add, ArrowLeft, Ellipses, Trash } from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { ProgressBar } from "@tenstorrent/vesper/progress-bar";
import { addToast } from "@tenstorrent/vesper/toast";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import { ReadingCurve } from "../components/charts";
import {
  FormatIcon,
  HmReadout,
  paceLine,
  SectionTitle,
} from "../components/common";
import { Cover, GenreLabel } from "../components/Cover";
import { HeadphonesIcon, OpenBookIcon } from "../components/icons";
import { ShelfStrip } from "../components/YearShelf";
import { catalogById } from "../data/catalog";
import { FORMAT_LABEL, GENRES, type Book } from "../data/types";
import { daysBetween, formatDate, formatNight } from "../lib/dates";
import {
  amountLabel,
  clock,
  duration,
  lengthLabel,
  NBSP,
  percent,
  plural,
} from "../lib/format";
import { bookPace, finishDate, finishedIn } from "../lib/stats";
import { href } from "../router";
import { actions, useShelf } from "../store";
import { openDialog } from "../ui";
import { bookMenuItems } from "./Library";

export function BookScreen({ id }: { id: string }) {
  const state = useShelf();
  const book = state.books.find((b) => b.id === id);

  if (!book) {
    return (
      <div className="flex flex-col items-start gap-vesper-4 py-vesper-12">
        <Typography as="h1" variant="heading-lg">
          This book isn’t in your library
        </Typography>
        <Typography variant="copy-md" className="text-vesper-text-secondary">
          It may have been removed. Search the catalog to add it again.
        </Typography>
        <div className="flex gap-vesper-2">
          <Button onClick={() => openDialog({ kind: "add" })}>Add book</Button>
          <Button as="a" href={href.library()} variant="tertiary">
            Open library
          </Button>
        </div>
      </div>
    );
  }

  const audio = book.format === "audio";
  const sessions = state.sessions
    .filter((s) => s.bookId === book.id)
    .toSorted((a, b) => (a.date < b.date ? 1 : -1));
  const notes = state.notes.filter((n) => n.bookId === book.id);
  const entry = catalogById.get(book.catalogId);
  const nights = new Set(sessions.map((s) => s.date)).size;
  const minutes = sessions.reduce((sum, s) => sum + s.minutes, 0);
  const pace = bookPace(book, state.sessions);
  const infrequent = !!pace?.nightsLeft && pace.share < 0.55;
  const backTab = book.status;

  const facts: [string, string][] = [
    ["Format", FORMAT_LABEL[book.format]],
    ["Published", entry ? String(entry.year) : "—"],
    ["Added", formatDate(book.addedAt, true)],
  ];
  if (book.startedAt) facts.push(["Started", formatDate(book.startedAt, true)]);
  if (book.finishedAt)
    facts.push(["Finished", formatDate(book.finishedAt, true)]);
  if (sessions.length)
    facts.push([
      audio ? "Time listening" : "Time reading",
      `${duration(minutes)}${audio ? " at 1.25×" : ""}`,
    ]);

  return (
    <article className="flex flex-col gap-vesper-8">
      <Typography
        as="a"
        href={href.library(backTab)}
        variant="label-md"
        className="focus-ring inline-flex min-h-vesper-8 items-center gap-vesper-2 self-start rounded-vesper-half text-vesper-text-secondary hover:text-vesper-text-primary"
      >
        <ArrowLeft width={16} height={16} />
        Library
      </Typography>

      <header className="flex items-start gap-vesper-4">
        <div className="flex min-w-0 flex-1 flex-col gap-vesper-2">
          <Title book={book} />
        </div>
        <Cover book={book} size="md" className="!w-[72px] lg:hidden" />
        <Menu
          as={IconButton}
          variant="ghost"
          icon={<Ellipses width={20} height={20} />}
          aria-label="Book actions"
          align="end"
          width={220}
          items={bookMenuItems(book)}
        />
      </header>

      <div className="grid grid-cols-1 gap-vesper-10 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-vesper-16">
        {/* left: the book as an object, and its facts */}
        <div className="flex flex-col gap-vesper-8 max-lg:hidden">
          <Cover book={book} size="lg" className="!w-full" />
          <dl className="m-0 grid h-fit grid-cols-[max-content_1fr] gap-x-vesper-4 gap-y-vesper-2">
            {facts.map(([k, v]) => (
              <div key={k} className="contents">
                <Typography
                  as="dt"
                  variant="label-sm"
                  className="text-vesper-text-tertiary"
                >
                  {k}
                </Typography>
                <Typography
                  as="dd"
                  variant="label-sm"
                  className="m-0 tabular-nums"
                >
                  {v}
                </Typography>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex min-w-0 flex-col gap-vesper-12">
          <div className="flex flex-col gap-vesper-6">
            {book.status === "reading" && (
              <div className="flex flex-col gap-vesper-4">
                <div className="flex flex-wrap items-end justify-between gap-x-vesper-6 gap-y-vesper-3">
                  {/* phones get one hero: the finish date, when it's the answer */}
                  <p
                    className={`m-0 flex items-baseline gap-vesper-2 tabular-nums ${infrequent ? "max-sm:hidden" : ""}`}
                  >
                    {audio ? (
                      <HmReadout minutes={book.position} variant="heading-xl" />
                    ) : (
                      <Typography as="span" variant="heading-xl">
                        {book.position}
                      </Typography>
                    )}
                    <Typography
                      as="span"
                      variant="heading-sm"
                      className="text-vesper-text-tertiary"
                    >
                      of{" "}
                      {audio
                        ? clock(book.length)
                        : `${book.length}${NBSP}pages`}
                    </Typography>
                  </p>
                  {pace?.nightsLeft ? (
                    <p className="m-0 flex items-baseline gap-vesper-2 tabular-nums">
                      <Typography as="span" variant="heading-xl">
                        {pace.share >= 0.55
                          ? pace.nightsLeft
                          : finishDate(pace.daysLeft!, true)}
                      </Typography>
                      <Typography
                        as="span"
                        variant="heading-sm"
                        className="text-vesper-text-tertiary"
                      >
                        {pace.share >= 0.55
                          ? `${pace.nightsLeft === 1 ? "night" : "nights"} left`
                          : `· ${pace.nightsLeft} ${audio ? "listening" : "reading"} nights`}
                      </Typography>
                    </p>
                  ) : null}
                </div>
                <ProgressBar
                  value={percent(book)}
                  className="progress-neutral"
                  aria-label={`${percent(book)}% read`}
                />
                <Typography
                  variant="copy-sm"
                  className="tabular-nums text-vesper-text-secondary"
                >
                  {infrequent && (
                    <span className="sm:hidden">
                      {audio
                        ? `At ${clock(book.position)} of ${clock(book.length)}`
                        : `Page ${book.position} of ${book.length}`}{" "}
                      ·{" "}
                    </span>
                  )}
                  {paceLine(book, pace)}
                </Typography>
              </div>
            )}

            {book.status === "finished" && book.finishedAt && (
              <FinishedPlace book={book} nights={nights} />
            )}

            {book.status === "want" && (
              <Typography
                variant="copy-md"
                className="text-vesper-text-secondary"
              >
                On your Want to read list since {formatDate(book.addedAt, true)}
                .
              </Typography>
            )}

            <div className="flex flex-wrap gap-vesper-2">
              {book.status === "reading" && (
                <Button
                  iconLeft={
                    audio ? (
                      <HeadphonesIcon width={16} height={16} />
                    ) : (
                      <OpenBookIcon width={16} height={16} />
                    )
                  }
                  onClick={() => openDialog({ kind: "log", bookId: book.id })}
                >
                  {audio ? "Log listening" : "Log reading"}
                </Button>
              )}
              {book.status !== "reading" && (
                <Button
                  variant={book.status === "finished" ? "tertiary" : "primary"}
                  onClick={() => {
                    const undo = actions.setStatus(book.id, "reading");
                    addToast({
                      content: `Started ${book.title}`,
                      timeout: 5000,
                      action: {
                        content: "Undo",
                        handler: undo,
                        altText: "Undo",
                      },
                    });
                  }}
                >
                  {book.status === "finished" ? "Read again" : "Start reading"}
                </Button>
              )}
              <Button
                variant="tertiary"
                onClick={() =>
                  openDialog({
                    kind: "note",
                    bookId: book.id,
                    noteKind: "quote",
                  })
                }
              >
                Save quote
              </Button>
            </div>
          </div>

          {sessions.length >= 2 && (
            <section
              aria-labelledby="curve-title"
              className="order-2 flex flex-col gap-vesper-4"
            >
              <SectionTitle
                id="curve-title"
                aside={
                  <Typography
                    as="span"
                    variant="label-sm"
                    className="tabular-nums text-vesper-text-tertiary"
                  >
                    {book.finishedAt
                      ? `over ${plural(nights, "night")}`
                      : `${plural(nights, "night")} so far`}
                  </Typography>
                }
              >
                {audio ? "How you listened" : "How you read it"}
              </SectionTitle>
              <ReadingCurve
                book={book}
                sessions={state.sessions}
                notes={state.notes}
                daysLeft={pace?.daysLeft}
              />
            </section>
          )}

          <section
            aria-labelledby="notes-title"
            className="order-1 flex flex-col gap-vesper-4"
          >
            <SectionTitle
              id="notes-title"
              aside={
                <Tooltip content="Write a note" delayDuration={300}>
                  <IconButton
                    variant="ghost"
                    size="sm"
                    icon={<Add width={16} height={16} />}
                    aria-label="Write a note"
                    onClick={() =>
                      openDialog({
                        kind: "note",
                        bookId: book.id,
                        noteKind: "note",
                      })
                    }
                  />
                </Tooltip>
              }
            >
              Quotes and notes
            </SectionTitle>
            {notes.length === 0 ? (
              <Typography
                variant="copy-sm"
                className="text-vesper-text-secondary"
              >
                Passages you save from this book will be kept here, with their
                page.
              </Typography>
            ) : (
              <ul className="m-0 flex list-none flex-col p-0">
                {notes.map((n) => (
                  <li
                    key={n.id}
                    className="reveal-host flex items-start gap-vesper-3 border-b border-vesper-border-tertiary py-vesper-5 first:pt-vesper-2 last:border-0"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-vesper-2">
                      <Typography
                        variant={n.kind === "quote" ? "copy-lg" : "copy-md"}
                        className={`max-w-[62ch] leading-vesper-normal ${n.kind === "note" ? "text-vesper-text-secondary" : ""}`}
                      >
                        {n.kind === "quote" ? `“${n.text}”` : n.text}
                      </Typography>
                      <Typography
                        variant="copy-xs"
                        className="tabular-nums text-vesper-text-tertiary"
                      >
                        {n.kind === "quote" ? "Quote" : "Note"}
                        {n.at !== undefined &&
                          ` · ${audio ? clock(n.at) : `page ${n.at}`}`}{" "}
                        · {formatDate(n.createdAt)}
                      </Typography>
                    </div>
                    <Tooltip content="Delete" delayDuration={300}>
                      <IconButton
                        className="reveal-on-hover"
                        variant="ghost"
                        size="sm"
                        icon={<Trash width={16} height={16} />}
                        aria-label={`Delete ${n.kind}`}
                        onClick={() => {
                          const undo = actions.removeNote(n.id);
                          addToast({
                            content:
                              n.kind === "quote"
                                ? "Quote deleted"
                                : "Note deleted",
                            timeout: 6000,
                            action: {
                              content: "Undo",
                              handler: undo,
                              altText: "Restore it",
                            },
                          });
                        }}
                      />
                    </Tooltip>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {sessions.length > 0 && (
            <section
              aria-labelledby="sessions-title"
              className="order-4 flex flex-col gap-vesper-4"
            >
              <SectionTitle id="sessions-title">Sessions</SectionTitle>
              <ul className="m-0 flex list-none flex-col p-0">
                {sessions.slice(0, 30).map((s) => (
                  <li
                    key={s.id}
                    className="reveal-host grid grid-cols-[minmax(0,1fr)_auto_2.5rem] items-center gap-x-vesper-4 border-b border-vesper-border-tertiary py-vesper-2 last:border-0 sm:grid-cols-[9rem_minmax(0,1fr)_auto_2.5rem]"
                  >
                    <Typography
                      as="span"
                      variant="copy-sm"
                      className="truncate"
                    >
                      {formatNight(s.date)}
                    </Typography>
                    <Typography
                      as="span"
                      variant="copy-sm"
                      className="truncate tabular-nums text-vesper-text-tertiary max-sm:hidden"
                    >
                      {audio
                        ? `${clock(s.from)} → ${clock(s.to)}`
                        : `p.${NBSP}${s.from} → ${s.to}`}
                    </Typography>
                    <Typography
                      as="span"
                      variant="copy-sm"
                      className="text-right tabular-nums text-vesper-text-secondary"
                    >
                      {amountLabel(book.format, s.to - s.from)}
                      <span className="text-vesper-text-tertiary">
                        {" "}
                        · {duration(s.minutes)}
                      </span>
                    </Typography>
                    <Tooltip content="Delete session" delayDuration={300}>
                      <IconButton
                        className="reveal-on-hover"
                        variant="ghost"
                        size="sm"
                        icon={<Trash width={14} height={14} />}
                        aria-label={`Delete session from ${formatDate(s.date)}`}
                        onClick={() => {
                          const undo = actions.removeSession(s.id);
                          addToast({
                            content: "Session deleted",
                            timeout: 6000,
                            action: {
                              content: "Undo",
                              handler: undo,
                              altText: "Restore the session",
                            },
                          });
                        }}
                      />
                    </Tooltip>
                  </li>
                ))}
              </ul>
              {sessions.length > 30 && (
                <Typography
                  variant="copy-xs"
                  className="text-vesper-text-tertiary"
                >
                  Showing the latest 30 of {sessions.length} sessions.
                </Typography>
              )}
            </section>
          )}
        </div>
      </div>
    </article>
  );
}

function Title({ book }: { book: Book }) {
  return (
    <>
      <Typography as="h1" variant="heading-lg">
        {book.title}
      </Typography>
      <Typography variant="copy-md" className="text-vesper-text-secondary">
        {book.author}
      </Typography>
      <span className="flex flex-wrap items-center gap-x-vesper-3 gap-y-vesper-1">
        <GenreLabel genre={book.genre} label={GENRES[book.genre].label} />
        <span className="flex items-center gap-vesper-1 lg:hidden">
          <FormatIcon format={book.format} />
          <Typography
            as="span"
            variant="label-sm"
            className="text-vesper-text-secondary"
          >
            {lengthLabel(book)}
          </Typography>
        </span>
      </span>
    </>
  );
}

/** a finished book's place on its year's shelf, between its neighbours */
function FinishedPlace({ book, nights }: { book: Book; nights: number }) {
  const state = useShelf();
  const year = Number(book.finishedAt!.slice(0, 4));
  const shelf = finishedIn(state.books, year);
  const index = shelf.findIndex((b) => b.id === book.id);
  const around = shelf.slice(Math.max(0, index - 7), index + 8);
  const days = book.startedAt
    ? Math.max(1, daysBetween(book.startedAt, book.finishedAt!) + 1)
    : null;
  return (
    <div className="flex flex-col gap-vesper-5">
      <div className="flex flex-col gap-vesper-2">
        <p className="m-0 flex items-baseline gap-vesper-2 tabular-nums">
          <Typography as="span" variant="heading-xl">
            Book {index + 1}
          </Typography>
          <Typography
            as="span"
            variant="heading-sm"
            className="text-vesper-text-tertiary"
          >
            of {shelf.length} in {year}
          </Typography>
        </p>
        <Typography
          variant="copy-sm"
          className="tabular-nums text-vesper-text-secondary"
        >
          Finished {formatDate(book.finishedAt!, true)}
          {days ? ` · ${plural(days, "day")} from first page to last` : ""}
          {nights
            ? ` · ${plural(nights, "night")} of ${book.format === "audio" ? "listening" : "reading"}`
            : ""}
        </Typography>
      </div>
      <ShelfStrip books={around} highlightId={book.id} />
    </div>
  );
}
