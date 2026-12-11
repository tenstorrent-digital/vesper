import { useEffect, useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { FormInputMessage } from "@tenstorrent/vesper/form-input-message";
import { Modal } from "@tenstorrent/vesper/modal";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { addToast } from "@tenstorrent/vesper/toast";
import { Typography } from "@tenstorrent/vesper/typography";

import { thisYear } from "../lib/dates";
import { finishedIn, goalPace } from "../lib/stats";
import { actions, useShelf } from "../store";
import { closeDialog } from "../ui";

export function GoalModal() {
  const state = useShelf();
  const [value, setValue] = useState(String(state.goal));
  const year = thisYear();
  const finished = finishedIn(state.books, year).length;

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const el = document.getElementById("goal-input");
      if (el instanceof HTMLInputElement) {
        el.focus();
        el.select();
      }
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const n = Number(value);
  const valid = Number.isInteger(n) && n >= 1 && n <= 500;
  const preview = valid ? goalPace(n, finished) : null;

  return (
    <Modal
      open
      onOpenChange={(o) => !o && closeDialog()}
      title={`Reading goal for ${year}`}
      description={`You’ve finished ${finished} so far.`}
      className="sheet-on-phone"
    >
      <form
        className="flex flex-col gap-vesper-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          const prev = state.goal;
          actions.setGoal(n);
          closeDialog();
          addToast({
            content: `Goal set to ${n} books`,
            timeout: 5000,
            action: {
              content: "Undo",
              handler: () => actions.setGoal(prev),
              altText: "Restore the previous goal",
            },
          });
        }}
      >
        <div className="flex flex-col gap-vesper-2">
          <Typography as="label" htmlFor="goal-input" variant="label-sm">
            Books this year
          </Typography>
          <TextInput
            id="goal-input"
            type="number"
            inputMode="numeric"
            min={1}
            max={500}
            size="lg"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            variant={valid || value === "" ? "default" : "error"}
            aria-describedby="goal-help"
          />
          <div id="goal-help" className="min-h-vesper-6">
            {!valid && value !== "" ? (
              <FormInputMessage variant="error" size="lg">
                Enter a whole number from 1 to 500.
              </FormInputMessage>
            ) : preview ? (
              <Typography
                variant="copy-sm"
                className="tabular-nums text-vesper-text-secondary"
              >
                {preview.left === 0
                  ? "Already reached."
                  : `${preview.left} to go in ${preview.daysLeft} days · ${preview.diff < 0 ? `${-preview.diff} behind pace` : preview.diff > 0 ? `${preview.diff} ahead of pace` : "on pace"}`}
              </Typography>
            ) : null}
          </div>
        </div>
        <div className="flex justify-end gap-vesper-2">
          <Button type="button" variant="tertiary" onClick={closeDialog}>
            Cancel
          </Button>
          <Button type="submit" disabled={!valid}>
            Save goal
          </Button>
        </div>
      </form>
    </Modal>
  );
}
