import { useMemo, type ReactNode } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Checkbox } from "@tenstorrent/vesper/checkbox";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import {
  ArrowRight,
  CaretDown,
  CaretUp,
  Close,
  Copy,
} from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";
import { Table } from "@tenstorrent/vesper/table";
import { addToast } from "@tenstorrent/vesper/toast";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import { ArrowLink, LiveDot } from "../components/bits";
import { FrontierChart } from "../components/FrontierChart";
import { Pin, PinSolid } from "../components/icons";
import {
  clearFilters,
  FilterBar,
  useModelFilters,
} from "../components/ModelFilters";
import { ModelMark } from "../components/ModelMark";
import { taskName, useTask } from "../components/TaskPicker";
import {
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
  answer as computeAnswer,
  ci,
  current,
  fairRanks,
  points,
  price,
  rankLabel,
  rows as allRows,
  score,
  TASK_SUITES,
  type Row,
} from "../data/score";
import {
  MAX_COMPARE,
  clearPicked,
  compareHref,
  togglePicked,
  usePicked,
} from "../lib/compare";
import {
  atPrice,
  DASH,
  fmt1,
  fmtContext,
  fmtInt,
  fmtParams,
  fmtRatio,
  fmtShortDate,
  fmtUsd,
  gap1,
  NBSP,
  priceRatio,
  r1,
} from "../lib/format";
import {
  Link,
  navigate,
  onLinkClick,
  setParams,
  useLocation,
  withBase,
  withLens,
} from "../lib/router";
import { liveState, togglePin, useNow, usePins } from "../lib/state";

type SortKey =
  | "score"
  | SuiteId
  | "params"
  | "context"
  | "price"
  | "tps"
  | "name";

const SLOT = ["var(--slot-0)", "var(--slot-1)", "var(--slot-2)"];

/** a task scored by one benchmark shows that benchmark's name instead of a duplicate column */
const singleSuite = (task: TaskFilter): SuiteId | null =>
  task !== "all" && TASK_SUITES[task].length === 1
    ? TASK_SUITES[task][0]
    : null;

export function Leaderboard() {
  const { params } = useLocation();
  const task = useTask();
  const pins = usePins();
  const picked = usePicked();

  const { query, matches, active: filtersOn, constraints } = useModelFilters();
  const sort = (params.get("sort") as SortKey | null) ?? "score";
  const dir =
    params.get("dir") ?? (sort === "price" || sort === "name" ? "asc" : "desc");

  const all = useMemo(() => allRows(task), [task]);

  const filtered = all.filter((row) => matches(row.model));

  const visible = useMemo(() => {
    const value = (r: Row): number | string | null => {
      switch (sort) {
        case "score":
          return r.score;
        case "params":
          return r.model.params;
        case "context":
          return r.model.context;
        case "price":
          return r.price;
        case "tps":
          return r.tps;
        case "name":
          return r.model.name;
        default:
          return r.version.scores[sort];
      }
    };
    return filtered.toSorted((a, b) => {
      const va = value(a);
      const vb = value(b);
      if (va === null && vb === null) return 0;
      if (va === null) return 1; // missing values sink, whatever the direction
      if (vb === null) return -1;
      const cmp =
        typeof va === "string"
          ? va.localeCompare(vb as string)
          : va - (vb as number);
      return dir === "asc" ? cmp : -cmp;
    });
  }, [filtered, sort, dir]);

  const setSort = (key: SortKey) => {
    const natural = key === "price" || key === "name" ? "asc" : "desc";
    const next = key === sort ? (dir === "asc" ? "desc" : "asc") : natural;
    setParams({
      sort: key === "score" ? null : key,
      dir: next === natural ? null : next,
    });
  };

  const live = MODELS.find((m) => m.live);

  return (
    <div
      className={`flex flex-col gap-vesper-8 ${picked.length ? "md:pb-vesper-20" : ""}`}
    >
      <header className="flex flex-col gap-vesper-2">
        <Typography as="h1" variant="heading-lg">
          Leaderboard
        </Typography>
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          {MODELS.length} models · {SUITES.length} suites · measured on n300,
          LoudBox and Galaxy · updated {fmtShortDate(UPDATED)}
          {live && (
            <>
              {" · "}
              <Link
                href={`/models/${live.id}`}
                className="focus-ring rounded-vesper-half text-vesper-text-secondary underline decoration-vesper-border-secondary underline-offset-2 hover:text-vesper-text-primary"
              >
                {live.name} {live.live!.version} measuring
              </Link>
            </>
          )}
        </Typography>
      </header>

      <FilterBar task={task} />

      {filtered.length === 0 ? (
        <NoResults query={query} onClear={clearFilters} />
      ) : (
        <>
          <Answer task={task} rows={filtered} constraints={constraints} />

          <section
            aria-labelledby="models-heading"
            className="flex flex-col gap-vesper-3 pt-vesper-2"
          >
            <div className="flex items-baseline justify-between gap-vesper-4">
              <Typography as="h2" id="models-heading" variant="heading-sm">
                Models
              </Typography>
              <span className="flex items-baseline gap-vesper-3">
                {filtersOn && (
                  <Typography
                    as="span"
                    variant="label-sm"
                    className="text-vesper-text-tertiary tabular-nums"
                  >
                    {filtered.length} of {MODELS.length} models
                  </Typography>
                )}
                {filtersOn && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="th-button text-vesper-text-link-default hover:text-vesper-text-link-hover"
                  >
                    <Typography
                      as="span"
                      variant="label-sm"
                      className="whitespace-nowrap"
                    >
                      Clear filters
                    </Typography>
                  </button>
                )}
              </span>
            </div>
            <ModelTable
              rows={visible}
              task={task}
              sort={sort}
              dir={dir}
              onSort={setSort}
              pins={pins}
              picked={picked}
            />
            <ModelList rows={visible} pins={pins} task={task} />
            <Typography
              variant="copy-xs"
              className="max-w-[90ch] text-vesper-text-tertiary"
            >
              Scores are percent correct, and MT-Bench’s judge score is shown ×
              10. Overall is the mean of the five tasks; Gemma 2 and Phi-4 have
              context windows under 32k, so Needle 32k isn’t measured and their
              overall averages four. Prices are blended per 1M tokens, from each
              system’s hourly rate and measured throughput.
            </Typography>
          </section>
        </>
      )}

      {picked.length > 0 && <CompareBar picked={picked} task={task} />}
    </div>
  );
}

/* the answer */

function Answer({
  task,
  rows,
  constraints,
}: {
  task: TaskFilter;
  rows: Row[];
  constraints: string[];
}) {
  const list = rows
    .filter((r) => r.rank !== null)
    .toSorted((a, b) => (a.rank as number) - (b.rank as number));
  const result = computeAnswer(list);
  const taskLabel = task === "all" ? "all tasks" : taskName(task).toLowerCase();
  const scope = [taskLabel, ...constraints].join(" · ");
  if (!result) {
    return (
      <Material variant="outlined" className="p-vesper-6">
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          None of these models has a {taskLabel} score: their context windows
          are under 32k.
        </Typography>
      </Material>
    );
  }
  const { leader, second, tied, value, nextCheaper } = result;
  // everyone who shares first place under the app's rank rule
  const fair = fairRanks(list);
  const coFirst = list.filter(
    (r) => r !== leader && fair.get(r.model.id)?.rank === 1,
  );
  const behind = list.find((r) => r !== leader && !coFirst.includes(r)) ?? null;
  const named = [leader.model.id, ...(value ? [value.model.id] : [])];
  const cheap = value ?? leader;
  const projection = liveProjection(list, leader, cheap);
  const quotable =
    `${leader.model.name} ${leader.version.version} ${tied ? "ties for first on" : "leads"} ${scope} at ${fmt1(leader.score)} ±${fmt1(leader.ci)}` +
    (tied
      ? ` with ${coFirst.map((r) => `${r.model.name} (${fmt1(r.score)})`).join(", ")}`
      : "") +
    (value
      ? `; ${value.model.name} ${value.version.version} is the cheapest within 5 points at ${fmtUsd(value.price)} per 1M (${fmtRatio(priceRatio(value.price, leader.price))} of the leader).`
      : `; it is also the cheapest within 5 points at ${fmtUsd(leader.price)} per 1M.`) +
    ` Bench, ${fmtShortDate(UPDATED)}, measured on Tenstorrent n300, LoudBox and Galaxy.`;

  return (
    <Material
      variant="outlined"
      className="grid grid-cols-1 lg:min-h-[18rem] lg:grid-cols-[1.1fr_1fr_1.5fr] lg:items-start"
      aria-label={`Answer for ${scope}`}
    >
      <div className="flex flex-col gap-vesper-3 p-vesper-6">
        <div className="flex items-start justify-between gap-vesper-2">
          <Typography variant="label-sm" className="text-vesper-text-tertiary">
            {tied ? "Tied for first" : "Leads"} · {scope}
          </Typography>
          <CopyAnswer text={quotable} />
        </div>
        <ModelLink model={leader.model} />
        <p className="m-0 flex items-baseline gap-vesper-2 tabular-nums">
          <Typography as="span" variant="display-sm">
            {fmt1(leader.score)}
          </Typography>
          <Typography
            as="span"
            variant="heading-sm"
            className="text-vesper-text-tertiary"
          >
            ±{fmt1(leader.ci)}
          </Typography>
        </p>
        <Typography
          variant="copy-sm"
          className="-mt-vesper-2 text-vesper-text-secondary tabular-nums"
        >
          {fmtUsd(leader.price)}
          {NBSP}per 1M · {fmtInt(leader.tps)}
          {NBSP}tok/s
        </Typography>
        {second && <LeadPlot rows={[leader, ...coFirst]} behind={behind} />}
        <Typography
          variant="copy-sm"
          className="text-vesper-text-secondary tabular-nums"
        >
          {!second
            ? "The only model with a score here"
            : tied
              ? `Tied within the combined 95% interval: ${coFirst.map((r) => r.model.name).join(", ")}`
              : `${fmt1(gap1(leader.score as number, second.score as number))} ahead of ${second.model.name}, outside the combined interval`}
        </Typography>
      </div>

      <div className="flex flex-col gap-vesper-3 border-t border-vesper-border-tertiary p-vesper-6 lg:border-t-0 lg:border-l">
        <Typography variant="label-sm" className="text-vesper-text-tertiary">
          Cheapest within 5 points{value ? "" : ": the leader"}
        </Typography>
        {value && <ModelLink model={cheap.model} />}
        <p className="m-0 flex items-baseline gap-vesper-2 tabular-nums">
          <Typography as="span" variant="heading-lg">
            {fmtUsd(cheap.price)}
          </Typography>
          <Typography
            as="span"
            variant="label-md"
            className="text-vesper-text-tertiary"
          >
            per 1M tokens
          </Typography>
        </p>
        <WindowStrip
          leader={leader}
          pick={cheap}
          outside={value ? null : nextCheaper}
        />
        {value ? (
          <Typography
            variant="copy-sm"
            className="text-vesper-text-secondary tabular-nums"
          >
            {fmt1(value.score)} ±{fmt1(value.ci)},{" "}
            {fmt1(gap1(leader.score as number, value.score as number))} behind,{" "}
            {atPrice(priceRatio(value.price, leader.price))}
          </Typography>
        ) : (
          <Typography
            variant="copy-sm"
            className="text-vesper-text-secondary tabular-nums"
          >
            {nextCheaper ? (
              <>
                Nothing cheaper scores within 5 points. Next cheaper:{" "}
                <ModelInline model={nextCheaper.model} />,{" "}
                {fmt1(
                  gap1(leader.score as number, nextCheaper.score as number),
                )}{" "}
                behind at {fmtUsd(nextCheaper.price)}
              </>
            ) : (
              "It’s also the cheapest model here."
            )}
          </Typography>
        )}
        {projection && (
          <Typography
            variant="copy-xs"
            className="flex items-baseline gap-vesper-2 text-vesper-text-tertiary tabular-nums"
          >
            <LiveDot className="translate-y-[1px]" />
            <span>
              {projection.model.name} {projection.version} projects{" "}
              {fmtUsd(projection.price)} at about {fmt1(projection.score)}, and
              would take this spot if its remaining suites hold.
            </span>
          </Typography>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-vesper-2 border-t border-vesper-border-tertiary p-vesper-6 pb-vesper-4 lg:border-t-0 lg:border-l">
        <div className="flex items-center justify-between gap-vesper-4">
          <Typography
            variant="label-sm"
            className="whitespace-nowrap text-vesper-text-tertiary"
          >
            Score vs price ·{" "}
            <svg
              width="12"
              height="12"
              aria-hidden="true"
              className="inline-block align-[-2px]"
            >
              <circle
                cx="6"
                cy="6"
                r="2.5"
                style={{ fill: "var(--vesper-color-icon-accent)" }}
              />
              <circle
                cx="6"
                cy="6"
                r="5"
                style={{
                  fill: "none",
                  stroke: "var(--vesper-color-icon-accent)",
                  strokeWidth: 1.25,
                }}
              />
            </svg>{" "}
            cheapest within 5 ·{" "}
            <svg
              width="10"
              height="10"
              aria-hidden="true"
              className="inline-block align-[-1px]"
            >
              <circle
                cx="5"
                cy="5"
                r="3.5"
                style={{
                  fill: "color-mix(in srgb, var(--vesper-color-icon-accent) 28%, var(--vesper-color-background-primary))",
                  stroke: "var(--vesper-color-icon-accent)",
                  strokeWidth: 1.25,
                }}
              />
            </svg>{" "}
            within noise
          </Typography>
          <ArrowLink href={withLens("/frontier")}>Trade-off</ArrowLink>
        </div>
        <FrontierChart
          task={task}
          kind="mini"
          height={160}
          ids={list.map((r) => r.model.id)}
          highlight={named}
          label={`Score versus price for ${scope}. The line joins models nothing beats on both.`}
        />
      </div>
    </Material>
  );
}

/** the 5-point window itself: leader − 5 to the leader, with the pick inside it */
function WindowStrip({
  leader,
  pick,
  outside,
}: {
  leader: Row;
  pick: Row;
  outside: Row | null;
}) {
  const top = r1(leader.score as number);
  const floor = r1(top - 5);
  const lo = floor - 1.5;
  const hi = top + 0.8;
  const at = (v: number) =>
    `${((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * 100}%`;
  const pv = r1(pick.score as number);
  return (
    <div
      className="relative mt-vesper-4 mb-vesper-4 h-vesper-5 w-full max-w-[20rem]"
      // a drawing made of spans, so it takes the image role (an `<img>`
      // can't hold them)
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="img"
      aria-label={`Window ${fmt1(floor)} to ${fmt1(top)}; pick at ${fmt1(pv)}`}
    >
      <span
        className="absolute inset-y-0 bg-vesper-tint-neutral-200"
        style={{ left: at(floor), width: `calc(${at(top)} - ${at(floor)})` }}
      />
      <span className="absolute inset-x-0 top-1/2 h-px bg-vesper-border-tertiary" />
      <span
        className="absolute top-1/2 h-vesper-3 w-[2px] -translate-x-1/2 -translate-y-1/2 bg-vesper-icon-tertiary"
        style={{ left: at(top) }}
      />
      <span
        className="absolute top-1/2 size-vesper-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-vesper-icon-primary"
        style={{ left: at(pv) }}
      />
      <Typography
        as="span"
        variant="label-xs"
        className="absolute bottom-full mb-vesper-1 -translate-x-1/2 whitespace-nowrap text-vesper-text-secondary tabular-nums"
        aria-hidden="true"
        style={{ left: at(pv) }}
      >
        {pick === leader ? "leader, cheapest" : `pick ${fmt1(pv)}`}
      </Typography>
      {outside && (
        <Typography
          as="span"
          variant="label-xs"
          className="absolute top-1/2 left-0 -translate-y-1/2 text-vesper-text-tertiary"
          aria-hidden="true"
        >
          ‹
        </Typography>
      )}
      {[
        { v: floor, text: fmt1(floor), cls: "" },
        { v: top, text: `leader ${fmt1(top)}`, cls: "-translate-x-full" },
      ].map((b) => (
        <Typography
          key={b.text}
          as="span"
          variant="label-xs"
          className={`absolute top-full mt-vesper-1 whitespace-nowrap text-vesper-text-tertiary tabular-nums ${b.cls}`}
          aria-hidden="true"
          style={{ left: at(b.v) }}
        >
          {b.text}
        </Typography>
      ))}
    </div>
  );
}

/**
 * Everyone tied for first, each with its own 95% interval, and the first model
 * clearly behind in muted ink: the tie rule drawn as it's tested.
 */
function LeadPlot({ rows, behind }: { rows: Row[]; behind: Row | null }) {
  const all = [...rows, ...(behind ? [behind] : [])];
  const lo =
    Math.min(...all.map((r) => r1(r.score as number) - r1(r.ci ?? 0))) - 0.5;
  const hi =
    Math.max(...all.map((r) => r1(r.score as number) + r1(r.ci ?? 0))) + 0.5;
  const at = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  const lane = 17;
  return (
    <div
      className="flex max-w-[24rem] flex-col gap-vesper-1"
      // a drawing made of spans, so it takes the image role (an `<img>`
      // can't hold them)
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="img"
      aria-label={all
        .map((r) => `${r.model.name} ${fmt1(r.score)} ±${fmt1(r.ci)}`)
        .join("; ")}
    >
      <div
        className="relative ml-[7.5rem]"
        style={{ height: all.length * lane }}
      >
        {all.map((r, i) => {
          const v = r1(r.score as number);
          const c = r1(r.ci ?? 0);
          const muted = r === behind;
          const top = i * lane + lane / 2;
          return (
            <span key={r.model.id}>
              <span
                className={`absolute h-[2px] -translate-y-1/2 ${muted ? "bg-vesper-border-secondary" : "bg-vesper-icon-secondary"}`}
                style={{
                  top,
                  left: at(v - c),
                  width: `calc(${at(v + c)} - ${at(v - c)})`,
                }}
              />
              <span
                className={`absolute size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full ${muted ? "bg-vesper-icon-tertiary" : "bg-vesper-icon-primary"}`}
                style={{ top, left: at(v) }}
                title={`${r.model.name} ${fmt1(v)} ±${fmt1(c)}`}
              />
              <Typography
                as="span"
                variant="label-xs"
                className={`absolute right-full mr-vesper-2 -translate-y-1/2 whitespace-nowrap ${muted ? "text-vesper-text-tertiary" : "text-vesper-text-secondary"}`}
                style={{ top }}
                aria-hidden="true"
              >
                {r.model.name.replace(" Distill 32B", " Distill")}
              </Typography>
            </span>
          );
        })}
      </div>
      <div className="ml-[7.5rem] flex justify-between">
        <Typography
          as="span"
          variant="label-xs"
          className="text-vesper-text-tertiary tabular-nums"
        >
          {fmt1(lo + 0.5)}
        </Typography>
        <Typography
          as="span"
          variant="label-xs"
          className="text-vesper-text-tertiary tabular-nums"
        >
          {fmt1(hi - 0.5)}
        </Typography>
      </div>
    </div>
  );
}

/** what Qwen's build in progress would do to the answer, if the rest of its suites hold */
function liveProjection(list: Row[], leader: Row, pick: Row) {
  for (const row of list) {
    const live = row.model.live;
    if (!live) continue;
    const projected = { ...row.version.scores, ...live.done };
    const value = score(projected, "all");
    if (value === null) continue;
    const p = price(row.model, live.tps);
    if (p < pick.price && (leader.score as number) - value <= 5) {
      return {
        model: row.model,
        version: live.version,
        price: p,
        score: value,
      };
    }
  }
  return null;
}

/** copy the answer as a sentence for a deploy doc */
function CopyAnswer({ text }: { text: string }) {
  return (
    <Tooltip content="Copy as a sentence" delayDuration={300}>
      <IconButton
        variant="ghost"
        size="xs"
        icon={<Copy />}
        aria-label="Copy the answer as a sentence"
        className="-mt-vesper-1 text-vesper-text-tertiary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            addToast({
              content: "Answer copied",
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

function ModelLink({
  model,
  quiet = false,
}: {
  model: Model;
  quiet?: boolean;
}) {
  return (
    <Link
      href={`/models/${model.id}`}
      className={`focus-ring inline-flex min-h-vesper-6 min-w-0 items-center gap-vesper-2 self-start rounded-vesper-1 no-underline hover:underline ${quiet ? "text-vesper-text-secondary" : "text-vesper-text-primary"}`}
    >
      <ModelMark model={model} size={20} />
      <Typography
        as="span"
        variant={quiet ? "label-lg" : "label-lg-bold"}
        className="truncate"
      >
        {model.name}
      </Typography>
    </Link>
  );
}

function ModelInline({ model }: { model: Model }) {
  return (
    <Link
      href={`/models/${model.id}`}
      className="focus-ring rounded-vesper-half text-vesper-text-primary underline decoration-vesper-border-secondary underline-offset-2"
    >
      {model.name}
    </Link>
  );
}

const CLOSED = /\b(gpt|o1|o3|claude|gemini|grok|command)\b/i;

function NoResults({ query, onClear }: { query: string; onClear: () => void }) {
  const closed = CLOSED.test(query);
  const overall = allRows("all")
    .filter((r) => r.rank !== null)
    .toSorted((a, b) => (a.rank as number) - (b.rank as number));
  const pick = computeAnswer(overall);
  const top = [
    ...(pick
      ? [
          {
            m: pick.leader.model,
            s: pick.leader.score as number,
            why: "leader",
          },
        ]
      : []),
    ...(pick?.value
      ? [
          {
            m: pick.value.model,
            s: pick.value.score as number,
            why: "cheapest within 5",
          },
        ]
      : []),
  ];
  return (
    <section className="flex flex-col items-start gap-vesper-4 border-t border-vesper-border-tertiary py-vesper-12">
      <div className="flex flex-col gap-vesper-2">
        <Typography as="h2" variant="heading-sm">
          {query
            ? `No models match “${query}” with these filters`
            : "No models match these filters"}
        </Typography>
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          {closed
            ? "Bench measures open-weight models only, since those are the ones the team can deploy. For all tasks, start with:"
            : "Try another name, or widen the size and license filters. For all tasks, start with:"}
        </Typography>
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-vesper-3 p-0">
        {top.map(({ m, s: v, why }) => (
          <li key={m.id}>
            <Link
              href={`/models/${m.id}`}
              className="row-hover focus-ring flex items-center gap-vesper-2 rounded-vesper-2 border border-vesper-border-tertiary px-vesper-3 py-vesper-2 text-vesper-text-primary no-underline"
            >
              <ModelMark model={m} size={16} />
              <Typography as="span" variant="label-md">
                {m.name}
              </Typography>
              <Typography
                as="span"
                variant="label-sm"
                className="text-vesper-text-tertiary tabular-nums"
              >
                {fmt1(v)} · {why}
              </Typography>
            </Link>
          </li>
        ))}
      </ul>
      <Button variant="tertiary" size="sm" onClick={onClear}>
        Clear filters
      </Button>
    </section>
  );
}

/* desktop table */

function SortHeader({
  label,
  sortKey,
  sort,
  dir,
  onSort,
  align = "right",
  quiet = false,
  title,
  className = "",
}: {
  label: ReactNode;
  sortKey: SortKey;
  sort: SortKey;
  dir: string;
  onSort: (k: SortKey) => void;
  align?: "left" | "right";
  quiet?: boolean;
  title?: string;
  className?: string;
}) {
  const active = sort === sortKey;
  return (
    <th
      scope="col"
      aria-sort={
        active ? (dir === "asc" ? "ascending" : "descending") : undefined
      }
      className={`${align === "right" ? "text-right" : "text-left"} ${className}`}
      title={title}
    >
      <button
        type="button"
        className={`th-button relative ${active ? "text-vesper-text-primary" : quiet ? "text-vesper-text-tertiary" : ""}`}
        onClick={() => onSort(sortKey)}
      >
        <Typography
          as="span"
          variant="label-sm-bold"
          className="whitespace-nowrap"
        >
          {label}
        </Typography>
        {/* the sort caret overhangs, so labels sit flush with their column's numbers */}
        {active && (
          <span
            className={`absolute top-1/2 inline-flex -translate-y-1/2 ${align === "right" ? "right-full mr-vesper-1" : "left-full ml-vesper-1"}`}
            aria-hidden="true"
          >
            {dir === "asc" ? <CaretUp width={12} /> : <CaretDown width={12} />}
          </span>
        )}
      </button>
    </th>
  );
}

const TABLE_CLASSES = [
  "w-full table-fixed !rounded-none !bg-transparent !p-0",
  "[&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:z-10 [&_thead_th]:!bg-vesper-background-primary [&_thead_th]:pt-vesper-3",
  "[&_th]:px-[6px] [&_td]:px-[6px] [&_tbody_td]:py-vesper-2 [&_tbody_th]:py-vesper-2",
  "[&_tbody_tr>*]:!bg-transparent [&_tbody_tr>*]:!rounded-none [&_tbody_tr>*]:border-b [&_tbody_tr>*]:border-vesper-border-tertiary",
  "[&_td_.vesper-typography]:whitespace-nowrap [&_td]:align-middle [&_tbody_th]:align-middle",
].join(" ");

function ModelTable({
  rows,
  task,
  sort,
  dir,
  onSort,
  pins,
  picked,
}: {
  rows: Row[];
  task: TaskFilter;
  sort: SortKey;
  dir: string;
  onSort: (k: SortKey) => void;
  pins: string[];
  picked: string[];
}) {
  const single = singleSuite(task);
  const inTask = (id: SuiteId) =>
    task === "all" || TASK_SUITES[task].includes(id);
  // a column's best is bolded only when it clears the next best outside the 95% interval, as in Compare
  const best = Object.fromEntries(
    SUITES.map((s) => {
      const values = MODELS.map((m) => current(m).scores[s.id])
        .filter((v): v is number => v !== null)
        .map((v) => points(s.id, v))
        .toSorted((a, b) => b - a);
      const [a, b] = values as [number, number];
      const clear = a - b > Math.sqrt(ci(s.id, a) ** 2 + ci(s.id, b) ** 2);
      return [s.id, clear ? a : null];
    }),
  ) as Record<SuiteId, number | null>;
  // a shared domain for the score whiskers, so ties show down the column
  const scored = rows.filter((r) => r.score !== null);
  const top = scored.toSorted(
    (a, b) => (b.score as number) - (a.score as number),
  )[0];
  const domain: [number, number] = top
    ? [(top.score as number) - 12, (top.score as number) + (top.ci ?? 0) + 1]
    : [0, 100];
  const leaderBand: [number, number] | null = top
    ? [
        (top.score as number) - (top.ci ?? 0),
        (top.score as number) + (top.ci ?? 0),
      ]
    : null;
  // one rank rule across the app: models inside each other's interval share a rank
  const fair = fairRanks(allRows(task));
  const scoreLabel = task === "all" ? "Overall" : `${taskName(task)} score`;
  const selecting = picked.length > 0;

  return (
    <div className="hidden md:block">
      <Table
        aria-label={`Models ranked by ${scoreLabel} score`}
        className={TABLE_CLASSES}
      >
        <thead>
          <tr>
            <th scope="col" className="w-[2.25rem]">
              <span className="sr-only">Compare</span>
            </th>
            <th
              scope="col"
              className="w-[2.75rem] text-right"
              title="Rank for the selected task"
            >
              <Typography
                as="span"
                variant="label-sm-bold"
                className="pr-vesper-4 whitespace-nowrap"
              >
                #
              </Typography>
            </th>
            <SortHeader
              label="Model"
              sortKey="name"
              sort={sort}
              dir={dir}
              onSort={onSort}
              align="left"
            />
            <SortHeader
              label={scoreLabel}
              sortKey="score"
              sort={sort}
              dir={dir}
              onSort={onSort}
              align="left"
              className="w-[8.5rem]"
            />
            {SUITES.map((s) => (
              <SortHeader
                key={s.id}
                label={s.name}
                sortKey={s.id}
                sort={sort}
                dir={dir}
                onSort={onSort}
                quiet={!inTask(s.id) || s.id === single}
                title={s.detail}
                className="hidden w-[5rem] xl:table-cell"
              />
            ))}
            <SortHeader
              label="Size"
              sortKey="params"
              sort={sort}
              dir={dir}
              onSort={onSort}
              className="w-[4.5rem]"
            />
            <SortHeader
              label="Context"
              sortKey="context"
              sort={sort}
              dir={dir}
              onSort={onSort}
              className="hidden w-[4.5rem] lg:table-cell"
            />
            <th
              scope="col"
              className="hidden w-[5.5rem] text-left lg:table-cell"
            >
              <Typography
                as="span"
                variant="label-sm-bold"
                className="whitespace-nowrap"
              >
                License
              </Typography>
            </th>
            <SortHeader
              label={`$${NBSP}/${NBSP}1M`}
              sortKey="price"
              sort={sort}
              dir={dir}
              onSort={onSort}
              title="Blended price per 1M tokens"
              className="w-[4.75rem]"
            />
            <SortHeader
              label="tok/s"
              sortKey="tps"
              sort={sort}
              dir={dir}
              onSort={onSort}
              title="Decode tokens per second per user"
              className="w-[4.25rem]"
            />
            <th scope="col" className="w-[2.75rem]">
              <span className="sr-only">Pin</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <TableRow
              key={row.model.id}
              row={row}
              single={single}
              inTask={inTask}
              best={best}
              domain={domain}
              leaderBand={leaderBand}
              rank={rankLabel(fair.get(row.model.id))}
              pinned={pins.includes(row.model.id)}
              picked={picked.includes(row.model.id)}
              pickFull={picked.length >= MAX_COMPARE}
              selecting={selecting}
            />
          ))}
        </tbody>
      </Table>
    </div>
  );
}

function TableRow({
  row,
  single,
  inTask,
  best,
  domain,
  leaderBand,
  rank,
  pinned,
  picked,
  pickFull,
  selecting,
}: {
  row: Row;
  single: SuiteId | null;
  inTask: (id: SuiteId) => boolean;
  best: Record<SuiteId, number | null>;
  domain: [number, number];
  leaderBand: [number, number] | null;
  rank: string;
  pinned: boolean;
  picked: boolean;
  pickFull: boolean;
  selecting: boolean;
}) {
  const { model, version } = row;
  const href = `/models/${model.id}`;
  const reveal =
    "opacity-0 transition-opacity duration-vesper-fast group-hover:opacity-100 group-focus-within:opacity-100";
  return (
    <tr
      className={`group row-hover cursor-pointer ${picked ? "bg-vesper-background-accent-subtle" : ""}`}
      onClick={(e) => {
        if (
          e.target instanceof Element &&
          e.target.closest("a,button,label,input")
        )
          return;
        navigate(href);
      }}
    >
      <td>
        <span className={`inline-flex ${picked || selecting ? "" : reveal}`}>
          <Checkbox
            size="sm"
            text={<span className="sr-only">Compare {model.name}</span>}
            aria-label={`Compare ${model.name}`}
            checked={picked}
            disabled={!picked && pickFull}
            onChange={() => togglePicked(model.id)}
          />
        </span>
      </td>
      <td className="text-right">
        <Typography
          as="span"
          variant="label-sm"
          className="whitespace-nowrap text-vesper-text-tertiary tabular-nums"
          title={
            rank.startsWith("=")
              ? "Tied: inside each other’s 95% interval"
              : undefined
          }
        >
          {rank}
        </Typography>
      </td>
      <th scope="row" className="overflow-hidden text-left font-normal">
        <span className="flex min-w-0 items-center gap-vesper-2">
          <ModelMark model={model} size={16} />
          <Link
            href={href}
            className="focus-ring min-w-0 truncate rounded-vesper-half text-vesper-text-primary no-underline hover:underline"
            title={model.name}
          >
            <Typography
              as="span"
              variant="label-md"
              className="whitespace-nowrap"
            >
              {model.name}
            </Typography>
          </Link>
          <Typography
            as="span"
            variant="label-xs-mono"
            className="shrink-0 text-vesper-text-tertiary"
            translate="no"
          >
            {version.version}
          </Typography>
        </span>
        {model.live && <LiveLine model={model} />}
      </th>
      <td>
        <ScoreCell
          row={row}
          domain={domain}
          band={leaderBand}
          clearFirst={rank === "1"}
        />
      </td>
      {SUITES.map((s) => {
        const v = version.scores[s.id];
        const isBest =
          v !== null && best[s.id] !== null && points(s.id, v) === best[s.id];
        return (
          <td key={s.id} className="hidden text-right xl:table-cell">
            <Typography
              as="span"
              variant={isBest ? "label-sm-bold" : "label-sm"}
              className={`tabular-nums ${v !== null && inTask(s.id) && s.id !== single ? "text-vesper-text-primary" : "text-vesper-text-tertiary"}`}
              title={
                isBest
                  ? `Best ${s.name} score, outside the 95% interval of the next`
                  : undefined
              }
            >
              {v === null ? DASH : fmt1(points(s.id, v))}
            </Typography>
          </td>
        );
      })}
      <td className="text-right">
        <Typography
          as="span"
          variant="label-sm"
          className="tabular-nums text-vesper-text-secondary"
        >
          {fmtParams(model.params)}
        </Typography>
      </td>
      <td className="hidden text-right lg:table-cell">
        <Typography
          as="span"
          variant="label-sm"
          className="tabular-nums text-vesper-text-secondary"
        >
          {fmtContext(model.context)}
        </Typography>
      </td>
      <td className="hidden lg:table-cell">
        <Typography
          as="span"
          variant="label-sm"
          className="text-vesper-text-secondary"
          title={LICENSES[model.license].full}
        >
          {LICENSES[model.license].name}
        </Typography>
      </td>
      <td className="text-right">
        <Typography as="span" variant="label-sm" className="tabular-nums">
          {fmtUsd(row.price)}
        </Typography>
      </td>
      <td className="text-right">
        <Typography as="span" variant="label-sm" className="tabular-nums">
          {fmtInt(row.tps)}
        </Typography>
      </td>
      <td className="text-right">
        <span className={`inline-flex ${pinned ? "" : reveal}`}>
          <PinButton id={model.id} name={model.name} pinned={pinned} />
        </span>
      </td>
    </tr>
  );
}

/** the heartbeat: the new build being measured, ticking live */
function LiveLine({ model }: { model: Model }) {
  const now = useNow(1000);
  const state = liveState(model, now)!;
  const live = model.live!;
  const suite = SUITES.find((s) => s.id === state.suite)!;
  const done = Object.keys(live.done).length;
  return (
    <Link
      href={href(model)}
      className="focus-ring mt-vesper-2 flex flex-col gap-vesper-1 rounded-vesper-half no-underline"
      aria-label={`${live.version} measuring: ${suite.name} ${state.completed} of ${state.total}`}
    >
      <span className="flex items-center gap-vesper-2 pl-vesper-6">
        <LiveDot />
        <Typography
          as="span"
          variant="label-xs"
          className="whitespace-nowrap text-vesper-text-secondary tabular-nums"
        >
          <span
            translate="no"
            className="font-[family-name:var(--vesper-font-mono)]"
          >
            {live.version}
          </span>{" "}
          · {suite.name} {fmtInt(state.completed)}/{fmtInt(state.total)}
        </Typography>
      </span>
      <span
        className="ml-vesper-6 h-[2px] w-[10rem] overflow-hidden rounded-full bg-vesper-tint-neutral-300"
        aria-hidden="true"
      >
        <span
          className="block h-full bg-vesper-background-accent-base"
          style={{
            width: `${((done + state.completed / state.total) / SUITES.length) * 100}%`,
          }}
        />
      </span>
    </Link>
  );
}

const href = (model: Model) => `/models/${model.id}`;

export function PinButton({
  id,
  name,
  pinned,
  size = "sm",
}: {
  id: string;
  name: string;
  pinned: boolean;
  size?: "sm" | "md";
}) {
  return (
    <Tooltip content={pinned ? "Unpin" : "Pin to top"} delayDuration={300}>
      <IconButton
        variant="ghost"
        size={size}
        aria-label={pinned ? `Unpin ${name}` : `Pin ${name}`}
        aria-pressed={pinned}
        icon={pinned ? <PinSolid /> : <Pin />}
        className={
          pinned ? "text-vesper-text-primary" : "text-vesper-text-tertiary"
        }
        onClick={() => togglePin(id)}
      />
    </Tooltip>
  );
}

/** the score with its interval, zoomed to the top of the field, over the leader's band */
function ScoreCell({
  row,
  domain,
  band,
  clearFirst,
}: {
  row: Row;
  domain: [number, number];
  band: [number, number] | null;
  clearFirst: boolean;
}) {
  if (row.score === null) {
    return (
      <Typography
        as="span"
        variant="label-sm"
        className="text-vesper-text-tertiary"
        title="Context window under 32k"
      >
        Not measured
      </Typography>
    );
  }
  const v = row.score;
  const c = row.ci ?? 0;
  const clamp = (x: number) => Math.max(domain[0], Math.min(domain[1], x));
  const at = (x: number) =>
    `${((clamp(x) - domain[0]) / (domain[1] - domain[0])) * 100}%`;
  const below = v < domain[0];
  return (
    <span className="flex items-center gap-vesper-3">
      <Typography
        as="span"
        variant={clearFirst ? "label-md-bold" : "label-md"}
        className="w-vesper-10 text-right tabular-nums"
      >
        {fmt1(v)}
      </Typography>
      <span
        className="relative h-vesper-4 w-vesper-20"
        aria-hidden="true"
        title={`95% interval ${fmt1(v - c)} to ${fmt1(v + c)}`}
      >
        {band && (
          <span
            className="absolute inset-y-0 bg-vesper-tint-neutral-200"
            style={{
              left: at(band[0]),
              width: `calc(${at(band[1])} - ${at(band[0])})`,
            }}
          />
        )}
        <span className="absolute inset-x-0 top-1/2 h-px bg-vesper-border-tertiary" />
        {!below && (
          <>
            <span
              className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-vesper-icon-secondary"
              style={{
                left: at(v - c),
                width: `calc(${at(v + c)} - ${at(v - c)})`,
              }}
            />
            <span
              className="absolute top-1/2 size-[6px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-vesper-icon-primary"
              style={{ left: at(v) }}
            />
          </>
        )}
        {below && (
          <Typography
            as="span"
            variant="label-xs"
            className="absolute top-1/2 left-0 -translate-y-1/2 text-vesper-text-tertiary"
            title={`${fmt1(v)}, below the strip’s ${fmt1(domain[0])} start`}
          >
            ‹
          </Typography>
        )}
      </span>
    </span>
  );
}

/* compare bar: appears where picking happens */

function CompareBar({ picked, task }: { picked: string[]; task: TaskFilter }) {
  const ready = picked.length >= 2;
  const target = compareHref(picked, task);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-vesper-6 z-20 hidden justify-center md:flex">
      <Material
        variant="floating"
        className="pointer-events-auto flex items-center gap-vesper-4 py-vesper-2 pr-vesper-2 pl-vesper-4"
      >
        <ul
          className="m-0 flex list-none items-center gap-vesper-3 p-0"
          aria-label="Picked for comparison"
        >
          {picked.map((id, i) => {
            const model = MODEL_BY_ID[id];
            return (
              <li key={id} className="flex items-center gap-vesper-2">
                <span
                  className="h-vesper-4 w-[3px] rounded-full"
                  style={{ background: SLOT[i] }}
                  aria-hidden="true"
                />
                <ModelMark model={model} size={16} />
                <Typography
                  as="span"
                  variant="label-sm"
                  className="whitespace-nowrap"
                >
                  {model.name}
                </Typography>
                <IconButton
                  variant="ghost"
                  size="xs"
                  icon={<Close />}
                  aria-label={`Remove ${model.name}`}
                  onClick={() => togglePicked(id)}
                />
              </li>
            );
          })}
          {!ready && (
            <li>
              <Typography
                as="span"
                variant="label-sm"
                className="whitespace-nowrap text-vesper-text-tertiary"
              >
                Check one or two more
              </Typography>
            </li>
          )}
        </ul>
        <span className="flex items-center gap-vesper-1">
          <Button variant="ghost" size="sm" onClick={clearPicked}>
            Clear
          </Button>
          <Button
            as="a"
            href={ready ? withBase(target) : undefined}
            aria-disabled={!ready}
            disabled={!ready}
            size="sm"
            iconRight={<ArrowRight />}
            className="min-w-[7.5rem]"
            onClick={(e: React.MouseEvent<HTMLAnchorElement>) => {
              if (!ready) return e.preventDefault();
              onLinkClick(e, target);
              clearPicked();
            }}
          >
            {`Compare ${picked.length}`}
          </Button>
        </span>
      </Material>
    </div>
  );
}

/* phone list */

function ModelList({
  rows,
  pins,
  task,
}: {
  rows: Row[];
  pins: string[];
  task: TaskFilter;
}) {
  const fair = fairRanks(allRows(task));
  return (
    <ul
      className="m-0 flex list-none flex-col p-0 md:hidden"
      aria-label="Models"
    >
      {rows.map((row) => (
        <li
          key={row.model.id}
          className="border-b border-vesper-border-tertiary last:border-0"
        >
          <div className="flex items-center gap-vesper-2">
            <Link
              href={`/models/${row.model.id}`}
              className="row-hover focus-ring flex min-w-0 flex-1 items-center gap-vesper-3 rounded-vesper-2 py-vesper-3 pr-vesper-1 text-vesper-text-primary no-underline"
            >
              <Typography
                as="span"
                variant="label-sm"
                className="w-vesper-6 text-right text-vesper-text-tertiary tabular-nums"
              >
                {rankLabel(fair.get(row.model.id))}
              </Typography>
              <ModelMark model={row.model} size={20} />
              <span className="flex min-w-0 flex-1 flex-col gap-vesper-1">
                <Typography as="span" variant="label-md" className="truncate">
                  {row.model.name}
                </Typography>
                <Typography
                  as="span"
                  variant="label-xs"
                  className="flex items-center gap-vesper-2 truncate text-vesper-text-tertiary tabular-nums"
                >
                  {row.model.live && <LiveDot />}
                  {row.model.live
                    ? `${row.model.live.version} measuring`
                    : `${fmtUsd(row.price)} / 1M · ${fmtInt(row.tps)} tok/s · ${LICENSES[row.model.license].name}`}
                </Typography>
              </span>
              <Typography
                as="span"
                variant="label-lg-bold"
                className="tabular-nums"
              >
                {row.score === null ? DASH : fmt1(row.score)}
              </Typography>
            </Link>
            <PinButton
              id={row.model.id}
              name={row.model.name}
              pinned={pins.includes(row.model.id)}
              size="md"
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
