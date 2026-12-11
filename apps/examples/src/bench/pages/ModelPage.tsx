import { Button } from "@tenstorrent/vesper/button";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
} from "@tenstorrent/vesper/icons";
import { ProgressBar } from "@tenstorrent/vesper/progress-bar";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import { ArrowLink, LiveDot } from "../components/bits";
import { FrontierChart } from "../components/FrontierChart";
import { ModelMark } from "../components/ModelMark";
import {
  HARDWARE,
  LICENSES,
  MODEL_BY_ID,
  MODELS,
  SUITES,
  VENDORS,
  type Model,
  type Version,
} from "../data/models";
import {
  changes,
  ci,
  ciAt,
  current,
  dominator,
  fairRanks,
  rankLabel,
  withinNoise,
  points,
  price,
  ranked,
  score,
  scoreCi,
  suiteLeader,
  suiteRank,
  TASK_IDS,
  taskScore,
  throughput,
  type Change,
} from "../data/score";
import { compareHref } from "../lib/compare";
import {
  DASH,
  gap1,
  fmt1,
  fmtContext,
  fmtDate,
  fmtDelta,
  fmtInt,
  fmtParams,
  fmtPercentChange,
  fmtShortDate,
  fmtUsd,
  NBSP,
} from "../lib/format";
import { Link, onLinkClick, withBase } from "../lib/router";
import { liveState, useNow, usePins } from "../lib/state";
import { PinButton } from "./Leaderboard";

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};

const TASK_NAMES = {
  knowledge: "Knowledge",
  math: "Math",
  code: "Code",
  chat: "Chat",
  long: "Long context",
} as const;

export function ModelPage({ id }: { id: string }) {
  const model = MODEL_BY_ID[id];
  const pins = usePins();
  if (!model) return <NotFound id={id} />;

  const version = current(model);
  const overall = ranked("all");
  const rank = rankLabel(fairRanks(overall).get(model.id));
  const leader = overall[0];
  const rival = leader.model.id === model.id ? overall[1] : leader;
  const hw = HARDWARE[model.hardware];
  const target = compareHref([model.id, rival.model.id]);

  return (
    <div className="flex flex-col gap-vesper-8">
      <header className="flex flex-col gap-vesper-4">
        <Typography
          as={Link}
          href="/"
          variant="label-sm"
          className="focus-ring -my-vesper-2 inline-flex items-center gap-vesper-1 self-start rounded-vesper-half py-vesper-2 text-vesper-text-secondary no-underline hover:text-vesper-text-primary"
        >
          <ArrowLeft width={14} height={14} aria-hidden="true" />
          Leaderboard
        </Typography>
        <div className="flex flex-col gap-vesper-2">
          <div className="flex flex-wrap items-center justify-between gap-x-vesper-6 gap-y-vesper-3">
            <Typography as="h1" variant="heading-lg">
              {model.name}
            </Typography>
            <div className="order-last flex items-center gap-vesper-2 max-sm:w-full sm:order-none">
              <PinButton
                id={model.id}
                name={model.name}
                pinned={pins.includes(model.id)}
                size="md"
              />
              <Button
                as="a"
                href={withBase(target)}
                onClick={(e: React.MouseEvent<HTMLAnchorElement>) =>
                  onLinkClick(e, target)
                }
                variant="tertiary"
                iconRight={<ArrowRight />}
              >
                Compare
              </Button>
            </div>
            <Typography
              variant="copy-sm"
              className="flex w-full flex-wrap items-center gap-x-vesper-2 text-vesper-text-secondary"
            >
              <span className="inline-flex items-center gap-vesper-2 whitespace-nowrap">
                <ModelMark model={model} size={16} />
                {VENDORS[model.vendor]} ·
              </span>
              {[
                fmtParams(model.params, model.activeParams),
                `${fmtContext(model.context)} context`,
                LICENSES[model.license].full,
                `released ${fmtDate(model.released)}`,
              ].map((fact, i, all) => (
                <span key={fact} className="whitespace-nowrap">
                  {fact}
                  {i < all.length - 1 && " ·"}
                </span>
              ))}
            </Typography>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-vesper-12 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-vesper-12">
          <Hero
            model={model}
            version={version}
            rank={rank}
            of={overall.length}
            hardware={hw.name}
          />
          <Benchmarks model={model} />
          <Versions model={model} />
        </div>
        <aside className="flex flex-col gap-vesper-8 lg:sticky lg:top-vesper-6 lg:self-start">
          <SpeedCost model={model} version={version} />
        </aside>
      </div>
    </div>
  );
}

function NotFound({ id }: { id: string }) {
  return (
    <div className="flex flex-col items-start gap-vesper-4 py-vesper-12">
      <Typography as="h1" variant="heading-lg">
        No model called “{id}”
      </Typography>
      <Typography variant="copy-sm" className="text-vesper-text-secondary">
        It may have been renamed or removed. The leaderboard lists all{" "}
        {MODELS.length} models.
      </Typography>
      <Button as={Link} href="/" variant="tertiary" iconLeft={<ArrowLeft />}>
        Open leaderboard
      </Button>
    </div>
  );
}

function Hero({
  model,
  version,
  rank,
  of,
  hardware,
}: {
  model: Model;
  version: Version;
  rank: string;
  of: number;
  hardware: string;
}) {
  const scores = version.scores;
  return (
    <section aria-label="Overall score" className="flex flex-col gap-vesper-6">
      <div className="flex flex-col gap-vesper-6 sm:flex-row sm:items-end sm:gap-vesper-12">
        <div className="flex flex-col gap-vesper-1">
          <Typography variant="label-sm" className="text-vesper-text-tertiary">
            Bench score ·{" "}
            <span
              translate="no"
              className="font-[family-name:var(--vesper-font-mono)]"
            >
              {version.version}
            </span>{" "}
            on {hardware}
          </Typography>
          <p className="m-0 flex items-baseline gap-vesper-2 tabular-nums">
            <Typography as="span" variant="display-sm">
              {fmt1(score(scores, "all"))}
            </Typography>
            <Typography
              as="span"
              variant="heading-sm"
              className="text-vesper-text-tertiary"
            >
              ±{fmt1(scoreCi(scores, "all"))}
            </Typography>
          </p>
          <Typography
            variant="copy-sm"
            className="text-vesper-text-secondary tabular-nums"
          >
            {rank} of {of} overall · <BeatenBy model={model} />
          </Typography>
        </div>
        <dl className="m-0 grid grid-cols-3 gap-x-vesper-6 gap-y-vesper-3 sm:grid-cols-5 sm:pb-vesper-1">
          {TASK_IDS.map((task) => {
            const v = taskScore(scores, task);
            const r = rankLabel(fairRanks(ranked(task)).get(model.id));
            return (
              <div key={task} className="flex flex-col gap-vesper-1">
                <Typography
                  as="dt"
                  variant="label-xs"
                  className="whitespace-nowrap text-vesper-text-tertiary"
                >
                  {TASK_NAMES[task]}
                </Typography>
                <Typography
                  as="dd"
                  variant="label-md"
                  className="m-0 whitespace-nowrap tabular-nums"
                >
                  {v === null ? DASH : fmt1(v)}
                  {v !== null && (
                    <span className="text-vesper-text-tertiary">
                      {NBSP}
                      {r}
                    </span>
                  )}
                </Typography>
              </div>
            );
          })}
        </dl>
      </div>
      {model.live && <LivePanel model={model} />}
    </section>
  );
}

/** the decision line: is anything better and cheaper? */
function BeatenBy({ model }: { model: Model }) {
  const list = ranked("all");
  const row = list.find((r) => r.model.id === model.id)!;
  const by = dominator(row, list, "price");
  if (!by) return <>on the price frontier: nothing scores higher for less</>;
  const noisy = withinNoise(row, by);
  return (
    <>
      {noisy ? "within noise of " : "beaten by "}
      <Link
        href={`/models/${by.model.id}`}
        className="focus-ring rounded-vesper-half text-vesper-text-primary underline decoration-vesper-border-secondary underline-offset-2"
      >
        {by.model.name}
      </Link>
      {noisy
        ? `, which costs ${fmtUsd(by.price)}`
        : `: ${fmt1(gap1(by.score as number, row.score as number))} higher at ${fmtUsd(by.price)}`}
    </>
  );
}

/* the heartbeat: the next build, measured right now */
function LivePanel({ model }: { model: Model }) {
  const now = useNow(1000);
  const live = model.live!;
  const state = liveState(model, now)!;
  const base = current(model).scores;
  const done = changes(base, live.done);
  const runningSuite = SUITES.find((s) => s.id === state.suite)!;
  const minutes = Math.max(1, Math.round(state.secondsLeft / 60));
  const finished = Object.keys(live.done).length;
  return (
    <div
      className="flex max-w-[40rem] flex-col gap-vesper-3 border-y border-vesper-border-tertiary py-vesper-4"
      aria-label={`${live.version} measuring`}
    >
      <div className="flex flex-wrap items-center gap-x-vesper-3 gap-y-vesper-1">
        <LiveDot />
        <Typography as="span" variant="label-md-bold">
          Measuring{" "}
          <span
            translate="no"
            className="font-[family-name:var(--vesper-font-mono)]"
          >
            {live.version}
          </span>
        </Typography>
        <Typography
          as="span"
          variant="label-sm"
          className="text-vesper-text-secondary tabular-nums"
        >
          {runningSuite.name} {fmtInt(state.completed)} of {fmtInt(state.total)}{" "}
          · suite {finished + 1} of {SUITES.length} · about {minutes}
          {NBSP}min left
        </Typography>
      </div>
      <ProgressBar
        value={
          ((finished + state.completed / state.total) / SUITES.length) * 100
        }
        size="sm"
        aria-label={`${live.version} measurement, suite ${finished + 1} of ${SUITES.length}`}
      />
      <Typography
        variant="copy-xs"
        className="text-vesper-text-secondary tabular-nums"
      >
        {live.note} Projected {fmtInt(live.tps)}
        {NBSP}tok/s ({fmtPercentChange(live.tps / current(model).tps)}) and{" "}
        {fmtUsd(price(model, live.tps))}
        {NBSP}per 1M.
      </Typography>
      <div className="flex flex-wrap items-baseline gap-x-vesper-4 gap-y-vesper-1">
        <Typography
          as="span"
          variant="label-sm"
          className="text-vesper-text-tertiary"
        >
          Finished
        </Typography>
        <DeltaStrip diff={done} />
      </div>
    </div>
  );
}

/* per-benchmark breakdown with confidence intervals */

const LO = 30;
const HI = 100;
const at = (v: number) => `${((v - LO) / (HI - LO)) * 100}%`;

function Benchmarks({ model }: { model: Model }) {
  const scores = current(model).scores;
  const next = model.live?.done;
  const now = useNow(model.live ? 1000 : 60_000);
  const state = model.live ? liveState(model, now) : null;
  const live = state
    ? {
        suite: state.suite,
        value: state.value,
        completed: state.completed,
        half: ciAt(state.value, state.completed),
      }
    : null;
  return (
    <section
      aria-labelledby="bench-heading"
      className="flex flex-col gap-vesper-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-vesper-4 gap-y-vesper-2">
        <Typography as="h2" id="bench-heading" variant="heading-sm">
          Benchmarks
        </Typography>
        <BenchLegend live={!!next} />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-vesper-4 sm:grid-cols-[9.5rem_6rem_minmax(0,1fr)_13.5rem]">
        <div className="hidden sm:block" />
        <div className="hidden sm:block" />
        <div
          className="relative col-span-2 hidden h-vesper-5 sm:col-span-1 sm:block"
          aria-hidden="true"
        >
          {[40, 60, 80, 100].map((t) => (
            <Typography
              key={t}
              as="span"
              variant="label-xs"
              className="absolute top-0 -translate-x-1/2 text-vesper-text-tertiary tabular-nums"
              style={{ left: at(t) }}
            >
              {t}
            </Typography>
          ))}
        </div>
        <div className="hidden sm:block" />
        {SUITES.map((suite) => {
          const raw = scores[suite.id];
          const leader = suiteLeader(suite.id);
          const rank = suiteRank(model, suite.id);
          if (raw === null) {
            return (
              <div key={suite.id} className="contents">
                <SuiteName name={suite.name} detail={suite.detail} />
                <Typography
                  as="span"
                  variant="label-md"
                  className="self-center text-right text-vesper-text-tertiary sm:text-left"
                >
                  {DASH}
                </Typography>
                <div className="col-span-2 flex items-center border-b border-vesper-border-tertiary pb-vesper-3 sm:border-b-0 sm:pb-0">
                  <Typography
                    variant="copy-xs"
                    className="text-vesper-text-tertiary"
                  >
                    Not measured: {fmtContext(model.context)} context window is
                    under the 32k test
                  </Typography>
                </div>
              </div>
            );
          }
          const v = points(suite.id, raw);
          const half = ci(suite.id, v);
          const lead = points(suite.id, leader.value);
          const isLeader = leader.model.id === model.id;
          const runnerUp = isLeader
            ? Math.max(
                ...MODELS.filter((m) => m.id !== model.id)
                  .map((m) => current(m).scores[suite.id] ?? -1)
                  .map((x) => (x < 0 ? -1 : points(suite.id, x))),
              )
            : null;
          const tiedLead =
            runnerUp !== null &&
            v - runnerUp <= Math.sqrt(half ** 2 + ci(suite.id, runnerUp) ** 2);
          const nextRaw = next?.[suite.id];
          const nextV = nextRaw == null ? null : points(suite.id, nextRaw);
          const running = live && live.suite === suite.id ? live : null;
          const field = MODELS.filter((m) => m.id !== model.id)
            .map((m) => ({ m, v: current(m).scores[suite.id] }))
            .filter((x): x is { m: Model; v: number } => x.v !== null);
          return (
            <div key={suite.id} className="contents">
              <SuiteName
                name={suite.name}
                detail={suite.detail}
                live={!!running}
              />
              <Typography
                as="span"
                variant="label-md"
                className="self-center text-right whitespace-nowrap tabular-nums sm:text-left"
              >
                <span className="font-medium">{fmt1(v)}</span>
                <span className="text-vesper-text-tertiary">
                  {NBSP}±{fmt1(half)}
                </span>
              </Typography>
              <div
                className="relative col-span-2 -mt-vesper-1 h-vesper-6 sm:col-span-1 sm:mt-0 sm:h-vesper-10"
                // a drawing made of spans, so it takes the image role (an
                // `<img>` can't hold them)
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                role="img"
                aria-label={`${suite.name}: ${fmt1(v)}, 95% interval ${fmt1(v - half)} to ${fmt1(v + half)}. Leader ${leader.model.name} at ${fmt1(lead)}.`}
              >
                <span className="absolute inset-x-0 top-1/2 h-px bg-vesper-border-tertiary" />
                {field.map(({ m, v: fv }) => (
                  <span
                    key={m.id}
                    title={`${m.name}: ${fmt1(points(suite.id, fv))}`}
                    className="absolute top-1/2 size-[6px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-vesper-tint-neutral-400"
                    style={{ left: at(points(suite.id, fv)) }}
                  />
                ))}
                {!isLeader && (
                  <span
                    title={`${leader.model.name}: ${fmt1(lead)}`}
                    className="absolute top-1/2 h-vesper-4 w-[2px] -translate-x-1/2 -translate-y-1/2 bg-vesper-icon-secondary"
                    style={{ left: at(lead) }}
                  />
                )}
                <span
                  className="absolute top-1/2 h-vesper-2 -translate-y-1/2 rounded-full bg-vesper-icon-primary opacity-20"
                  style={{
                    left: at(v - half),
                    width: `${((2 * half) / (HI - LO)) * 100}%`,
                  }}
                />
                <span
                  className="absolute top-1/2 size-vesper-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-vesper-background-primary bg-vesper-icon-primary"
                  style={{ left: at(v) }}
                />
                {running && (
                  <>
                    <span
                      className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-vesper-icon-accent opacity-60"
                      style={{
                        left: at(running.value - running.half),
                        width: `${((2 * running.half) / (HI - LO)) * 100}%`,
                      }}
                    />
                    <span
                      title={`${model.live!.version} so far: ${fmt1(running.value)} ±${fmt1(running.half)} after ${fmtInt(running.completed)} problems`}
                      className="absolute top-1/2 size-[14px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-vesper-icon-accent"
                      style={{ left: at(running.value) }}
                    />
                  </>
                )}
                {nextV !== null && (
                  <span
                    title={`${model.live!.version}: ${fmt1(nextV)}`}
                    className="absolute top-1/2 size-[14px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-vesper-icon-accent"
                    style={{ left: at(nextV) }}
                  />
                )}
              </div>
              <Typography
                as="span"
                variant="label-sm"
                className="col-span-2 self-center border-b border-vesper-border-tertiary pb-vesper-3 whitespace-nowrap text-vesper-text-secondary tabular-nums sm:col-span-1 sm:border-b-0 sm:pb-0"
                title={
                  isLeader
                    ? undefined
                    : `${leader.model.name} leads ${suite.name} at ${fmt1(lead)}`
                }
              >
                {isLeader ? (
                  <span className="text-vesper-text-primary">
                    {tiedLead
                      ? `Tied for first · ${fmt1(runnerUp)} next`
                      : `Leads · #1 of ${rank?.of}`}
                  </span>
                ) : Math.abs(v - lead) <=
                  Math.sqrt(half ** 2 + ci(suite.id, lead) ** 2) ? (
                  <span className="text-vesper-text-tertiary">
                    ≈ {fmtDelta(gap1(v, lead))} vs {shortName(leader.model)}
                  </span>
                ) : (
                  `${fmtDelta(gap1(v, lead))} vs ${shortName(leader.model)}`
                )}
              </Typography>
            </div>
          );
        })}
      </div>
    </section>
  );
}

const shortName = (m: Model) => m.name;

function SuiteName({
  name,
  detail,
  live = false,
}: {
  name: string;
  detail: string;
  live?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col justify-center gap-vesper-half pt-vesper-3 sm:py-vesper-2">
      <Typography
        as="span"
        variant="label-md"
        className="inline-flex items-center gap-vesper-2"
      >
        {name}
        {live && <LiveDot />}
      </Typography>
      <Typography
        as="span"
        variant="copy-xs"
        className="hidden text-vesper-text-tertiary sm:block"
      >
        {detail}
      </Typography>
    </div>
  );
}

function BenchLegend({ live }: { live: boolean }) {
  return (
    <div
      className="flex flex-wrap items-center gap-x-vesper-4 gap-y-vesper-1"
      aria-hidden="true"
    >
      <span className="inline-flex items-center gap-vesper-2">
        <span className="relative inline-flex h-vesper-3 w-vesper-6 items-center">
          <span className="absolute inset-x-0 h-vesper-2 rounded-full bg-vesper-icon-primary opacity-20" />
          <span className="absolute left-1/2 size-vesper-2 -translate-x-1/2 rounded-full bg-vesper-icon-primary" />
        </span>
        <Typography
          as="span"
          variant="label-xs"
          className="text-vesper-text-secondary"
        >
          Serving build, 95% interval
        </Typography>
      </span>
      {live && (
        <span className="inline-flex items-center gap-vesper-2">
          <span className="size-[10px] rounded-full border-2 border-vesper-icon-accent" />
          <Typography
            as="span"
            variant="label-xs"
            className="text-vesper-text-secondary"
          >
            Build being measured
          </Typography>
        </span>
      )}
      <span className="inline-flex items-center gap-vesper-2">
        <span className="h-vesper-3 w-[2px] bg-vesper-icon-secondary" />
        <Typography
          as="span"
          variant="label-xs"
          className="text-vesper-text-secondary"
        >
          Leader
        </Typography>
      </span>
      <span className="inline-flex items-center gap-vesper-2">
        <span className="size-[6px] rounded-full bg-vesper-tint-neutral-400" />
        <Typography
          as="span"
          variant="label-xs"
          className="text-vesper-text-secondary"
        >
          Other models
        </Typography>
      </span>
    </div>
  );
}

/* versions */

function Versions({ model }: { model: Model }) {
  const list = model.versions.toReversed();
  return (
    <section
      aria-labelledby="versions-heading"
      className="flex flex-col gap-vesper-4"
    >
      <Typography as="h2" id="versions-heading" variant="heading-sm">
        Versions
      </Typography>
      <ol className="m-0 flex list-none flex-col p-0">
        {model.live && (
          <li className="grid grid-cols-1 gap-x-vesper-6 gap-y-vesper-2 py-vesper-4 sm:grid-cols-[7rem_minmax(0,1fr)]">
            <div className="flex items-baseline gap-vesper-3 sm:flex-col sm:gap-vesper-1">
              <Typography as="span" variant="label-md-mono" translate="no">
                {model.live.version}
              </Typography>
              <Typography
                as="span"
                variant="label-xs"
                className="inline-flex items-center gap-vesper-2 text-vesper-text-secondary"
              >
                <LiveDot /> Measuring
              </Typography>
            </div>
            <Typography variant="copy-sm">{model.live.note}</Typography>
          </li>
        )}
        {list.map((version, i) => (
          <VersionRow
            key={version.version}
            model={model}
            version={version}
            prev={list[i + 1]}
            isCurrent={i === 0}
            first={i === 0 && !model.live}
          />
        ))}
      </ol>
    </section>
  );
}

function VersionRow({
  model,
  version,
  prev,
  isCurrent,
  first,
}: {
  model: Model;
  version: Version;
  prev?: Version;
  isCurrent: boolean;
  first: boolean;
}) {
  const diff = prev ? changes(prev.scores, version.scores) : [];
  const speed = prev ? version.tps / prev.tps : 1;
  const regressions = diff.filter((c) => c.significant && c.delta < 0);
  return (
    <li
      className={`grid grid-cols-1 gap-x-vesper-6 gap-y-vesper-2 py-vesper-4 sm:grid-cols-[7rem_minmax(0,1fr)] ${first ? "" : "border-t border-vesper-border-tertiary"}`}
    >
      <div className="flex items-baseline gap-vesper-3 sm:flex-col sm:gap-vesper-1">
        <Typography as="span" variant="label-md-mono" translate="no">
          {version.version}
        </Typography>
        <Typography
          as="span"
          variant="label-xs"
          className="text-vesper-text-tertiary"
        >
          {isCurrent
            ? `Serving · ${fmtShortDate(version.date)}`
            : fmtDate(version.date)}
        </Typography>
      </div>
      <div className="flex min-w-0 flex-col gap-vesper-2">
        <Typography variant="copy-sm">{version.note}</Typography>
        {prev ? (
          <>
            <Typography
              variant="copy-xs"
              className="text-vesper-text-secondary tabular-nums"
            >
              {fmtInt(version.tps)}
              {NBSP}tok/s
              {Math.abs(speed - 1) >= 0.01 &&
                ` (${fmtPercentChange(speed)})`} ·{" "}
              {fmtUsd(price(model, version.tps))}
              {NBSP}per 1M ·{" "}
              {regressions.length
                ? `${regressions.length} ${regressions.length === 1 ? "regression" : "regressions"} outside the 95% interval`
                : "no regressions outside the 95% interval"}
            </Typography>
            <DeltaStrip diff={diff} />
          </>
        ) : (
          <Typography
            variant="copy-xs"
            className="text-vesper-text-secondary tabular-nums"
          >
            First measurement · {fmtInt(version.tps)}
            {NBSP}tok/s · {fmtUsd(price(model, version.tps))}
            {NBSP}per 1M
          </Typography>
        )}
      </div>
    </li>
  );
}

/** every suite's change: only changes outside the noise get color, on the number itself */
function DeltaStrip({ diff }: { diff: Change[] }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-vesper-4 gap-y-vesper-1 p-0">
      {diff.map((c) => {
        const name = SUITES.find((s) => s.id === c.suite)!.name;
        const regress = c.significant && c.delta < 0;
        const improve = c.significant && c.delta > 0;
        const text = `${name} ${fmtDelta(c.delta)}`;
        const why = `${fmt1(c.from)} → ${fmt1(c.to)} · ${c.significant ? "outside" : "inside"} the ±${fmt1(c.noise)} interval`;
        const label = (
          <Typography
            as="span"
            variant={regress || improve ? "label-sm-bold" : "label-sm"}
            className={`inline-flex items-center gap-vesper-1 whitespace-nowrap tabular-nums ${
              regress
                ? "text-vesper-text-warning"
                : improve
                  ? "text-vesper-text-success"
                  : "text-vesper-text-tertiary"
            }`}
          >
            {regress && <ArrowDown width={14} height={14} aria-hidden="true" />}
            {improve && <ArrowUp width={14} height={14} aria-hidden="true" />}
            {text}
          </Typography>
        );
        return (
          <li key={c.suite}>
            <Tooltip
              content={why}
              delayDuration={300}
              wrapWithButton
              aria-label={`${text}. ${why}`}
              className="focus-ring hidden rounded-vesper-half sm:inline-flex"
            >
              {label}
            </Tooltip>
            <span className="sm:hidden">{label}</span>
          </li>
        );
      })}
    </ul>
  );
}

/* speed and cost */

function SpeedCost({ model, version }: { model: Model; version: Version }) {
  const hw = HARDWARE[model.hardware];
  const p = price(model);
  const all = MODELS.map((m) => current(m).tps).toSorted((a, b) => b - a);
  const speedRank = all.indexOf(version.tps) + 1;
  const prices = MODELS.map((m) => price(m)).toSorted((a, b) => a - b);
  const priceRank = prices.indexOf(p) + 1;
  return (
    <section
      aria-labelledby="speed-heading"
      className="flex flex-col gap-vesper-5"
    >
      <Typography as="h2" id="speed-heading" variant="heading-sm">
        Speed and cost
      </Typography>
      <div className="grid grid-cols-2 gap-vesper-4">
        <div className="flex flex-col gap-vesper-1">
          <Typography variant="label-xs" className="text-vesper-text-tertiary">
            Decode speed
          </Typography>
          <p className="m-0 tabular-nums">
            <Typography as="span" variant="heading-sm">
              {fmtInt(version.tps)}
            </Typography>
            <Typography
              as="span"
              variant="label-sm"
              className="ml-vesper-1 text-vesper-text-tertiary"
            >
              tok/s
            </Typography>
          </p>
          <Typography
            variant="label-xs"
            className="text-vesper-text-secondary tabular-nums"
          >
            per user ·{" "}
            {speedRank <= MODELS.length / 2
              ? `${ordinal(speedRank)} fastest`
              : `${ordinal(MODELS.length - speedRank + 1)} slowest`}{" "}
            of {MODELS.length}
          </Typography>
        </div>
        <div className="flex flex-col gap-vesper-1">
          <Typography variant="label-xs" className="text-vesper-text-tertiary">
            Price
          </Typography>
          <p className="m-0 tabular-nums">
            <Typography as="span" variant="heading-sm">
              {fmtUsd(p)}
            </Typography>
            <Typography
              as="span"
              variant="label-sm"
              className="ml-vesper-1 text-vesper-text-tertiary"
            >
              / 1M
            </Typography>
          </p>
          <Typography
            variant="label-xs"
            className="text-vesper-text-secondary tabular-nums"
          >
            {priceRank <= MODELS.length / 2
              ? `${ordinal(priceRank)} cheapest`
              : `${ordinal(MODELS.length - priceRank + 1)} most expensive`}{" "}
            of {MODELS.length}
          </Typography>
        </div>
      </div>
      <dl className="m-0 grid grid-cols-[max-content_1fr] gap-x-vesper-6 gap-y-vesper-3 border-t border-vesper-border-tertiary pt-vesper-4">
        <KV
          k="First token"
          v={`${fmtInt(version.ttft)}${NBSP}ms`}
          note="2,048-token prompt"
        />
        <KV
          k="Throughput"
          v={`${fmtInt(throughput(model))}${NBSP}tok/s`}
          note={`${hw.batch} concurrent users`}
        />
        <KV k="Hardware" v={hw.name} note={hw.detail} />
        <KV k="System rate" v={`${fmtUsd(hw.rate)}${NBSP}/ hour`} />
      </dl>
      <div className="flex flex-col gap-vesper-2 border-t border-vesper-border-tertiary pt-vesper-4">
        <div className="flex items-center justify-between">
          <Typography
            variant="label-xs"
            className="whitespace-nowrap text-vesper-text-tertiary"
          >
            Score vs price, all models
          </Typography>
          <ArrowLink href="/frontier">Trade-off</ArrowLink>
        </div>
        <FrontierChart
          task="all"
          kind="mini"
          height={150}
          selected={model.id}
          label={`Where ${model.name} sits on score versus price`}
        />
      </div>
    </section>
  );
}

function KV({ k, v, note }: { k: string; v: string; note?: string }) {
  return (
    <>
      <Typography
        as="dt"
        variant="label-sm"
        className="text-vesper-text-tertiary"
      >
        {k}
      </Typography>
      <dd className="m-0 flex flex-col items-end gap-vesper-1 text-right">
        <Typography as="span" variant="label-sm" className="tabular-nums">
          {v}
        </Typography>
        {note && (
          <Typography
            as="span"
            variant="label-xs"
            className="text-vesper-text-tertiary tabular-nums"
          >
            {note}
          </Typography>
        )}
      </dd>
    </>
  );
}
