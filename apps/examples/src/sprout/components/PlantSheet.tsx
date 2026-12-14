import { useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Combobox } from "@tenstorrent/vesper/combobox";
import { FormInputMessage } from "@tenstorrent/vesper/form-input-message";
import { Select } from "@tenstorrent/vesper/select";
import { Sheet } from "@tenstorrent/vesper/sheet";
import { Slider } from "@tenstorrent/vesper/slider";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Typography } from "@tenstorrent/vesper/typography";

import { waterInterval, waterStatus, type Plant } from "../lib/care";
import { addDays, format, now, startOfDay } from "../lib/clock";
import { navigate } from "../lib/router";
import { LIGHTS, SPECIES, speciesOf, type Light } from "../lib/species";
import { addPlant, roomsOf, updatePlant, useData } from "../lib/store";
import { PlantGlyph } from "./PlantGlyph";

const LAST_WATERED = [
  { value: "0", label: "Today" },
  { value: "1", label: "Yesterday" },
  { value: "3", label: "A few days ago" },
  { value: "7", label: "About a week ago" },
  { value: "14", label: "Two weeks or more" },
];

const NEW_ROOM = "__new";

type Draft = {
  name: string;
  speciesId: string | null;
  room: string | null;
  newRoom: string;
  light: Light;
  potCm: number;
  lastWatered: string;
};

function draftFor(plant: Plant | null, species: string | null): Draft {
  if (plant)
    return {
      name: plant.name,
      speciesId: plant.speciesId,
      room: plant.room,
      newRoom: "",
      light: plant.light,
      potCm: plant.potCm,
      lastWatered: "0",
    };
  const preset = species ? SPECIES.find((entry) => entry.id === species) : null;
  return {
    name: "",
    speciesId: preset?.id ?? null,
    room: null,
    newRoom: "",
    light: preset?.likes ?? "medium",
    potCm: 15,
    lastWatered: "0",
  };
}

const sign = (days: number) =>
  days === 0 ? "±0" : days > 0 ? `+${days}` : `\u2212${-days}`;

/**
 * Add or edit a plant. The schedule it will get is always in view at the
 * bottom, next to the button. It updates as the pot and light change.
 */
export function PlantSheet({
  open,
  plant,
  species,
  onClose,
}: {
  open: boolean;
  plant: Plant | null;
  species: string | null;
  onClose: () => void;
}) {
  const data = useData();
  const [draft, setDraft] = useState<Draft>(() => draftFor(plant, species));
  const [tried, setTried] = useState(false);
  const nameField = useRef<HTMLInputElement>(null);
  const editing = plant !== null;

  // a fresh draft each time the sheet opens
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  const key = open ? `${plant?.id ?? "new"}:${species ?? ""}` : null;
  if (key !== openedFor) {
    setOpenedFor(key);
    if (key) {
      setDraft(draftFor(plant, species));
      setTried(false);
    }
  }
  // the name first when adding; when editing on a touch screen, no keyboard
  // until you ask for it, since most edits are to the pot or light
  useEffect(() => {
    if (!open) return undefined;
    if (editing && matchMedia("(pointer: coarse)").matches) return undefined;
    const timer = setTimeout(() => nameField.current?.focus(), 60);
    return () => clearTimeout(timer);
  }, [open, editing]);

  const set = <K extends keyof Draft>(field: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [field]: value }));

  const rooms = roomsOf(data.plants, data.roomOrder ?? []);
  const room =
    draft.room === NEW_ROOM ? draft.newRoom.trim() : (draft.room ?? "").trim();
  const nameMissing = draft.name.trim() === "";
  const kindMissing = draft.speciesId === null;
  const light =
    LIGHTS.find((entry) => entry.value === draft.light) ?? LIGHTS[1];

  const submit = () => {
    setTried(true);
    if (nameMissing || kindMissing || !draft.speciesId) {
      if (nameMissing) nameField.current?.focus();
      return;
    }
    const input = {
      name: draft.name.trim(),
      speciesId: draft.speciesId,
      room: room || "Unsorted",
      light: draft.light,
      potCm: draft.potCm,
    };
    if (plant) {
      updatePlant(plant.id, input);
      onClose();
      return;
    }
    const watered = addDays(now(), -Number(draft.lastWatered));
    if (draft.lastWatered !== "0") watered.setHours(9, 0, 0, 0);
    const created = addPlant(input, watered);
    onClose();
    navigate(`/plants/${created.id}`);
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={editing ? `Edit ${plant.name}` : "Add plant"}
      description={
        editing ? (
          `${speciesOf(plant.speciesId).name} · ${plant.room}`
        ) : (
          <span className="sr-only">
            Its kind, pot and light set how often it needs water.
          </span>
        )
      }
    >
      <form
        noValidate
        className="flex min-h-full flex-col gap-vesper-6"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Field label="Name" htmlFor="plant-name-field">
          <TextInput
            id="plant-name-field"
            ref={nameField}
            value={draft.name}
            onChange={(event) => set("name", event.target.value)}
            placeholder="e.g. Monty"
            variant={tried && nameMissing ? "error" : "default"}
            aria-describedby="plant-name-message"
            autoComplete="off"
          />
          <FormInputMessage id="plant-name-message" variant="error" size="lg">
            {tried && nameMissing
              ? "Give it a name, even just its kind."
              : undefined}
          </FormInputMessage>
        </Field>

        <Field label="Kind of plant" htmlFor="plant-kind-field">
          <Combobox
            id="plant-kind-field"
            options={SPECIES.map((entry) => ({
              value: entry.id,
              label: entry.name,
            }))}
            value={draft.speciesId}
            onValueChange={(value) => {
              set("speciesId", value);
              if (value && !editing) set("light", speciesOf(value).likes);
            }}
            placeholder="Search 16 houseplants"
            emptyStateText="Not in the list yet"
            variant={tried && kindMissing ? "error" : "default"}
            aria-describedby="plant-kind-message"
          />
          <FormInputMessage id="plant-kind-message" variant="error" size="lg">
            {tried && kindMissing
              ? "Pick the closest kind. It sets the base schedule."
              : undefined}
          </FormInputMessage>
        </Field>

        <Field label="Room" htmlFor="plant-room-field">
          <Combobox
            id="plant-room-field"
            options={[
              ...rooms.map((entry) => ({ value: entry, label: entry })),
              { value: NEW_ROOM, label: "New room…" },
            ]}
            value={draft.room}
            onValueChange={(value) => set("room", value)}
            placeholder={rooms.length ? "Pick a room" : "e.g. Living room"}
            emptyStateText="Pick “New room…” to add it"
          />
          {draft.room === NEW_ROOM && (
            <TextInput
              aria-label="New room name"
              value={draft.newRoom}
              onChange={(event) => set("newRoom", event.target.value)}
              placeholder="e.g. Hallway"
              autoComplete="off"
              // the field appears when "New room…" is picked, to type its name next
              // oxlint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
            />
          )}
        </Field>

        <Field label="Light" htmlFor="plant-light-field" help={light.help}>
          <Toggle
            id="plant-light-field"
            size="md"
            className="w-full"
            value={draft.light}
            onValueChange={(value) => {
              const next = LIGHTS.find((entry) => entry.value === value);
              if (next) set("light", next.value);
            }}
            options={LIGHTS.map((entry) => ({
              value: entry.value,
              text: entry.short,
            }))}
          />
        </Field>

        <div className="flex flex-col gap-vesper-3">
          <div className="flex items-center justify-between">
            <Typography as="label" variant="label-sm" id="pot-label">
              Pot size
            </Typography>
            <Typography
              as="span"
              variant="label-sm"
              className="tabular-nums text-vesper-text-secondary"
            >
              {`${draft.potCm}\u00a0cm across`}
            </Typography>
          </div>
          <Slider
            min={6}
            max={40}
            step={1}
            value={draft.potCm}
            onValueChange={(value) => set("potCm", value)}
            thumbAriaLabel="Pot size in centimeters"
            aria-labelledby="pot-label"
          />
          <Typography variant="copy-xs" className="text-vesper-text-secondary">
            Measured across the top. Bigger pots hold water longer.
          </Typography>
        </div>

        {!editing && (
          <Field label="Last watered" htmlFor="plant-watered-field">
            <Select
              id="plant-watered-field"
              options={LAST_WATERED}
              value={draft.lastWatered}
              onValueChange={(value) => value && set("lastWatered", value)}
            />
          </Field>
        )}

        <footer className="sticky bottom-0 -mx-vesper-6 mt-auto -mb-vesper-6 flex flex-col gap-vesper-4 border-t border-vesper-border-tertiary bg-vesper-background-primary px-vesper-6 pt-vesper-4 pb-vesper-6">
          <Receipt draft={draft} plant={plant} />
          <div className="flex justify-end gap-vesper-3">
            <Button type="button" variant="tertiary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">
              {editing ? "Save changes" : "Add plant"}
            </Button>
          </div>
        </footer>
      </form>
    </Sheet>
  );
}

function Field({
  label,
  htmlFor,
  help,
  children,
}: {
  label: string;
  htmlFor: string;
  help?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-vesper-2">
      <Typography as="label" htmlFor={htmlFor} variant="label-sm">
        {label}
      </Typography>
      {children}
      {help && (
        <Typography variant="copy-xs" className="text-vesper-text-secondary">
          {help}
        </Typography>
      )}
    </div>
  );
}

/** The schedule the form will produce, with its math, kept beside the button. */
function Receipt({ draft, plant }: { draft: Draft; plant: Plant | null }) {
  const data = useData();
  const at = now();
  if (!draft.speciesId) {
    return (
      <Typography
        variant="copy-sm"
        className="text-vesper-text-tertiary"
        aria-live="polite"
      >
        Pick a kind of plant to see its schedule.
      </Typography>
    );
  }
  const shape = {
    speciesId: draft.speciesId,
    light: draft.light,
    potCm: draft.potCm,
  };
  const interval = waterInterval(shape, at, data.hemisphere);
  const left = plant
    ? waterStatus({ ...plant, ...shape }, data.events, at, data.hemisphere)
        .daysLeft
    : interval.days - Number(draft.lastWatered);
  const due = addDays(startOfDay(at), Math.max(0, left));
  const [base, ...parts] = interval.parts;
  const when =
    left <= 0
      ? "due today"
      : `${plant ? "next" : "first"} due ${format.weekdayShort(due)}, ${format.monthDay(due)}`;
  return (
    <div className="flex items-center gap-vesper-3" aria-live="polite">
      <PlantGlyph
        form={speciesOf(draft.speciesId).form}
        pose={left < 0 ? "late" : left === 0 ? "due" : "upright"}
        water={Math.max(0, Math.min(1, left / interval.days))}
        size={40}
        className="text-vesper-icon-secondary"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-vesper-1">
        <Typography as="p" variant="copy-sm" className="tabular-nums">
          <Typography as="span" variant="copy-sm-bold">
            {`Every ${format.days(interval.days)}`}
          </Typography>
          <span className="text-vesper-text-secondary">{`, ${when}`}</span>
        </Typography>
        <Typography
          as="p"
          variant="copy-xs"
          className="text-vesper-text-tertiary tabular-nums"
        >
          {[
            `${base.label} ${base.days}`,
            ...parts.map(
              (part) => `${part.label.toLowerCase()} ${sign(part.days)}`,
            ),
          ].map((pair, index, all) => (
            <span key={pair} className="whitespace-nowrap">
              {pair}
              {index < all.length - 1 ? " ·" : ""}
              {index < all.length - 1 ? " " : ""}
            </span>
          ))}
        </Typography>
      </div>
    </div>
  );
}
