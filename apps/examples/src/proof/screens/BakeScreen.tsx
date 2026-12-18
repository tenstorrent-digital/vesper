import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { Accordion } from "@tenstorrent/vesper/accordion";
import { Admonition } from "@tenstorrent/vesper/admonition";
import { Badge } from "@tenstorrent/vesper/badge";
import { Button } from "@tenstorrent/vesper/button";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import {
  Add,
  ArrowLeft,
  Checkmark,
  ClockCountdown,
  DocumentSolid,
  Ellipses,
  Trash,
} from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";
import { Menu } from "@tenstorrent/vesper/menu";
import { Modal } from "@tenstorrent/vesper/modal";
import { ProgressBar } from "@tenstorrent/vesper/progress-bar";
import { Sheet } from "@tenstorrent/vesper/sheet";
import { StatusIndicator } from "@tenstorrent/vesper/status-indicator";
import { Switch } from "@tenstorrent/vesper/switch";
import { TextArea } from "@tenstorrent/vesper/text-area";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { addToast } from "@tenstorrent/vesper/toast";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Typography } from "@tenstorrent/vesper/typography";

import { Eyebrow } from "../components/fields";
import { Snowflake } from "../components/icons";
import { IngredientTable } from "../components/IngredientTable";
import { StepMarker } from "../components/StepMarker";
import { isPending, project, startNow, type Projection } from "../lib/bake";
import { formatGrams, formulaSummary } from "../lib/formula";
import {
  chime,
  isTyping,
  useMediaQuery,
  useNow,
  useWakeLock,
} from "../lib/hooks";
import { formatTemp } from "../lib/schedule";
import {
  RATINGS,
  uid,
  type Bake,
  type JournalEntry,
  type Prefs,
  type Rating,
} from "../lib/store";
import {
  clockThenDay,
  formatClock,
  formatCountdown,
  formatDay,
  formatDuration,
} from "../lib/time";

interface Props {
  bake: Bake | null;
  setBake: (b: Bake | null) => void;
  prefs: Prefs;
  setPrefs: (p: Prefs) => void;
  active: boolean;
  onLog: (entry: JournalEntry) => void;
  onDemo: () => void;
}

export function BakeScreen(props: Props) {
  if (!props.bake) return <EmptyBake onDemo={props.onDemo} />;
  return <ActiveBake {...props} bake={props.bake} />;
}

function EmptyBake({ onDemo }: { onDemo: () => void }) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-vesper-4 px-vesper-2 py-vesper-16 text-center">
      <h1 className="sr-only">Bake</h1>
      <ClockCountdown
        width={40}
        height={40}
        className="text-vesper-icon-tertiary"
        aria-hidden
      />
      <Typography as="h2" variant="heading-sm">
        Nothing in the oven yet
      </Typography>
      <Typography variant="copy-md" className="text-vesper-text-secondary">
        Plan a bake, then start it here. Proof keeps time for each step and
        re-times the rest of the day when the dough runs fast or slow.
      </Typography>
      <div className="flex flex-wrap justify-center gap-vesper-3 pt-vesper-2">
        <Button as="a" href="#/plan" iconLeft={<ArrowLeft />}>
          Plan a bake
        </Button>
        <Button variant="tertiary" onClick={onDemo}>
          Try a demo bake
        </Button>
      </div>
    </div>
  );
}

function driftBadge(drift: number) {
  if (Math.abs(drift) < 5)
    return (
      <Badge variant="success" subtle size="sm">
        On schedule
      </Badge>
    );
  return drift > 0 ? (
    <Badge variant="warning" subtle size="sm">
      {formatDuration(drift)} behind plan
    </Badge>
  ) : (
    <Badge variant="info" subtle size="sm">
      {formatDuration(-drift)} ahead of plan
    </Badge>
  );
}

function ActiveBake({
  bake,
  setBake,
  prefs,
  setPrefs,
  active,
  onLog,
}: Props & { bake: Bake }) {
  const now = useNow(1000);
  const p = useMemo(() => project(bake, now), [bake, now]);
  const [finishOpen, setFinishOpen] = useState(false);
  const [abandonOpen, setAbandonOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const wakeSupported = useWakeLock(prefs.keepAwake && active && !p.finished);
  const shortcutsOn = prefs.shortcuts !== false;

  const pending = isPending(bake, now);
  const current = p.finished ? null : p.rows[p.currentIndex];
  const next = p.finished ? null : p.rows[p.currentIndex + 1];
  const doneCount = p.rows.filter((r) => r.status === "done").length;
  const remainingMs = current ? current.end - now : 0;

  // keep the latest bake reachable from toast handlers created earlier
  const latest = useRef(bake);
  useLayoutEffect(() => {
    latest.current = bake;
  });
  // update the ref right away so back-to-back updates (save note, then Done) don't overwrite each other
  const save = (b: Bake) => {
    latest.current = b;
    setBake(b);
  };

  const undo = () => {
    const b = latest.current;
    const last = b.steps.toReversed().findIndex((s) => s.completedAt != null);
    if (last === -1) return;
    const idx = b.steps.length - 1 - last;
    save({
      ...b,
      steps: b.steps.map((s, i) =>
        i === idx ? { ...s, completedAt: undefined } : s,
      ),
    });
  };

  const complete = () => {
    const b = latest.current;
    if (isPending(b, Date.now())) return;
    const idx = b.steps.findIndex((s) => s.completedAt == null);
    if (idx === -1) return;
    const at = Date.now();
    save({
      ...b,
      steps: b.steps.map((s, i) => (i === idx ? { ...s, completedAt: at } : s)),
    });
    if (idx === b.steps.length - 1) {
      setFinishOpen(true);
      return;
    }
    addToast({
      content: `${b.steps[idx].title} done. Next: ${b.steps[idx + 1].title}.`,
      variant: "success",
      timeout: 5000,
      action: {
        content: "Undo",
        altText: "Press U to undo the last step",
        handler: undo,
      },
    });
  };

  const extend = (minutes: number) => {
    if (!current) return;
    // when overdue, "+15" means 15 more minutes from now
    const base = Math.max(current.end, Date.now());
    const newDuration = Math.round((base - current.start) / 60_000) + minutes;
    const b = latest.current;
    save({
      ...b,
      steps: b.steps.map((s, i) =>
        i === current.index ? { ...s, durationMin: newDuration } : s,
      ),
    });
  };

  const setNote = (index: number, note: string) => {
    const b = latest.current;
    save({
      ...b,
      steps: b.steps.map((s, i) => (i === index ? { ...s, note } : s)),
    });
  };

  const actions = useRef({ complete, undo, extend });
  useLayoutEffect(() => {
    actions.current = { complete, undo, extend };
  });

  // Alert when a scheduled bake reaches its first step
  const wasPending = useRef(pending);
  useEffect(() => {
    if (wasPending.current && !pending && current) {
      if (prefs.chime) chime();
      addToast({
        content: `Time to start: ${current.step.title.toLowerCase()}.`,
        variant: "warning",
        timeout: 15000,
      });
    }
    wasPending.current = pending;
  }, [pending, current, prefs.chime]);

  // Alert once when the current step's time is up
  const alerted = useRef<string | null>(null);
  const wasDue = useRef<boolean | null>(null);
  useEffect(() => {
    if (!current) return;
    const key = `${bake.id}:${current.step.id}:${current.end}`;
    const due = remainingMs <= 0;
    if (pending) return;
    if (wasDue.current === false && due && alerted.current !== key) {
      alerted.current = key;
      if (prefs.chime) chime();
      addToast({
        content: `Time’s up: ${current.step.title}.${current.step.cue ? ` Ready when: ${current.step.cue}` : ""}`,
        variant: "warning",
        timeout: 15000,
        action: {
          content: "Mark done",
          handler: () => actions.current.complete(),
          altText: "Use the Done button on the bake screen",
        },
      });
    }
    wasDue.current = due;
  }, [remainingMs, current, bake.id, prefs.chime, pending]);

  // Countdown in the tab title, handy on a laptop
  useEffect(() => {
    if (!current) {
      document.title = "Bake finished · Proof";
      return undefined;
    }
    if (pending) {
      document.title = `Starts ${formatClock(bake.startedAt)} · Proof`;
      return undefined;
    }
    const sign = remainingMs < 0 ? "+" : "";
    document.title = `${sign}${formatCountdown(remainingMs)} ${current.step.title} · Proof`;
    return () => {
      document.title = "Proof";
    };
  }, [current, remainingMs, pending, bake.startedAt]);

  useEffect(() => {
    if (!active || !shortcutsOn) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector("dialog[open]")) return;
      const map: Record<string, () => void> = {
        d: () => actions.current.complete(),
        u: () => actions.current.undo(),
        "+": () => actions.current.extend(15),
        "=": () => actions.current.extend(15),
        n: () => noteRef.current?.focus(),
      };
      const fn = map[e.key];
      if (fn) {
        e.preventDefault();
        fn();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, shortcutsOn]);

  return (
    <div className="flex flex-col gap-vesper-6 max-sm:pb-vesper-24">
      {/* Bake header */}
      <div className="flex flex-col gap-vesper-3">
        <div className="flex items-start justify-between gap-vesper-3">
          <div className="flex min-w-0 flex-col gap-vesper-1">
            <div className="flex flex-wrap items-center gap-x-vesper-2 gap-y-vesper-1">
              <Typography as="h1" variant="heading-sm">
                {bake.formula.name}
              </Typography>
              {!pending && !p.finished && driftBadge(p.drift)}
            </div>
            <Typography variant="copy-sm" className="text-vesper-text-tertiary">
              {formulaSummary(bake.formula)} · {bake.formula.loaves}
              &nbsp;×&nbsp;{formatGrams(bake.formula.loafWeight)} ·{" "}
              {formatTemp(bake.kitchenTempC, bake.unit)} kitchen
            </Typography>
          </div>
          <Menu
            as={IconButton}
            variant="tertiary"
            icon={<Ellipses />}
            aria-label="Bake options"
            align="end"
            width={220}
            items={[
              {
                text: "Ingredients",
                icon: <DocumentSolid />,
                onSelect: () => setSheetOpen(true),
              },
              {
                text: "Finish & log now",
                description: "Skip the remaining steps",
                icon: <Checkmark />,
                onSelect: () => setFinishOpen(true),
              },
              {
                text: "Abandon bake",
                icon: <Trash />,
                style: "danger",
                onSelect: () => setAbandonOpen(true),
              },
            ]}
          />
        </div>
        <div className="flex flex-col gap-vesper-1">
          <div className="flex min-w-0 flex-wrap justify-between gap-x-vesper-3">
            <Typography
              as="span"
              variant="copy-xs"
              className="text-vesper-text-tertiary"
            >
              {p.finished
                ? "All steps done"
                : pending
                  ? `Not started · ${bake.steps.length} steps`
                  : `Step ${p.currentIndex + 1} of ${bake.steps.length}`}
            </Typography>
            <Typography
              as="span"
              variant="copy-xs"
              className="tabular text-vesper-text-tertiary"
            >
              {p.finished
                ? "Finished"
                : `Out of the oven around ${clockThenDay(p.outAt)}`}
            </Typography>
          </div>
          <ProgressBar
            aria-label="Bake progress"
            size="sm"
            animated
            value={(doneCount / bake.steps.length) * 100}
          />
        </div>
      </div>

      <div className="grid gap-vesper-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-vesper-4">
          {pending && current ? (
            <PendingStart
              row={current}
              now={now}
              onStartNow={() => save(startNow(latest.current, Date.now()))}
            />
          ) : current ? (
            <CurrentStep
              p={p}
              now={now}
              onDone={complete}
              onExtend={extend}
              noteRef={noteRef}
              onNote={(n) => setNote(current.index, n)}
            />
          ) : (
            <Admonition
              variant="success"
              subtle
              cta={{
                children: "Log this bake",
                onClick: () => setFinishOpen(true),
              }}
            >
              Every step is checked off. Log how it went so next time is even
              better.
            </Admonition>
          )}

          {next && !pending && (
            <Material
              variant="outlined"
              className="flex items-center justify-between gap-vesper-4 p-vesper-4"
            >
              <div className="flex min-w-0 flex-col gap-vesper-1">
                <Eyebrow as="p">
                  Next up ·{" "}
                  {formatDay(next.start) === "Today"
                    ? ""
                    : `${formatDay(next.start)} `}
                  {formatClock(next.start)}
                </Eyebrow>
                <Typography as="span" variant="copy-md-bold">
                  {next.step.title}
                </Typography>
                <Typography
                  as="span"
                  variant="copy-xs"
                  className="text-vesper-text-tertiary"
                >
                  {next.step.handsOnMin > 0
                    ? `${next.step.handsOnMin}\u00a0min hands-on`
                    : "Hands off"}
                </Typography>
              </div>
              <div className="flex shrink-0 flex-col items-end">
                {next.start - now < 60_000 ? (
                  <Badge variant="warning" subtle>
                    Up now
                  </Badge>
                ) : (
                  <>
                    <Typography
                      as="span"
                      variant="copy-xs"
                      className="text-vesper-text-tertiary"
                    >
                      in
                    </Typography>
                    <Typography
                      as="span"
                      variant="copy-md-bold"
                      className="tabular whitespace-nowrap"
                    >
                      {formatDuration((next.start - now) / 60_000)}
                    </Typography>
                  </>
                )}
              </div>
            </Material>
          )}

          <div className="flex flex-wrap gap-x-vesper-6 gap-y-vesper-3 px-vesper-1">
            <Switch
              size="sm"
              label={
                wakeSupported
                  ? "Keep screen awake"
                  : "Keep screen awake (not supported here)"
              }
              disabled={!wakeSupported}
              checked={prefs.keepAwake && wakeSupported}
              onChange={(e) =>
                setPrefs({ ...prefs, keepAwake: e.target.checked })
              }
            />
            <Switch
              size="sm"
              label="Chime when a step is due"
              checked={prefs.chime}
              onChange={(e) => {
                setPrefs({ ...prefs, chime: e.target.checked });
                if (e.target.checked) chime();
              }}
            />
          </div>
        </div>

        <StepList p={p} pending={pending} onUndo={undo} />
      </div>

      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        className="[&_.vesper-sheet-children]:overscroll-contain"
        title="Ingredients"
        description={`${bake.formula.name}, ${bake.formula.loaves}\u00a0×\u00a0${formatGrams(bake.formula.loafWeight)}`}
      >
        <IngredientTable formula={bake.formula} unit={bake.unit} />
      </Sheet>

      <Modal
        open={abandonOpen}
        onOpenChange={setAbandonOpen}
        title="Abandon this bake?"
        description="The timer stops and the bake won’t be saved to your journal."
      >
        <div className="flex flex-wrap justify-end gap-vesper-3">
          <Button variant="tertiary" onClick={() => setAbandonOpen(false)}>
            Keep baking
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setAbandonOpen(false);
              setBake(null);
            }}
          >
            Abandon bake
          </Button>
        </div>
      </Modal>

      <FinishModal
        open={finishOpen}
        onOpenChange={setFinishOpen}
        bake={bake}
        onSave={(rating, notes) => {
          setFinishOpen(false);
          onLog({
            id: uid(),
            name: bake.formula.name,
            formula: bake.formula,
            kitchenTempC: bake.kitchenTempC,
            startedAt: bake.startedAt,
            finishedAt: Date.now(),
            rating,
            notes,
            stepNotes: bake.steps
              .filter((s) => s.note.trim())
              .map((s) => ({ title: s.title, note: s.note })),
          });
        }}
      />
    </div>
  );
}

function CurrentStep({
  p,
  now,
  onDone,
  onExtend,
  noteRef,
  onNote,
}: {
  p: Projection;
  now: number;
  onDone: () => void;
  onExtend: (min: number) => void;
  noteRef: React.RefObject<HTMLTextAreaElement | null>;
  onNote: (note: string) => void;
}) {
  const row = p.rows[p.currentIndex];
  const { step } = row;
  const total = row.end - row.start;
  const remaining = row.end - now;
  const overdue = remaining < 0;
  const pct = Math.min(100, Math.max(0, ((now - row.start) / total) * 100));
  const notesId = useId();
  const isFridge = step.kind === "retard";
  const wide = useMediaQuery("(min-width: 40rem)");
  const canExtend = step.fermentation || step.kind === "retard" || overdue;

  // Notes keep a local draft. The whole bake is saved shortly after typing
  // stops (or on blur), not on every keystroke.
  const [draft, setDraft] = useState(step.note);
  const saveTimer = useRef<number | undefined>(undefined);
  const commit = (value: string) => {
    window.clearTimeout(saveTimer.current);
    if (value !== step.note) onNote(value);
  };
  useEffect(() => {
    window.clearTimeout(saveTimer.current);
    setDraft(step.note);
    // only when the step changes; the draft is the source of truth while typing
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [step.id]);
  useEffect(() => () => window.clearTimeout(saveTimer.current), []);

  return (
    <Material
      variant="outlined"
      className="flex flex-col gap-vesper-5 p-vesper-6 max-sm:border-0 max-sm:bg-transparent max-sm:p-0 max-sm:shadow-none"
    >
      <div className="flex flex-wrap items-center justify-between gap-vesper-2">
        <StatusIndicator
          variant="badge"
          state={overdue ? "error" : "progress"}
          animated={!overdue}
          label={
            overdue
              ? "Time’s up"
              : isFridge
                ? "In the fridge"
                : step.handsOnMin > 0
                  ? "Now"
                  : "Waiting"
          }
        />
        <Typography
          as="span"
          variant="copy-xs"
          className="tabular text-vesper-text-tertiary"
        >
          Started {formatClock(row.start)} · planned{" "}
          {formatDuration(step.durationMin)}
        </Typography>
      </div>

      <div className="flex flex-col gap-vesper-3">
        <Typography
          as="h2"
          variant="heading-xl"
          className="flex items-center gap-vesper-2"
        >
          {isFridge && (
            <Snowflake
              width={28}
              height={28}
              aria-hidden
              className="text-vesper-icon-info"
            />
          )}
          {step.title}
        </Typography>
        <div className="flex flex-wrap items-baseline gap-x-vesper-3 gap-y-vesper-1">
          <Typography
            as="span"
            variant={wide ? "display-lg" : "display-md"}
            role="timer"
            aria-label={`${overdue ? "Over by" : "Remaining"} ${formatCountdown(remaining)}`}
            className={`tabular whitespace-nowrap ${overdue ? "text-vesper-text-warning" : ""}`}
          >
            {overdue ? "+" : ""}
            {formatCountdown(remaining)}
          </Typography>
          <Typography
            as="span"
            variant="copy-sm"
            className="text-vesper-text-tertiary"
          >
            {overdue ? "over" : `left · until ${formatClock(row.end)}`}
          </Typography>
        </div>
        <ProgressBar
          aria-label="Step progress"
          size="lg"
          value={overdue ? 100 : pct}
        />
      </div>

      <Typography variant="copy-lg" className="text-vesper-text-secondary">
        {step.instructions}
      </Typography>
      {step.cue && (
        <Admonition variant="info" subtle size="sm">
          <span className="font-medium">Ready when:</span> {step.cue}
        </Admonition>
      )}

      {/* On phones this becomes a fixed bar at the bottom of the screen, always in thumb reach */}
      <div
        data-action-bar="bake"
        className="flex gap-vesper-3 max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-30 max-sm:border-t max-sm:border-vesper-border-tertiary max-sm:bg-vesper-background-secondary/90 max-sm:px-vesper-4 max-sm:pt-vesper-3 max-sm:pb-[calc(var(--vesper-spacing-3)+env(safe-area-inset-bottom))] max-sm:backdrop-blur-vesper"
      >
        <Button
          size="lg"
          iconLeft={<Checkmark />}
          className="min-h-vesper-16 grow"
          onClick={onDone}
        >
          Done
        </Button>
        {canExtend && (
          <Button
            size="lg"
            variant="tertiary"
            iconLeft={<Add />}
            className="min-h-vesper-16"
            aria-label="Add 15 minutes"
            onClick={() => onExtend(15)}
          >
            15&nbsp;min
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-vesper-2">
        <Typography as="label" htmlFor={notesId} variant="copy-sm">
          Notes on this step
        </Typography>
        <TextArea
          id={notesId}
          ref={noteRef}
          height={88}
          placeholder="How does the dough feel? Sticky, slack, strong, bubbly…"
          value={draft}
          onChange={(e) => {
            const v = e.target.value;
            setDraft(v);
            window.clearTimeout(saveTimer.current);
            saveTimer.current = window.setTimeout(() => commit(v), 600);
          }}
          onBlur={() => commit(draft)}
        />
      </div>
    </Material>
  );
}

function PendingStart({
  row,
  now,
  onStartNow,
}: {
  row: Projection["rows"][number];
  now: number;
  onStartNow: () => void;
}) {
  const wide = useMediaQuery("(min-width: 40rem)");
  const until = row.start - now;
  return (
    <Material
      variant="outlined"
      className="flex flex-col gap-vesper-5 p-vesper-6 max-sm:border-0 max-sm:bg-transparent max-sm:p-0 max-sm:shadow-none"
    >
      <div className="flex flex-wrap items-center justify-between gap-vesper-2">
        <StatusIndicator variant="badge" state="queued" label="Scheduled" />
        <Typography
          as="span"
          variant="copy-xs"
          className="tabular text-vesper-text-tertiary"
        >
          First step {clockThenDay(row.start)}
        </Typography>
      </div>
      <div className="flex flex-col gap-vesper-3">
        <Typography as="h2" variant="heading-xl">
          {row.step.title}
        </Typography>
        <div className="flex flex-wrap items-baseline gap-x-vesper-3 gap-y-vesper-1">
          <Typography
            as="span"
            variant="copy-sm"
            className="text-vesper-text-tertiary"
          >
            starts in
          </Typography>
          <Typography
            as="span"
            variant={wide ? "display-lg" : "display-md"}
            role="timer"
            aria-label={`Starts in ${formatCountdown(until)}`}
            className="tabular whitespace-nowrap"
          >
            {formatCountdown(until)}
          </Typography>
        </div>
      </div>
      <Typography variant="copy-lg" className="text-vesper-text-secondary">
        {row.step.instructions}
      </Typography>
      <Typography variant="copy-sm" className="text-vesper-text-tertiary">
        Proof chimes when it’s time, as long as this tab stays open.
      </Typography>
      <div>
        <Button size="lg" variant="tertiary" onClick={onStartNow}>
          Start now instead
        </Button>
      </div>
    </Material>
  );
}

function StepList({
  p,
  pending,
  onUndo,
}: {
  p: Projection;
  pending: boolean;
  onUndo: () => void;
}) {
  const lastDone = p.rows.findLast((r) => r.status === "done")?.index;
  const list = (
    <ol className="flex flex-col" aria-label="All steps">
      {p.rows.map((r) => {
        const isCurrent = r.status === "current";
        const isDone = r.status === "done";
        return (
          <li
            key={r.step.id}
            aria-current={isCurrent ? "step" : undefined}
            className="flex flex-col gap-vesper-1 border-t border-vesper-border-tertiary py-vesper-2 first:border-t-0"
          >
            <div className="flex items-start gap-vesper-3">
              <span className="pt-vesper-half">
                <StepMarker
                  state={pending && isCurrent ? "upcoming" : r.status}
                />
              </span>
              <Typography
                as="span"
                variant={isCurrent ? "copy-sm-bold" : "copy-sm"}
                className={`min-w-0 grow ${isDone ? "text-vesper-text-tertiary" : ""}`}
              >
                {r.step.title}
                <span className="sr-only">
                  {isDone ? " (done)" : isCurrent ? " (current step)" : ""}
                </span>
              </Typography>
              {r.index === lastDone && (
                <TextButton
                  size="sm"
                  variant="subtle"
                  className="self-center"
                  onClick={onUndo}
                  aria-label={`Undo “${r.step.title}”`}
                >
                  Undo
                </TextButton>
              )}
              <Typography
                as="time"
                dateTime={new Date(isDone ? r.end : r.start).toISOString()}
                variant="copy-xs"
                className="tabular shrink-0 pt-vesper-half whitespace-nowrap text-vesper-text-tertiary"
              >
                {formatClock(isDone ? r.end : r.start)}
              </Typography>
            </div>
            {r.step.note && (
              <Typography
                variant="copy-sm"
                className="ml-vesper-8 break-words text-vesper-text-secondary"
              >
                “{r.step.note}”
              </Typography>
            )}
          </li>
        );
      })}
    </ol>
  );

  return (
    <>
      <Material
        variant="outlined"
        className="hidden flex-col gap-vesper-3 p-vesper-5 lg:flex"
      >
        <div className="flex items-baseline justify-between gap-vesper-3">
          <Eyebrow>All steps</Eyebrow>
          <Typography
            as="span"
            variant="copy-xs"
            className="text-vesper-text-tertiary"
          >
            Times update as you go
          </Typography>
        </div>
        {list}
      </Material>
      <div className="lg:hidden">
        <Accordion
          title={`All steps (${p.rows.filter((r) => r.status === "done").length} of ${p.rows.length} done)`}
        >
          {list}
        </Accordion>
      </div>
    </>
  );
}

function FinishModal({
  open,
  onOpenChange,
  bake,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  bake: Bake;
  onSave: (rating: Rating, notes: string) => void;
}) {
  const [rating, setRating] = useState<Rating>("good");
  const notesId = useId();
  const stepNotes = bake.steps.filter((s) => s.note.trim()).length;
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="How did it turn out?"
      description={`Saved to your journal with ${stepNotes} step note${stepNotes === 1 ? "" : "s"}.`}
    >
      {open && (
        <form
          className="flex flex-col gap-vesper-5"
          onSubmit={(e) => {
            e.preventDefault();
            const notes = new FormData(e.currentTarget).get("notes");
            onSave(rating, typeof notes === "string" ? notes : "");
          }}
        >
          <Toggle
            aria-label="Rating"
            size="lg"
            className="w-full! [&>*]:grow"
            value={rating}
            onValueChange={(v) => {
              const next = RATINGS.find((r) => r.value === v);
              if (next) setRating(next.value);
            }}
            options={RATINGS}
          />
          <div className="flex flex-col gap-vesper-2">
            <Typography as="label" htmlFor={notesId} variant="copy-sm">
              Notes for next time
            </Typography>
            <TextArea
              id={notesId}
              name="notes"
              placeholder="Crumb, crust, oven spring, what you’d change…"
            />
          </div>
          <div className="flex justify-end gap-vesper-3">
            <Button
              type="button"
              variant="tertiary"
              onClick={() => onOpenChange(false)}
            >
              Not yet
            </Button>
            <Button type="submit">Save to journal</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
