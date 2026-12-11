import { useEffect, useRef, useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Modal } from "@tenstorrent/vesper/modal";
import { TextArea } from "@tenstorrent/vesper/text-area";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Typography } from "@tenstorrent/vesper/typography";

import { formatDay, today } from "../lib/clock";
import {
  type Condition,
  type Plant,
  CONDITION_LABEL,
  conditionOf,
} from "../lib/model";
import { addNote, useGarden } from "../lib/store";

const CONDITIONS: Condition[] = ["thriving", "okay", "struggling"];

/** A note on a plant, with how it's doing today. */
export function NoteModal({
  open,
  onClose,
  plant,
}: {
  open: boolean;
  onClose: () => void;
  plant: Plant;
}) {
  const garden = useGarden();
  const current = conditionOf(garden, plant.id)?.condition ?? "okay";
  const [condition, setCondition] = useState<Condition>(current);
  const [text, setText] = useState("");
  const textRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const timer = window.setTimeout(() => textRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    addNote(plant.id, text.trim(), condition);
    onClose();
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="Add note"
      description={`${plant.name} · ${formatDay(today())}`}
      width={480}
      className="sheet-on-phone"
    >
      <form onSubmit={save} className="flex flex-col gap-vesper-6">
        <div className="flex flex-col gap-vesper-2">
          <Typography
            as="span"
            id="note-condition-label"
            variant="label-sm"
            className="text-vesper-text-primary"
          >
            How is it doing?
          </Typography>
          <Toggle
            aria-labelledby="note-condition-label"
            size="md"
            options={CONDITIONS.map((c) => ({
              value: c,
              text: CONDITION_LABEL[c],
            }))}
            value={condition}
            // a Toggle clears when its active option is clicked; a condition is always set
            onValueChange={(value) => {
              const next = CONDITIONS.find((option) => option === value);
              if (next) setCondition(next);
            }}
          />
        </div>
        <div className="flex flex-col gap-vesper-2">
          <Typography
            as="label"
            htmlFor="note-text"
            variant="label-sm"
            className="text-vesper-text-primary"
          >
            Note
          </Typography>
          <TextArea
            id="note-text"
            ref={textRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            height={112}
            placeholder="e.g. New leaf unfurling at the top"
          />
        </div>
        <div className="flex justify-end gap-vesper-3">
          <Button type="button" variant="tertiary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save note</Button>
        </div>
      </form>
    </Modal>
  );
}
