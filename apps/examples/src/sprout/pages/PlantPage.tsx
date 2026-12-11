import { Fragment, useEffect, useRef, useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Add, Ellipses, Trash } from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import { HistoryChart } from "../components/HistoryChart";
import { CARE_ICON, DropIcon, FeedIcon, RepotIcon } from "../components/icons";
import { PlantMark } from "../components/PlantMark";
import {
  logWithUndo,
  removeLogWithUndo,
  removeNoteWithUndo,
} from "../lib/actions";
import { dayOf, formatDay, formatPast, today } from "../lib/clock";
import {
  type CareEvent,
  type CareKind,
  type Garden,
  type Note,
  type Plant,
  type Season,
  CARE_PAST,
  CONDITION_LABEL,
  LIGHT_LABEL,
  SEASON_FACTOR,
  SEASON_LABEL,
  dueAfter,
  dueRelative,
  eventsOf,
  intervalFor,
  lastOf,
  nextSeasonStart,
  notesOf,
  potFactor,
  seasonOf,
  seasonStart,
  speciesOf,
  waterDays,
  waterState,
} from "../lib/model";
import { navigate } from "../lib/router";
import { useGarden } from "../lib/store";
import { openFromUrl, openOverlay } from "../lib/ui";

const ACTIONS: { kind: CareKind; label: string; icon: React.ReactNode }[] = [
  { kind: "water", label: "Water", icon: <DropIcon size={16} /> },
  { kind: "feed", label: "Feed", icon: <FeedIcon size={16} /> },
  { kind: "repot", label: "Repot", icon: <RepotIcon size={16} /> },
];

/** One tap logs it (a double tap logs once), and the toast offers Undo. */
function useLogger(plant: Plant | undefined) {
  const last = useRef<{ kind: CareKind; at: number } | null>(null);
  return (kind: CareKind) => {
    if (!plant) return;
    const at = Date.now();
    if (
      last.current &&
      last.current.kind === kind &&
      at - last.current.at < 1000
    )
      return;
    last.current = { kind, at };
    logWithUndo(plant, kind);
  };
}

function SectionTitle({ id, children }: { id: string; children: string }) {
  return (
    <Typography as="h2" id={id} variant="heading-sm">
      {children}
    </Typography>
  );
}

function Hero({
  plant,
  garden,
  day,
}: {
  plant: Plant;
  garden: Garden;
  day: number;
}) {
  const state = waterState(plant, garden.events, day);
  const late = state.late > 0;
  const due = state.until === 0;
  return (
    <section
      aria-labelledby="next-title"
      className="flex flex-col gap-vesper-3"
    >
      <Typography
        as="h2"
        id="next-title"
        variant="label-sm"
        className="text-vesper-text-tertiary"
      >
        {due ? "Needs water" : "Next watering"}
      </Typography>
      <Typography
        variant="display-sm"
        className={`whitespace-nowrap tabular-nums [font-size:clamp(2.5rem,11vw,3.5rem)] ${late ? "text-vesper-text-warning" : "text-vesper-text-primary"}`}
      >
        {dueRelative(state, day)}
      </Typography>
      <Typography variant="copy-sm" className="text-vesper-text-secondary">
        {late ? `It was due ${formatDay(state.due)}` : formatDay(state.due)}
      </Typography>
    </section>
  );
}

function RemoveButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <Tooltip content={label} delayDuration={300}>
      <IconButton
        className="row-tool"
        variant="ghost"
        size="sm"
        icon={<Trash width={16} height={16} />}
        aria-label={label}
        onClick={onClick}
      />
    </Tooltip>
  );
}

function NoteItem({ note }: { note: Note }) {
  const day = dayOf(new Date(note.at));
  return (
    <li className="row flex gap-vesper-3 py-vesper-3">
      <div className="flex min-w-0 flex-1 flex-col gap-vesper-2">
        <Typography
          as="span"
          variant="label-sm"
          className="whitespace-nowrap text-vesper-text-tertiary"
        >
          {formatPast(day)}
          {note.condition && (
            <span
              className={
                note.condition === "struggling"
                  ? "text-vesper-text-warning"
                  : "text-vesper-text-secondary"
              }
            >
              {" "}
              · {CONDITION_LABEL[note.condition]}
            </span>
          )}
        </Typography>
        {note.text && (
          <Typography variant="copy-sm" className="text-vesper-text-primary">
            {note.text}
          </Typography>
        )}
      </div>
      <RemoveButton
        label={`Remove note from ${formatPast(day)}`}
        onClick={() => removeNoteWithUndo(note)}
      />
    </li>
  );
}

function Notes({ plant, garden }: { plant: Plant; garden: Garden }) {
  const notes = notesOf(garden, plant.id);
  return (
    <section aria-labelledby="notes-title">
      <div className="flex items-center justify-between gap-vesper-3">
        <SectionTitle id="notes-title">Notes</SectionTitle>
        <Button
          variant="tertiary"
          size="sm"
          iconLeft={<Add width={16} height={16} />}
          onClick={() => openOverlay({ kind: "note", plantId: plant.id })}
        >
          Add note
        </Button>
      </div>
      {notes.length ? (
        <ul className="mt-vesper-2 flex flex-col divide-y divide-vesper-border-tertiary">
          {notes.map((note) => (
            <NoteItem key={note.id} note={note} />
          ))}
        </ul>
      ) : (
        <Typography
          variant="copy-sm"
          className="mt-vesper-3 text-vesper-text-secondary"
        >
          A note records how {plant.name} is doing, like a new leaf or a
          yellowing one, and marks its condition on the history.
        </Typography>
      )}
    </section>
  );
}

const LOG_PREVIEW = 6;

function CareLog({ plant, garden }: { plant: Plant; garden: Garden }) {
  const [all, setAll] = useState(false);
  const events = eventsOf(garden, plant.id);
  // how late each watering was, against the cycle before it
  const watered = [...new Set(waterDays(garden.events, plant.id))];
  const lateness = new Map<number, number>();
  watered.forEach((day, i) => {
    if (i > 0) lateness.set(day, day - dueAfter(plant, watered[i - 1]));
  });
  const shown = all ? events : events.slice(0, LOG_PREVIEW);
  return (
    <section aria-labelledby="log-title">
      <SectionTitle id="log-title">Care log</SectionTitle>
      {events.length ? (
        <>
          <ul className="mt-vesper-2 flex flex-col divide-y divide-vesper-border-tertiary">
            {shown.map((event: CareEvent) => {
              const day = dayOf(new Date(event.at));
              const Icon = CARE_ICON[event.kind];
              const late =
                event.kind === "water" ? lateness.get(day) : undefined;
              return (
                <li
                  key={event.id}
                  className="row flex items-center gap-vesper-3 py-vesper-2"
                >
                  <span className="flex shrink-0 text-vesper-icon-tertiary">
                    <Icon size={16} />
                  </span>
                  <Typography
                    as="span"
                    variant="label-md"
                    className="w-[5.5rem] shrink-0 whitespace-nowrap text-vesper-text-primary"
                  >
                    {CARE_PAST[event.kind]}
                  </Typography>
                  <Typography
                    as="span"
                    variant="label-sm"
                    className="min-w-0 flex-1 truncate whitespace-nowrap tabular-nums text-vesper-text-secondary"
                  >
                    {formatPast(day)}
                    {late !== undefined && late > 0 && (
                      <span className="text-vesper-text-warning">
                        {" "}
                        · {late}&nbsp;{late === 1 ? "day" : "days"} late
                      </span>
                    )}
                  </Typography>
                  <RemoveButton
                    label={`Remove log: ${CARE_PAST[event.kind]}, ${formatPast(day)}`}
                    onClick={() => removeLogWithUndo(event)}
                  />
                </li>
              );
            })}
          </ul>
          {events.length > LOG_PREVIEW && (
            <TextButton
              className="relative mt-vesper-3 before:absolute before:-inset-x-vesper-2 before:-inset-y-vesper-4 before:content-['']"
              variant="subtle"
              size="sm"
              onClick={() => setAll(!all)}
            >
              {all ? "Show fewer" : `Show all ${events.length}`}
            </TextButton>
          )}
        </>
      ) : (
        <Typography
          variant="copy-sm"
          className="mt-vesper-3 text-vesper-text-secondary"
        >
          Nothing logged yet.
        </Typography>
      )}
    </section>
  );
}

const SEASON_ORDER: Season[] = ["winter", "spring", "summer", "autumn"];

/** "a 24 cm pot", "an 18 cm pot": the article follows how the number is said. */
function aPot(cm: number) {
  return `${/^(8|11|18)/.test(String(cm)) ? "an" : "a"} ${cm}\u00a0cm pot`;
}

/**
 * The plant's year, drawn: four seasons in one bar, starting with this one.
 * Each season has a tick per watering at that season's interval, so "less
 * often in winter" shows before any number is read. Today is a line in the
 * current season.
 */
function Schedule({
  plant,
  garden,
  day,
}: {
  plant: Plant;
  garden: Garden;
  day: number;
}) {
  const season = seasonOf(day);
  const first = SEASON_ORDER.indexOf(season);
  const order = [0, 1, 2, 3].map((i) => SEASON_ORDER[(first + i) % 4]);
  const start = seasonStart(day);
  const end = nextSeasonStart(day).day;
  const progress = (day - start) / (end - start);
  const species = speciesOf(plant);
  const interval = intervalFor(plant, season);
  // each season's length, from the season that starts after it
  const lengths: Record<Season, number> = {
    winter: 90,
    spring: 92,
    summer: 92,
    autumn: 91,
  };
  // this season's ticks are real: its waterings so far, then the next due day
  // and every interval after it. Later seasons show their spacing.
  const state = waterState(plant, garden.events, day);
  const current: number[] = waterDays(garden.events, plant.id).filter(
    (d) => d >= start && d <= day,
  );
  for (let d = Math.max(state.due, day + 1); d < end; d += interval)
    current.push(d);
  const tickAt = (s: Season, k: number, count: number) =>
    s === season ? (current[k] - start) / (end - start) : (k + 0.5) / count;
  return (
    <section aria-labelledby="schedule-title">
      <SectionTitle id="schedule-title">Watering through the year</SectionTitle>
      <div
        // a drawing made of divs, so it takes the image role (an `<img>` can't
        // contain them)
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="img"
        aria-label={order
          .map((s) => `${SEASON_LABEL[s]}: every ${intervalFor(plant, s)} days`)
          .join(", ")}
        className="mt-vesper-4"
      >
        <div className="grid grid-cols-4">
          {order.map((s) => (
            <div
              key={s}
              className="flex flex-col gap-vesper-1 px-vesper-2 pb-vesper-2"
            >
              <Typography
                as="span"
                variant="label-xs"
                className="text-vesper-text-tertiary"
              >
                {SEASON_LABEL[s]}
              </Typography>
              <Typography
                as="span"
                variant={s === season ? "label-sm-bold" : "label-sm"}
                className="whitespace-nowrap tabular-nums text-vesper-text-primary"
              >
                {intervalFor(plant, s)}&nbsp;days
              </Typography>
            </div>
          ))}
        </div>
        <div className="grid h-vesper-8 grid-cols-4 overflow-hidden rounded-vesper-1 border border-vesper-border-secondary">
          {order.map((s, i) => {
            const count =
              s === season
                ? current.length
                : Math.round(lengths[s] / intervalFor(plant, s));
            return (
              <div
                key={s}
                className={`relative ${i ? "border-l border-vesper-border-secondary" : ""} ${s === season ? "bg-vesper-tint-neutral-200" : ""}`}
              >
                {s === season && (
                  <span
                    className="absolute inset-y-0 w-[2px] bg-vesper-text-primary"
                    style={{
                      left: `${Math.max(1, Math.min(99, progress * 100))}%`,
                    }}
                  />
                )}
                {/* ticks sit over today's line, each with a hairline of background around it */}
                {Array.from({ length: count }, (_, k) => (
                  <span
                    key={k}
                    className="absolute top-1/2 h-vesper-3 w-[1.5px] -translate-x-1/2 -translate-y-1/2 shadow-[0_0_0_1px_var(--vesper-color-background-primary)]"
                    style={{
                      left: `${tickAt(s, k, count) * 100}%`,
                      background: "var(--vesper-color-stone-600)",
                    }}
                  />
                ))}
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-4">
          <div className="relative h-vesper-5">
            <Typography
              as="span"
              variant="label-xs"
              className="absolute top-vesper-1 -translate-x-1/2 whitespace-nowrap text-vesper-text-secondary"
              // kept inside the drawing however early or late in the season
              style={{
                left: `clamp(1rem, ${progress * 100}%, calc(100% - 1rem))`,
              }}
            >
              Today
            </Typography>
          </div>
        </div>
      </div>
      <Typography
        variant="copy-xs"
        className="mt-vesper-2 tabular-nums text-vesper-text-tertiary"
      >
        Each tick is a watering. {species.name}: {species.summerDays} days in
        summer × {potFactor(plant.potCm).toFixed(2)} for {aPot(plant.potCm)}
        {SEASON_FACTOR[season] === 1
          ? ""
          : ` × ${SEASON_FACTOR[season]} in ${SEASON_LABEL[season].toLowerCase()}`}{" "}
        rounds to {interval}&nbsp;days.
      </Typography>
    </section>
  );
}

function Details({ plant, garden }: { plant: Plant; garden: Garden }) {
  const fed = lastOf(garden, plant.id, "feed");
  const repotted = lastOf(garden, plant.id, "repot");
  const rows: [string, string][] = [
    ["Last fed", fed === null ? "—" : formatPast(fed)],
    ["Last repotted", repotted === null ? "—" : formatPast(repotted)],
    ["In Sprout since", formatPast(dayOf(new Date(plant.addedAt)))],
  ];
  return (
    <dl className="grid grid-cols-[max-content_1fr] gap-x-vesper-6 gap-y-vesper-3">
      {rows.map(([term, value]) => (
        <div key={term} className="contents">
          <Typography
            as="dt"
            variant="label-sm"
            className="text-vesper-text-tertiary"
          >
            {term}
          </Typography>
          <Typography
            as="dd"
            variant="label-sm"
            className="m-0 tabular-nums text-vesper-text-primary"
          >
            {value}
          </Typography>
        </div>
      ))}
    </dl>
  );
}

function MissingPlant() {
  return (
    <section className="max-w-[40rem]">
      <Typography as="h1" variant="heading-lg">
        This plant isn’t in Sprout
      </Typography>
      <Typography
        variant="copy-md"
        className="mt-vesper-3 text-vesper-text-secondary"
      >
        It may have been removed. Your other plants are still on the Plants
        page.
      </Typography>
      <Button
        className="mt-vesper-6"
        variant="tertiary"
        onClick={() => navigate("/plants")}
      >
        Go to plants
      </Button>
    </section>
  );
}

export function PlantPage({ id }: { id: string }) {
  const garden = useGarden();
  const day = today();
  const plant = garden.plants.find((p) => p.id === id);
  const log = useLogger(plant);

  useEffect(() => {
    openFromUrl(id);
  }, [id]);

  if (!plant) return <MissingPlant />;
  const species = speciesOf(plant);
  const state = waterState(plant, garden.events, day);
  const wateredToday =
    eventsOf(garden, plant.id).find(
      (e) => e.kind === "water" && dayOf(new Date(e.at)) === day,
    ) ?? null;

  const actions = ACTIONS.map((action) => (
    <Button
      key={action.kind}
      variant={action.kind === "water" ? "primary" : "tertiary"}
      size="md"
      iconLeft={action.icon}
      onClick={() => log(action.kind)}
    >
      {action.label}
    </Button>
  ));

  return (
    <div className="pb-vesper-16 lg:pb-0">
      <div className="flex items-start gap-vesper-4">
        <PlantMark
          plant={plant}
          size={56}
          state={state}
          watering={wateredToday}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-vesper-2 pt-vesper-1">
          <Typography as="h1" variant="heading-lg">
            {plant.name}
          </Typography>
          <Typography variant="copy-sm" className="text-vesper-text-secondary">
            {[
              species.name,
              plant.room,
              LIGHT_LABEL[plant.light],
              `${plant.potCm}\u00a0cm pot`,
            ].map((fact, i, all) => (
              <Fragment key={fact}>
                {/* a fact never splits; lines break between facts */}
                <span className="whitespace-nowrap">
                  {fact}
                  {i < all.length - 1 && " ·"}
                </span>
                {i < all.length - 1 && " "}
              </Fragment>
            ))}
          </Typography>
        </div>
        <div className="flex shrink-0 items-center gap-vesper-2">
          <div className="hidden items-center gap-vesper-2 lg:flex">
            {actions}
          </div>
          <Menu
            as={IconButton}
            variant="ghost"
            size="md"
            icon={<Ellipses width={20} height={20} />}
            aria-label={`More for ${plant.name}`}
            align="end"
            items={[
              {
                text: "Edit plant",
                onSelect: () =>
                  openOverlay({ kind: "edit", plantId: plant.id }),
              },
              {
                text: "Remove plant…",
                style: "danger",
                onSelect: () =>
                  openOverlay({ kind: "remove", plantId: plant.id }),
              },
            ]}
          />
        </div>
      </div>

      <div className="mt-vesper-8 grid grid-cols-1 gap-vesper-12 lg:mt-vesper-10 lg:grid-cols-[minmax(0,44rem)_20rem] lg:justify-between lg:gap-vesper-16">
        <div className="flex min-w-0 flex-col gap-vesper-12">
          <Hero plant={plant} garden={garden} day={day} />
          <section
            aria-labelledby="history-title"
            className="flex flex-col gap-vesper-3"
          >
            <SectionTitle id="history-title">Watering history</SectionTitle>
            <HistoryChart plant={plant} garden={garden} day={day} />
          </section>
          <div className="hidden lg:block">
            <CareLog plant={plant} garden={garden} />
          </div>
        </div>
        <aside className="flex min-w-0 flex-col gap-vesper-12">
          <Notes plant={plant} garden={garden} />
          <div className="lg:hidden">
            <CareLog plant={plant} garden={garden} />
          </div>
          <Schedule plant={plant} garden={garden} day={day} />
          <Details plant={plant} garden={garden} />
        </aside>
      </div>

      {/* phones and tablets: the actions stay under the thumb */}
      <div className="dock fixed inset-x-0 bottom-0 z-10 border-t border-vesper-border-tertiary bg-vesper-background-primary px-vesper-4 pt-vesper-3 pb-[calc(var(--vesper-spacing-3)+env(safe-area-inset-bottom))] lg:hidden">
        <div className="mx-auto grid max-w-[40rem] grid-cols-3 gap-vesper-2 [&>*]:w-full">
          {actions}
        </div>
      </div>
    </div>
  );
}
