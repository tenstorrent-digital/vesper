import { useId, useState } from "react";

import { IconButton } from "@tenstorrent/vesper/icon-button";
import {
  CaretDown,
  CaretUp,
  Ellipses,
  Reset,
  Trash,
} from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Typography } from "@tenstorrent/vesper/typography";

import { RatingScale, SectionTitle } from "../components/fields";
import { formatGrams, formulaSummary, type Formula } from "../lib/formula";
import { formatTemp, type Unit } from "../lib/schedule";
import { RATINGS, type JournalEntry } from "../lib/store";
import { formatDuration } from "../lib/time";

interface Props {
  journal: JournalEntry[];
  unit: Unit;
  filter: string;
  setFilter: (f: string) => void;
  onBakeAgain: (f: Formula) => void;
  onDelete: (entry: JournalEntry) => void;
}

export function JournalScreen({
  journal,
  unit,
  filter,
  setFilter,
  onBakeAgain,
  onDelete,
}: Props) {
  const shown =
    filter === "all" ? journal : journal.filter((e) => e.rating === filter);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-vesper-5">
      <SectionTitle
        as="h1"
        aside={
          <Typography
            as="span"
            variant="copy-sm"
            className="text-vesper-text-tertiary"
          >
            {journal.length} bake{journal.length === 1 ? "" : "s"}
          </Typography>
        }
      >
        Journal
      </SectionTitle>

      {journal.length > 0 && (
        <div className="overflow-x-auto">
          <Toggle
            size="sm"
            aria-label="Filter by result"
            value={filter}
            onValueChange={setFilter}
            options={[{ value: "all", text: "All" }, ...RATINGS]}
          />
        </div>
      )}

      {shown.length === 0 && (
        <Typography
          variant="copy-md"
          className="py-vesper-12 text-center text-vesper-text-secondary"
        >
          {journal.length === 0
            ? "Finished bakes land here with your notes, so you can see what worked."
            : "No bakes with that result yet."}
        </Typography>
      )}

      <ol className="flex flex-col">
        {shown.map((e) => (
          <Entry
            key={e.id}
            entry={e}
            unit={unit}
            onBakeAgain={onBakeAgain}
            onDelete={onDelete}
          />
        ))}
      </ol>
    </div>
  );
}

function Entry({
  entry: e,
  unit,
  onBakeAgain,
  onDelete,
}: {
  entry: JournalEntry;
  unit: Unit;
  onBakeAgain: (f: Formula) => void;
  onDelete: (entry: JournalEntry) => void;
}) {
  const [open, setOpen] = useState(false);
  const notesId = useId();
  const ratingIndex = RATINGS.findIndex((r) => r.value === e.rating);
  const date = new Date(e.finishedAt);

  return (
    <li className="grid gap-x-vesper-6 gap-y-vesper-1 border-t border-vesper-border-tertiary py-vesper-5 sm:grid-cols-[var(--vesper-spacing-28)_minmax(0,1fr)]">
      <Typography
        as="time"
        dateTime={date.toISOString()}
        variant="label-xs-mono"
        className="eyebrow pt-vesper-1 whitespace-nowrap"
      >
        {date.toLocaleDateString([], {
          weekday: "short",
          month: "short",
          day: "numeric",
        })}
      </Typography>

      <div className="flex min-w-0 flex-col gap-vesper-2">
        <div className="flex items-start justify-between gap-vesper-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-vesper-3 gap-y-vesper-1">
            <Typography as="h2" variant="copy-md-bold">
              {e.name}
            </Typography>
            <RatingScale
              index={ratingIndex}
              label={RATINGS[ratingIndex].text}
            />
          </div>
          <Menu
            as={IconButton}
            variant="ghost"
            size="sm"
            icon={<Ellipses />}
            aria-label={`Options for ${e.name}`}
            className="-my-vesper-1 -mr-vesper-2"
            align="end"
            items={[
              {
                text: "Bake this again",
                icon: <Reset />,
                onSelect: () => onBakeAgain(e.formula),
              },
              {
                text: "Delete entry",
                icon: <Trash />,
                style: "danger",
                onSelect: () => onDelete(e),
              },
            ]}
          />
        </div>

        <Typography variant="copy-sm" className="text-vesper-text-tertiary">
          {formulaSummary(e.formula)} · {e.formula.loaves}&nbsp;×&nbsp;
          {formatGrams(e.formula.loafWeight)} ·{" "}
          {formatTemp(e.kitchenTempC, unit)} ·{" "}
          {formatDuration((e.finishedAt - e.startedAt) / 60_000)}
        </Typography>

        {e.notes && (
          <Typography variant="copy-sm" className="break-words">
            {e.notes}
          </Typography>
        )}

        {e.stepNotes.length > 0 && (
          <div className="flex flex-col gap-vesper-2">
            <div>
              <TextButton
                size="sm"
                variant="subtle"
                iconRight={open ? <CaretUp /> : <CaretDown />}
                aria-expanded={open}
                aria-controls={notesId}
                onClick={() => setOpen(!open)}
              >
                {e.stepNotes.length} step note
                {e.stepNotes.length === 1 ? "" : "s"}
              </TextButton>
            </div>
            <dl
              id={notesId}
              hidden={!open}
              className="flex flex-col gap-vesper-2 border-l border-vesper-border-secondary pl-vesper-3"
            >
              {e.stepNotes.map((n, i) => (
                <div key={i} className="flex flex-col">
                  <Typography
                    as="dt"
                    variant="copy-xs"
                    className="text-vesper-text-tertiary"
                  >
                    {n.title}
                  </Typography>
                  <Typography
                    as="dd"
                    variant="copy-sm"
                    className="break-words text-vesper-text-secondary"
                  >
                    {n.note}
                  </Typography>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </li>
  );
}
