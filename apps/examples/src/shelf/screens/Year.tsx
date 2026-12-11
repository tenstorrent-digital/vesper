import { useMemo } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Typography } from "@tenstorrent/vesper/typography";

import { MonthBars, NightsCalendar, NightsLegend } from "../components/charts";
import { PaceClaim, PageHeader, SectionTitle } from "../components/common";
import { GenreSwatch } from "../components/Cover";
import { justFinished } from "../components/LogSessionModal";
import { YearShelf } from "../components/YearShelf";
import { catalogById } from "../data/catalog";
import { GENRES } from "../data/types";
import { thisYear, todayKey } from "../lib/dates";
import { duration, num, NBSP, plural } from "../lib/format";
import {
  finishedIn,
  freshYear,
  monthForecast,
  yearForecast,
  genreCounts,
  goalPace,
  longestStreak,
  nightsRead,
  perMonth,
  streak,
  topAuthors,
} from "../lib/stats";
import { hasGoal, useShelf } from "../store";
import { openDialog } from "../ui";

export function YearScreen() {
  const state = useShelf();
  const year = thisYear();
  const finished = useMemo(
    () => finishedIn(state.books, year),
    [state.books, year],
  );
  const pace = goalPace(state.goal, finished.length);
  const fresh = freshYear(state, year);
  const months = useMemo(() => perMonth(state, year), [state, year]);
  const nights = useMemo(() => nightsRead(state.sessions), [state.sessions]);
  const run = streak(state.sessions);
  const longest = longestStreak(state.sessions, year);
  const pages = months.reduce((s, m) => s + m.pages, 0);
  const listened = months.reduce((s, m) => s + m.minutes, 0);
  const nightsThisYear = [...nights.keys()].filter((k) =>
    k.startsWith(String(year)),
  ).length;
  const authors = topAuthors(finished, 5);
  const genres = genreCounts(finished);
  const newId =
    justFinished ??
    finished.find((b) => b.finishedAt === todayKey())?.id ??
    null;

  const goalSet = hasGoal(state);
  const forecast = yearForecast(state);
  const paceText = !goalSet
    ? "No goal yet. Finish a book and it lands here."
    : fresh
      ? "Your shelf fills as you finish books."
      : pace.left === 0
        ? `Goal reached with ${pace.daysLeft} days to spare`
        : `${plural(pace.left, "book")} to go in ${pace.daysLeft} days`;

  return (
    <div className="flex flex-col gap-vesper-12">
      <PageHeader
        title={`Your ${year}`}
        facts={`${plural(nightsThisYear, "night")} of reading · ${num(pages)}${NBSP}pages · ${duration(listened)} listened`}
      />

      <section
        aria-labelledby="shelf-title"
        className="flex flex-col gap-vesper-8"
      >
        <div className="flex items-start justify-between gap-vesper-4">
          <div className="flex min-w-0 flex-col gap-vesper-2">
            <Typography
              as="h2"
              id="shelf-title"
              variant="label-sm"
              className="text-vesper-text-tertiary"
            >
              Books finished
            </Typography>
            <p className="m-0 flex items-baseline gap-vesper-2 tabular-nums">
              <Typography
                as="span"
                variant="display-sm"
                className="[font-size:clamp(2.75rem,12vw,3.5rem)]"
              >
                {finished.length}
              </Typography>
              {goalSet && (
                <Typography
                  as="span"
                  variant="heading-sm"
                  className="text-vesper-text-tertiary"
                >
                  of {state.goal}
                </Typography>
              )}
            </p>
            <Typography
              variant="copy-sm"
              className="tabular-nums text-vesper-text-secondary"
            >
              {pace.left > 0 && !fresh && goalSet && (
                <>
                  <PaceClaim diff={pace.diff} />
                  <span className="max-sm:hidden"> · </span>
                </>
              )}
              <span className="max-sm:block">
                {goalSet && !fresh && pace.left > 0
                  ? `On course for ${forecast} of ${state.goal} by Dec 31`
                  : paceText}
              </span>
            </Typography>
          </div>
          <Button
            variant="tertiary"
            size="sm"
            className="shrink-0 whitespace-nowrap"
            onClick={() => openDialog({ kind: "goal" })}
          >
            {goalSet ? "Edit goal" : "Set a goal"}
          </Button>
        </div>
        <YearShelf
          books={finished}
          goal={goalSet ? state.goal : 0}
          behind={fresh ? 0 : pace.behind}
          newId={newId}
          entrance
        />
        <div className="flex flex-wrap items-center gap-x-vesper-5 gap-y-vesper-2">
          {genres.map(([g]) => (
            <span key={g} className="inline-flex items-center gap-vesper-2">
              <GenreSwatch genre={g} />
              <Typography
                as="span"
                variant="label-xs"
                className="text-vesper-text-secondary"
              >
                {GENRES[g].label}
              </Typography>
            </span>
          ))}
          {pace.left > 0 && goalSet && (
            <>
              {pace.behind > 0 && !fresh && (
                <span className="inline-flex items-center gap-vesper-2">
                  <svg width="10" height="12" aria-hidden="true">
                    <defs>
                      <pattern
                        id="legend-hatch"
                        width="4"
                        height="4"
                        patternUnits="userSpaceOnUse"
                        patternTransform="rotate(45)"
                      >
                        <rect
                          width="1.25"
                          height="4"
                          style={{
                            fill: "var(--vesper-color-icon-tertiary)",
                            opacity: 0.7,
                          }}
                        />
                      </pattern>
                    </defs>
                    <rect
                      x="0.5"
                      y="0.5"
                      width="9"
                      height="11"
                      rx="1.5"
                      style={{
                        fill: "url(#legend-hatch)",
                        stroke: "var(--vesper-color-icon-tertiary)",
                        strokeDasharray: "2 2",
                      }}
                    />
                  </svg>
                  <Typography
                    as="span"
                    variant="label-xs"
                    className="text-vesper-text-secondary"
                  >
                    Behind pace
                  </Typography>
                </span>
              )}
              <span className="inline-flex items-center gap-vesper-2">
                <svg width="10" height="12" aria-hidden="true">
                  <rect
                    x="0.5"
                    y="0.5"
                    width="9"
                    height="11"
                    rx="1.5"
                    style={{
                      fill: "transparent",
                      stroke: "var(--vesper-color-border-secondary)",
                      strokeDasharray: "2 2",
                    }}
                  />
                </svg>
                <Typography
                  as="span"
                  variant="label-xs"
                  className="text-vesper-text-secondary"
                >
                  Still to read
                </Typography>
              </span>
            </>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-vesper-12 lg:grid-cols-2 lg:gap-vesper-16">
        <section
          aria-labelledby="months-title"
          className="flex flex-col gap-vesper-5"
        >
          <SectionTitle id="months-title">Pages by month</SectionTitle>
          <MonthBars
            months={months}
            year={year}
            forecast={monthForecast(state)}
          />
        </section>

        <section
          aria-labelledby="nights-title"
          className="flex flex-col gap-vesper-5"
        >
          <SectionTitle
            id="nights-title"
            aside={
              <Typography
                as="span"
                variant="label-sm"
                className="tabular-nums text-vesper-text-tertiary"
              >
                Now {run.count} · longest {longest}
              </Typography>
            }
          >
            Nights read
          </SectionTitle>
          <NightsCalendar nights={nights} year={year} />
          <NightsLegend />
        </section>

        <section
          aria-labelledby="authors-title"
          className="flex flex-col gap-vesper-4"
        >
          <SectionTitle id="authors-title">Most-read authors</SectionTitle>
          <ol className="m-0 flex list-none flex-col p-0">
            {authors.map((a) => (
              <li
                key={a.author}
                className="flex items-center gap-vesper-4 border-b border-vesper-border-tertiary py-vesper-3 last:border-0"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-vesper-1">
                  <Typography
                    as="span"
                    variant="copy-md-bold"
                    className="truncate"
                  >
                    {a.author}
                  </Typography>
                  <Typography
                    as="span"
                    variant="copy-xs"
                    className="truncate text-vesper-text-tertiary"
                    title={a.titles.join(", ")}
                  >
                    {a.titles.join(", ")}
                  </Typography>
                </span>
                <span className="flex items-end gap-[2px]" aria-hidden="true">
                  {a.titles.map((t) => {
                    const b = finished.find((x) => x.title === t)!;
                    const p = catalogById.get(b.catalogId)?.pages ?? 300;
                    return (
                      <span
                        key={t}
                        className="block rounded-[1px]"
                        style={{
                          width: Math.max(5, Math.min(12, p / 40)),
                          height: 20 + (p % 7),
                          background: `var(--genre-${b.genre})`,
                        }}
                      />
                    );
                  })}
                </span>
                <Typography
                  as="span"
                  variant="label-md"
                  className="w-16 text-right tabular-nums text-vesper-text-secondary"
                >
                  {plural(a.count, "book")}
                </Typography>
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-labelledby="genres-title"
          className="flex flex-col gap-vesper-4"
        >
          <SectionTitle id="genres-title">Genres</SectionTitle>
          <div
            className="flex h-vesper-3 overflow-hidden rounded-[3px]"
            aria-hidden="true"
          >
            {genres.map(([g, n]) => (
              <span
                key={g}
                className="block h-full border-r-2 border-vesper-background-primary last:border-0"
                style={{ flex: n, background: `var(--genre-${g})` }}
              />
            ))}
          </div>
          <ul className="m-0 flex list-none flex-col p-0">
            {genres.map(([g, n]) => (
              <li
                key={g}
                className="flex items-center gap-vesper-3 border-b border-vesper-border-tertiary py-vesper-3 last:border-0"
              >
                <GenreSwatch genre={g} />
                <Typography as="span" variant="copy-md" className="flex-1">
                  {GENRES[g].label}
                </Typography>
                <Typography
                  as="span"
                  variant="label-md"
                  className="tabular-nums text-vesper-text-secondary"
                >
                  {n}
                </Typography>
                <Typography
                  as="span"
                  variant="label-md"
                  className="w-12 text-right tabular-nums text-vesper-text-tertiary"
                >
                  {Math.round((n / Math.max(1, finished.length)) * 100)}%
                </Typography>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
