import { useEffect, useState, type ReactNode } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Checkmark, Copy } from "@tenstorrent/vesper/icons";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { addToast } from "@tenstorrent/vesper/toast";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import { Droplet, DropletSolid, Granules } from "../components/icons";
import { NeedsALook } from "../components/NeedsALook";
import { PlantGlyph } from "../components/PlantGlyph";
import { SeasonCard } from "../components/SeasonCard";
import { WeekStrip } from "../components/WeekStrip";
import { seasonOf } from "../lib/care";
import { addDays, format, now, startOfDay } from "../lib/clock";
import { useMediaQuery } from "../lib/hooks";
import {
  awayList,
  feedListFor,
  needSitter,
  plantStates,
  poseOf,
  roomOrder,
  sitterVisits,
  sortForRound,
  waterLeft,
  waterListFor,
  weekPlan,
  type PlantState,
} from "../lib/plan";
import { Link, setParams, useLocation } from "../lib/router";
import { logCare, removeEvents, undoToday, useData } from "../lib/store";

/** How long the inline Undo stays on a row you just checked off. */
const UNDO_MS = 8000;
/** Trips can be planned up to this many days ahead. */
export const AWAY_MAX = 60;

/** What Today is showing: today's round, another day, or a trip away. */
type View =
  | { kind: "today" }
  | { kind: "day"; offset: number }
  | { kind: "away"; back: number | null };

function viewOf(params: URLSearchParams): View {
  const away = params.get("away");
  if (away !== null) {
    const back = Number(away);
    return {
      kind: "away",
      back:
        Number.isInteger(back) && back >= 1 && back <= AWAY_MAX ? back : null,
    };
  }
  const day = Number(params.get("day") ?? 0);
  return Number.isInteger(day) && day >= 1 && day <= 6
    ? { kind: "day", offset: day }
    : { kind: "today" };
}

type Row = { id: string; room: string; kind: "water" | "feed" };

/** Days until the coming Monday: the usual end of a weekend away. */
function comingMonday(): number {
  const offset = (8 - now().getDay()) % 7;
  return offset === 0 ? 7 : offset;
}

/** "Monday" within the week ahead, "Dec 18" after that. */
function dayName(offset: number): string {
  const date = addDays(startOfDay(now()), offset);
  return offset <= 6 ? format.weekday(date) : format.monthDay(date);
}

export function TodayPage() {
  const data = useData();
  const { params } = useLocation();
  const at = now();
  const states = plantStates(data, at);
  const byId = new Map(states.map((state) => [state.plant.id, state]));
  const rooms = roomOrder(data);
  const view = viewOf(params);
  const week = weekPlan(states, at, view.kind === "away" ? 14 : 7);

  // the rows for this view, ordered once per view so nothing moves while you water
  const viewKey = `${view.kind}:${view.kind === "day" ? view.offset : view.kind === "away" ? view.back : ""}|${data.plants.map((plant) => plant.id).join()}|${rooms.join()}`;
  const [frozen, setFrozen] = useState(() => order(states, rooms, view));
  const [frozenKey, setFrozenKey] = useState(viewKey);
  if (frozenKey !== viewKey) {
    setFrozenKey(viewKey);
    setFrozen(order(states, rooms, view));
  }
  const rows = frozen.rows.filter((row) => byId.has(row.id));
  // the shelf reads like the list. Rooms are in walking order, with the list's order
  // within a room, and anything already done when the view opened goes after
  // what's left
  const doneAtOpen = (row: Row) =>
    frozen.folded.includes(`${row.kind}-${row.id}`);
  const shelfStates = [false, true].flatMap((done) =>
    rooms.flatMap((room) =>
      rows
        .filter(
          (row) =>
            row.kind === "water" &&
            row.room === room &&
            doneAtOpen(row) === done,
        )
        .map((row) => byId.get(row.id)!),
    ),
  );
  const awayBack = view.kind === "away" ? view.back : null;

  return (
    <div className="grid grid-cols-1 gap-vesper-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-vesper-16">
      <div className="flex min-w-0 flex-col gap-vesper-8">
        <Hero view={view} states={states} week={week} rows={shelfStates} />
        <Shelf
          view={view}
          viewStates={shelfStates}
          states={states}
          rooms={rooms}
        />

        <div className="flex flex-col gap-vesper-2">
          <div className="flex min-h-vesper-6 items-center justify-between gap-vesper-3">
            <Typography
              as="p"
              variant="label-sm"
              className="truncate text-vesper-text-tertiary"
            >
              {view.kind === "away"
                ? awayBack === null
                  ? "Pick the day you’re back"
                  : `Back ${dayName(awayBack)} · pick another day`
                : "This week"}
            </Typography>
            <div className="flex shrink-0 items-center gap-vesper-5">
              {view.kind === "away" ? (
                <>
                  <TextButton
                    size="sm"
                    variant="subtle"
                    className="sprout-hit relative"
                    onClick={() => setParams({ open: "away-date" })}
                  >
                    Later…
                  </TextButton>
                  <TextButton
                    size="sm"
                    variant="subtle"
                    className="sprout-hit relative"
                    onClick={() => setParams({ away: null })}
                  >
                    Back to today
                  </TextButton>
                </>
              ) : (
                <TextButton
                  size="sm"
                  variant="subtle"
                  className="sprout-hit relative"
                  onClick={() =>
                    setParams({ away: String(comingMonday()), day: null })
                  }
                >
                  Going away…
                </TextButton>
              )}
            </div>
          </div>
          <WeekStrip
            days={week}
            selected={
              view.kind === "today"
                ? 0
                : view.kind === "day"
                  ? view.offset
                  : awayBack !== null && awayBack < week.length
                    ? awayBack
                    : null
            }
            band={
              awayBack !== null
                ? [0, Math.min(awayBack, week.length - 1)]
                : null
            }
            onSelect={(offset) =>
              view.kind === "away"
                ? setParams({ away: offset === 0 ? "pick" : String(offset) })
                : setParams({ day: offset ? String(offset) : null })
            }
          />
        </div>

        <DayList
          view={view}
          rows={rows}
          folded={frozen.folded}
          byId={byId}
          rooms={rooms}
        />
        {awayBack !== null && (
          <TripBar states={states} rows={shelfStates} back={awayBack} />
        )}
      </div>

      <aside className="flex flex-col gap-vesper-12 lg:pt-vesper-2">
        <NeedsALook />
        <SeasonCard />
      </aside>
    </div>
  );
}

function order(
  states: PlantState[],
  rooms: string[],
  view: View,
): { rows: Row[]; folded: string[] } {
  const asRow =
    (kind: "water" | "feed") =>
    (state: PlantState): Row => ({
      id: state.plant.id,
      room: state.plant.room,
      kind,
    });
  if (view.kind === "away") {
    if (view.back === null) return { rows: [], folded: [] };
    const rows = sortForRound(awayList(states, view.back), rooms).map(
      asRow("water"),
    );
    return {
      rows,
      // already watered today: nothing to do before you go
      folded: rows
        .filter(
          (row) =>
            states.find((entry) => entry.plant.id === row.id)?.water
              .wateredToday,
        )
        .map((row) => `${row.kind}-${row.id}`),
    };
  }
  const offset = view.kind === "day" ? view.offset : 0;
  const water = sortForRound(waterListFor(states, offset), rooms);
  const feed = feedListFor(states, offset);
  const rows = [...water.map(asRow("water")), ...feed.map(asRow("feed"))];
  // on a return visit, what's already done today folds away, so the first row is what's left
  const folded =
    view.kind === "today"
      ? rows
          .filter((row) => {
            const state = states.find((entry) => entry.plant.id === row.id)!;
            return row.kind === "water"
              ? state.water.wateredToday
              : state.feed.fedToday;
          })
          .map((row) => `${row.kind}-${row.id}`)
      : [];
  return { rows, folded };
}

function Hero({
  view,
  states,
  week,
  rows,
}: {
  view: View;
  states: PlantState[];
  week: ReturnType<typeof weekPlan>;
  rows: PlantState[];
}) {
  const data = useData();
  const at = now();
  const today = startOfDay(at);
  const todays = waterListFor(states, 0);
  const left = todays.filter((state) => !state.water.wateredToday);

  let count: ReactNode;
  let actions: ReactNode = null;
  let summary: ReactNode = null;

  if (view.kind === "day") {
    const day = addDays(today, view.offset);
    count =
      rows.length > 0 ? (
        <>
          {rows.length}
          <Unit>{`due ${format.weekday(day)}`}</Unit>
        </>
      ) : (
        `Nothing due ${format.weekday(day)}`
      );
    summary = `${new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" }).format(day)} · in ${format.days(view.offset)}`;
    actions = (
      <TextButton
        size="sm"
        variant="subtle"
        className="sprout-hit relative mb-vesper-2"
        onClick={() => setParams({ day: null })}
      >
        Back to today
      </TextButton>
    );
  } else if (view.kind === "away") {
    if (view.back === null) {
      count = "Going away?";
      summary = "See who runs dry while you’re gone.";
    } else {
      const back = dayName(view.back);
      const pending = rows.filter((state) => !state.water.wateredToday);
      const sitter = needSitter(rows, view.back);
      // a week or more away: most plants need a second watering, so that the sitter leads
      const long = view.back >= 7;
      if (sitter.length > 0 && (long || pending.length === 0)) {
        count = (
          <>
            {sitter.length}
            <Unit>{`${sitter.length === 1 ? "needs" : "need"} watering while you’re away`}</Unit>
          </>
        );
        const visits = sitterVisits(states, view.back);
        const when = (offset: number) =>
          `${format.weekdayShort(addDays(today, offset))}\u00a0${addDays(today, offset).getDate()}`;
        // a few visits are listed; more are given as a range, so the line always fits
        summary = `Sitter comes ${visits.length} ${visits.length === 1 ? "time" : "times"}${
          visits.length <= 3
            ? `: ${visits.map((visit) => when(visit.offset)).join(", ")}`
            : `, ${when(visits[0].offset)} to ${when(visits.at(-1)!.offset)}`
        }`;
      } else if (pending.length > 0) {
        count = (
          <>
            {pending.length}
            <Unit>{`run dry before ${back}`}</Unit>
          </>
        );
        summary =
          sitter.length > 0 ? (
            <>
              <span className="text-vesper-text-primary">
                {sitter.map((state) => state.plant.name).join(", ")}
              </span>
              {` ${sitter.length === 1 ? "runs" : "run"} dry again before then, even if watered now`}
            </>
          ) : (
            "Water them before you leave and they’ll last until you’re home."
          );
      } else {
        count = "All set till you’re back";
        summary = `Back ${back}.`;
      }
      actions = (
        <div className="hidden flex-wrap gap-vesper-2 lg:flex">
          <TripActions
            states={states}
            pending={pending}
            sitter={sitter}
            back={view.back}
          />
        </div>
      );
    }
  } else {
    const late = left.filter((state) => state.water.state === "late");
    const feeds = feedListFor(states, 0).filter(
      (state) => !state.feed.fedToday,
    );
    const done = todays.length - left.length;
    count =
      left.length > 0 ? (
        <>
          {left.length}
          <Unit>to water</Unit>
        </>
      ) : todays.length > 0 ? (
        "All watered"
      ) : (
        "Nothing to water"
      );
    const next = left.length === 0 ? nextUp(week) : null;
    const parts = [
      late.length > 0 && (
        <span
          key="late"
          className="text-vesper-text-warning"
        >{`${late.length} late`}</span>
      ),
      feeds.length > 0 && <span key="feed">{`${feeds.length} to feed`}</span>,
      done > 0 && <span key="done">{`${done} watered`}</span>,
      next && <span key="next">{next}</span>,
    ].filter(Boolean);
    summary = parts.length
      ? parts.flatMap((part, index) => (index ? [" · ", part] : [part]))
      : null;
    if (left.length > 1) {
      actions = (
        <Button
          size="sm"
          variant="tertiary"
          iconLeft={<Droplet />}
          onClick={() => waterNow(left)}
        >
          Water all
        </Button>
      );
    }
  }

  return (
    <header className="flex flex-col gap-vesper-3">
      <Typography variant="label-sm" className="text-vesper-text-tertiary">
        {`${format.fullDate(at)} · ${seasonOf(at, data.hemisphere)}`}
      </Typography>
      <div className="flex min-h-[3.5rem] flex-wrap items-end justify-between gap-x-vesper-4 gap-y-vesper-3">
        <Typography as="h1" variant="display-sm" className="tabular-nums">
          {count}
        </Typography>
        {actions && (
          <div className="mb-vesper-1 shrink-0 [&_*]:whitespace-nowrap">
            {actions}
          </div>
        )}
      </div>
      {/* one line, always: the shelf below never moves */}
      <Typography
        variant="copy-sm"
        className="min-h-[1.4em] truncate whitespace-nowrap text-vesper-text-secondary"
      >
        {summary}
      </Typography>
    </header>
  );
}

/** "Sat 5": a short date, for views that span two weeks. */
function shortDay(offset: number): string {
  const date = addDays(startOfDay(now()), offset);
  return `${format.weekdayShort(date)}\u00a0${date.getDate()}`;
}

function TripActions({
  states,
  pending,
  sitter,
  back,
  stretch = false,
}: {
  states: PlantState[];
  pending: PlantState[];
  sitter: PlantState[];
  back: number;
  stretch?: boolean;
}) {
  return (
    <>
      {pending.length > 1 && (
        <Button
          size={stretch ? "md" : "sm"}
          variant="tertiary"
          iconLeft={<Droplet />}
          className={stretch ? "flex-1" : ""}
          onClick={() => waterNow(pending)}
        >
          {`Water ${pending.length} now`}
        </Button>
      )}
      {sitter.length > 0 && (
        <Button
          size={stretch ? "md" : "sm"}
          variant="tertiary"
          iconLeft={<Copy />}
          className={stretch ? "flex-1" : ""}
          onClick={() => shareWithSitter(states, back)}
        >
          {stretch ? "Share" : "Share with a sitter"}
        </Button>
      )}
      {stretch && pending.length <= 1 && sitter.length === 0 && (
        <Button
          size="md"
          variant="tertiary"
          className="flex-1"
          onClick={() => setParams({ away: null })}
        >
          Back to today
        </Button>
      )}
    </>
  );
}

/** On phones a trip's actions sit under the thumb, in place of the tab bar. */
function TripBar({
  states,
  rows,
  back,
}: {
  states: PlantState[];
  rows: PlantState[];
  back: number;
}) {
  const wide = useMediaQuery("(min-width: 1024px)");
  useEffect(() => {
    if (wide) return undefined;
    document.body.classList.add("sprout-has-actionbar");
    return () => document.body.classList.remove("sprout-has-actionbar");
  }, [wide]);
  if (wide) return null;
  const pending = rows.filter((state) => !state.water.wateredToday);
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-vesper-border-tertiary bg-vesper-background-primary px-vesper-4 pt-vesper-3 pb-[calc(var(--vesper-spacing-3)+env(safe-area-inset-bottom))]">
      <div className="flex gap-vesper-2 [&_*]:whitespace-nowrap">
        <TripActions
          states={states}
          pending={pending}
          sitter={needSitter(rows, back)}
          back={back}
          stretch
        />
      </div>
    </div>
  );
}

function Unit({ children }: { children: string }) {
  return (
    <Typography
      as="span"
      variant="heading-sm"
      className="ml-vesper-1 text-vesper-text-tertiary"
    >
      {` ${children}`}
    </Typography>
  );
}

function waterNow(states: PlantState[]) {
  const created = logCare(
    states.map((state) => state.plant.id),
    "water",
  );
  addToast({
    content: `${created.length} plants watered`,
    timeout: 6000,
    action: {
      content: "Undo",
      handler: () => removeEvents(created.map((event) => event.id)),
      altText: "Undo watering these plants",
    },
  });
}

/** A plain note for whoever waters while you're away, by day and room. */
async function shareWithSitter(states: PlantState[], back: number) {
  const today = startOfDay(now());
  const lines = [
    `Watering while I’m away (back ${format.weekday(addDays(today, back))}, ${format.monthDay(addDays(today, back))})`,
  ];
  for (const visit of sitterVisits(states, back)) {
    const date = addDays(today, visit.offset);
    lines.push("", `${format.weekdayShort(date)}, ${format.monthDay(date)}`);
    const byRoom = new Map<string, string[]>();
    for (const state of visit.plants)
      byRoom.set(state.plant.room, [
        ...(byRoom.get(state.plant.room) ?? []),
        state.plant.name,
      ]);
    for (const [room, names] of byRoom)
      lines.push(`  ${room}: ${names.join(", ")}`);
  }
  const text = lines.join("\n").replace(/\u00a0/g, " ");
  if (matchMedia("(pointer: coarse)").matches && navigator.share) {
    try {
      await navigator.share({ title: "Plant-sitting", text });
      return;
    } catch {
      // cancelled, or not allowed: fall back to copying
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    addToast({ content: "Copied for your sitter", timeout: 5000 });
  } catch {
    addToast({
      content:
        "Couldn’t copy. Your browser blocked the clipboard for this page.",
      variant: "warning",
      timeout: 6000,
    });
  }
}

function nextUp(week: ReturnType<typeof weekPlan>): string | null {
  const day = week.find((entry) => entry.offset > 0 && entry.marks.length);
  if (!day) return null;
  return `Next: ${day.marks.length} ${format.ahead(day.date)}`;
}

/** The whole home fits on the shelf at this many plants; past it, the view's plants only. */
const HOME_MAX = 18;
/** Phones show the view's plants: five, then "+N". */
const SHELF_NARROW = 5;

/**
 * The home on a shelf, room by room in walking order, every pot filled to its
 * real level: the concept's sketch. Today's plants slump, bend or stand; a
 * picked day or a trip lifts its plants and dims the rest. On phones it holds
 * the view's plants. It never changes size, so finishing the round changes
 * only the hero's words.
 */
function Shelf({
  view,
  viewStates,
  states,
  rooms,
}: {
  view: View;
  viewStates: PlantState[];
  states: PlantState[];
  rooms: string[];
}) {
  const roomy = useMediaQuery("(min-width: 640px)");
  const inView = new Set(viewStates.map((state) => state.plant.id));
  // the view lifts its plants and dims the rest when it has plants in view (a
  // trip needs its return day picked first)
  const lift =
    viewStates.length > 0 && !(view.kind === "away" && view.back === null);
  const home = states.length <= HOME_MAX && states.length > 0;
  const shown = viewStates.slice(0, roomy ? 8 : SHELF_NARROW);
  const more = viewStates.length - shown.length;

  return (
    <div className="@container">
      {/* the whole home, where it fits: the view's plants lifted, the rest dimmed */}
      {home && (
        <div
          className="hidden h-[6.25rem] items-end justify-between gap-vesper-5 rounded-vesper-3 border border-vesper-border-tertiary bg-vesper-dot-pattern-secondary px-vesper-5 pt-vesper-4 pb-vesper-3 @min-[46rem]:flex"
          // the shelf is named as one drawing of plants (a fieldset would
          // announce a form)
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
          role="group"
          aria-label="Every plant on the shelf, by room"
        >
          {rooms.map((room) => (
            <div key={room} className="flex flex-col items-center gap-vesper-2">
              <div className="flex items-end gap-vesper-1">
                {states
                  .filter((state) => state.plant.room === room)
                  .toSorted((a, b) => a.plant.name.localeCompare(b.plant.name))
                  .map((state) => (
                    <ShelfPlant
                      key={state.plant.id}
                      state={state}
                      dim={lift && !inView.has(state.plant.id)}
                    />
                  ))}
              </div>
              <Typography
                as="span"
                variant="label-xs"
                className="whitespace-nowrap text-vesper-text-tertiary"
              >
                {room}
              </Typography>
            </div>
          ))}
        </div>
      )}
      {/* the view's plants, on narrower screens: always the same height, empty until there's a view */}
      <div
        className={`flex h-[3.75rem] items-end gap-vesper-3 overflow-hidden rounded-vesper-3 bg-vesper-dot-pattern-secondary px-vesper-3 pt-vesper-3 pb-vesper-2 sm:h-[6.25rem] sm:gap-vesper-5 sm:border sm:border-vesper-border-tertiary sm:px-vesper-5 sm:pt-vesper-4 sm:pb-vesper-3 ${home ? "@min-[46rem]:hidden" : ""}`}
        // the shelf is named as one drawing of plants (a fieldset would
        // announce a form)
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="group"
        aria-label="This view’s plants on the shelf"
      >
        {shown.map((state) => (
          <figure
            key={state.plant.id}
            className="m-0 flex w-[2.75rem] shrink-0 flex-col items-center gap-vesper-1 sm:w-[4.5rem]"
          >
            <PlantGlyph
              form={state.species.form}
              pose={poseOf(state)}
              water={waterLeft(state)}
              size={52}
              className="size-[2.5rem] text-vesper-icon-secondary sm:size-[3.25rem]"
            />
            <Typography
              as="figcaption"
              variant="copy-xs"
              className="hidden w-full text-center leading-vesper-snug text-vesper-text-tertiary sm:line-clamp-2"
            >
              {state.plant.name}
            </Typography>
          </figure>
        ))}
        {more > 0 && (
          <Typography
            as="span"
            variant="label-sm"
            className="self-center text-vesper-text-tertiary tabular-nums"
          >
            {`+${more}`}
          </Typography>
        )}
      </div>
    </div>
  );
}

function ShelfPlant({ state, dim }: { state: PlantState; dim: boolean }) {
  const { plant, water } = state;
  const status = water.wateredToday
    ? "watered today"
    : water.state === "late"
      ? `${format.days(-water.daysLeft)} late`
      : water.state === "due"
        ? "due today"
        : `${format.days(water.daysLeft)} of water left`;
  return (
    <Tooltip content={`${plant.name} · ${status}`} delayDuration={200}>
      <Link
        to={`/plants/${plant.id}`}
        aria-label={`${plant.name}, ${status}`}
        className={`sprout-focus sprout-hover block rounded-vesper-1 transition-[opacity,transform] duration-vesper-default ease-[var(--ease-out)] active:scale-95 ${dim ? "opacity-40" : ""}`}
      >
        <PlantGlyph
          form={state.species.form}
          pose={poseOf(state)}
          water={waterLeft(state)}
          size={36}
          className="text-vesper-icon-secondary"
        />
      </Link>
    </Tooltip>
  );
}

/** The view's plants, room by room in walking order. */
function DayList({
  view,
  rows,
  folded,
  byId,
  rooms,
}: {
  view: View;
  rows: Row[];
  folded: string[];
  byId: Map<string, PlantState>;
  rooms: string[];
}) {
  const [showFolded, setShowFolded] = useState(false);
  const open = rows.filter((row) => !folded.includes(`${row.kind}-${row.id}`));
  const done = rows.filter((row) => folded.includes(`${row.kind}-${row.id}`));
  const groups = rooms
    .map((room) => ({ room, rows: open.filter((row) => row.room === room) }))
    .filter((group) => group.rows.length > 0);
  if (view.kind === "away" && view.back === null) return null;
  const visits =
    view.kind === "away" && view.back !== null
      ? sitterVisits([...byId.values()], view.back)
      : [];

  // a week or more away with a sitter: the list becomes the plan, by when and then by room
  if (
    view.kind === "away" &&
    view.back !== null &&
    view.back >= 7 &&
    visits.length > 0
  ) {
    return (
      <section
        aria-label="The plan while you’re away"
        className="flex flex-col gap-vesper-10"
      >
        <div className="flex flex-col gap-vesper-4">
          <Typography as="h2" variant="heading-sm">
            {`Before you go · ${open.length}`}
          </Typography>
          {groups.map((group) => (
            <div key={group.room} className="flex flex-col">
              <Typography
                as="h3"
                variant="label-sm"
                className="flex justify-between pb-vesper-2 text-vesper-text-tertiary"
              >
                {group.room}
                <span className="tabular-nums">
                  <span className="sr-only">: </span>
                  {group.rows.length}
                </span>
              </Typography>
              <ul className="m-0 list-none border-t border-vesper-border-tertiary p-0">
                {group.rows.map((row) => (
                  <CareRow
                    key={`${row.kind}-${row.id}`}
                    state={byId.get(row.id)!}
                    kind={row.kind}
                    view={view}
                    visits={[]}
                  />
                ))}
              </ul>
            </div>
          ))}
        </div>
        {visits.map((visit) => {
          const date = addDays(startOfDay(now()), visit.offset);
          return (
            <div key={visit.offset} className="flex flex-col gap-vesper-4">
              <Typography as="h2" variant="heading-sm">
                {`${format.weekday(date)}, ${format.monthDay(date)} · ${visit.plants.length}`}
              </Typography>
              {rooms
                .map((room) => ({
                  room,
                  plants: visit.plants.filter(
                    (state) => state.plant.room === room,
                  ),
                }))
                .filter((entry) => entry.plants.length > 0)
                .map((entry) => (
                  <div key={entry.room} className="flex flex-col">
                    <Typography
                      as="h3"
                      variant="label-sm"
                      className="pb-vesper-2 text-vesper-text-tertiary"
                    >
                      {entry.room}
                    </Typography>
                    <ul className="m-0 list-none border-t border-vesper-border-tertiary p-0">
                      {entry.plants.map((state) => (
                        <li
                          key={state.plant.id}
                          className="sprout-row sprout-hover relative flex min-h-vesper-12 items-center gap-vesper-3 border-b border-vesper-border-tertiary py-vesper-1 transition-colors duration-vesper-fast"
                        >
                          <PlantGlyph
                            form={state.species.form}
                            size={32}
                            className="text-vesper-icon-secondary"
                          />
                          <Link
                            to={`/plants/${state.plant.id}`}
                            className="truncate text-inherit no-underline focus-visible:outline-none after:absolute after:inset-0 after:content-['']"
                          >
                            <Typography as="span" variant="label-md">
                              {state.plant.name}
                            </Typography>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          );
        })}
      </section>
    );
  }

  return (
    <section
      aria-label={
        view.kind === "away"
          ? "Plants that run dry while you’re away"
          : view.kind === "day"
            ? "The plants due that day"
            : "Today’s plants"
      }
      className="flex flex-col gap-vesper-8"
    >
      {groups.length === 0 && done.length === 0 ? (
        <Typography
          variant="copy-sm"
          className="border-t border-vesper-border-tertiary py-vesper-6 text-vesper-text-secondary"
        >
          {view.kind === "away"
            ? "Every plant has enough water to last until you’re back."
            : view.kind === "day"
              ? "Nothing comes due this day."
              : "Nothing needs water or food today."}
        </Typography>
      ) : (
        groups.map((group) => (
          <div key={group.room} className="flex flex-col">
            <Typography
              as="h2"
              variant="label-sm"
              className="flex justify-between pb-vesper-2 text-vesper-text-tertiary"
            >
              {group.room}
              <span className="tabular-nums">
                <span className="sr-only">: </span>
                {group.rows.length}
              </span>
            </Typography>
            <ul className="m-0 list-none border-t border-vesper-border-tertiary p-0">
              {group.rows.map((row) => (
                <CareRow
                  key={`${row.kind}-${row.id}`}
                  state={byId.get(row.id)!}
                  kind={row.kind}
                  view={view}
                  visits={visits
                    .filter((visit) =>
                      visit.plants.some((state) => state.plant.id === row.id),
                    )
                    .map((visit) => visit.offset)}
                />
              ))}
            </ul>
          </div>
        ))
      )}
      {done.length > 0 && (
        <div className="flex flex-col">
          {showFolded ? (
            <>
              <Typography
                as="h2"
                variant="label-sm"
                className="flex justify-between pb-vesper-2 text-vesper-text-tertiary"
              >
                Done today
                <span className="tabular-nums">
                  <span className="sr-only">: </span>
                  {done.length}
                </span>
              </Typography>
              <ul className="m-0 list-none border-t border-vesper-border-tertiary p-0">
                {done.map((row) => (
                  <CareRow
                    key={`${row.kind}-${row.id}`}
                    state={byId.get(row.id)!}
                    kind={row.kind}
                    view={view}
                    visits={[]}
                  />
                ))}
              </ul>
            </>
          ) : (
            <TextButton
              size="sm"
              variant="subtle"
              className="sprout-hit-lg relative self-start"
              iconLeft={<Checkmark />}
              onClick={() => setShowFolded(true)}
            >
              {`Show ${done.length} done today`}
            </TextButton>
          )}
        </div>
      )}
    </section>
  );
}

function CareRow({
  state,
  kind,
  view,
  visits,
}: {
  state: PlantState;
  kind: "water" | "feed";
  view: View;
  /** for a trip: the days a sitter waters this plant */
  visits: number[];
}) {
  const { plant, species, water, feed } = state;
  const done = kind === "water" ? water.wateredToday : feed.fedToday;
  const [justDone, setJustDone] = useState(false);
  useEffect(() => {
    if (!justDone) return undefined;
    const timer = setTimeout(() => setJustDone(false), UNDO_MS);
    return () => clearTimeout(timer);
  }, [justDone]);

  const toggle = () => {
    if (done) {
      undoToday(plant.id, kind);
      setJustDone(false);
    } else {
      logCare([plant.id], kind);
      setJustDone(true);
    }
  };

  const verb = kind === "water" ? "Watered" : "Fed";
  const last = kind === "water" ? water.last : feed.last;
  let status: ReactNode;
  if (view.kind === "away" && visits.length > 0) {
    // dry again while you're away: when the sitter waters it
    const days = visits.map(shortDay);
    status = (
      <span>
        {done ? `${verb} · ` : ""}
        {`Sitter waters ${days.slice(0, 3).join(", ")}${days.length > 3 ? ` +${days.length - 3}` : ""}`}
      </span>
    );
  } else if (done && last) {
    status = justDone ? (
      <>
        <span>{`${verb} just now`}</span>
        <span aria-hidden="true">·</span>
        <TextButton
          size="sm"
          variant="subtle"
          className="sprout-hit-below relative z-10"
          onClick={toggle}
          aria-label={`Undo: ${verb.toLowerCase()} ${plant.name}`}
        >
          Undo
        </TextButton>
      </>
    ) : (
      <span>{`${verb} ${format.time(last)}`}</span>
    );
  } else if (view.kind === "day") {
    status = <span>{kind === "water" ? "Water" : "Feed"}</span>;
  } else if (view.kind === "away") {
    status =
      water.state === "late" ? (
        <span className="text-vesper-text-warning">{`${format.days(-water.daysLeft)} late`}</span>
      ) : water.daysLeft <= 0 ? (
        <span>Due today</span>
      ) : (
        <span>{`Dry by ${shortDay(water.daysLeft)}`}</span>
      );
  } else if (kind === "feed") {
    const overdue =
      feed.daysSince === null ? 0 : feed.daysSince - feed.interval;
    status =
      overdue > 0 ? (
        <span className="text-vesper-text-warning">{`Feed ${format.days(overdue)} late`}</span>
      ) : (
        <span>Feed due today</span>
      );
  } else if (water.state === "late") {
    status = (
      <span className="text-vesper-text-warning">{`${format.days(-water.daysLeft)} late`}</span>
    );
  } else {
    status = <span>Due today</span>;
  }

  return (
    <li className="sprout-row sprout-hover relative flex items-center gap-vesper-3 border-b border-vesper-border-tertiary py-vesper-3 transition-colors duration-vesper-fast">
      <PlantGlyph
        form={species.form}
        pose={kind === "water" ? poseOf(state) : "upright"}
        water={waterLeft(state)}
        size={40}
        className={
          done ? "text-vesper-icon-tertiary" : "text-vesper-icon-secondary"
        }
      />
      <span className="flex min-w-0 flex-1 flex-col gap-vesper-2">
        <Link
          to={`/plants/${plant.id}`}
          className="truncate text-inherit no-underline focus-visible:outline-none after:absolute after:inset-0 after:content-['']"
          title={plant.name}
        >
          <Typography
            as="span"
            variant="label-md-bold"
            className={done ? "text-vesper-text-secondary" : ""}
          >
            {plant.name}
          </Typography>
        </Link>
        <Typography
          as="span"
          variant="label-sm"
          className="flex items-center gap-vesper-2 whitespace-nowrap text-vesper-text-tertiary [&_*]:whitespace-nowrap"
        >
          {status}
        </Typography>
      </span>
      <button
        type="button"
        className="sprout-water-button relative z-10"
        data-kind={kind}
        data-just={justDone}
        aria-pressed={done}
        aria-label={
          done
            ? `Undo: ${verb.toLowerCase()} ${plant.name}`
            : `${kind === "water" ? "Water" : "Feed"} ${plant.name}`
        }
        onClick={toggle}
      >
        {kind === "water" ? (
          done ? (
            <DropletSolid width={20} height={20} />
          ) : (
            <Droplet width={20} height={20} />
          )
        ) : (
          <Granules width={20} height={20} />
        )}
      </button>
    </li>
  );
}
