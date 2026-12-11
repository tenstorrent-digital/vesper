import { useEffect, useMemo, type CSSProperties, type ReactNode } from "react";

import { IconButton } from "@tenstorrent/vesper/icon-button";
import {
  CaretDown,
  CaretRight,
  Checkmark,
  Copy,
} from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { Select } from "@tenstorrent/vesper/select";
import { addToast } from "@tenstorrent/vesper/toast";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import { LiveDot } from "../components/bits";
import { ModelMark } from "../components/ModelMark";
import { TaskPicker, taskName, useTask } from "../components/TaskPicker";
import {
  HARDWARE,
  LICENSES,
  MODEL_BY_ID,
  MODELS,
  SUITES,
  UPDATED,
  type Model,
  type SuiteId,
  type TaskFilter,
} from "../data/models";
import {
  answer,
  ci,
  current,
  points,
  price,
  ranked,
  score,
  scoreCi,
  TASK_SUITES,
  type Row,
} from "../data/score";
import {
  compareHref,
  MAX_COMPARE,
  parseCompare,
  rememberCompare,
} from "../lib/compare";
import {
  atPrice,
  DASH,
  fmt1,
  fmtContext,
  fmtInt,
  fmtParams,
  fmtShortDate,
  fmtUsd,
  gap1,
  NBSP,
  priceRatio,
  r2,
} from "../lib/format";
import { Link, navigate, useLocation } from "../lib/router";

const SLOT = ["var(--slot-0)", "var(--slot-1)", "var(--slot-2)"];

const EXAMPLES: { label: string; ids: string[]; task: TaskFilter }[] = [
  {
    label: "The 70B class",
    ids: ["llama-3.3-70b", "qwen-2.5-72b", "llama-3.1-70b"],
    task: "all",
  },
  {
    label: "Frontier vs value",
    ids: ["deepseek-v3", "llama-3.3-70b"],
    task: "all",
  },
  {
    label: "Small and cheap",
    ids: ["qwen-2.5-7b", "llama-3.1-8b", "gemma-2-9b"],
    task: "all",
  },
  {
    label: "Best for code",
    ids: ["qwen-2.5-coder-32b", "deepseek-v3", "qwen-2.5-7b"],
    task: "code",
  },
  {
    label: "Best for math",
    ids: ["deepseek-r1-distill-32b", "deepseek-v3", "qwen-2.5-72b"],
    task: "math",
  },
];

const MODEL_OPTIONS = MODELS.toSorted((a, b) =>
  a.name.localeCompare(b.name),
).map((m) => ({ value: m.id, label: m.name }));

const setModels = (ids: string[]) => {
  const task = new URL(window.location.href).searchParams.get("task");
  navigate(compareHref(ids, task), { replace: true });
};

export function Compare() {
  const { params } = useLocation();
  const task = useTask();
  const param = params.get("models");
  const ids = useMemo(() => parseCompare(param), [param]);
  useEffect(() => rememberCompare(ids, task), [ids, task]);
  const models = ids.map((id) => MODEL_BY_ID[id]);

  return (
    <div className="flex flex-col gap-vesper-8">
      <header className="flex flex-col gap-vesper-2">
        <Typography as="h1" variant="heading-lg">
          Compare
        </Typography>
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          {models.length === 0
            ? `Up to ${MAX_COMPARE} models, suite by suite`
            : models.length === 1
              ? `1 model · add up to ${MAX_COMPARE - 1} more`
              : `${models.length} models · ${SUITES.length} suites · speed and price on each model’s serving hardware`}
        </Typography>
      </header>
      {models.length > 0 && <TaskPicker task={task} />}
      {models.length === 0 ? <Empty /> : <Grid models={models} task={task} />}
    </div>
  );
}

/* empty: show the result of each example, not a description */

function Empty() {
  return (
    <section
      aria-labelledby="examples-heading"
      className="flex flex-col gap-vesper-4"
    >
      <Typography as="h2" id="examples-heading" variant="heading-sm">
        Start from a common question
      </Typography>
      <ul className="m-0 flex list-none flex-col p-0">
        {EXAMPLES.map((ex) => {
          const models = ex.ids.map((id) => MODEL_BY_ID[id]);
          return (
            <li
              key={ex.label}
              className="border-t border-vesper-border-tertiary last:border-b"
            >
              <Link
                href={compareHref(ex.ids, ex.task)}
                className="row-hover focus-ring -mx-vesper-3 flex items-center gap-vesper-4 rounded-vesper-2 px-vesper-3 py-vesper-4 text-vesper-text-primary no-underline"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-vesper-2 lg:max-w-[45rem]">
                  <span className="flex flex-wrap items-center gap-x-vesper-4 gap-y-vesper-2">
                    <Typography
                      as="span"
                      variant="label-md-bold"
                      className="w-full shrink-0 md:w-[9rem]"
                    >
                      {ex.label}
                    </Typography>
                    {models.map((m, i) => (
                      <span
                        key={m.id}
                        className="flex items-center gap-vesper-2"
                      >
                        <span
                          className="h-vesper-3 w-[3px] rounded-full"
                          style={{ background: SLOT[i] }}
                          aria-hidden="true"
                        />
                        <ModelMark model={m} size={16} mono />
                        <Typography
                          as="span"
                          variant="label-sm"
                          className="whitespace-nowrap"
                        >
                          {m.name}
                        </Typography>
                      </span>
                    ))}
                  </span>
                  <Typography
                    as="span"
                    variant="copy-sm"
                    className="max-w-[90ch] text-vesper-text-secondary tabular-nums md:pl-[10rem]"
                  >
                    {verdictText(models, ex.task, false)}
                  </Typography>
                </span>
                <span className="hidden min-w-0 flex-1 lg:ml-vesper-8 lg:block">
                  <Strip metric={exampleMetric(models, ex.task)} />
                </span>
                <CaretRight
                  width={16}
                  height={16}
                  className="shrink-0 text-vesper-icon-tertiary"
                  aria-hidden="true"
                />
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="flex max-w-[20rem] flex-col gap-vesper-2 pt-vesper-4">
        <Typography as="label" htmlFor="compare-first" variant="label-sm">
          Or start with one model
        </Typography>
        <Select
          id="compare-first"
          options={MODEL_OPTIONS}
          placeholder="Choose a model"
          value={null}
          onValueChange={(v) => v && setModels([v])}
        />
      </div>
    </section>
  );
}

/** the score each example question is about, for its preview lane */
function exampleMetric(models: Model[], task: TaskFilter): Metric {
  return {
    id: "preview",
    label: "",
    values: models.map((m) => score(current(m).scores, task)),
    ci: models.map((m) => scoreCi(current(m).scores, task)),
    format: fmt1,
    better: "higher",
    strip: true,
  };
}

/* the side-by-side grid */

interface Metric {
  id: string;
  label: string;
  detail?: string;
  values: (number | null)[];
  format: (v: number) => string;
  ci?: (number | null)[];
  better: "higher" | "lower";
  strip?: boolean;
  /** exact values drawn as dots on their own axis */
  axis?: "log-price" | "linear";
}

function winner(m: Metric): number | null {
  const present = m.values
    .map((v, i) => ({ v, i }))
    .filter((x): x is { v: number; i: number } => x.v !== null);
  if (present.length < 2) return null;
  const sorted = present.toSorted((a, b) =>
    m.better === "higher" ? b.v - a.v : a.v - b.v,
  );
  const [first, second] = sorted as [
    { v: number; i: number },
    { v: number; i: number },
  ];
  if (first.v === second.v) return null;
  if (m.ci) {
    const noise = Math.sqrt(
      (m.ci[first.i] ?? 0) ** 2 + (m.ci[second.i] ?? 0) ** 2,
    );
    if (Math.abs(first.v - second.v) <= noise) return null;
  }
  return first.i;
}

function suiteMetric(models: Model[], id: SuiteId): Metric {
  const suite = SUITES.find((s) => s.id === id)!;
  const values = models.map((m) => {
    const v = current(m).scores[id];
    return v === null ? null : points(id, v);
  });
  return {
    id,
    label: suite.name,
    detail: suite.detail,
    values,
    ci: values.map((v) => (v === null ? null : ci(id, v))),
    format: fmt1,
    better: "higher",
    strip: true,
  };
}

const GRID =
  "grid gap-x-vesper-4 [--cols:var(--mobile-cols)] md:gap-x-vesper-6 md:[--cols:var(--desktop-cols)]";
// three slots at every count, so adding a model fills the place it will take
const gridStyle = {
  "--mobile-cols": `repeat(${MAX_COMPARE}, minmax(0, 1fr))`,
  "--desktop-cols": `11rem repeat(${MAX_COMPARE}, minmax(0, 1fr)) minmax(13rem, 1.1fr)`,
  gridTemplateColumns: "var(--cols)",
} as CSSProperties;

function Grid({ models, task }: { models: Model[]; task: TaskFilter }) {
  const n = models.length;
  const taskSuites = task === "all" ? [] : TASK_SUITES[task];
  const single = taskSuites.length === 1 ? taskSuites[0] : null;
  // the task's own benchmarks go first
  const quality = [...SUITES]
    .filter((s) => s.id !== single)
    .toSorted(
      (a, b) =>
        Number(taskSuites.includes(b.id)) - Number(taskSuites.includes(a.id)),
    )
    .map((s) => suiteMetric(models, s.id));
  const overall: Metric = single
    ? { ...suiteMetric(models, single), id: "overall" }
    : {
        id: "overall",
        label: task === "all" ? "Bench score" : `${taskName(task)} score`,
        detail:
          task === "all"
            ? "mean of the five tasks"
            : taskSuites
                .map((id) => SUITES.find((s) => s.id === id)!.name)
                .join(" and "),
        values: models.map((m) => score(current(m).scores, task)),
        ci: models.map((m) => scoreCi(current(m).scores, task)),
        format: fmt1,
        better: "higher",
        strip: true,
      };
  const cost: Metric[] = [
    {
      id: "price",
      label: "Price",
      detail: "blended, per 1M tokens",
      values: models.map((m) => price(m)),
      format: fmtUsd,
      better: "lower",
      axis: "log-price",
    },
    {
      id: "tps",
      label: "Decode speed",
      detail: "tokens per second per user",
      values: models.map((m) => current(m).tps),
      format: (v) => `${fmtInt(v)}${NBSP}tok/s`,
      better: "higher",
      axis: "linear",
    },
  ];
  const ttft: Metric = {
    id: "ttft",
    label: "First token",
    detail: "2,048-token prompt",
    values: models.map((m) => current(m).ttft),
    format: (v) => `${fmtInt(v)}${NBSP}ms`,
    better: "lower",
  };
  // clear wins stay inside the selected task; wins elsewhere get one quiet line
  const allSuites = SUITES.map((s) => suiteMetric(models, s.id));
  const inLens = (id: string) =>
    task === "all" || taskSuites.includes(id as SuiteId);
  const wins = models.map((_, i) =>
    allSuites
      .filter((m) => inLens(m.id) && winner(m) === i)
      .map((m) => m.label),
  );
  const outside =
    task === "all"
      ? []
      : models
          .map((m, i) => ({
            m,
            n: allSuites.filter((x) => !inLens(x.id) && winner(x) === i).length,
          }))
          .filter((x) => x.n > 0);
  const ids = models.map((m) => m.id);
  const lens = task === "all" ? "" : ` on ${taskName(task).toLowerCase()}`;

  return (
    <div className="flex flex-col gap-vesper-6">
      {n > 1 && (
        <div className="flex max-w-[76ch] items-start gap-vesper-2">
          <Typography
            variant="copy-lg"
            className="text-vesper-text-secondary tabular-nums"
          >
            {verdictText(models, task, true)}
          </Typography>
          <CopyVerdict models={models} task={task} />
        </div>
      )}

      <div>
        {/* sticky column heads: identity holds while scrolling */}
        <div
          className={`${GRID} sticky top-0 z-10 border-b border-vesper-border-secondary bg-vesper-background-primary pt-vesper-3 pb-vesper-3`}
          style={gridStyle}
        >
          <div className="hidden md:block" />
          {Array.from({ length: MAX_COMPARE }, (_, i) =>
            models[i] ? (
              <SlotHeader
                key={models[i].id}
                model={models[i]}
                slot={i}
                ids={ids}
              />
            ) : (
              <EmptySlot
                key={`empty-${i}`}
                slot={i}
                ids={ids}
                suggestion={suggestions(models)[i - n]}
              />
            ),
          )}
          <div className="hidden items-end md:flex">
            {n > 1 && (
              <Typography
                as="span"
                variant="label-xs"
                className="whitespace-nowrap text-vesper-text-tertiary"
              >
                Score and 95% interval
              </Typography>
            )}
          </div>
        </div>

        <div className={GRID} style={gridStyle}>
          <Section title={task === "all" ? "Overall" : taskName(task)} />
          <MetricRow metric={overall} hero />
          {cost.map((m) => (
            <MetricRow key={m.id} metric={m} />
          ))}
          {n > 1 && !single && (
            <TextRow
              label={`Clear wins${lens}`}
              detail="benchmarks won outside the noise"
              values={wins.map((w) =>
                w.length ? `${w.length} · ${w.join(", ")}` : "None",
              )}
            />
          )}

          <Section
            title="Benchmarks"
            note={
              outside.length
                ? `Outside ${taskName(task).toLowerCase()}: ${outside.map((x) => `${x.m.name} wins ${x.n}`).join(", ")}`
                : undefined
            }
          />
          {quality.map((m) => (
            <MetricRow key={m.id} metric={m} />
          ))}

          <Section title="Serving" />
          <MetricRow metric={ttft} />
          <TextRow
            label="Hardware"
            values={models.map((m) => HARDWARE[m.hardware].name)}
          />
          <TextRow
            label="Build"
            values={models.map(
              (m) =>
                `${current(m).version}${m.live ? ` · ${m.live.version} measuring` : ""}`,
            )}
            mono
          />

          <Section title="Model" />
          <TextRow
            label="Size"
            values={models.map((m) => fmtParams(m.params, m.activeParams))}
          />
          <TextRow
            label="Context"
            values={models.map((m) => fmtContext(m.context))}
          />
          <TextRow
            label="License"
            values={models.map((m) => LICENSES[m.license].name)}
          />
        </div>
      </div>
      <Typography variant="copy-xs" className="text-vesper-text-tertiary">
        A check marks the best value in a row. For scores it appears only when
        the lead is bigger than the combined 95% confidence interval.
      </Typography>
    </div>
  );
}

/** copy the verdict as plain text, with the builds and date a deploy doc needs */
function CopyVerdict({ models, task }: { models: Model[]; task: TaskFilter }) {
  const text = () => {
    const plain = plainVerdict(models, task);
    const builds = models
      .map((m) => `${m.name} ${current(m).version}`)
      .join(", ");
    return `${plain} Builds: ${builds}. Bench, ${fmtShortDate(UPDATED)}.`;
  };
  return (
    <Tooltip content="Copy as a sentence" delayDuration={300}>
      <IconButton
        variant="ghost"
        size="sm"
        icon={<Copy />}
        aria-label="Copy the verdict as a sentence"
        className="mt-vesper-1 shrink-0 text-vesper-text-tertiary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text());
            addToast({
              content: "Verdict copied",
              variant: "success",
              timeout: 4000,
            });
          } catch {
            addToast({
              content: "Couldn’t copy. Select the text and copy it instead.",
              variant: "warning",
              timeout: 6000,
            });
          }
        }}
      />
    </Tooltip>
  );
}

/** the verdict as plain text */
function plainVerdict(models: Model[], task: TaskFilter): string {
  const node = verdictText(models, task, false);
  const flatten = (n: unknown): string => {
    if (n == null || typeof n === "boolean") return "";
    if (typeof n === "string" || typeof n === "number") return String(n);
    if (Array.isArray(n)) return n.map(flatten).join("");
    if (typeof n === "object" && "props" in n)
      return flatten((n as { props: { children?: unknown } }).props.children);
    return "";
  };
  return flatten(node).replace(/\s+/g, " ").trim();
}

/** the obvious next models to add: the leader and the cheapest within 5 points, or a sibling */
function suggestions(models: Model[]): { row: Row; why: string }[] {
  const list = ranked("all");
  const taken = new Set(models.map((m) => m.id));
  const a = answer(list);
  const first = models[0];
  const picks = [
    { row: list[0], why: "leader" },
    ...(a?.value ? [{ row: a.value, why: "cheapest within 5" }] : []),
    ...(first
      ? list
          .filter((r) => r.model.family === first.family)
          .map((row) => ({ row, why: "same family" }))
      : []),
    ...list.map((row) => ({ row, why: "next by score" })),
  ];
  const seen = new Set<string>();
  return picks.filter(
    ({ row }) =>
      !taken.has(row.model.id) &&
      !seen.has(row.model.id) &&
      seen.add(row.model.id),
  );
}

const ratioText = (o: { p: number }, base: { p: number }) =>
  r2(o.p) === r2(base.p)
    ? "at the same price"
    : atPrice(priceRatio(o.p, base.p));

/** the answer: what each model gives up and what it saves against the best for this task */
function verdictText(
  models: Model[],
  task: TaskFilter,
  rich: boolean,
): ReactNode {
  const scored = models
    .map((m, i) => ({
      m,
      i,
      s: score(current(m).scores, task),
      c: scoreCi(current(m).scores, task) ?? 0,
      p: price(m),
    }))
    .filter((x): x is typeof x & { s: number } => x.s !== null);
  const missing = models.filter((m) => score(current(m).scores, task) === null);
  const what =
    task === "all" ? "overall" : `on ${taskName(task).toLowerCase()}`;
  const name = (x: { m: Model; i: number }) =>
    rich ? (
      <strong className="font-medium whitespace-nowrap text-vesper-text-primary">
        <span
          className="mr-vesper-1 inline-block h-[0.8em] w-[3px] rounded-full align-baseline"
          style={{ background: SLOT[x.i] }}
          aria-hidden="true"
        />
        {x.m.name}
      </strong>
    ) : (
      x.m.name
    );
  if (!scored.length) return `None of these models has a ${what} score.`;
  const sorted = scored.toSorted((a, b) => b.s - a.s);
  const best = sorted[0];
  const runner = sorted[1];
  const noise = (o: { c: number }) => Math.sqrt(best.c ** 2 + o.c ** 2);
  const tie = runner && best.s - runner.s <= noise(runner);
  // a lead inside the interval is a tie, and in a tie the cheaper model is the answer
  const head = tie ? (
    (() => {
      const cheaper = r2(runner.p) < r2(best.p) ? runner : best;
      const dearer = cheaper === best ? runner : best;
      return (
        <>
          {name(best)} and {name(runner)} tie {what} (
          {fmt1(gap1(best.s, runner.s))} apart, inside the interval);{" "}
          {name(cheaper)} is the cheaper,{" "}
          {atPrice(priceRatio(cheaper.p, dearer.p))}.
        </>
      );
    })()
  ) : (
    <>
      {name(best)} scores highest {what}.
    </>
  );
  const others = sorted.slice(tie ? 2 : 1);
  return (
    <>
      {head}
      {others.map((o) => {
        const tied = best.s - o.s <= noise(o);
        return (
          <span key={o.m.id}>
            {" "}
            {name(o)}{" "}
            {tied
              ? `is also within noise (${fmt1(gap1(best.s, o.s))} lower)`
              : `scores ${fmt1(gap1(best.s, o.s))} lower`}{" "}
            {ratioText(o, best)}.
          </span>
        );
      })}
      {missing.length > 0 &&
        ` ${missing.map((m) => m.name).join(" and ")} ${missing.length === 1 ? "isn’t" : "aren’t"} measured on this task.`}
    </>
  );
}

function EmptySlot({
  slot,
  ids,
  suggestion,
}: {
  slot: number;
  ids: string[];
  suggestion?: { row: Row; why: string };
}) {
  return (
    <div className="flex min-w-0 flex-col gap-vesper-2">
      <span
        className="h-[3px] w-full rounded-full border border-dashed border-vesper-border-secondary"
        aria-hidden="true"
      />
      <Select
        size="sm"
        aria-label={`Add model ${slot + 1}`}
        placeholder="Add"
        options={MODEL_OPTIONS.filter((o) => !ids.includes(o.value))}
        value={null}
        onValueChange={(v) => v && setModels([...ids, v])}
      />
      {suggestion && (
        <button
          type="button"
          onClick={() => setModels([...ids, suggestion.row.model.id])}
          className="th-button min-h-vesper-6 text-left text-vesper-text-link-default hover:text-vesper-text-link-hover"
        >
          <Typography as="span" variant="copy-xs" className="whitespace-normal">
            + {suggestion.row.model.name}
            <span className="text-vesper-text-tertiary">
              {" "}
              · {suggestion.why}
            </span>
          </Typography>
        </button>
      )}
    </div>
  );
}

function SlotHeader({
  model,
  slot,
  ids,
}: {
  model: Model;
  slot: number;
  ids: string[];
}) {
  const replace = (next: string) => {
    const copy = [...ids];
    const existing = copy.indexOf(next);
    if (existing >= 0) copy[existing] = ids[slot]!; // swap rather than duplicate
    copy[slot] = next;
    setModels(copy);
  };
  const remove = () => setModels(ids.filter((id) => id !== model.id));
  const items = [
    ...MODEL_OPTIONS.map((o) => ({
      text: o.label,
      style:
        o.value === model.id ? ("selected" as const) : ("default" as const),
      onSelect: () => replace(o.value),
    })),
    { text: "Remove from comparison", onSelect: remove },
  ];
  return (
    <div className="flex min-w-0 flex-col gap-vesper-2">
      <span
        className="h-[3px] w-full rounded-full"
        style={{ background: SLOT[slot] }}
        aria-hidden="true"
      />
      {/* desktop: the name links to the model page, the chevron changes it */}
      <div className="hidden min-w-0 items-center gap-vesper-1 md:flex">
        <Link
          href={`/models/${model.id}`}
          className="focus-ring flex min-w-0 flex-1 items-center gap-vesper-2 rounded-vesper-1 py-vesper-1 text-vesper-text-primary no-underline hover:underline"
        >
          <ModelMark model={model} size={20} mono />
          <Typography
            as="span"
            variant="label-lg-bold"
            className="truncate"
            title={model.name}
          >
            {model.name}
          </Typography>
        </Link>
        <Menu
          as={IconButton}
          variant="ghost"
          size="sm"
          icon={<CaretDown />}
          aria-label={`Change or remove ${model.name}`}
          align="end"
          width={220}
          items={items}
        />
      </div>
      {model.live && (
        <Typography
          as="span"
          variant="label-xs"
          className="hidden items-center gap-vesper-2 text-vesper-text-tertiary tabular-nums md:inline-flex"
        >
          <LiveDot /> {model.live.version} measuring
        </Typography>
      )}
      {/* phones: the whole head is the menu, on one line */}
      <Menu
        aria-label={`Change or remove ${model.name}`}
        className="focus-ring flex min-h-vesper-10 min-w-0 items-start rounded-vesper-1 text-left text-vesper-text-primary md:hidden"
        width={220}
        items={items}
      >
        <span className="flex min-w-0 items-start gap-vesper-2">
          <ModelMark model={model} size={16} mono />
          <Typography
            as="span"
            variant="copy-sm-bold"
            className="min-w-0 leading-vesper-snug"
          >
            {model.name}
          </Typography>
        </span>
      </Menu>
    </div>
  );
}

function Section({ title, note }: { title: string; note?: string }) {
  return (
    <div className="col-span-full flex flex-wrap items-baseline gap-x-vesper-4 gap-y-vesper-1 pt-vesper-8 pb-vesper-2">
      <Typography
        as="h2"
        variant="label-sm-bold"
        className="text-vesper-text-secondary"
      >
        {title}
      </Typography>
      {note && (
        <Typography
          as="span"
          variant="label-xs"
          className="text-vesper-text-tertiary"
        >
          {note}
        </Typography>
      )}
    </div>
  );
}

function RowLabel({ label, detail }: { label: string; detail?: string }) {
  return (
    <div className="col-span-full flex min-w-0 flex-col justify-center gap-vesper-1 border-t border-vesper-border-tertiary pt-vesper-3 md:col-span-1 md:py-vesper-3">
      <Typography as="span" variant="label-md">
        {label}
      </Typography>
      {detail && (
        <Typography
          as="span"
          variant="copy-xs"
          className="hidden text-vesper-text-tertiary md:block"
        >
          {detail}
        </Typography>
      )}
    </div>
  );
}

const emptyCell = "py-vesper-2 md:py-vesper-3";
const cell =
  "flex min-w-0 items-center py-vesper-2 max-md:border-l-2 max-md:border-[color:var(--slot,transparent)] max-md:pl-vesper-2 md:border-t md:border-vesper-border-tertiary md:py-vesper-3";

function MetricRow({
  metric,
  hero = false,
}: {
  metric: Metric;
  hero?: boolean;
}) {
  const win = winner(metric);
  return (
    <>
      <RowLabel label={metric.label} detail={metric.detail} />
      {Array.from({ length: MAX_COMPARE }, (_, i) => metric.values[i]).map(
        (v, i) => (
          <div
            key={i}
            className={`${v === undefined ? emptyCell : cell} gap-vesper-1`}
            style={slotRule(i, v !== undefined)}
          >
            {v === undefined ? null : v === null ? (
              <Typography
                as="span"
                variant="label-md"
                className="text-vesper-text-tertiary"
                title="Not measured: context under 32k"
              >
                {DASH}
              </Typography>
            ) : (
              <>
                <span
                  className={`flex flex-wrap items-baseline gap-x-vesper-1 tabular-nums ${win === null || win === i ? "text-vesper-text-primary" : "text-vesper-text-secondary"}`}
                >
                  <Typography
                    as="span"
                    variant={
                      hero
                        ? "heading-md"
                        : win === i
                          ? "label-md-bold"
                          : "label-md"
                    }
                    className="whitespace-nowrap"
                  >
                    {metric.format(v)}
                  </Typography>
                  {metric.ci?.[i] != null && (
                    <Typography
                      as="span"
                      variant={hero ? "label-sm" : "label-md"}
                      className="whitespace-nowrap text-vesper-text-tertiary"
                    >
                      ±{fmt1(metric.ci[i])}
                    </Typography>
                  )}
                </span>
                {win === i && (
                  <Checkmark
                    width={14}
                    height={14}
                    className="shrink-0 text-vesper-icon-primary"
                    aria-label="Best"
                  />
                )}
              </>
            )}
          </div>
        ),
      )}
      <div className={`${cell} hidden md:flex`}>
        {metric.strip ? (
          <Strip metric={metric} />
        ) : metric.axis ? (
          <Dots metric={metric} />
        ) : null}
      </div>
    </>
  );
}

/** each model's value and 95% interval on its own lane of one shared track, in its slot color */
function Strip({ metric }: { metric: Metric }) {
  const present = metric.values
    .map((v, i) => ({ v, c: metric.ci?.[i] ?? 0, i }))
    .filter((x): x is { v: number; c: number; i: number } => x.v !== null);
  if (!present.length) return null;
  const lo = Math.floor(Math.min(...present.map((x) => x.v - x.c)) - 2);
  const hi = Math.ceil(Math.max(...present.map((x) => x.v + x.c)) + 2);
  const at = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  const lanes = metric.values.length;
  return (
    <div className="flex w-full items-center gap-vesper-2" aria-hidden="true">
      <Typography
        as="span"
        variant="label-xs"
        className="w-vesper-6 text-right text-vesper-text-tertiary tabular-nums"
      >
        {lo}
      </Typography>
      <div className="relative flex-1" style={{ height: lanes * 10 + 4 }}>
        {present.map(({ v, c, i }) => {
          const top = 2 + i * 10 + 5;
          return (
            <span key={i}>
              <span
                className="absolute inset-x-0 h-px bg-vesper-border-tertiary"
                style={{ top }}
              />
              <span
                className="absolute h-[4px] -translate-y-1/2 rounded-full"
                style={{
                  left: at(v - c),
                  width: `calc(${at(v + c)} - ${at(v - c)})`,
                  top,
                  background: SLOT[i],
                  opacity: 0.45,
                }}
              />
              <span
                className="absolute size-[8px] -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{ left: at(v), top, background: SLOT[i] }}
              />
            </span>
          );
        })}
      </div>
      <Typography
        as="span"
        variant="label-xs"
        className="w-vesper-6 text-vesper-text-tertiary tabular-nums"
      >
        {hi}
      </Typography>
    </div>
  );
}

/** exact values (price, speed) as slot-colored dots on one axis, no whiskers */
function Dots({ metric }: { metric: Metric }) {
  const present = metric.values
    .map((v, i) => ({ v, i }))
    .filter((x): x is { v: number; i: number } => x.v !== null);
  if (!present.length) return null;
  const log = metric.axis === "log-price";
  const vs = present.map((x) => x.v);
  const [lo, hi] = log
    ? [Math.min(...vs) / 1.5, Math.max(...vs) * 1.5]
    : [0, Math.ceil((Math.max(...vs) * 1.15) / 10) * 10];
  const f = (v: number) => (log ? Math.log(v) : v);
  const at = (v: number) => `${((f(v) - f(lo)) / (f(hi) - f(lo))) * 100}%`;
  return (
    <div className="flex w-full items-center gap-vesper-2" aria-hidden="true">
      <Typography
        as="span"
        variant="label-xs"
        className="w-vesper-8 text-right text-vesper-text-tertiary tabular-nums"
      >
        {log ? fmtUsd(lo) : lo}
      </Typography>
      <div className="relative h-vesper-4 flex-1">
        <span className="absolute inset-x-0 top-1/2 h-px bg-vesper-border-tertiary" />
        {present.map(({ v, i }) => (
          <span
            key={i}
            className="absolute top-1/2 size-[8px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-vesper-background-primary"
            style={{ left: at(v), background: SLOT[i] }}
          />
        ))}
      </div>
      <Typography
        as="span"
        variant="label-xs"
        className="w-vesper-8 text-vesper-text-tertiary tabular-nums"
      >
        {log ? fmtUsd(hi) : hi}
      </Typography>
    </div>
  );
}

function TextRow({
  label,
  detail,
  values,
  mono = false,
}: {
  label: string;
  detail?: string;
  values: string[];
  mono?: boolean;
}) {
  return (
    <>
      <RowLabel label={label} detail={detail} />
      {Array.from({ length: MAX_COMPARE }, (_, i) => values[i]).map((v, i) => (
        <div
          key={i}
          className={v === undefined ? emptyCell : cell}
          style={slotRule(i, v !== undefined)}
        >
          {v !== undefined && (
            <Typography
              as="span"
              variant={mono ? "copy-xs-mono" : "copy-sm"}
              className="min-w-0 text-vesper-text-secondary"
              translate={mono ? "no" : undefined}
            >
              {v}
            </Typography>
          )}
        </div>
      ))}
      <div className={`${cell} hidden md:flex`} />
    </>
  );
}

/** phones: each value is marked in its slot color. Columns stay recognizable after the heads scroll away */
const slotRule = (i: number, filled: boolean): CSSProperties | undefined =>
  filled ? ({ "--slot": SLOT[i] } as CSSProperties) : undefined;
