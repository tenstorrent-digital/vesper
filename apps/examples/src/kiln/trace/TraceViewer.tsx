import { type KeyboardEvent, useEffect, useId, useState } from "react";

import { Admonition } from "@tenstorrent/vesper/admonition";
import { Badge } from "@tenstorrent/vesper/badge";
import { Button } from "@tenstorrent/vesper/button";
import { ArrowRight } from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";
import { Table } from "@tenstorrent/vesper/table";
import {
  TabPanel,
  TabsList,
  TabsRoot,
  TabTrigger,
} from "@tenstorrent/vesper/tabs";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { Typography } from "@tenstorrent/vesper/typography";

import { CodeBlock } from "../components/CodeBlock";
import { KilnMark } from "../components/Logo";
import {
  CATEGORY_META,
  CHIPS,
  findOp,
  FIRST_LAYER,
  formatMs,
  formatPct,
  formatS,
  type Insight,
  INSIGHT_BY_ID,
  type InsightId,
  INSIGHTS,
  LAYER_MS,
  LAYERS_SHOWN,
  MODEL_LAYERS,
  type OpCategory,
  STEP_MS,
  summariseOps,
  TRACE,
  type TraceOp,
} from "./data";
import {
  barFill,
  BOUND_META,
  hasSuggestion,
  KernelList,
  MeterBar,
  SuggestionDot,
} from "./parts";

type Tab = "timeline" | "ops" | "insights";
type Intro = "playing" | "done";

const SEVERITY_BADGE: Record<
  Insight["severity"],
  { label: string; variant: "danger" | "warning" | "success" }
> = {
  high: { label: "High impact", variant: "danger" },
  medium: { label: "Medium impact", variant: "warning" },
  ok: { label: "No action", variant: "success" },
};

const OP_SUMMARY = summariseOps();
const DEFAULT_OP = findOp("attention", 0);
const FLAGGED = INSIGHTS.filter((insight) => insight.severity !== "ok");
const LANES = Array.from({ length: CHIPS }, (_, chip) =>
  TRACE.ops.filter((op) => op.chip === chip),
);

/** the sweep: 600ms per bar, plus up to 300ms of stagger = 900ms total */
const INTRO_MS = 900;

const pct = (ms: number) => `${(ms / TRACE.window) * 100}%`;
const savingPct = (ms: number) => formatPct((ms / STEP_MS) * 100);
const barId = (op: TraceOp) => `trace-bar-${op.id}`;
const insightTabId = (id: InsightId) => `insight-tab-${id}`;

/**
 * An interactive mock of Kiln's trace viewer, with a multi-chip timeline, an
 * op table, and ranked insights.
 */
export function TraceViewer() {
  const [tab, setTab] = useState<Tab>("timeline");
  const [selected, setSelected] = useState<TraceOp>(DEFAULT_OP);
  const [hovered, setHovered] = useState<TraceOp | null>(null);
  const [insightId, setInsightId] = useState<InsightId>("softmax");
  const [intro, setIntro] = useState<Intro>("playing");
  // element to focus once a tab switch has rendered, so focus isn't lost
  const [pendingFocus, setPendingFocus] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setIntro("done"), INTRO_MS + 100);
    return () => clearTimeout(timer);
  }, []);

  // focus is the DOM's state, not React's: move it once the panel has
  // rendered, then clear the request
  useEffect(() => {
    if (!pendingFocus) return;
    document.getElementById(pendingFocus)?.focus({ preventScroll: true });
    // oxlint-disable-next-line react/set-state-in-effect
    setPendingFocus(null);
  }, [pendingFocus, tab]);

  const openInsight = (id: InsightId) => {
    setInsightId(id);
    setTab("insights");
    setPendingFocus(insightTabId(id));
  };

  const showOp = (op: TraceOp) => {
    setSelected(op);
    setTab("timeline");
    setPendingFocus(barId(op));
  };

  return (
    <Material
      variant="floating"
      as="section"
      aria-labelledby="viewer-title"
      className="overflow-hidden text-left"
    >
      <h2 id="viewer-title" className="sr-only">
        Example trace in the Kiln viewer
      </h2>

      {/* title bar */}
      <div className="flex items-center justify-between gap-vesper-4 border-b border-vesper-border-tertiary bg-vesper-background-secondary px-vesper-4 py-vesper-3">
        <div className="flex min-w-0 items-center gap-vesper-3">
          <KilnMark className="size-vesper-5 shrink-0 text-vesper-icon-primary" />
          <Typography
            as="span"
            variant="label-sm-mono"
            className="whitespace-nowrap"
            translate="no"
          >
            kiln view
          </Typography>
          <Typography
            as="span"
            variant="label-sm-mono"
            className="truncate text-vesper-text-tertiary"
            translate="no"
          >
            runs/llama-8b/step-412.kiln
          </Typography>
        </div>
        <Typography
          as="span"
          variant="label-xs"
          aria-hidden="true"
          className="hidden shrink-0 whitespace-nowrap text-vesper-text-tertiary sm:block"
        >
          {hovered && tab === "timeline" ? (
            <span className="font-vesper-mono">
              {hovered.name} · chip&nbsp;{hovered.chip} ·{" "}
              {formatMs(hovered.duration)}
            </span>
          ) : (
            "Click any op"
          )}
        </Typography>
      </div>

      <TabsRoot
        variant="secondary"
        value={tab}
        onValueChange={(value) => setTab(value as Tab)}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-vesper-6 gap-y-vesper-2 px-vesper-4 pt-vesper-3">
          <TabsList aria-label="Trace views">
            <TabTrigger value="timeline">Timeline</TabTrigger>
            <TabTrigger value="ops">Ops</TabTrigger>
            <TabTrigger value="insights">
              Insights ({FLAGGED.length})
            </TabTrigger>
          </TabsList>
          <Typography
            variant="copy-xxs-mono"
            className="text-vesper-text-tertiary"
          >
            {CHIPS}&nbsp;chips · layers {FIRST_LAYER}–
            {FIRST_LAYER + LAYERS_SHOWN - 1} of {MODEL_LAYERS} · step{" "}
            {formatS(STEP_MS)}
          </Typography>
        </div>

        <TabPanel value="timeline">
          <Timeline
            selected={selected}
            intro={intro}
            onSelect={setSelected}
            onHover={setHovered}
          />
          <OpDetail op={selected} onOpenInsight={openInsight} />
        </TabPanel>

        <TabPanel value="ops">
          <OpsTable onSelect={(name) => showOp(findOp(name, 0))} />
        </TabPanel>

        <TabPanel value="insights">
          <Insights
            activeId={insightId}
            onActivate={setInsightId}
            onShowInTimeline={(insight) =>
              showOp(findOp(insight.focus.name, insight.focus.chip))
            }
          />
        </TabPanel>
      </TabsRoot>
    </Material>
  );
}

function Legend() {
  return (
    <ul
      className="flex flex-wrap gap-x-vesper-4 gap-y-vesper-1"
      aria-label="Op categories"
    >
      {(Object.keys(CATEGORY_META) as OpCategory[]).map((category) => (
        <li key={category} className="flex items-center gap-vesper-2">
          <span
            className="size-vesper-3 rounded-vesper-half"
            style={{ background: CATEGORY_META[category].color }}
          />
          <Typography
            as="span"
            variant="label-xs"
            className="text-vesper-text-secondary"
          >
            {CATEGORY_META[category].label}
          </Typography>
        </li>
      ))}
      <li className="flex items-center gap-vesper-2">
        <SuggestionDot />
        <Typography
          as="span"
          variant="label-xs"
          className="text-vesper-text-secondary"
        >
          Has a suggestion
        </Typography>
      </li>
    </ul>
  );
}

function Timeline({
  selected,
  intro,
  onSelect,
  onHover,
}: {
  selected: TraceOp;
  intro: Intro;
  onSelect: (op: TraceOp) => void;
  onHover: (op: TraceOp | null) => void;
}) {
  const hintId = useId();
  const ticks = Array.from(
    { length: Math.floor(TRACE.window / 10) + 1 },
    (_, i) => i * 10,
  );

  // roving focus: arrows move within a lane, up/down move between chips
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const lane = LANES[selected.chip];
    const index = lane.findIndex((op) => op.id === selected.id);
    let next: TraceOp | undefined;
    switch (event.key) {
      case "ArrowRight":
        next = lane[index + 1];
        break;
      case "ArrowLeft":
        next = lane[index - 1];
        break;
      case "ArrowDown":
        next = LANES[selected.chip + 1]?.[index];
        break;
      case "ArrowUp":
        next = LANES[selected.chip - 1]?.[index];
        break;
      case "Home":
        next = lane[0];
        break;
      case "End":
        next = lane[lane.length - 1];
        break;
      default:
        return;
    }
    event.preventDefault();
    if (!next) return;
    onSelect(next);
    document.getElementById(barId(next))?.focus();
  };

  return (
    <div className="px-vesper-4 pt-vesper-4">
      <Legend />
      <p id={hintId} className="sr-only">
        Use the arrow keys to move between ops, and up and down to switch chips.
      </p>
      <div className="mt-vesper-3 overflow-x-auto pb-vesper-2">
        <div className="min-w-[44rem]">
          {/* ruler */}
          <div className="flex" aria-hidden="true">
            <div className="w-vesper-16 shrink-0" />
            <div className="relative h-vesper-5 flex-1">
              {ticks.map((tick) => (
                <Typography
                  as="span"
                  variant="label-xs-mono"
                  key={tick}
                  className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-vesper-text-tertiary first:translate-x-0"
                  style={{ left: pct(tick) }}
                >
                  {tick === 0 ? "0" : `${tick}\u00A0ms`}
                </Typography>
              ))}
            </div>
          </div>

          {/* lanes: a group of op buttons, and the arrow keys move focus between
              them (a fieldset would announce a form) */}
          {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
          <div
            className="relative"
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
            role="group"
            aria-label="Timeline"
            aria-describedby={hintId}
            onKeyDown={move}
            onPointerLeave={() => onHover(null)}
          >
            <div
              className="pointer-events-none absolute inset-y-0 right-0 left-vesper-16"
              aria-hidden="true"
            >
              {ticks.map((tick) => (
                <span
                  key={tick}
                  className="absolute inset-y-0 w-px bg-vesper-border-tertiary"
                  style={{ left: pct(tick) }}
                />
              ))}
            </div>

            {LANES.map((lane, chip) => (
              <div key={chip} className="flex items-center py-vesper-1">
                <Typography
                  as="span"
                  variant="label-xs-mono"
                  className="w-vesper-16 shrink-0 text-vesper-text-secondary"
                >
                  chip {chip}
                </Typography>
                {/* one chip's ops, named as a group (a fieldset would announce a form) */}
                <div
                  className="relative isolate h-vesper-8 flex-1"
                  // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                  role="group"
                  aria-label={`Chip ${chip}`}
                >
                  {lane.map((op) => (
                    <TraceBar
                      key={op.id}
                      op={op}
                      intro={intro}
                      selected={op.id === selected.id}
                      related={op.name === selected.name}
                      onSelect={onSelect}
                      onHover={onHover}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function TraceBar({
  op,
  intro,
  selected,
  related,
  onSelect,
  onHover,
}: {
  op: TraceOp;
  intro: Intro;
  selected: boolean;
  related: boolean;
  onSelect: (op: TraceOp) => void;
  onHover: (op: TraceOp | null) => void;
}) {
  // left to right across the window, and chip by chip
  const delay = op.chip * 40 + (op.start / TRACE.window) * 180;

  return (
    <button
      type="button"
      id={barId(op)}
      tabIndex={selected ? 0 : -1}
      onClick={() => onSelect(op)}
      onPointerEnter={() => onHover(op)}
      aria-pressed={selected}
      aria-label={`${op.name} on chip ${op.chip}, layer ${op.layer}, ${formatMs(op.duration)}${
        op.waiting > 0.05 ? `, ${formatMs(op.waiting)} waiting` : ""
      }${hasSuggestion(op) ? ", has a suggestion" : ""}`}
      className={[
        "@container absolute inset-y-0 flex cursor-pointer items-center rounded-vesper-1 border-b-2 text-left",
        // an invisible hit area at least 24px wide for sub-millisecond ops
        "before:absolute before:inset-y-0 before:left-[min(0px,calc(50%-var(--vesper-spacing-3)))] before:right-[min(0px,calc(50%-var(--vesper-spacing-3)))] before:content-['']",
        // hover: an overlay that fades in (opacity only)
        "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:bg-vesper-tint-contrast-200 after:opacity-0 after:transition-opacity after:duration-150 after:content-[''] hover:after:opacity-100",
        // focus is drawn outside the bar and selection inside it, and both show at once
        "focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vesper-border-focus",
        selected ? "ring-2 ring-vesper-border-strong ring-inset" : "",
        intro === "playing" ? "trace-bar-sweep" : "",
      ].join(" ")}
      style={{
        left: `calc(${pct(op.start)} + 1px)`,
        width: `calc(${pct(op.duration)} - 2px)`,
        background: barFill(op, selected ? 75 : related ? 55 : 38),
        borderBottomColor: CATEGORY_META[op.category].color,
        ["--sweep-delay" as string]: `${delay}ms`,
      }}
    >
      <Typography
        as="span"
        variant="label-xs-mono"
        aria-hidden="true"
        className="block truncate px-vesper-2 @max-[3.25rem]:hidden"
      >
        {op.name}
      </Typography>
      {hasSuggestion(op) && (
        <SuggestionDot className="absolute top-vesper-1 right-vesper-1" />
      )}
    </button>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-vesper-1">
      <dt>
        <Typography
          as="span"
          variant="label-xs"
          className="text-vesper-text-tertiary"
        >
          {label}
        </Typography>
      </dt>
      <dd>
        <Typography as="span" variant="label-md-mono">
          {value}
        </Typography>
      </dd>
    </div>
  );
}

function OpDetail({
  op,
  onOpenInsight,
}: {
  op: TraceOp;
  onOpenInsight: (id: InsightId) => void;
}) {
  const insight = op.spec.insight ? INSIGHT_BY_ID[op.spec.insight] : null;
  const ofLayer = formatPct((op.duration / LAYER_MS) * 100);

  return (
    <div className="mt-vesper-2 flex flex-col gap-vesper-6 border-t border-vesper-border-tertiary bg-vesper-background-secondary px-vesper-4 py-vesper-5">
      {/* the one line read out when the selection changes */}
      <p className="sr-only" aria-live="polite">
        {`Selected ${op.name} on chip ${op.chip}, ${formatMs(op.duration)}, ${ofLayer} of the layer.`}
      </p>

      <div className="flex flex-wrap items-end justify-between gap-x-vesper-10 gap-y-vesper-4">
        <div className="flex items-center gap-vesper-3">
          <span
            className="size-vesper-3 rounded-vesper-half"
            style={{ background: CATEGORY_META[op.category].color }}
          />
          <Typography as="h3" variant="copy-xl-mono" translate="no">
            {op.name}
          </Typography>
          <Badge size="sm" variant="contrast" subtle>
            {CATEGORY_META[op.category].label}
          </Badge>
        </div>
        <dl className="flex flex-wrap gap-x-vesper-8 gap-y-vesper-3">
          <Stat label="Chip" value={String(op.chip)} />
          <Stat label="Layer" value={String(op.layer)} />
          <Stat label="Start" value={formatMs(op.start)} />
          <Stat label="Duration" value={formatMs(op.duration)} />
          <Stat label="Of layer" value={ofLayer} />
          <Stat
            label="Waiting"
            value={op.waiting > 0.05 ? formatMs(op.waiting) : "—"}
          />
        </dl>
      </div>

      <div className="grid gap-vesper-6 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-vesper-10">
        <div className="flex flex-col gap-vesper-3">
          <Typography
            as="h4"
            variant="label-xs"
            className="text-vesper-text-tertiary"
          >
            Kernels ({op.spec.kernels.length})
          </Typography>
          <KernelList op={op} />
        </div>

        <div className="flex flex-col items-start gap-vesper-3">
          <Typography
            as="h4"
            variant="label-xs"
            className="text-vesper-text-tertiary"
          >
            Kiln’s take
          </Typography>
          {insight ? (
            <>
              <Admonition
                size="sm"
                subtle
                className="w-full"
                variant={
                  insight.severity === "ok"
                    ? "success"
                    : insight.severity === "high"
                      ? "warning"
                      : "info"
                }
              >
                <strong className="font-medium">{insight.title}.</strong>{" "}
                {insight.summary}
              </Admonition>
              {insight.fix && (
                <TextButton
                  size="sm"
                  className="tap-area"
                  iconRight={<ArrowRight aria-hidden="true" />}
                  onClick={() => onOpenInsight(insight.id)}
                >
                  See the fix
                </TextButton>
              )}
            </>
          ) : (
            <Admonition size="sm" subtle variant="secondary" className="w-full">
              Nothing to change in{" "}
              <span className="font-vesper-mono" translate="no">
                {op.name}
              </span>
              . Its main kernel runs at{" "}
              {Math.max(...op.spec.kernels.map((k) => k.utilisation))}% of what
              the chip can do.
            </Admonition>
          )}
        </div>
      </div>
    </div>
  );
}

function OpsTable({ onSelect }: { onSelect: (name: string) => void }) {
  const max = OP_SUMMARY[0].total;

  return (
    <div className="overflow-x-auto p-vesper-4">
      <Table
        aria-label="Time by op"
        className="w-full min-w-[40rem] [&_tbody_:is(td,th)]:py-vesper-2"
      >
        <thead>
          <tr>
            <th scope="col">Op</th>
            <th scope="col">Calls</th>
            <th scope="col" className="text-right">
              Total
            </th>
            <th scope="col" className="w-[30%]">
              Share of time
            </th>
            <th scope="col">Bottleneck</th>
          </tr>
        </thead>
        <tbody>
          {OP_SUMMARY.map((row) => {
            const main = row.spec.kernels.toSorted(
              (a, b) => b.share - a.share,
            )[0];
            return (
              <tr key={row.name}>
                <th scope="row">
                  {/* op names are identifiers, so not an uppercase TextButton */}
                  <button
                    type="button"
                    onClick={() => onSelect(row.name)}
                    className="flex cursor-pointer items-center gap-vesper-2 rounded-vesper-1 text-vesper-text-link-default transition-colors duration-150 hover:text-vesper-text-link-hover focus-visible:outline-2 focus-visible:outline-vesper-border-focus"
                    aria-label={`Show ${row.name} in the timeline`}
                  >
                    <span
                      className="size-vesper-3 rounded-vesper-half"
                      style={{ background: CATEGORY_META[row.category].color }}
                    />
                    <Typography
                      as="span"
                      variant="label-sm-mono"
                      translate="no"
                    >
                      {row.name}
                    </Typography>
                  </button>
                </th>
                <td>
                  <Typography as="span" variant="label-sm-mono">
                    {row.calls}
                  </Typography>
                </td>
                <td className="text-right">
                  <Typography as="span" variant="label-sm-mono">
                    {formatMs(row.total)}
                  </Typography>
                </td>
                <td>
                  <div className="flex items-center gap-vesper-3">
                    <MeterBar
                      value={(row.total / max) * 100}
                      fill={CATEGORY_META[row.category].color}
                      className="flex-1"
                    />
                    <Typography
                      as="span"
                      variant="label-xs-mono"
                      className="w-vesper-12 text-right text-vesper-text-secondary"
                    >
                      {formatPct(row.share)}
                    </Typography>
                  </div>
                </td>
                <td>
                  <Badge
                    size="sm"
                    subtle
                    variant={BOUND_META[main.bound].badge}
                  >
                    {BOUND_META[main.bound].label}
                  </Badge>
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </div>
  );
}

function Insights({
  activeId,
  onActivate,
  onShowInTimeline,
}: {
  activeId: InsightId;
  onActivate: (id: InsightId) => void;
  onShowInTimeline: (insight: Insight) => void;
}) {
  const active = INSIGHT_BY_ID[activeId];
  const totalSaved = INSIGHTS.reduce((sum, i) => sum + i.savesMs, 0);
  const panelId = useId();

  // a vertical tablist: up and down move between insights
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = INSIGHTS.findIndex((i) => i.id === activeId);
    const last = INSIGHTS.length - 1;
    const next =
      event.key === "ArrowDown"
        ? Math.min(index + 1, last)
        : event.key === "ArrowUp"
          ? Math.max(index - 1, 0)
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    onActivate(INSIGHTS[next].id);
    document.getElementById(insightTabId(INSIGHTS[next].id))?.focus();
  };

  return (
    <div className="grid gap-vesper-4 p-vesper-4 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="flex flex-col gap-vesper-2">
        <Typography
          variant="copy-xxs-mono"
          className="mb-vesper-1 text-vesper-text-tertiary"
        >
          Ranked by time saved · up to {totalSaved}&nbsp;ms per step (
          {savingPct(totalSaved)})
        </Typography>
        <div
          role="tablist"
          tabIndex={-1}
          aria-orientation="vertical"
          aria-label="Insights"
          className="flex flex-col gap-vesper-2"
          onKeyDown={move}
        >
          {INSIGHTS.map((insight) => {
            const isActive = insight.id === activeId;
            return (
              <Material
                key={insight.id}
                as="button"
                type="button"
                role="tab"
                id={insightTabId(insight.id)}
                aria-selected={isActive}
                aria-controls={panelId}
                tabIndex={isActive ? 0 : -1}
                variant="interactive"
                state={isActive ? "selected" : undefined}
                onClick={() => onActivate(insight.id)}
                className="flex flex-col items-start gap-vesper-2 px-vesper-3 py-vesper-3 text-left"
              >
                <span className="flex w-full items-center justify-between gap-vesper-2">
                  <Badge
                    size="sm"
                    subtle
                    variant={SEVERITY_BADGE[insight.severity].variant}
                  >
                    {SEVERITY_BADGE[insight.severity].label}
                  </Badge>
                  {insight.savesMs > 0 && (
                    <Typography
                      as="span"
                      variant="label-xs-mono"
                      className="text-vesper-text-success"
                    >
                      −{insight.savesMs}&nbsp;ms
                    </Typography>
                  )}
                </span>
                <Typography as="span" variant="copy-sm-bold">
                  {insight.title}
                </Typography>
              </Material>
            );
          })}
        </div>
      </div>

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={insightTabId(activeId)}
        className="flex min-w-0 flex-col gap-vesper-4 rounded-vesper-2 bg-vesper-background-secondary p-vesper-4"
      >
        <div className="flex flex-col gap-vesper-2">
          <div className="flex flex-wrap gap-vesper-2">
            {active.ops.map((name) => (
              <Badge
                key={name}
                size="sm"
                variant="contrast"
                subtle
                translate="no"
              >
                {name}
              </Badge>
            ))}
            {active.savesMs > 0 && (
              <Badge size="sm" variant="success" subtle>
                saves ~{active.savesMs}&nbsp;ms/step (
                {savingPct(active.savesMs)})
              </Badge>
            )}
          </div>
          <Typography as="h3" variant="heading-sm">
            {active.title}
          </Typography>
          <Typography variant="copy-sm" className="text-vesper-text-secondary">
            {active.detail}
          </Typography>
        </div>
        {active.fix && (
          <CodeBlock lang={active.fix.lang} aria-label="Suggested change">
            {active.fix.code}
          </CodeBlock>
        )}
        <div>
          <Button
            size="sm"
            variant="tertiary"
            iconRight={<ArrowRight aria-hidden="true" />}
            onClick={() => onShowInTimeline(active)}
          >
            Show in timeline
          </Button>
        </div>
      </div>
    </div>
  );
}
