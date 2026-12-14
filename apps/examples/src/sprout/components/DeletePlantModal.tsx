import { Button } from "@tenstorrent/vesper/button";
import { Modal } from "@tenstorrent/vesper/modal";
import { addToast } from "@tenstorrent/vesper/toast";

import type { Plant } from "../lib/care";

import { navigate } from "../lib/router";
import { deletePlant } from "../lib/store";

/** Deleting a plant takes its history with it, so it asks first. */
export function DeletePlantModal({
  plant,
  open,
  onClose,
}: {
  plant: Plant | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!plant) return null;
  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={`Delete ${plant.name}?`}
      description="Its schedule, care log and notes are deleted with it. This can’t be undone."
      className="sheet-on-phone"
    >
      <div className="flex justify-end gap-vesper-3">
        <Button variant="tertiary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            deletePlant(plant.id);
            onClose();
            navigate("/plants", { replace: true });
            addToast({ content: `${plant.name} deleted`, timeout: 5000 });
          }}
        >
          Delete plant
        </Button>
      </div>
    </Modal>
  );
}
