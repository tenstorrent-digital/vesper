/**
 * Actions that report back. Seating, removing and clearing change the floor or
 * the list where they happen, so they leave a short "just now" line with Undo
 * instead of a toast; a text goes out of the building, so it gets a toast.
 */
import { useSyncExternalStore } from "react";

import { Checkmark } from "@tenstorrent/vesper/icons";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { addToast } from "@tenstorrent/vesper/toast";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Party } from "./model/types";

import { tablesLabel } from "./model/format";
import { actions, type WalkInInput } from "./model/store";

function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(next: T) {
      value = next;
      for (const listener of listeners) listener();
    },
    use: () =>
      useSyncExternalStore(
        (listener) => {
          listeners.add(listener);
          return () => {
            listeners.delete(listener);
          };
        },
        () => value,
      ),
  };
}

// tables a party was just seated at, for the floor's settle moment
const settling = createStore<string[]>([]);
export const useSettling = settling.use;

// the last change that can be undone, for about ten seconds
interface LastAction {
  id: number;
  label: string;
  undo: () => void;
}
const last = createStore<LastAction | null>(null);
let lastTimer = 0;
let lastId = 0;
function remember(label: string, undo: () => void) {
  window.clearTimeout(lastTimer);
  const id = ++lastId;
  last.set({ id, label, undo });
  lastTimer = window.setTimeout(() => {
    if (last.get()?.id === id) last.set(null);
  }, 10_000);
}

const lower = (ids: string[]) => tablesLabel(ids).replace(/^T/, "t");

export function seatParty(party: Party, tableIds: string[]) {
  const before = actions.seat(party.id, tableIds);
  settling.set(tableIds);
  window.setTimeout(() => settling.set([]), 1200);
  if (before)
    remember(`${party.name} seated at ${lower(tableIds)}`, () =>
      actions.restore(before),
    );
}

export function textParty(party: Party, tableIds: string[]) {
  actions.text(party.id, tableIds);
  addToast({
    content: `Text sent to ${party.name}`,
    variant: "success",
    timeout: 5000,
  });
}

export function partyLeft(party: Party) {
  const before = actions.leave(party.id);
  if (before)
    remember(`${party.name} left ${lower(party.tableIds ?? [])}`, () =>
      actions.restore(before),
    );
}

export function tableCleared(party: Party) {
  const before = actions.clear(party.id);
  if (before)
    remember(`${tablesLabel(party.tableIds ?? [])} cleared`, () =>
      actions.restore(before),
    );
}

export function removeFromWaitlist(party: Party) {
  const before = actions.removeFromWaitlist(party.id);
  if (before)
    remember(`${party.name} taken off the list`, () => actions.restore(before));
}

export function markNoShow(party: Party) {
  const before = actions.noShow(party.id);
  if (before)
    remember(`${party.name} marked as a no-show`, () =>
      actions.restore(before),
    );
}

export function addWalkIn(input: WalkInInput, place: string) {
  const party = actions.addWalkIn(input);
  remember(`${party.name} added, ${place} in line`, () =>
    actions.forget(party.id),
  );
  return party;
}

/** "Just now" with Undo, for the last change. It goes away after about ten seconds. */
export function UndoBar({ className = "" }: { className?: string }) {
  const action = last.use();
  if (!action) return null;
  return (
    <div
      // a paragraph is inside the bar, and an `<output>` can't contain one
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="status"
      className={`gap-vesper-3 px-vesper-5 bg-vesper-background-secondary border-vesper-border-tertiary flex min-h-vesper-14 items-center border-t ${className}`}
    >
      <Checkmark
        width={16}
        height={16}
        aria-hidden
        className="text-vesper-icon-success shrink-0"
      />
      <Typography
        variant="copy-sm"
        className="min-w-0 flex-1 truncate"
        title={action.label}
      >
        {action.label}
      </Typography>
      <TextButton
        size="md"
        variant="contrast"
        className="min-h-vesper-10 shrink-0"
        onClick={() => {
          action.undo();
          last.set(null);
        }}
      >
        Undo
      </TextButton>
    </div>
  );
}
