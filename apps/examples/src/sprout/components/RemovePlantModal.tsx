import { Button } from "@tenstorrent/vesper/button";
import { Modal } from "@tenstorrent/vesper/modal";
import { addToast } from "@tenstorrent/vesper/toast";

import { type Plant, eventsOf, notesOf } from "../lib/model";
import { navigate } from "../lib/router";
import { removePlant, useGarden } from "../lib/store";

function count(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Removing a plant deletes its history, so it confirms with what goes. */
export function RemovePlantModal({
  open,
  onClose,
  plant,
}: {
  open: boolean;
  onClose: () => void;
  plant: Plant;
}) {
  const garden = useGarden();
  const logs = eventsOf(garden, plant.id).length;
  const notes = notesOf(garden, plant.id).length;
  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={`Remove ${plant.name}?`}
      description={`Its ${count(logs, "care log", "care logs")} and ${count(notes, "note", "notes")} go with it. This can’t be undone.`}
      className="sheet-on-phone"
    >
      <div className="flex justify-end gap-vesper-3">
        <Button variant="tertiary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            removePlant(plant.id);
            onClose();
            navigate("/plants");
            addToast({ content: `${plant.name} removed`, timeout: 5000 });
          }}
        >
          Remove plant
        </Button>
      </div>
    </Modal>
  );
}
