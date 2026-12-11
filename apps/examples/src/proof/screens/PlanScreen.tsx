import { useEffect, useId, useMemo, useState } from "react";

import { Admonition } from "@tenstorrent/vesper/admonition";
import { Badge } from "@tenstorrent/vesper/badge";
import { Button } from "@tenstorrent/vesper/button";
import { Chip } from "@tenstorrent/vesper/chip";
import { Choicebox } from "@tenstorrent/vesper/choicebox";
import { FormInputMessage } from "@tenstorrent/vesper/form-input-message";
import { ArrowRight, Reset, Trash } from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";
import { Modal } from "@tenstorrent/vesper/modal";
import { Select } from "@tenstorrent/vesper/select";
import { Switch } from "@tenstorrent/vesper/switch";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { addToast } from "@tenstorrent/vesper/toast";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Typography } from "@tenstorrent/vesper/typography";

import {
  Eyebrow,
  SectionTitle,
  SliderField,
  Stepper,
} from "../components/fields";
import { Thermometer } from "../components/icons";
import { IngredientTable } from "../components/IngredientTable";
import { ScheduleTimeline } from "../components/ScheduleTimeline";
import {
  breadFlourPct,
  computeIngredients,
  formatGrams,
  formulaEquals,
  formulaSummary,
  LOAF_WEIGHTS,
  PRESETS,
  type Formula,
  type SavedFormula,
} from "../lib/formula";
import { useFocusWhenOpen } from "../lib/hooks";
import {
  cToF,
  formatTemp,
  fToC,
  OUT_OF_OVEN_STEP,
  parseLocal,
  planSchedule,
  suggestRetard,
  toLocalInput,
  type ScheduledStep,
  type Timing,
} from "../lib/schedule";
import { uid } from "../lib/store";
import {
  clockThenDay,
  formatClock,
  formatDay,
  formatDuration,
} from "../lib/time";

// Admonition keeps its CTA beside the message at every width. Let it drop below on phones.
const ADMONITION_WRAP =
  "flex-wrap [&>.vesper-admonition-content]:min-w-[15rem]";

interface Props {
  formula: Formula;
  setFormula: (f: Formula) => void;
  timing: Timing;
  setTiming: (t: Timing) => void;
  saved: SavedFormula[];
  setSaved: (s: SavedFormula[]) => void;
  /** start the bake at this time (the first step of the plan); past times start it now */
  onStart: (at: number) => void;
  hasActiveBake: boolean;
}

function baseFormula(id: string, saved: SavedFormula[]): Formula | undefined {
  const preset = PRESETS.find((p) => p.id === id);
  if (preset) {
    const { id: _i, blurb: _b, ...f } = preset;
    return f;
  }
  const s = saved.find((x) => x.id === id);
  if (s) {
    const { id: _i, savedAt: _s, ...f } = s;
    return f;
  }
  return undefined;
}

function atHour(daysAhead: number, h: number, m = 0, now = new Date()) {
  const d = new Date(now);
  d.setDate(d.getDate() + daysAhead);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

const weekday = (ts: number) =>
  new Date(ts).toLocaleDateString([], { weekday: "long" });
const quickTimeLabel = (ts: number, daysAhead: number) =>
  `${daysAhead === 0 ? "Tonight" : daysAhead === 1 ? "Tomorrow" : weekday(ts)} ${formatClock(ts)}`;

function quickTimes(mode: Timing["mode"], now = new Date()) {
  const make = (daysAhead: number, h: number) => {
    const ts = atHour(daysAhead, h, 0, now);
    return { label: quickTimeLabel(ts, daysAhead), value: toLocalInput(ts) };
  };
  if (mode === "start") {
    return [make(0, 20), make(1, 7), make(1, 20)].filter(
      (q) => parseLocal(q.value) > now.getTime(),
    );
  }
  const until = (day: number) => (day - now.getDay() + 7) % 7 || 7;
  const twoDaysDay = new Date(atHour(2, 10, 0, now)).getDay();
  const isWeekend = twoDaysDay === 6 || twoDaysDay === 0;
  return [
    make(1, 18),
    ...(isWeekend ? [] : [make(2, 10)]),
    make(until(6), 9),
    make(until(0), 9),
  ];
}

export function PlanScreen({
  formula,
  setFormula,
  timing,
  setTiming,
  saved,
  setSaved,
  onStart,
  hasActiveBake,
}: Props) {
  const [saveOpen, setSaveOpen] = useState(false);
  const [confirmStart, setConfirmStart] = useState(false);
  const dateId = useId();
  const loafId = useId();
  const chipsHintId = useId();

  const base = baseFormula(formula.baseId, saved);
  const edited = !base || !formulaEquals(base, formula);
  const isSaved = saved.some((s) => s.id === formula.baseId);

  const schedule = useMemo(
    () => planSchedule(formula, timing),
    [formula, timing],
  );
  const suggestion = useMemo(
    () => suggestRetard(formula, timing),
    [formula, timing],
  );
  const suggested = useMemo(
    () =>
      suggestion != null
        ? planSchedule(formula, {
            ...timing,
            retard: true,
            retardHours: suggestion,
          })
        : null,
    [formula, timing, suggestion],
  );
  const nightSteps = schedule.filter((s) => s.atNight);
  const out = schedule.find((s) => s.id === OUT_OF_OVEN_STEP)!;
  const first = schedule[0];
  const handsOn = schedule.reduce((sum, s) => sum + s.handsOnMin, 0);
  // the plan is checked against the current time on every render
  // oxlint-disable-next-line react/purity
  const now = Date.now();
  const startsInPast =
    timing.mode === "ready" && first.start < now - 5 * 60_000;
  const totalMin = (out.end - first.start) / 60_000;
  const startsLater = first.start > now + 60_000;
  const bulkMin = schedule
    .filter((s) => ["mix", "fold", "bulk"].includes(s.kind))
    .reduce((sum, s) => sum + s.durationMin, 0);

  const update = (patch: Partial<Formula>) =>
    setFormula({ ...formula, ...patch });
  const updateTiming = (patch: Partial<Timing>) =>
    setTiming({ ...timing, ...patch });
  const useSuggestion = () =>
    suggestion != null &&
    updateTiming({ retard: true, retardHours: suggestion });

  // The datetime field edits a local draft, so clearing or half-typing a value doesn't snap back.
  // The draft follows `timing.at` when something else changes it (a quick-time chip, Start now).
  const [dateDraft, setDateDraft] = useState(timing.at);
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => setDateDraft(timing.at), [timing.at]);

  const options = [
    ...PRESETS.map((p) => ({
      value: p.id,
      label: p.name,
      description: p.blurb,
    })),
    ...saved.map((s) => ({
      value: s.id,
      label: s.name,
      description: formulaSummary(s),
    })),
  ];

  const quick = quickTimes(timing.mode);
  const feasible = (at: string) =>
    timing.mode === "start" ||
    planSchedule(formula, { ...timing, at })[0].start >= now;
  const someInfeasible = quick.some((q) => !feasible(q.value));

  const deleteSaved = () => {
    const prevSaved = saved;
    const prevFormula = formula;
    setSaved(saved.filter((s) => s.id !== formula.baseId));
    setFormula(baseFormula(PRESETS[0].id, [])!);
    addToast({
      content: `Deleted “${prevFormula.name}”.`,
      timeout: 6000,
      action: {
        content: "Undo",
        altText: "Save the formula again from the Adjust panel",
        handler: () => {
          setSaved(prevSaved);
          setFormula(prevFormula);
        },
      },
    });
  };

  return (
    <div className="flex flex-col gap-vesper-10 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-x-vesper-16">
      <h1 className="sr-only">Plan a bake</h1>

      {/* Left column: formula + ingredients (on phones, flattened into the page order) */}
      <div className="flex flex-col gap-vesper-10 max-lg:contents">
        <section
          aria-labelledby="formula-heading"
          className="flex flex-col gap-vesper-4 max-lg:order-3"
        >
          <SectionTitle id="formula-heading">Formula</SectionTitle>

          <Choicebox
            name="formula"
            aria-labelledby="formula-heading"
            className="grid! gap-vesper-2 sm:grid-cols-2"
            value={formula.baseId}
            onChange={(id) => {
              const f = baseFormula(id, saved);
              if (f) setFormula(f);
            }}
            options={options}
          />

          {/* the panel's controls form one named group (a fieldset's default
              min-content sizing could change the layout) */}
          <Material
            variant="outlined"
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
            role="group"
            aria-labelledby="adjust-heading"
            className="flex flex-col gap-vesper-5 p-vesper-4 sm:p-vesper-5"
          >
            <div className="flex min-h-vesper-8 flex-wrap items-center justify-between gap-vesper-2">
              <div className="flex items-center gap-vesper-2">
                <Eyebrow id="adjust-heading">Adjust</Eyebrow>
                {edited && (
                  <Badge size="sm" variant="contrast" subtle>
                    Edited
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-vesper-3">
                {edited && base && (
                  <TextButton
                    size="sm"
                    variant="subtle"
                    iconLeft={<Reset />}
                    onClick={() => setFormula(base)}
                  >
                    Reset
                  </TextButton>
                )}
                {isSaved && !edited && (
                  <TextButton
                    size="sm"
                    variant="danger"
                    iconLeft={<Trash />}
                    onClick={deleteSaved}
                  >
                    Delete
                  </TextButton>
                )}
                {edited && (
                  <Button
                    size="sm"
                    variant="subtle"
                    onClick={() => setSaveOpen(true)}
                  >
                    Save as mine
                  </Button>
                )}
              </div>
            </div>

            <div className="grid gap-vesper-5 sm:grid-cols-2 sm:gap-x-vesper-6">
              <SliderField
                label="Hydration"
                value={formula.hydration}
                display={`${formula.hydration}%`}
                min={60}
                max={95}
                onChange={(v) => update({ hydration: v })}
              />
              <SliderField
                label="Levain"
                value={formula.levain}
                display={`${formula.levain}%`}
                min={5}
                max={40}
                onChange={(v) => update({ levain: v })}
              />
              <SliderField
                label="Whole wheat"
                value={formula.wholeWheat}
                display={`${formula.wholeWheat}%`}
                min={0}
                max={100}
                step={5}
                onChange={(v) =>
                  update({ wholeWheat: v, rye: Math.min(formula.rye, 100 - v) })
                }
              />
              <SliderField
                label="Rye"
                value={formula.rye}
                display={`${formula.rye}%`}
                min={0}
                max={100}
                step={5}
                onChange={(v) =>
                  update({
                    rye: v,
                    wholeWheat: Math.min(formula.wholeWheat, 100 - v),
                  })
                }
              />
              <SliderField
                label="Salt"
                value={formula.salt}
                display={`${formula.salt.toFixed(1)}%`}
                min={1.5}
                max={3}
                step={0.1}
                onChange={(v) => update({ salt: Math.round(v * 10) / 10 })}
              />
              <Typography
                variant="copy-sm"
                className="self-end text-vesper-text-tertiary"
              >
                Bread flour makes up the rest:{" "}
                <span className="tabular text-vesper-text-primary">
                  {breadFlourPct(formula)}%
                </span>
              </Typography>
            </div>

            <div className="flex flex-wrap items-end gap-x-vesper-8 gap-y-vesper-4 border-t border-vesper-border-tertiary pt-vesper-4">
              <Stepper
                label="Loaves"
                value={formula.loaves}
                min={1}
                max={6}
                onChange={(v) => update({ loaves: v })}
              />
              <div className="flex min-w-vesper-40 flex-col gap-vesper-2">
                <Typography as="label" htmlFor={loafId} variant="copy-sm">
                  Dough per loaf
                </Typography>
                <Select
                  id={loafId}
                  value={String(formula.loafWeight)}
                  onValueChange={(v) => v && update({ loafWeight: Number(v) })}
                  options={LOAF_WEIGHTS.map((w) => ({
                    value: String(w),
                    label: formatGrams(w),
                  }))}
                />
              </div>
            </div>
          </Material>
        </section>

        <section
          aria-labelledby="ingredients-heading"
          className="flex flex-col gap-vesper-1 max-lg:order-5"
        >
          <SectionTitle
            id="ingredients-heading"
            aside={
              <Typography
                as="span"
                variant="copy-sm"
                className="tabular text-vesper-text-tertiary"
              >
                {formatGrams(computeIngredients(formula).totalDough)} of dough
              </Typography>
            }
          >
            Ingredients
          </SectionTitle>
          <IngredientTable
            formula={formula}
            unit={timing.unit}
            caption="Scaled ingredients"
          />
        </section>
      </div>

      {/* Right column: the answer (the schedule) comes first, followed by the timing controls and the timeline */}
      <div className="flex flex-col gap-vesper-8 max-lg:contents">
        <section
          aria-labelledby="schedule-heading"
          className="flex flex-col gap-vesper-4 max-lg:order-1"
        >
          <SectionTitle id="schedule-heading">Schedule</SectionTitle>
          <div className="grid grid-cols-2 gap-vesper-4">
            <TimePoint
              label="Feed the starter"
              ts={first.start}
              warn={startsInPast || first.atNight}
            />
            <TimePoint label="Out of the oven" ts={out.end} />
          </div>
          <Typography variant="copy-sm" className="text-vesper-text-secondary">
            {formatDuration(totalMin)} start to finish ·{" "}
            {formatDuration(handsOn)} hands-on
          </Typography>

          <div aria-live="polite" className="empty:hidden">
            {startsInPast ? (
              <Admonition
                variant="danger"
                subtle
                className={ADMONITION_WRAP}
                cta={
                  suggestion != null
                    ? {
                        children: `Use ${suggestion}-hour retard`,
                        onClick: useSuggestion,
                      }
                    : {
                        children: "Start now instead",
                        onClick: () =>
                          updateTiming({
                            mode: "start",
                            at: toLocalInput(Date.now()),
                          }),
                      }
                }
              >
                To have bread out at {clockThenDay(out.end)}, you’d need to feed
                the starter at {clockThenDay(first.start)}, which has passed.{" "}
                {suggestion != null
                  ? `A ${suggestion}-hour cold retard still makes it.`
                  : "Pick a later time, or start now and see when it’ll be ready."}
              </Admonition>
            ) : nightSteps.length > 0 ? (
              <Admonition
                variant="warning"
                subtle
                className={ADMONITION_WRAP}
                cta={
                  suggestion != null
                    ? {
                        children: `Use ${suggestion}-hour retard`,
                        onClick: useSuggestion,
                      }
                    : undefined
                }
              >
                <NightMessage
                  night={nightSteps}
                  suggestion={suggestion}
                  suggested={suggested}
                />
              </Admonition>
            ) : null}
          </div>
        </section>

        <div
          data-action-bar="plan"
          className="flex flex-col items-start gap-vesper-2 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-30 max-lg:items-stretch max-lg:border-t max-lg:border-vesper-border-tertiary max-lg:bg-vesper-background-secondary/90 max-lg:px-vesper-4 max-lg:pt-vesper-2 max-lg:pb-[calc(var(--vesper-spacing-3)+env(safe-area-inset-bottom))] max-lg:backdrop-blur-vesper"
        >
          <Button
            size="lg"
            iconRight={<ArrowRight />}
            className="max-lg:order-last max-lg:w-full"
            onClick={() =>
              hasActiveBake ? setConfirmStart(true) : onStart(first.start)
            }
          >
            Start bake
          </Button>
          <Typography
            variant="copy-sm"
            className="text-vesper-text-secondary max-lg:text-center"
          >
            {startsLater
              ? `First step: feed the starter at ${clockThenDay(first.start)}.`
              : "First step: feed the starter, right now."}
          </Typography>
        </div>

        {/* the panel's controls form one named group (a fieldset's default
            min-content sizing could change the layout) */}
        <Material
          variant="outlined"
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
          role="group"
          aria-labelledby="timing-heading"
          className="flex flex-col gap-vesper-5 p-vesper-4 sm:p-vesper-5 max-lg:order-2"
        >
          <Eyebrow id="timing-heading">Timing</Eyebrow>
          <div className="flex flex-col gap-vesper-3">
            <Toggle
              aria-label="Plan from"
              value={timing.mode}
              onValueChange={(v) =>
                updateTiming({ mode: v === "start" ? "start" : "ready" })
              }
              options={[
                { value: "ready", text: "Out of oven by" },
                { value: "start", text: "Start at" },
              ]}
            />
            <label htmlFor={dateId} className="sr-only">
              {timing.mode === "ready" ? "Out of the oven by" : "Start at"}
            </label>
            <TextInput
              id={dateId}
              name="target-time"
              autoComplete="off"
              type="datetime-local"
              size="lg"
              value={dateDraft}
              aria-describedby={someInfeasible ? chipsHintId : undefined}
              onChange={(e) => {
                const v = e.target.value;
                setDateDraft(v);
                if (v && !Number.isNaN(new Date(v).getTime()))
                  updateTiming({ at: v });
              }}
              onBlur={() => {
                if (!dateDraft) setDateDraft(timing.at);
              }}
            />
            {/* the chips form one named group (a fieldset's default
                min-content sizing could change the layout) */}
            <div
              className="flex flex-wrap gap-vesper-2"
              aria-label="Quick times"
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
              role="group"
            >
              {timing.mode === "start" && (
                <Chip
                  size="sm"
                  selected={Math.abs(parseLocal(timing.at) - now) < 60_000}
                  onClick={() => updateTiming({ at: toLocalInput(Date.now()) })}
                >
                  Now
                </Chip>
              )}
              {quick.map((q) => (
                <Chip
                  key={q.value}
                  size="sm"
                  disabled={!feasible(q.value)}
                  selected={timing.at === q.value}
                  onClick={() => updateTiming({ at: q.value })}
                >
                  {q.label}
                </Chip>
              ))}
            </div>
            {someInfeasible && (
              <Typography
                id={chipsHintId}
                variant="copy-xs"
                className="text-vesper-text-tertiary"
              >
                Greyed-out times are too soon to fit this schedule.
              </Typography>
            )}
          </div>

          <div className="border-t border-vesper-border-tertiary pt-vesper-4">
            <SliderField
              label="Kitchen temperature"
              icon={<Thermometer width={18} height={18} />}
              aside={
                <Toggle
                  aria-label="Temperature unit"
                  value={timing.unit}
                  onValueChange={(v) =>
                    updateTiming({ unit: v === "F" ? "F" : "C" })
                  }
                  options={[
                    { value: "C", text: "°C" },
                    { value: "F", text: "°F" },
                  ]}
                />
              }
              value={
                timing.unit === "C"
                  ? timing.kitchenTempC
                  : cToF(timing.kitchenTempC)
              }
              display={formatTemp(timing.kitchenTempC, timing.unit)}
              min={timing.unit === "C" ? 16 : 61}
              max={timing.unit === "C" ? 30 : 86}
              step={timing.unit === "C" ? 0.5 : 1}
              hint={
                timing.kitchenTempC < 21
                  ? "Cool kitchen: fermentation runs long. A warm spot, like the oven with the light on, helps."
                  : timing.kitchenTempC > 26
                    ? "Warm kitchen: everything moves fast. Watch the dough closely."
                    : `Bulk fermentation takes about ${formatDuration(bulkMin)} at this temperature.`
              }
              onChange={(v) =>
                updateTiming({
                  kitchenTempC: timing.unit === "C" ? v : fToC(v),
                })
              }
            />
          </div>

          <div className="flex flex-col gap-vesper-3 border-t border-vesper-border-tertiary pt-vesper-4">
            <Switch
              label="Overnight cold retard"
              checked={timing.retard}
              onChange={(e) => updateTiming({ retard: e.target.checked })}
            />
            {timing.retard && (
              <SliderField
                label="Time in the fridge"
                value={timing.retardHours}
                display={`${timing.retardHours}\u00a0h`}
                min={8}
                max={36}
                onChange={(v) => updateTiming({ retardHours: v })}
                hint="Longer is tangier. This is the easiest place to make the schedule fit your day."
              />
            )}
          </div>
        </Material>

        <section
          aria-labelledby="timeline-heading"
          className="flex flex-col gap-vesper-4 max-lg:order-4"
        >
          {/* the day labels inside the timeline already act as group labels */}
          <Eyebrow id="timeline-heading" className="sr-only">
            Timeline
          </Eyebrow>
          <ScheduleTimeline steps={schedule} />
        </section>
      </div>

      {/* room for the fixed Start bar on phones */}
      <div aria-hidden className="h-vesper-20 max-lg:order-6 lg:hidden" />

      <SaveFormulaModal
        open={saveOpen}
        onOpenChange={setSaveOpen}
        defaultName={`My ${formula.name.toLowerCase().replace(/^my /, "")}`}
        onSave={(name) => {
          const id = `mine-${uid()}`;
          setSaved([
            ...saved,
            { ...formula, name, baseId: id, id, savedAt: Date.now() },
          ]);
          setFormula({ ...formula, name, baseId: id });
          setSaveOpen(false);
          addToast({
            content: `Saved “${name}” to your formulas.`,
            variant: "success",
            timeout: 4000,
          });
        }}
      />

      <Modal
        open={confirmStart}
        onOpenChange={setConfirmStart}
        title="Replace the bake in progress?"
        description="You already have a bake going. Starting a new one ends it without saving it to your journal."
      >
        <div className="flex flex-wrap justify-end gap-vesper-3">
          <Button variant="tertiary" onClick={() => setConfirmStart(false)}>
            Keep current bake
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setConfirmStart(false);
              onStart(first.start);
            }}
          >
            Start new bake
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function TimePoint({
  label,
  ts,
  warn,
}: {
  label: string;
  ts: number;
  warn?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-vesper-1">
      <Typography
        as="span"
        variant="copy-sm"
        className="text-vesper-text-tertiary"
      >
        {label}
      </Typography>
      <Typography
        as="span"
        variant="heading-lg"
        className={`tabular whitespace-nowrap ${warn ? "text-vesper-text-warning" : ""}`}
      >
        <time dateTime={new Date(ts).toISOString()}>{formatClock(ts)}</time>
      </Typography>
      <Typography
        as="span"
        variant="copy-sm"
        className="text-vesper-text-secondary"
      >
        {formatDay(ts)}
      </Typography>
    </div>
  );
}

function NightMessage({
  night,
  suggestion,
  suggested,
}: {
  night: ScheduledStep[];
  suggestion: number | null;
  suggested: ScheduledStep[] | null;
}) {
  const firstNight = night[0];
  const moved = suggested?.find((s) => s.id === firstNight.id);
  const nightStart = formatClock(atHour(0, 23));
  const nightEnd = formatClock(atHour(0, 6, 30));
  if (night.length === 1) {
    return (
      <>
        {firstNight.doing} falls at {clockThenDay(firstNight.start)}.{" "}
        {suggestion != null && moved
          ? `A ${suggestion}-hour cold retard moves it to ${clockThenDay(moved.start)}.`
          : "Try another target time."}
      </>
    );
  }
  return (
    <>
      {night.length} hands-on steps fall between {nightStart} and {nightEnd},
      starting with {firstNight.doing.toLowerCase()} at{" "}
      {clockThenDay(firstNight.start)}.{" "}
      {suggestion != null
        ? `A ${suggestion}-hour cold retard moves them to waking hours.`
        : "Try another target time."}
    </>
  );
}

function SaveFormulaModal({
  open,
  onOpenChange,
  defaultName,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  defaultName: string;
  onSave: (name: string) => void;
}) {
  const id = useId();
  const errorId = useId();
  const [error, setError] = useState("");
  const inputRef = useFocusWhenOpen<HTMLInputElement>(open);
  // clears an error left from the last time the dialog was open
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    if (open) setError("");
  }, [open]);
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Save formula"
      description="It’ll show up next to the built-in recipes."
    >
      {open && (
        <form
          noValidate
          className="flex flex-col gap-vesper-6"
          onSubmit={(e) => {
            e.preventDefault();
            const value = new FormData(e.currentTarget).get("formula-name");
            const name = (typeof value === "string" ? value : "").trim();
            if (!name) {
              setError("Give the formula a name.");
              inputRef.current?.focus();
              return;
            }
            onSave(name);
          }}
        >
          <div className="flex flex-col gap-vesper-2">
            <Typography as="label" htmlFor={id} variant="copy-sm">
              Name
            </Typography>
            <TextInput
              ref={inputRef}
              id={id}
              name="formula-name"
              autoComplete="off"
              defaultValue={defaultName}
              maxLength={40}
              variant={error ? "error" : "default"}
              aria-invalid={!!error}
              aria-describedby={errorId}
              onChange={() => error && setError("")}
            />
            <FormInputMessage id={errorId} variant="error">
              {error}
            </FormInputMessage>
          </div>
          <div className="flex justify-end gap-vesper-3">
            <Button
              type="button"
              variant="tertiary"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save formula</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
