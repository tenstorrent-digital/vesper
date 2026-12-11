import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Combobox } from "@tenstorrent/vesper/combobox";
import { FormInputMessage } from "@tenstorrent/vesper/form-input-message";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Select } from "@tenstorrent/vesper/select";
import { Sheet } from "@tenstorrent/vesper/sheet";
import { Slider } from "@tenstorrent/vesper/slider";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { Typography } from "@tenstorrent/vesper/typography";

import { dateOfDay, dayOf, formatDay, today } from "../lib/clock";
import {
  type Light,
  type Plant,
  LIGHTS,
  LIGHT_LABEL,
  SPECIES,
  intervalFor,
  roomsOf,
  seasonOf,
  speciesOf,
  waterState,
} from "../lib/model";
import { navigate } from "../lib/router";
import { addPlant, updatePlant, useGarden } from "../lib/store";
import { StepMinusIcon, StepPlusIcon } from "./icons";
import { PlantRow } from "./PlantRow";

const NEW_ROOM = "__new";
const SPECIES_OPTIONS = SPECIES.map((s) => ({ value: s.id, label: s.name }));
const POT_MIN = 6;
const POT_MAX = 40;
const LIGHT_OPTIONS = LIGHTS.map((light) => ({
  value: light,
  label: LIGHT_LABEL[light],
}));

const pad = (n: number) => String(n).padStart(2, "0");

function toInputDate(day: number) {
  const date = dateOfDay(day);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "today", "yesterday", "Tue 8 Dec": when the new plant was last watered. */
function wateredWords(watered: number | null, day: number) {
  if (watered === null || watered >= day) return "today";
  return watered === day - 1 ? "yesterday" : formatDay(watered);
}

/** The preview before a species is picked: the row's shape, dashed, with the typed name. */
function OutlineRow({ name }: { name: string }) {
  return (
    <div className="-mx-vesper-3 flex items-center gap-vesper-3 px-vesper-3 py-vesper-3">
      <span className="size-vesper-10 shrink-0 rounded-vesper-2 border border-dashed border-vesper-border-secondary" />
      <span className="flex min-w-0 flex-1 flex-col gap-vesper-1">
        <Typography
          as="span"
          variant="copy-md"
          className="truncate whitespace-nowrap text-vesper-text-tertiary"
        >
          {name || "New plant"}
        </Typography>
        <Typography
          as="span"
          variant="label-sm"
          className="text-vesper-text-tertiary"
        >
          —
        </Typography>
      </span>
      <Typography
        as="span"
        variant="label-sm"
        className="shrink-0 text-vesper-text-tertiary"
      >
        —
      </Typography>
    </div>
  );
}

function Field({
  id,
  label,
  help,
  children,
}: {
  id: string;
  label: string;
  help?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-vesper-2">
      <Typography
        as="label"
        htmlFor={id}
        variant="label-sm"
        className="text-vesper-text-primary"
      >
        {label}
      </Typography>
      {children}
      {help && (
        <Typography
          id={`${id}-help`}
          variant="copy-xs"
          className="text-vesper-text-secondary"
        >
          {help}
        </Typography>
      )}
    </div>
  );
}

export function PlantForm({
  open,
  onClose,
  plant,
  initialSpeciesId,
}: {
  open: boolean;
  onClose: () => void;
  /** the plant to edit; adds a new one when missing */
  plant?: Plant;
  initialSpeciesId?: string;
}) {
  const garden = useGarden();
  const day = today();
  const rooms = useMemo(
    () => roomsOf(garden).toSorted((a, b) => a.localeCompare(b)),
    [garden],
  );
  const editing = plant !== undefined;

  const [name, setName] = useState(plant?.name ?? "");
  const [speciesId, setSpeciesId] = useState<string | null>(
    plant?.speciesId ?? initialSpeciesId ?? null,
  );
  const [room, setRoom] = useState<string | null>(plant?.room ?? null);
  const [roomText, setRoomText] = useState(plant?.room ?? "");
  const [light, setLight] = useState<Light>(plant?.light ?? "medium");
  const [potCm, setPotCm] = useState(plant?.potCm ?? 15);
  const [lastWatered, setLastWatered] = useState(toInputDate(day));
  const [errors, setErrors] = useState<{
    species?: string;
    room?: string;
    date?: string;
  }>({});
  const speciesRef = useRef<HTMLInputElement>(null);

  // the sheet focuses its close button; the first field is more useful
  useEffect(() => {
    if (!open) return undefined;
    const timer = window.setTimeout(() => speciesRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  // the rooms in use, the one picked (it may be new), and an "Add …" option for typed text
  const typed = roomText.trim();
  const roomOptions = useMemo(() => {
    const known = [...new Set([...rooms, ...(room ? [room] : [])])].toSorted(
      (a, b) => a.localeCompare(b),
    );
    const options = known.map((r) => ({ value: r, label: r }));
    const isNew =
      typed && !known.some((r) => r.toLowerCase() === typed.toLowerCase());
    return isNew
      ? [...options, { value: `${NEW_ROOM}${typed}`, label: `Add “${typed}”` }]
      : options;
  }, [rooms, room, typed]);
  const lastWateredDay = useMemo(() => {
    const [y, m, d] = lastWatered.split("-").map(Number);
    return y && m && d ? dayOf(new Date(y, m - 1, d)) : null;
  }, [lastWatered]);

  // the row and schedule this form will produce, computed by the model
  const preview = useMemo(() => {
    if (!speciesId) return null;
    const draft: Plant = {
      id: plant?.id ?? "preview",
      name: name.trim() || speciesOf({ speciesId }).name,
      speciesId,
      room: room ?? "",
      light,
      potCm,
      // the preview doesn't show this date, and any stable one will do
      addedAt: plant?.addedAt ?? dateOfDay(day).toISOString(),
    };
    const events = editing
      ? garden.events
      : [
          {
            id: "preview",
            plantId: draft.id,
            kind: "water" as const,
            at: dateOfDay(Math.min(lastWateredDay ?? day, day)).toISOString(),
          },
        ];
    const state = waterState(draft, events, day);
    const season = seasonOf(day);
    return {
      draft,
      state,
      now: intervalFor(draft, season),
      before: plant ? intervalFor(plant, season) : null,
      summer: intervalFor(draft, "summer"),
      winter: intervalFor(draft, "winter"),
      season,
    };
  }, [
    speciesId,
    name,
    room,
    light,
    potCm,
    lastWateredDay,
    plant,
    editing,
    garden.events,
    day,
  ]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const next: typeof errors = {};
    if (!speciesId)
      next.species = "Pick a species, so Sprout knows how fast it drinks.";
    if (!room)
      next.room = rooms.length
        ? "Choose a room, or type a new one and add it."
        : "Type the room it lives in, then add it.";
    if (!editing && (lastWateredDay === null || lastWateredDay > day))
      next.date = "Pick today or an earlier day.";
    setErrors(next);
    const firstInvalid = next.species
      ? "plant-species"
      : next.date
        ? "plant-watered"
        : next.room
          ? "plant-room"
          : null;
    if (firstInvalid) {
      const field = document.getElementById(firstInvalid);
      field?.scrollIntoView({ block: "center" });
      field?.focus({ preventScroll: true });
      return;
    }
    if (!speciesId || !room) return;
    const input = {
      name: name.trim() || speciesOf({ speciesId }).name,
      speciesId,
      room,
      light,
      potCm,
    };
    if (plant) {
      updatePlant(plant.id, input);
      onClose();
    } else {
      const added = addPlant(input, lastWateredDay!);
      onClose();
      navigate(`/plants/${added.id}`);
    }
  };

  const seasonWord = preview?.season;

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={editing ? `Edit ${plant.name}` : "Add plant"}
      description={
        <span className="sr-only">
          {editing
            ? `Changes to ${plant.name}`
            : "A new plant for your collection"}
        </span>
      }
    >
      <form noValidate onSubmit={submit} className="flex h-full flex-col">
        <div className="-mx-vesper-1 flex min-h-0 flex-1 scroll-py-vesper-6 flex-col gap-vesper-6 overflow-y-auto px-vesper-1 pb-vesper-6 pt-vesper-2">
          <section
            aria-labelledby="plant-preview-title"
            aria-live="polite"
            className="flex flex-col gap-vesper-2 border-b border-vesper-border-tertiary pb-vesper-5"
          >
            <Typography
              as="h3"
              id="plant-preview-title"
              variant="label-sm"
              className="text-vesper-text-tertiary"
            >
              {editing ? "After saving" : "It will show up as"}
            </Typography>
            {preview ? (
              <PlantRow
                as="div"
                plant={preview.draft}
                state={preview.state}
                linked={false}
                withRoom={!!room}
              />
            ) : (
              <OutlineRow name={name.trim()} />
            )}
            <Typography
              variant="copy-sm"
              className={
                preview
                  ? "text-vesper-text-secondary"
                  : "text-vesper-text-tertiary"
              }
            >
              {preview
                ? `${
                    editing
                      ? "Every"
                      : `Watered ${wateredWords(lastWateredDay, day)} · every`
                  } ${preview.now} days this ${seasonWord}${
                    preview.before !== null && preview.before !== preview.now
                      ? ` (was ${preview.before})`
                      : ""
                  }, ${preview.season === "summer" ? `${preview.winter} in winter` : `${preview.summer} in summer`}.`
                : "Pick a species for its schedule."}
            </Typography>
          </section>

          <Field id="plant-species" label="Species">
            <Combobox
              id="plant-species"
              ref={speciesRef}
              options={SPECIES_OPTIONS}
              value={speciesId}
              onValueChange={(value) => {
                setSpeciesId(value);
                if (value) setErrors((e) => ({ ...e, species: undefined }));
              }}
              placeholder="e.g. Monstera"
              emptyStateText="Not in Sprout’s list yet"
              variant={errors.species ? "error" : "default"}
              aria-describedby={
                errors.species ? "plant-species-error" : undefined
              }
            />
            {errors.species && (
              <FormInputMessage
                id="plant-species-error"
                variant="error"
                size="lg"
              >
                {errors.species}
              </FormInputMessage>
            )}
          </Field>

          <div className="flex flex-col gap-vesper-3">
            <div className="flex items-center justify-between gap-vesper-3">
              <Typography
                as="span"
                id="plant-pot-label"
                variant="label-sm"
                className="text-vesper-text-primary"
              >
                Pot size
              </Typography>
              <div className="flex items-center gap-vesper-2">
                <IconButton
                  type="button"
                  variant="tertiary"
                  size="md"
                  icon={<StepMinusIcon size={16} />}
                  aria-label="Smaller pot"
                  disabled={potCm <= POT_MIN}
                  onClick={() => setPotCm((cm) => Math.max(POT_MIN, cm - 1))}
                />
                <Typography
                  as="span"
                  variant="label-md"
                  className="w-vesper-12 text-center tabular-nums text-vesper-text-primary"
                  aria-live="polite"
                >
                  {potCm}&nbsp;cm
                </Typography>
                <IconButton
                  type="button"
                  variant="tertiary"
                  size="md"
                  icon={<StepPlusIcon size={16} />}
                  aria-label="Bigger pot"
                  disabled={potCm >= POT_MAX}
                  onClick={() => setPotCm((cm) => Math.min(POT_MAX, cm + 1))}
                />
              </div>
            </div>
            <Slider
              min={POT_MIN}
              max={POT_MAX}
              step={1}
              value={potCm}
              onValueChange={setPotCm}
              thumbAriaLabel="Pot size in centimetres"
              aria-describedby="plant-pot-help"
            />
            <Typography
              id="plant-pot-help"
              variant="copy-xs"
              className="text-vesper-text-secondary"
            >
              Measured across the top. Bigger pots hold more water, so they dry
              slower.
            </Typography>
          </div>

          {!editing && (
            <Field id="plant-watered" label="Last watered">
              <TextInput
                id="plant-watered"
                type="date"
                value={lastWatered}
                max={toInputDate(day)}
                onChange={(e) => setLastWatered(e.target.value)}
                variant={errors.date ? "error" : "default"}
                aria-describedby={
                  errors.date ? "plant-watered-error" : undefined
                }
                className="[&_input]:tabular-nums"
              />
              {errors.date && (
                <FormInputMessage
                  id="plant-watered-error"
                  variant="error"
                  size="lg"
                >
                  {errors.date}
                </FormInputMessage>
              )}
            </Field>
          )}

          <Field
            id="plant-name"
            label="Name"
            help="Leave it empty to use the species name."
          >
            <TextInput
              id="plant-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Monty"
              autoComplete="off"
              aria-describedby="plant-name-help"
            />
          </Field>

          <Field id="plant-room" label="Room">
            <Combobox
              id="plant-room"
              options={roomOptions}
              value={room}
              inputValue={roomText}
              onInputValueChange={setRoomText}
              onValueChange={(value) => {
                const next = value?.startsWith(NEW_ROOM)
                  ? value.slice(NEW_ROOM.length)
                  : value;
                setRoom(next);
                if (next) {
                  setRoomText(next);
                  setErrors((e) => ({ ...e, room: undefined }));
                }
              }}
              placeholder={
                rooms.length ? "Choose or type a room" : "e.g. Kitchen"
              }
              emptyStateText="Type a room to add it"
              variant={errors.room ? "error" : "default"}
              aria-describedby={errors.room ? "plant-room-error" : undefined}
            />
            {errors.room && (
              <FormInputMessage id="plant-room-error" variant="error" size="lg">
                {errors.room}
              </FormInputMessage>
            )}
          </Field>

          <Field id="plant-light" label="Light">
            <Select
              id="plant-light"
              options={LIGHT_OPTIONS}
              value={light}
              onValueChange={(value) => {
                const next = LIGHTS.find((option) => option === value);
                if (next) setLight(next);
              }}
            />
          </Field>
        </div>
        <div className="flex shrink-0 justify-end gap-vesper-3 border-t border-vesper-border-tertiary pt-vesper-4">
          <Button type="button" variant="tertiary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">
            {editing ? "Save changes" : "Add plant"}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
