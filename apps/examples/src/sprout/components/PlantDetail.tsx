import { useEffect, useRef, useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { FormInputMessage } from "@tenstorrent/vesper/form-input-message";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import {
  Checkmark,
  ClockCounterClockwise,
  Ellipses,
  Trash,
} from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { Modal } from "@tenstorrent/vesper/modal";
import { TextArea } from "@tenstorrent/vesper/text-area";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { addToast } from "@tenstorrent/vesper/toast";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Typography } from "@tenstorrent/vesper/typography";

import {
  eventsFor,
  feedStatus,
  HEALTH,
  latestHealth,
  repotStatus,
  repotWhen,
  waterInterval,
  waterStatus,
  type CareEvent,
  type CareKind,
  type Health,
  type Note,
  type Plant,
} from "../lib/care";
import { CARE_VERB, removeWithUndo } from "../lib/careText";
import { addDays, dayDiff, format, now, startOfDay } from "../lib/clock";
import { plantStates, poseOf, waterLeft } from "../lib/plan";
import { setParams } from "../lib/router";
import { lightOf, speciesOf } from "../lib/species";
import {
  addNote,
  deleteNote,
  logCare,
  redate,
  removeEvents,
  restoreNote,
  setDate,
  undoToday,
  useData,
  type Data,
} from "../lib/store";
import { CareIcon } from "./CareIcon";
import { HealthMark } from "./HealthMark";
import { DropletSolid, Granules, Pen, PotUp } from "./icons";
import { PlantGlyph } from "./PlantGlyph";
import { WaterHistory } from "./WaterHistory";
import { WaterMeter } from "./WaterMeter";

const PAST: Record<CareKind, string> = {
  water: "watered",
  feed: "fed",
  repot: "repotted",
};

export function logWithUndo(plant: Plant, kind: CareKind, at?: Date) {
  const [event] = logCare([plant.id], kind, at);
  addToast({
    content: `${plant.name} ${PAST[kind]}${at && dayDiff(now(), at) === 1 ? " yesterday" : ""}`,
    timeout: 5000,
    action: {
      content: "Undo",
      handler: () => removeEvents([event.id]),
      altText: `Undo: ${plant.name} ${PAST[kind]}`,
    },
  });
}

/**
 * Water, Feed and Note: the weekly actions. Water and Feed keep their place
 * and width once done, step down to tertiary with a check, and tap again to
 * undo, like the droplets on Today. The button shows the result, so there's
 * no toast.
 */
export function CareActions({
  plant,
  data,
  stretch = false,
}: {
  plant: Plant;
  data: Data;
  stretch?: boolean;
}) {
  const at = now();
  const water = waterStatus(plant, data.events, at, data.hemisphere);
  const feed = feedStatus(plant, data.events, at, data.hemisphere);
  return (
    <div className={`flex gap-vesper-2 ${stretch ? "w-full" : ""}`}>
      <Button
        variant={water.wateredToday ? "tertiary" : "primary"}
        data-action="water"
        aria-pressed={water.wateredToday}
        aria-label={
          water.wateredToday
            ? `Watered today. Undo watering ${plant.name}`
            : `Water ${plant.name}`
        }
        iconLeft={water.wateredToday ? <Checkmark /> : <DropletSolid />}
        onClick={() =>
          water.wateredToday
            ? undoToday(plant.id, "water")
            : logCare([plant.id], "water")
        }
        className={stretch ? "flex-[1.4]" : "min-w-[9rem]"}
      >
        {water.wateredToday ? "Watered" : "Water"}
      </Button>
      <Button
        variant="tertiary"
        aria-pressed={feed.fedToday}
        aria-label={
          feed.fedToday
            ? `Fed today. Undo feeding ${plant.name}`
            : `Feed ${plant.name}`
        }
        iconLeft={feed.fedToday ? <Checkmark /> : <Granules />}
        onClick={() =>
          feed.fedToday
            ? undoToday(plant.id, "feed")
            : logCare([plant.id], "feed")
        }
        className={stretch ? "flex-1" : "min-w-[6.5rem]"}
      >
        {feed.fedToday ? "Fed" : "Feed"}
      </Button>
      <Button
        variant="tertiary"
        iconLeft={<Pen />}
        onClick={() => setParams({ open: "note" })}
        className={stretch ? "flex-1" : "min-w-[6.5rem]"}
      >
        Note
      </Button>
    </div>
  );
}

/** The plant's portrait shows its silhouette on Vesper's dot grid, like a specimen plate. */
function Plate({ plant, data }: { plant: Plant; data: Data }) {
  const state = plantStates({ ...data, plants: [plant] }, now())[0];
  return (
    <div
      className="flex size-[6.5rem] shrink-0 items-end justify-center rounded-vesper-3 border border-vesper-border-tertiary bg-vesper-dot-pattern-secondary pb-vesper-1 text-vesper-icon-secondary sm:size-[7.5rem] lg:size-[10rem]"
      aria-hidden="true"
    >
      <PlantGlyph
        form={speciesOf(plant.speciesId).form}
        pose={poseOf(state)}
        water={waterLeft(state)}
        size={104}
        className="h-[88%] w-auto"
      />
    </div>
  );
}

export function PlantDetail({
  plant,
  level,
}: {
  plant: Plant;
  level: "h1" | "h2";
}) {
  const data = useData();
  const at = now();
  const species = speciesOf(plant.speciesId);
  const water = waterStatus(plant, data.events, at, data.hemisphere);
  const health = latestHealth(data.notes, plant.id);
  const latestNoteId = data.notes
    .filter((note) => note.plantId === plant.id)
    .toSorted((a, b) => b.at.localeCompare(a.at))[0]?.id;
  const sub = level === "h1" ? "h2" : "h3";

  return (
    <article
      className="flex min-w-0 flex-col gap-vesper-10"
      aria-labelledby="plant-name"
    >
      {/* identity, like the tag that came in the pot */}
      <header className="flex items-start gap-vesper-4 sm:gap-vesper-6">
        <Plate plant={plant} data={data} />
        <div className="flex min-w-0 flex-1 flex-col gap-vesper-2 pt-vesper-1">
          <div className="flex items-start justify-between gap-vesper-3">
            <Typography
              as={level}
              id="plant-name"
              variant="heading-md"
              className="min-w-0 break-words"
            >
              {plant.name}
            </Typography>
            <Menu
              as={IconButton}
              variant="ghost"
              size="md"
              icon={<Ellipses />}
              aria-label={`More for ${plant.name}`}
              align="end"
              width={240}
              className="-mt-vesper-1 -mr-vesper-2"
              items={[
                {
                  text: "Edit plant",
                  icon: <Pen />,
                  onSelect: () => setParams({ open: "edit" }),
                },
                {
                  text: "Log repot",
                  icon: <PotUp />,
                  description: "Moved into a new pot today",
                  onSelect: () => logWithUndo(plant, "repot"),
                },
                {
                  text: "Watered yesterday",
                  icon: <ClockCounterClockwise />,
                  description: "Log a watering you forgot",
                  style:
                    water.daysSince === 0 || water.daysSince === 1
                      ? "disabled"
                      : "default",
                  onSelect: () => {
                    const yesterday = addDays(at, -1);
                    yesterday.setHours(19, 0, 0, 0);
                    logWithUndo(plant, "water", yesterday);
                  },
                },
                {
                  text: "Delete plant…",
                  icon: <Trash />,
                  style: "danger",
                  onSelect: () => setParams({ open: "delete" }),
                },
              ]}
            />
          </div>
          <Typography
            variant="copy-sm"
            className="text-vesper-text-secondary italic"
            translate="no"
          >
            {species.latin}
          </Typography>
          <Typography variant="copy-sm" className="text-vesper-text-tertiary">
            {`${plant.room} · ${lightOf(plant.light).label} · ${plant.potCm}\u00a0cm pot`}
          </Typography>
          {health?.health && (
            <Typography
              as="p"
              variant="copy-sm"
              className="flex items-center gap-vesper-2 text-vesper-text-tertiary"
            >
              <HealthMark health={health.health} />
              <span className="text-vesper-text-primary">
                {HEALTH.find((item) => item.value === health.health)?.label}
              </span>
              {/* the latest note shows its own date below, so say it only for an older one */}
              {health.id !== latestNoteId && (
                <span>{`· noted ${format.ago(new Date(health.at), at)}`}</span>
              )}
            </Typography>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 gap-vesper-10 md:grid-cols-[minmax(0,1fr)_minmax(0,16rem)] md:gap-vesper-12">
        <div className="flex flex-col gap-vesper-8">
          <NextWater plant={plant} data={data} />
          <LatestNote
            plant={plant}
            data={data}
            healthShown={health?.id ?? null}
          />
        </div>
        <Schedule plant={plant} data={data} sub={sub} />
      </div>

      <section
        aria-labelledby="history-title"
        className="flex flex-col gap-vesper-4"
      >
        <Typography as={sub} id="history-title" variant="heading-sm">
          Water history
        </Typography>
        <WaterHistory
          plant={plant}
          events={data.events}
          notes={data.notes}
          hemisphere={data.hemisphere}
          at={at}
        />
      </section>

      <div className="grid grid-cols-1 gap-vesper-10 md:grid-cols-2 md:gap-vesper-12">
        <Notes plant={plant} data={data} sub={sub} />
        <CareLog plant={plant} data={data} sub={sub} />
      </div>
    </article>
  );
}

function NextWater({ plant, data }: { plant: Plant; data: Data }) {
  const at = now();
  const water = waterStatus(plant, data.events, at, data.hemisphere);
  const dueDate = addDays(startOfDay(at), Math.max(0, water.daysLeft));
  let label = "Water in";
  let value = (
    <>
      {water.daysLeft}
      <Typography
        as="span"
        variant="heading-sm"
        className="ml-vesper-1 text-vesper-text-tertiary"
      >
        {water.daysLeft === 1 ? " day" : " days"}
      </Typography>
    </>
  );
  if (water.state === "late") {
    label = "Water now";
    value = (
      <span className="text-vesper-text-warning">
        {-water.daysLeft}
        <Typography as="span" variant="heading-sm" className="ml-vesper-1">
          {water.daysLeft === -1 ? " day late" : " days late"}
        </Typography>
      </span>
    );
  } else if (water.state === "due") {
    label = "Water";
    value = <>Today</>;
  } else if (water.state === "soon") {
    label = "Water";
    value = <>Tomorrow</>;
  }
  // a word weighs what a numeral and its unit weigh, so late stays the loudest answer
  const word = water.state === "due" || water.state === "soon";

  return (
    <section aria-label="Next watering" className="flex flex-col gap-vesper-4">
      <div className="flex flex-col gap-vesper-3">
        <Typography variant="label-sm" className="text-vesper-text-tertiary">
          {label}
        </Typography>
        <Typography
          as="p"
          variant={word ? "heading-xl" : "display-sm"}
          className="flex min-h-[3.5rem] items-end tabular-nums"
        >
          {value}
        </Typography>
      </div>
      <WaterMeter interval={water.interval} left={water.daysLeft} size="md" />
      <Typography variant="copy-sm" className="text-vesper-text-secondary">
        {water.wateredToday && water.last
          ? `Watered today at ${format.time(water.last)}. Next on ${format.weekday(dueDate)}, ${format.monthDay(dueDate)}.`
          : water.last
            ? `Last watered ${format.ago(water.last, at)}${water.state === "later" || water.state === "soon" ? `, due ${format.weekday(dueDate)}, ${format.monthDay(dueDate)}` : ""}.`
            : "Not watered yet in Sprout."}
      </Typography>
      <div className="hidden pt-vesper-2 lg:block">
        <CareActions plant={plant} data={data} />
      </div>
    </section>
  );
}

/** The latest note, so how it's doing is on the first screen. */
function LatestNote({
  plant,
  data,
  healthShown,
}: {
  plant: Plant;
  data: Data;
  /** the note whose health the tag above already shows */
  healthShown: string | null;
}) {
  const latest = data.notes
    .filter((note) => note.plantId === plant.id)
    .toSorted((a, b) => b.at.localeCompare(a.at))[0];
  if (!latest) return null;
  return (
    <div className="flex flex-col gap-vesper-2 border-l-2 border-vesper-border-secondary pl-vesper-4">
      <NoteMeta note={latest} hideHealth={latest.id === healthShown} />
      <Typography variant="copy-sm" className="line-clamp-3">
        {latest.text}
      </Typography>
    </div>
  );
}

function NoteMeta({
  note,
  hideHealth = false,
}: {
  note: Note;
  hideHealth?: boolean;
}) {
  const at = now();
  return (
    <Typography
      variant="label-sm"
      className="flex items-center gap-vesper-2 whitespace-nowrap text-vesper-text-tertiary [&_*]:whitespace-nowrap"
    >
      {format.ago(new Date(note.at), at).replace(/^./, (c) => c.toUpperCase())}
      {note.health && !hideHealth && (
        <>
          <span aria-hidden="true">·</span>
          <HealthMark health={note.health} />
          <span className="text-vesper-text-secondary">
            {HEALTH.find((item) => item.value === note.health)?.label}
          </span>
        </>
      )}
    </Typography>
  );
}

const sign = (days: number) =>
  days === 0 ? "±0" : days > 0 ? `+${days}` : `\u2212${-days}`;

/** The schedule shows its math, like a receipt: kind, pot, light and season. */
function Schedule({
  plant,
  data,
  sub,
}: {
  plant: Plant;
  data: Data;
  sub: "h2" | "h3";
}) {
  const at = now();
  const interval = waterInterval(plant, at, data.hemisphere);
  const feed = feedStatus(plant, data.events, at, data.hemisphere);
  const repot = repotStatus(plant, data.events, at);
  const [base, ...adjustments] = interval.parts;
  const rows: [string, string][] = [
    [base.label, format.days(base.days)],
    ...adjustments.map(
      (part) => [part.label, sign(part.days)] as [string, string],
    ),
  ];
  const repotEvery =
    repot.every % 12 === 0
      ? `${repot.every / 12} ${repot.every === 12 ? "year" : "years"}`
      : `${repot.every} months`;

  return (
    <section
      aria-labelledby="schedule-title"
      className="flex flex-col gap-vesper-3"
    >
      <Typography
        as={sub}
        id="schedule-title"
        variant="label-sm"
        className="text-vesper-text-tertiary"
      >
        Schedule
      </Typography>
      <table className="w-full border-collapse">
        <tbody>
          {rows.map(([name, value]) => (
            <tr key={name} className="border-b border-vesper-border-tertiary">
              <th
                scope="row"
                className="py-vesper-2 pr-vesper-4 text-left font-normal"
              >
                <Typography
                  as="span"
                  variant="copy-sm"
                  className="text-vesper-text-secondary"
                >
                  {name}
                </Typography>
              </th>
              <td className="py-vesper-2 text-right whitespace-nowrap tabular-nums">
                <Typography
                  as="span"
                  variant="copy-sm"
                  className="text-vesper-text-secondary"
                >
                  {value}
                </Typography>
              </td>
            </tr>
          ))}
          <tr>
            <th
              scope="row"
              className="py-vesper-2 pr-vesper-4 text-left font-normal"
            >
              <Typography as="span" variant="copy-sm-bold">
                Water every
              </Typography>
            </th>
            <td className="py-vesper-2 text-right whitespace-nowrap tabular-nums">
              <Typography as="span" variant="copy-sm-bold">
                {format.days(interval.days)}
              </Typography>
            </td>
          </tr>
        </tbody>
      </table>
      <dl className="m-0 flex flex-col gap-vesper-2">
        <div className="flex items-start gap-vesper-2">
          <dt className="pt-[2px]">
            <CareIcon kind="feed" size={14} />
            <span className="sr-only">Feed</span>
          </dt>
          <Typography
            as="dd"
            variant="copy-sm"
            className="m-0 text-vesper-text-secondary"
          >
            {`Feed every ${Math.round(feed.interval / 7)} weeks${feed.slowed ? " in winter" : ""}`}
            {feed.due && !feed.fedToday ? (
              <span className="text-vesper-text-warning"> · due now</span>
            ) : feed.last ? (
              ` · fed ${format.ago(feed.last, at)}`
            ) : (
              ""
            )}
          </Typography>
        </div>
        <div className="flex items-start gap-vesper-2">
          <dt className="pt-[2px]">
            <CareIcon kind="repot" size={14} />
            <span className="sr-only">Repot</span>
          </dt>
          <Typography
            as="dd"
            variant="copy-sm"
            className="m-0 text-vesper-text-secondary"
          >
            {`Repot every ${repotEvery}`}
            {repot.due ? (
              <>
                {" · "}
                <span className="text-vesper-text-warning">
                  {`${format.months(repot.months)} in its pot`}
                </span>
                {`, ${repotWhen(at, data.hemisphere).toLowerCase()}`}
              </>
            ) : (
              ` · ${repot.months < 1 ? "new pot this month" : `${format.months(repot.months)} in its pot`}`
            )}
          </Typography>
        </div>
      </dl>
    </section>
  );
}

/** A quiet ⋯ on a logged entry: fix its date, or remove it. On desktop it shows on hover or focus. */
function EntryMenu({
  label,
  onRemove,
  removeText,
  id,
}: {
  label: string;
  onRemove: () => void;
  removeText: string;
  id: string;
}) {
  return (
    <Menu
      as={IconButton}
      variant="ghost"
      size="md"
      icon={<Ellipses />}
      aria-label={label}
      align="end"
      width={200}
      className="sprout-reveal -mr-vesper-2"
      items={[
        {
          text: "Change date…",
          icon: <ClockCounterClockwise />,
          onSelect: () => setParams({ open: "date", entry: id }),
        },
        {
          text: removeText,
          icon: <Trash />,
          style: "danger",
          onSelect: onRemove,
        },
      ]}
    />
  );
}

function Notes({
  plant,
  data,
  sub,
}: {
  plant: Plant;
  data: Data;
  sub: "h2" | "h3";
}) {
  const notes = data.notes
    .filter((note) => note.plantId === plant.id)
    .toSorted((a, b) => b.at.localeCompare(a.at));
  // the latest note already sits under the actions, so this lists the ones before it
  if (notes.length === 1) return null;
  const earlier = notes.slice(1);

  return (
    <section
      aria-labelledby="notes-title"
      className="flex flex-col gap-vesper-4"
    >
      <Typography as={sub} id="notes-title" variant="heading-sm">
        {notes.length === 0 ? "Notes" : "Earlier notes"}
      </Typography>
      {notes.length === 0 ? (
        <Typography
          variant="copy-sm"
          className="border-t border-vesper-border-tertiary pt-vesper-4 text-vesper-text-tertiary"
        >
          No notes yet. New leaves, pests, a move to another window: they all
          help explain the history above.
        </Typography>
      ) : (
        <ul className="m-0 list-none border-t border-vesper-border-tertiary p-0">
          {earlier.map((note) => (
            <li
              key={note.id}
              className="sprout-reveal-row flex items-start gap-vesper-3 border-b border-vesper-border-tertiary py-vesper-3"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-vesper-2">
                <NoteMeta note={note} />
                <Typography variant="copy-sm">{note.text}</Typography>
              </div>
              <EntryMenu
                id={note.id}
                label={`Note from ${format.monthDay(new Date(note.at))}: more`}
                removeText="Delete note"
                onRemove={() => {
                  const removed = deleteNote(note.id);
                  if (!removed) return;
                  addToast({
                    content: "Note deleted",
                    timeout: 6000,
                    action: {
                      content: "Undo",
                      handler: () => restoreNote(removed),
                      altText: "Undo deleting the note",
                    },
                  });
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Fix the date of a logged watering, feed, repot or note. Most fixes are "it
 * was yesterday", so the last week is one tap, in the week strip's own day
 * cells. "Earlier…" opens a date field.
 */
export function RedateModal({
  entryId,
  open,
  onClose,
}: {
  entryId: string | null;
  open: boolean;
  onClose: () => void;
}) {
  const data = useData();
  const event = data.events.find((entry) => entry.id === entryId);
  const note = data.notes.find((entry) => entry.id === entryId);
  const target = event ?? note;
  const plant = data.plants.find((entry) => entry.id === target?.plantId);
  const [value, setValue] = useState("");
  const [earlier, setEarlier] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const today = startOfDay(now());
  const week = Array.from({ length: 7 }, (_, index) =>
    addDays(today, index - 6),
  );
  const inWeek = (iso: string) =>
    week.some((day) => format.isoDay(day) === iso);
  useEffect(() => {
    if (!open || !target) return;
    const logged = format.isoDay(new Date(target.at));
    setValue(logged);
    setEarlier(!week.some((day) => format.isoDay(day) === logged));
    // the logged date is read once, when the modal opens for an entry
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [open, target?.id]);
  useEffect(() => {
    if (earlier) field.current?.focus();
  }, [earlier]);
  if (!target || !plant) return null;
  const what = event ? CARE_VERB[event.kind] : "Note";
  const todayIso = format.isoDay(today);
  const pick = (iso: string) => setValue(iso);
  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="Change date"
      description={`${what} · ${plant.name}`}
      className="sheet-on-phone"
    >
      <form
        className="flex flex-col gap-vesper-6"
        onSubmit={(submitEvent) => {
          submitEvent.preventDefault();
          if (!value || value > todayIso) return;
          const [year, month, day] = value.split("-").map(Number);
          const previous = redate(target.id, new Date(year, month - 1, day));
          onClose();
          if (previous)
            addToast({
              content: `Moved to ${format.monthDay(new Date(year, month - 1, day))}`,
              timeout: 6000,
              action: {
                content: "Undo",
                handler: () => setDate(previous.id, previous.at),
                altText: "Undo changing the date",
              },
            });
        }}
      >
        <div className="flex flex-col gap-vesper-3">
          <Typography as="span" id="redate-label" variant="label-sm">
            Day
          </Typography>
          {/* focus moves between the radios inside, not to the group */}
          {/* oxlint-disable-next-line jsx-a11y/interactive-supports-focus */}
          <div
            role="radiogroup"
            aria-labelledby="redate-label"
            className="grid grid-cols-7"
            onKeyDown={(keyEvent) => {
              if (keyEvent.key !== "ArrowLeft" && keyEvent.key !== "ArrowRight")
                return;
              keyEvent.preventDefault();
              const index = week.findIndex(
                (day) => format.isoDay(day) === value,
              );
              const next = Math.min(
                6,
                Math.max(
                  0,
                  (index < 0 ? 6 : index) +
                    (keyEvent.key === "ArrowLeft" ? -1 : 1),
                ),
              );
              pick(format.isoDay(week[next]));
              const cell = keyEvent.currentTarget.children[next];
              if (cell instanceof HTMLElement) cell.focus();
            }}
          >
            {week.map((day) => {
              const iso = format.isoDay(day);
              const checked = value === iso;
              const isToday = iso === todayIso;
              return (
                <button
                  key={iso}
                  type="button"
                  // a day cell is laid out like the week strip's, which a
                  // native radio can't be
                  // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                  role="radio"
                  aria-checked={checked}
                  aria-label={
                    isToday
                      ? `Today, ${format.fullDate(day)}`
                      : format.fullDate(day)
                  }
                  tabIndex={checked || (!inWeek(value) && isToday) ? 0 : -1}
                  onClick={() => pick(iso)}
                  className="sprout-focus group flex cursor-pointer flex-col items-center gap-vesper-2 rounded-vesper-2 py-vesper-2"
                >
                  <Typography
                    as="span"
                    variant="label-sm"
                    aria-hidden="true"
                    className={
                      isToday
                        ? "text-vesper-text-primary"
                        : "text-vesper-text-tertiary"
                    }
                  >
                    {format.weekdayShort(day)}
                  </Typography>
                  <span
                    aria-hidden="true"
                    className={`flex size-vesper-8 items-center justify-center rounded-full transition-colors duration-vesper-fast ${
                      checked
                        ? "bg-vesper-tint-neutral-300"
                        : "group-hover:bg-vesper-state-neutral-hover"
                    }`}
                  >
                    <Typography
                      as="span"
                      variant={isToday ? "label-md-bold" : "label-md"}
                      className="tabular-nums"
                    >
                      {day.getDate()}
                    </Typography>
                  </span>
                </button>
              );
            })}
          </div>
          {earlier ? (
            <div className="flex flex-col gap-vesper-2">
              <Typography as="label" htmlFor="entry-date" variant="label-sm">
                Earlier date
              </Typography>
              <TextInput
                id="entry-date"
                ref={field}
                type="date"
                max={todayIso}
                value={value}
                onChange={(changeEvent) => setValue(changeEvent.target.value)}
              />
            </div>
          ) : (
            <TextButton
              type="button"
              size="sm"
              variant="subtle"
              className="sprout-hit relative self-start"
              onClick={() => setEarlier(true)}
            >
              Earlier…
            </TextButton>
          )}
        </div>
        <div className="flex justify-end gap-vesper-3">
          <Button type="button" variant="tertiary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save date</Button>
        </div>
      </form>
    </Modal>
  );
}

/** Write a note: short, so it's a Modal that rises from the bottom on phones. */
export function NoteModal({
  plant,
  open,
  onClose,
}: {
  plant: Plant | null;
  open: boolean;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [health, setHealth] = useState<Health | "">("");
  const [tried, setTried] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    // start a fresh note each time the modal opens
    // oxlint-disable-next-line react/set-state-in-effect
    setText("");
    setHealth("");
    setTried(false);
    const timer = setTimeout(() => field.current?.focus(), 60);
    return () => clearTimeout(timer);
  }, [open]);
  if (!plant) return null;
  const missing = text.trim() === "";
  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={`Note on ${plant.name}`}
      description={format.fullDate(now())}
      className="sheet-on-phone"
      width={480}
    >
      <form
        noValidate
        className="flex flex-col gap-vesper-6"
        onSubmit={(event) => {
          event.preventDefault();
          setTried(true);
          if (missing) {
            field.current?.focus();
            return;
          }
          addNote(plant.id, text.trim(), health || null);
          onClose();
        }}
      >
        <div className="flex flex-col gap-vesper-2">
          <Typography as="label" htmlFor="note-text" variant="label-sm">
            What changed
          </Typography>
          <TextArea
            id="note-text"
            ref={field}
            height={96}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="e.g. New leaf unfurling"
            variant={tried && missing ? "error" : "default"}
            aria-describedby="note-text-message"
          />
          <FormInputMessage id="note-text-message" variant="error" size="lg">
            {tried && missing ? "Write a few words first." : undefined}
          </FormInputMessage>
        </div>
        <div className="flex flex-col gap-vesper-2">
          <Typography as="span" id="note-health" variant="label-sm">
            How it’s doing
          </Typography>
          <Toggle
            size="md"
            aria-labelledby="note-health"
            value={health}
            onValueChange={(value) =>
              setHealth(
                HEALTH.find((item) => item.value === value)?.value ?? "",
              )
            }
            options={HEALTH.map((item) => ({
              value: item.value,
              text: item.label,
            }))}
          />
          <Typography variant="copy-xs" className="text-vesper-text-secondary">
            Optional. Struggling notes also show in Needs a look.
          </Typography>
        </div>
        <div className="flex justify-end gap-vesper-3">
          <Button type="button" variant="tertiary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Add note</Button>
        </div>
      </form>
    </Modal>
  );
}

function CareLog({
  plant,
  data,
  sub,
}: {
  plant: Plant;
  data: Data;
  sub: "h2" | "h3";
}) {
  const [all, setAll] = useState(false);
  const at = now();
  const events = data.events
    .filter((event) => event.plantId === plant.id && new Date(event.at) <= at)
    .toSorted((a, b) => b.at.localeCompare(a.at));
  const shown = all ? events : events.slice(0, 7);
  const lateness = lateByEvent(plant, data);

  return (
    <section aria-labelledby="log-title" className="flex flex-col gap-vesper-4">
      <Typography as={sub} id="log-title" variant="heading-sm">
        Care log
      </Typography>
      <ul className="m-0 list-none border-t border-vesper-border-tertiary p-0">
        {shown.map((event) => {
          const late = lateness.get(event.id) ?? 0;
          return (
            <li
              key={event.id}
              className="sprout-reveal-row flex min-h-vesper-12 items-center gap-vesper-3 border-b border-vesper-border-tertiary py-vesper-1"
            >
              <CareIcon kind={event.kind} />
              <Typography
                as="span"
                variant="label-sm"
                className="min-w-0 flex-1 truncate"
              >
                {CARE_VERB[event.kind]}
                {late > 0 && (
                  <span className="text-vesper-text-warning">{` · ${format.days(late)} late`}</span>
                )}
              </Typography>
              <Typography
                as="span"
                variant="label-sm"
                className="whitespace-nowrap text-vesper-text-tertiary tabular-nums"
              >
                {format.logged(new Date(event.at), at)}
              </Typography>
              <EntryMenu
                id={event.id}
                label={`${CARE_VERB[event.kind]} ${format.monthDay(new Date(event.at))}: more`}
                removeText="Remove"
                onRemove={() => removeWithUndo(event, plant.name)}
              />
            </li>
          );
        })}
      </ul>
      {events.length > 7 && (
        <TextButton
          size="sm"
          variant="subtle"
          className="sprout-hit-lg relative self-start"
          onClick={() => setAll((value) => !value)}
        >
          {all ? "Show less" : `Show all ${events.length}`}
        </TextButton>
      )}
    </section>
  );
}

/** How late each watering was, against the schedule at the time. */
function lateByEvent(plant: Plant, data: Data): Map<string, number> {
  const waterings = eventsFor(data.events, plant.id, "water").toReversed();
  const result = new Map<string, number>();
  waterings.forEach((event: CareEvent, index) => {
    const previous = waterings[index - 1];
    if (!previous) return;
    const interval = waterInterval(
      plant,
      new Date(previous.at),
      data.hemisphere,
    ).days;
    const late = dayDiff(new Date(event.at), new Date(previous.at)) - interval;
    if (late > 0) result.set(event.id, late);
  });
  return result;
}
