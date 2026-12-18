import { Button } from "@tenstorrent/vesper/button";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Search } from "@tenstorrent/vesper/icons";
import { ProgressBar } from "@tenstorrent/vesper/progress-bar";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { addToast } from "@tenstorrent/vesper/toast";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Book } from "../data/types";

import { NightsStrip } from "../components/charts";
import {
  FormatIcon,
  GoalBar,
  HmReadout,
  PaceClaim,
  PageHeader,
  paceLine,
  SectionTitle,
} from "../components/common";
import { Cover } from "../components/Cover";
import { HeadphonesIcon, OpenBookIcon } from "../components/icons";
import { ShelfStrip } from "../components/YearShelf";
import { CATALOG } from "../data/catalog";
import { formatNight, savedWhen, startOfToday, thisYear } from "../lib/dates";
import { clock, duration, NBSP, percent, plural } from "../lib/format";
import {
  bookPace,
  finishDate,
  finishedIn,
  yearForecast,
  freshYear,
  goalPace,
  nightsRead,
  streak,
} from "../lib/stats";
import { href } from "../router";
import { actions, hasGoal, useShelf } from "../store";
import { openDialog } from "../ui";

const FORMAT_NOUN = {
  paper: "Paperback",
  ebook: "Ebook",
  audio: "Audiobook",
} as const;
const longDay = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  month: "long",
  day: "numeric",
});

const textLink =
  "focus-ring inline-flex min-h-vesper-10 items-center rounded-vesper-half text-vesper-text-secondary hover:text-vesper-text-primary";

export function ReadingScreen({ focusId }: { focusId: string | null }) {
  const state = useShelf();
  const reading = state.books
    .filter((b) => b.status === "reading")
    .toSorted((a, b) =>
      (a.lastReadAt ?? a.addedAt) < (b.lastReadAt ?? b.addedAt) ? 1 : -1,
    );
  const hero = reading.find((b) => b.id === focusId) ?? reading[0];
  const others = reading.filter((b) => b !== hero);
  const year = thisYear();
  const finishedBooks = finishedIn(state.books, year);
  const finished = finishedBooks.length;
  const pace = goalPace(state.goal, finished);
  const fresh = freshYear(state, year);
  const goalSet = hasGoal(state);
  const run = streak(state.sessions);
  const nights = nightsRead(state.sessions);

  return (
    <div className="flex flex-col gap-vesper-8 lg:gap-vesper-12">
      <PageHeader
        title="Reading"
        facts={
          <>
            <span className="max-lg:hidden">
              {longDay.format(startOfToday())}
            </span>
            {/* phones: tonight and the year, on the first screen */}
            <span className="lg:hidden">
              {fresh || !goalSet ? (
                longDay.format(startOfToday())
              ) : (
                <>
                  {finished} of {state.goal} books this year
                  {pace.diff < 0 && pace.left > 0 && (
                    <>
                      {" · "}
                      <PaceClaim diff={pace.diff} />
                    </>
                  )}
                </>
              )}
            </span>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-vesper-12 lg:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[auto_1fr] lg:gap-x-vesper-16">
        <div className="flex min-w-0 flex-col gap-vesper-12 lg:col-start-1 lg:row-start-1">
          {hero ? <Hero book={hero} /> : <NothingInProgress />}
        </div>

        {hero && finished > 0 && (
          <section
            aria-labelledby="strip-title"
            className="flex min-w-0 flex-col gap-vesper-4 max-lg:order-last lg:col-start-1 lg:row-start-2"
          >
            <SectionTitle
              id="strip-title"
              aside={
                <Typography
                  as="a"
                  href={href.year()}
                  variant="label-sm"
                  className={textLink}
                >
                  Your {year}
                </Typography>
              }
            >
              Latest on the shelf
            </SectionTitle>
            <ShelfStrip
              books={finishedBooks.slice(-14)}
              slots={pace.left}
              behind={pace.behind}
            />
          </section>
        )}

        <aside className="flex flex-col gap-vesper-10 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <section
            aria-labelledby="nights-title"
            className="flex flex-col gap-vesper-4"
          >
            <SectionTitle id="nights-title">
              {run.count ? `${plural(run.count, "night")} in a row` : "Nights"}
            </SectionTitle>
            <NightsStrip nights={nights} />
            <Typography
              variant="copy-sm"
              className="text-vesper-text-secondary"
            >
              {run.tonight
                ? "Tonight is logged."
                : run.count
                  ? `Read tonight to make it ${run.count + 1}.`
                  : "Log tonight to start a streak."}
            </Typography>
          </section>

          <section
            aria-labelledby="goal-title"
            className="flex flex-col gap-vesper-3"
          >
            <SectionTitle
              id="goal-title"
              aside={
                <Typography
                  as="a"
                  href={href.year()}
                  variant="label-sm"
                  className={textLink}
                >
                  Year
                </Typography>
              }
            >
              {year} goal
            </SectionTitle>
            {!goalSet ? (
              <div className="flex flex-col items-start gap-vesper-3">
                <Typography
                  variant="copy-sm"
                  className="text-vesper-text-secondary"
                >
                  {finished
                    ? `${plural(finished, "book")} finished, no goal yet.`
                    : "No goal yet."}
                </Typography>
                <Button
                  variant="tertiary"
                  onClick={() => openDialog({ kind: "goal" })}
                >
                  Set a goal
                </Button>
              </div>
            ) : (
              <>
                <p className="m-0 tabular-nums">
                  <Typography as="span" variant="heading-md">
                    {finished}
                  </Typography>
                  <Typography
                    as="span"
                    variant="label-md"
                    className="ml-vesper-1 text-vesper-text-tertiary"
                  >
                    of {state.goal} books
                  </Typography>
                </p>
                {!fresh && (
                  <GoalBar
                    finished={finished}
                    goal={state.goal}
                    expected={pace.expected}
                  />
                )}
                <Typography
                  variant="copy-sm"
                  className="tabular-nums text-vesper-text-secondary"
                >
                  {pace.left === 0 ? (
                    "Goal reached."
                  ) : fresh ? (
                    `Pace counts from your first night.`
                  ) : (
                    <>
                      <PaceClaim diff={pace.diff} /> · on course for{" "}
                      {yearForecast(state)} by Dec 31
                    </>
                  )}
                </Typography>
              </>
            )}
          </section>

          {others.length > 0 && (
            <section
              aria-labelledby="also-title"
              className="flex flex-col gap-vesper-2"
            >
              <SectionTitle id="also-title">Also reading</SectionTitle>
              <ul className="m-0 flex list-none flex-col p-0">
                {others.map((b) => (
                  <li
                    key={b.id}
                    className="flex items-center gap-vesper-1 border-b border-vesper-border-tertiary last:border-0"
                  >
                    <a
                      href={`#/?book=${encodeURIComponent(b.id)}`}
                      className="focus-ring row-hover -ml-vesper-2 flex min-w-0 flex-1 items-center gap-vesper-3 rounded-vesper-2 px-vesper-2 py-vesper-3"
                    >
                      <Cover book={b} size="xs" />
                      <span className="flex min-w-0 flex-1 flex-col gap-vesper-1">
                        <Typography
                          as="span"
                          variant="copy-sm-bold"
                          className="truncate"
                        >
                          {b.title}
                        </Typography>
                        <span className="flex items-center gap-vesper-2">
                          <FormatIcon format={b.format} size={12} />
                          <Typography
                            as="span"
                            variant="copy-xs"
                            className="tabular-nums text-vesper-text-tertiary"
                          >
                            {b.format === "audio"
                              ? `${clock(b.position)} of ${clock(b.length)}`
                              : `p.${NBSP}${b.position} of ${b.length}`}
                            {" · "}
                            {percent(b)}%
                            {(() => {
                              const p = bookPace(b, state.sessions);
                              return p?.daysLeft
                                ? ` · ends ${finishDate(p.daysLeft, true)}`
                                : "";
                            })()}
                          </Typography>
                        </span>
                      </span>
                    </a>
                    <Tooltip
                      content={
                        b.format === "audio" ? "Log listening" : "Log reading"
                      }
                      delayDuration={300}
                    >
                      <IconButton
                        variant="ghost"
                        size="md"
                        icon={
                          b.format === "audio" ? (
                            <HeadphonesIcon width={18} height={18} />
                          ) : (
                            <OpenBookIcon width={18} height={18} />
                          )
                        }
                        aria-label={`${b.format === "audio" ? "Log listening" : "Log reading"} for ${b.title}`}
                        onClick={() =>
                          openDialog({ kind: "log", bookId: b.id })
                        }
                      />
                    </Tooltip>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

function Hero({ book }: { book: Book }) {
  const state = useShelf();
  const audio = book.format === "audio";
  const pace = bookPace(book, state.sessions);
  const infrequent = !!pace?.nightsLeft && pace.share < 0.55;
  const lastSession = state.sessions
    .filter((s) => s.bookId === book.id)
    .toSorted((a, b) => (a.date < b.date ? 1 : -1))[0];
  const quote = state.notes.find(
    (n) => n.bookId === book.id && n.kind === "quote",
  );

  return (
    <section
      aria-labelledby="hero-title"
      className="flex flex-col gap-vesper-10"
    >
      <div className="flex flex-col gap-vesper-6 sm:flex-row sm:items-start sm:gap-vesper-8">
        <a
          href={href.book(book.id)}
          className="focus-ring pressable hidden self-start rounded-vesper-1 sm:block"
          aria-label={`${book.title} details`}
        >
          <Cover book={book} size="lg" />
        </a>
        <div className="flex min-w-0 flex-1 flex-col gap-vesper-6">
          <div className="flex items-start gap-vesper-4">
            <a
              href={href.book(book.id)}
              className="focus-ring pressable shrink-0 rounded-vesper-1 sm:hidden"
              aria-label={`${book.title} details`}
            >
              <Cover book={book} size="md" className="!w-[84px]" />
            </a>
            <div className="flex min-w-0 flex-col gap-vesper-2">
              <Typography as="h2" id="hero-title" variant="heading-md">
                <a
                  href={href.book(book.id)}
                  className="focus-ring rounded-vesper-half hover:underline hover:decoration-vesper-border-secondary hover:underline-offset-4"
                >
                  {book.title}
                </a>
              </Typography>
              <Typography
                variant="copy-md"
                className="text-vesper-text-secondary"
              >
                {book.author}
              </Typography>
              {lastSession && (
                <Typography
                  variant="copy-sm"
                  className="text-vesper-text-tertiary"
                >
                  {FORMAT_NOUN[book.format]} · {formatNight(lastSession.date)},{" "}
                  {audio
                    ? duration(lastSession.to - lastSession.from)
                    : plural(lastSession.to - lastSession.from, "page")}
                </Typography>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-vesper-4">
            <div className="flex flex-wrap items-end justify-between gap-x-vesper-6 gap-y-vesper-4">
              {/* phones get one hero: the finish date, when it's the answer */}
              <div
                className={`flex flex-col gap-vesper-2 ${infrequent ? "max-sm:hidden" : ""}`}
              >
                <Typography
                  variant="label-sm"
                  className="text-vesper-text-tertiary"
                >
                  {audio ? "Listened" : "On page"}
                </Typography>
                <p className="m-0 flex flex-wrap items-baseline gap-x-vesper-2 tabular-nums">
                  {audio ? (
                    <HmReadout minutes={book.position} variant="display-sm" />
                  ) : (
                    <Typography
                      as="span"
                      variant="display-sm"
                      className="[font-size:clamp(2.75rem,12vw,3.5rem)]"
                    >
                      {book.position}
                    </Typography>
                  )}
                  <Typography
                    as="span"
                    variant="heading-sm"
                    className="text-vesper-text-tertiary"
                  >
                    of{" "}
                    {audio ? clock(book.length) : `${book.length}${NBSP}pages`}
                  </Typography>
                </p>
              </div>
              {pace?.nightsLeft ? (
                <div className="flex flex-col gap-vesper-2 sm:items-end sm:text-right">
                  {pace.share >= 0.55 ? (
                    <p className="m-0 flex items-baseline gap-vesper-2 tabular-nums">
                      <Typography
                        as="span"
                        variant="heading-lg"
                        className="font-light"
                      >
                        {pace.nightsLeft}
                      </Typography>
                      <Typography
                        as="span"
                        variant="heading-sm"
                        className="text-vesper-text-tertiary"
                      >
                        {pace.nightsLeft === 1 ? "night" : "nights"} left
                      </Typography>
                    </p>
                  ) : (
                    // picked up now and then: the date is the answer, the nights are its unit
                    <p className="m-0 flex flex-col gap-vesper-1 tabular-nums sm:items-end">
                      <Typography
                        as="span"
                        variant="heading-lg"
                        className="font-light"
                      >
                        {finishDate(pace.daysLeft!, true)}
                      </Typography>
                      <Typography
                        as="span"
                        variant="copy-sm"
                        className="text-vesper-text-tertiary"
                      >
                        {pace.nightsLeft} {audio ? "listening" : "reading"}{" "}
                        {pace.nightsLeft === 1 ? "night" : "nights"} left
                      </Typography>
                    </p>
                  )}
                </div>
              ) : null}
            </div>
            <ProgressBar
              value={percent(book)}
              size="md"
              className="progress-neutral"
              aria-label={`${percent(book)}% of ${book.title}`}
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

          <div className="hidden flex-wrap gap-vesper-2 lg:flex">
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
            <Button
              variant="tertiary"
              onClick={() =>
                openDialog({ kind: "note", bookId: book.id, noteKind: "quote" })
              }
            >
              Save quote
            </Button>
          </div>
        </div>
      </div>

      {quote && (
        <figure className="m-0 flex flex-col gap-vesper-3 border-l-2 border-vesper-border-secondary pl-vesper-5">
          <Typography
            as="blockquote"
            variant="copy-lg"
            className="m-0 max-w-[60ch] leading-vesper-normal text-vesper-text-primary max-sm:line-clamp-4"
          >
            “{quote.text}”
          </Typography>
          <Typography
            as="figcaption"
            variant="copy-sm"
            className="text-vesper-text-tertiary"
          >
            Saved {savedWhen(quote.createdAt)}
            {quote.at !== undefined &&
              `, ${audio ? clock(quote.at) : `page ${quote.at}`}`}
          </Typography>
        </figure>
      )}

      {/* phones: the main action stays under the thumb, above the tab bar */}
      <div className="fixed inset-x-0 bottom-[var(--tabbar-height)] z-10 flex gap-vesper-2 border-t border-vesper-border-tertiary bg-vesper-background-primary px-vesper-4 py-vesper-3 lg:hidden">
        <Button
          className="flex-1"
          size="lg"
          iconLeft={
            audio ? (
              <HeadphonesIcon width={18} height={18} />
            ) : (
              <OpenBookIcon width={18} height={18} />
            )
          }
          onClick={() => openDialog({ kind: "log", bookId: book.id })}
        >
          {audio ? "Log listening" : "Log reading"}
        </Button>
        <Button
          size="lg"
          variant="tertiary"
          onClick={() =>
            openDialog({ kind: "note", bookId: book.id, noteKind: "quote" })
          }
        >
          Save quote
        </Button>
      </div>
    </section>
  );
}

function NothingInProgress() {
  const state = useShelf();
  const want = state.books.filter((b) => b.status === "want").slice(0, 3);
  const year = thisYear();
  const finished = finishedIn(state.books, year);
  const empty = state.books.length === 0;
  const suggestions = want.length
    ? []
    : CATALOG.filter((e) =>
        [
          "piranesi",
          "stoner",
          "project-hail-mary",
          "braiding-sweetgrass",
        ].includes(e.id),
      );
  const rowClass =
    "focus-ring row-hover -mx-vesper-2 flex w-[calc(100%+var(--vesper-spacing-4))] items-center gap-vesper-3 rounded-vesper-2 px-vesper-2 py-vesper-3 text-left";
  return (
    <section
      aria-labelledby="empty-title"
      className="flex flex-col gap-vesper-10"
    >
      <div className="flex flex-col gap-vesper-4">
        <Typography as="h2" id="empty-title" variant="heading-md">
          {empty ? "What are you reading now?" : "Nothing in progress"}
        </Typography>
        {/* the search opens the catalog, already filtering */}
        <TextInput
          type="search"
          size="lg"
          aria-label="Find the book you’re reading"
          iconLeft={<Search width={18} height={18} />}
          placeholder="Title or author"
          value=""
          onChange={(e) => openDialog({ kind: "add", query: e.target.value })}
          onClick={() => openDialog({ kind: "add" })}
          className="max-w-[32rem]"
        />
      </div>

      <div className="flex flex-col gap-vesper-3">
        <ShelfStrip
          books={finished.slice(-14)}
          slots={
            finished.length && hasGoal(state)
              ? Math.max(0, state.goal - finished.length)
              : 8
          }
        />
        <Typography
          variant="copy-sm"
          className="tabular-nums text-vesper-text-secondary"
        >
          {finished.length
            ? `${plural(finished.length, "book")} on your ${year} shelf`
            : "Finish a book and it lands here."}
        </Typography>
      </div>

      <div className="flex flex-col gap-vesper-2">
        <Typography
          as="h3"
          variant="label-sm"
          className="text-vesper-text-tertiary"
        >
          {want.length ? "Next on your list" : "Or start one of these"}
        </Typography>
        <ul className="m-0 flex list-none flex-col p-0">
          {want.map((b) => (
            <li
              key={b.id}
              className="border-b border-vesper-border-tertiary last:border-0"
            >
              <button
                type="button"
                className={rowClass}
                onClick={() => {
                  const undo = actions.setStatus(b.id, "reading");
                  addToast({
                    content: `Started ${b.title}`,
                    timeout: 5000,
                    action: { content: "Undo", handler: undo, altText: "Undo" },
                  });
                }}
              >
                <Cover book={b} size="sm" />
                <span className="flex min-w-0 flex-1 flex-col gap-vesper-1">
                  <Typography
                    as="span"
                    variant="copy-md-bold"
                    className="truncate"
                  >
                    {b.title}
                  </Typography>
                  <Typography
                    as="span"
                    variant="copy-sm"
                    className="truncate text-vesper-text-tertiary"
                  >
                    {b.author}
                  </Typography>
                </span>
                <Typography
                  as="span"
                  variant="label-sm"
                  className="shrink-0 text-vesper-text-secondary"
                >
                  Start
                </Typography>
              </button>
            </li>
          ))}
          {suggestions.map((e) => (
            <li
              key={e.id}
              className="border-b border-vesper-border-tertiary last:border-0"
            >
              <button
                type="button"
                className={rowClass}
                onClick={() => {
                  actions.addBook(e.id, "paper", "reading");
                  addToast({ content: `Started ${e.title}`, timeout: 4000 });
                }}
              >
                <Cover book={{ ...e, format: "paper" }} size="sm" />
                <span className="flex min-w-0 flex-1 flex-col gap-vesper-1">
                  <Typography
                    as="span"
                    variant="copy-md-bold"
                    className="truncate"
                  >
                    {e.title}
                  </Typography>
                  <Typography
                    as="span"
                    variant="copy-sm"
                    className="truncate text-vesper-text-tertiary"
                  >
                    {e.author} · {e.pages}
                    {NBSP}pages
                  </Typography>
                </span>
                <Typography
                  as="span"
                  variant="label-sm"
                  className="shrink-0 text-vesper-text-secondary"
                >
                  Start
                </Typography>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
