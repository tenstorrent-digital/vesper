import { useRef } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Reset } from "@tenstorrent/vesper/icons";
import { Typography } from "@tenstorrent/vesper/typography";

import { DropIcon } from "../components/icons";
import { PlantMark, waterWords } from "../components/PlantMark";
import {
  dateNumberOfDay,
  formatDate,
  formatLongDay,
  formatTime,
  formatWeekday,
  now,
  today,
} from "../lib/clock";
import {
  type Garden,
  type TodayRow,
  type UpcomingDay,
  SEASON_LABEL,
  dueLabel,
  intervalFor,
  nextSeasonStart,
  seasonOf,
  todayRows,
  upcoming,
  waterState,
} from "../lib/model";
import { hrefTo, onLinkClick } from "../lib/router";
import { logCare, removeEvent, useGarden } from "../lib/store";
import { FirstRunPanel } from "./FirstRun";

function plantCount(count: number) {
  return `${count} ${count === 1 ? "plant" : "plants"}`;
}

/** The answer, said one way: how many plants still need water today. */
function headline(rows: TodayRow[]): string {
  const left = rows.filter((row) => !row.wateredToday).length;
  if (rows.length === 0) return "Nothing to water today";
  if (left === 0) return `All ${plantCount(rows.length)} watered`;
  if (left === rows.length)
    return `${plantCount(left)} ${left === 1 ? "needs" : "need"} water`;
  return `${plantCount(left)} still ${left === 1 ? "needs" : "need"} water`;
}

/** The plant due soonest after today, for when today's round is done or empty. */
function nextUp(garden: Garden, day: number, skip: Set<string>) {
  return garden.plants
    .filter((plant) => !skip.has(plant.id))
    .map((plant) => ({ plant, state: waterState(plant, garden.events, day) }))
    .filter((entry) => entry.state.due > day)
    .toSorted(
      (a, b) =>
        a.state.due - b.state.due || a.plant.name.localeCompare(b.plant.name),
    )[0];
}

/** The line under the answer says what's late (the claim on the number), or what's next. */
function Facts({
  rows,
  garden,
  day,
}: {
  rows: TodayRow[];
  garden: Garden;
  day: number;
}) {
  const open = rows.filter((row) => !row.wateredToday);
  const late = open.filter((row) => row.morning.late > 0).length;
  const due = open.length - late;
  if (open.length === 0) {
    const next = nextUp(garden, day, new Set(rows.map((row) => row.plant.id)));
    return (
      <Typography
        variant="copy-md"
        className="mt-vesper-2 text-vesper-text-secondary"
      >
        {next
          ? `Next up: ${next.plant.name}, ${dueLabel(next.state, day).toLowerCase()}.`
          : "\u00a0"}
      </Typography>
    );
  }
  return (
    <Typography
      variant="copy-md"
      className="mt-vesper-2 tabular-nums text-vesper-text-secondary"
    >
      {late > 0 && (
        <span className="text-vesper-text-warning">{late} late</span>
      )}
      {late > 0 && due > 0 && " · "}
      {due > 0 && `${due} due today`}
    </Typography>
  );
}

/** "Watered just now", "Watered at 08:12" */
function wateredLabel(at: string) {
  const minutes = (now().getTime() - new Date(at).getTime()) / 60_000;
  return minutes < 2 ? "Watered just now" : `Watered at ${formatTime(at)}`;
}

function TodayItem({ row }: { row: TodayRow }) {
  const { plant, morning, wateredToday, current } = row;
  const done = wateredToday !== null;
  const state = done ? current : morning;
  const late = !done && morning.late > 0;
  // a second tap within half a second is part of a double tap, so it's ignored
  const lastTap = useRef(0);
  const toggle = () => {
    const at = Date.now();
    if (at - lastTap.current < 500) return;
    lastTap.current = at;
    if (wateredToday) removeEvent(wateredToday.id);
    else logCare(plant.id, "water");
  };
  const path = `/plants/${plant.id}`;

  return (
    <li className="row -mx-vesper-3 flex items-center gap-vesper-3 rounded-vesper-2 px-vesper-3 py-vesper-3">
      <PlantMark plant={plant} state={state} watering={wateredToday} />
      <div className="flex min-w-0 flex-1 flex-col gap-vesper-2">
        <Typography
          as="a"
          href={hrefTo(path)}
          onClick={onLinkClick(path)}
          variant="copy-md"
          className={`row-link ${done ? "text-vesper-text-secondary" : "text-vesper-text-primary"}`}
        >
          {plant.name}
          <span className="sr-only">, {waterWords(state)}</span>
        </Typography>
        <Typography
          as="span"
          variant={late ? "label-sm-bold" : "label-sm"}
          className={`min-w-0 truncate whitespace-nowrap ${
            late
              ? "text-vesper-text-warning"
              : done
                ? "text-vesper-text-tertiary"
                : "text-vesper-text-secondary"
          }`}
        >
          {done ? wateredLabel(wateredToday.at) : dueLabel(morning)}
          <span className="hidden font-normal text-vesper-text-tertiary sm:inline">
            {" "}
            · {plant.room}
          </span>
        </Typography>
      </div>
      <Button
        variant="tertiary"
        size="md"
        className="row-action w-[6.5rem] shrink-0"
        iconLeft={
          done ? <Reset width={16} height={16} /> : <DropIcon size={16} />
        }
        aria-label={
          done ? `Undo watering ${plant.name}` : `Water ${plant.name}`
        }
        onClick={toggle}
      >
        {done ? "Undo" : "Water"}
      </Button>
    </li>
  );
}

function ThisWeek({
  week,
  garden,
  day,
  roomy = false,
}: {
  week: UpcomingDay[];
  garden: Garden;
  day: number;
  /** in the main column (a quiet morning), rows are the size of Today's and show the room */
  roomy?: boolean;
}) {
  return (
    <section aria-labelledby="week-title">
      <Typography as="h2" id="week-title" variant="heading-sm">
        This week
      </Typography>
      <ol className="mt-vesper-3">
        {week.map(({ day: d, plants }) => (
          <li
            key={d}
            className={`flex items-start gap-vesper-4 border-b border-vesper-border-tertiary last:border-0 ${roomy ? "py-vesper-2" : "py-vesper-3"}`}
          >
            <span
              className={`flex w-vesper-12 shrink-0 items-baseline gap-vesper-1 ${roomy ? "pt-vesper-4" : "pt-vesper-1"}`}
            >
              <Typography
                as="span"
                variant="label-sm"
                className="text-vesper-text-tertiary"
              >
                {formatWeekday(d)}
              </Typography>
              <Typography
                as="span"
                variant="label-sm"
                className="tabular-nums text-vesper-text-secondary"
              >
                {dateNumberOfDay(d)}
              </Typography>
            </span>
            {plants.length ? (
              <ul
                className={`flex min-w-0 flex-1 flex-col ${roomy ? "" : "gap-vesper-2"}`}
              >
                {plants.map(({ plant }) => {
                  const state = waterState(plant, garden.events, day);
                  const path = `/plants/${plant.id}`;
                  return (
                    <li
                      key={plant.id}
                      className={`row flex min-w-0 items-center rounded-vesper-2 ${roomy ? "-mx-vesper-2 gap-vesper-3 px-vesper-2 py-vesper-2" : "gap-vesper-2"}`}
                    >
                      <PlantMark
                        plant={plant}
                        size={roomy ? 40 : 24}
                        state={state}
                      />
                      <span className="flex min-w-0 flex-col gap-vesper-1">
                        <Typography
                          as="a"
                          href={hrefTo(path)}
                          onClick={onLinkClick(path)}
                          variant={roomy ? "copy-md" : "label-md"}
                          title={plant.name}
                          className="row-link truncate whitespace-nowrap text-vesper-text-primary"
                        >
                          {plant.name}
                          <span className="sr-only">, {waterWords(state)}</span>
                        </Typography>
                        {roomy && (
                          <Typography
                            as="span"
                            variant="label-sm"
                            className="truncate whitespace-nowrap text-vesper-text-tertiary"
                          >
                            {plant.room}
                          </Typography>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Typography
                as="span"
                variant="label-sm"
                className={`text-vesper-text-tertiary ${roomy ? "pt-vesper-4" : "pt-vesper-1"}`}
              >
                —
              </Typography>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * The season in days, on one of their own plants (the one in Sprout longest):
 * one quiet line, with a heading only in the two weeks before a change.
 */
function SeasonNote({ garden, day }: { garden: Garden; day: number }) {
  const plant = garden.plants.toSorted(
    (a, b) =>
      a.addedAt.localeCompare(b.addedAt) || a.name.localeCompare(b.name),
  )[0];
  if (!plant) return null;
  const season = seasonOf(day);
  const next = nextSeasonStart(day);
  const now = intervalFor(plant, season);
  const then = intervalFor(plant, next.season);
  const summer = intervalFor(plant, "summer");
  const inDays = next.day - day;
  if (inDays > 14) {
    return (
      <Typography variant="copy-sm" className="text-vesper-text-secondary">
        {SEASON_LABEL[season]} until {formatDate(next.day - 1)}: {plant.name}{" "}
        every {now}&nbsp;days,{" "}
        {season === "summer" ? `${then} in autumn.` : `${summer} in summer.`}
      </Typography>
    );
  }
  return (
    <section aria-labelledby="season-title">
      <Typography as="h2" id="season-title" variant="heading-sm">
        {SEASON_LABEL[next.season]} starts{" "}
        {inDays === 1 ? "tomorrow" : `in ${inDays} days`}
      </Typography>
      <Typography
        variant="copy-sm"
        className="mt-vesper-2 text-vesper-text-secondary"
      >
        From {formatDate(next.day)}, {plant.name} every {then}&nbsp;days instead
        of {now}.
      </Typography>
    </section>
  );
}

export function TodayPage() {
  const garden = useGarden();
  const day = today();
  if (garden.plants.length === 0) return <FirstRunPanel />;

  const rows = todayRows(garden, day);
  const week = upcoming(garden, 7, day);

  return (
    <div className="grid grid-cols-1 gap-vesper-12 lg:grid-cols-[minmax(0,44rem)_20rem] lg:justify-between lg:gap-vesper-16">
      <section aria-labelledby="today-title" className="min-w-0">
        <Typography variant="label-sm" className="text-vesper-text-tertiary">
          {formatLongDay(day)}
        </Typography>
        <Typography
          as="h1"
          id="today-title"
          variant="heading-lg"
          className="mt-vesper-3 tabular-nums"
        >
          {headline(rows)}
        </Typography>
        <Facts rows={rows} garden={garden} day={day} />
        {rows.length > 0 ? (
          <ul className="rows mt-vesper-6 flex flex-col">
            {rows.map((row) => (
              <TodayItem key={row.plant.id} row={row} />
            ))}
          </ul>
        ) : (
          // a quiet morning: lead with the week
          <div className="mt-vesper-10">
            <ThisWeek week={week} garden={garden} day={day} roomy />
          </div>
        )}
      </section>
      <aside className="flex min-w-0 flex-col gap-vesper-8 lg:pt-vesper-1">
        {rows.length > 0 && <ThisWeek week={week} garden={garden} day={day} />}
        <SeasonNote garden={garden} day={day} />
      </aside>
    </div>
  );
}
