import { addToast } from "@tenstorrent/vesper/toast";

import type { CareEvent, CareKind } from "./care";

import { removeEvents, restoreEvents } from "./store";

export const CARE_VERB: Record<CareKind, string> = {
  water: "Watered",
  feed: "Fed",
  repot: "Repotted",
};

export const CARE_NOUN: Record<CareKind, string> = {
  water: "Watering",
  feed: "Feeding",
  repot: "Repotting",
};

/** Remove a logged care event, with a toast to bring it back. */
export function removeWithUndo(event: CareEvent, plantName: string) {
  removeEvents([event.id]);
  addToast({
    content: `${CARE_NOUN[event.kind]} removed from ${plantName}`,
    timeout: 6000,
    action: {
      content: "Undo",
      handler: () => restoreEvents([event]),
      altText: "Undo removing this care",
    },
  });
}
