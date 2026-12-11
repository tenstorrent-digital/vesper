/**
 * Actions that change a plant's record and confirm with a toast. Removals act
 * at once and say what the change does to the plant. Every toast here offers
 * Undo as a quiet text button inside the message (a toast `action` would add a
 * Dismiss button and a filled contrast button, the loudest thing on screen).
 */
import { TextButton } from "@tenstorrent/vesper/text-button";
import { addToast } from "@tenstorrent/vesper/toast";

import { dayOf, formatDay } from "./clock";
import {
  type CareEvent,
  type CareKind,
  type Note,
  type Plant,
  CARE_PAST,
  CONDITION_LABEL,
  conditionOf,
  standing,
  waterState,
} from "./model";
import {
  getGarden,
  logCare,
  removeEvent,
  removeNote,
  restoreEvent,
  restoreNote,
} from "./store";

const NOUN: Record<CareKind, string> = {
  water: "watering",
  feed: "feeding",
  repot: "repotting",
};

/** A toast whose message ends with an Undo text button. */
function toastWithUndo(message: string, undo: () => void, undoLabel: string) {
  const handle = addToast({
    timeout: 6000,
    content: (
      <span className="flex items-baseline gap-vesper-4">
        <span className="min-w-0 flex-1">{message}</span>
        <TextButton
          size="sm"
          variant="accent"
          // a 12px text button: its ::before reaches 44px tall for a thumb
          className="relative shrink-0 before:absolute before:-inset-x-vesper-1 before:-inset-y-vesper-4 before:content-['']"
          aria-label={undoLabel}
          onClick={() => {
            undo();
            handle.dismiss();
          }}
        >
          Undo
        </TextButton>
      </span>
    ),
  });
}

/** Logs care from a plant's page: one tap, and Undo in the toast. */
export function logWithUndo(plant: Plant, kind: CareKind) {
  const event = logCare(plant.id, kind);
  const next =
    kind === "water"
      ? ` Next ${formatDay(waterState(plant, getGarden().events).due)}.`
      : "";
  toastWithUndo(
    `${plant.name} ${CARE_PAST[kind].toLowerCase()}.${next}`,
    () => removeEvent(event.id),
    `Undo: remove this ${NOUN[kind]} from ${plant.name}’s care log`,
  );
}

// after a removal the list closes up, which puts the next row's delete button
// under the finger, so a second tap within this window is ignored
const REMOVAL_GUARD_MS = 450;
let lastRemoval = 0;
function guardRemoval() {
  const at = Date.now();
  if (at - lastRemoval < REMOVAL_GUARD_MS) return false;
  lastRemoval = at;
  return true;
}

/** Removes one care log. Removing a watering moves the plant's due date, and the toast gives the new one. */
export function removeLogWithUndo(event: CareEvent) {
  const plant = getGarden().plants.find((p) => p.id === event.plantId);
  if (!plant || !guardRemoval()) return;
  removeEvent(event.id);
  const when = formatDay(dayOf(new Date(event.at)));
  const effect =
    event.kind === "water"
      ? ` ${plant.name} ${standing(waterState(plant, getGarden().events))}.`
      : "";
  toastWithUndo(
    `Removed ${plant.name}’s ${NOUN[event.kind]} on ${when}.${effect}`,
    () => restoreEvent(event),
    `Undo: log the ${NOUN[event.kind]} on ${when} again`,
  );
}

/** Removes a note; when it held the latest condition, the toast says the condition it falls back to. */
export function removeNoteWithUndo(note: Note) {
  const garden = getGarden();
  const plant = garden.plants.find((p) => p.id === note.plantId);
  if (!plant || !guardRemoval()) return;
  const before = conditionOf(garden, plant.id)?.condition;
  removeNote(note.id);
  const after = conditionOf(getGarden(), plant.id)?.condition;
  const effect =
    before !== after
      ? ` ${plant.name} is now ${after ? CONDITION_LABEL[after] : "without a condition"}.`
      : "";
  const when = formatDay(dayOf(new Date(note.at)));
  toastWithUndo(
    `Removed the note from ${when}.${effect}`,
    () => restoreNote(note),
    `Undo: add the note from ${when} again`,
  );
}
