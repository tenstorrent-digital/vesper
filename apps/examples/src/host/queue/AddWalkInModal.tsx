import { useEffect, useRef, useState, type FormEvent } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Checkbox } from "@tenstorrent/vesper/checkbox";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Add, Minus } from "@tenstorrent/vesper/icons";
import { Modal } from "@tenstorrent/vesper/modal";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Notes, Party } from "../model/types";

import { addWalkIn } from "../flows";
import { MIN, planQuote, sizeClass, waitingQueue } from "../model/derive";
import { fmtTime, ordinal } from "../model/format";
import { useFloor } from "../model/hooks";
import { navigate } from "../model/route";
import { WaitingRow } from "./rows";

function Stepper({
  id,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  less,
  more,
}: {
  id: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  less: string;
  more: string;
}) {
  return (
    <div
      // the two buttons and the number between them are one control, named by
      // the label above it (a fieldset would need a legend of its own)
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      aria-labelledby={id}
      className="gap-vesper-3 flex items-center"
    >
      <IconButton
        type="button"
        variant="tertiary"
        size="lg"
        icon={<Minus />}
        aria-label={less}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
      />
      <output
        aria-live="polite"
        className="min-w-vesper-16 text-center whitespace-nowrap tabular-nums"
      >
        <Typography as="span" variant="heading-md">
          {value}
        </Typography>
        {unit && (
          <>
            {"\u00a0"}
            <Typography
              as="span"
              variant="label-md"
              className="text-vesper-text-tertiary"
            >
              {unit}
            </Typography>
          </>
        )}
      </output>
      <IconButton
        type="button"
        variant="tertiary"
        size="lg"
        icon={<Add />}
        aria-label={more}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
      />
    </div>
  );
}

function Label({
  id,
  htmlFor,
  children,
}: {
  id?: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <Typography
      as="label"
      id={id}
      htmlFor={htmlFor}
      variant="label-sm"
      className="text-vesper-text-secondary"
    >
      {children}
    </Typography>
  );
}

const close = () => navigate({ add: undefined });

/** Add a walk-in: who, how many, the quote (suggested from the floor), and the row it will add. */
export function AddWalkInModal({ open }: { open: boolean }) {
  const { parties, now, plan } = useFloor();
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [size, setSize] = useState(2);
  const [quote, setQuote] = useState<number | null>(null);
  const [allergy, setAllergy] = useState("");
  const [occasion, setOccasion] = useState<Notes["occasion"]>();
  const [highChairs, setHighChairs] = useState(0);

  useEffect(() => {
    if (!open) return undefined;
    // the form starts empty each time the dialog opens
    // oxlint-disable-next-line react/set-state-in-effect
    setName("");
    setPhone("");
    setSize(2);
    setQuote(null);
    setAllergy("");
    setOccasion(undefined);
    setHighChairs(0);
    const timer = window.setTimeout(() => nameRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  const suggested = planQuote(plan, size);
  const suggestedMinutes = Math.max(5, suggested.minutes);
  const quoteMinutes = quote ?? suggestedMinutes;
  const position = waitingQueue(parties).length + 1;
  const notes: Notes = {
    ...(allergy.trim() ? { allergy: allergy.trim() } : {}),
    ...(occasion ? { occasion } : {}),
    ...(highChairs ? { highChairs } : {}),
  };
  const preview: Party = {
    id: "preview",
    kind: "walkin",
    name: name.trim() || "New walk-in",
    size,
    phone,
    notes,
    status: "waiting",
    arrivedAt: now,
    quote: quoteMinutes,
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    addWalkIn(
      {
        name: name.trim(),
        size,
        phone: phone.trim(),
        notes,
        quote: quoteMinutes,
      },
      ordinal(position),
    );
    close();
  };

  const tableKind =
    sizeClass(size) === 8 ? "large table" : `${sizeClass(size)}-top`;

  return (
    <Modal
      className="sheet-on-phone"
      open={open}
      onOpenChange={(next) => !next && close()}
      title="Add walk-in"
      description={`Joins the list ${ordinal(position)} in line, at ${fmtTime(now)}`}
      width={640}
    >
      {open && (
        <form onSubmit={submit} className="gap-vesper-6 flex flex-col">
          <div className="gap-vesper-6 -mx-vesper-1 px-vesper-1 flex max-h-[calc(100svh-15rem)] flex-col overflow-y-auto [&_input]:scroll-mb-vesper-6 [&_input]:scroll-mt-vesper-6">
            <div className="gap-vesper-5 grid sm:grid-cols-2">
              <div className="gap-vesper-2 flex flex-col">
                <div className="flex items-baseline justify-between">
                  <Label htmlFor="walkin-name">Name</Label>
                  <Typography
                    as="span"
                    variant="label-xs"
                    className="text-vesper-text-tertiary"
                  >
                    Required
                  </Typography>
                </div>
                <TextInput
                  ref={nameRef}
                  id="walkin-name"
                  size="lg"
                  required
                  autoComplete="off"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </div>
              <div className="gap-vesper-2 flex flex-col">
                <Label htmlFor="walkin-phone">Mobile for the text</Label>
                <TextInput
                  id="walkin-phone"
                  size="lg"
                  type="tel"
                  autoComplete="off"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                />
              </div>
            </div>
            <div className="gap-vesper-5 grid sm:grid-cols-2">
              <div className="gap-vesper-2 flex flex-col">
                <Label id="walkin-size-label">Party size</Label>
                <Stepper
                  id="walkin-size-label"
                  value={size}
                  min={1}
                  max={12}
                  less="One fewer guest"
                  more="One more guest"
                  onChange={(value) => {
                    setSize(value);
                    setQuote(null);
                  }}
                />
              </div>
              <div className="gap-vesper-2 flex flex-col">
                <Label id="walkin-quote-label">Quote</Label>
                <Stepper
                  id="walkin-quote-label"
                  value={quoteMinutes}
                  min={5}
                  max={180}
                  step={5}
                  unit="min"
                  less="Quote 5 minutes less"
                  more="Quote 5 minutes more"
                  onChange={setQuote}
                />
                <Typography
                  variant="copy-xs"
                  className="text-vesper-text-secondary"
                >
                  {!suggested.tonight
                    ? `No ${tableKind} comes up before the last seating at 9:45; ${suggested.ahead} ${suggested.ahead === 1 ? "party" : "parties"} of this size ahead.`
                    : quote == null || quote === suggestedMinutes
                      ? `That's about ${fmtTime(now + quoteMinutes * MIN)}, at a ${tableKind}.`
                      : `That's about ${fmtTime(now + quoteMinutes * MIN)}. Suggested ${suggestedMinutes} min.`}
                </Typography>
              </div>
            </div>
            <div className="gap-vesper-2 flex flex-col">
              <Typography
                as="p"
                variant="label-sm"
                className="text-vesper-text-secondary"
              >
                Adds this row to Waiting
              </Typography>
              <ul
                inert
                className="border-vesper-border-secondary rounded-vesper-2 m-0 list-none overflow-hidden border p-0 [&>li]:border-b-0"
              >
                <WaitingRow party={preview} now={now} onOpen={() => {}} />
              </ul>
            </div>
            <div className="gap-vesper-5 grid sm:grid-cols-2">
              <div className="gap-vesper-2 flex flex-col">
                <Label htmlFor="walkin-allergy">Allergies</Label>
                <TextInput
                  id="walkin-allergy"
                  size="lg"
                  autoComplete="off"
                  value={allergy}
                  onChange={(event) => setAllergy(event.target.value)}
                />
              </div>
              <fieldset className="gap-vesper-2 m-0 flex flex-col border-0 p-0">
                <Typography
                  as="legend"
                  variant="label-sm"
                  className="text-vesper-text-secondary mb-vesper-2 p-0"
                >
                  Notes
                </Typography>
                <div className="gap-x-vesper-5 gap-y-vesper-1 flex flex-wrap items-center">
                  <Checkbox
                    text="Birthday"
                    className="py-vesper-3"
                    checked={occasion === "Birthday"}
                    onChange={(event) =>
                      setOccasion(event.target.checked ? "Birthday" : undefined)
                    }
                  />
                  <Checkbox
                    text="Anniversary"
                    className="py-vesper-3"
                    checked={occasion === "Anniversary"}
                    onChange={(event) =>
                      setOccasion(
                        event.target.checked ? "Anniversary" : undefined,
                      )
                    }
                  />
                </div>
                <div className="gap-vesper-3 mt-vesper-2 flex items-center">
                  <Typography
                    as="span"
                    id="walkin-chairs"
                    variant="label-sm"
                    className="text-vesper-text-secondary"
                  >
                    High chairs
                  </Typography>
                  <Toggle
                    size="md"
                    aria-labelledby="walkin-chairs"
                    value={String(highChairs)}
                    onValueChange={(value) =>
                      value && setHighChairs(Number(value))
                    }
                    options={[
                      { value: "0", text: "None" },
                      { value: "1", text: "1" },
                      { value: "2", text: "2" },
                    ]}
                  />
                </div>
              </fieldset>
            </div>
          </div>
          <div className="gap-vesper-3 flex justify-end">
            <Button type="button" variant="tertiary" size="lg" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" size="lg" disabled={!name.trim()}>
              Add walk-in
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
