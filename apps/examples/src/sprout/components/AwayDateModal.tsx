import { useEffect, useRef, useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Modal } from "@tenstorrent/vesper/modal";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { Typography } from "@tenstorrent/vesper/typography";

import { addDays, dayDiff, format, now, startOfDay } from "../lib/clock";
import { setParams } from "../lib/router";
import { AWAY_MAX } from "../pages/TodayPage";

const close = () => setParams({ open: null });

/** For trips past the two weeks on the strip: pick the day you're back. */
export function AwayDateModal({ open }: { open: boolean }) {
  const today = startOfDay(now());
  const [value, setValue] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    // two weeks out is the usual "later", set each time the modal opens
    // oxlint-disable-next-line react/set-state-in-effect
    setValue(format.isoDay(addDays(startOfDay(now()), 14)));
    const timer = setTimeout(() => field.current?.focus(), 60);
    return () => clearTimeout(timer);
  }, [open]);
  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && close()}
      title="When are you back?"
      description={`Today is ${format.fullDate(today)}`}
      className="sheet-on-phone"
    >
      <form
        className="flex flex-col gap-vesper-6"
        onSubmit={(event) => {
          event.preventDefault();
          if (!value) return;
          const [year, month, day] = value.split("-").map(Number);
          const back = dayDiff(new Date(year, month - 1, day), today);
          if (back < 1 || back > AWAY_MAX) return;
          setParams({ open: null, away: String(back), day: null });
        }}
      >
        <div className="flex flex-col gap-vesper-2">
          <Typography as="label" htmlFor="away-date" variant="label-sm">
            Back on
          </Typography>
          <TextInput
            id="away-date"
            ref={field}
            type="date"
            min={format.isoDay(addDays(today, 1))}
            max={format.isoDay(addDays(today, AWAY_MAX))}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            required
          />
        </div>
        <div className="flex justify-end gap-vesper-3">
          <Button type="button" variant="tertiary" onClick={close}>
            Cancel
          </Button>
          <Button type="submit">Plan the trip</Button>
        </div>
      </form>
    </Modal>
  );
}
